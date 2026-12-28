import test from "node:test";
import assert from "node:assert/strict";
import { Inventory } from "../src/domain/inventory.js";
import { KitchenIngredientStager } from "../src/integration/kitchen-ingredient-stager.js";

function setup(items = [{ id: "carrot", name: "胡萝卜", quantity: 1, unit: "根", location: "fridge" }]) {
  const inventory = new Inventory(items);
  const calls = [];
  const stager = new KitchenIngredientStager({
    inventory,
    itemTransferExecutor: {
      async transfer(input) {
        calls.push(input);
        inventory.move(input.ingredientId, input.destinationLocation, input.sourceLocation);
        return { status: "transferred" };
      }
    },
    sourceStationResolver: ({ location }) => ({
      fridge: "fridge",
      pantry: "pantry",
      "station:sink": "sink",
      "station:prep": "prep"
    })[location] ?? null
  });
  return { inventory, calls, stager };
}

const recipe = {
  id: "carrot-dish",
  ingredients: [{ ingredientId: "carrot", quantity: 1 }],
  steps: [
    { action: "wash", transform: [{ ingredientId: "carrot", from: "whole", to: "washed" }] },
    { action: "chop", transform: [{ ingredientId: "carrot", from: "washed", to: "chopped" }] }
  ]
};

test("automatically stages an ingredient at the first workstation that transforms it", async () => {
  const { inventory, calls, stager } = setup();
  const result = await stager.stageForStep({
    recipe, stepIndex: 0, workstationId: "sink", characterId: "pet"
  });
  assert.equal(result.length, 1);
  assert.equal(calls[0].sourceObjectId, "fridge");
  assert.equal(calls[0].destinationObjectId, "sink");
  assert.equal(inventory.get("carrot").location, "station:sink");
  assert.equal(inventory.get("carrot").quantity, 1);
});

test("does not transfer an ingredient already at the current workstation", async () => {
  const { calls, stager } = setup([
    { id: "carrot", name: "胡萝卜", quantity: 1, unit: "根", location: "station:sink" }
  ]);
  const result = await stager.stageForStep({
    recipe, stepIndex: 0, workstationId: "sink", characterId: "pet"
  });
  assert.deepEqual(result, []);
  assert.equal(calls.length, 0);
});

test("re-stages a previously prepared ingredient when a later step uses another station", async () => {
  const { inventory, calls, stager } = setup();
  await stager.stageForStep({ recipe, stepIndex: 0, workstationId: "sink", characterId: "pet" });
  await stager.stageForStep({ recipe, stepIndex: 1, workstationId: "prep", characterId: "pet" });
  assert.equal(calls.length, 2);
  assert.equal(calls[1].sourceObjectId, "sink");
  assert.equal(calls[1].sourceLocation, "station:sink");
  assert.equal(inventory.get("carrot").location, "station:prep");
});

test("fails closed when a storage location has no mapped source station", async () => {
  const { inventory, stager } = setup([
    { id: "carrot", name: "胡萝卜", quantity: 1, unit: "根", location: "unknown-shelf" }
  ]);
  await assert.rejects(
    stager.stageForStep({ recipe, stepIndex: 0, workstationId: "sink", characterId: "pet" }),
    /No source station is configured/
  );
  assert.equal(inventory.get("carrot").location, "unknown-shelf");
});

test("does not treat an item carried by the character as being in storage", async () => {
  const { inventory, stager } = setup([
    { id: "carrot", name: "胡萝卜", quantity: 1, unit: "根", location: "carried:pet" }
  ]);
  await assert.rejects(
    stager.stageForStep({ recipe, stepIndex: 0, workstationId: "sink", characterId: "pet" }),
    /already carried/
  );
  assert.equal(inventory.get("carrot").location, "carried:pet");
});

test("honors cancellation before staging and never changes stock quantities", async () => {
  const { inventory, calls, stager } = setup();
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    stager.stageForStep({
      recipe, stepIndex: 0, workstationId: "sink", characterId: "pet",
      signal: controller.signal
    }),
    /cancelled/
  );
  assert.equal(calls.length, 0);
  assert.equal(inventory.get("carrot").quantity, 1);
});
