/**
 * Stateful kitchen scene objects.
 * Rendering may observe these objects, but must never invent interaction success.
 */

function requireText(value, field) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new TypeError(`${field} must be a non-empty string`);
  }
}

function clone(value) {
  return structuredClone(value);
}

export class KitchenWorld {
  #objects = new Map();

  constructor(definitions = []) {
    for (const definition of definitions) this.addObject(definition);
  }

  addObject(definition) {
    requireText(definition.id, "object.id");
    requireText(definition.name, "object.name");
    requireText(definition.zone, "object.zone");
    if (!definition.position ||
        !Number.isFinite(definition.position.x) ||
        !Number.isFinite(definition.position.y)) {
      throw new TypeError("object.position must contain finite x and y coordinates");
    }
    if (this.#objects.has(definition.id)) {
      throw new Error(`Kitchen object already exists: ${definition.id}`);
    }
    const range = definition.interactionRange ?? 1;
    if (!Number.isFinite(range) || range < 0) {
      throw new RangeError("object.interactionRange must be a non-negative number");
    }
    const object = {
      id: definition.id,
      name: definition.name,
      kind: definition.kind ?? "furniture",
      zone: definition.zone,
      position: { x: definition.position.x, y: definition.position.y },
      interactionRange: range,
      available: definition.available ?? true,
      state: definition.state ?? "idle",
      occupiedBy: null
    };
    this.#objects.set(object.id, object);
    return clone(object);
  }

  getObject(id) {
    const object = this.#objects.get(id);
    return object ? clone(object) : null;
  }

  listObjects(zone) {
    return [...this.#objects.values()]
      .filter(object => zone === undefined || object.zone === zone)
      .map(clone);
  }

  canInteract(character, objectId) {
    const object = this.#objects.get(objectId);
    if (!object || !object.available || object.occupiedBy !== null) return false;
    if (!character?.position ||
        !Number.isFinite(character.position.x) ||
        !Number.isFinite(character.position.y)) return false;
    const distance = Math.hypot(
      character.position.x - object.position.x,
      character.position.y - object.position.y
    );
    return distance <= object.interactionRange;
  }

  beginInteraction(characterId, character, objectId, action) {
    requireText(characterId, "characterId");
    requireText(action, "action");
    const object = this.#objects.get(objectId);
    if (!object) throw new Error(`Kitchen object not found: ${objectId}`);
    if (!object.available) throw new Error(`Kitchen object unavailable: ${objectId}`);
    if (object.occupiedBy !== null) throw new Error(`Kitchen object is occupied: ${objectId}`);
    if (!this.canInteract(character, objectId)) {
      throw new Error(`Character is not within interaction range: ${objectId}`);
    }
    object.occupiedBy = characterId;
    object.state = action;
    return clone(object);
  }

  endInteraction(characterId, objectId, nextState = "idle") {
    requireText(characterId, "characterId");
    requireText(nextState, "nextState");
    const object = this.#objects.get(objectId);
    if (!object) throw new Error(`Kitchen object not found: ${objectId}`);
    if (object.occupiedBy !== characterId) {
      throw new Error("Character does not own this interaction");
    }
    object.occupiedBy = null;
    object.state = nextState;
    return clone(object);
  }

  setAvailability(objectId, available) {
    if (typeof available !== "boolean") {
      throw new TypeError("available must be a boolean");
    }
    const object = this.#objects.get(objectId);
    if (!object) throw new Error(`Kitchen object not found: ${objectId}`);
    if (!available && object.occupiedBy !== null) {
      throw new Error("Cannot disable an occupied kitchen object");
    }
    object.available = available;
    return clone(object);
  }
}
