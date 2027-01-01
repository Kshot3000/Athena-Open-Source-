/**
 * READ-TEXT-1: the sums around the two small models that read a picture.
 *
 * The first model says for every point how surely it belongs to writing; the
 * second reads one line at a time. Between them the lines are found, cut out
 * straight and, in the end, put in the order a person reads them. No DOM and
 * no network here: ui/text-worker.mjs runs the models.
 *
 * A box is one line of writing: its middle, its size along and across the
 * writing, and how it leans, in points of the picture it was found in.
 */
/** Longest side the finding model looks at, and longest side lines are cut from. */
export const FIND_SIDE = 1600, CUT_SIDE = 3200;
export const MOST_LINES = 600;
const SURE = 0.2, SURE_BOX = 0.4, GROW = 1.4, TALL = 48, LEAST_WIDE = 320, MOST_WIDE = 3200;
/** A line she is less sure of than this is left out: grain, leaves and brickwork look a little like letters. */
export const READABLE = 0.5;

/** The size a picture is looked at: never larger than it is, both sides in steps of 32. */
export function findSize(width, height, side = FIND_SIDE) {
  const scale = Math.min(1, side / Math.max(width, height)), step = length => Math.max(32, Math.round(length * scale / 32) * 32);
  return { width: step(width), height: step(height) };
}

/**
 * ASK-PAPER-1: a screenshot of a whole chat is far longer than it is wide, and
 * made small as one picture nobody could read it. So it is looked at piece by
 * piece. The pieces lie over each other, and each keeps the lines whose middle
 * falls in its own stretch (`from` to `to`, along the long side): a line on the
 * seam is whole in one of them and is read once.
 */
export const LONG = 2.2;
export function pieces(width, height, side = FIND_SIDE) {
  const long = Math.max(width, height), short = Math.min(width, height), tall = height >= width;
  if (long <= side || long < short * LONG) return [{ x: 0, y: 0, width, height, from: -Infinity, to: Infinity }];
  const most = Math.max(short * 1.4, side * .75), over = Math.round(most * .12), count = Math.max(2, Math.ceil((long - over) / (most - over))), step = (long - over) / count;
  return Array.from({ length: count }, (_, i) => {
    const start = Math.round(i * step), size = Math.min(long - start, Math.ceil(step + over)), edge = at => at <= 0 ? -Infinity : at >= count ? Infinity : at * step + over / 2;
    return { ...tall ? { x: 0, y: start, width, height: size } : { x: start, y: 0, width: size, height }, from: edge(i), to: edge(i + 1) };
  });
}

/** RGBA to what the finding model takes: blue, green, red, one after another. */
export function findInput(rgba, width, height) {
  const size = width * height, out = new Float32Array(size * 3), mean = [0.485, 0.456, 0.406], spread = [0.229, 0.224, 0.225];
  for (let c = 0; c < 3; c++) for (let i = 0, from = 2 - c, to = c * size; i < size; i++, from += 4, to++) out[to] = (rgba[from] / 255 - mean[c]) / spread[c];
  return out;
}

/** The lines of writing in what the finding model answered. */
export function findBoxes(sure, width, height) {
  const seen = new Uint8Array(sure.length), stack = [], boxes = [];
  for (let start = 0; start < sure.length; start++) {
    if (seen[start] || sure[start] <= SURE) continue;
    seen[start] = 1; stack.push(start);
    const left = new Map(), right = new Map();
    let count = 0, sum = 0;
    while (stack.length) {
      const at = stack.pop(), x = at % width, y = (at - x) / width;
      count++; sum += sure[at];
      if (!(left.get(y) <= x)) left.set(y, x);
      if (!(right.get(y) >= x)) right.set(y, x);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, next = ny * width + nx;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height || seen[next] || sure[next] <= SURE) continue;
        seen[next] = 1; stack.push(next);
      }
    }
    if (count < 12 || sum / count < SURE_BOX) continue;
    const points = [];
    for (const [y, x] of left) points.push([x, y], [x, y + 1]);
    for (const [y, x] of right) points.push([x + 1, y], [x + 1, y + 1]);
    const box = tightest(points);
    if (Math.min(box.along, box.across) < 3) continue;
    // The model marks the heart of a line; the letters reach further.
    const grow = box.along * box.across * GROW / (box.along + box.across);
    boxes.push({ ...box, along: box.along + grow, across: box.across + grow });
  }
  return boxes.sort((a, b) => b.along * b.across - a.along * a.across).slice(0, MOST_LINES);
}

