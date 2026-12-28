import test from "node:test";
import assert from "node:assert/strict";
import { Inventory } from "../src/domain/inventory.js";
import { KitchenWorld } from "../src/domain/kitchen-world.js";
import { KitchenItemTransferExecutor } from "../src/integration/kitchen-item-transfer-executor.js";

function setup({ destinationStatus = "arrived" } = {}) {
  const inventory = new Inventory([{
    id: "carrot", name: "胡萝卜", quantity: 2, unit: "根",
    state: "whole", location: "fridge"
  }]);
  const kitchenWorld = new KitchenWorld([
    { id: "fridge", name: "冰箱", zone: "storage", position: { x: 0, y: 0 }, interactionRange: 0.1 },
    { id: "prep-counter", name: "料理台", zone: "preparation", position: { x: 2, y: 0 }, interactionRange: 0.1 }
  ]);
  let character = { cell: { x: 1, y: 0 }, position: { x: 1, y: 0 }, heldItem: null };
  const pathFollower = {
    async moveAlongPath({ targetCell }) {
      if (targetCell.x === 2 && destinationStatus !== "arrived") {
        return { status: destinationStatus };
      }
      character = {
        ...character,
        cell: { ...targetCell },
        position: { x: targetCell.x, y: targetCell.y }
      };
      return { status: "arrived" };
    }
  };
  const characterProvider = {
    async getCharacter() { return structuredClone(character); },
    async setHeldItem(_id, item) { character = { ...character, heldItem: item ? structuredClone(item) : null }; }
  };
  const executor = new KitchenItemTransferExecutor({
    inventory, kitchenWorld, pathFollower, characterProvider,
    layoutProvider: {
      async getLayout() {
        return { interactionCells: { fridge: { x: 0, y: 0 }, "prep-counter": { x: 2, y: 0 } } };
      }
    }
  });
  return { inventory, kitchenWorld, characterProvider, executor };
}

test("picks a real ingredient from the fridge and carries it to the prep counter", async () => {
  const { inventory, kitchenWorld, characterProvider, executor } = setup();
  const result = await executor.transfer({
    characterId: "openpet-main",
    ingredientId: "carrot",
    sourceObjectId: "fridge",
    destinationObjectId: "prep-counter",
    sourceLocation: "fridge",
    destinationLocation: "station:prep-counter"
  });
  assert.equal(result.status, "transferred");
  assert.equal(result.ingredient.location, "station:prep-counter");
  assert.equal(result.ingredient.quantity, 2);
  assert.equal((await characterProvider.getCharacter("openpet-main")).heldItem, null);
  assert.equal(kitchenWorld.getObject("fridge").occupiedBy, null);
  assert.equal(kitchenWorld.getObject("prep-counter").occupiedBy, null);
});

test("does not move inventory when the character cannot reach the source", async () => {
  const { inventory, executor } = setup();
  const original = executor.pathFollower;
  original.moveAlongPath = async () => ({ status: "blocked" });
  await assert.rejects(executor.transfer({
    characterId: "openpet-main", ingredientId: "carrot",
    sourceObjectId: "fridge", destinationObjectId: "prep-counter",
    sourceLocation: "fridge", destinationLocation: "station:prep-counter"
  }), /did not reach item station fridge/);
  assert.equal(inventory.get("carrot").location, "fridge");
});

test("keeps the ingredient explicitly carried if destination movement fails", async () => {
  const { inventory, characterProvider, executor } = setup({ destinationStatus: "blocked" });
  await assert.rejects(executor.transfer({
    characterId: "openpet-main", ingredientId: "carrot",
    sourceObjectId: "fridge", destinationObjectId: "prep-counter",
    sourceLocation: "fridge", destinationLocation: "station:prep-counter"
  }), error => {
    assert.match(error.message, /did not reach item station prep-counter/);
    assert.equal(error.transferEvidence.location, "carried:openpet-main");
    assert.equal(error.transferEvidence.heldByCharacter, true);
    return true;
  });
  assert.equal(inventory.get("carrot").location, "carried:openpet-main");
  assert.equal((await characterProvider.getCharacter("openpet-main")).heldItem.ingredientId, "carrot");
});

test("rejects a stale source location without moving the character", async () => {
  const { inventory, executor } = setup();
  await assert.rejects(executor.transfer({
    characterId: "openpet-main", ingredientId: "carrot",
    sourceObjectId: "fridge", destinationObjectId: "prep-counter",
    sourceLocation: "pantry", destinationLocation: "station:prep-counter"
  }), /not at source location/);
  assert.equal(inventory.get("carrot").location, "fridge");
});


