import test from "node:test";
import assert from "node:assert/strict";
import { createKitchenActivityHandlers } from "../src/integration/kitchen-activity-handlers.js";

test("binds cook_recipe to the verified executor and forwards cancellation", async () => {
  const signal = new AbortController().signal;
  const calls = [];
  const handlers = createKitchenActivityHandlers({
    recipeExecutor: {
      async execute(input) {
        calls.push(input);
        return { status: "completed" };
      }
    },
    handlers: {
      eat: { async execute() { return "host-eat"; } }
    }
  });
  const decision = { activity: "cook_recipe", recipeId: "known-recipe" };
  const result = await handlers.cook_recipe.execute({ decision, signal });
  assert.equal(result.status, "completed");
  assert.deepEqual(calls, [{ decision, signal }]);
  assert.equal(await handlers.eat.execute(), "host-eat");
});

test("requires a real recipe executor and prevents handler override", () => {
  assert.throws(() => createKitchenActivityHandlers({}), /recipeExecutor.execute/);
  assert.throws(() => createKitchenActivityHandlers({
    recipeExecutor: { execute() {} },
    handlers: { cook_recipe: { execute() {} } }
  }), /reserved/);
});

test("rejects malformed host-owned activity handlers", () => {
  assert.throws(() => createKitchenActivityHandlers({
    recipeExecutor: { execute() {} },
    handlers: { clean: {} }
  }), /must expose execute/);
});
