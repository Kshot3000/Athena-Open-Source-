/**
 * VOICE-NOTES-1: sound in and sound out. One opening of the microphone gives the
 * recording itself, its heights, and the stretches her hearing writes down.
 * Nothing here is sent anywhere.
 */
import { HEAR_RATE, pcm16, phraseCollector } from "./voice-capture.mjs";
import { PEAKS } from "./recorder-source.mjs";

const BLOCK = 512, STEP = HEAR_RATE / PEAKS, PIECE_MS = 5000, LEAD = .5;
/** Heights from 0 to 255, PEAKS of them a second. */
export function createHeights() {
  let bytes = new Uint8Array(PEAKS * 60), many = 0, most = 0, left = STEP;
  return {
    add(block) { for (const sample of block) { const high = Math.abs(sample); if (high > most) most = high; if (--left === 0) { if (many === bytes.length) { const more = new Uint8Array(many * 2); more.set(bytes); bytes = more; } bytes[many++] = Math.min(255, Math.round(most * 255)); most = 0; left = STEP; } } },
    get many() { return many; }, get all() { return bytes.slice(0, many); }, last: count => bytes.subarray(Math.max(0, many - count), many),
  };
}
/** Cuts sound into stretches with the second each one begins at. `on` gets { t, end, audio }. */
export function createStretches(on, from = 0) {
  const push = phraseCollector(); let samples = 0, began = 0, last = from;
  const now = () => from + samples / HEAR_RATE;
  const hand = audio => { if (!audio) return; const end = Math.min(now(), began + audio.length / 2 / HEAR_RATE); last = end; on({ t: began, end, audio }); };
  return {
    add(block) { samples += block.length; const heard = push(block); if (heard.event === "speech") began = Math.max(last, now() - LEAD); if (heard.event === "phrase") hand(heard.audio); },
    /** Nothing more is coming, or not for now. */
    rest() { hand(push.rest()); },
  };
}

const KINDS = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
/**
 * One recording being made.
 * @param on.piece(blob) every few seconds  @param on.stretch({ t, end, audio }) something was said
 * @param on.lost() the microphone went away
 */
export async function createTake(on, window = globalThis) {
  const stream = await window.navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true }, video: false });
  let context = null, recorder = null, samples = 0, paused = false, over = false;
  const release = () => { over = true; for (const track of stream.getTracks()) track.stop(); void context?.close().catch(() => {}); };
  try {
    const type = KINDS.find(kind => window.MediaRecorder?.isTypeSupported(kind)); if (!type) throw new Error("This device cannot record sound.");
    recorder = new window.MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 64000 }); recorder.ondataavailable = ({ data }) => { if (data.size) on.piece(new Blob([data], { type: type.split(";")[0] })); };
    context = new window.AudioContext({ sampleRate: HEAR_RATE }); await context.resume();
    const heights = createHeights(), stretches = createStretches(on.stretch), node = context.createScriptProcessor(2048, 1, 1);
    // As in voice-capture.mjs: a worklet would load its script outside the page.
    node.onaudioprocess = ({ inputBuffer }) => {
      if (paused || over) return; const sound = inputBuffer.getChannelData(0); heights.add(sound); samples += sound.length;
      for (let at = 0; at < sound.length; at += BLOCK) stretches.add(sound.slice(at, at + BLOCK));
    };
    context.createMediaStreamSource(stream).connect(node); node.connect(context.destination);
    for (const track of stream.getTracks()) track.addEventListener("ended", () => { if (!over) on.lost(); }, { once: true });
    recorder.start(PIECE_MS);
    return {
      heights, get seconds() { return samples / HEAR_RATE; }, get paused() { return paused; },
      pause() { if (paused || over) return; paused = true; stretches.rest(); if (recorder.state === "recording") recorder.pause(); },
      resume() { if (!paused || over) return; paused = false; if (recorder.state === "paused") recorder.resume(); },
      /** The microphone closes. Settles when the last piece was handed over. */
      async stop() {
        if (over) return; stretches.rest(); const ended = recorder.state === "inactive" ? null : new Promise(done => { recorder.addEventListener("stop", done, { once: true }); recorder.stop(); }); release(); await ended;
      },
    };
  } catch (error) { release(); throw error; }
}

/** A sound as plain samples at this rate, one channel. */
export async function samplesOf(blob, rate = HEAR_RATE, window = globalThis) {
  const context = new window.OfflineAudioContext(1, 1, rate), sound = await context.decodeAudioData(await blob.arrayBuffer()), one = sound.getChannelData(0);
  for (let nr = 1; nr < sound.numberOfChannels; nr++) { const other = sound.getChannelData(nr); for (let i = 0; i < one.length; i++) one[i] += other[i]; }
  if (sound.numberOfChannels > 1) for (let i = 0; i < one.length; i++) one[i] /= sound.numberOfChannels;
  return one;
}
/** These parts of it, one after the other, as her hearing takes them. */
export const partsAsPcm = (samples, parts, rate = HEAR_RATE) => pcm16(parts.map(([a, b]) => samples.subarray(Math.round(a * rate), Math.round(b * rate))));

const MOST_BYTES = 78 * 1024 * 1024, RATES = [24000, 16000, 11025];
/** The best rate at which so many seconds still fit in a file she may save. */
export const rateFor = seconds => RATES.find(rate => seconds * rate * 2 <= MOST_BYTES) ?? RATES.at(-1);
/** A WAV file of these parts, which every phone and computer plays. The joins are softened, so they do not click. */
export function wavOf(samples, parts, rate) {
  const spans = parts.map(([a, b]) => [Math.round(a * rate), Math.min(samples.length, Math.round(b * rate))]).filter(([a, b]) => b > a), many = spans.reduce((sum, [a, b]) => sum + b - a, 0), out = new DataView(new ArrayBuffer(44 + many * 2)), soft = Math.round(rate * .005);
  const word = (at, text) => { for (let i = 0; i < 4; i++) out.setUint8(at + i, text.charCodeAt(i)); };
  word(0, "RIFF"); out.setUint32(4, 36 + many * 2, true); word(8, "WAVE"); word(12, "fmt "); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true); out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); word(36, "data"); out.setUint32(40, many * 2, true);
  let at = 44;
  for (const [a, b] of spans) for (let i = a; i < b; i++, at += 2) { const near = Math.min(1, (i - a + 1) / soft, (b - i) / soft); out.setInt16(at, Math.max(-1, Math.min(1, samples[i] * near)) * 32767, true); }
  return new Uint8Array(out.buffer);
}
