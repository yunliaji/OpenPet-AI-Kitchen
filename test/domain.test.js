import test from "node:test";
import assert from "node:assert/strict";
import { Inventory } from "../src/domain/inventory.js";
import { CookingEngine } from "../src/domain/cooking.js";

const recipe = {
  id: "simple-rice",
  name: "Simple Rice",
  type: "fixed",
  ingredients: [{ ingredientId: "rice", quantity: 1 }],
  tools: ["pot"],
  appliances: ["stove"],
  steps: [
    { action: "rinse", phase: "preparing", consume: [{ ingredientId: "rice", quantity: 1 }] },
    { action: "cook", phase: "cooking" }
  ]
};

test("inventory refuses to consume unavailable quantities", () => {
  const inventory = new Inventory([{ id: "rice", name: "Rice", quantity: 1, unit: "cup" }]);
  assert.throws(() => inventory.consume("rice", 2), /Insufficient ingredient/);
  assert.equal(inventory.get("rice").quantity, 1);
});

test("cooking refuses to start without ingredients or equipment", () => {
  const inventory = new Inventory([]);
  const engine = new CookingEngine({ inventory, availableTools: ["pot"], availableAppliances: ["stove"] });
  assert.throws(() => engine.start(recipe), /Missing ingredient/);
});

test("cooking requires ordered steps and explicit completion", () => {
  const inventory = new Inventory([{ id: "rice", name: "Rice", quantity: 1, unit: "cup" }]);
  const engine = new CookingEngine({ inventory, availableTools: ["pot"], availableAppliances: ["stove"] });
  const session = engine.start(recipe);
  assert.throws(() => engine.advance(session.id, "cook"), /Invalid step/);
  engine.advance(session.id, "rinse");
  assert.throws(() => engine.complete(session.id), /All validated cooking steps/);
  engine.advance(session.id, "cook");
  assert.equal(engine.complete(session.id).state, "completed");
  assert.equal(inventory.get("rice"), null);
});

test("locked discovered recipes cannot be started", () => {
  const inventory = new Inventory([{ id: "rice", name: "Rice", quantity: 1, unit: "cup" }]);
  const engine = new CookingEngine({ inventory, availableTools: ["pot"], availableAppliances: ["stove"] });
  assert.throws(() => engine.start({ ...recipe, type: "discovered", discoveryStatus: "locked" }), /Recipe is locked/);
});
