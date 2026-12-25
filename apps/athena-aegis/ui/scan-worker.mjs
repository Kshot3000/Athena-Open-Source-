/**
 * SCAN-PAPER-1: finds the sheet in a photo, straightens it and cleans its
 * paper, off the main thread.
 *
 * Nothing is kept, and nothing here can reach the network: before the library
 * is loaded, every way out is limited to the app's own files. The library's
 * own helpers are shut off too, for they would start without these limits.
 */
const own = url => new URL(url instanceof Request ? url.url : url, location.href).origin === location.origin;
const load = globalThis.fetch.bind(globalThis);
globalThis.fetch = async (url, options) => {
  if (!own(url)) throw new Error("Scanning has no network access.");
  return load(url, options);
};
for (const way of ["XMLHttpRequest", "WebSocket", "EventSource", "WebTransport", "BroadcastChannel", "Worker"]) globalThis[way] = undefined;

const NAMES = ["topLeft", "topRight", "bottomRight", "bottomLeft"], LOOKED_AT = 1600;
let tools = null;
const start = () => Promise.all([import("./vendor/scanic/scanic.js"), import("./scan-pages.mjs")]).then(([library, sums]) => ({ ...library, ...sums }));
function drawn(picture, width, height) {
  const pen = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true });
  pen.fillStyle = "#fff"; pen.fillRect(0, 0, width, height); pen.imageSmoothingQuality = "high"; pen.drawImage(picture, 0, 0, width, height); return pen;
}
async function find(picture) {
  const { scanDocument, goodCorners, closeIn } = await (tools ??= start()), less = Math.min(1, LOOKED_AT / Math.max(picture.width, picture.height)), width = Math.max(1, Math.round(picture.width * less)), height = Math.max(1, Math.round(picture.height * less));
  const dots = drawn(picture, width, height).getImageData(0, 0, width, height), light = new Uint8Array(width * height); for (let i = 0; i < light.length; i++) light[i] = dots.data[i * 4] * .299 + dots.data[i * 4 + 1] * .587 + dots.data[i * 4 + 2] * .114;
  const got = await scanDocument(dots, { mode: "detect", detector: "classical" });
  const corners = got.success && got.corners ? NAMES.map(name => [got.corners[name].x / width, got.corners[name].y / height].map(share => Math.min(1, Math.max(0, share)))) : null;
  if (!goodCorners(corners)) return { corners: null, sure: 0 };
  // With two sides or more that end in nothing, the shape is a guess, whatever the library thinks of it.
  const near = closeIn(corners, light, width, height); return { corners: near.corners, sure: near.clear > 2 ? got.confidence ?? 0 : 0 };
}
async function flatten(picture, corners, look, turn) {
  const { extractDocument, sheetShape, paperOf, cleanPaper } = await (tools ??= start()), { width, height } = picture;
  const { output } = await extractDocument(picture, Object.fromEntries(corners.map(([x, y], at) => [NAMES[at], { x: x * (width - 1), y: y * (height - 1) }])), { output: "canvas" });
  if (!output) throw new Error("The page could not be straightened.");
  // The library makes it as large as its edges look; the sheet's own shape comes from here.
  const paper = paperOf(sheetShape(corners, width, height)), shape = paper.width / paper.height, wide = Math.max(8, Math.round(Math.max(output.width, output.height * shape))), high = Math.max(8, Math.round(wide / shape));
  const flat = drawn(output, wide, high); output.width = output.height = 0;
  if (look !== "photo") { const dots = flat.getImageData(0, 0, wide, high); cleanPaper(dots.data, wide, high, look === "gray"); flat.putImageData(dots, 0, 0); }
  let sheet = flat.canvas;
  if (turn) { sheet = new OffscreenCanvas(turn % 2 ? high : wide, turn % 2 ? wide : high); const pen = sheet.getContext("2d"); pen.translate(sheet.width / 2, sheet.height / 2); pen.rotate(turn * Math.PI / 2); pen.drawImage(flat.canvas, -wide / 2, -high / 2); }
  const blob = await sheet.convertToBlob({ type: "image/jpeg", quality: .82 }); return { blob, width: sheet.width, height: sheet.height };
}

// One picture at a time, in the order they came.
let turn = Promise.resolve();
addEventListener("message", ({ data: { id, picture, corners, look, turned } }) => {
  turn = turn.then(async () => {
    try { postMessage({ id, got: corners ? await flatten(picture, corners, look, turned) : await find(picture) }); }
    catch (error) { tools = null; postMessage({ id, failed: String(error?.message ?? error) }); }
    finally { picture.close(); }
  });
});
