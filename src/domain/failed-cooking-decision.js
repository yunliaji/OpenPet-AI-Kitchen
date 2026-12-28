/**
 * Post-failure choices belong to the pet's decision layer.
 * Keeping a failed dish is a display/hand-off choice, never a food-safety claim.
 */
const CHOICES = new Set(["discard", "keep_for_human", "retry"]);
export class FailedCookingDecision {
  #decisions = [];
  constructor({ recipeBook } = {}) {
    if (!recipeBook || typeof recipeBook.artworks === "undefined") throw new TypeError("recipeBook is required");
    this.recipeBook = recipeBook;
  }
  decide({ artworkId, choice, reason = "", retryProposal = null, planner = null, inventory = null,
    availableTools = [], availableAppliances = [] }) {
    if (!CHOICES.has(choice)) throw new TypeError("choice must be discard, keep_for_human or retry");
    const artwork = this.recipeBook.artworks.find(item => item.id === artworkId);
    if (!artwork) throw new Error(`Unknown failed artwork: ${artworkId}`);
    if (artwork.resolution) throw new Error("failed artwork has already been resolved");
    let result;
    if (choice === "retry") {
      if (!planner || !retryProposal || !inventory) throw new TypeError("retry requires a planner, a new proposal and current inventory");
      result = planner.propose({ proposal: retryProposal, inventory, availableTools, availableAppliances });
    } else if (choice === "keep_for_human") {
      result = {
        displayStatus: "kept_for_human",
        humanServingStatus: "pending_human_confirmation",
        safeToEat: false,
        note: "Preserved for display/hand-off; this choice does not certify edibility."
      };
    } else result = { displayStatus: "discarded" };
    const resolution = choice === "discard" ? "discarded" :
      choice === "keep_for_human" ? "kept_for_human" : "retry_planned";
    this.recipeBook.resolveArtwork(artworkId, resolution);
    const decision = {
      id: `failed-decision-${this.#decisions.length + 1}`,
      artworkId, choice, reason, result, createdAt: new Date().toISOString()
    };
    this.#decisions.push(decision);
    return structuredClone(decision);
  }
  get decisions() { return structuredClone(this.#decisions); }
  snapshot() { return { decisions: this.decisions }; }
  restore(snapshot) {
    if (!snapshot || !Array.isArray(snapshot.decisions)) throw new TypeError("invalid failed cooking decisions snapshot");
    this.#decisions = structuredClone(snapshot.decisions);
    return this.snapshot();
  }
}
