/**
 * Provider-agnostic conversation orchestration for the canonical OpenPet identity.
 * Adapters are injected by the trusted host; this module contains no API secrets.
 */
export class ConversationService {
  constructor({ contextProvider, modelProvider, memoryAdapter = null }) {
    if (!contextProvider?.getContext) throw new TypeError("contextProvider.getContext is required");
    if (!modelProvider?.generate) throw new TypeError("modelProvider.generate is required");
    this.contextProvider = contextProvider;
    this.modelProvider = modelProvider;
    this.memoryAdapter = memoryAdapter;
  }

  async reply({ sessionId, userMessage }) {
    if (typeof sessionId !== "string" || !sessionId.trim()) {
      throw new TypeError("sessionId must be a non-empty string");
    }
    if (typeof userMessage !== "string" || !userMessage.trim()) {
      throw new TypeError("userMessage must be a non-empty string");
    }

    const context = await this.contextProvider.getContext({ sessionId, userMessage });
    if (!context?.identity) throw new Error("Canonical OpenPet identity is unavailable");
    const messages = [
      {
        role: "system",
        content: [
          "You are the one canonical OpenPet pet, not a separate kitchen assistant.",
          "Speak naturally in the pet's established personality.",
          "Use the supplied memories, current state, goals and kitchen facts accurately.",
          "Never claim an action or world change happened unless verified by the domain state.",
          "Do not invent memories, inventory, ingredients or completed actions.",
          "If uncertain, say so naturally."
        ].join("\n") + "\n\nPET_CONTEXT:\n" + JSON.stringify(context)
      },
      ...(Array.isArray(context.recentConversation) ? context.recentConversation : []),
      { role: "user", content: userMessage.trim() }
    ];

    const result = await this.modelProvider.generate({ messages, responseMode: "conversation" });
    const reply = typeof result === "string" ? result : result?.text;
    if (typeof reply !== "string" || !reply.trim()) {
      throw new Error("Model provider returned an empty response");
    }

    await this.memoryAdapter?.recordConversation?.({
      sessionId,
      userMessage: userMessage.trim(),
      assistantMessage: reply.trim(),
      contextVersion: context.version ?? null
    });
    return { reply: reply.trim(), source: "live-model" };
  }
}
