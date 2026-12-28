import test from "node:test";
import assert from "node:assert/strict";
import { OpenPetCoreAdapter } from "../src/integration/openpet-core-adapter.js";

test("adapter reads the canonical shared identity and state from OpenPet Core", async () => {
  let snapshotRequest;
  const core = {
    async getPetSnapshot(input) {
      snapshotRequest = input;
      return {
        identity: { id: "pet-1", name: "小机" },
        personality: { traits: ["curious"] },
        emotion: { mood: "focused" },
        goals: [{ id: "cook" }],
        relevantMemories: [{ text: "上次做过蛋炒饭" }],
        currentState: { location: "kitchen" },
        kitchen: { inventory: ["rice", "egg"] },
        recentConversation: [{ role: "user", content: "你好" }],
        version: "v1"
      };
    },
    async recordConversation(entry) { return entry; }
  };
  const adapter = new OpenPetCoreAdapter(core);
  const context = await adapter.getContext({ sessionId: "s1", userMessage: "今天做什么？" });
  assert.deepEqual(snapshotRequest, { sessionId: "s1", userMessage: "今天做什么？" });
  assert.equal(context.identity.name, "小机");
  assert.equal(context.emotion.mood, "focused");
  assert.equal(context.memories[0].text, "上次做过蛋炒饭");
  assert.deepEqual(context.kitchen.inventory, ["rice", "egg"]);
});

test("adapter writes conversation back to the same OpenPet Core", async () => {
  let saved;
  const adapter = new OpenPetCoreAdapter({
    async getPetSnapshot() { return { identity: { id: "pet-1" } }; },
    async recordConversation(entry) { saved = entry; return { ok: true }; }
  });
  await adapter.recordConversation({
    sessionId: "s2", userMessage: "你好", assistantMessage: "你好呀",
    contextVersion: "v2"
  });
  assert.equal(saved.source, "openpet-ai-kitchen");
  assert.equal(saved.assistantMessage, "你好呀");
});

test("adapter refuses to create a fallback identity", async () => {
  const adapter = new OpenPetCoreAdapter({
    async getPetSnapshot() { return { emotion: "happy" }; },
    async recordConversation() {}
  });
  await assert.rejects(adapter.getContext({ sessionId: "s", userMessage: "hi" }), /canonical pet identity/);
});

test("adapter delegates cooking assessment, failure choice and kitchen memory to canonical core", async () => {
  const calls = [];
  const adapter = new OpenPetCoreAdapter({
    async getPetSnapshot() { return { identity: { id: "pet-1" } }; },
    async recordConversation() {},
    async assessCookingResult(input) { calls.push(["assessment", input]); return { outcome: "success" }; },
    async decideKitchenFailure(input) { calls.push(["failure", input]); return { choice: "discard" }; },
    async recordKitchenEvent(input) { calls.push(["memory", input]); return { ok: true }; }
  });
  await adapter.assessCookingResult({ evidence: ["step-1"] });
  await adapter.decideKitchenFailure({ choice: "retry" });
  await adapter.recordKitchenEvent({ outcome: "success" });
  assert.deepEqual(calls.map(([kind]) => kind), ["assessment", "failure", "memory"]);
  assert.ok(calls.every(([, input]) => input.source === "openpet-ai-kitchen"));
});

test("adapter refuses silent fallback when canonical cooking decision services are missing", async () => {
  const adapter = new OpenPetCoreAdapter({
    async getPetSnapshot() { return { identity: { id: "pet-1" } }; },
    async recordConversation() {}
  });
  await assert.rejects(adapter.assessCookingResult({}), /must implement assessCookingResult/);
  await assert.rejects(adapter.decideKitchenFailure({}), /must implement decideKitchenFailure/);
  await assert.rejects(adapter.recordKitchenEvent({}), /must implement recordKitchenEvent/);
});

test("adapter delegates autonomous kitchen intention to the canonical OpenPet brain", async () => {
  let received;
  const adapter = new OpenPetCoreAdapter({
    async getPetSnapshot() { return { identity: { id: "pet-1" } }; },
    async recordConversation() {},
    async decideKitchenActivity(input) { received = input; return { activity: "rest" }; }
  });
  const result = await adapter.decideKitchenActivity({ decision: "choose_kitchen_activity" });
  assert.equal(result.activity, "rest");
  assert.equal(received.source, "openpet-ai-kitchen");
});

test("adapter refuses autonomous fallback when canonical decision service is missing", async () => {
  const adapter = new OpenPetCoreAdapter({
    async getPetSnapshot() { return { identity: { id: "pet-1" } }; },
    async recordConversation() {}
  });
  await assert.rejects(adapter.decideKitchenActivity({}), /must implement decideKitchenActivity/);
});
