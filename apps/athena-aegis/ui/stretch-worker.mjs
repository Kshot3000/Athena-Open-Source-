/**
 * SLOW-SONG-1: works out the sound of the practice page off the main thread.
 * Nothing here can reach the network: every way out is limited to the app's own
 * files first.
 */
import { loadStretch } from "./stretch.mjs";

const load = globalThis.fetch.bind(globalThis);
globalThis.fetch = async (url, options) => {
  if (new URL(url instanceof Request ? url.url : url, location.href).origin !== location.origin) throw new Error("Practising a song has no network access.");
  return load(url, options);
};
for (const way of ["XMLHttpRequest", "WebSocket", "EventSource", "WebTransport", "BroadcastChannel"]) globalThis[way] = undefined;

const SIZE = 8192, program = fetch(new URL("./vendor/stretch/stretch.wasm", import.meta.url)).then(got => { if (!got.ok) throw new Error("Signalsmith Stretch is missing."); return got.arrayBuffer(); }).then(loadStretch);
program.catch(() => {});
let song = null, turn = 0, next = null;

/** The song, or a part of it, once through at this speed and key: 16-bit samples, one channel after the other in each moment. */
function whole(player, { from, to, speed, steps, single }) {
  const channels = song.channels.map(channel => channel.subarray(from, to)), many = single ? 1 : channels.length, length = Math.round((to - from) / speed), out = new Int16Array(length * many), give = player({ rate: song.rate, channels }, { speed, steps });
  for (let done = 0, told = 0; done < length;) {
    const piece = give(SIZE); if (!piece) break; const size = Math.min(SIZE, length - done), { sound } = piece;
    for (let i = 0; i < size; i++) for (let nr = 0; nr < many; nr++) { const value = single && sound.length > 1 ? (sound[0][i] + sound[1][i]) / 2 : sound[nr][i]; out[(done + i) * many + nr] = Math.round(Math.max(-1, Math.min(1, value)) * 32767); }
    done += size; if (done / length - told > .02) { told = done / length; postMessage({ part: told }); }
  }
  return { samples: out, channels: many, rate: song.rate };
}
addEventListener("message", async ({ data }) => {
  try {
    const player = await program;
    if (data.song) { song = data.song; next = null; }
    else if (data.play) { turn = data.play.turn; next = player(song, data.play); }
    else if (data.more) { if (data.more !== turn || !next) return; const piece = next(SIZE); if (piece) postMessage({ turn, ...piece }, piece.sound.map(({ buffer }) => buffer)); else postMessage({ turn, over: true }); }
    else if (data.file) { next = null; const file = whole(player, data.file); postMessage({ file }, [file.samples.buffer]); }
  } catch (error) { postMessage({ failed: String(error?.message ?? error) }); }
});
