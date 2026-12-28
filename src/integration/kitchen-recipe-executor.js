/**
 * Executes an unlocked recipe through real navigation and workstation services.
 * The host supplies character movement; this class never teleports the pet.
 */
export class KitchenRecipeExecutor {
  constructor({
    stateProvider,
    cookingEngine,
    kitchenPlanner,
    workflow,
    movementController,
    characterProvider,
    kitchenWorld,
    navigatorProvider,
    layoutProvider,
    itemTransferExecutor = null,
    ingredientStager = null,
    actionPresenter = null,
    onProgress = () => {}
  }) {
    if (typeof stateProvider?.getState !== "function") throw new TypeError("stateProvider.getState is required");
    if (typeof cookingEngine?.start !== "function" || typeof cookingEngine?.complete !== "function") {
      throw new TypeError("cookingEngine start/complete methods are required");
    }
    if (typeof kitchenPlanner?.plan !== "function") throw new TypeError("kitchenPlanner.plan is required");
    if (typeof workflow?.executeStep !== "function") throw new TypeError("workflow.executeStep is required");
    if (typeof movementController?.moveAlongPath !== "function") {
      throw new TypeError("movementController.moveAlongPath is required");
    }
    if (typeof characterProvider?.getCharacter !== "function") throw new TypeError("characterProvider.getCharacter is required");
    if (typeof kitchenWorld?.canInteract !== "function" || typeof kitchenWorld?.getObject !== "function") {
      throw new TypeError("kitchenWorld interaction methods are required");
    }
    if (typeof navigatorProvider?.getNavigator !== "function") throw new TypeError("navigatorProvider.getNavigator is required");
    if (typeof layoutProvider?.getLayout !== "function") throw new TypeError("layoutProvider.getLayout is required");
    if (itemTransferExecutor !== null && typeof itemTransferExecutor?.transfer !== "function") {
      throw new TypeError("itemTransferExecutor.transfer is required when supplied");
    }
    if (ingredientStager !== null && typeof ingredientStager?.stageForStep !== "function") {
      throw new TypeError("ingredientStager.stageForStep is required when supplied");
    }
    if (actionPresenter !== null && typeof actionPresenter?.playStep !== "function") {
      throw new TypeError("actionPresenter.playStep is required when supplied");
    }

    Object.assign(this, {
      stateProvider, cookingEngine, kitchenPlanner, workflow, movementController,
      characterProvider, kitchenWorld, navigatorProvider, layoutProvider, itemTransferExecutor, ingredientStager, actionPresenter, onProgress
    });
  }

