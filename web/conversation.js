const form = document.querySelector("#chat-form");
const input = document.querySelector("#chat-input");
const send = document.querySelector("#chat-send");
const messages = document.querySelector("#chat-messages");
const status = document.querySelector("#chat-status");
const sessionId = sessionStorage.getItem("openpet-chat-session") || crypto.randomUUID();
sessionStorage.setItem("openpet-chat-session", sessionId);

function addMessage(role, value) {
  const node = document.createElement("div");
  node.className = `chat-message ${role}`;
  node.textContent = value;
  messages.append(node);
  messages.scrollTop = messages.scrollHeight;
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const userMessage = input.value.trim();
  if (!userMessage || send.disabled) return;
  addMessage("user", userMessage);
  input.value = "";
  send.disabled = true;
  status.textContent = "连接状态：正在请求 OpenPet AI…";
  try {
    const response = await fetch("/api/conversation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, userMessage })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `服务返回 HTTP ${response.status}`);
    if (typeof data.reply !== "string" || !data.reply.trim()) {
      throw new Error("对话服务没有返回有效回复");
    }
    addMessage("pet", data.reply);
    status.textContent = "连接状态：已收到实时 AI 回复";
  } catch (error) {
    status.textContent = `连接状态：未连接。 ${error.message}。没有使用固定台词代替回复。`;
  } finally {
    send.disabled = false;
    input.focus();
  }
});
