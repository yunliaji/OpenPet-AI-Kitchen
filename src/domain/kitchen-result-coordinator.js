import { validateCookingAssessment } from "./kitchen-experiment-planner.js";

/**
 * Turns observable kitchen execution into a conservative recipe-book record.
 * The evaluator is injected by the host's canonical OpenPet model runtime.
 * This service never treats a thrown JavaScript error as a cooking failure.
 */
export class KitchenResultCoordinator {
  constructor({ recipeBook, assessmentProvider, failureCoordinator, memoryAdapter = null,
    minimumConfidence = 0.8 }) {
    if (!recipeBook?.recordAttempt) throw new TypeError("recipeBook.recordAttempt is required");
    if (typeof assessmentProvider?.assess !== "function") {
      throw new TypeError("assessmentProvider.assess is required; inject the canonical OpenPet evaluator");
    }
    this.recipeBook = recipeBook;
    this.assessmentProvider = assessmentProvider;
    this.failureCoordinator = failureCoordinator;
    this.memoryAdapter = memoryAdapter;
    this.minimumConfidence = minimumConfidence;
  }

  async finalize({ session, recipe, mode = "recipe", executionStatus, executedSteps,
    failureEvidence = null, petContext = {} }) {
    if (!session?.id || !recipe?.id || !Array.isArray(executedSteps) || executedSteps.length === 0) {
      throw new TypeError("session, recipe and actually executed steps are required");
    }
    if (!["completed", "cooking_failed", "interrupted"].includes(executionStatus)) {
      throw new TypeError("executionStatus must be completed, cooking_failed or interrupted");
    }
    if (executionStatus === "completed" && session.state !== "completed") {
      throw new Error("Only a completed cooking session can be assessed as a success");
    }
    if (executionStatus === "cooking_failed" && !failureEvidence) {
      throw new TypeError("A verified cooking failure requires explicit failureEvidence");
    }

    const evidence = {
      sessionId: session.id,
      recipeId: recipe.id,
      executionStatus,
      executedSteps: structuredClone(executedSteps),
      failure: failureEvidence ? structuredClone(failureEvidence) : null
    };
    const raw = await this.assessmentProvider.assess({
      decision: "assess_cooking_result",
      context: {
        petContext,
        recipe: structuredClone(recipe),
        executionEvidence: evidence,
        allowedOutcomes: executionStatus === "completed"
          ? ["success", "partial"]
          : executionStatus === "cooking_failed"
            ? ["failure", "partial"]
            : ["partial"]
      }
    });

    if (executionStatus === "completed" && raw?.outcome === "failure") {
      throw new Error("Evaluator cannot mark a completed session as a cooking failure");
    }
    if (executionStatus === "cooking_failed" && raw?.outcome === "success") {
      throw new Error("Evaluator cannot mark a verified failed session as successful");
    }
    if (executionStatus === "interrupted" && raw?.outcome !== "partial") {
      throw new Error("Interrupted sessions must remain partial");
    }

    const assessment = validateCookingAssessment({
      ...raw,
      evidence: executedSteps
    }, { minimumConfidence: this.minimumConfidence });

    const record = this.recipeBook.recordAttempt({
      id: `${session.id}-result`,
      name: recipe.name,
      mode,
      ingredients: evidence.executedSteps.flatMap(step => step.ingredientsUsed ?? []),
      steps: evidence.executedSteps,
      outcome: assessment.outcome,
      notes: assessment.explanation,
      resultName: assessment.resultName ?? null
    });

    let failureDecision = null;
    let failureDecisionError = null;
    if (assessment.outcome === "failure") {
      if (!this.failureCoordinator) {
        failureDecisionError = "Canonical failure decision service is not connected";
      } else {
        try {
          failureDecision = await this.failureCoordinator.handleFailure({
            sessionId: session.id,
            artwork: record.artwork,
            failureEvidence: evidence,
            petContext
          });
        } catch (error) {
          // Keep the verified artwork visible as pending; never invent a choice.
          failureDecisionError = error instanceof Error ? error.message : String(error);
        }
      }
    }

    const result = { assessment, record, failureDecision, failureDecisionError, evidence };
    if (this.memoryAdapter?.recordKitchenEvent) {
      await this.memoryAdapter.recordKitchenEvent({
        type: "kitchen_cooking_result",
        sessionId: session.id,
        recipeId: recipe.id,
        outcome: assessment.outcome,
        explanation: assessment.explanation,
        executedSteps: evidence.executedSteps
      });
    }
    return result;
  }
}
