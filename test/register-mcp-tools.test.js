import test from "node:test";
import assert from "node:assert/strict";
import { registerKitchenMcpTools } from "../src/integration/register-mcp-tools.js";

test("registers gateway tools on the host's existing MCP server", async () => {
  const registered = new Map();
  const server = { registerTool(name, options, handler) { registered.set(name, { options, handler }); } };
  const gateway = { tools: [
    { name: "talk_to_pet", description: "Talk", handler: async input => ({ reply: input.message }) },
    { name: "get_pet_status", description: "Status", handler: async () => ({ mood: "calm" }) },
    { name: "request_pet_task", description: "Request", handler: async () => ({ accepted: true }) }
  ] };
  assert.equal(registerKitchenMcpTools(server, gateway), server);
  assert.deepEqual([...registered.keys()], ["talk_to_pet", "get_pet_status", "request_pet_task"]);
  const result = await registered.get("talk_to_pet").handler({ sessionId: "s1", message: "你好" });
  assert.equal(result.structuredContent.reply, "你好");
  assert.equal(result.content[0].type, "text");
});

test("rejects an unknown tool without a validation schema", () => {
  const server = { registerTool() {} };
  assert.throws(() => registerKitchenMcpTools(server, {
    tools: [{ name: "unvalidated", description: "x", handler() {} }]
  }), /No validated input schema/);
});
