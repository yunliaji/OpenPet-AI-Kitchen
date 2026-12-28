/**
 * Coordinates a real kitchen station interaction with a validated cooking step.
 * The caller must move the character to the station before executing the step.
 */
export class KitchenWorkflow {
  constructor({ cookingEngine, kitchenWorld }) {
    if (!cookingEngine || !kitchenWorld) throw new TypeError("cookingEngine and kitchenWorld are required");
    this.cookingEngine = cookingEngine;
    this.kitchenWorld = kitchenWorld;
  }

  executeStep({ sessionId, characterId, character, action, workstationId }) {
    const step = this.cookingEngine.getCurrentStep(sessionId);
    if (!step) throw new Error("Cooking session has no remaining step");
    if (step.action !== action) throw new Error(`Invalid step: expected ${step.action}`);
    if (step.workstationId && step.workstationId !== workstationId) {
      throw new Error(`Wrong workstation: expected ${step.workstationId}`);
    }

    this.kitchenWorld.beginInteraction(characterId, character, workstationId, action);
    try {
      const result = this.cookingEngine.advance(sessionId, action);
      this.kitchenWorld.endInteraction(characterId, workstationId, step.phase ?? "idle");
      return { session: result, workstation: this.kitchenWorld.getObject(workstationId) };
    } catch (error) {
      // Release the station, but never report the failed action as completed.
      this.kitchenWorld.endInteraction(characterId, workstationId, "idle");
      throw error;
    }
  }
}
