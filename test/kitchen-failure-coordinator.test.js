import test from "node:test";
import assert from "node:assert/strict";
import { RecipeBook } from "../src/domain/recipe-book.js";
import { FailedCookingDecision } from "../src/domain/failed-cooking-decision.js";
import { KitchenFailureCoordinator } from "../src/domain/kitchen-failure-coordinator.js";

function setup(choice) {
  const book = new RecipeBook();
  const recorded = book.recordAttempt({
    name: "失败实验", mode: "freeform",
    ingredients: [{ ingredientId: "apple", quantity: 1 }],
    steps: [{ action: "slice", consume: [{ ingredientId: "apple", quantity: 1 }] }],
    outcome: "failure"
  });
  const failedCookingDecision = new FailedCookingDecision({ recipeBook: book });
  const calls = [];
  const coordinator = new KitchenFailureCoordinator({
    failedCookingDecision,
    decisionProvider: { async decide(input) { calls.push(input); return { choice, reason: "根据失败证据决定" }; } }
  });
  return { coordinator, artwork: recorded.artwork, calls };
}

test("asks the injected canonical decision provider and applies its discard choice", async () => {
  const { coordinator, artwork, calls } = setup("discard");
  const result = await coordinator.handleFailure({
    sessionId: "pet-session",
    artwork,
    failureEvidence: { executedSteps: [{ action: "slice", completed: true }] },
    petContext: { mood: "disappointed", goals: ["clean kitchen"] }
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].context.petContext, undefined);
  assert.equal(result.decision.choice, "discard");
  assert.equal(result.artwork.resolution, "discarded");
  assert.equal(result.provider, "canonical-openpet-decision");
});

test("rejects invalid model choices and missing execution evidence", async () => {
  const book = new RecipeBook();
  const result = book.recordAttempt({
    name: "失败实验", mode: "freeform", ingredients: [{ ingredientId: "apple", quantity: 1 }],
    steps: [{ action: "slice" }], outcome: "failure"
  });
  const coordinator = new KitchenFailureCoordinator({
    failedCookingDecision: new FailedCookingDecision({ recipeBook: book }),
    decisionProvider: { async decide() { return { choice: "eat_everything" }; } }
  });
  await assert.rejects(coordinator.handleFailure({
    sessionId: "s", artwork: result.artwork, failureEvidence: { executedSteps: [{ action: "slice" }] }
  }), /invalid failure choice/);
  await assert.rejects(coordinator.handleFailure({
    sessionId: "s", artwork: result.artwork, failureEvidence: { executedSteps: [] }
  }), /actually executed steps/);
});

test("does not invent a local fallback when the canonical decision provider is absent", () => {
  const book = new RecipeBook();
  assert.throws(() => new KitchenFailureCoordinator({
    failedCookingDecision: new FailedCookingDecision({ recipeBook: book })
  }), /canonical OpenPet decision service/);
});
