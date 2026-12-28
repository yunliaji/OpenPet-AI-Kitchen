/**
 * Validates a freeform proposal from the OpenPet decision layer.
 * This module never invents stock or executes actions; CookingEngine remains
 * the only authority that consumes ingredients step by step.
 */
import { createRecipe } from "./model.js";

export class KitchenExperimentPlanner {
  propose({ proposal, inventory, availableTools = [], availableAppliances = [] }) {
    if (!proposal || typeof proposal !== "object") throw new TypeError("proposal is required");
    if (!inventory || typeof inventory.list !== "function") throw new TypeError("inventory.list() is required");
    if (!Array.isArray(proposal.ingredients) || proposal.ingredients.length === 0) {
      throw new TypeError("experiment must declare ingredients");
    }
    if (!Array.isArray(proposal.steps) || proposal.steps.length === 0) {
      throw new TypeError("experiment must declare steps");
    }

    const recipe = createRecipe({
      id: proposal.id ?? `experiment-${Date.now()}`,
      name: proposal.name ?? "自由发挥料理",
      type: "original",
      discoveryStatus: "unlocked",
      ingredients: proposal.ingredients,
      tools: proposal.tools ?? [],
      appliances: proposal.appliances ?? [],
      steps: proposal.steps
    });
    const stock = new Map(inventory.list().map(item => [item.id, item]));
    const tools = new Set(availableTools);
    const appliances = new Set(availableAppliances);
    const declared = new Map();
    for (const item of recipe.ingredients) {
      if (!item || typeof item.ingredientId !== "string" ||
          !Number.isFinite(item.quantity) || item.quantity <= 0 ||
          declared.has(item.ingredientId)) {
        throw new TypeError("ingredient declarations must be unique and have positive quantities");
      }
      declared.set(item.ingredientId, item.quantity);
      const actual = stock.get(item.ingredientId);
      if (!actual || actual.quantity < item.quantity) {
        throw new Error(`Insufficient real stock: ${item.ingredientId}`);
      }
    }
    for (const tool of recipe.tools) if (!tools.has(tool)) throw new Error(`Missing tool: ${tool}`);
    for (const appliance of recipe.appliances) if (!appliances.has(appliance)) throw new Error(`Missing appliance: ${appliance}`);

    const planned = new Map();
    for (const [index, step] of recipe.steps.entries()) {
      if (!step || typeof step.action !== "string" || !step.action.trim()) {
        throw new TypeError(`step ${index + 1} requires an action`);
      }
      for (const item of step.consume ?? []) {
        if (!declared.has(item.ingredientId)) throw new Error(`Step consumes undeclared ingredient: ${item.ingredientId}`);
        planned.set(item.ingredientId, (planned.get(item.ingredientId) ?? 0) + item.quantity);
      }
      for (const tool of step.tools ?? []) if (!tools.has(tool)) throw new Error(`Step ${index + 1} missing tool: ${tool}`);
      for (const appliance of step.appliances ?? []) if (!appliances.has(appliance)) throw new Error(`Step ${index + 1} missing appliance: ${appliance}`);
    }
    for (const [id, quantity] of planned) {
      if (quantity > declared.get(id)) throw new Error(`Steps over-consume declared ingredient: ${id}`);
    }

    return {
      status: "validated",
      mode: "freeform",
      recipe,
      declaredConsumption: [...planned].map(([ingredientId, quantity]) => ({ ingredientId, quantity })),
      note: "Proposal validated against current stock and available tools; no inventory has been changed."
    };
  }
}

/**
 * Converts observable execution evidence into a conservative book outcome.
 * An injected OpenPet evaluator may provide a richer assessment, but it must
 * satisfy this contract. Low-confidence judgments remain partial.
 */
export function validateCookingAssessment(assessment, { minimumConfidence = 0.8 } = {}) {
  if (!assessment || !["success", "failure", "partial"].includes(assessment.outcome)) {
    throw new TypeError("assessment.outcome must be success, failure or partial");
  }
  if (!Number.isFinite(assessment.confidence) || assessment.confidence < 0 || assessment.confidence > 1) {
    throw new TypeError("assessment.confidence must be between 0 and 1");
  }
  if (typeof assessment.explanation !== "string" || !assessment.explanation.trim()) {
    throw new TypeError("assessment.explanation is required");
  }
  if (!Array.isArray(assessment.evidence) || assessment.evidence.length === 0) {
    throw new TypeError("assessment must include observable execution evidence");
  }
  return {
    ...structuredClone(assessment),
    outcome: assessment.confidence >= minimumConfidence ? assessment.outcome : "partial"
  };
}
