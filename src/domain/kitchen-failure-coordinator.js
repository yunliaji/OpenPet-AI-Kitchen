/**
 * Routes a verified failed-cooking event through the canonical pet decision
 * provider, then applies the chosen domain action. No scripted fallback exists.
 */
const ALLOWED = new Set(["discard", "keep_for_human", "retry"]);

export class KitchenFailureCoordinator {
  constructor({ failedCookingDecision, decisionProvider, retryPlanner, inventoryProvider }) {
    if (!failedCookingDecision?.decide) throw new TypeError("failedCookingDecision.decide is required");
    if (typeof decisionProvider?.decide !== "function") {
      throw new TypeError("decisionProvider.decide is required; inject the canonical OpenPet decision service");
    }
    this.failedCookingDecision = failedCookingDecision;
    this.decisionProvider = decisionProvider;
    this.retryPlanner = retryPlanner ?? null;
    this.inventoryProvider = inventoryProvider ?? null;
  }

  async handleFailure({ sessionId, artwork, failureEvidence, petContext = {} }) {
    if (!sessionId || !artwork?.id || artwork.displayOnly !== true) {
      throw new TypeError("sessionId and a display-only failed artwork are required");
    }
    if (!failureEvidence || !Array.isArray(failureEvidence.executedSteps) ||
        failureEvidence.executedSteps.length === 0) {
      throw new TypeError("failureEvidence must include actually executed steps");
    }
    const proposal = await this.decisionProvider.decide({
      sessionId,
      decision: "failed_cooking_follow_up",
      context: {
        ...petContext,
        failedArtwork: artwork,
        failureEvidence,
        availableChoices: ["discard", "keep_for_human", "retry"]
      }
    });
    if (!proposal || !ALLOWED.has(proposal.choice)) {
      throw new Error("OpenPet decision provider returned an invalid failure choice");
    }
    const retryProposal = proposal.choice === "retry" ? proposal.retryProposal : null;
    if (proposal.choice === "retry" && (!retryProposal || !this.retryPlanner || !this.inventoryProvider)) {
      throw new Error("Retry requires a fresh proposal planner and current inventory provider");
    }
    const inventory = proposal.choice === "retry" ? await this.inventoryProvider.getInventory() : null;
    const decision = this.failedCookingDecision.decide({
      artworkId: artwork.id,
      choice: proposal.choice,
      reason: typeof proposal.reason === "string" ? proposal.reason : "",
      retryProposal,
      planner: proposal.choice === "retry" ? this.retryPlanner : null,
      inventory
    });
    const resolvedArtwork = this.failedCookingDecision.recipeBook.artworks.find(item => item.id === artwork.id);
    return { decision, artwork: resolvedArtwork, provider: "canonical-openpet-decision" };
  }
}
