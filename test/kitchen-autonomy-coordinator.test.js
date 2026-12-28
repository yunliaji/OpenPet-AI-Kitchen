import test from "node:test";
import assert from "node:assert/strict";
import { KitchenAutonomyCoordinator } from "../src/domain/kitchen-autonomy-coordinator.js";

function setup(response) {
  const calls = [];
  const coordinator = new KitchenAutonomyCoordinator({
    contextProvider: {
      async getContext(input) {
        calls.push(["context", input]);
        return { identity: { id: "canonical-pet" }, needs: { hunger: 0.8 } };
      }
    },
    decisionProvider: {
      async decide(input) {
        calls.push(["decision", input]);
        return response;
      }
    },
    experimentPlanner: {
      propose(input) {
        calls.push(["validate-experiment", input]);
        return { status: "validated", recipe: { id: "experiment-1", type: "original", discoveryStatus: "locked" } };
      }
    }
  });
  return { coordinator, calls };
}
const inventory = { list: () => [{ id: "egg", quantity: 2, unit: "piece" }] };
const input = {
  sessionId: "session-1",
  kitchenState: { scene: "kitchen", time: "morning" },
  inventory,
  unlockedRecipes: [{ id: "egg-dish" }],
  availableTools: ["pan"],
  availableAppliances: ["stove"]
};

test("asks canonical OpenPet to choose among kitchen activities using live context", async () => {
  const { coordinator, calls } = setup({ activity: "cook_recipe", recipeId: "egg-dish", reason: "I am hungry" });
  const result = await coordinator.decide(input);
  assert.equal(result.activity, "cook_recipe");
  assert.equal(result.recipeId, "egg-dish");
  assert.equal(calls[0][1].sessionId, "session-1");
  assert.equal(calls[1][1].decision, "choose_kitchen_activity");
  assert.equal(calls[1][1].context.petContext.identity.id, "canonical-pet");
  assert.deepEqual(calls[1][1].context.inventory, [{ id: "egg", quantity: 2, unit: "piece" }]);
});

test("rejects a model-selected recipe that is not unlocked", async () => {
  const { coordinator } = setup({ activity: "cook_recipe", recipeId: "invented-recipe" });
  await assert.rejects(() => coordinator.decide(input), /not unlocked/);
});

test("validates freeform experiments against current real inventory before returning them", async () => {
  const { coordinator, calls } = setup({
    activity: "experiment",
    proposal: { id: "experiment-1", name: "Egg test", ingredients: [{ ingredientId: "egg", quantity: 1 }], steps: [{ action: "cook", consume: [{ ingredientId: "egg", quantity: 1 }] }] }
  });
  const result = await coordinator.decide(input);
  assert.equal(result.activity, "experiment");
  assert.equal(result.validation.status, "validated");
  assert.equal(calls.at(-1)[0], "validate-experiment");
});

test("does not invent a fallback when the canonical decision provider fails", async () => {
  const { coordinator } = setup(null);
  coordinator.decisionProvider.decide = async () => { throw new Error("core offline"); };
  await assert.rejects(() => coordinator.decide(input), /core offline/);
});

test("rejects unsupported activity names", async () => {
  const { coordinator } = setup({ activity: "teleport" });
  await assert.rejects(() => coordinator.decide(input), /unsupported kitchen activity/);
});
