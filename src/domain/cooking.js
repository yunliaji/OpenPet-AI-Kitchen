import { createRecipe } from "./model.js";

const TERMINAL = new Set(["completed", "failed", "cancelled"]);

function aggregateConsumption(requirements = []) {
  const totals = new Map();
  for (const requirement of requirements) {
    if (!requirement || typeof requirement.ingredientId !== "string" ||
        !Number.isFinite(requirement.quantity) || requirement.quantity <= 0) {
      throw new TypeError("Each step consumption requires an ingredientId and positive quantity");
    }
    totals.set(
      requirement.ingredientId,
      (totals.get(requirement.ingredientId) ?? 0) + requirement.quantity
    );
  }
  return [...totals].map(([ingredientId, quantity]) => ({ ingredientId, quantity }));
}

export class CookingEngine {
  constructor({ inventory, availableTools = [], availableAppliances = [] }) {
    if (!inventory) throw new TypeError("inventory is required");
    this.inventory = inventory;
    this.availableTools = new Set(availableTools);
    this.availableAppliances = new Set(availableAppliances);
    this.sessions = new Map();
  }

  start(recipeDefinition) {
    const recipe = createRecipe(recipeDefinition);
    if (recipe.discoveryStatus === "locked") throw new Error("Recipe is locked");

    for (const requirement of recipe.ingredients) {
      if (!this.inventory.has(requirement.ingredientId, requirement.quantity)) {
        throw new Error(`Missing ingredient: ${requirement.ingredientId}`);
      }
    }
    for (const tool of recipe.tools) {
      if (!this.availableTools.has(tool)) throw new Error(`Missing tool: ${tool}`);
    }
    for (const appliance of recipe.appliances) {
      if (!this.availableAppliances.has(appliance)) throw new Error(`Missing appliance: ${appliance}`);
    }

    const stepConsumption = recipe.steps.map(step => aggregateConsumption(step.consume));
    const declared = new Map(recipe.ingredients.map(item => [item.ingredientId, item.quantity]));
    const planned = new Map();
    for (const requirements of stepConsumption) {
      for (const item of requirements) {
        planned.set(item.ingredientId, (planned.get(item.ingredientId) ?? 0) + item.quantity);
      }
    }
    for (const [ingredientId, quantity] of planned) {
      if (!declared.has(ingredientId) || quantity > declared.get(ingredientId)) {
        throw new Error(`Recipe steps consume undeclared or excessive ingredient: ${ingredientId}`);
      }
    }

    const session = {
      id: `cook-${crypto.randomUUID()}`,
      recipeId: recipe.id,
      recipeVersion: recipe.version,
      state: "planned",
      currentStep: 0,
      steps: recipe.steps,
      stepConsumption,
      consumedSteps: [],
      createdAt: new Date().toISOString()
    };
    this.sessions.set(session.id, session);
    return structuredClone(session);
  }

  advance(sessionId, action) {
    const session = this.#requireSession(sessionId);
    if (TERMINAL.has(session.state)) throw new Error("Session is already closed");
    if (session.currentStep >= session.steps.length) throw new Error("No remaining cooking steps");

    const stepIndex = session.currentStep;
    const step = session.steps[stepIndex];
    if (step.action !== action) throw new Error(`Invalid step: expected ${step.action}`);

    if (!session.consumedSteps.includes(stepIndex)) {
      const requirements = session.stepConsumption[stepIndex];
      // Validate the complete step before consuming anything, so a failed
      // validation never partially removes ingredients from inventory.
      for (const requirement of requirements) {
        if (!this.inventory.has(requirement.ingredientId, requirement.quantity)) {
          throw new Error(`Missing ingredient: ${requirement.ingredientId}`);
        }
      }
      for (const requirement of requirements) {
        this.inventory.consume(requirement.ingredientId, requirement.quantity);
      }
      session.consumedSteps.push(stepIndex);
    }

    session.currentStep += 1;
    session.state = session.currentStep === session.steps.length
      ? "ready_to_serve"
      : (step.phase ?? "preparing");
    return structuredClone(session);
  }

  complete(sessionId) {
    const session = this.#requireSession(sessionId);
    if (session.state !== "ready_to_serve") {
      throw new Error("All validated cooking steps must finish before completion");
    }
    session.state = "completed";
    session.completedAt = new Date().toISOString();
    return structuredClone(session);
  }

  cancel(sessionId) {
    const session = this.#requireSession(sessionId);
    if (TERMINAL.has(session.state)) throw new Error("Session is already closed");
    session.state = "cancelled";
    return structuredClone(session);
  }

  #requireSession(id) {
    const session = this.sessions.get(id);
    if (!session) throw new Error(`Unknown cooking session: ${id}`);
    return session;
  }
}
