/**
 * SCAN-PAPER-1: the sums behind the paper scanner, with no DOM. Four corners in
 * a photo, the true shape of the sheet they belong to, how its paper gets white
 * again, and the PDF at the end.
 *
 * Corners are [left, top] as shares of the photo's sides, from the top left one
 * round with the clock.
 */
import { pdfLibrary } from "./pdf-library.mjs";

export const LOOKS = Object.freeze(["clean", "gray", "photo"]);
export const MOST_PAGES = 60;
/** Below this the finder is guessing, and the owner is asked to look. */
export const SURE = .55;
/** All of the photo. */
export const WHOLE = Object.freeze([[0, 0], [1, 0], [1, 1], [0, 1]].map(Object.freeze));
/** Where the corners wait when no sheet was found: a little inside, so they can be taken hold of. */
export const INSIDE = Object.freeze([[.08, .08], [.92, .08], [.92, .92], [.08, .92]].map(Object.freeze));

/** Four corners that go round one way, none of them a dent, and not a sliver. */
export function goodCorners(corners) {
  if (corners?.length !== 4 || corners.some(([x, y]) => !(x >= 0 && x <= 1 && y >= 0 && y <= 1))) return false;
  let area = 0;
  for (let at = 0; at < 4; at++) {
    const [ax, ay] = corners[at], [bx, by] = corners[(at + 1) % 4], [cx, cy] = corners[(at + 2) % 4];
    if ((bx - ax) * (cy - by) - (by - ay) * (cx - bx) < .002) return false;
    area += ax * by - bx * ay;
  }
  return area / 2 > .01;
}
/** One corner moved, or the same corners when that would fold the sheet. */
export function moveCorner(corners, at, x, y) {
  const next = corners.map((corner, each) => each === at ? [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))] : corner);
  return goodCorners(next) ? next : corners;
}
/** How far apart two finds are: the largest step of a corner. */
export const apart = (a, b) => Math.max(...a.map(([x, y], at) => Math.hypot(x - b[at][0], y - b[at][1])));

/**
 * The finder draws its line a hair outside the sheet, which leaves a rim of
 * table. Along each side this looks for the step from table to paper, a little
 * way in and out, and lays a straight line through where most of them are. A
 * side without a clear step stays as it was found.
 * First far and roughly, then near and exactly.
 * @param light one brightness for each point of the picture
 * @returns {{corners: number[][], clear: number}} and how many of the four sides have a step
 */
