/**
 * Transport-neutral MCP tool contract.
 * The host's MCP SDK server should register these tools and delegate here.
 * All dialogue and task decisions stay in the canonical OpenPet Core.
 */
export function createKitchenMcpGateway({ core, conversationService, taskQueue }) {
  if (!core?.getPetSnapshot) throw new TypeError("core.getPetSnapshot is required");
  if (!conversationService?.reply) throw new TypeError("conversationService.reply is required");
  if (!taskQueue?.submitRequest) throw new TypeError("taskQueue.submitRequest is required");

  return {
    tools: [
      {
        name: "talk_to_pet",
        description: "Send a message to the one canonical OpenPet pet and receive its live model-generated reply.",
        inputSchema: {
          type: "object",
          properties: {
            sessionId: { type: "string", minLength: 1 },
            message: { type: "string", minLength: 1, maxLength: 4000 }
          },
          required: ["sessionId", "message"],
          additionalProperties: false
        },
        handler: async ({ sessionId, message }) => {
          const result = await conversationService.reply({ sessionId, userMessage: message });
          return { reply: result.reply, source: result.source };
        }
      },
      {
        name: "get_pet_status",
        description: "Read the canonical pet's current identity, mood, goals, memories summary, location, and kitchen state.",
        inputSchema: {
          type: "object",
          properties: { sessionId: { type: "string", minLength: 1 } },
          required: ["sessionId"],
          additionalProperties: false
        },
        handler: async ({ sessionId }) => {
          const snapshot = await core.getPetSnapshot({ sessionId });
          if (!snapshot?.identity) throw new Error("Canonical pet identity is unavailable");
          return snapshot;
        }
      },
      {
        name: "request_pet_task",
        description: "Submit a suggestion or task request for the pet to consider. The pet's own autonomy system decides whether and how to act.",
        inputSchema: {
          type: "object",
          properties: {
            sessionId: { type: "string", minLength: 1 },
            request: { type: "string", minLength: 1, maxLength: 2000 },
            priority: { type: "string", enum: ["low", "normal", "high"] }
          },
          required: ["sessionId", "request"],
          additionalProperties: false
        },
        handler: async ({ sessionId, request, priority = "normal" }) => {
          const result = await taskQueue.submitRequest({
            sessionId,
            request,
            priority,
            source: "mcp",
            mode: "suggestion"
          });
          return { accepted: true, decision: "queued_for_pet_review", requestId: result?.id ?? null };
        }
      }
    ]
  };
}
