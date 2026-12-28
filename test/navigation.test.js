import test from "node:test";
import assert from "node:assert/strict";
import { KitchenNavigator } from "../src/domain/navigation.js";

test("finds a route around a blocked aisle instead of walking through furniture", () => {
  const nav = new KitchenNavigator({
    width: 7, height: 5,
    blocked: [{ x: 2, y: 1 }, { x: 2, y: 2 }, { x: 2, y: 3 }]
  });
  const result = nav.findPath({ x: 0, y: 2 }, { x: 5, y: 2 });
  assert.equal(result.status, "found");
  assert.ok(result.path.length > 6);
  assert.ok(result.path.every(cell => !nav.isBlocked(cell)));
});

test("reports when the destination is blocked or no route exists", () => {
  const nav = new KitchenNavigator({
    width: 5, height: 5,
    blocked: [
      { x: 2, y: 1 }, { x: 2, y: 2 }, { x: 2, y: 3 },
      { x: 1, y: 2 }, { x: 3, y: 2 }
    ]
  });
  assert.equal(nav.findPath({ x: 0, y: 0 }, { x: 2, y: 2 }).status, "blocked_goal");
  const enclosed = new KitchenNavigator({
    width: 5, height: 5,
    blocked: [{ x: 1, y: 0 }, { x: 0, y: 1 }]
  });
  assert.equal(enclosed.findPath({ x: 0, y: 0 }, { x: 4, y: 4 }).status, "no_path");
});

test("replans when a new obstacle appears on the route", () => {
  const nav = new KitchenNavigator({ width: 6, height: 4 });
  const route = nav.createRoute({ x: 0, y: 1 }, { x: 5, y: 1 });
  assert.equal(route.status, "found");
  assert.deepEqual(route.path[0], { x: 1, y: 1 });
  nav.replan(route, { x: 0, y: 1 }, { x: 1, y: 1 });
  assert.equal(route.status, "found");
  assert.notDeepEqual(route.path[0], { x: 1, y: 1 });
});

test("detects repeated lack of movement and stops retrying after the replan limit", () => {
  const nav = new KitchenNavigator({ width: 5, height: 5, maxReplans: 1 });
  const route = nav.createRoute({ x: 0, y: 0 }, { x: 4, y: 4 });
  nav.reportProgress(route, { x: 0, y: 0 });
  nav.reportProgress(route, { x: 0, y: 0 });
  assert.equal(route.replans, 1);
  assert.equal(route.status, "found");
  nav.reportProgress(route, { x: 0, y: 0 });
  nav.reportProgress(route, { x: 0, y: 0 });
  assert.equal(route.status, "replan_limit");
  assert.deepEqual(route.path, []);
});

test("does not cut diagonally through a blocked corner", () => {
  const nav = new KitchenNavigator({
    width: 3, height: 3, allowDiagonal: true,
    blocked: [{ x: 1, y: 0 }, { x: 0, y: 1 }]
  });
  assert.equal(nav.findPath({ x: 0, y: 0 }, { x: 2, y: 2 }).status, "no_path");
});
