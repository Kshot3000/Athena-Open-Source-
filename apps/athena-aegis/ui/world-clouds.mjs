// LIVE-CLOUDS-1: from the weather satellites' picture to clouds on the globe.
//
// The native side (world_clouds.rs) hands over NOAA's infrared mosaic of the
// newest hour: brightness by temperature, brighter where it is colder. Clouds
// are cold, but so is Siberia. So each place is compared with its own clear
// view for this month and time of day (vendor/earth/clear, made from the same
// mosaic), and what is colder than that is cloud.

export const ROWS = 3000, COLUMNS = 5000;
const EDGE = 72.7, HOUR = 3_600_000;
/** Still pictures of the clear Earth lie in a square: midnight and 6 above noon and 18 UTC. */
const HOURS = 4;

/** Row of the mosaic at a latitude. It is a Mercator map, as wide as the Earth is round. */
export function rowOf(lat) {
  const y = d => Math.log(Math.tan(Math.PI / 4 + (d * Math.PI) / 360));
  return ((y(EDGE + 0.0154) - y(lat)) * COLUMNS) / (2 * Math.PI);
}

/** The answer of world_clouds: the hour it was taken, and the packed picture. */
export async function unpackClouds(answer, now = Date.now()) {
  const bytes = new Uint8Array(answer);
  if (bytes.length < 9) throw new Error("NOAA's clouds came without a picture.");
  const time = Number(new DataView(bytes.buffer, bytes.byteOffset).getBigUint64(0, true));
  if (!(time > 0 && time <= now + HOUR)) throw new Error("NOAA's clouds came without their hour.");
  const plain = new Response(new Blob([bytes.subarray(8)]).stream().pipeThrough(new DecompressionStream("deflate")));
  const field = new Uint8Array(await plain.arrayBuffer());
  if (field.length !== ROWS * COLUMNS) throw new Error("NOAA's clouds came incomplete.");
  return { time, field };
}

/** Which two clear views to mix for a moment, and how much of the later one. */
export function clearAt(time) {
  const hour = (time % (24 * HOUR)) / HOUR / (24 / HOURS), first = Math.floor(hour);
  return { month: new Date(time).getUTCMonth() + 1, first, second: (first + 1) % HOURS, share: hour - first };
}

/**
 * Cloud cover, 0 to 255, for a map of the whole Earth (north up, from 180
 * degrees west). `clear` is that month's square of four clear views, one byte a
 * place. Works through `rows` at a time so the page stays smooth.
 */
export function* drawClouds({ time, field }, clear, width, height, rows = 32) {
  const out = new Uint8ClampedArray(width * height), { first, second, share } = clearAt(time);
  const w = clear.width / 2, h = clear.height / 2, corner = n => (n >> 1) * h * clear.width + (n & 1) * w, a = corner(first), b = corner(second);
  const columns = Uint32Array.from({ length: width }, (_, x) => Math.min(COLUMNS - 1, Math.floor(((x + 0.5) / width) * COLUMNS)));
  for (let y = 0; y < height; y++) {
    if (y && y % rows === 0) yield out;
    const lat = 90 - ((y + 0.5) * 180) / height, row = Math.round(rowOf(lat));
    // The satellites hardly see the poles, so the cover fades out before the edge.
    const seen = Math.min(1, (EDGE - 0.7 - Math.abs(lat)) / 7);
    if (seen <= 0 || row < 0 || row >= ROWS) continue;
    const line = Math.min(h - 1, Math.floor((row / ROWS) * h)) * clear.width;
    for (let x = 0; x < width; x++) {
      const value = field[row * COLUMNS + columns[x]];
      if (!value) continue;
      const at = line + Math.min(w - 1, Math.floor((columns[x] / COLUMNS) * w)), warm = clear.data[a + at] * (1 - share) + clear.data[b + at] * share;
      // A little colder can be noise in the picture, so faint clouds start softly.
      const cloud = Math.min(1, (value - warm - 5) / 85);
      if (cloud > 0) out[y * width + x] = (285 * cloud * cloud * seen) / (cloud + 0.12);
    }
  }
  return out;
}

/** A picture's brightness, one byte a place. Works in a worker too. */
async function greys(url) {
  const answer = await fetch(url); if (!answer.ok) throw new Error("The clear view of this month is missing.");
  const image = await createImageBitmap(await answer.blob()), { width, height } = image;
  const canvas = globalThis.OffscreenCanvas ? new OffscreenCanvas(width, height) : Object.assign(document.createElement("canvas"), { width, height });
  const c = canvas.getContext("2d", { willReadFrequently: true }); c.drawImage(image, 0, 0); image.close();
  const all = c.getImageData(0, 0, width, height).data;
  return { width, height, data: Uint8Array.from({ length: width * height }, (_, i) => all[i * 4]) };
}

/** From the answer of world_clouds to a cover for the globe's setClouds. */
export async function cloudCover(answer, small = false) {
  const picture = await unpackClouds(answer);
  const clear = await greys(new URL(`./vendor/earth/clear/${clearAt(picture.time).month}.webp`, import.meta.url));
  const width = small ? 2048 : 4096, height = width / 2, steps = drawClouds(picture, clear, width, height);
  let step, since = performance.now();
  while (!(step = steps.next()).done) if (performance.now() - since > 12) { await new Promise(resolve => setTimeout(resolve)); since = performance.now(); }
  return { time: picture.time, width, height, data: step.value };
}

/** This hour's clouds. A helper beside the page does the sums, so the globe keeps turning. */
export async function liveClouds(invoke, { small = false } = {}) {
  const answer = new Uint8Array(await invoke("world_clouds"));
  let helper; try { helper = new Worker(new URL("./world-clouds-worker.mjs", import.meta.url), { type: "module" }); } catch { return cloudCover(answer, small); }
  try {
    return await new Promise((resolve, reject) => {
      helper.onmessage = ({ data }) => (data.error ? reject(new Error(data.error)) : resolve(data));
      helper.onerror = event => { event.preventDefault?.(); resolve(cloudCover(answer, small)); };
      helper.postMessage({ answer, small });
    });
  } finally { helper.terminate(); }
}
