import test from "node:test";
import assert from "node:assert/strict";
import { RecipeBook } from "../src/domain/recipe-book.js";
import { FailedCookingDecision } from "../src/domain/failed-cooking-decision.js";

function setup() {
  const book = new RecipeBook();
  const recorded = book.recordAttempt({
    name: "失败实验", mode: "freeform",
    ingredients: [{ ingredientId: "apple", quantity: 1 }],
    steps: [{ action: "slice" }], outcome: "failure"
  });
  return { book, artwork: recorded.artwork, decisions: new FailedCookingDecision({ recipeBook: book }) };
}

test("discard resolves the artwork while preserving its archive record", () => {
  const { book, artwork, decisions } = setup();
  decisions.decide({ artworkId: artwork.id, choice: "discard" });
  assert.equal(book.artworks[0].resolution, "discarded");
  assert.equal(book.artworks.length, 1);
});

test("kept artwork is explicitly marked pending human confirmation", () => {
  const { book, artwork, decisions } = setup();
  decisions.decide({ artworkId: artwork.id, choice: "keep_for_human" });
  assert.equal(book.artworks[0].resolution, "kept_for_human");
});

test("a failed artwork can only be resolved once", () => {
  const { artwork, decisions } = setup();
  decisions.decide({ artworkId: artwork.id, choice: "discard" });
  assert.throws(() => decisions.decide({ artworkId: artwork.id, choice: "keep_for_human" }), /already been resolved/);
});
