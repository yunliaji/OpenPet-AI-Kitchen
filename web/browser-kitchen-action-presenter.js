const ACTION_CLASS = {
  wash: "action-wash",
  chop: "action-chop",
  slice: "action-chop",
  dice: "action-chop",
  mix: "action-mix",
  cook: "action-cook"
};

/**
 * Small browser-preview presenter. It drives only visual classes and events;
 * the cooking engine remains responsible for changing ingredient state.
 */
export class BrowserKitchenActionPresenter {
  constructor({ characterElement, durationMs = 900, onState = () => {} } = {}) {
    if (!characterElement?.classList) throw new TypeError("characterElement with classList is required");
    if (!Number.isFinite(durationMs) || durationMs < 0) throw new RangeError("durationMs must be non-negative");
    if (typeof onState !== "function") throw new TypeError("onState must be a function");
    Object.assign(this, { characterElement, durationMs, onState });
  }

  async playStep({ action, phase = "preparing", workstationId = null, stepIndex = 0, signal } = {}) {
    if (typeof action !== "string" || !action) throw new TypeError("action is required");
    if (signal?.aborted) return { status: "interrupted" };
    const actionClass = ACTION_CLASS[action] ?? (phase === "cooking" ? "action-cook" : "action-work");
    const element = this.characterElement;
    const previous = [...element.classList].filter(name => name.startsWith("action-"));
    element.classList.remove(...previous);
    element.classList.add(actionClass);
    const detail = { action, phase, workstationId, stepIndex, status: "started" };
    this.onState(detail);
    element.dispatchEvent(new CustomEvent("openpet:kitchen-character-action", { detail }));

    let timer;
    let abortHandler;
    try {
      const result = await new Promise(resolve => {
        timer = setTimeout(() => resolve("completed"), this.durationMs);
        abortHandler = () => {
          clearTimeout(timer);
          resolve("interrupted");
        };
        signal?.addEventListener("abort", abortHandler, { once: true });
        if (signal?.aborted) abortHandler();
      });
      const status = result === "completed" && !signal?.aborted ? "completed" : "interrupted";
      const completed = { ...detail, status };
      this.onState(completed);
      element.dispatchEvent(new CustomEvent("openpet:kitchen-character-action", { detail: completed }));
      return { status };
    } finally {
      clearTimeout(timer);
      if (abortHandler) signal?.removeEventListener("abort", abortHandler);
      element.classList.remove(actionClass);
      if (previous.length) element.classList.add(...previous);
    }
  }
}
