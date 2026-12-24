/**
 * KIDS-1: how letters, numbers and shapes are written, stroke by stroke, and
 * the finger that follows them. No drawing in here.
 *
 * A letter stands between 0 (top line) and 100 (the line it sits on); 50 is
 * the middle line and small letters may hang down to 136. A stroke is a text:
 * "x,y" goes there in a straight line, "@cx,cy,rx,ry,from,to" along an oval
 * (degrees, 0 is right, 90 is down), and a "~" in front bends the whole stroke
 * softly through its points. One point alone is a dot.
 */
const ALPHABET = {
  A: ["50,0 15,100", "50,0 85,100", "28,64 72,64"],
  B: ["22,0 22,100", "22,0 50,0 @50,24,24,24,-90,90 22,48 52,48 @52,74,26,26,-90,90 22,100"],
  C: ["@52,50,40,50,-45,-315"],
  D: ["20,0 20,100", "20,0 40,0 @40,50,42,50,-90,90 20,100"],
  E: ["24,0 24,100", "24,0 78,0", "24,50 68,50", "24,100 78,100"],
  F: ["24,0 24,100", "24,0 78,0", "24,50 68,50"],
  G: ["@52,50,40,50,-45,-360 62,50"],
  H: ["18,0 18,100", "82,0 82,100", "18,50 82,50"],
  I: ["50,0 50,100", "30,0 70,0", "30,100 70,100"],
  J: ["64,0 64,72 @42,72,22,28,0,170"],
  K: ["22,0 22,100", "78,0 22,56", "40,38 80,100"],
  L: ["26,0 26,100 78,100"],
  M: ["14,0 14,100", "14,0 50,72 86,0 86,100"],
  N: ["20,0 20,100", "20,0 80,100 80,0"],
  O: ["@50,50,42,50,-90,-450"],
  P: ["24,0 24,100", "24,0 50,0 @50,26,26,26,-90,90 24,52"],
  Q: ["@50,50,42,50,-90,-450", "60,72 90,104"],
  R: ["24,0 24,100", "24,0 50,0 @50,26,26,26,-90,90 24,52", "46,52 80,100"],
  S: ["@50,25,28,25,-30,-270 @50,75,30,25,-90,150"],
  T: ["50,0 50,100", "14,0 86,0"],
  U: ["20,0 20,64 @50,64,30,36,180,0 80,0"],
  V: ["14,0 50,100 86,0"],
  W: ["6,0 28,100 50,20 72,100 94,0"],
  X: ["18,0 82,100", "82,0 18,100"],
  Y: ["16,0 50,50", "84,0 50,50 50,100"],
  Z: ["18,0 82,0 18,100 82,100"],
  a: ["@46,75,26,25,-35,-360 72,50 72,100"],
  b: ["28,0 28,100", "@54,75,26,25,180,540"],
  c: ["@52,75,27,25,-45,-315"],
  d: ["@46,75,26,25,-35,-360 72,0 72,100"],
  e: ["26,75 76,75 @51,75,25,25,0,-310"],
  f: ["@58,20,18,20,-20,-180 40,100", "24,50 60,50"],
  g: ["@46,75,26,25,-35,-360 72,50 72,114 @48,114,24,22,0,160"],
  h: ["28,0 28,100", "28,73 @51,73,23,23,180,360 74,100"],
  i: ["50,50 50,100", "50,28"],
  j: ["56,50 56,114 @36,114,20,22,0,160", "56,28"],
  k: ["28,0 28,100", "70,50 28,80", "42,70 72,100"],
  l: ["50,0 50,100"],
  m: ["16,50 16,100", "16,67 @33,67,17,17,180,360 50,100", "50,67 @67,67,17,17,180,360 84,100"],
  n: ["28,50 28,100", "28,72 @50,72,22,22,180,360 72,100"],
  o: ["@50,75,26,25,-90,-450"],
  p: ["28,50 28,136", "@54,75,26,25,180,540"],
  q: ["@46,75,26,25,-35,-360 72,50 72,136"],
  r: ["34,50 34,100", "34,72 @56,72,22,22,180,305"],
  s: ["@50,62,19,12,-30,-270 @50,87,21,13,-90,150"],
  t: ["50,14 50,100", "30,50 70,50"],
  u: ["28,50 28,78 @50,78,22,22,180,0 72,50 72,100"],
  v: ["24,50 50,100 76,50"],
  w: ["14,50 32,100 50,56 68,100 86,50"],
  x: ["26,50 74,100", "74,50 26,100"],
  y: ["26,50 50,100", "76,50 31,136"],
  z: ["26,50 74,50 26,100 74,100"],
  0: ["@50,50,34,50,-90,-450"],
  1: ["30,20 50,0 50,100"],
  2: ["@50,28,30,28,-160,25 20,100 82,100"],
  3: ["@48,25,26,25,-150,90 @48,75,30,25,-90,150"],
  4: ["56,0 16,66 86,66", "64,34 64,100"],
  5: ["30,0 28,44 @48,68,31,32,-130,150", "30,0 76,0"],
  6: ["@76,68,52,68,-100,-180 @50,70,26,30,180,-180"],
  7: ["18,0 82,0 40,100"],
  8: ["@50,25,24,25,-40,-270 @50,75,29,25,-90,270 @50,25,24,25,90,-40"],
  9: ["@48,28,26,28,0,-360 70,100"],
};
export const SHAPES = {
  circle: ["@50,50,46,46,-90,-450"],
  square: ["8,8 8,92 92,92 92,8 8,8"],
  triangle: ["50,6 4,90 96,90 50,6"],
  rectangle: ["-10,22 -10,80 110,80 110,22 -10,22"],
  oval: ["@50,50,58,36,-90,-450"],
  diamond: ["50,0 12,50 50,100 88,50 50,0"],
  star: ["50,2 21,90 97,36 3,36 79,90 50,2"],
  heart: ["~50,28 40,10 22,6 6,18 6,40 22,64 50,94", "~50,28 60,10 78,6 94,18 94,40 78,64 50,94"],
  pentagon: ["50,3 3,38 21,94 79,94 97,38 50,3"],
  hexagon: ["27,8 2,50 27,92 73,92 98,50 73,8 27,8"],
};
/** Accents, for names such as José and Zoë, and for Ñ, Ä, Ö and Ü. Drawn above y 0 of the mark's own place. */
const MARKS = {
  "\u0301": ["58,-22 44,-8"], "\u0300": ["42,-22 56,-8"], "\u0302": ["36,-8 50,-22 64,-8"], "\u030c": ["36,-22 50,-8 64,-22"],
  "\u0303": ["~32,-10 42,-19 58,-11 68,-20"], "\u0308": ["36,-14", "64,-14"], "\u030a": ["@50,-16,9,8,-90,-450"], "\u0327": ["~52,100 58,112 44,120"],
};
const shift = (stroke, right, down) => stroke.replace(/(@?)(-?[\d.]+),(-?[\d.]+)/g, (all, oval, x, y) => `${oval}${Number(x) + right},${Number(y) + down}`);
// An oval holds more numbers than its middle: only the first pair of it moves.
const moved = (stroke, right, down) => stroke.split(" ").map(part => {
  if (!part.startsWith("@")) return shift(part, right, down);
  const [x, y, ...rest] = part.slice(1).split(","); return `@${Number(x) + right},${Number(y) + down},${rest.join(",")}`;
}).join(" ");

