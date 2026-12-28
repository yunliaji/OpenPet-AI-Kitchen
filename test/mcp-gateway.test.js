import test from "node:test";
import assert from "node:assert/strict";
import { createKitchenMcpGateway } from "../src/integration/mcp-gateway.js";

test("MCP dialogue delegates to the shared conversation service", async () => {
  let called;
  const gateway = createKitchenMcpGateway({
    core: { async getPetSnapshot() { return { identity: { id: "p1" } }; } },
    conversationService: { async reply(input) { called = input; return { reply: "今天想做饭。", source: "live-model" }; } },
    taskQueue: { async submitRequest() { return { id: "q1" }; } }
  });
  const tool = gateway.tools.find(item => item.name === "talk_to_pet");
  const result = await tool.handler({ sessionId: "s1", message: "你好" });
  assert.deepEqual(called, { sessionId: "s1", userMessage: "你好" });
  assert.equal(result.source, "live-model");
});

test("MCP task requests are queued for pet review, not executed as commands", async () => {
  let queued;
  const gateway = createKitchenMcpGateway({
    core: { async getPetSnapshot() { return { identity: { id: "p1" } }; } },
    conversationService: { async reply() { return { reply: "ok" }; } },
    taskQueue: { async submitRequest(input) { queued = input; return { id: "q2" }; } }
  });
  const tool = gateway.tools.find(item => item.name === "request_pet_task");
  const result = await tool.handler({ sessionId: "s1", request: "试着做一道新菜" });
  assert.equal(queued.mode, "suggestion");
  assert.equal(queued.source, "mcp");
  assert.equal(result.decision, "queued_for_pet_review");
});

test("MCP status refuses missing canonical identity", async () => {
  const gateway = createKitchenMcpGateway({
    core: { async getPetSnapshot() { return {}; } },
    conversationService: { async reply() { return { reply: "ok" }; } },
    taskQueue: { async submitRequest() { return {}; } }
  });
  await assert.rejects(
    gateway.tools.find(item => item.name === "get_pet_status").handler({ sessionId: "s1" }),
    /Canonical pet identity/
  );
});