/** The smallest upright or leaning rectangle round some points, leaning at most 45 degrees. */
export function tightest(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = list => { const out = []; for (const p of list) { while (out.length > 1 && turn(out.at(-2), out.at(-1), p) <= 0) out.pop(); out.push(p); } out.pop(); return out; };
  const hull = [...half(sorted), ...half(sorted.reverse())];
  let best = null;
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i], b = hull[(i + 1) % hull.length];
    let lean = Math.atan2(b[1] - a[1], b[0] - a[0]);
    lean -= Math.round(lean / (Math.PI / 2)) * (Math.PI / 2);
    const cos = Math.cos(lean), sin = Math.sin(lean);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, y] of hull) { const u = x * cos + y * sin, v = y * cos - x * sin; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const area = (u1 - u0) * (v1 - v0);
    if (!best || area < best.area - 1e-6) { const u = (u0 + u1) / 2, v = (v0 + v1) / 2; best = { area, x: u * cos - v * sin, y: u * sin + v * cos, along: u1 - u0, across: v1 - v0, lean }; }
  }
  const { area: _, ...box } = best;
  return box;
}

const middle = list => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;
/** Whether the page lies on its side: most of its writing stands upright. */
export function onItsSide(boxes) {
  let up = 0, flat = 0;
  for (const { along, across } of boxes) if (across > along * 1.5) up += across; else if (along > across * 1.5) flat += along;
  return up > flat;
}
/** Every box as its line runs, in quarter turns from the picture. A lone "1" in an upright page is tall, and still upright. */
export function direct(boxes, side = onItsSide(boxes)) {
  const tall = middle(boxes.map(({ along, across }) => side ? along : across));
  return boxes.map(box => {
    const [run, height] = side ? [box.across, box.along] : [box.along, box.across], other = height > run * 3 && height > tall * 3;
    return side !== other ? { ...box, along: box.across, across: box.along, lean: box.lean + Math.PI / 2 } : { ...box };
  });
}
/** The same line, read from its other end. */
export const flipped = box => ({ ...box, lean: box.lean + Math.PI });

/** Its four corners, from the start of the line round. */
export function cornersOf({ x, y, along, across, lean }) {
  const cos = Math.cos(lean), sin = Math.sin(lean);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const u = i * along / 2, v = j * across / 2; return [x + u * cos - v * sin, y + u * sin + v * cos]; });
}

/** One line cut out straight, 48 points tall, for the reading model. `scale` leads from the box to this picture. */
export function cutLine(rgba, width, height, box, scale = [1, 1]) {
  const cos = Math.cos(box.lean), sin = Math.sin(box.lean);
  // The two scales may differ by a hair, because the model wants sides in steps of 32.
  const along = box.along * Math.hypot(cos * scale[0], sin * scale[1]), across = box.across * Math.hypot(sin * scale[0], cos * scale[1]);
  const wide = Math.max(8, Math.min(MOST_WIDE, Math.round(TALL * along / across))), room = Math.max(LEAST_WIDE, Math.ceil(wide / 8) * 8);
  const out = new Float32Array(3 * TALL * room), size = TALL * room, many = Math.max(1, Math.min(4, Math.round(across / TALL)));
  for (let y = 0; y < TALL; y++) for (let x = 0; x < wide; x++) {
    let r = 0, g = 0, b = 0;
    // A large line is made smaller by averaging, or thin strokes would fall between the points.
    for (let j = 0; j < many; j++) for (let i = 0; i < many; i++) {
      const u = ((x + (i + .5) / many) / wide - .5) * box.along, v = ((y + (j + .5) / many) / TALL - .5) * box.across;
      const px = Math.min(width - 1.001, Math.max(0, (box.x + u * cos - v * sin) * scale[0] - .5)), py = Math.min(height - 1.001, Math.max(0, (box.y + u * sin + v * cos) * scale[1] - .5));
      const x0 = px | 0, y0 = py | 0, fx = px - x0, fy = py - y0, a = (y0 * width + x0) * 4, c = a + width * 4;
      const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
      r += rgba[a] * w00 + rgba[a + 4] * w10 + rgba[c] * w01 + rgba[c + 4] * w11;
      g += rgba[a + 1] * w00 + rgba[a + 5] * w10 + rgba[c + 1] * w01 + rgba[c + 5] * w11;
      b += rgba[a + 2] * w00 + rgba[a + 6] * w10 + rgba[c + 2] * w01 + rgba[c + 6] * w11;
    }
    const at = y * room + x, each = 127.5 * many * many;
    out[at] = b / each - 1; out[at + size] = g / each - 1; out[at + 2 * size] = r / each - 1;
  }
  return { input: out, width: room, height: TALL, wide };
}

/**
 * What the reading model answered, as text. `letters` starts after the blank and ends with a space.
 * `spots` tells for each letter of the text where its middle lies, as a share of the picture's width.
 */
