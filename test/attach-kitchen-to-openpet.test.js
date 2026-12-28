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
    async recordConversation(entry) { calls.memories.push(entry); }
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
