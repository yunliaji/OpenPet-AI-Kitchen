import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createConversationServer } from "../src/server/conversation-http.js";

test("HTTP conversation endpoint returns model reply", async () => {
  const server = createConversationServer({ conversationService: { async reply(input) {
    assert.equal(input.userMessage, "你在做什么？");
    return { reply: "我在整理料理台。", source: "live-model" };
  } } });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/conversation`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: "test", userMessage: "你在做什么？" })
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { reply: "我在整理料理台。", source: "live-model" });
  } finally { server.close(); await once(server, "close"); }
});

test("HTTP conversation endpoint rejects non-JSON content", async () => {
  const server = createConversationServer({ conversationService: { async reply() { throw new Error("must not run"); } } });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/conversation`, { method: "POST", body: "hello" });
    assert.equal(response.status, 415);
  } finally { server.close(); await once(server, "close"); }
});
