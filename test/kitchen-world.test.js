import test from "node:test";
import assert from "node:assert/strict";
import { KitchenWorld } from "../src/domain/kitchen-world.js";

const counter = {
  id: "prep-counter",
  name: "Preparation counter",
  kind: "counter",
  zone: "preparation",
  position: { x: 4, y: 3 },
  interactionRange: 1.5
};

test("kitchen objects are listed by zone and returned as copies", () => {
  const world = new KitchenWorld([counter, {
    id: "stove", name: "Stove", zone: "cooking", position: { x: 8, y: 3 }
  }]);
  const listed = world.listObjects("preparation");
  assert.equal(listed.length, 1);
  listed[0].name = "changed";
  assert.equal(world.getObject("prep-counter").name, "Preparation counter");
});

test("interaction requires the character to reach the object", () => {
  const world = new KitchenWorld([counter]);
  const farAway = { position: { x: 0, y: 0 } };
  assert.equal(world.canInteract(farAway, "prep-counter"), false);
  assert.throws(
    () => world.beginInteraction("openpet-main", farAway, "prep-counter", "chopping"),
    /not within interaction range/
  );
});

test("an object is occupied until its owner ends the interaction", () => {
  const world = new KitchenWorld([counter]);
  const character = { position: { x: 4, y: 4 } };
  world.beginInteraction("openpet-main", character, "prep-counter", "chopping");
  assert.equal(world.canInteract(character, "prep-counter"), false);
  assert.throws(
    () => world.beginInteraction("another-character", character, "prep-counter", "cleaning"),
    /occupied/
  );
  assert.throws(
    () => world.endInteraction("another-character", "prep-counter"),
    /does not own/
  );
  const released = world.endInteraction("openpet-main", "prep-counter", "ready");
  assert.equal(released.occupiedBy, null);
  assert.equal(released.state, "ready");
});

test("unavailable objects cannot be used or disabled while occupied", () => {
  const world = new KitchenWorld([counter]);
  const character = { position: { x: 4, y: 3 } };
  world.setAvailability("prep-counter", false);
  assert.equal(world.canInteract(character, "prep-counter"), false);
  assert.throws(
    () => world.beginInteraction("openpet-main", character, "prep-counter", "chopping"),
    /unavailable/
  );
  world.setAvailability("prep-counter", true);
  world.beginInteraction("openpet-main", character, "prep-counter", "chopping");
  assert.throws(() => world.setAvailability("prep-counter", false), /occupied/);
});

test("duplicate and invalid scene objects are rejected", () => {
  const world = new KitchenWorld([counter]);
  assert.throws(() => world.addObject(counter), /already exists/);
  assert.throws(() => new KitchenWorld([{ ...counter, position: { x: NaN, y: 2 } }]), /finite/);
});
