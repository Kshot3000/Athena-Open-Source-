/**
 * DRAW-2: what a rough stroke was meant to be. A pen that rests at the end of a
 * stroke gets the clean shape: a line, box, oval, diamond or triangle. Pure.
 */
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function toLine([px, py], [ax, ay], [bx, by]) { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(px - ax - t * dx, py - ay - t * dy); }
const toEdges = (p, corners) => Math.min(...corners.map((c, i) => toLine(p, c, corners[(i + 1) % corners.length])));
/** The same path in `many` even steps, so that slow parts do not count more. */
function even(points, many = 72) {
  const whole = points.slice(1).reduce((sum, p, i) => sum + far(p, points[i]), 0), step = whole / (many - 1), out = [points[0]]; let left = step;
  for (let i = 1; i < points.length; i++) { let from = points[i - 1], gap = far(from, points[i]); while (gap >= left && gap > 0) { const t = left / gap; from = [from[0] + (points[i][0] - from[0]) * t, from[1] + (points[i][1] - from[1]) * t]; out.push(from); gap = far(from, points[i]); left = step; } left -= gap; }
  while (out.length < many) out.push(points.at(-1)); return { points: out.slice(0, many), whole };
}
const mean = list => list.reduce((a, b) => a + b, 0) / list.length;

/** { kind, x, y, w, h } for a stroke of [x, y] points, or null when it is no shape. */
export function cleanShape(stroke) {
  if (stroke.length < 3) return null; const { points, whole } = even(stroke), xs = points.map(p => p[0]), ys = points.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys); let w = Math.max(...xs) - x, h = Math.max(...ys) - y; const across = Math.hypot(w, h), first = points[0], last = points.at(-1);
  if (across < 26) return null;
  if (far(first, last) > whole * .92) { // nearly straight: a line, level or upright when it almost is
    let dx = last[0] - first[0], dy = last[1] - first[1]; const long = Math.hypot(dx, dy), turn = Math.atan2(dy, dx), eighth = Math.PI / 4, near = Math.round(turn / eighth) * eighth; if (Math.abs(turn - near) < .09) { dx = Math.cos(near) * long; dy = Math.sin(near) * long; } return { kind: "line", x: first[0], y: first[1], w: dx, h: dy };
  }
  if (far(first, last) > whole * .24 || Math.min(w, h) < across * .12 || whole > (w + h) * 2.9) return null;
  const cx = x + w / 2, cy = y + h / 2, up = [[cx, y], [x + w, y + h], [x, y + h]], down = [[x, y], [x + w, y], [cx, y + h]];
  const fits = [
    ["oval", mean(points.map(p => { const r = Math.hypot((p[0] - cx) / (w / 2), (p[1] - cy) / (h / 2)); return Math.abs(r - 1) * Math.min(w, h) / 2; }))],
    ["box", mean(points.map(p => toEdges(p, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]])))], ["diamond", mean(points.map(p => toEdges(p, [[cx, y], [x + w, cy], [cx, y + h], [x, cy]])))],
    ["triangle", mean(points.map(p => toEdges(p, up)))], ["turned", mean(points.map(p => toEdges(p, down)))],
  ].sort((a, b) => a[1] - b[1]), [kind, off] = fits[0]; if (off > across * .055) return null;
  if (["oval", "box", "diamond"].includes(kind) && Math.abs(w - h) < Math.max(w, h) * .14) w = h = (w + h) / 2;
  return kind === "turned" ? { kind: "triangle", x, y: y + h, w, h: -h } : { kind, x: cx - w / 2, y: cy - h / 2, w, h };
}
