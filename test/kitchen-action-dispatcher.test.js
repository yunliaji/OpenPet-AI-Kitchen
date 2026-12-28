import test from "node:test";
import assert from "node:assert/strict";
import { KitchenActionDispatcher } from "../src/integration/kitchen-action-dispatcher.js";

function setup({ decision = { activity: "eat" }, validation = { valid: true }, handlers = {} } = {}) {
  const reads = [];
  const executed = [];
  const states = [
    { revision: 1, unlockedRecipes: [{ id: "soup" }] },
    { revision: 2, unlockedRecipes: [{ id: "soup" }] }
  ];
  const dispatcher = new KitchenActionDispatcher({
    stateProvider: { async getState() { const state = states.shift(); reads.push(state); return state; } },
    validator: { async validate(input) { executed.push(["validate", input]); return validation; } },
    handlers: {
      eat: { async execute(input) { executed.push(["eat", input]); return "ate"; } },
      cook_recipe: { async execute(input) { executed.push(["cook", input]); return "cooked"; } },
      ...handlers
    }
  });
  return { dispatcher, reads, executed, decision };
}

test("revalidates against a fresh state and invokes the concrete handler", async () => {
  const { dispatcher, executed } = setup();
  assert.equal(await dispatcher.execute({ activity: "eat" }, { state: { revision: 0 } }), "ate");
  assert.equal(executed[0][1].state.revision, 2);
  assert.equal(executed[1][1].state.revision, 2);
});

test("rejects an activity with no concrete handler", async () => {
  const { dispatcher } = setup();
  await assert.rejects(() => dispatcher.execute({ activity: "clean" }), /No concrete handler/);
});

test("rejects failed live-state validation without executing", async () => {
  const { dispatcher, executed } = setup({ validation: { valid: false, reason: "blocked path" } });
  await assert.rejects(() => dispatcher.execute({ activity: "eat" }), /blocked path/);
  assert.equal(executed.some(call => call[0] === "eat"), false);
});

test("rejects a recipe that became locked before dispatch", async () => {
  let cooked = false;
  const dispatcher = new KitchenActionDispatcher({
    stateProvider: { async getState() { return { unlockedRecipes: [] }; } },
    validator: { async validate() { return { valid: true }; } },
    handlers: { cook_recipe: { async execute() { cooked = true; } } }
  });
  await assert.rejects(() => dispatcher.execute({ activity: "cook_recipe", recipeId: "soup" }), /no longer unlocked/);
  assert.equal(cooked, false);
});

test("rejects unknown and no-action decisions", async () => {
  const { dispatcher } = setup();
  await assert.rejects(() => dispatcher.execute({ activity: "no_action" }), /Unsupported/);
  await assert.rejects(() => dispatcher.execute({ activity: "launch_rocket" }), /Unsupported/);
});

test("rejects an experiment without validated proposal evidence", async () => {
  const { dispatcher } = setup({ handlers: { experiment: { async execute() { return "should not run"; } } } });
  await assert.rejects(() => dispatcher.execute({ activity: "experiment", proposal: {} }), /has not passed/);
});

test("rejects unavailable fresh state", async () => {
  const dispatcher = new KitchenActionDispatcher({
    stateProvider: { async getState() { return null; } },
    validator: { async validate() { return { valid: true }; } },
    handlers: { eat: { async execute() { throw new Error("must not execute"); } } }
  });
  await assert.rejects(() => dispatcher.execute({ activity: "eat" }), /Fresh kitchen state/);
});
