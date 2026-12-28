import test from "node:test";
import assert from "node:assert/strict";
import { RecipeBook } from "../src/domain/recipe-book.js";
import { KitchenResultCoordinator } from "../src/domain/kitchen-result-coordinator.js";

const recipe = {
  id: "test-dish", name: "测试料理",
  ingredients: [{ ingredientId: "apple", quantity: 1 }],
  steps: [{ action: "slice" }]
};
const executedSteps = [{
  action: "slice", completed: true,
  ingredientsUsed: [{ ingredientId: "apple", quantity: 1 }]
}];

function setup(outcome, extra = {}) {
  const recipeBook = new RecipeBook();
  const calls = [];
  const failureCalls = [];
  const coordinator = new KitchenResultCoordinator({
    recipeBook,
    assessmentProvider: {
      async assess(input) {
        calls.push(input);
        return { outcome, confidence: 0.95, explanation: "根据实际执行记录评估" };
      }
    },
    failureCoordinator: {
      async handleFailure(input) {
        failureCalls.push(input);
        return { decision: { choice: "discard" }, artwork: input.artwork };
      }
    },
    ...extra
  });
  return { coordinator, recipeBook, calls, failureCalls };
}

test("unlocks a recipe only after a completed session and evidence-based success assessment", async () => {
  const { coordinator, recipeBook, calls } = setup("success");
  const result = await coordinator.finalize({
    session: { id: "session-1", state: "completed" },
    recipe, executedSteps, executionStatus: "completed"
  });
  assert.equal(result.assessment.outcome, "success");
  assert.equal(recipeBook.recipes[0].discoveryStatus, "unlocked");
  assert.equal(calls[0].context.executionEvidence.executedSteps.length, 1);
});

test("verified cooking failure creates artwork and asks the canonical follow-up coordinator", async () => {
  const { coordinator, recipeBook, failureCalls } = setup("failure");
  const result = await coordinator.finalize({
    session: { id: "session-2", state: "failed" },
    recipe, executedSteps, executionStatus: "cooking_failed",
    failureEvidence: { reason: "observable cooking result did not meet criteria" }
  });
  assert.equal(result.record.artwork.displayOnly, true);
  assert.equal(failureCalls.length, 1);
  assert.equal(failureCalls[0].failureEvidence.executedSteps.length, 1);
  assert.equal(recipeBook.recipes.length, 0);
});

test("interrupted execution remains partial and does not create failure artwork", async () => {
  const { coordinator, recipeBook, failureCalls } = setup("partial");
  const result = await coordinator.finalize({
    session: { id: "session-3", state: "cancelled" },
    recipe, executedSteps, executionStatus: "interrupted"
  });
  assert.equal(result.assessment.outcome, "partial");
  assert.equal(result.record.artwork, null);
  assert.equal(failureCalls.length, 0);
});

test("does not convert a technical error without verified failure evidence into a failed dish", async () => {
  const { coordinator, recipeBook } = setup("failure");
  await assert.rejects(coordinator.finalize({
    session: { id: "session-4", state: "cancelled" },
    recipe, executedSteps, executionStatus: "cooking_failed"
  }), /explicit failureEvidence/);
  assert.equal(recipeBook.artworks.length, 0);
});

test("low-confidence assessment is retained as partial rather than unlocking a recipe", async () => {
  const recipeBook = new RecipeBook();
  const coordinator = new KitchenResultCoordinator({
    recipeBook,
    assessmentProvider: {
      async assess() {
        return { outcome: "success", confidence: 0.3, explanation: "证据不足" };
      }
    }
  });
  const result = await coordinator.finalize({
    session: { id: "session-5", state: "completed" },
    recipe, executedSteps, executionStatus: "completed"
  });
  assert.equal(result.assessment.outcome, "partial");
  assert.equal(recipeBook.recipes.length, 0);
});
