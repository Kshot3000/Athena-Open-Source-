// EARTH-3: the satellite close-ups in the colours of the big Earth.
//
// The close-ups (EOX, Sentinel-2) are darker at sea and far yellower over
// deserts than NASA's Blue Marble around them, so their squares showed. The
// fine detail stays theirs, the broad colour becomes Blue Marble's: every
// picture is multiplied by how far the two lie apart at that place. Those
// factors come in vendor/earth/tone.webp, one map for land, one for sea, and
// one that says where sea is near.
//
// Out at sea the close-ups are half photograph, half painted, with a dark seam
// along every coast. From afar the open sea therefore stays clear and the big
// Earth shows through; small islands and reefs, brighter than water, remain.

const WIDE = 512, HIGH = 256, STEP = 16;
const FACTOR = Float32Array.from({ length: 256 }, (_, v) => 2 ** ((v - 128) / 42));

/** The three maps, from the pixels of tone.webp (red, green, blue, alpha). */
export function readTone(pixels) {
  if (pixels.length !== WIDE * HIGH * 3 * 4) throw new Error("The colour map of the Earth is not the expected size.");
  const part = (n, of) => Float32Array.from({ length: WIDE * HIGH * 3 }, (_, i) => of(pixels[(n * WIDE * HIGH + Math.floor(i / 3)) * 4 + (i % 3)]));
  return { land: part(0, v => FACTOR[v]), sea: part(1, v => FACTOR[v]), near: part(2, v => v / 255) };
}

/** One value of a map between its points; it goes round the Earth. */
function at(map, u, v, c) {
  const x = u * WIDE - 0.5, y = Math.min(HIGH - 1.001, Math.max(0, v * HIGH - 0.5)), x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const get = (i, j) => map[(j * WIDE + ((i % WIDE) + WIDE) % WIDE) * 3 + c];
  return (get(x0, y0) * (1 - fx) + get(x0 + 1, y0) * fx) * (1 - fy) + (get(x0, y0 + 1) * (1 - fx) + get(x0 + 1, y0 + 1) * fx) * fy;
}

/** How much a pixel looks like water: clearly bluer than it is green. */
export const watery = (r, g, b) => Math.min(1, Math.max(0, ((b - Math.max(r, g)) / (b + 1) - 0.08) / 0.14));

const step = (from, to, v) => { const t = Math.min(1, Math.max(0, (v - from) / (to - from))); return t * t * (3 - 2 * t); };
/** Open sea or not, 0 to 1. Muddy water is dark and has no colour of its own, woods are green. */
const plainSea = (r, g, b) => Math.max(watery(r, g, b), step(14, 8, g - r)) * step(112, 72, (r + g + b) / 3);

/** Repaint a 256-pixel map square in place. Seven factors change slowly over a
 * square, so they are worked out every 16 pixels and drawn straight between.
 * Close by, where nothing of the big Earth is left to match, a grey city must
 * not take on the green of the woods around it, so the repainting gets weaker. */
export function toneTile(data, level, x, y, tone, open = null) {
  const share = Math.min(1, Math.max(0.35, 1 - (level - 6) * 0.17)), n = 2 ** level, side = 256 / STEP + 1, grid = new Float32Array(side * side * 7);
  for (let j = 0; j < side; j++) {
    const lat = Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + j / (side - 1))) / n))), v = 0.5 - lat / Math.PI;
    for (let i = 0; i < side; i++) {
      const u = (x + i / (side - 1)) / n, o = (j * side + i) * 7;
      for (let c = 0; c < 3; c++) { grid[o + c] = at(tone.land, u, v, c) ** share; grid[o + 3 + c] = at(tone.sea, u, v, c) ** share; }
      grid[o + 6] = at(tone.near, u, v, 0);
    }
  }
  const row = new Float32Array(side * 7), clear = open ? Math.min(1, Math.max(0, (11 - level) / 3)) : 0;
  for (let py = 0; py < 256; py++) {
    const j = Math.floor(py / STEP), fy = (py % STEP) / STEP;
    const down = clear && (0.5 - Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + (py + 0.5) / 256)) / n))) / Math.PI) * open.height - 0.5;
    const top = Math.max(0, Math.floor(down)), low = Math.min(open?.height - 1, top + 1), fv = down - top;
    for (let k = 0; k < row.length; k++) row[k] = grid[j * side * 7 + k] * (1 - fy) + grid[(j + 1) * side * 7 + k] * fy;
    for (let px = 0; px < 256; px++) {
      const o = Math.floor(px / STEP) * 7, fx = (px % STEP) / STEP, p = (py * 256 + px) * 4, r = data[p], g = data[p + 1], b = data[p + 2];
      if (clear) {
        // Where the map of the coasts says water all round.
        const over = ((x + (px + 0.5) / 256) / n) * open.width - 0.5, left = Math.floor(over), fh = over - left, a = (left + open.width) % open.width, e = (left + 1) % open.width, w = open.width;
        const water = (open.data[top * w + a] * (1 - fh) + open.data[top * w + e] * fh) * (1 - fv) + (open.data[low * w + a] * (1 - fh) + open.data[low * w + e] * fh) * fv;
        if (water > 128) data[p + 3] = 255 * (1 - clear * step(150, 235, water) * plainSea(r, g, b));
      }
      const sea = watery(r, g, b) * (row[o + 6] * (1 - fx) + row[o + 13] * fx);
      for (let c = 0; c < 3; c++) {
        const land = row[o + c] * (1 - fx) + row[o + 7 + c] * fx, water = row[o + 3 + c] * (1 - fx) + row[o + 10 + c] * fx;
        data[p + c] = data[p + c] * (land * (1 - sea) + water * sea);
      }
    }
  }
  return data;
}
