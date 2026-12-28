/**
 * Shared domain vocabulary for AI Kitchen.
 * OpenPet remains the owner of pet identity, personality, emotion and memory.
 */

export const SESSION_STATES = Object.freeze([
  "planned", "gathering", "preparing", "cooking", "ready_to_serve",
  "eating", "cleaning", "completed", "failed", "cancelled"
]);

export const INGREDIENT_STATES = Object.freeze([
  "whole", "washed", "chopped", "sliced", "diced", "mixed", "cooked"
]);

export const RECIPE_TYPES = Object.freeze(["fixed", "discovered", "original"]);

export function assertNonEmptyString(value, field) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new TypeError(`${field} must be a non-empty string`);
  }
}

export function createIngredient(definition) {
  assertNonEmptyString(definition.id, "ingredient.id");
  assertNonEmptyString(definition.name, "ingredient.name");
  if (!Number.isFinite(definition.quantity) || definition.quantity < 0) {
    throw new RangeError("ingredient.quantity must be a non-negative number");
  }
  assertNonEmptyString(definition.unit, "ingredient.unit");
  const state = definition.state ?? "whole";
  if (!INGREDIENT_STATES.includes(state)) throw new TypeError(`ingredient.state is invalid: ${state}`);
  return {
    id: definition.id,
    name: definition.name,
    quantity: definition.quantity,
    unit: definition.unit,
    location: definition.location ?? "pantry",
    condition: definition.condition ?? "fresh",
    state
  };
}

export function createRecipe(definition) {
  assertNonEmptyString(definition.id, "recipe.id");
  assertNonEmptyString(definition.name, "recipe.name");
  if (!RECIPE_TYPES.includes(definition.type)) {
    throw new TypeError("recipe.type is invalid");
  }
  if (!Array.isArray(definition.ingredients) || definition.ingredients.length === 0) {
    throw new TypeError("recipe.ingredients must be a non-empty array");
  }
  if (!Array.isArray(definition.steps) || definition.steps.length === 0) {
    throw new TypeError("recipe.steps must be a non-empty array");
  }
  return structuredClone({
    id: definition.id,
    name: definition.name,
    type: definition.type,
    ingredients: definition.ingredients,
    tools: definition.tools ?? [],
    appliances: definition.appliances ?? [],
    steps: definition.steps,
    discoveryStatus: definition.discoveryStatus ?? (definition.type === "fixed" ? "unlocked" : "locked"),
    version: definition.version ?? 1
  });
}
