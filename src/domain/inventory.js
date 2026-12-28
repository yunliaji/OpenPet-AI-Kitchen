import { createIngredient, INGREDIENT_STATES } from "./model.js";

export class Inventory {
  #items = new Map();

  constructor(initialItems = []) {
    for (const item of initialItems) this.add(item);
  }

  add(definition) {
    const item = createIngredient(definition);
    const existing = this.#items.get(item.id);
    if (existing) {
      if (existing.unit !== item.unit) throw new Error("Cannot merge ingredients with different units");
      existing.quantity += item.quantity;
      return structuredClone(existing);
    }
    this.#items.set(item.id, item);
    return structuredClone(item);
  }

  get(id) {
    const item = this.#items.get(id);
    return item ? structuredClone(item) : null;
  }

  list() {
    return [...this.#items.values()].map(item => structuredClone(item));
  }

  has(id, quantity) {
    const item = this.#items.get(id);
    return Boolean(item && item.quantity >= quantity);
  }

  consume(id, quantity) {
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new RangeError("quantity must be greater than zero");
    }
    const item = this.#items.get(id);
    if (!item || item.quantity < quantity) {
      throw new Error(`Insufficient ingredient: ${id}`);
    }
    item.quantity -= quantity;
    if (item.quantity === 0) this.#items.delete(id);
    return this.get(id);
  }

  transform(id, nextState, expectedState) {
    const item = this.#items.get(id);
    if (!item) throw new Error(`Ingredient not found: ${id}`);
    if (!INGREDIENT_STATES.includes(nextState)) throw new TypeError(`Invalid ingredient state: ${nextState}`);
    if (expectedState !== undefined && item.state !== expectedState) {
      throw new Error(`Invalid ingredient state for ${id}: expected ${expectedState}, found ${item.state}`);
    }
    item.state = nextState;
    return structuredClone(item);
  }

  move(id, nextLocation, expectedLocation) {
    if (typeof nextLocation !== "string" || nextLocation.trim() === "") {
      throw new TypeError("nextLocation must be a non-empty string");
    }
    const item = this.#items.get(id);
    if (!item) throw new Error(`Ingredient not found: ${id}`);
    if (expectedLocation !== undefined && item.location !== expectedLocation) {
      throw new Error(`Invalid ingredient location for ${id}: expected ${expectedLocation}, found ${item.location}`);
    }
    item.location = nextLocation;
    return structuredClone(item);
  }
}
