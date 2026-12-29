/**
 * Convert kitchen navigation cells into the illustrated scene coordinate system.
 * The returned y value is the SVG group translation; the character feet are at y + 520.
 */
const ROW_FOOT_Y = Object.freeze({ 0: 410, 1: 465, 2: 520 });

export function cellToScenePoint(cell) {
  if (!cell || !Number.isInteger(cell.x) || !Number.isInteger(cell.y) || cell.x < 0 || cell.x > 10 || cell.y < 0 || cell.y > 2) {
    throw new TypeError("A valid kitchen grid cell is required");
  }
  return Object.freeze({ x: 60 + cell.x * 84, y: ROW_FOOT_Y[cell.y] - 520 });
}