export function closeIn(corners, light, width, height) { return lineUp(lineUp(corners, light, width, height, .045, .14).corners, light, width, height, .014, .03); }
function lineUp(corners, light, width, height, part, lean) {
  let clear = 0;
  const at = corners.map(([x, y]) => [x * width, y * height]), reach = Math.max(6, Math.round(Math.max(width, height) * part)), middle = [0, 1].map(i => at.reduce((sum, corner) => sum + corner[i], 0) / 4);
  const seen = (x, y) => light[Math.max(0, Math.min(height - 1, Math.round(y))) * width + Math.max(0, Math.min(width - 1, Math.round(x)))];
  const sides = at.map((from, side) => {
    const to = at[(side + 1) % 4], long = Math.hypot(to[0] - from[0], to[1] - from[1]), along = [(to[0] - from[0]) / long, (to[1] - from[1]) / long]; let inward = [-along[1], along[0]];
    if ((middle[0] - from[0]) * inward[0] + (middle[1] - from[1]) * inward[1] < 0) inward = inward.map(v => -v);
    const steps = [], count = 72;
    for (let i = 0; i < count; i++) {
      const far = long * (.06 + .88 * i / (count - 1)), x = from[0] + along[0] * far, y = from[1] + along[1] * far, line = [];
      for (let deep = -reach - 3; deep <= reach + 3; deep++) { let sum = 0; for (let near = -2; near <= 2; near++) sum += seen(x + inward[0] * deep + along[0] * near, y + inward[1] * deep + along[1] * near); line.push(sum / 5); }
      const best = { up: [0, 0], down: [0, 0] };
      for (let deep = 3; deep < line.length - 3; deep++) { const step = (line[deep + 1] + line[deep + 2] + line[deep + 3] - line[deep - 1] - line[deep - 2] - line[deep - 3]) / 3 * (1 - .6 * Math.abs(deep - 3 - reach) / reach); if (step > best.up[0]) best.up = [step, deep - 3 - reach]; if (-step > best.down[0]) best.down = [-step, deep - 3 - reach]; }
      steps.push({ far, ...best });
    }
    // Paper is lighter than the table. The other way round only where that is plain, for a printed frame is a dark step too.
    const total = way => steps.reduce((sum, each) => sum + each[way][0], 0), way = total("up") * 2.5 >= total("down") ? "up" : "down", points = steps.filter(each => each[way][0] > 9).map(each => [each.far, each[way][1]]);
    let best = null; const off = Math.max(1.2, reach * .06);
    for (let i = 0; i < points.length; i += 2) for (let j = i + 8; j < points.length; j += 3) { const slope = (points[j][1] - points[i][1]) / (points[j][0] - points[i][0]), start = points[i][1] - slope * points[i][0]; if (Math.abs(slope) > lean) continue; const on = points.filter(([far, deep]) => Math.abs(start + slope * far - deep) < off); if (on.length > (best?.on.length ?? 0)) best = { on }; }
    if (!best || best.on.length < count * .4) return [from, to]; clear++;
    const n = best.on.length, mx = best.on.reduce((sum, [far]) => sum + far, 0) / n, my = best.on.reduce((sum, [, deep]) => sum + deep, 0) / n, slope = best.on.reduce((sum, [far, deep]) => sum + (far - mx) * (deep - my), 0) / best.on.reduce((sum, [far]) => sum + (far - mx) ** 2, 0);
    // One dot further in, for the step itself is half table.
    return [0, long].map(far => { const deep = my + slope * (far - mx) + 1.2; return [from[0] + along[0] * far + inward[0] * deep, from[1] + along[1] * far + inward[1] * deep]; });
  });
  const next = sides.map(([a, b], side) => { const [c, d] = sides[(side + 3) % 4], ab = [b[0] - a[0], b[1] - a[1]], cd = [d[0] - c[0], d[1] - c[1]], under = cd[0] * ab[1] - cd[1] * ab[0]; if (Math.abs(under) < 1e-6) return at[side]; const part = ((a[0] - c[0]) * ab[1] - (a[1] - c[1]) * ab[0]) / under; return [c[0] + cd[0] * part, c[1] + cd[1] * part]; })
    .map(([x, y]) => [Math.min(1, Math.max(0, x / width)), Math.min(1, Math.max(0, y / height))]);
  return { corners: goodCorners(next) && apart(next, corners) < part * 2.7 ? next : corners, clear };
}

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/**
 * Width over height of the sheet itself. A page seen from the side looks shorter
 * than it is, so its edges alone would make the letters squat. After Zhang and
 * He, "Whiteboard scanning and image enhancement" (2007): the middle of the
 * photo is where the lens points, and four corners of a rectangle then tell how
 * far the lens was. Seen nearly from above they tell little, so a phone's usual
 * lens is taken.
 */
export function sheetShape(corners, width, height) {
  const long = Math.max(width, height), [tl, tr, br, bl] = corners.map(([x, y]) => [(x - .5) * width / long, (y - .5) * height / long, 1]);
  const over = cross(tl, br), k2 = dot(over, bl) / dot(cross(tr, br), bl), k3 = dot(over, tr) / dot(cross(bl, br), tr);
  const across = tr.map((v, i) => k2 * v - tl[i]), down = bl.map((v, i) => k3 * v - tl[i]);
  let lens = -(across[0] * down[0] + across[1] * down[1]) / (across[2] * down[2]);
  if (!(lens > .3 && lens < 4) || Math.abs(across[2]) < .04 || Math.abs(down[2]) < .04) lens = .6;
  const size = v => Math.sqrt((v[0] ** 2 + v[1] ** 2) / lens + v[2] ** 2), shape = size(across) / size(down);
  return Number.isFinite(shape) && shape > .05 && shape < 20 ? shape : width / height;
}
/** The papers most letters are on, in points: A4 and US Letter. */
const PAPERS = [[595.28, 841.89], [612, 792]];
/** The sheet a shape belongs to, standing or lying: a paper size when it is close to one, otherwise its own shape. */
export function paperOf(shape) {
  const lies = shape > 1, narrow = lies ? 1 / shape : shape;
  const [paper] = PAPERS.map(size => [size, Math.abs(narrow / (size[0] / size[1]) - 1)]).filter(([, off]) => off < .045).sort((a, b) => a[1] - b[1])[0] ?? [];
  const [w, h] = paper ?? [PAPERS[0][1] * narrow, PAPERS[0][1]];
  return lies ? { width: h, height: w, known: !!paper } : { width: w, height: h, known: !!paper };
}

// ── White paper ──────────────────────────────────────────────
const CELLS = 96;
/**
 * The light that falls on the paper, one value for each patch of it and each
 * colour: what the brightest parts of the patch have, carried over words and
 * small pictures, and smoothed.
 */
