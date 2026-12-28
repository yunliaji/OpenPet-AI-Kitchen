/**
 * Daily allowance, persistent wallet balance, rotating fridge stock and shop purchases.
 * Time is supplied by the host; this module never starts hidden timers.
 */
export class KitchenEconomy {
  #wallet;
  #day;
  #lastGrantDay;
  #fridge = [];
  #catalog;
  #random;

  constructor({
    initialCoins = 0,
    day = 1,
    lastGrantDay = 0,
    catalog = [],
    random = Math.random
  } = {}) {
    if (!Number.isSafeInteger(initialCoins) || initialCoins < 0) throw new RangeError("initialCoins must be a non-negative integer");
    if (!Number.isSafeInteger(day) || day < 1) throw new RangeError("day must be a positive integer");
    if (!Number.isSafeInteger(lastGrantDay) || lastGrantDay < 0) throw new RangeError("lastGrantDay must be a non-negative integer");
    if (typeof random !== "function") throw new TypeError("random must be a function");
    this.#wallet = initialCoins;
    this.#day = day;
    this.#lastGrantDay = lastGrantDay;
    this.#catalog = catalog.map(item => this.#validateItem(item));
    this.#random = random;
  }

  #validateItem(item) {
    if (!item || typeof item.id !== "string" || !item.id.trim()) throw new TypeError("item.id is required");
    if (typeof item.name !== "string" || !item.name.trim()) throw new TypeError("item.name is required");
    if (!Number.isSafeInteger(item.price) || item.price < 0) throw new RangeError("item.price must be a non-negative integer");
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1) throw new RangeError("item.quantity must be a positive integer");
    if (typeof item.unit !== "string" || !item.unit.trim()) throw new TypeError("item.unit is required");
    return structuredClone(item);
  }

  get status() {
    return { day: this.#day, coins: this.#wallet, lastGrantDay: this.#lastGrantDay };
  }

  get fridgeStock() {
    return structuredClone(this.#fridge);
  }

  get shopCatalog() {
    return structuredClone(this.#catalog);
  }

  refreshFridge({ count = 4 } = {}) {
    if (!Number.isSafeInteger(count) || count < 0) throw new RangeError("count must be a non-negative integer");
    const pool = this.#catalog.filter(item => item.fridgeEligible !== false).map(item => ({ ...item }));
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.#random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    this.#fridge = pool.slice(0, Math.min(count, pool.length)).map(item => ({ ...item }));
    return this.fridgeStock;
  }

  grantDailyCoins({ min = 5, max = 15 } = {}) {
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 0 || max < min) {
      throw new RangeError("daily coin range is invalid");
    }
    if (this.#lastGrantDay === this.#day) return { granted: 0, ...this.status };
    const amount = min + Math.floor(this.#random() * (max - min + 1));
    this.#wallet += amount;
    this.#lastGrantDay = this.#day;
    return { granted: amount, ...this.status };
  }

  advanceDay({ dailyCoins = { min: 5, max: 15 }, fridgeCount = 4 } = {}) {
    this.#day += 1;
    const allowance = this.grantDailyCoins(dailyCoins);
    const stock = this.refreshFridge({ count: fridgeCount });
    return { ...allowance, fridgeStock: stock };
  }

  purchase(itemId, inventory, quantity = 1) {
    if (!Number.isSafeInteger(quantity) || quantity < 1) throw new RangeError("purchase quantity must be a positive integer");
    if (!inventory || typeof inventory.add !== "function") throw new TypeError("inventory must provide add()");
    const item = this.#catalog.find(entry => entry.id === itemId);
    if (!item) throw new Error(`Shop item not found: ${itemId}`);
    const total = item.price * quantity;
    if (!Number.isSafeInteger(total)) throw new RangeError("purchase total is invalid");
    if (this.#wallet < total) throw new Error("Not enough coins");
    // Validate and add before charging, so failed inventory writes never lose coins.
    const added = inventory.add({
      id: item.id, name: item.name, quantity: item.quantity * quantity,
      unit: item.unit, state: item.state ?? "whole", location: "pantry"
    });
    this.#wallet -= total;
    return { item: added, paid: total, ...this.status };
  }

  purchaseRecipeIngredients(recipe, inventory) {
    if (!recipe || !Array.isArray(recipe.ingredients) || recipe.ingredients.length === 0) {
      throw new TypeError("recipe must declare ingredients");
    }
    if (!inventory || typeof inventory.get !== "function" || typeof inventory.add !== "function") {
      throw new TypeError("inventory must provide get() and add()");
    }
    const purchases = [];
    for (const requirement of recipe.ingredients) {
      if (!Number.isFinite(requirement.quantity) || requirement.quantity <= 0) {
        throw new RangeError("recipe ingredient quantity must be positive");
      }
      const owned = inventory.get(requirement.ingredientId);
      const missing = Math.max(0, requirement.quantity - (owned?.quantity ?? 0));
      if (!missing) continue;
      const item = this.#catalog.find(entry => entry.id === requirement.ingredientId);
      if (!item) throw new Error(`Ingredient is not sold: ${requirement.ingredientId}`);
      if (owned && owned.unit !== item.unit) throw new Error(`Shop unit mismatch: ${item.id}`);
      const packs = Math.ceil(missing / item.quantity);
      purchases.push({ item, packs, quantity: item.quantity * packs, cost: item.price * packs });
    }
    const total = purchases.reduce((sum, entry) => sum + entry.cost, 0);
    if (!Number.isSafeInteger(total)) throw new RangeError("purchase total is invalid");
    if (this.#wallet < total) throw new Error("Not enough coins for recipe ingredients");
    for (const entry of purchases) {
      inventory.add({
        id: entry.item.id, name: entry.item.name, quantity: entry.quantity,
        unit: entry.item.unit, state: entry.item.state ?? "whole", location: "pantry"
      });
    }
    this.#wallet -= total;
    return { purchases: purchases.map(({ item, packs, quantity, cost }) => ({ id: item.id, name: item.name, packs, quantity, cost })), paid: total, ...this.status };
  }

  snapshot() {
    return {
      ...this.status,
      fridgeStock: this.fridgeStock,
      catalog: this.shopCatalog
    };
  }

  restore(snapshot) {
    if (!snapshot || !snapshot.status && !Number.isSafeInteger(snapshot.day)) {
      throw new TypeError("invalid economy snapshot");
    }
    const status = snapshot.status ?? snapshot;
    if (!Number.isSafeInteger(status.coins) || status.coins < 0 ||
        !Number.isSafeInteger(status.day) || status.day < 1 ||
        !Number.isSafeInteger(status.lastGrantDay) || status.lastGrantDay < 0) {
      throw new TypeError("invalid economy snapshot status");
    }
    this.#wallet = status.coins;
    this.#day = status.day;
    this.#lastGrantDay = status.lastGrantDay;
    if (Array.isArray(snapshot.fridgeStock)) this.#fridge = snapshot.fridgeStock.map(item => this.#validateItem(item));
    return this.snapshot();
  }
}
