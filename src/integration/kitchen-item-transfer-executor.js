/**
 * Moves one real inventory item through a character's hands between kitchen stations.
 * The host owns movement and held-item animation; this executor owns validation and
 * inventory location transitions. It never teleports the character or fabricates stock.
 */
export class KitchenItemTransferExecutor {
  constructor({ inventory, kitchenWorld, pathFollower, characterProvider, layoutProvider }) {
    if (typeof inventory?.get !== "function" || typeof inventory?.move !== "function") {
      throw new TypeError("inventory get/move methods are required");
    }
    if (typeof kitchenWorld?.getObject !== "function" ||
        typeof kitchenWorld?.canInteract !== "function" ||
        typeof kitchenWorld?.beginInteraction !== "function" ||
        typeof kitchenWorld?.endInteraction !== "function") {
      throw new TypeError("kitchenWorld interaction methods are required");
    }
    if (typeof pathFollower?.moveAlongPath !== "function") {
      throw new TypeError("pathFollower.moveAlongPath is required");
    }
    if (typeof characterProvider?.getCharacter !== "function" ||
        typeof characterProvider?.setHeldItem !== "function") {
      throw new TypeError("characterProvider getCharacter/setHeldItem methods are required");
    }
    if (typeof layoutProvider?.getLayout !== "function") {
      throw new TypeError("layoutProvider.getLayout is required");
    }
    Object.assign(this, { inventory, kitchenWorld, pathFollower, characterProvider, layoutProvider });
  }

