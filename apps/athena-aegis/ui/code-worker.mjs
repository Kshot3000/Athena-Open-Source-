/**
 * READ-CODE-1: finds QR codes and barcodes in one picture, off the main thread.
 *
 * Nothing is kept, and nothing here can reach the network: before the library
 * is loaded, every way out is limited to the app's own files.
 */
const own = url => new URL(url instanceof Request ? url.url : url, location.href).origin === location.origin;
const load = globalThis.fetch.bind(globalThis);
globalThis.fetch = async (url, options) => {
  if (!own(url)) throw new Error("Reading codes has no network access.");
  return load(url, options);
};
for (const way of ["XMLHttpRequest", "WebSocket", "EventSource", "WebTransport", "BroadcastChannel"]) globalThis[way] = undefined;

/** The most codes told apart in one picture. */
const MOST = 12;
let reader = null;
async function start() {
  const library = await import("./vendor/zxing/reader/index.js");
  await library.prepareZXingModule({ overrides: { locateFile: () => new URL("./vendor/zxing/zxing_reader.wasm", import.meta.url).href }, fireImmediately: true });
  return library;
}
/** The dots of the picture, its longest side no more than `side`. */
function dots(picture, side) {
  const scale = Math.min(1, side / Math.max(picture.width, picture.height)), width = Math.max(1, Math.round(picture.width * scale)), height = Math.max(1, Math.round(picture.height * scale));
  const pen = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true });
  // See-through pictures are read on white, as they are shown.
  pen.fillStyle = "#fff"; pen.fillRect(0, 0, width, height); pen.imageSmoothingQuality = "high"; pen.drawImage(picture, 0, 0, width, height);
  return pen.getImageData(0, 0, width, height);
}

addEventListener("message", async ({ data: { id, picture, quick } }) => {
  try {
    const { readBarcodes } = await (reader ??= start());
    // A frame of the camera gets one look, for the next one is on its way. A
    // photo gets more: as it is, then smaller and smoothed, which helps with
    // a code that fills the picture, a grainy one, or a photo of a screen.
    const looks = quick ? [[1280, {}]] : [[2600, {}], [1200, { tryDenoise: true }], [600, { tryDenoise: true }]];
    let found = [], sheet = null;
    for (const [side, options] of looks) {
      if (sheet && side >= Math.max(sheet.width, sheet.height)) continue;
      sheet = dots(picture, side); found = await readBarcodes(sheet, { maxNumberOfSymbols: MOST, ...options });
      if (found.length) {
        // The numbers in shop and medicine codes come apart in the library's own reading of them.
        if (found.some(({ contentType }) => contentType === "GS1")) found = await readBarcodes(sheet, { maxNumberOfSymbols: MOST, textMode: "HRI", ...options });
        break;
      }
    }
    postMessage({ id, codes: found.filter(({ isValid, text }) => isValid && text).map(({ text, symbology, contentType, position: { topLeft, topRight, bottomRight, bottomLeft } }) =>
      ({ text, symbology, packed: contentType === "GS1", corners: [topLeft, topRight, bottomRight, bottomLeft].map(({ x, y }) => [x / sheet.width, y / sheet.height]) })) });
  } catch (error) { reader = null; postMessage({ id, failed: String(error?.message ?? error) }); }
  finally { picture?.close(); }
});
