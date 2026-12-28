/**
 * Follows a grid route using the host's animated character movement API.
 * It never edits character coordinates; only the host movement service may do so.
 */
export class KitchenPathFollower {
  constructor({ characterProvider, navigatorProvider, characterMover, maxRouteAttempts = 3 }) {
    if (typeof characterProvider?.getCharacter !== "function") {
      throw new TypeError("characterProvider.getCharacter is required");
    }
    if (typeof navigatorProvider?.getNavigator !== "function") {
      throw new TypeError("navigatorProvider.getNavigator is required");
    }
    if (typeof characterMover?.moveToCell !== "function") {
      throw new TypeError("characterMover.moveToCell is required");
    }
    if (!Number.isInteger(maxRouteAttempts) || maxRouteAttempts < 1) {
      throw new RangeError("maxRouteAttempts must be a positive integer");
    }
    Object.assign(this, { characterProvider, navigatorProvider, characterMover, maxRouteAttempts });
  }

  async moveAlongPath({ characterId, targetCell, reason = "kitchen_navigation", signal } = {}) {
    if (typeof characterId !== "string" || !characterId) {
      throw new TypeError("characterId is required");
    }
    if (!Number.isInteger(targetCell?.x) || !Number.isInteger(targetCell?.y)) {
      throw new TypeError("targetCell must contain integer grid coordinates");
    }

    const navigator = await this.navigatorProvider.getNavigator();
    let character = await this.characterProvider.getCharacter(characterId);
    let current = character?.cell;
    if (!Number.isInteger(current?.x) || !Number.isInteger(current?.y)) {
      throw new Error("Character grid position is unavailable");
    }

    let replans = 0;
    while (current.x !== targetCell.x || current.y !== targetCell.y) {
      if (signal?.aborted) return { status: "cancelled", position: { ...current }, replans };
      const route = navigator.createRoute(current, targetCell);
      if (route.status !== "found") {
        return { status: route.status, position: { ...current }, replans };
      }

      let needsReplan = false;
      for (const waypoint of route.path) {
        if (signal?.aborted) return { status: "cancelled", position: { ...current }, replans };
        const movement = await this.characterMover.moveToCell({
          characterId,
          targetCell: { ...waypoint },
          reason,
          signal
        });
        character = await this.characterProvider.getCharacter(characterId);
        const actual = character?.cell;
        if (!Number.isInteger(actual?.x) || !Number.isInteger(actual?.y)) {
          throw new Error("Character movement did not expose a valid grid position");
        }
        current = { x: actual.x, y: actual.y };

        if (current.x === waypoint.x && current.y === waypoint.y && movement?.status === "arrived") {
          continue;
        }
        if (movement?.status === "cancelled" || signal?.aborted) {
          return { status: "cancelled", position: { ...current }, replans };
        }
        if (movement?.status !== "blocked" && movement?.status !== "stuck") {
          return { status: "movement_unverified", position: { ...current }, replans };
        }

        replans += 1;
        if (replans >= this.maxRouteAttempts) {
          return { status: "replan_limit", position: { ...current }, replans };
        }
        const blockedCell = movement.blockedCell;
        if (blockedCell && Number.isInteger(blockedCell.x) && Number.isInteger(blockedCell.y)) {
          navigator.setBlocked(blockedCell, true);
        }
        needsReplan = true;
        break;
      }
      if (!needsReplan && (current.x !== targetCell.x || current.y !== targetCell.y)) {
        return { status: "incomplete_route", position: { ...current }, replans };
      }
    }

    return { status: "arrived", position: { ...current }, replans };
  }
}
