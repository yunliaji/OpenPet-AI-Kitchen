import test from "node:test";
import assert from "node:assert/strict";
import {
  KITCHEN_GRID,
  KITCHEN_FURNITURE,
  createKitchenCollisionMap,
  getFurniture,
  getInteractionCell
} from "../src/domain/scene-layout.js";
import { KitchenNavigator } from "../src/domain/navigation.js";

test("kitchen furniture footprints become blocked navigation cells", () => {
  const nav = new KitchenNavigator({
    ...KITCHEN_GRID,
    blocked: createKitchenCollisionMap()
  });
  assert.equal(nav.isBlocked({ x: 0, y: 0 }), true);
  assert.equal(nav.isBlocked({ x: 6, y: 0 }), true);
  assert.equal(nav.isBlocked({ x: 4, y: 1 }), false);
});

test("furniture interaction positions remain walkable", () => {
  const blocked = createKitchenCollisionMap();
  for (const item of KITCHEN_FURNITURE) {
    for (const cell of item.interactionCells) {
      assert.equal(blocked.some(entry => entry.x === cell.x && entry.y === cell.y), false);
    }
  }
});

test("furniture lookup returns a copy and chooses a reachable standing cell", () => {
  const fridge = getFurniture("fridge");
  fridge.name = "改名";
  assert.equal(getFurniture("fridge").name, "冰箱");
  assert.deepEqual(getInteractionCell("fridge", { x: 4, y: 1 }), { x: 1, y: 1 });
  assert.throws(() => getInteractionCell("unknown"), /Unknown kitchen furniture/);
});

test("each kitchen station has distinct walkable interaction cells", () => {
  const blocked = createKitchenCollisionMap();
  const seen = new Set();
  const navigator = new KitchenNavigator({
    ...KITCHEN_GRID,
    blocked
  });
  for (const item of KITCHEN_FURNITURE) {
    for (const cell of item.interactionCells) {
      const key = `${cell.x},${cell.y}`;
      assert.equal(seen.has(key), false, `interaction cell is shared: ${key}`);
      seen.add(key);
      assert.equal(blocked.some(entry => entry.x === cell.x && entry.y === cell.y), false);
      assert.equal(navigator.createRoute({ x: 4, y: 1 }, cell).status === "found" ||
        navigator.createRoute({ x: 4, y: 1 }, cell).status === "already_there", true);
    }
  }
});
