import test from "node:test";
import assert from "node:assert/strict";
import { Inventory } from "../src/domain/inventory.js";
import { CookingEngine } from "../src/domain/cooking.js";
import { KitchenWorld } from "../src/domain/kitchen-world.js";
import { KitchenNavigator } from "../src/domain/navigation.js";
import { KitchenPlanner } from "../src/domain/kitchen-planner.js";
import { KitchenWorkflow } from "../src/domain/kitchen-workflow.js";
import { KitchenRecipeExecutor } from "../src/integration/kitchen-recipe-executor.js";

function setup({ movementStatus = "arrived" } = {}) {
  const inventory = new Inventory([
    { id: "carrot", name: "胡萝卜", quantity: 1, unit: "根", state: "whole" }
  ]);
  const recipe = {
    id: "washed-carrot",
    name: "清洗胡萝卜",
    type: "fixed",
    discoveryStatus: "unlocked",
    ingredients: [{ ingredientId: "carrot", quantity: 1 }],
    steps: [{
      action: "wash",
      workstationId: "sink",
      phase: "preparing",
      transform: [{ ingredientId: "carrot", from: "whole", to: "washed" }]
    }]
  };
  const cookingEngine = new CookingEngine({ inventory });
  const kitchenWorld = new KitchenWorld([{
    id: "sink", name: "水槽", zone: "cleaning",
    position: { x: 2, y: 1 }, interactionRange: 1
  }]);
  let character = { cell: { x: 0, y: 1 }, position: { x: 0, y: 1 } };
  const navigator = new KitchenNavigator({ width: 4, height: 3, blocked: [{ x: 1, y: 1 }] });
  const events = [];
  const executor = new KitchenRecipeExecutor({
    stateProvider: {
      async getState() {
        return {
          characterId: "canonical-pet",
          inventory,
          unlockedRecipes: [recipe],
          availableTools: [],
          availableAppliances: []
        };
      }
    },
    cookingEngine,
    kitchenPlanner: new KitchenPlanner(),
    workflow: new KitchenWorkflow({ cookingEngine, kitchenWorld }),
    movementController: {
      async moveAlongPath({ targetCell }) {
        if (movementStatus !== "arrived") return { status: movementStatus };
        character = { cell: { ...targetCell }, position: { x: 2, y: 1 } };
        return { status: "arrived" };
      }
    },
    characterProvider: { async getCharacter() { return structuredClone(character); } },
    kitchenWorld,
    navigatorProvider: { async getNavigator() { return navigator; } },
    layoutProvider: { async getLayout() { return { workstationCells: { sink: { x: 2, y: 1 } } }; } },
    onProgress: event => events.push(event.status)
  });
  return { inventory, cookingEngine, executor, events, recipe, setCharacter(next) { character = structuredClone(next); } };
}

test("executes a recipe only after navigation reaches its real workstation", async () => {
  const { inventory, executor, events, recipe } = setup();
  const result = await executor.execute({ decision: { activity: "cook_recipe", recipeId: recipe.id } });
  assert.equal(result.status, "completed");
  assert.equal(result.session.state, "completed");
  assert.equal(inventory.get("carrot").state, "washed");
  assert.deepEqual(result.executedSteps.map(step => step.action), ["wash"]);
  assert.deepEqual(events, ["started", "step_completed", "completed"]);
});

test("does not execute a cooking step when movement fails", async () => {
  const { inventory, executor, cookingEngine, events, recipe } = setup({ movementStatus: "blocked" });
  await assert.rejects(
    executor.execute({ decision: { activity: "cook_recipe", recipeId: recipe.id } }),
    error => {
      assert.match(error.message, /did not reach workstation/);
      assert.equal(error.executionEvidence.executionStatus, "interrupted");
      assert.equal(error.executionEvidence.executedSteps.length, 0);
      return true;
    }
  );
  assert.equal(inventory.get("carrot").state, "whole");
  assert.equal([...cookingEngine.sessions.values()][0].state, "cancelled");
  assert.deepEqual(events, ["started", "interrupted"]);
});

