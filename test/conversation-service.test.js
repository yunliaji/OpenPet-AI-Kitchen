import test from "node:test";
import assert from "node:assert/strict";
import { ConversationService } from "../src/conversation/conversation-service.js";

test("conversation uses the canonical pet context and live model output", async () => {
  let captured;
  const service = new ConversationService({
    contextProvider: { async getContext() {
      return { identity: { name: "小机" }, emotion: "curious", kitchen: { location: "灶台旁" },
        recentConversation: [{ role: "assistant", content: "我在厨房。" }] };
    } },
    modelProvider: { async generate(input) { captured = input; return { text: "我正在灶台旁看看锅里的情况。" }; } }
  });
  const result = await service.reply({ sessionId: "s1", userMessage: "你在哪里？" });
  assert.equal(result.reply, "我正在灶台旁看看锅里的情况。");
  assert.equal(result.source, "live-model");
  assert.match(captured.messages[0].content, /灶台旁/);
  assert.equal(captured.messages.at(-1).content, "你在哪里？");
});

test("conversation rejects missing provider output instead of using canned text", async () => {
  const service = new ConversationService({
    contextProvider: { async getContext() { return { identity: { name: "小机" } }; } },
    modelProvider: { async generate() { return { text: " " }; } }
  });
  await assert.rejects(
    service.reply({ sessionId: "s1", userMessage: "你好" }),
    /empty response/
  );
});

test("conversation requires the canonical identity", async () => {
  const service = new ConversationService({
    contextProvider: { async getContext() { return {}; } },
    modelProvider: { async generate() { return "不应调用"; } }
  });
  await assert.rejects(
    service.reply({ sessionId: "s1", userMessage: "你好" }),
    /identity is unavailable/
  );
});