  async execute({ decision, signal } = {}) {
    if (decision?.activity !== "cook_recipe" || typeof decision.recipeId !== "string") {
      throw new TypeError("cook_recipe decision requires recipeId");
    }
    const state = await this.stateProvider.getState();
    const recipe = state?.unlockedRecipes?.find(item => item.id === decision.recipeId);
    if (!recipe) throw new Error("Recipe is not currently unlocked");

    const characterId = state.characterId;
    if (typeof characterId !== "string" || !characterId) throw new Error("Canonical characterId is unavailable");
    const character = await this.characterProvider.getCharacter(characterId);
    if (!character?.cell || !Number.isInteger(character.cell.x) || !Number.isInteger(character.cell.y)) {
      throw new Error("Character grid position is unavailable");
    }

    const navigator = await this.navigatorProvider.getNavigator();
    const layout = await this.layoutProvider.getLayout();
    const planResult = this.kitchenPlanner.plan({
      recipes: [recipe],
      inventory: state.inventory,
      availableTools: state.availableTools ?? [],
      availableAppliances: state.availableAppliances ?? [],
      kitchenWorld: this.kitchenWorld,
      navigator,
      characterCell: character.cell,
      workstationCells: layout.workstationCells ?? {},
      preferredRecipeId: recipe.id
    });
    if (planResult.status !== "planned") {
      throw new Error(planResult.candidates?.[0]?.reason ?? "No executable kitchen plan");
    }

    const plan = planResult.plan;
    if (plan.steps.length !== plan.recipe.steps.length ||
        plan.steps.some(step => !step.workstationId)) {
      throw new Error("Every cooking step must have a reachable workstation route");
    }

    const session = this.cookingEngine.start(recipe);
    const executedSteps = [];
    this.onProgress({ status: "started", session, recipe });

    try {
      for (const plannedStep of plan.steps) {
        if (signal?.aborted) throw new Error("Kitchen recipe execution was cancelled");
        const step = plan.recipe.steps[plannedStep.index];
        const explicitTransfers = step.transfers ?? [];
        if (!Array.isArray(explicitTransfers)) throw new TypeError("step.transfers must be an array");
        if (explicitTransfers.length > 0 && !this.itemTransferExecutor) {
          throw new Error("Recipe declares explicit transfers but no itemTransferExecutor is connected");
        }
        const automaticTransfers = this.ingredientStager
          ? await this.ingredientStager.stageForStep({
              recipe: plan.recipe, stepIndex: plannedStep.index,
              workstationId: plannedStep.workstationId, characterId, signal,
              skipIngredientIds: explicitTransfers.map(item => item?.ingredientId).filter(Boolean)
            })
          : [];
        for (const staged of automaticTransfers) {
          this.onProgress({
            status: "ingredient_transferred",
            stepIndex: plannedStep.index,
            ingredientId: staged.ingredientId,
            destination: plannedStep.workstationId,
            result: staged.result
          });
        }
        for (const transfer of explicitTransfers) {
          if (!transfer || typeof transfer.ingredientId !== "string" ||
              typeof transfer.sourceObjectId !== "string" ||
              typeof transfer.sourceLocation !== "string" ||
              typeof transfer.destinationLocation !== "string" ||
              (transfer.destinationObjectId ?? plannedStep.workstationId) !== plannedStep.workstationId) {
            throw new TypeError("Each step transfer must identify an ingredient, source and this step's workstation destination");
          }
          const transferResult = await this.itemTransferExecutor.transfer({
            characterId,
            ingredientId: transfer.ingredientId,
            sourceObjectId: transfer.sourceObjectId,
            destinationObjectId: plannedStep.workstationId,
            sourceLocation: transfer.sourceLocation,
            destinationLocation: transfer.destinationLocation,
            signal
          });
          this.onProgress({
            status: "ingredient_transferred",
            stepIndex: plannedStep.index,
            ingredientId: transfer.ingredientId,
            destination: plannedStep.workstationId,
            result: transferResult
          });
        }
        const transfers = [...automaticTransfers, ...explicitTransfers];
        const alreadyAtWorkstation = transfers.length > 0;
        const route = alreadyAtWorkstation ? { status: "arrived" } : await this.movementController.moveAlongPath({
          characterId,
          path: structuredClone(plannedStep.path),
          targetCell: structuredClone(layout.workstationCells[plannedStep.workstationId]),
          reason: "kitchen_workstation",
          signal
        });
        if (route?.status !== "arrived") {
          throw new Error(`Character did not reach workstation: ${plannedStep.workstationId}`);
        }

        const currentCharacter = await this.characterProvider.getCharacter(characterId);
        if (!this.kitchenWorld.canInteract(currentCharacter, plannedStep.workstationId)) {
          throw new Error(`Character is not in interaction range: ${plannedStep.workstationId}`);
        }

        if (this.actionPresenter) {
          this.onProgress({
            status: "action_presentation_started",
            stepIndex: plannedStep.index,
            action: step.action,
            phase: step.phase ?? "preparing",
            workstationId: plannedStep.workstationId
          });
          const presentation = await this.actionPresenter.playStep({
            characterId,
            action: step.action,
            phase: step.phase ?? "preparing",
            workstationId: plannedStep.workstationId,
            stepIndex: plannedStep.index,
            signal
          });
          if (presentation?.status !== "completed") {
            throw new Error(`Action presentation did not complete: ${step.action}`);
          }
          if (signal?.aborted) throw new Error("Kitchen recipe execution was cancelled during action presentation");
          this.onProgress({
            status: "action_presentation_completed",
            stepIndex: plannedStep.index,
            action: step.action,
            workstationId: plannedStep.workstationId
          });
        }

        const result = this.workflow.executeStep({
          sessionId: session.id,
          characterId,
          character: currentCharacter,
          action: step.action,
          workstationId: plannedStep.workstationId
        });
        executedSteps.push({
          index: plannedStep.index,
          action: step.action,
          workstationId: plannedStep.workstationId,
          completedAt: new Date().toISOString(),
          sessionState: result.session.state
        });
        this.onProgress({
          status: "step_completed",
          session: result.session,
          step: executedSteps[executedSteps.length - 1]
        });
      }

      const completedSession = this.cookingEngine.complete(session.id);
      const result = {
        status: "completed",
        session: completedSession,
        recipe: plan.recipe,
        executedSteps,
        plan
      };
      this.onProgress({ status: "completed", ...result });
      return result;
    } catch (error) {
      const currentSession = this.cookingEngine.sessions?.get(session.id);
      if (currentSession && !["completed", "failed", "cancelled"].includes(currentSession.state)) {
        this.cookingEngine.cancel(session.id);
      }
      error.executionEvidence = {
        sessionId: session.id,
        recipeId: recipe.id,
        executionStatus: "interrupted",
        executedSteps: structuredClone(executedSteps)
      };
      this.onProgress({ status: "interrupted", error, evidence: error.executionEvidence });
      throw error;
    }
  }
}
