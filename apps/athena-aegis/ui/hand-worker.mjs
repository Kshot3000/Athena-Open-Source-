/**
 * HANDS-1: finds hands in camera frames, off the main thread.
 *
 * The page sends one small frame at a time and gets back 21 points for each
 * hand. The frame is closed as soon as it has been read. Nothing is kept, and
 * nothing here can reach the network: before the hand tracker is loaded,
 * every way out of this worker is limited to the app's own files.
 */
const own = url => new URL(url instanceof Request ? url.url : url, location.href).origin === location.origin;
const load = globalThis.fetch.bind(globalThis);
globalThis.fetch = async (url, options) => {
  if (!own(url)) throw new Error("The hand tracker has no network access.");
  return load(url, options);
};
for (const way of ["XMLHttpRequest", "WebSocket", "EventSource", "WebTransport", "BroadcastChannel"]) globalThis[way] = undefined;

let tracker = null;
async function start() {
  const { FilesetResolver, HandLandmarker } = await import("./vendor/hands/vision_bundle.mjs");
  const files = await FilesetResolver.forVisionTasks(new URL("./vendor/hands", import.meta.url).href, true);
  tracker = await HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: new URL("./vendor/hands/hand_landmarker.task", import.meta.url).href, delegate: "CPU" },
    runningMode: "VIDEO", numHands: 2,
    minHandDetectionConfidence: .6, minHandPresenceConfidence: .6, minTrackingConfidence: .6,
  });
}

addEventListener("message", async ({ data }) => {
  if (data.start) {
    try { await start(); postMessage({ ready: true }); }
    catch (error) { postMessage({ failed: String(error?.message ?? error) }); }
    return;
  }
  const { frame, at } = data;
  try {
    const { landmarks, worldLandmarks } = tracker.detectForVideo(frame, at);
    postMessage({ at, hands: landmarks.map((points, i) => ({ points, shape: worldLandmarks[i] })) });
  } catch (error) { postMessage({ failed: String(error?.message ?? error) }); }
  finally { frame.close(); }
});
