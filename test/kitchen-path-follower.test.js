import test from "node:test";
import assert from "node:assert/strict";
import { KitchenNavigator } from "../src/domain/navigation.js";
import { KitchenPathFollower } from "../src/integration/kitchen-path-follower.js";

function createFollower({ onMove, maxRouteAttempts = 3, syncPosition = true } = {}) {
  let character = { cell: { x: 0, y: 1 } };
  const navigator = new KitchenNavigator({
    width: 5,
    height: 3,
    blocked: [],
    maxReplans: maxRouteAttempts
  });
  const moves = [];
  const follower = new KitchenPathFollower({
    characterProvider: { async getCharacter() { return structuredClone(character); } },
    navigatorProvider: { async getNavigator() { return navigator; } },
    characterMover: {
      async moveToCell(input) {
        moves.push(structuredClone(input.targetCell));
        const result = onMove
          ? await onMove({ ...input, character, moves })
          : { status: "arrived" };
        if (result.status === "arrived" && syncPosition) character = { cell: { ...input.targetCell } };
        return result;
      }
    },
    maxRouteAttempts
  });
  return { follower, moves, navigator, getCharacter: () => structuredClone(character) };
}

test("follows every waypoint through the host mover and verifies live position", async () => {
  const { follower, moves, getCharacter } = createFollower();
  const result = await follower.moveAlongPath({
    characterId: "canonical-pet",
    targetCell: { x: 3, y: 1 }
  });
  assert.equal(result.status, "arrived");
  assert.deepEqual(getCharacter().cell, { x: 3, y: 1 });
  assert.deepEqual(moves, [
    { x: 1, y: 1 },
    { x: 2, y: 1 },
    { x: 3, y: 1 }
  ]);
});

test("replans around a newly blocked cell instead of walking through it", async () => {
  let blockedOnce = false;
  const { follower, moves, getCharacter } = createFollower({
    onMove: async ({ targetCell }) => {
      if (!blockedOnce) {
        blockedOnce = true;
        return { status: "blocked", blockedCell: targetCell };
      }
      return { status: "arrived" };
    }
  });
  const result = await follower.moveAlongPath({
    characterId: "canonical-pet",
    targetCell: { x: 3, y: 1 }
  });
  assert.equal(result.status, "arrived");
  assert.equal(result.replans, 1);
  assert.deepEqual(getCharacter().cell, { x: 3, y: 1 });
  assert.notDeepEqual(moves[1], { x: 1, y: 1 });
});

test("does not trust an arrived response if the canonical character did not move", async () => {
  const { follower } = createFollower({
    onMove: async () => ({ status: "arrived" }),
    syncPosition: false
  });
  const result = await follower.moveAlongPath({
    characterId: "canonical-pet",
    targetCell: { x: 1, y: 1 }
  });
  assert.equal(result.status, "movement_unverified");
  assert.deepEqual(result.position, { x: 0, y: 1 });
});

test("stops immediately when the host abort signal is set", async () => {
  const controller = new AbortController();
  const { follower, moves } = createFollower({
    onMove: async () => {
      controller.abort();
      return { status: "cancelled" };
    }
  });
  const result = await follower.moveAlongPath({
    characterId: "canonical-pet",
    targetCell: { x: 3, y: 1 },
    signal: controller.signal
  });
  assert.equal(result.status, "cancelled");
  assert.equal(moves.length, 1);
});

test("rejects invalid movement dependencies and retry limits", () => {
  assert.throws(() => new KitchenPathFollower({}), /characterProvider/);
  const dependencies = {
    characterProvider: { async getCharacter() { return { cell: { x: 0, y: 0 } }; } },
    navigatorProvider: { async getNavigator() { return new KitchenNavigator({ width: 2, height: 2 }); } },
    characterMover: { async moveToCell() { return { status: "arrived" }; } }
  };
  assert.throws(() => new KitchenPathFollower({ ...dependencies, maxRouteAttempts: 0 }), /positive integer/);
});
