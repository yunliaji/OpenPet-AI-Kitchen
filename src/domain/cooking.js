import { createRecipe } from "./model.js";

const TERMINAL = new Set(["completed", "failed", "cancelled"]);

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
    if (recipe.discoveryStatus === "locked") {
      throw new Error("Recipe is locked");
    }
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

    const session = {
      id: `cook-${crypto.randomUUID()}`,
      recipeId: recipe.id,
      recipeVersion: recipe.version,
      state: "planned",
      currentStep: 0,
      steps: recipe.steps,
      consumed: false,
      createdAt: new Date().toISOString()
    };
    this.sessions.set(session.id, session);
    return structuredClone(session);
  }

  advance(sessionId, action) {
    const session = this.#requireSession(sessionId);
    if (TERMINAL.has(session.state)) throw new Error("Session is already closed");
    if (session.currentStep >= session.steps.length) {
      throw new Error("No remaining cooking steps");
    }

    const step = session.steps[session.currentStep];
    if (step.action !== action) {
      throw new Error(`Invalid step: expected ${step.action}`);
    }

    if (!session.consumed && session.currentStep === 0) {
      // Validate all requirements again at execution time to prevent stale plans.
      for (const requirement of step.consume ?? []) {
        if (!this.inventory.has(requirement.ingredientId, requirement.quantity)) {
          throw new Error(`Missing ingredient: ${requirement.ingredientId}`);
        }
      }
      for (const requirement of step.consume ?? []) {
        this.inventory.consume(requirement.ingredientId, requirement.quantity);
      }
      session.consumed = true;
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
