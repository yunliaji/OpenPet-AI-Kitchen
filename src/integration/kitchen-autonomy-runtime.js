/**
 * Bounded host-side scheduler for canonical kitchen decisions.
 * It never fabricates decisions and never executes model output directly:
 * every validated intention is handed to an injected host action handler.
 */
export class KitchenAutonomyRuntime {
  constructor({ coordinator, stateProvider, actionHandler, onState = () => {}, intervalMs = 30000 }) {
    if (typeof coordinator?.decide !== "function") throw new TypeError("coordinator.decide is required");
    if (typeof stateProvider?.getState !== "function") throw new TypeError("stateProvider.getState is required");
    if (typeof actionHandler?.execute !== "function") throw new TypeError("actionHandler.execute is required");
    if (!Number.isFinite(intervalMs) || intervalMs < 5000) throw new RangeError("intervalMs must be at least 5000ms");
    this.coordinator = coordinator;
    this.stateProvider = stateProvider;
    this.actionHandler = actionHandler;
    this.onState = onState;
    this.intervalMs = intervalMs;
    this.timer = null;
    this.inFlight = false;
    this.stopped = true;
  }

  async tick() {
    if (this.stopped) return { status: "stopped" };
    if (this.inFlight) return { status: "busy" };
    this.inFlight = true;
    this.onState({ status: "thinking" });
    try {
      const snapshot = await this.stateProvider.getState();
      if (!snapshot || typeof snapshot !== "object") throw new TypeError("Kitchen state is unavailable");
      const decision = await this.coordinator.decide(snapshot);
      if (this.stopped) return { status: "stopped" };
      if (decision.activity === "no_action") {
        this.onState({ status: "idle", decision });
        return { status: "idle", decision };
      }
      // Read live state again immediately before dispatch. The action handler
      // must revalidate inventory, routes and workstation availability.
      const latestState = await this.stateProvider.getState();
      if (this.stopped) return { status: "stopped" };
      if (!latestState || typeof latestState !== "object") throw new TypeError("Latest kitchen state is unavailable");
      const result = await this.actionHandler.execute(decision, { state: latestState });
      this.onState({ status: "acting", decision, result });
      return { status: "dispatched", decision, result };
    } catch (error) {
      this.onState({ status: "error", error });
      throw error;
    } finally {
      this.inFlight = false;
    }
  }

  start() {
    if (!this.stopped) return false;
    this.stopped = false;
    this.onState({ status: "running" });
    this.timer = setInterval(() => {
      void this.tick().catch(() => {});
    }, this.intervalMs);
    return true;
  }

  stop() {
    if (this.stopped) return false;
    this.stopped = true;
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.onState({ status: "stopped" });
    return true;
  }

  get status() {
    return this.stopped ? "stopped" : this.inFlight ? "busy" : "running";
  }
}
