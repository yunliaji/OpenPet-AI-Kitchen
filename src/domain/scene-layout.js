/**
 * Walkable kitchen grid and furniture footprints for the current 1000x590 scene.
 * A blocked cell is occupied by furniture and cannot be used as a character waypoint.
 */

export const KITCHEN_GRID = Object.freeze({ width: 11, height: 3 });

export const KITCHEN_FURNITURE = Object.freeze([
  {
    id: "fridge",
    name: "冰箱",
    cells: [{ x: 0, y: 0 }, { x: 1, y: 0 }],
    interactionCells: [{ x: 0, y: 1 }, { x: 1, y: 1 }]
  },
  {
    id: "prep-counter",
    name: "料理台",
    cells: [{ x: 3, y: 0 }, { x: 4, y: 0 }],
    interactionCells: [{ x: 3, y: 1 }, { x: 4, y: 1 }]
  },
  {
    id: "stove",
    name: "灶台",
    cells: [{ x: 6, y: 0 }, { x: 7, y: 0 }],
    interactionCells: [{ x: 6, y: 1 }, { x: 7, y: 1 }]
  },
  {
    id: "sink",
    name: "水槽",
    cells: [{ x: 8, y: 0 }, { x: 9, y: 0 }],
    interactionCells: [{ x: 8, y: 1 }, { x: 9, y: 1 }]
  },
  {
    id: "dining-table",
    name: "餐桌",
    cells: [{ x: 8, y: 2 }, { x: 9, y: 2 }],
    interactionCells: [{ x: 7, y: 2 }, { x: 10, y: 2 }]
  }
]);

export function createKitchenCollisionMap() {
  return KITCHEN_FURNITURE.flatMap(item => item.cells.map(cell => ({ ...cell })));
}

export function getFurniture(id) {
  const item = KITCHEN_FURNITURE.find(entry => entry.id === id);
  return item ? structuredClone(item) : null;
}

export function getInteractionCell(id, from = { x: 4, y: 1 }) {
  const item = getFurniture(id);
  if (!item) throw new Error(`Unknown kitchen furniture: ${id}`);
  return item.interactionCells
    .slice()
    .sort((a, b) =>
      Math.abs(a.x - from.x) + Math.abs(a.y - from.y) -
      (Math.abs(b.x - from.x) + Math.abs(b.y - from.y))
    )[0];
}
