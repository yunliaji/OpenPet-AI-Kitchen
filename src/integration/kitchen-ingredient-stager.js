/**
 * Stages real recipe ingredients at the workstation where they are first used.
 * Location-to-object mapping is injected by the host; this class never guesses
 * that a pantry, fridge or shelf exists in the current KitchenWorld.
 */
export class KitchenIngredientStager {
  constructor({ inventory, itemTransferExecutor, sourceStationResolver }) {
    if (typeof inventory?.get !== "function") throw new TypeError("inventory.get is required");
    if (typeof itemTransferExecutor?.transfer !== "function") {
      throw new TypeError("itemTransferExecutor.transfer is required");
    }
    if (typeof sourceStationResolver !== "function") {
      throw new TypeError("sourceStationResolver is required");
    }
    Object.assign(this, { inventory, itemTransferExecutor, sourceStationResolver });
  }

  async stageForStep({
    recipe, stepIndex, workstationId, characterId, signal,
    skipIngredientIds = []
  } = {}) {
    if (!recipe || !Array.isArray(recipe.steps) || !Array.isArray(recipe.ingredients)) {
      throw new TypeError("A validated recipe is required");
    }
    if (!Number.isInteger(stepIndex) || stepIndex < 0 || stepIndex >= recipe.steps.length) {
      throw new RangeError("stepIndex is outside the recipe");
    }
    for (const [field, value] of Object.entries({ workstationId, characterId })) {
      if (typeof value !== "string" || !value.trim()) throw new TypeError(field + " must be a non-empty string");
    }
    if (signal?.aborted) throw new Error("Ingredient staging was cancelled");

    const step = recipe.steps[stepIndex];
    const usedIds = new Set([
      ...(step.consume ?? []).map(item => item.ingredientId),
      ...(step.transform ?? []).map(item => item.ingredientId)
    ]);
    const skipped = new Set(skipIngredientIds);
    const staged = [];

    for (const ingredientId of usedIds) {
      if (skipped.has(ingredientId)) continue;
      const item = this.inventory.get(ingredientId);
      if (!item) throw new Error("Ingredient not found during staging: " + ingredientId);
      const destinationLocation = "station:" + workstationId;
      if (item.location === destinationLocation) continue;
      if (item.location === "carried:" + characterId) {
        throw new Error("Ingredient is already carried and must be placed before recipe staging: " + ingredientId);
      }
      const sourceObjectId = await this.sourceStationResolver({
        location: item.location, ingredient: item, recipe, stepIndex, workstationId
      });
      if (typeof sourceObjectId !== "string" || !sourceObjectId.trim()) {
        throw new Error("No source station is configured for ingredient location: " + item.location);
      }
      if (sourceObjectId === workstationId) {
        throw new Error("Ingredient location does not match its declared workstation: " + ingredientId);
      }
      const result = await this.itemTransferExecutor.transfer({
        characterId,
        ingredientId,
        sourceObjectId,
        destinationObjectId: workstationId,
        sourceLocation: item.location,
        destinationLocation,
        signal
      });
      staged.push({ ingredientId, sourceObjectId, destinationObjectId: workstationId, result });
    }
    return staged;
  }
}
