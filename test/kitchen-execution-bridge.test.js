import test from "node:test";
import assert from "node:assert/strict";
import { KitchenExecutionBridge } from "../src/integration/kitchen-execution-bridge.js";

function setup(finalize) {
  const eventTarget = new EventTarget();
  const calls = [];
  const resultCoordinator = {
    async finalize(input) {
      calls.push(input);
      return finalize ? finalize(input) : { assessment: { outcome: "partial" }, record: { artwork: null } };
    }
  };
  const bridge = new KitchenExecutionBridge({
    eventTarget,
    resultCoordinator,
    petContextProvider: async () => ({ identity: "canonical-openpet" })
  });
  return { eventTarget, calls, bridge };
}
const detail = (executionStatus = "completed", executedSteps = [{ action: "wash", completed: true }]) => ({
  session: { id: "session-bridge", state: executionStatus === "completed" ? "completed" : "cancelled" },
  recipe: { id: "recipe-bridge", name: "测试料理" },
  mode: "recipe",
  executionStatus,
  executedSteps
});

test("completed browser event forwards actual ordered evidence to the coordinator", async () => {
  const { calls, bridge } = setup();
  await bridge.handle(detail());
  assert.equal(calls.length, 1);
  assert.equal(calls[0].session.state, "completed");
  assert.deepEqual(calls[0].executedSteps, [{ action: "wash", completed: true }]);
  assert.equal(calls[0].petContext.identity, "canonical-openpet");
});

test("interrupted browser event is forwarded only as interrupted with executed steps", async () => {
  const { calls, bridge } = setup();
  await bridge.handle(detail("interrupted"));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].executionStatus, "interrupted");
});

test("technical runtime errors never reach the cooking evaluator", async () => {
  const { calls, bridge, eventTarget } = setup();
  let reported;
  eventTarget.addEventListener("openpet:kitchen-execution-error", event => { reported = event.detail; });
  const result = await bridge.handle({
    ...detail("technical_error"),
    technicalError: { message: "network disconnected" }
  });
  assert.equal(result.reason, "technical_error");
  assert.equal(calls.length, 0);
  assert.equal(reported.technical, true);
});

test("events without completed steps are ignored", async () => {
  const { calls, bridge } = setup();
  const result = await bridge.handle(detail("interrupted", []));
  assert.equal(result.reason, "no_verified_steps");
  assert.equal(calls.length, 0);
});

test("failed artwork is shown pending if canonical follow-up decision is unavailable", async () => {
  const { bridge, eventTarget } = setup(() => ({
    assessment: { outcome: "failure" },
    record: { artwork: { id: "failed-art-1", displayOnly: true } },
    failureDecision: null,
    failureDecisionError: "decision service offline"
  }));
  let artwork, decisionError;
  eventTarget.addEventListener("openpet:kitchen-failure", event => { artwork = event.detail; });
  eventTarget.addEventListener("openpet:kitchen-failure-decision-error", event => { decisionError = event.detail; });
  await bridge.handle(detail());
  assert.equal(artwork.id, "failed-art-1");
  assert.equal(decisionError.artworkId, "failed-art-1");
});