function lightOf(data, width, height) {
  const cell = Math.max(4, Math.ceil(Math.max(width, height) / CELLS)), wide = Math.ceil(width / cell), high = Math.ceil(height / cell), light = [0, 1, 2].map(() => new Float32Array(wide * high)), counts = new Uint32Array(192);
  for (let cy = 0; cy < high; cy++) for (let cx = 0; cx < wide; cx++) {
    counts.fill(0); let all = 0;
    for (let y = cy * cell, bottom = Math.min(height, y + cell); y < bottom; y++) for (let at = (y * width + cx * cell) * 4, end = (y * width + Math.min(width, (cx + 1) * cell)) * 4; at < end; at += 4) { counts[data[at] >> 2]++; counts[64 + (data[at + 1] >> 2)]++; counts[128 + (data[at + 2] >> 2)]++; all++; }
    for (let c = 0; c < 3; c++) { let left = all * .15, bin = 63; while (bin > 0 && (left -= counts[c * 64 + bin]) > 0) bin--; light[c][cy * wide + cx] = bin * 4 + 2; }
  }
  const pass = (from, reach, join) => { const to = new Float32Array(from.length), half = new Float32Array(from.length);
    for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) half[y * wide + x] = join(from, y * wide + Math.max(0, x - reach), y * wide + Math.min(wide - 1, x + reach), 1);
    for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) to[y * wide + x] = join(half, Math.max(0, y - reach) * wide + x, Math.min(high - 1, y + reach) * wide + x, wide);
    return to; };
  const most = (list, from, to, step) => { let best = 0; for (let at = from; at <= to; at += step) best = Math.max(best, list[at]); return best; };
  const mean = (list, from, to, step) => { let sum = 0, n = 0; for (let at = from; at <= to; at += step) { sum += list[at]; n++; } return sum / n; };
  return { cell, wide, high, light: light.map(each => {
    // Something large and dark is a picture, not a shadow: it is not lit up to white.
    const least = .4 * Float32Array.from(each).sort()[Math.floor(each.length * .9)];
    return pass(pass(pass(each, 2, most), 2, mean), 2, mean).map(value => Math.max(value, least, 16));
  }) };
}
/** Makes the paper white and the ink dark, in place: shadows, yellow lamps and gray corners go. `gray` also takes the colours away. */
export function cleanPaper(data, width, height, gray = false) {
  const { cell, wide, high, light } = lightOf(data, width, height), [low, top] = gray ? [.3, .84] : [.1, .88], scale = 255 / (top - low), row = [0, 1, 2].map(() => new Float32Array(wide));
  for (let y = 0; y < height; y++) {
    const fy = Math.max(0, Math.min(high - 1, (y + .5) / cell - .5)), up = Math.floor(fy), below = Math.min(high - 1, up + 1), v = fy - up;
    for (let c = 0; c < 3; c++) for (let x = 0; x < wide; x++) row[c][x] = light[c][up * wide + x] * (1 - v) + light[c][below * wide + x] * v;
    for (let x = 0, at = y * width * 4; x < width; x++, at += 4) {
      const fx = Math.max(0, Math.min(wide - 1, (x + .5) / cell - .5)), left = Math.floor(fx), right = Math.min(wide - 1, left + 1), u = fx - left;
      const r = data[at] / (row[0][left] * (1 - u) + row[0][right] * u), g = data[at + 1] / (row[1][left] * (1 - u) + row[1][right] * u), b = data[at + 2] / (row[2][left] * (1 - u) + row[2][right] * u);
      // The array holds whole numbers from 0 to 255 and cuts off what is over.
      if (gray) data[at] = data[at + 1] = data[at + 2] = (r * .299 + g * .587 + b * .114 - low) * scale;
      else { data[at] = (r - low) * scale; data[at + 1] = (g - low) * scale; data[at + 2] = (b - low) * scale; }
    }
  }
  return data;
}

// ── One PDF ──────────────────────────────────────────────────
/** @param sheets [{bytes (JPEG), width, height, lines?}], in order. `lines` are what the text reader found: they are laid unseen over the picture */
export async function scansToPdf(sheets) {
  if (!sheets.length) throw new Error("There are no pages to save.");
  const lib = await pdfLibrary(), made = await lib.PDFDocument.create(), pages = [];
  for (const { bytes, width, height, lines } of sheets) { const size = paperOf(width / height), page = made.addPage([size.width, size.height]); page.drawImage(await made.embedJpg(bytes), { x: 0, y: 0, width: size.width, height: size.height }); pages.push({ page, lines }); }
  if (sheets.some(({ lines }) => lines?.length)) (await import("./scan-words.mjs")).addWords(lib, made, pages);
  made.setProducer("Athena"); made.setCreator("Athena"); return made.save();
}
/** "Scan 2026-12-24.pdf", by the owner's own calendar. */
export const scanName = (now = new Date()) => `Scan ${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}.pdf`;
/** The page at `at` one place earlier (-1) or later (1). */
export function shiftPage(pages, at, way) { const to = at + way, next = [...pages]; if (next[at] && next[to]) [next[at], next[to]] = [next[to], next[at]]; return next; }
