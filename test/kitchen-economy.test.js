import test from "node:test";
import assert from "node:assert/strict";
import { Inventory } from "../src/domain/inventory.js";
import { KitchenEconomy } from "../src/domain/kitchen-economy.js";

const catalog = [
  { id: "carrot", name: "胡萝卜", price: 3, quantity: 2, unit: "根" },
  { id: "tomato", name: "番茄", price: 4, quantity: 2, unit: "个" },
  { id: "egg", name: "鸡蛋", price: 5, quantity: 2, unit: "个" },
  { id: "flour", name: "面粉", price: 6, quantity: 1, unit: "袋" }
];

test("daily coins are random within the configured range and granted once per day", () => {
  const economy = new KitchenEconomy({ day: 1, catalog, random: () => 0.5 });
  const first = economy.grantDailyCoins({ min: 10, max: 20 });
  assert.equal(first.granted, 15);
  assert.equal(economy.grantDailyCoins({ min: 10, max: 20 }).granted, 0);
  assert.equal(economy.status.coins, 15);
});

test("unused coins carry over and next day adds a new allowance", () => {
  const economy = new KitchenEconomy({ initialCoins: 7, day: 1, catalog, random: () => 0 });
  economy.grantDailyCoins({ min: 5, max: 10 });
  const next = economy.advanceDay({ dailyCoins: { min: 5, max: 10 }, fridgeCount: 2 });
  assert.equal(next.coins, 17);
  assert.equal(next.granted, 5);
  assert.equal(next.day, 2);
});

test("fridge refresh rotates a random subset of the shop catalogue", () => {
  const economy = new KitchenEconomy({ catalog, random: () => 0.999 });
  const stock = economy.refreshFridge({ count: 2 });
  assert.equal(stock.length, 2);
  assert.deepEqual(new Set(stock.map(item => item.id)), new Set(["carrot", "tomato"]));
});

test("purchase deducts coins and adds real ingredients to inventory", () => {
  const economy = new KitchenEconomy({ initialCoins: 20, catalog });
  const inventory = new Inventory([]);
  const result = economy.purchase("egg", inventory, 2);
  assert.equal(result.paid, 10);
  assert.equal(economy.status.coins, 10);
  assert.equal(inventory.get("egg").quantity, 4);
});

test("failed purchase does not deduct coins or change inventory", () => {
  const economy = new KitchenEconomy({ initialCoins: 2, catalog });
  const inventory = new Inventory([]);
  assert.throws(() => economy.purchase("egg", inventory), /Not enough coins/);
  assert.equal(economy.status.coins, 2);
  assert.equal(inventory.list().length, 0);
});

test("economy snapshot restores wallet, day and fridge stock", () => {
  const economy = new KitchenEconomy({ initialCoins: 9, day: 3, catalog, random: () => 0 });
  economy.refreshFridge({ count: 2 });
  const snapshot = economy.snapshot();
  const restored = new KitchenEconomy({ catalog });
  restored.restore(snapshot);
  assert.deepEqual(restored.snapshot(), snapshot);
});


test("recipe shopping buys only missing ingredients in pack quantities", () => {
  const economy = new KitchenEconomy({ initialCoins: 30, catalog });
  const inventory = new Inventory([{ id: "egg", name: "鸡蛋", quantity: 1, unit: "个" }]);
  const result = economy.purchaseRecipeIngredients({
    ingredients: [{ ingredientId: "egg", quantity: 3 }, { ingredientId: "tomato", quantity: 2 }]
  }, inventory);
  assert.equal(result.paid, 9);
  assert.equal(inventory.get("egg").quantity, 3);
  assert.equal(inventory.get("tomato").quantity, 2);
  assert.equal(economy.status.coins, 21);
});

test("recipe shopping is all-or-nothing when coins are insufficient", () => {
  const economy = new KitchenEconomy({ initialCoins: 1, catalog });
  const inventory = new Inventory([]);
  assert.throws(() => economy.purchaseRecipeIngredients({
    ingredients: [{ ingredientId: "tomato", quantity: 2 }, { ingredientId: "egg", quantity: 2 }]
  }, inventory), /Not enough coins/);
  assert.equal(inventory.list().length, 0);
  assert.equal(economy.status.coins, 1);
});
