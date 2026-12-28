import test from "node:test";
import assert from "node:assert/strict";
import { Inventory } from "../src/domain/inventory.js";
import { RecipeBook } from "../src/domain/recipe-book.js";
import { KitchenExperimentPlanner } from "../src/domain/kitchen-experiment-planner.js";
import { FailedCookingDecision } from "../src/domain/failed-cooking-decision.js";
function setup() {
  const book=new RecipeBook();
  const failed=book.recordAttempt({name:"失败的苹果料理",mode:"freeform",
    ingredients:[{ingredientId:"apple",quantity:1,unit:"piece"}],
    steps:[{action:"burn",consume:[{ingredientId:"apple",quantity:1}]}],
    outcome:"failure",notes:"实验结果不符合预期"});
  return {artwork:failed.artwork,decisions:new FailedCookingDecision({recipeBook:book})};
}
test("keep for human does not claim the failed dish is safe",()=>{
  const {artwork,decisions}=setup();
  const result=decisions.decide({artworkId:artwork.id,choice:"keep_for_human"});
  assert.equal(result.result.displayStatus,"kept_for_human");
  assert.equal(result.result.humanServingStatus,"pending_human_confirmation");
  assert.equal(result.result.safeToEat,false);
});
test("discard records the pet's choice",()=>{
  const {artwork,decisions}=setup();
  assert.equal(decisions.decide({artworkId:artwork.id,choice:"discard"}).result.displayStatus,"discarded");
});
test("retry cannot refund or reuse ingredients consumed by the failed attempt",()=>{
  const {artwork,decisions}=setup();
  const inventory=new Inventory([{id:"apple",name:"Apple",quantity:1,unit:"piece"}]);
  inventory.consume("apple",1);
  assert.throws(()=>decisions.decide({artworkId:artwork.id,choice:"retry",planner:new KitchenExperimentPlanner(),inventory,
    retryProposal:{ingredients:[{ingredientId:"apple",quantity:1}],steps:[{action:"slice",consume:[{ingredientId:"apple",quantity:1}]}]}}),/Insufficient real stock/);
});
test("retry validates a fresh proposal without consuming stock during planning",()=>{
  const {artwork,decisions}=setup();
  const inventory=new Inventory([{id:"apple",name:"Apple",quantity:2,unit:"piece"}]);
  const result=decisions.decide({artworkId:artwork.id,choice:"retry",planner:new KitchenExperimentPlanner(),inventory,
    retryProposal:{name:"重新制作",ingredients:[{ingredientId:"apple",quantity:1}],steps:[{action:"slice",consume:[{ingredientId:"apple",quantity:1}]}]}});
  assert.equal(result.result.status,"validated");
  assert.equal(inventory.get("apple").quantity,2);
});
test("invalid choice and missing artwork are rejected",()=>{
  const {artwork,decisions}=setup();
  assert.throws(()=>decisions.decide({artworkId:artwork.id,choice:"eat"}),/choice must be/);
  assert.throws(()=>decisions.decide({artworkId:"missing",choice:"discard"}),/Unknown failed artwork/);
});
