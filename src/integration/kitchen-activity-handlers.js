/**
 * Build the activity-handler map for the canonical autonomy dispatcher.
 * Recipe cooking is bound to the verified movement-gated executor; all other
 * actions remain explicit host-owned handlers.
 */
export function createKitchenActivityHandlers({ recipeExecutor, handlers = {} } = {}) {
  if (typeof recipeExecutor?.execute !== "function") {
    throw new TypeError("recipeExecutor.execute is required");
  }
  if (!handlers || typeof handlers !== "object" || Array.isArray(handlers)) {
    throw new TypeError("handlers must be an object of host-owned activity handlers");
  }
  if (Object.hasOwn(handlers, "cook_recipe")) {
    throw new Error("cook_recipe is reserved for the verified KitchenRecipeExecutor");
  }

  const result = {
    cook_recipe: {
      execute: ({ decision, signal } = {}) => recipeExecutor.execute({ decision, signal })
    }
  };

  for (const [activity, handler] of Object.entries(handlers)) {
    if (typeof handler?.execute !== "function") {
      throw new TypeError(`Host handler for ${activity} must expose execute()`);
    }
    result[activity] = handler;
  }
  return result;
}
