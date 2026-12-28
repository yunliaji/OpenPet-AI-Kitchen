/**
 * Consumes verified browser execution events and delegates evaluation to the
 * host-injected canonical OpenPet result coordinator. It has no model fallback.
 */
export class KitchenExecutionBridge {
  constructor({ eventTarget, resultCoordinator, petContextProvider }) {
    if (!eventTarget?.addEventListener || !eventTarget?.dispatchEvent) {
      throw new TypeError("eventTarget must support addEventListener and dispatchEvent");
    }
    if (typeof resultCoordinator?.finalize !== "function") {
      throw new TypeError("resultCoordinator.finalize is required");
    }
    if (typeof petContextProvider !== "function") {
      throw new TypeError("petContextProvider is required");
    }
    this.eventTarget = eventTarget;
    this.resultCoordinator = resultCoordinator;
    this.petContextProvider = petContextProvider;
    this.listener = event => {
      this.handle(event.detail).catch(error => {
        this.#emit("openpet:kitchen-execution-error", {
          sessionId: event.detail?.session?.id ?? null,
          message: error instanceof Error ? error.message : String(error)
        });
      });
    };
  }

  start() {
    this.eventTarget.addEventListener("openpet:kitchen-execution", this.listener);
    return () => this.stop();
  }

  stop() {
    this.eventTarget.removeEventListener("openpet:kitchen-execution", this.listener);
  }

  async handle(detail) {
    if (!detail || !detail.session?.id || !detail.recipe?.id ||
        !Array.isArray(detail.executedSteps)) {
      throw new TypeError("Execution event is missing session, recipe or step evidence");
    }
    if (detail.executionStatus === "technical_error") {
      this.#emit("openpet:kitchen-execution-error", {
        sessionId: detail.session.id,
        technical: true,
        message: detail.technicalError?.message ?? "Kitchen runtime error"
      });
      return { ignored: true, reason: "technical_error" };
    }
    if (!["completed", "interrupted"].includes(detail.executionStatus)) {
      return { ignored: true, reason: "unsupported_execution_status" };
    }
    if (detail.executedSteps.length === 0) {
      return { ignored: true, reason: "no_verified_steps" };
    }

    const petContext = await this.petContextProvider();
    const result = await this.resultCoordinator.finalize({
      session: detail.session,
      recipe: detail.recipe,
      mode: detail.mode,
      executionStatus: detail.executionStatus,
      executedSteps: detail.executedSteps,
      petContext
    });

    this.#emit("openpet:kitchen-result", {
      sessionId: detail.session.id,
      result
    });
    if (result.record?.artwork) {
      this.#emit("openpet:kitchen-failure", result.failureDecision?.artwork ?? result.record.artwork);
      if (result.failureDecisionError) {
        this.#emit("openpet:kitchen-failure-decision-error", {
          artworkId: result.record.artwork.id,
          message: result.failureDecisionError
        });
      }
    }
    return result;
  }

  #emit(name, detail) {
    this.eventTarget.dispatchEvent(new CustomEvent(name, { detail }));
  }
}