test("rolls back pickup when the canonical character does not confirm holding the item", async () => {
  const { inventory, kitchenWorld, characterProvider, executor } = setup();
  characterProvider.setHeldItem = async () => {};
  await assert.rejects(executor.transfer({
    characterId: "openpet-main", ingredientId: "carrot",
    sourceObjectId: "fridge", destinationObjectId: "prep-counter",
    sourceLocation: "fridge", destinationLocation: "station:prep-counter"
  }), /did not confirm the held ingredient/);
  assert.equal(inventory.get("carrot").location, "fridge");
  assert.equal((await characterProvider.getCharacter("openpet-main")).heldItem, null);
  assert.equal(kitchenWorld.getObject("fridge").occupiedBy, null);
});

test("keeps an item carried if the canonical character does not confirm release at destination", async () => {
  const { inventory, characterProvider, executor } = setup();
  const original = characterProvider.setHeldItem;
  characterProvider.setHeldItem = async (id, item) => {
    if (item !== null) return original(id, item);
  };
  await assert.rejects(executor.transfer({
    characterId: "openpet-main", ingredientId: "carrot",
    sourceObjectId: "fridge", destinationObjectId: "prep-counter",
    sourceLocation: "fridge", destinationLocation: "station:prep-counter"
  }), /did not confirm the ingredient was released/);
  assert.equal(inventory.get("carrot").location, "carried:openpet-main");
  assert.equal((await characterProvider.getCharacter("openpet-main")).heldItem.ingredientId, "carrot");
});


test("reconciles pickup when canonical state read fails after the held-item write", async () => {
  const { inventory, characterProvider, executor } = setup();
  const originalGet = characterProvider.getCharacter;
  let reads = 0;
  characterProvider.getCharacter = async id => {
    reads += 1;
    if (reads === 3) throw new Error("temporary canonical read failure");
    return originalGet(id);
  };
  await assert.rejects(executor.transfer({
    characterId: "openpet-main", ingredientId: "carrot",
    sourceObjectId: "fridge", destinationObjectId: "prep-counter",
    sourceLocation: "fridge", destinationLocation: "station:prep-counter"
  }), error => {
    assert.match(error.message, /temporary canonical read failure/);
    assert.equal(error.pickupRecovery.recovered, true);
    return true;
  });
  assert.equal(inventory.get("carrot").location, "fridge");
  assert.equal((await originalGet("openpet-main")).heldItem, null);
});

test("restores carried state when canonical read fails after release was requested", async () => {
  const { inventory, characterProvider, executor } = setup();
  const originalGet = characterProvider.getCharacter;
  let reads = 0;
  characterProvider.getCharacter = async id => {
    reads += 1;
    if (reads === 5) throw new Error("temporary canonical read failure");
    return originalGet(id);
  };
  await assert.rejects(executor.transfer({
    characterId: "openpet-main", ingredientId: "carrot",
    sourceObjectId: "fridge", destinationObjectId: "prep-counter",
    sourceLocation: "fridge", destinationLocation: "station:prep-counter"
  }), error => {
    assert.match(error.message, /temporary canonical read failure/);
    assert.equal(error.placementRecovery.recovered, true);
    assert.equal(error.placementRecovery.heldByCharacter, true);
    return true;
  });
  assert.equal(inventory.get("carrot").location, "carried:openpet-main");
  assert.equal((await originalGet("openpet-main")).heldItem.ingredientId, "carrot");
});


test("preserves the carried item when cancellation happens between pickup and destination", async () => {
  const { inventory, characterProvider, executor } = setup();
  const controller = new AbortController();
  const originalMove = executor.pathFollower.moveAlongPath;
  let moves = 0;
  executor.pathFollower.moveAlongPath = async input => {
    moves += 1;
    const result = await originalMove(input);
    if (moves === 1) controller.abort();
    return result;
  };
  await assert.rejects(executor.transfer({
    characterId: "openpet-main", ingredientId: "carrot",
    sourceObjectId: "fridge", destinationObjectId: "prep-counter",
    sourceLocation: "fridge", destinationLocation: "station:prep-counter",
    signal: controller.signal
  }), error => {
    assert.match(error.message, /cancelled/);
    assert.equal(error.transferEvidence.location, "carried:openpet-main");
    assert.equal(error.transferEvidence.heldByCharacter, true);
    return true;
  });
  assert.equal(inventory.get("carrot").location, "carried:openpet-main");
  assert.equal((await characterProvider.getCharacter("openpet-main")).heldItem.ingredientId, "carrot");
});
