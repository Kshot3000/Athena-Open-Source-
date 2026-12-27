/**
 * HIDE-FACES-1: finds where faces are in a photo, off the main thread. It never
 * says whose. Nothing is kept after the worker ends, and nothing here can reach
 * the network: before the model is loaded, every way out is limited to the
 * app's own files.
 */
import { joinFaces, tilesOf } from "./face-hide.mjs";

const own = url => new URL(url instanceof Request ? url.url : url, location.href).origin === location.origin;
const load = globalThis.fetch.bind(globalThis);
globalThis.fetch = async (url, options) => {
  if (!own(url)) throw new Error("Finding faces has no network access.");
  return load(url, options);
};
for (const way of ["XMLHttpRequest", "WebSocket", "EventSource", "WebTransport", "BroadcastChannel"]) globalThis[way] = undefined;

/** The longest side one part is drawn at. The model looks at 192. */
const SEEN = 384;
let finder = null;
async function start() {
  const { FaceDetector, FilesetResolver } = await import("./vendor/hands/vision_bundle.mjs");
  const files = await FilesetResolver.forVisionTasks(new URL("./vendor/hands", import.meta.url).href, true);
  return FaceDetector.createFromOptions(files, {
    baseOptions: { modelAssetPath: new URL("./vendor/faces/blaze_face_full_range.tflite", import.meta.url).href, delegate: "CPU" },
    runningMode: "IMAGE", minDetectionConfidence: .5,
  });
}

addEventListener("message", async ({ data: { id, photo } }) => {
  try {
    finder ??= await start();
    const { width: W, height: H } = photo, found = [], canvas = new OffscreenCanvas(1, 1), pen = canvas.getContext("2d", { willReadFrequently: true });
    for (const tile of tilesOf(W, H)) {
      const by = Math.min(1, SEEN / Math.max(tile.w, tile.h));
      canvas.width = Math.max(1, Math.round(tile.w * by)); canvas.height = Math.max(1, Math.round(tile.h * by));
      pen.imageSmoothingQuality = "high"; pen.drawImage(photo, tile.x, tile.y, tile.w, tile.h, 0, 0, canvas.width, canvas.height);
      const kx = tile.w / canvas.width, ky = tile.h / canvas.height;
      for (const { boundingBox: box, categories } of finder.detect(canvas).detections)
        found.push({ tile, sure: categories[0].score, x: tile.x + box.originX * kx, y: tile.y + box.originY * ky, w: box.width * kx, h: box.height * ky });
    }
    photo.close();
    postMessage({ id, faces: joinFaces(found, W, H) });
  } catch (error) { postMessage({ id, failed: String(error?.message ?? error) }); }
});
