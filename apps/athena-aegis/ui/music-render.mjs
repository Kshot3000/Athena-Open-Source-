/**
 * MUSIC-2: turns the notes of a piece into sound, on this device, with the
 * recordings of real instruments that the Instruments view plays. The whole
 * piece is worked out ahead, much faster than it lasts, so it can be paused
 * and moved through like any song.
 */
import { FOLDER } from "./instrument-sound.mjs";
import { instrumentById } from "./instrument-source.mjs";
import { RATE } from "./music-mixer.mjs";
import { instrumentsOf } from "./music-pieces.mjs";

const read = url => fetch(url).then(answer => { if (!answer.ok) throw new Error("missing"); return answer.arrayBuffer(); });

export function createStudio({ load = read, decoder = () => new OfflineAudioContext(2, 1, RATE), makeWorker = () => new Worker(new URL("./music-worker.mjs", import.meta.url), { type: "module" }) } = {}) {
  let worker = null, turn = 0; const known = new Set(), waiting = new Map();
  const end = why => { for (const { fail } of waiting.values()) fail(new Error(why)); waiting.clear(); };
  function open() {
    if (worker) return worker; worker = makeWorker();
    worker.onmessage = ({ data }) => { const one = waiting.get(data.id); waiting.delete(data.id); if (data.error) one?.fail(new Error(data.error)); else one?.done(data); };
    worker.onerror = () => { end("worker"); close(); }; return worker;
  }
  /** Two rows of sound for the notes, or for a sound such as rain: { left, right, rate }. */
  async function render(notes) {
    if (notes.sound) { const id = ++turn; return new Promise((done, fail) => { waiting.set(id, { done, fail }); open().postMessage({ id, notes, fresh: {} }); }); }
    const audio = decoder(), fresh = {}, moved = [];
    await Promise.all(instrumentsOf(notes).filter(id => !known.has(id)).map(async id => { fresh[id] = await Promise.all(instrumentById(id).notes.map(async note => { const sound = await audio.decodeAudioData(await load(`${FOLDER}${id}/${note}.ogg`)), rows = Array.from({ length: Math.min(2, sound.numberOfChannels) }, (_, k) => sound.getChannelData(k).slice()); moved.push(...rows.map(row => row.buffer)); return [note, rows]; })); }));
    const id = ++turn; return new Promise((done, fail) => { waiting.set(id, { done, fail }); for (const name of Object.keys(fresh)) known.add(name); open().postMessage({ id, notes, fresh }, moved); });
  }
  /** Give the recordings back: they take about 60 MB while pieces are made. */
  function close() { worker?.terminate(); worker = null; known.clear(); end("closed"); }
  return Object.freeze({ render, close });
}
