import { createIngredient } from "./model.js";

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

  transform(id, nextState) {
    const item = this.#items.get(id);
    if (!item) throw new Error(`Ingredient not found: ${id}`);
    item.state = nextState;
    return structuredClone(item);
  }
}
