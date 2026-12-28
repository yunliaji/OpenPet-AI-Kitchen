import test from "node:test";
import assert from "node:assert/strict";
import { Inventory } from "../src/domain/inventory.js";
import { KitchenWorld } from "../src/domain/kitchen-world.js";
import { KitchenNavigator } from "../src/domain/navigation.js";
import { KitchenPlanner } from "../src/domain/kitchen-planner.js";

const recipe = (id, overrides = {}) => ({
  id, name: id, type: "fixed",
  ingredients: [{ ingredientId: "carrot", quantity: 1 }],
  tools: ["knife"], appliances: ["stove"],
  steps: [{ action: "chop", workstationId: "prep-counter", tools: ["knife"] }],
  ...overrides
});

function setup() {
  const inventory = new Inventory([
    { id: "carrot", name: "Carrot", quantity: 2, unit: "piece" }
  ]);
  const kitchenWorld = new KitchenWorld([
    { id: "prep-counter", name: "Prep Counter", zone: "prep", position: { x: 2, y: 1 } },
    { id: "stove", name: "Stove", zone: "cooking", position: { x: 4, y: 1 } }
  ]);
  const navigator = new KitchenNavigator({ width: 6, height: 3, blocked: [{ x: 1, y: 1 }] });
  const planner = new KitchenPlanner();
  const options = {
    inventory, kitchenWorld, navigator, characterCell: { x: 0, y: 1 },
    workstationCells: { "prep-counter": { x: 2, y: 1 }, stove: { x: 4, y: 1 } },
    availableTools: ["knife"], availableAppliances: ["stove"]
  };
  return { inventory, planner, options };
}

test("selects a feasible recipe and returns a real route around blocked cells", () => {
  const { planner, options } = setup();
  const result = planner.plan({
    ...options,
    recipes: [
      recipe("missing-oven", { appliances: ["oven"] }),
      recipe("carrot-dish", { priority: 2 })
    ]
  });
  assert.equal(result.status, "planned");
  assert.equal(result.plan.recipe.id, "carrot-dish");
  assert.equal(result.plan.steps[0].workstationId, "prep-counter");
  assert.ok(result.plan.steps[0].path.length > 0);
  assert.equal(result.candidates.find(item => item.recipeId === "missing-oven").feasible, false);
});

test("rejects recipes with missing ingredients without inventing stock", () => {
  const { inventory, planner, options } = setup();
  inventory.consume("carrot", 2);
  const result = planner.plan({ ...options, recipes: [recipe("carrot-dish")] });
  assert.equal(result.status, "no_feasible_recipe");
  assert.match(result.candidates[0].reason, /缺少食材/);
  assert.equal(inventory.list().length, 0);
});

test("rejects a recipe when its required workstation is unavailable", () => {
  const { planner, options } = setup();
  options.kitchenWorld.setAvailability("prep-counter", false);
  const result = planner.plan({ ...options, recipes: [recipe("carrot-dish")] });
  assert.equal(result.status, "no_feasible_recipe");
  assert.match(result.candidates[0].reason, /工作台不可用/);
});

test("rejects a recipe when its workstation cannot be reached", () => {
  const { planner, options } = setup();
  options.workstationCells["prep-counter"] = { x: 1, y: 1 };
  const result = planner.plan({ ...options, recipes: [recipe("carrot-dish")] });
  assert.equal(result.status, "no_feasible_recipe");
  assert.match(result.candidates[0].reason, /无法到达工作台/);
});

test("uses preferred recipe and stable recipe-id tie breaking", () => {
  const { planner, options } = setup();
  const result = planner.plan({
    ...options,
    recipes: [recipe("z-dish"), recipe("a-dish")],
    preferredRecipeId: "z-dish"
  });
  assert.equal(result.plan.recipe.id, "z-dish");
  const tied = planner.plan({ ...options, recipes: [recipe("z-dish"), recipe("a-dish")] });
  assert.equal(tied.plan.recipe.id, "a-dish");
});

test("planning never consumes or transforms inventory", () => {
  const { inventory, planner, options } = setup();
  const before = inventory.list();
  planner.plan({ ...options, recipes: [recipe("carrot-dish")] });
  assert.deepEqual(inventory.list(), before);
});

test("locked recipes are not selected", () => {
  const { planner, options } = setup();
  const result = planner.plan({
    ...options,
    recipes: [recipe("locked-dish", { type: "discovered", discoveryStatus: "locked" })]
  });
  assert.equal(result.status, "no_feasible_recipe");
  assert.match(result.candidates[0].reason, /尚未解锁/);
});