  async #readCharacter(characterId) {
    try {
      return { character: await this.characterProvider.getCharacter(characterId), error: null };
    } catch (error) {
      return { character: null, error };
    }
  }

  async #reachAndVerify({ characterId, objectId, layout, signal }) {
    const object = this.kitchenWorld.getObject(objectId);
    if (!object) throw new Error(`Kitchen object not found: ${objectId}`);
    if (!object.available) throw new Error(`Kitchen object unavailable: ${objectId}`);
    if (object.occupiedBy !== null) throw new Error(`Kitchen object is occupied: ${objectId}`);
    const targetCell = layout.interactionCells?.[objectId];
    if (!targetCell || !Number.isInteger(targetCell.x) || !Number.isInteger(targetCell.y)) {
      throw new Error(`Missing interaction cell: ${objectId}`);
    }
    const movement = await this.pathFollower.moveAlongPath({
      characterId, targetCell, reason: "kitchen_item_transfer", signal
    });
    if (movement?.status !== "arrived") {
      throw new Error(`Character did not reach item station ${objectId}: ${movement?.status ?? "unknown"}`);
    }
    if (signal?.aborted) throw new Error("Kitchen item transfer was cancelled");
    const character = await this.characterProvider.getCharacter(characterId);
    if (!this.kitchenWorld.canInteract(character, objectId)) {
      throw new Error(`Character is not in interaction range: ${objectId}`);
    }
    return character;
  }

  async #recoverPickup({ characterId, ingredientId, item, carriedLocation, sourceLocation }) {
    try {
      await this.characterProvider.setHeldItem(characterId, null);
      const { character, error } = await this.#readCharacter(characterId);
      if (!error && !character?.heldItem) {
        this.inventory.move(ingredientId, sourceLocation, carriedLocation);
        return { recovered: true, heldByCharacter: false };
      }
      return { recovered: false, heldByCharacter: error ? null : character?.heldItem?.ingredientId === ingredientId };
    } catch {
      return { recovered: false, heldByCharacter: null };
    }
  }

  async #recoverPlacement({ characterId, ingredientId, item, carriedLocation, destinationLocation }) {
    try {
      await this.characterProvider.setHeldItem(characterId, {
        ingredientId, name: item.name, quantity: item.quantity, unit: item.unit
      });
      const { character, error } = await this.#readCharacter(characterId);
      if (!error && character?.heldItem?.ingredientId === ingredientId) {
        this.inventory.move(ingredientId, carriedLocation, destinationLocation);
        return { recovered: true, heldByCharacter: true };
      }
      return { recovered: false, heldByCharacter: error ? null : Boolean(character?.heldItem) };
    } catch {
      return { recovered: false, heldByCharacter: null };
    }
  }

  async transfer({
    characterId, ingredientId, sourceObjectId, destinationObjectId,
    sourceLocation, destinationLocation, signal
  } = {}) {
    for (const [field, value] of Object.entries({
      characterId, ingredientId, sourceObjectId, destinationObjectId,
      sourceLocation, destinationLocation
    })) {
      if (typeof value !== "string" || value.trim() === "") {
        throw new TypeError(`${field} must be a non-empty string`);
      }
    }
    if (sourceObjectId === destinationObjectId) {
      throw new Error("Source and destination stations must be different");
    }
    const item = this.inventory.get(ingredientId);
    if (!item) throw new Error(`Ingredient not found: ${ingredientId}`);
    if (item.location !== sourceLocation) {
      throw new Error(`Ingredient is not at source location: expected ${sourceLocation}, found ${item.location}`);
    }
    const character = await this.characterProvider.getCharacter(characterId);
    if (character?.heldItem) throw new Error("Character is already carrying an item");
    const layout = await this.layoutProvider.getLayout();
    const carriedLocation = `carried:${characterId}`;
    let sourceReserved = false;
    try {
      const atSource = await this.#reachAndVerify({
        characterId, objectId: sourceObjectId, layout, signal
      });
      this.kitchenWorld.beginInteraction(characterId, atSource, sourceObjectId, "pick_up");
      sourceReserved = true;
      this.inventory.move(ingredientId, carriedLocation, sourceLocation);
      try {
        await this.characterProvider.setHeldItem(characterId, {
          ingredientId, name: item.name, quantity: item.quantity, unit: item.unit
        });
        const carryingCharacter = await this.characterProvider.getCharacter(characterId);
        if (carryingCharacter?.heldItem?.ingredientId !== ingredientId) {
          throw new Error("Canonical character did not confirm the held ingredient");
        }
      } catch (error) {
        const recovery = await this.#recoverPickup({
          characterId, ingredientId, item, carriedLocation, sourceLocation
        });
        error.pickupRecovery = recovery;
        throw error;
      }
      this.kitchenWorld.endInteraction(characterId, sourceObjectId, "ready");
      sourceReserved = false;

      const atDestination = await this.#reachAndVerify({
        characterId, objectId: destinationObjectId, layout, signal
      });
      this.kitchenWorld.beginInteraction(characterId, atDestination, destinationObjectId, "put_down");
      try {
        this.inventory.move(ingredientId, destinationLocation, carriedLocation);
        try {
          await this.characterProvider.setHeldItem(characterId, null);
          const releasedCharacter = await this.characterProvider.getCharacter(characterId);
          if (releasedCharacter?.heldItem) {
            throw new Error("Canonical character did not confirm the ingredient was released");
          }
        } catch (error) {
          const recovery = await this.#recoverPlacement({
            characterId, ingredientId, item, carriedLocation, destinationLocation
          });
          error.placementRecovery = recovery;
          throw error;
        }
      } finally {
        this.kitchenWorld.endInteraction(characterId, destinationObjectId, "ready");
      }
      return {
        status: "transferred",
        ingredient: this.inventory.get(ingredientId),
        from: sourceLocation,
        to: destinationLocation
      };
    } catch (error) {
      if (sourceReserved) {
        this.kitchenWorld.endInteraction(characterId, sourceObjectId, "idle");
      }
      const { character, error: readError } = await this.#readCharacter(characterId);
      error.transferEvidence = {
        ingredientId,
        location: this.inventory.get(ingredientId)?.location ?? null,
        heldByCharacter: readError ? null : character?.heldItem?.ingredientId === ingredientId,
        canonicalStateVerified: !readError
      };
      throw error;
    }
  }
}
