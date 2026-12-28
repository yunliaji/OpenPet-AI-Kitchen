/**
 * Strict last-mile dispatcher for canonical OpenPet kitchen intentions.
 * The host supplies domain validation and concrete activity handlers; this
 * module never simulates an action or treats a missing handler as success.
 */
const ACTIVITIES = new Set(["cook_recipe", "experiment", "eat", "clean", "rest"]);

export class KitchenActionDispatcher {
  constructor({ stateProvider, validator, handlers }) {
    if (typeof stateProvider?.getState !== "function") {
      throw new TypeError("stateProvider.getState is required");
    }
    if (typeof validator?.validate !== "function") {
      throw new TypeError("validator.validate is required");
    }
    if (!handlers || typeof handlers !== "object") {
      throw new TypeError("activity handlers are required");
    }
    this.stateProvider = stateProvider;
    this.validator = validator;
    this.handlers = handlers;
  }

  async execute(decision, { state: runtimeState } = {}) {
    const activity = decision?.activity;
    if (!ACTIVITIES.has(activity)) {
      throw new Error("Unsupported or non-action kitchen decision");
    }

    const handler = this.handlers[activity];
    if (typeof handler?.execute !== "function") {
      throw new Error(`No concrete handler is registered for: ${activity}`);
    }

    // Ignore the scheduler's snapshot for execution. Always validate against
    // a fresh host snapshot immediately before invoking the concrete handler.
    const state = await this.stateProvider.getState();
    if (!state || typeof state !== "object") {
      throw new TypeError("Fresh kitchen state is unavailable");
    }
    const validation = await this.validator.validate({ decision, state });
    if (validation?.valid !== true) {
      throw new Error(validation?.reason || "Kitchen action failed live-state validation");
    }

    if (activity === "cook_recipe") {
      const unlocked = state.unlockedRecipes;
      if (!Array.isArray(unlocked) ||
          !unlocked.some(recipe => recipe.id === decision.recipeId)) {
        throw new Error("Selected recipe is no longer unlocked");
      }
    }

    if (activity === "experiment" &&
        (!decision.proposal || decision.validation?.status !== "validated")) {
      throw new Error("Experiment proposal has not passed recipe validation");
    }

    return handler.execute({
      decision,
      state,
      validation,
      runtimeState: runtimeState ?? null
    });
  }
}