/** The strokes of one letter or number, with its accents; null when it cannot be written here. */
export function strokesOf(sign) {
  const [base, ...marks] = [...String(sign ?? "").normalize("NFD")], own = Object.hasOwn(ALPHABET, base ?? "") ? ALPHABET[base] : null;
  if (!own || marks.some(mark => !MARKS[mark])) return null;
  const small = /[acegimnopqrsuvwxyz]/.test(base), above = marks.some(mark => mark !== "\u0327");
  // The dot of an i makes room for its accent.
  const letter = above && /[ij]/.test(base) ? own.slice(0, -1) : own;
  return [...letter, ...marks.flatMap(mark => MARKS[mark].map(stroke => moved(stroke, 0, small && mark !== "\u0327" ? 50 : 0)))];
}
/** Several signs in a row, such as the 1 and the 7 of 17. */
export function strokesOfAll(signs, pitch = 88) {
  const all = [...String(signs)].map(strokesOf); if (!all.length || all.includes(null)) return null;
  return all.flatMap((strokes, at) => strokes.map(stroke => moved(stroke, at * pitch, 0)));
}
/** What can be written of a name: letters only, no more than fit. */
export const cleanName = text => [...String(text ?? "").normalize("NFC")].filter(strokesOf).filter(sign => !/\d/.test(sign)).slice(0, 14).join("");

