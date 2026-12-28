import test from "node:test";
import assert from "node:assert/strict";
import { Inventory } from "../src/domain/inventory.js";
import { CookingEngine } from "../src/domain/cooking.js";
import { KitchenWorld } from "../src/domain/kitchen-world.js";
import { KitchenWorkflow } from "../src/domain/kitchen-workflow.js";

function setup() {
  const inventory = new Inventory([{ id: "carrot", name: "Carrot", quantity: 1, unit: "piece", state: "whole" }]);
  const cookingEngine = new CookingEngine({ inventory });
  const kitchenWorld = new KitchenWorld([{
    id: "sink", name: "Sink", zone: "cleaning", position: { x: 2, y: 2 }, interactionRange: 1
  }]);
  const session = cookingEngine.start({
    id: "washed-carrot", name: "Washed Carrot", type: "fixed",
    ingredients: [{ ingredientId: "carrot", quantity: 1 }],
    steps: [{ action: "wash", phase: "preparing", workstationId: "sink",
      transform: [{ ingredientId: "carrot", from: "whole", to: "washed" }] }]
  });
  return { inventory, cookingEngine, kitchenWorld, session, workflow: new KitchenWorkflow({ cookingEngine, kitchenWorld }) };
}

test("a cooking action changes inventory only through an in-range workstation interaction", () => {
  const { inventory, kitchenWorld, session, workflow } = setup();
  const character = { position: { x: 2, y: 2 } };
  const result = workflow.executeStep({
    sessionId: session.id, characterId: "openpet-main", character, action: "wash", workstationId: "sink"
  });
  assert.equal(inventory.get("carrot").state, "washed");
  assert.equal(result.session.state, "ready_to_serve");
  assert.equal(result.workstation.state, "preparing");
  assert.equal(kitchenWorld.getObject("sink").occupiedBy, null);
});

test("a failed station action releases the station without changing ingredient state", () => {
  const { inventory, kitchenWorld, session, workflow } = setup();
  inventory.transform("carrot", "chopped", "whole");
  assert.throws(() => workflow.executeStep({
    sessionId: session.id, characterId: "openpet-main",
    character: { position: { x: 2, y: 2 } }, action: "wash", workstationId: "sink"
  }), /Invalid ingredient state/);
  assert.equal(inventory.get("carrot").state, "chopped");
  assert.equal(kitchenWorld.getObject("sink").occupiedBy, null);
  assert.equal(kitchenWorld.getObject("sink").state, "idle");
});

test("the character must reach the correct workstation before the step executes", () => {
  const { inventory, session, workflow } = setup();
  assert.throws(() => workflow.executeStep({
    sessionId: session.id, characterId: "openpet-main",
    character: { position: { x: 0, y: 0 } }, action: "wash", workstationId: "sink"
  }), /not within interaction range/);
  assert.equal(inventory.get("carrot").state, "whole");
});
