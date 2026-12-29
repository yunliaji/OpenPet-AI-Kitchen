import test from "node:test";
import assert from "node:assert/strict";
import { BrowserKitchenActionPresenter } from "../web/browser-kitchen-action-presenter.js";

function fakeElement(initial = ["walking"]) {
  const classes = new Set(initial);
  const events = [];
  return {
    classList: {
      add(...names) { names.forEach(name => classes.add(name)); },
      remove(...names) { names.forEach(name => classes.delete(name)); },
      [Symbol.iterator]() { return classes[Symbol.iterator](); },
      contains(name) { return classes.has(name); }
    },
    events,
    dispatchEvent(event) { events.push(event); return true; }
  };
}

test("plays a named action class and reports completion", async () => {
  const element = fakeElement();
  const states = [];
  const presenter = new BrowserKitchenActionPresenter({
    characterElement: element,
    durationMs: 0,
    onState: event => states.push(event.status)
  });
  const result = await presenter.playStep({
    action: "chop", workstationId: "prep-counter", stepIndex: 1
  });
  assert.deepEqual(result, { status: "completed" });
  assert.deepEqual(states, ["started", "completed"]);
  assert.equal(element.classList.contains("action-chop"), false);
  assert.equal(element.classList.contains("walking"), true);
  assert.equal(element.events.length, 2);
});

test("does not start an animation when already cancelled", async () => {
  const element = fakeElement();
  const controller = new AbortController();
  controller.abort();
  const presenter = new BrowserKitchenActionPresenter({ characterElement: element, durationMs: 0 });
  const result = await presenter.playStep({ action: "wash", signal: controller.signal });
  assert.deepEqual(result, { status: "interrupted" });
  assert.equal(element.events.length, 0);
});

test("cancellation interrupts the animation and restores prior character classes", async () => {
  const element = fakeElement(["walking"]);
  const controller = new AbortController();
  const presenter = new BrowserKitchenActionPresenter({ characterElement: element, durationMs: 100 });
  const pending = presenter.playStep({ action: "mix", signal: controller.signal });
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(element.classList.contains("action-mix"), true);
  controller.abort();
  const result = await pending;
  assert.deepEqual(result, { status: "interrupted" });
  assert.equal(element.classList.contains("action-mix"), false);
  assert.equal(element.classList.contains("walking"), true);
});

test("uses action-specific classes that activate the layered tool poses", async () => {
  for (const [action, expectedClass] of [
    ["wash", "action-wash"],
    ["chop", "action-chop"],
    ["mix", "action-mix"],
    ["cook", "action-cook"]
  ]) {
    const element = fakeElement();
    let activeClass = null;
    const originalAdd = element.classList.add;
    element.classList.add = (...names) => {
      originalAdd(...names);
      activeClass = names.find(name => name.startsWith("action-")) ?? activeClass;
    };
    const presenter = new BrowserKitchenActionPresenter({
      characterElement: element,
      durationMs: 0
    });
    await presenter.playStep({ action });
    assert.equal(activeClass, expectedClass);
  }
});
