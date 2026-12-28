import test from "node:test";
import assert from "node:assert/strict";
import { createKitchenAutonomyRuntime } from "../src/integration/create-kitchen-autonomy-runtime.js";

test("composes the canonical coordinator, strict dispatcher and bounded runtime", async () => {
  const events = [];
  const state = {
    sessionId: "pet-session",
    kitchenState: { zone: "kitchen" },
    inventory: { list: () => [{ id: "apple", quantity: 1 }] },
    unlockedRecipes: [],
    availableTools: [],
    availableAppliances: []
  };
  const composed = createKitchenAutonomyRuntime({
    contextProvider: { async getContext() { return { petId: "canonical-pet" }; } },
    decisionProvider: { async decide() { return { activity: "eat", reason: "hungry" }; } },
    experimentPlanner: { propose() { throw new Error("not used"); } },
    stateProvider: { async getState() { return state; } },
    validator: { async validate({ decision }) { return { valid: decision.activity === "eat" }; } },
    handlers: { eat: { async execute({ decision }) { events.push(decision.activity); return "ate"; } } },
    onState: event => events.push(event.status),
    intervalMs: 5000
  });

  assert.equal(composed.runtime.status, "stopped");
  composed.runtime.start();
  let result;
  try {
    result = await composed.runtime.tick();
  } finally {
    composed.runtime.stop();
  }

  assert.equal(result.status, "dispatched");
  assert.deepEqual(events.filter(value => value === "eat"), ["eat"]);
  assert.ok(events.includes("thinking"));
});

test("composed dispatcher fails closed when a concrete activity handler is missing", async () => {
  const composed = createKitchenAutonomyRuntime({
    contextProvider: { async getContext() { return {}; } },
    decisionProvider: { async decide() { return { activity: "eat" }; } },
    experimentPlanner: { propose() {} },
    stateProvider: { async getState() { return {}; } },
    validator: { async validate() { return { valid: true }; } },
    handlers: {}
  });
  await assert.rejects(
    composed.actionDispatcher.execute({ activity: "eat" }),
    /No concrete handler is registered/
  );
});
