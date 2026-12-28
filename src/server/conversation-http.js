import { createServer } from "node:http";
import { readFile, appendFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { ConversationService } from "../conversation/conversation-service.js";
import { OpenPetCoreAdapter } from "../integration/openpet-core-adapter.js";

class JsonFileContextProvider {
  constructor(path, historyPath) { this.path = resolve(path); this.historyPath = resolve(historyPath); }
  async getContext({ sessionId }) {
    const raw = await readFile(this.path, "utf8");
    const context = JSON.parse(raw);
    if (!context.identity) throw new Error("Context file must contain the canonical OpenPet identity");
    return { ...context, recentConversation: await readRecent(this.historyPath, sessionId) };
  }
}

async function readRecent(historyPath, sessionId) {
  try {
    const lines = (await readFile(historyPath, "utf8")).trim().split("\n").filter(Boolean);
    return lines.map(line => JSON.parse(line)).filter(item => item.sessionId === sessionId).slice(-20)
      .flatMap(item => [
        { role: "user", content: item.userMessage },
        { role: "assistant", content: item.assistantMessage }
      ]);
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

class JsonlMemoryAdapter {
  constructor(path) { this.path = resolve(path); }
  async recordConversation(entry) {
    await mkdir(dirname(this.path), { recursive: true });
    await appendFile(this.path, JSON.stringify({ ...entry, recordedAt: new Date().toISOString() }) + "\n", { mode: 0o600 });
  }
}

class OpenAICompatibleProvider {
  constructor({ baseUrl, apiKey, model }) {
    this.endpoint = new URL("chat/completions", baseUrl.endsWith("/") ? baseUrl : baseUrl + "/").toString();
    this.apiKey = apiKey;
    this.model = model;
  }
  async generate({ messages }) {
    const response = await fetch(this.endpoint, {
      method: "POST",
      headers: { "Authorization": `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: this.model, messages, temperature: 0.8 })
    });
    if (!response.ok) throw new Error(`Model provider returned HTTP ${response.status}`);
    const data = await response.json();
    return { text: data.choices?.[0]?.message?.content };
  }
}

function send(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(body));
}

export function createConversationServer({ conversationService, maxBodyBytes = 16_384 }) {
  return createServer(async (request, response) => {
    if (request.method === "GET" && request.url === "/health") return send(response, 200, { ok: true, service: "openpet-conversation" });
    if (request.method !== "POST" || request.url !== "/api/conversation") return send(response, 404, { error: "Not found" });
    if (!request.headers["content-type"]?.includes("application/json")) return send(response, 415, { error: "Content-Type must be application/json" });
    try {
      let body = "";
      for await (const chunk of request) {
        body += chunk;
        if (Buffer.byteLength(body) > maxBodyBytes) return send(response, 413, { error: "Request too large" });
      }
      const input = JSON.parse(body);
      const result = await conversationService.reply(input);
      return send(response, 200, result);
    } catch (error) {
      const status = error instanceof SyntaxError ? 400 : 503;
      return send(response, status, { error: status === 400 ? "Invalid JSON body" : "Conversation service unavailable" });
    }
  });
}


/**
 * Production host integration: inject the real OpenPet Core facade and model
 * provider. No identity, memory, emotion, or goal store is created here.
 */
export function createCoreBackedConversationServer({ core, modelProvider }) {
  const coreAdapter = new OpenPetCoreAdapter(core);
  const conversationService = new ConversationService({
    contextProvider: coreAdapter,
    modelProvider,
    memoryAdapter: coreAdapter
  });
  return createConversationServer({ conversationService });
}

export function createConfiguredConversationServer(env = process.env) {
  const required = ["OPENPET_CONTEXT_FILE", "OPENPET_MODEL_BASE_URL", "OPENPET_MODEL_API_KEY", "OPENPET_MODEL_NAME"];
  const missing = required.filter(key => !env[key]);
  if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  const contextPath = resolve(env.OPENPET_CONTEXT_FILE);
  const memoryPath = resolve(env.OPENPET_CONVERSATION_LOG || "data/conversations.jsonl");
  const conversationService = new ConversationService({
    contextProvider: new JsonFileContextProvider(contextPath, memoryPath),
    modelProvider: new OpenAICompatibleProvider({
      baseUrl: env.OPENPET_MODEL_BASE_URL,
      apiKey: env.OPENPET_MODEL_API_KEY,
      model: env.OPENPET_MODEL_NAME
    }),
    memoryAdapter: new JsonlMemoryAdapter(memoryPath)
  });
  const server = createConversationServer({ conversationService });
  const port = Number(env.PORT || 4174);
  server.listen(port, env.HOST || "127.0.0.1");
  return server;
}

if (process.argv[1] && import.meta.url === new URL(`file://${resolve(process.argv[1])}`).href) {
  try {
    createConfiguredConversationServer();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
