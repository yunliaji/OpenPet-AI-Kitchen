import test from "node:test";
import assert from "node:assert/strict";
import { KitchenAutonomyRuntime } from "../src/integration/kitchen-autonomy-runtime.js";

function setup(activity = "clean") {
  const calls = [];
  const states = [{ revision: 1 }, { revision: 2 }];
  const runtime = new KitchenAutonomyRuntime({
    coordinator: { async decide(state) { calls.push(["decide", state]); return { activity }; } },
    stateProvider: { async getState() { return states.shift() ?? { revision: 3 }; } },
    actionHandler: { async execute(decision, context) { calls.push(["execute", decision, context]); return "accepted"; } },
    onState: state => calls.push(["state", state.status]),
    intervalMs: 60000
  });
  return { runtime, calls };
}

test("requires an explicit start before a decision tick", async () => {
  const { runtime } = setup();
  assert.deepEqual(await runtime.tick(), { status: "stopped" });
});

test("dispatches a validated decision with freshly read state", async () => {
  const { runtime, calls } = setup("eat");
  runtime.start();
  const result = await runtime.tick();
  assert.equal(result.status, "dispatched");
  assert.deepEqual(calls.find(call => call[0] === "execute")[2].state, { revision: 2 });
  runtime.stop();
});

test("no_action does not invoke the action handler", async () => {
  const { runtime, calls } = setup("no_action");
  runtime.start();
  assert.equal((await runtime.tick()).status, "idle");
  assert.equal(calls.some(call => call[0] === "execute"), false);
  runtime.stop();
});

test("overlapping ticks are rejected while a decision is pending", async () => {
  let release;
  const runtime = new KitchenAutonomyRuntime({
    coordinator: { decide: () => new Promise(resolve => { release = resolve; }) },
    stateProvider: { async getState() { return {}; } },
    actionHandler: { async execute() {} }
  });
  runtime.start();
  const first = runtime.tick();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(await runtime.tick(), { status: "busy" });
  release({ activity: "no_action" });
  await first;
  runtime.stop();
});

test("provider errors are surfaced without fallback actions", async () => {
  let executions = 0;
  const runtime = new KitchenAutonomyRuntime({
    coordinator: { async decide() { throw new Error("canonical core offline"); } },
    stateProvider: { async getState() { return {}; } },
    actionHandler: { async execute() { executions += 1; } }
  });
  runtime.start();
  await assert.rejects(() => runtime.tick(), /canonical core offline/);
  assert.equal(executions, 0);
  runtime.stop();
});

test("start and stop are idempotent", () => {
  const { runtime } = setup();
  assert.equal(runtime.start(), true);
  assert.equal(runtime.start(), false);
  assert.equal(runtime.stop(), true);
  assert.equal(runtime.stop(), false);
});
