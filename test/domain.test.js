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

test("ingredients are consumed at their actual steps, not all at the first step", () => {
  const inventory = new Inventory([
    { id: "rice", name: "Rice", quantity: 1, unit: "cup" },
    { id: "salt", name: "Salt", quantity: 2, unit: "g" }
  ]);
  const engine = new CookingEngine({ inventory, availableTools: ["pot"], availableAppliances: ["stove"] });
  const session = engine.start({
    ...recipe,
    ingredients: [
      { ingredientId: "rice", quantity: 1 },
      { ingredientId: "salt", quantity: 2 }
    ],
    steps: [
      { action: "rinse", phase: "preparing", consume: [{ ingredientId: "rice", quantity: 1 }] },
      { action: "season", phase: "preparing", consume: [{ ingredientId: "salt", quantity: 1 }] },
      { action: "cook", phase: "cooking", consume: [{ ingredientId: "salt", quantity: 1 }] }
    ]
  });

  engine.advance(session.id, "rinse");
  assert.equal(inventory.get("rice"), null);
  assert.equal(inventory.get("salt").quantity, 2);
  engine.advance(session.id, "season");
  assert.equal(inventory.get("salt").quantity, 1);
  engine.advance(session.id, "cook");
  assert.equal(inventory.get("salt"), null);
  assert.equal(engine.complete(session.id).state, "completed");
});

test("a step validates all its ingredients before consuming any of them", () => {
  const inventory = new Inventory([
    { id: "rice", name: "Rice", quantity: 1, unit: "cup" },
    { id: "salt", name: "Salt", quantity: 1, unit: "g" }
  ]);
  const engine = new CookingEngine({ inventory, availableTools: ["pot"], availableAppliances: ["stove"] });
  const session = engine.start({
    ...recipe,
    ingredients: [
      { ingredientId: "rice", quantity: 1 },
      { ingredientId: "salt", quantity: 1 }
    ],
    steps: [{
      action: "mix",
      consume: [
        { ingredientId: "rice", quantity: 1 },
        { ingredientId: "salt", quantity: 1 }
      ]
    }]
  });

  // Simulate another kitchen action consuming some salt after cooking starts.
  inventory.consume("salt", 0.5);
  assert.throws(() => engine.advance(session.id, "mix"), /Missing ingredient: salt/);
  assert.equal(inventory.get("rice").quantity, 1);
  assert.equal(inventory.get("salt").quantity, 0.5);
});

test("recipe steps cannot consume ingredients absent from the recipe or exceed declared amounts", () => {
  const inventory = new Inventory([{ id: "rice", name: "Rice", quantity: 2, unit: "cup" }]);
  const engine = new CookingEngine({ inventory, availableTools: ["pot"], availableAppliances: ["stove"] });
  assert.throws(() => engine.start({
    ...recipe,
    ingredients: [{ ingredientId: "rice", quantity: 1 }],
    steps: [{ action: "rinse", consume: [{ ingredientId: "rice", quantity: 2 }] }]
  }), /undeclared or excessive ingredient/);
});


test("cooking steps transform ingredient states in order", () => {
  const inventory = new Inventory([{ id: "carrot", name: "Carrot", quantity: 2, unit: "piece", state: "whole" }]);
  const engine = new CookingEngine({ inventory });
  const session = engine.start({
    id: "prepared-carrot",
    name: "Prepared Carrot",
    type: "fixed",
    ingredients: [{ ingredientId: "carrot", quantity: 2 }],
    steps: [
      { action: "wash", transform: [{ ingredientId: "carrot", from: "whole", to: "washed" }] },
      { action: "chop", transform: [{ ingredientId: "carrot", from: "washed", to: "chopped" }] }
    ]
  });

  engine.advance(session.id, "wash");
  assert.equal(inventory.get("carrot").state, "washed");
  engine.advance(session.id, "chop");
  assert.equal(inventory.get("carrot").state, "chopped");
});

test("invalid ingredient state prevents every mutation in the step", () => {
  const inventory = new Inventory([
    { id: "carrot", name: "Carrot", quantity: 2, unit: "piece", state: "whole" },
    { id: "salt", name: "Salt", quantity: 1, unit: "g" }
  ]);
  const engine = new CookingEngine({ inventory });
  const session = engine.start({
    id: "invalid-preparation",
    name: "Invalid Preparation",
    type: "fixed",
    ingredients: [
      { ingredientId: "carrot", quantity: 2 },
      { ingredientId: "salt", quantity: 1 }
    ],
    steps: [{
      action: "season",
      consume: [{ ingredientId: "salt", quantity: 1 }],
      transform: [{ ingredientId: "carrot", from: "washed", to: "chopped" }]
    }]
  });

  assert.throws(() => engine.advance(session.id, "season"), /Invalid ingredient state/);
  assert.equal(inventory.get("carrot").state, "whole");
  assert.equal(inventory.get("salt").quantity, 1);
});

test("inventory rejects invalid ingredient states", () => {
  assert.throws(() => new Inventory([
    { id: "carrot", name: "Carrot", quantity: 1, unit: "piece", state: "teleported" }
  ]), /ingredient.state is invalid/);
  const inventory = new Inventory([{ id: "carrot", name: "Carrot", quantity: 1, unit: "piece" }]);
  assert.throws(() => inventory.transform("carrot", "teleported"), /Invalid ingredient state/);
});


test("finite pantry staples run out after their declared number of uses", () => {
  const inventory = new Inventory([
    { id: "rice", name: "Rice", quantity: 10, unit: "uses" },
    { id: "oil", name: "Oil", quantity: 15, unit: "uses" }
  ]);
  const engine = new CookingEngine({ inventory });
  for (let day = 0; day < 10; day += 1) {
    const session = engine.start({
      id: `rice-meal-${day}`, name: "Rice meal", type: "fixed",
      ingredients: [{ ingredientId: "rice", quantity: 1 }, { ingredientId: "oil", quantity: 1 }],
      steps: [{ action: "cook", consume: [
        { ingredientId: "rice", quantity: 1 },
        { ingredientId: "oil", quantity: 1 }
      ] }]
    });
    engine.advance(session.id, "cook");
    engine.complete(session.id);
  }
  assert.equal(inventory.get("rice"), null);
  assert.equal(inventory.get("oil").quantity, 5);
});
