/**
 * Anti-corruption adapter for the canonical OpenPet Core.
 *
 * The host injects its real core facade. This module deliberately does not
 * create identity, personality, emotion, goals, or a second memory store.
 */
export class OpenPetCoreAdapter {
  constructor(core) {
    if (!core || typeof core.getPetSnapshot !== "function") {
      throw new TypeError("OpenPet Core must implement getPetSnapshot({ sessionId })");
    }
    if (typeof core.recordConversation !== "function") {
      throw new TypeError("OpenPet Core must implement recordConversation(entry)");
    }
    this.core = core;
  }

  async getContext({ sessionId, userMessage }) {
    const snapshot = await this.core.getPetSnapshot({ sessionId, userMessage });
    if (!snapshot || typeof snapshot !== "object" || !snapshot.identity) {
      throw new Error("OpenPet Core returned no canonical pet identity");
    }
    return {
      identity: snapshot.identity,
      personality: snapshot.personality ?? null,
      emotion: snapshot.emotion ?? null,
      needs: snapshot.needs ?? null,
      goals: snapshot.goals ?? [],
      memories: snapshot.relevantMemories ?? [],
      currentState: snapshot.currentState ?? null,
      kitchen: snapshot.kitchen ?? null,
      recentConversation: snapshot.recentConversation ?? [],
      version: snapshot.version ?? null
    };
  }

  async decideKitchenActivity(input) {
    if (typeof this.core.decideKitchenActivity !== "function") {
      throw new Error("Canonical OpenPet Core must implement decideKitchenActivity(input)");
    }
    return this.core.decideKitchenActivity({ ...input, source: "openpet-ai-kitchen" });
  }

  async assessCookingResult(input) {
    if (typeof this.core.assessCookingResult !== "function") {
      throw new Error("Canonical OpenPet Core must implement assessCookingResult(input)");
    }
    return this.core.assessCookingResult({ ...input, source: "openpet-ai-kitchen" });
  }

  async decideKitchenFailure(input) {
    if (typeof this.core.decideKitchenFailure !== "function") {
      throw new Error("Canonical OpenPet Core must implement decideKitchenFailure(input)");
    }
    return this.core.decideKitchenFailure({ ...input, source: "openpet-ai-kitchen" });
  }

  async recordKitchenEvent(event) {
    if (typeof this.core.recordKitchenEvent !== "function") {
      throw new Error("Canonical OpenPet Core must implement recordKitchenEvent(event)");
    }
    return this.core.recordKitchenEvent({ ...event, source: "openpet-ai-kitchen" });
  }

  async recordConversation(entry) {
    return this.core.recordConversation({
      sessionId: entry.sessionId,
      userMessage: entry.userMessage,
      assistantMessage: entry.assistantMessage,
      contextVersion: entry.contextVersion ?? null,
      source: "openpet-ai-kitchen"
    });
  }
}
