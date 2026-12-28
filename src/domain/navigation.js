/**
 * Grid navigation for the kitchen scene.
 * The renderer should animate toward each returned waypoint; it must not teleport.
 */

const keyOf = (x, y) => `${x},${y}`;
const same = (a, b) => a.x === b.x && a.y === b.y;
const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

function validateCell(cell, field) {
  if (!cell || !Number.isInteger(cell.x) || !Number.isInteger(cell.y)) {
    throw new TypeError(`${field} must contain integer grid coordinates`);
  }
}

export class KitchenNavigator {
  constructor({ width, height, blocked = [], allowDiagonal = false, maxReplans = 3 }) {
    if (!Number.isInteger(width) || width < 1 ||
        !Number.isInteger(height) || height < 1) {
      throw new RangeError("width and height must be positive integers");
    }
    if (!Number.isInteger(maxReplans) || maxReplans < 0) {
      throw new RangeError("maxReplans must be a non-negative integer");
    }
    this.width = width;
    this.height = height;
    this.allowDiagonal = Boolean(allowDiagonal);
    this.maxReplans = maxReplans;
    this.blocked = new Set();
    for (const cell of blocked) this.setBlocked(cell, true);
  }

  inBounds(cell) {
    return Number.isInteger(cell?.x) && Number.isInteger(cell?.y) &&
      cell.x >= 0 && cell.y >= 0 && cell.x < this.width && cell.y < this.height;
  }

  isBlocked(cell) {
    return !this.inBounds(cell) || this.blocked.has(keyOf(cell.x, cell.y));
  }

  setBlocked(cell, blocked = true) {
    validateCell(cell, "cell");
    if (!this.inBounds(cell)) throw new RangeError("cell is outside the kitchen map");
    const key = keyOf(cell.x, cell.y);
    if (blocked) this.blocked.add(key);
    else this.blocked.delete(key);
  }

  findPath(start, goal) {
    validateCell(start, "start");
    validateCell(goal, "goal");
    if (this.isBlocked(start)) return { status: "blocked_start", path: [] };
    if (this.isBlocked(goal)) return { status: "blocked_goal", path: [] };
    if (same(start, goal)) return { status: "already_there", path: [ { ...start } ] };

    const open = new Map([[keyOf(start.x, start.y), {
      cell: { ...start }, cost: 0, score: this.#heuristic(start, goal), parent: null
    }]]);
    const closed = new Set();

    while (open.size) {
      let currentKey;
      let current;
      for (const [key, node] of open) {
        if (!current || node.score < current.score ||
            (node.score === current.score && node.cost < current.cost)) {
          currentKey = key;
          current = node;
        }
      }
      open.delete(currentKey);
      if (same(current.cell, goal)) {
        const path = [];
        let node = current;
        while (node) {
          path.push({ ...node.cell });
          node = node.parent;
        }
        path.reverse();
        return { status: "found", path };
      }

      closed.add(currentKey);
      for (const next of this.#neighbors(current.cell)) {
        const nextKey = keyOf(next.x, next.y);
        if (closed.has(nextKey) || this.isBlocked(next)) continue;
        // Prevent diagonal corner-cutting through two touching obstacles.
        if (next.x !== current.cell.x && next.y !== current.cell.y) {
          if (this.isBlocked({ x: next.x, y: current.cell.y }) ||
              this.isBlocked({ x: current.cell.x, y: next.y })) continue;
        }
        const cost = current.cost + (next.x !== current.cell.x && next.y !== current.cell.y ? 1.4142 : 1);
        const known = open.get(nextKey);
        if (known && known.cost <= cost) continue;
        open.set(nextKey, {
          cell: next,
          cost,
          score: cost + this.#heuristic(next, goal),
          parent: current
        });
      }
    }
    return { status: "no_path", path: [] };
  }

  createRoute(start, goal) {
    const result = this.findPath(start, goal);
    return {
      status: result.status,
      goal: { ...goal },
      path: result.path.slice(1),
      replans: 0,
      stuckTicks: 0,
      lastPosition: { ...start }
    };
  }

  replan(route, currentPosition, newBlockedCell = null) {
    validateCell(currentPosition, "currentPosition");
    if (newBlockedCell) this.setBlocked(newBlockedCell, true);
    if (route.replans >= this.maxReplans) {
      route.status = "replan_limit";
      route.path = [];
      return route;
    }
    const result = this.findPath(currentPosition, route.goal);
    route.replans += 1;
    route.path = result.path.slice(1);
    route.status = result.status;
    route.lastPosition = { ...currentPosition };
    route.stuckTicks = 0;
    return route;
  }

  reportProgress(route, currentPosition) {
    validateCell(currentPosition, "currentPosition");
    if (same(currentPosition, route.lastPosition)) {
      route.stuckTicks += 1;
    } else {
      route.stuckTicks = 0;
      route.lastPosition = { ...currentPosition };
    }
    if (route.stuckTicks >= 2 && route.status === "found") {
      return this.replan(route, currentPosition);
    }
    return route;
  }

  #heuristic(a, b) {
    if (!this.allowDiagonal) return manhattan(a, b);
    return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  }

  #neighbors(cell) {
    const directions = this.allowDiagonal
      ? [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]
      : [[1,0],[-1,0],[0,1],[0,-1]];
    return directions.map(([dx, dy]) => ({ x: cell.x + dx, y: cell.y + dy }));
  }
}