test("refuses a locked or unavailable recipe before creating a cooking session", async () => {
  const { cookingEngine, executor } = setup();
  await assert.rejects(
    executor.execute({ decision: { activity: "cook_recipe", recipeId: "unknown" } }),
    /not currently unlocked/
  );
  assert.equal(cookingEngine.sessions.size, 0);
});

test("cancellation stops before a workstation step and preserves only verified evidence", async () => {
  const { inventory, executor, cookingEngine, recipe } = setup();
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    executor.execute({
      decision: { activity: "cook_recipe", recipeId: recipe.id },
      signal: controller.signal
    }),
    error => {
      assert.match(error.message, /cancelled/);
      assert.equal(error.executionEvidence.executionStatus, "interrupted");
      assert.equal(error.executionEvidence.executedSteps.length, 0);
      return true;
    }
  );
  assert.equal(inventory.get("carrot").state, "whole");
  assert.equal([...cookingEngine.sessions.values()][0].state, "cancelled");
});

test("transfers ingredients to the step workstation before executing the cooking action", async () => {
  const { inventory, executor, events, recipe, setCharacter } = setup();
  recipe.steps[0].transfers = [{
    ingredientId: "carrot",
    sourceObjectId: "fridge",
    sourceLocation: "fridge",
    destinationLocation: "station:sink"
  }];
  const calls = [];
  executor.itemTransferExecutor = {
    async transfer(input) {
      calls.push(input);
      setCharacter({ cell: { x: 2, y: 1 }, position: { x: 2, y: 1 } });
      return { status: "transferred", ingredient: { id: input.ingredientId } };
    }
  };
  const result = await executor.execute({
    decision: { activity: "cook_recipe", recipeId: recipe.id }
  });
  assert.equal(result.status, "completed");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].ingredientId, "carrot");
  assert.equal(calls[0].sourceObjectId, "fridge");
  assert.equal(calls[0].destinationObjectId, "sink");
  assert.equal(calls[0].destinationLocation, "station:sink");
  assert.ok(events.includes("step_completed"));
});

test("refuses recipe transfers when the real item transfer executor is not connected", async () => {
  const { inventory, executor, recipe } = setup();
  recipe.steps[0].transfers = [{
    ingredientId: "carrot",
    sourceObjectId: "fridge",
    sourceLocation: "fridge",
    destinationLocation: "station:sink"
  }];
  await assert.rejects(
    executor.execute({ decision: { activity: "cook_recipe", recipeId: recipe.id } }),
    /no itemTransferExecutor is connected/
  );
  assert.equal(inventory.get("carrot").state, "whole");
});


test("plays the host action presentation before committing the cooking step", async () => {
  const { inventory, executor, events, recipe } = setup();
  const calls = [];
  executor.actionPresenter = {
    async playStep(input) {
      calls.push(input);
      return { status: "completed" };
    }
  };
  const result = await executor.execute({
    decision: { activity: "cook_recipe", recipeId: recipe.id }
  });
  assert.equal(result.status, "completed");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].action, "wash");
  assert.equal(calls[0].phase, "preparing");
  assert.equal(calls[0].workstationId, "sink");
  assert.ok(events.indexOf("started") < events.indexOf("step_completed"));
  assert.equal(inventory.get("carrot").state, "washed");
});

test("does not commit a cooking step when its visual action presenter fails", async () => {
  const { inventory, executor, cookingEngine, recipe } = setup();
  executor.actionPresenter = {
    async playStep() {
      return { status: "interrupted" };
    }
  };
  await assert.rejects(
    executor.execute({ decision: { activity: "cook_recipe", recipeId: recipe.id } }),
    /Action presentation did not complete/
  );
  assert.equal(inventory.get("carrot").state, "whole");
  assert.equal([...cookingEngine.sessions.values()][0].state, "cancelled");
});
