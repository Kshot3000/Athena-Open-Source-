/**
 * REP-COUNT-1: finds a person's joints in camera frames, off the main thread.
 *
 * The page sends one small frame at a time and gets back 33 points of the body.
 * The frame is closed as soon as it has been read. Nothing is kept, and nothing
 * here can reach the network: before the tracker is loaded, every way out of
 * this worker is limited to the app's own files.
 */
const own = url => new URL(url instanceof Request ? url.url : url, location.href).origin === location.origin;
const load = globalThis.fetch.bind(globalThis);
globalThis.fetch = async (url, options) => {
  if (!own(url)) throw new Error("The body tracker has no network access.");
  return load(url, options);
};
for (const way of ["XMLHttpRequest", "WebSocket", "EventSource", "WebTransport", "BroadcastChannel"]) globalThis[way] = undefined;

let tracker = null;
async function start() {
  const { FilesetResolver, PoseLandmarker } = await import("./vendor/hands/vision_bundle.mjs");
  const files = await FilesetResolver.forVisionTasks(new URL("./vendor/hands", import.meta.url).href, true);
  tracker = await PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: new URL("./vendor/pose/pose_landmarker_lite.task", import.meta.url).href, delegate: "CPU" },
    runningMode: "VIDEO", numPoses: 1,
    minPoseDetectionConfidence: .5, minPosePresenceConfidence: .5, minTrackingConfidence: .5,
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
    postMessage({ at, points: landmarks[0] ?? null, shape: worldLandmarks[0] ?? null });
  } catch (error) { postMessage({ failed: String(error?.message ?? error) }); }
  finally { frame.close(); }
});
