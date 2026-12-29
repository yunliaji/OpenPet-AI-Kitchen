import test from "node:test";
import assert from "node:assert/strict";
import { cellToScenePoint } from "../src/domain/scene-coordinates.js";

test("maps worktop interaction row to the character standing height",()=>{
  assert.deepEqual(cellToScenePoint({x:8,y:1}),{x:732,y:-55});
});
test("maps dining row lower in the scene than the worktop row",()=>{
  assert.equal(cellToScenePoint({x:8,y:2}).y,0);
  assert.ok(cellToScenePoint({x:8,y:2}).y>cellToScenePoint({x:8,y:1}).y);
});
test("rejects cells outside the kitchen grid",()=>{
  assert.throws(()=>cellToScenePoint({x:11,y:1}),TypeError);
  assert.throws(()=>cellToScenePoint({x:2,y:3}),TypeError);
});