const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function bend(points) {
  const out = [points[0]];
  for (let at = 0; at < points.length - 1; at++) {
    const a = points[at - 1] ?? points[at], b = points[at], c = points[at + 1], d = points[at + 2] ?? c;
    for (let step = 1; step <= 12; step++) { const t = step / 12, on = k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); out.push({ x: on("x"), y: on("y") }); }
  }
  return out;
}
/** The points of a stroke, never more than `gap` apart. */
export function pointsOf(stroke, gap = 3) {
  const soft = stroke.startsWith("~"), rough = [];
  for (const part of stroke.slice(soft ? 1 : 0).split(" ")) {
    if (!part.startsWith("@")) { const [x, y] = part.split(",").map(Number); rough.push({ x, y }); continue; }
    const [cx, cy, rx, ry, from, to] = part.slice(1).split(",").map(Number), steps = Math.max(2, Math.ceil(Math.abs(to - from) / 6));
    for (let step = 0; step <= steps; step++) { const turn = (from + (to - from) * step / steps) * Math.PI / 180; rough.push({ x: cx + rx * Math.cos(turn), y: cy + ry * Math.sin(turn) }); }
  }
  const line = soft ? bend(rough) : rough, out = [line[0]];
  for (let at = 1; at < line.length; at++) {
    const a = line[at - 1], b = line[at], long = far(a, b); if (long < .01) continue;
    const steps = Math.ceil(long / gap); for (let step = 1; step <= steps; step++) out.push({ x: a.x + (b.x - a.x) * step / steps, y: a.y + (b.y - a.y) * step / steps });
  }
  return out;
}
export const boxOf = (strokes, pad = 0) => {
  const all = strokes.flat(), xs = all.map(p => p.x), ys = all.map(p => p.y), x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
  return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y };
};

/**
 * A finger follows the strokes in their order. It may stray by `near`, lift and
 * come back, but it cannot jump ahead: a child learns the way, not the picture.
 */
export function createTrace(strokes, { near = 17, ahead = 26 } = {}) {
  const lines = strokes.map(stroke => pointsOf(stroke)); let line = 0, at = 0, last = null;
  const done = () => line >= lines.length;
  function look(spot) {
    if (done()) return false;
    const points = lines[line]; let best = -1, close = near, gone = 0;
    for (let next = at; next < points.length; next++) {
      if (next > at) gone += far(points[next - 1], points[next]); if (gone > ahead) break;
      const away = far(points[next], spot); if (away < close || away === close && next > best) { close = away; best = next; }
    }
    if (best < 0) return false; const before = at; at = Math.max(at, best);
    // The last bit is given: small fingers stop a little early.
    if (points.length - 1 - at <= 2) { line++; at = 0; last = null; return true; }
    return at > before;
  }
  return {
    lines, get done() { return done(); }, get line() { return line; }, get at() { return at; },
    /** Where the finger should be now. */
    get spot() { return done() ? null : lines[line][at]; },
    lift() { last = null; },
    /** @returns {{moved: boolean, stroke: boolean}} whether it went on, and whether a stroke was finished */
    to(spot) {
      const from = last ?? spot, steps = Math.max(1, Math.ceil(far(from, spot) / 5)), was = line; let went = false;
      for (let step = 1; step <= steps && line === was; step++) went = look({ x: from.x + (spot.x - from.x) * step / steps, y: from.y + (spot.y - from.y) * step / steps }) || went;
      if (line === was) last = spot; return { moved: went, stroke: line !== was };
    },
    /** For the keys, and for showing how it is done. */
    push(steps = 2) { if (done()) return false; at += steps; if (at >= lines[line].length - 1) { line++; at = 0; last = null; return true; } return false; },
    again() { line = 0; at = 0; last = null; },
  };
}
