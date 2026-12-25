/**
 * JIGSAW-1: how a picture is cut. Pure numbers, no DOM. A piece is measured in
 * the picture's own width (the picture is 1 wide and `tall` high), so a kept
 * puzzle fits every window. An edge is worked out once and belongs to both
 * pieces beside it: they fit because they share it.
 */
export const COUNTS = Object.freeze([12, 24, 48, 96, 150]);
/** A picture much longer than this is cut to it first, or its pieces would be slivers. */
export const LONGEST = 2.4;

/** Columns and rows that make exactly `count` pieces, as square as the picture allows. */
export function gridFor(count, tall) {
  let best = null;
  for (let rows = 1; rows <= count; rows++) { if (count % rows) continue; const cols = count / rows, off = Math.abs(Math.log(tall / rows * cols)); if (!best || off < best.off) best = { cols, rows, off }; }
  return { cols: best.cols, rows: best.rows };
}
export function chance(seed) { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function shuffled(list, roll) { const out = [...list]; for (let at = out.length - 1; at > 0; at--) { const to = Math.floor(roll() * (at + 1)); [out[at], out[to]] = [out[to], out[at]]; } return out; }

/** How far a knob may stand out of its piece, in parts of the piece's shorter side. */
export const KNOB = .3;
/** One edge from (0,0) to (long,0): ten points of three curves, the knob at `side` 1 or -1. */
function knob(long, unit, side, roll) {
  const jitter = () => (roll() - .5) * .07, a = jitter(), b = jitter(), c = jitter() * .6, d = jitter() * .7, e = jitter(), t = .095, mid = long / 2;
  const across = [[0, 0], [long * .2, a], [mid + (b + d) * unit, c - t], [mid + (b - t) * unit, t + c], [mid + (b - 2 * t - d) * unit, 3 * t + c], [mid + (b + 2 * t - d) * unit, 3 * t + c], [mid + (b + t) * unit, t + c], [mid + (b + d) * unit, c - t], [long * .8, e], [long, 0]];
  return across.map(([x, y]) => [x, y * unit * side]);
}
/**
 * Every piece as the points of its outline, from its own upper left corner:
 * four sides, each a list of points; two points are a straight side, ten are
 * three curves that follow on each other.
 */
export function cutPieces({ cols, rows, tall, seed }) {
  const roll = chance(seed), w = 1 / cols, h = tall / rows, unit = Math.min(w, h), side = () => roll() < .5 ? 1 : -1;
  const flat = Array.from({ length: rows + 1 }, (_, row) => Array.from({ length: cols }, () => row === 0 || row === rows ? [[0, 0], [w, 0]] : knob(w, unit, side(), roll)));
  const upright = Array.from({ length: rows }, () => Array.from({ length: cols + 1 }, (_, col) => (col === 0 || col === cols ? [[0, 0], [h, 0]] : knob(h, unit, side(), roll)).map(([x, y]) => [y, x])));
  const shift = (points, right, down) => points.map(([x, y]) => [x + right, y + down]);
  return Array.from({ length: cols * rows }, (_, id) => {
    const col = id % cols, row = Math.floor(id / cols);
    return [flat[row][col], shift(upright[row][col + 1], w, 0), shift(flat[row + 1][col], 0, h).reverse(), [...upright[row][col]].reverse()];
  });
}
/** Draws an outline on anything that has moveTo, lineTo and bezierCurveTo. */
export function trace(path, sides, scale = 1, right = 0, down = 0) {
  const at = ([x, y]) => [x * scale + right, y * scale + down]; path.moveTo(...at(sides[0][0]));
  for (const points of sides) if (points.length === 2) path.lineTo(...at(points[1])); else for (let from = 1; from < 10; from += 3) path.bezierCurveTo(...at(points[from]), ...at(points[from + 1]), ...at(points[from + 2]));
  path.closePath(); return path;
}
/** The pieces that touch this one. */
export function besides(id, cols, rows) {
  const col = id % cols, row = Math.floor(id / cols);
  return [col > 0 && id - 1, col < cols - 1 && id + 1, row > 0 && id - cols, row < rows - 1 && id + cols].filter(near => near !== false);
}
export const atRim = (id, cols, rows) => besides(id, cols, rows).length < 4;
