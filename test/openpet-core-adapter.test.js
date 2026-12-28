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
