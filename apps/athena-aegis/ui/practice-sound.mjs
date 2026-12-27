/**
 * SLOW-SONG-1: opens a song and plays it. A worker makes the sound in pieces a
 * moment ahead; here they are laid end to end on the sound card's own clock.
 * Every change begins a new turn from where the song is, faded over the old one.
 */
import { LARGEST, LONGEST, RATE, placeAfter } from "./practice-logic.mjs";

const AHEAD = .7, AHEAD_HIDDEN = 3, FADE = .03, LEAD = .05;
export class SongError extends Error {}

/** How long a file plays, asked before all of it is unpacked. Null when the window cannot say. */
function lengthOf(blob) {
  return new Promise(done => { const url = URL.createObjectURL(blob), audio = new Audio(), end = value => { clearTimeout(late); audio.removeAttribute("src"); URL.revokeObjectURL(url); done(value); }, late = setTimeout(() => end(null), 4000); audio.preload = "metadata"; audio.onloadedmetadata = () => end(Number.isFinite(audio.duration) ? audio.duration : null); audio.onerror = () => end(null); audio.src = url; });
}
/** @returns {{ rate: number, channels: Float32Array[] }} */
export async function readSong(blob) {
  if (blob.size > LARGEST) throw new SongError("This file is over 120 MB."); const long = await lengthOf(blob); if (long > LONGEST) throw new SongError("This is longer than 10 minutes. Open a shorter song.");
  let sound; try { sound = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await blob.arrayBuffer()); } catch { throw new SongError("This file could not be played. MP3, M4A, FLAC, WAV and OGG work."); }
  if (sound.duration > LONGEST) throw new SongError("This is longer than 10 minutes. Open a shorter song."); if (sound.duration < 1) throw new SongError("There is nothing to hear in this file.");
  return { rate: RATE, channels: Array.from({ length: Math.min(2, sound.numberOfChannels) }, (_, nr) => sound.getChannelData(nr).slice()) };
}

