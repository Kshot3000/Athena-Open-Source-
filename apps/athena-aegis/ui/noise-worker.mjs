/**
 * CLEAN-SOUND-1: cleans pieces of a recording off the main thread. Nothing here
 * can reach the network: every way out is limited to the app's own files first.
 */
import { loadNoise } from "./noise.mjs";

const load = globalThis.fetch.bind(globalThis);
globalThis.fetch = async (url, options) => {
  if (new URL(url instanceof Request ? url.url : url, location.href).origin !== location.origin) throw new Error("Cleaning a recording has no network access.");
  return load(url, options);
};
for (const way of ["XMLHttpRequest", "WebSocket", "EventSource", "WebTransport", "BroadcastChannel"]) globalThis[way] = undefined;

let program = null;
addEventListener("message", async ({ data: { sound, rate, lead, tail } }) => {
  try {
    program ??= fetch(new URL("./vendor/rnnoise/rnnoise.wasm", import.meta.url)).then(got => { if (!got.ok) throw new Error("RNNoise is missing."); return got.arrayBuffer(); }).then(loadNoise);
    const done = (await program)(sound, rate, { lead, tail, onward: part => postMessage({ part }) });
    postMessage({ done }, [done.sound.buffer]);
  } catch (error) { postMessage({ failed: String(error?.message ?? error) }); }
});
