/**
 * Requests a kitchen intention from the one canonical OpenPet brain.
 * The coordinator validates the intention but never invents a decision or
 * executes an action. Resource and route validation remain domain-owned.
 */
export class KitchenAutonomyCoordinator {
  constructor({ contextProvider, decisionProvider, experimentPlanner }) {
    if (typeof contextProvider?.getContext !== "function") {
      throw new TypeError("Canonical OpenPet contextProvider.getContext is required");
    }
    if (typeof decisionProvider?.decide !== "function") {
      throw new TypeError("Canonical OpenPet decisionProvider.decide is required");
    }
    if (typeof experimentPlanner?.propose !== "function") {
      throw new TypeError("KitchenExperimentPlanner.propose is required");
    }
    this.contextProvider = contextProvider;
    this.decisionProvider = decisionProvider;
    this.experimentPlanner = experimentPlanner;
  }

  async decide({
    sessionId,
    kitchenState,
    inventory,
    unlockedRecipes = [],
    availableTools = [],
    availableAppliances = []
  }) {
    if (typeof sessionId !== "string" || !sessionId.trim()) {
      throw new TypeError("sessionId is required");
    }
    if (!kitchenState || typeof kitchenState !== "object") {
      throw new TypeError("Current kitchen state is required");
    }
    if (!inventory || typeof inventory.list !== "function") {
      throw new TypeError("Current inventory.list() is required");
    }

    const petContext = await this.contextProvider.getContext({
      sessionId,
      userMessage: "Decide autonomously what kitchen activity is appropriate now."
    });
    const response = await this.decisionProvider.decide({
      decision: "choose_kitchen_activity",
      context: {
        petContext,
        kitchenState: structuredClone(kitchenState),
        inventory: inventory.list().map(item => ({ ...item })),
        unlockedRecipes: structuredClone(unlockedRecipes),
        availableTools: [...availableTools],
        availableAppliances: [...availableAppliances],
        allowedActivities: ["cook_recipe", "experiment", "eat", "clean", "rest", "no_action"]
      }
    });

    const activity = response?.activity;
    if (!["cook_recipe", "experiment", "eat", "clean", "rest", "no_action"].includes(activity)) {
      throw new Error("Canonical OpenPet decision returned an unsupported kitchen activity");
    }

    if (activity === "cook_recipe") {
      if (typeof response.recipeId !== "string" ||
          !unlockedRecipes.some(recipe => recipe.id === response.recipeId)) {
        throw new Error("Canonical OpenPet selected a recipe that is not unlocked");
      }
      return {
        activity,
        recipeId: response.recipeId,
        reason: typeof response.reason === "string" ? response.reason : "",
        petContext
      };
    }

    if (activity === "experiment") {
      const validated = this.experimentPlanner.propose({
        proposal: response.proposal,
        inventory,
        availableTools,
        availableAppliances
      });
      return {
        activity,
        proposal: validated.recipe,
        validation: validated,
        reason: typeof response.reason === "string" ? response.reason : "",
        petContext
      };
    }

    return {
      activity,
      reason: typeof response.reason === "string" ? response.reason : "",
      petContext
    };
  }
}
