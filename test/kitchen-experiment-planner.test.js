import test from "node:test";
import assert from "node:assert/strict";
import { Inventory } from "../src/domain/inventory.js";
import { KitchenExperimentPlanner, validateCookingAssessment } from "../src/domain/kitchen-experiment-planner.js";

test("freeform proposal validates against real stock without consuming it", () => {
  const inventory = new Inventory([{id:"apple",name:"Apple",quantity:2,unit:"piece"}]);
  const planner = new KitchenExperimentPlanner();
  const result = planner.propose({proposal:{
    name:"苹果创意料理", ingredients:[{ingredientId:"apple",quantity:1}],
    steps:[{action:"slice",consume:[{ingredientId:"apple",quantity:1}]}]
  }, inventory});
  assert.equal(result.status,"validated");
  assert.equal(result.mode,"freeform");
  assert.equal(result.recipe.discoveryStatus,"locked","a proposal must not unlock before cooking succeeds");
  assert.equal(inventory.get("apple").quantity,2);
});

test("freeform proposal cannot invent ingredients or over-consume stock", () => {
  const inventory = new Inventory([{id:"apple",name:"Apple",quantity:1,unit:"piece"}]);
  const planner = new KitchenExperimentPlanner();
  assert.throws(()=>planner.propose({proposal:{
    ingredients:[{ingredientId:"pear",quantity:1}],steps:[{action:"mix"}]
  },inventory}),/Insufficient real stock/);
  assert.throws(()=>planner.propose({proposal:{
    ingredients:[{ingredientId:"apple",quantity:1}],
    steps:[{action:"mix",consume:[{ingredientId:"apple",quantity:2}]}]
  },inventory}),/over-consume/);
  assert.equal(inventory.get("apple").quantity,1);
});

test("low confidence cooking assessment is kept partial", () => {
  const result = validateCookingAssessment({
    outcome:"success",confidence:0.55,explanation:"Evidence is inconclusive",
    evidence:[{type:"completed_steps",value:3}]
  });
  assert.equal(result.outcome,"partial");
});

test("assessment without observable evidence is rejected", () => {
  assert.throws(()=>validateCookingAssessment({
    outcome:"success",confidence:1,explanation:"It says it tastes good",evidence:[]
  }),/observable execution evidence/);
});
