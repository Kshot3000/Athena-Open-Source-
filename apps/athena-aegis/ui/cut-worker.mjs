/**
 * CUT-OUT-1: finds the thing under a tap in a photo, off the main thread.
 *
 * The page sends one photo, made smaller, and then one tap at a time. Each tap
 * comes back as a mask: how surely every point belongs to that thing. Nothing
 * is kept after the worker ends, and nothing here can reach the network: before
 * the model is loaded, every way out is limited to the app's own files.
 */
const own = url => new URL(url instanceof Request ? url.url : url, location.href).origin === location.origin;
const load = globalThis.fetch.bind(globalThis);
globalThis.fetch = async (url, options) => {
  if (!own(url)) throw new Error("Cutting out has no network access.");
  return load(url, options);
};
for (const way of ["XMLHttpRequest", "WebSocket", "EventSource", "WebTransport", "BroadcastChannel"]) globalThis[way] = undefined;

let finder = null, photo = null;
async function start() {
  const { FilesetResolver, InteractiveSegmenter } = await import("./vendor/hands/vision_bundle.mjs");
  const files = await FilesetResolver.forVisionTasks(new URL("./vendor/hands", import.meta.url).href, true);
  finder = await InteractiveSegmenter.createFromOptions(files, {
    baseOptions: { modelAssetPath: new URL("./vendor/cutout/magic_touch.tflite", import.meta.url).href, delegate: "CPU" },
    outputCategoryMask: false, outputConfidenceMasks: true,
  });
}

addEventListener("message", async ({ data: { id, photo: next, tap } }) => {
  try {
    if (next) { photo?.close(); photo = next; }
    await (finder ? null : start());
    if (!tap) { postMessage({ id, ready: true }); return; }
    const found = finder.segment(photo, { keypoint: tap }), mask = found.confidenceMasks.at(-1), sure = mask.getAsFloat32Array(), bytes = new Uint8Array(sure.length);
    for (let i = 0; i < sure.length; i++) bytes[i] = Math.round(Math.min(1, Math.max(0, sure[i])) * 255);
    const { width, height } = mask;
    found.close();
    postMessage({ id, mask: bytes, width, height }, [bytes.buffer]);
  } catch (error) { postMessage({ id, failed: String(error?.message ?? error) }); }
});
