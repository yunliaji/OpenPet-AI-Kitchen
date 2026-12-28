import test from "node:test";
import assert from "node:assert/strict";
import { RecipeBook } from "../src/domain/recipe-book.js";

const ingredients=[{ingredientId:"apple",quantity:1,unit:"piece"}];
const steps=[{action:"slice",consume:[{ingredientId:"apple",quantity:1}]}];

test("successful freeform experiment unlocks a reproducible discovered recipe",()=>{
 const book=new RecipeBook();
 const result=book.recordAttempt({id:"apple-surprise",name:"苹果惊喜",mode:"freeform",ingredients,steps,outcome:"success"});
 assert.equal(result.unlockedRecipe.discoveryStatus,"unlocked");
 assert.equal(book.recipes.length,1);
});

test("failed experiment creates display-only artwork and unlocks no recipe",()=>{
 const book=new RecipeBook();
 const result=book.recordAttempt({name:"奇怪苹果汤",mode:"freeform",ingredients,steps,outcome:"failure",notes:"味道和口感不符合成功标准"});
 assert.equal(result.artwork.displayOnly,true);
 assert.equal(result.unlockedRecipe,null);
 assert.equal(book.recipes.length,0);
 assert.equal(book.artworks.length,1);
});

test("partial experiment is recorded without unlocking or creating artwork",()=>{
 const book=new RecipeBook();
 const result=book.recordAttempt({name:"试验料理",mode:"freeform",ingredients,steps,outcome:"partial"});
 assert.equal(result.unlockedRecipe,null);
 assert.equal(result.artwork,null);
 assert.equal(book.attempts.length,1);
});

test("recipe book snapshot restores unlocks and failed artwork",()=>{
 const book=new RecipeBook();
 book.recordAttempt({name:"成功料理",mode:"freeform",ingredients,steps,outcome:"success"});
 book.recordAttempt({name:"失败料理",mode:"freeform",ingredients,steps,outcome:"failure"});
 const restored=new RecipeBook();
 restored.restore(book.snapshot());
 assert.equal(restored.recipes.length,1);
 assert.equal(restored.artworks.length,1);
});
