import test from "node:test";
import assert from "node:assert/strict";
import { resolveCharacterPose } from "../src/domain/character-pose.js";

test("fridge interaction selects a back-facing pose", () => {
  const pose = resolveCharacterPose({ direction: "back", action: "open_fridge" });
  assert.equal(pose.pose, "fridge");
  assert.equal(pose.view, "back");
  assert.equal(pose.asset, "fridge-back.webp");
});

test("side work uses side-facing action poses", () => {
  for (const action of ["wash", "chop", "mix", "cook", "clean"]) {
    const pose = resolveCharacterPose({ direction: "left", action });
    assert.equal(pose.view, "side");
    assert.equal(pose.asset, `${action === "chop" ? "chop" : action}-side.webp`);
  }
});

test("walking respects front, side and back movement direction", () => {
  assert.equal(resolveCharacterPose({ direction: "front", action: "walk" }).asset, "walk-front.webp");
  assert.equal(resolveCharacterPose({ direction: "left", action: "walk" }).asset, "walk-side.webp");
  assert.equal(resolveCharacterPose({ direction: "back", action: "walk" }).asset, "walk-back.webp");
});

test("unknown actions safely fall back to idle without changing direction", () => {
  const pose = resolveCharacterPose({ direction: "back-right", action: "teleport" });
  assert.equal(pose.action, "idle");
  assert.equal(pose.view, "side");
  assert.equal(pose.mirrored, true);
});

test("invalid directions are rejected", () => {
  assert.throws(() => resolveCharacterPose({ direction: "upside-down" }), /Unsupported character direction/);
});

test("back three-quarter directions remain back-facing", () => {
  assert.equal(resolveCharacterPose({ direction: "back-left", action: "idle" }).view, "back");
  assert.equal(resolveCharacterPose({ direction: "back-right", action: "idle" }).view, "back");
});