export function createDeck({ makeWorker = () => new Worker(new URL("./stretch-worker.mjs", import.meta.url), { type: "module" }), makeContext = () => new AudioContext({ sampleRate: RATE, latencyHint: "interactive" }), ended = () => {}, failed = () => {}, hidden = () => false } = {}) {
  let worker = null, context = null, length = 0, at = 0, playing = false, turn = 0, line = null, asked = 0, timer = 0, filing = null, set = { speed: 1, steps: 0, part: null };
  const drop = (old, now = context?.currentTime) => { if (!old) return; old.gain.gain.cancelScheduledValues(now); old.gain.gain.setValueAtTime(1, now); old.gain.gain.linearRampToValueAtTime(0, now + FADE); for (const { source } of old.pieces) try { source.stop(now + FADE + .01); } catch { /* It had ended. */ } };
  /** The part of the song that is heard at this moment. */
  function time() {
    if (!playing || line?.turn !== turn || !line.pieces.length) return at; const now = context.currentTime - (context.outputLatency || context.baseLatency || 0); let here = line.pieces[0]; for (const piece of line.pieces) if (piece.start <= now) here = piece;
    return Math.min(length, placeAfter(here.at, Math.max(0, Math.min(now, here.start + here.long) - here.start), line.speed, line.part));
  }
  const ask = () => { if (asked === turn || !worker) return; asked = turn; worker.postMessage({ more: turn }); };
  function feed() {
    if (!playing) return; const now = context.currentTime; if (line?.turn === turn) while (line.pieces.length > 1 && line.pieces[1].start < now - .5) line.pieces.shift();
    if (line?.over && line.turn === turn) { if (now > line.next + .05) { stop(); at = set.part ? set.part[0] : 0; ended(); } return; } if (!line || line.turn !== turn || line.next - now < (hidden() ? AHEAD_HIDDEN : AHEAD)) ask();
  }
  function lay({ sound, at: from }) {
    if (line?.turn !== turn) { const gain = context.createGain(), start = context.currentTime + LEAD; gain.connect(context.destination); gain.gain.setValueAtTime(0, start); gain.gain.linearRampToValueAtTime(1, start + .012); drop(line, start); line = { turn, gain, pieces: [], next: start, speed: set.speed, part: set.part, over: false }; }
    // After a stall of the whole page it goes on from here, and does not try to catch up.
    const late = line.next < context.currentTime; if (late) line.next = context.currentTime + LEAD; const buffer = context.createBuffer(sound.length, sound[0].length, RATE), source = context.createBufferSource(); sound.forEach((row, nr) => buffer.copyToChannel(row, nr)); source.buffer = buffer; source.connect(line.gain); source.start(line.next); line.pieces.push({ source, start: line.next, long: buffer.duration, at: from / RATE }); line.next += buffer.duration;
  }
  function hear({ data }) {
    if (data.failed) { const told = filing; filing = null; if (told) told.fail(new Error(data.failed)); else { stop(); failed(new Error(data.failed)); } return; } if (data.part !== undefined) return filing?.onward(data.part); if (data.file) { const told = filing; filing = null; return told?.done(data.file); }
    if (data.turn !== turn || !playing) return; asked = 0; if (data.over) { if (line?.turn === turn) line.over = true; else { stop(); at = 0; ended(); } } else lay(data); feed();
  }
  function begin(from) { turn++; asked = 0; worker.postMessage({ play: { turn, from: Math.round(from * RATE), speed: set.speed, steps: set.steps, part: set.part && set.part.map(value => Math.round(value * RATE)) } }); feed(); }
  function stop() { at = time(); playing = false; turn++; clearInterval(timer); if (line && context) drop(line); line = null; }
  return Object.freeze({
    get playing() { return playing; }, get time() { return time(); }, get length() { return length; }, get context() { return context; }, get filing() { return Boolean(filing); },
    /** Takes the song over: its sound is moved to the worker, not copied. */
    load({ rate, channels }) { stop(); worker?.terminate(); worker = makeWorker(); worker.onmessage = hear; worker.onerror = () => hear({ data: { failed: "The worker stopped." } }); length = channels[0].length / rate; at = 0; worker.postMessage({ song: { rate, channels } }, channels.map(({ buffer }) => buffer)); },
    /** Opens the sound card inside the press that asked for it, which phones insist on. */
    async play() {
      if (playing || !worker || filing) return playing; playing = true; const mine = ++turn; context ??= makeContext(); if (context.state !== "running") await Promise.race([context.resume(), new Promise(done => setTimeout(done, 3000))]); if (mine !== turn) return playing; if (context.state !== "running") { playing = false; return false; }
      if (at >= length - .05 || set.part && (at < set.part[0] - .01 || at >= set.part[1] - .01)) at = set.part ? set.part[0] : 0; timer = setInterval(feed, 60); begin(at); return true;
    },
    stop,
    seek(to) { const next = Math.max(0, Math.min(length - .05, to)); if (playing) { at = next; begin(next); } else at = next; },
    /** `speed` 1 is as recorded, `part` in seconds. While it plays, the song goes on from where it is. */
    change(next) { const now = time(); set = { ...set, ...next }; if (!playing) return; const { part } = set, soon = now + LEAD * (line?.speed ?? 1), from = part && (soon < part[0] || soon >= part[1]) ? part[0] : soon; at = from; begin(from); },
    /** The song, or a part of it, as 16-bit samples. Nothing is played meanwhile. */
    file({ part, single, onward }) { stop(); const [from, to] = part ?? [0, length]; return new Promise((done, fail) => { filing = { done, fail, onward }; worker.postMessage({ file: { from: Math.round(from * RATE), to: Math.round(to * RATE), speed: set.speed, steps: set.steps, single } }); }); },
    close() { stop(); worker?.terminate(); worker = null; const told = filing; filing = null; told?.fail(new Error("closed")); const old = context; context = null; length = at = 0; void old?.close?.().catch(() => {}); },
  });
}
