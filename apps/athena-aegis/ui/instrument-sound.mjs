/**
 * PLAY-1: plays recordings of real instruments. Each note starts from the
 * nearest recording, moved to its pitch. A small hall rings after it.
 */
import { nearest } from "./instrument-source.mjs";

export const FOLDER = "./assets/instruments/";
const MOST = 40;

/** Two seconds of fading noise: a room for the notes to ring in. */
function room(audio) {
  const length = Math.round(audio.sampleRate * 2.2), buffer = audio.createBuffer(2, length, audio.sampleRate); let seed = 7;
  for (let side = 0; side < 2; side++) { const data = buffer.getChannelData(side); let low = 0; for (let i = 0; i < length; i++) { const noise = (seed = seed * 48271 % 2147483647) / 1073741823.5 - 1, t = i / length; low += (noise - low) * (.65 - .5 * t); data[i] = low * (1 - t) ** 2.8; } }
  const hall = audio.createConvolver(); hall.buffer = buffer; return hall;
}

export function createSound({ makeContext = () => new AudioContext({ latencyHint: "interactive" }), load = url => fetch(url).then(answer => { if (!answer.ok) throw new Error("missing"); return answer.arrayBuffer(); }), quiet = () => 1 } = {}) {
  let audio = null, out = null, voices = []; const sets = new Map();
  function open() {
    if (!audio) { audio = makeContext(); out = audio.createGain(); const hall = room(audio), wet = audio.createGain(), guard = audio.createDynamicsCompressor(); wet.gain.value = .5; Object.assign(guard.threshold, { value: -10 }); Object.assign(guard.ratio, { value: 6 }); Object.assign(guard.attack, { value: .003 }); out.connect(guard); out.connect(hall).connect(wet).connect(guard); guard.connect(audio.destination); }
    if (audio.state === "suspended") void audio.resume(); return audio;
  }
  /** All recordings of one instrument. The first call for it reads them. */
  function ready(instrument) {
    if (!sets.has(instrument.id)) { const made = Promise.all(instrument.notes.map(async note => [note, await open().decodeAudioData(await load(`${FOLDER}${instrument.id}/${note}.ogg`))])).then(list => Object.assign(made, { set: new Map(list) }).set); sets.set(instrument.id, made); made.catch(() => sets.delete(instrument.id)); }
    return sets.get(instrument.id);
  }
  /** Start a note, now or at a moment of the sound's own clock. The answer stops it. Force is 0 to 1. */
  function play(instrument, pitch, force = .7, { at = 0, until = 0 } = {}) {
    const set = sets.get(instrument.id)?.set; if (!set) return () => {}; open(); out.gain.setTargetAtTime(quiet(), audio.currentTime, .05);
    const from = nearest(instrument.notes, pitch), now = Math.max(at, audio.currentTime), source = audio.createBufferSource(), level = audio.createGain(), tone = audio.createBiquadFilter();
    source.buffer = set.get(from); source.playbackRate.value = 2 ** ((pitch - from) / 12); tone.type = "lowpass"; tone.frequency.value = Math.min(audio.sampleRate / 2.1, 1500 + 15000 * force ** 1.5); level.gain.value = instrument.loud * (.25 + .75 * force ** 1.4); source.connect(tone).connect(level).connect(out); source.start(now);
    const voice = { at: now, end(fade = instrument.ring) { if (voice.done) return; voice.done = true; const t = audio.currentTime; level.gain.cancelScheduledValues(t); level.gain.setTargetAtTime(0, t, fade / 3); source.stop(t + fade * 2.4 + .05); } }; voices.push(voice); source.onended = () => { voices = voices.filter(v => v !== voice); };
    // A written note knows its end. hush() still cuts it short, so it stays among the voices.
    if (until) { const { ring } = instrument; level.gain.setTargetAtTime(0, until, ring / 3); source.stop(until + ring * 2.4 + .05); voice.end = (fade = .15) => { const t = audio.currentTime; level.gain.cancelScheduledValues(t); level.gain.setTargetAtTime(0, t, fade / 3); try { source.stop(Math.max(t, now) + fade * 2.4 + .05); } catch { /* It has ended. */ } }; }
    const loud = voices.filter(v => !v.done); if (loud.length > MOST) loud[0].end(.05); return () => voice.end();
  }
  return Object.freeze({ open, ready, play, get now() { return open().currentTime; }, hush(fade = .15) { for (const v of [...voices]) v.end(fade); }, close() { for (const v of [...voices]) v.end(.05); void audio?.suspend?.(); } });
}
