import test from "node:test";
import assert from "node:assert/strict";
import { attachKitchenToOpenPet } from "../src/integration/attach-kitchen-to-openpet.js";

test("attaches chat and MCP tools to the same canonical core", async () => {
  const calls = { snapshots: 0, memories: [], tasks: [], registered: new Map() };
  const core = {
    async getPetSnapshot({ sessionId }) {
      calls.snapshots++;
      return {
        identity: { id: "the-one-pet", name: "小机" },
        personality: { style: "curious" },
        relevantMemories: ["用户喜欢听歌"],
        recentConversation: [],
        version: 7,
        sessionId
      };
    },
    async recordConversation(entry) { calls.memories.push(entry); },
    async assessCookingResult(input) { calls.assessment = input; return { outcome: "partial" }; },
    async decideKitchenActivity(input) { calls.autonomy = input; return { activity: "rest" }; },
    async decideKitchenFailure(input) { calls.failureDecision = input; return { choice: "discard" }; },
    async recordKitchenEvent(input) { calls.kitchenMemory = input; }
  };
  const modelProvider = {
    async generate({ messages }) {
      assert.match(messages[0].content, /the-one-pet/);
      return { text: "我正在看看厨房里有什么。" };
    }
  };
  const taskQueue = {
    async submitRequest(request) {
      calls.tasks.push(request);
      return { id: "task-1" };
    }
  };
  const mcpServer = {
    registerTool(name, config, handler) {
      calls.registered.set(name, { config, handler });
    }
  };

  const attached = attachKitchenToOpenPet({ mcpServer, core, modelProvider, taskQueue });
  assert.equal(attached.mcpServer, mcpServer);
  assert.equal((await attached.autonomyDecisionProvider.decide({ decision: "choose_kitchen_activity" })).activity, "rest");
  assert.equal(calls.autonomy.source, "openpet-ai-kitchen");
  assert.deepEqual([...calls.registered.keys()], [
    "talk_to_pet", "get_pet_status", "request_pet_task"
  ]);

  const chat = await calls.registered.get("talk_to_pet").handler({
    sessionId: "session-1", message: "你在做什么？"
  });
  assert.equal(chat.structuredContent.reply, "我正在看看厨房里有什么。");
  assert.equal(calls.snapshots, 1);
  assert.equal(calls.memories.length, 1);
  assert.equal(calls.memories[0].source, "openpet-ai-kitchen");

  const status = await calls.registered.get("get_pet_status").handler({
    sessionId: "session-1"
  });
  assert.equal(status.structuredContent.identity.id, "the-one-pet");

  const task = await calls.registered.get("request_pet_task").handler({
    sessionId: "session-1", request: "试着研究一道新菜"
  });
  assert.equal(task.structuredContent.requestId, "task-1");
  assert.equal(calls.tasks[0].mode, "suggestion");
});

test("attachment exposes assessment, failure decision and memory adapters backed by the same core", async () => {
  const calls = [];
  const core = {
    async getPetSnapshot() { return { identity: { id: "pet-main" } }; },
    async recordConversation() {},
    async assessCookingResult(input) { calls.push(["assessment", input]); return { outcome: "partial" }; },
    async decideKitchenFailure(input) { calls.push(["failure", input]); return { choice: "keep_for_human" }; },
    async recordKitchenEvent(input) { calls.push(["memory", input]); }
  };
  const attached = attachKitchenToOpenPet({
    mcpServer: { registerTool() {} }, core,
    modelProvider: { async generate() { return { text: "..." }; } },
    taskQueue: { async submitRequest() { return { id: "task" }; } }
  });
  assert.equal((await attached.assessmentProvider.assess({ evidence: ["step"] })).outcome, "partial");
  assert.equal((await attached.failureDecisionProvider.decide({ sessionId: "s1" })).choice, "keep_for_human");
  await attached.memoryAdapter.recordKitchenEvent({ outcome: "partial" });
  assert.deepEqual(calls.map(([kind]) => kind), ["assessment", "failure", "memory"]);
  assert.ok(calls.every(([, input]) => input.source === "openpet-ai-kitchen"));
});