export function readLetters(answer, steps, kinds, letters) {
  const signs = [], from = []; let before = 0, sum = 0, count = 0;
  for (let step = 0; step < steps; step++) {
    let best = 0, most = -Infinity;
    for (let kind = 0, at = step * kinds; kind < kinds; kind++, at++) if (answer[at] > most) { most = answer[at]; best = kind; }
    if (best && best !== before) { signs.push(best <= letters.length ? letters[best - 1] : " "); from.push([step, step]); sum += most; count++; } else if (best) from.at(-1)[1] = step;
    before = best;
  }
  let first = 0, last = signs.length; while (first < last && !signs[first].trim()) first++; while (last > first && !signs[last - 1].trim()) last--;
  return { text: signs.slice(first, last).join(""), sure: count ? sum / count : 0, spots: signs.slice(first, last).map((sign, at) => [sign, (from[first + at][0] + from[first + at][1] + 1) / 2 / steps]) };
}

/**
 * The lines in reading order, as they stand on the page.
 * @param lines {text, sure, x, y, along, across, lean}[]
 * @returns {{text:string, lines:object[]}}
 */
export function layOut(lines) {
  const kept = lines.filter(({ text, sure }) => sure >= READABLE && /[\p{L}\p{N}]/u.test(text));
  if (!kept.length) return { text: "", lines: [] };
  // The page is turned straight first, by how most of its writing leans.
  const long = kept.filter(({ along, across }) => along > across * 3), lean = middle((long.length ? long : kept).map(line => line.lean)), cos = Math.cos(lean), sin = Math.sin(lean);
  const placed = kept.map(line => { const u = line.x * cos + line.y * sin, v = line.y * cos - line.x * sin; return { line, left: u - line.along / 2, right: u + line.along / 2, top: v - line.across / 2, bottom: v + line.across / 2, mid: v, tall: line.across }; });
  const order = [], text = inOrder(placed, order);
  return { text, lines: order.map(({ line }) => line) };
}

const LONG_LINE = 18;
/** Two columns of running text are read one after the other. Names beside prices are not columns. */
function gutter(placed) {
  if (placed.length < 6) return null;
  const sorted = [...placed].sort((a, b) => a.left - b.left), tall = middle(placed.map(p => p.tall));
  const running = side => side.length > 2 && side.filter(({ line }) => line.text.length >= LONG_LINE).length >= side.length * .6;
  const height = side => Math.max(...side.map(p => p.bottom)) - Math.min(...side.map(p => p.top));
  let reach = -Infinity;
  for (let i = 0; i < sorted.length; i++) {
    if (i && sorted[i].left - reach > tall * .5) {
      const sides = [sorted.slice(0, i), sorted.slice(i)];
      if (sides.every(running) && Math.min(...sides.map(height)) > tall * 4) return sides;
    }
    reach = Math.max(reach, sorted[i].right);
  }
  return null;
}
function inOrder(placed, order) {
  const sides = gutter(placed);
  if (sides) return sides.map(side => inOrder(side, order)).join("\n\n");
  // A heading over both columns hides the gap between them, so it is taken off the top, and a foot off the bottom.
  if (placed.length > 6) {
    const down = [...placed].sort((a, b) => a.mid - b.mid);
    for (let many = 1; many <= down.length - 6; many++) {
      if (gutter(down.slice(many))) return [inOrder(down.slice(0, many), order), inOrder(down.slice(many), order)].join("\n\n");
      if (gutter(down.slice(0, -many))) return [inOrder(down.slice(0, -many), order), inOrder(down.slice(-many), order)].join("\n\n");
    }
  }
  const rows = [];
  for (const each of [...placed].sort((a, b) => a.mid - b.mid)) {
    // The same row: their middles are nearer than half a line, and they do not stand on each other.
    const row = rows.slice(-3).reverse().find(({ mid, tall, parts }) => Math.abs(each.mid - mid) < Math.min(tall, each.tall) * .5 && parts.every(p => Math.min(p.right, each.right) - Math.max(p.left, each.left) < Math.min(p.tall, each.tall)));
    if (row) { row.parts.push(each); row.mid = row.parts.reduce((sum, p) => sum + p.mid, 0) / row.parts.length; }
    else rows.push({ mid: each.mid, tall: each.tall, parts: [each] });
  }
  rows.sort((a, b) => a.mid - b.mid);
  const steps = rows.slice(1).map((row, i) => row.mid - rows[i].mid), usual = middle(steps);
  let out = "";
  rows.forEach((row, i) => {
    row.parts.sort((a, b) => a.left - b.left); order.push(...row.parts);
    if (i) out += steps[i - 1] > Math.max(usual * 1.45, row.tall * 1.6) ? "\n\n" : "\n";
    row.parts.forEach((part, at) => { out += (at ? part.left - row.parts[at - 1].right > part.tall * 1.2 ? "    " : " " : "") + part.line.text; });
  });
  return out;
}
