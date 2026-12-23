// ATHENA-HEARS-1: the microphone side of talking to Athena. It opens only
// when the app asks, after the owner pressed Talk or switched on her wake
// word, and keeps audio in memory until one utterance is finished. In the
// owner's own turn it closes the microphone before handing that on. The other
// two ways of listening are described in hands-free.mjs.
// Nothing here is saved, played back or sent anywhere.

import { VAD_DEFAULTS, vadDecision } from "./voice-in.mjs";
import { soundFrame } from "./portrait-audio.mjs";

export const HEAR_RATE = 16000;
const BLOCK = 512;             // 32 ms, the step everything here is judged in
// The page draws on the same thread. A frame that takes longer than one buffer
// loses sound, and with it words, so there is room for a slow one.
const EAR_BUFFER = 2048;
const LEAD_MS = 320;            // kept from before speech, so first sounds survive
const LONG_LEAD_MS = 900;       // the same while listening for her name
const MIN_SPEECH_MS = 160;      // shorter bursts are taps and clicks
const EARLY_MS = 1100;          // enough words to tell who is speaking
const MAX_UTTERANCE_MS = 28000; // the recognizer hears at most 30 seconds
const QUIET_LIMIT_MS = 45000;   // an unused microphone closes itself

/** 16-bit little-endian PCM, the shape the native recognizer accepts. */
export function pcm16(blocks) {
  const out = new DataView(new ArrayBuffer(blocks.reduce((sum, block) => sum + block.length, 0) * 2));
  let at = 0;
  for (const block of blocks) for (const sample of block) {
    out.setInt16(at, Math.max(-1, Math.min(1, sample)) * 32767, true);
    at += 2;
  }
  return new Uint8Array(out.buffer);
}

/**
 * Cuts a stream of sample blocks into utterances. Pure: no clock, no audio.
 * `endless` starts over after each one and never times out. `minSpeechMs` is
 * how much steady sound counts as speech, and `floor` the room's known noise.
 */
export function utteranceCollector({ endless = false, minSpeechMs = MIN_SPEECH_MS, quietMs: quietLimit = QUIET_LIMIT_MS, floor = .004 } = {}) {
  let kept, keptMs, spokenMs, silenceMs, quietMs, heard, early, bar = 0, loudest = 0;
  const reset = () => { kept = []; keptMs = spokenMs = silenceMs = quietMs = 0; heard = early = false; };
  reset();
  const lead = endless ? LONG_LEAD_MS : LEAD_MS;
  function push(block) {
    const ms = block.length * 1000 / HEAR_RATE;
    const level = Math.min(1, soundFrame(block).rms);
    // The room's own noise raises the bar, but never above a quiet voice.
    const threshold = Math.min(.05, Math.max(VAD_DEFAULTS.speechThreshold * .6, floor * 3));
    const loud = level >= Math.max(threshold, heard ? 0 : bar);
    loudest = Math.max(level, loudest * .999);
    if (!heard && !loud) floor += (level - floor) * .05;
    silenceMs = loud ? 0 : silenceMs + ms;
    spokenMs = loud ? spokenMs + ms : heard ? spokenMs : endless ? Math.max(0, spokenMs - ms) : 0;
    kept.push(block);
    keptMs += ms;
    const started = !heard && spokenMs >= minSpeechMs;
    if (started) heard = true;
    if (!heard) {
      quietMs += ms;
      while (keptMs - ms >= lead + spokenMs) keptMs -= kept.shift().length * 1000 / HEAR_RATE;
      return { level, heard, event: !endless && quietMs >= quietLimit ? "timeout" : null };
    }
    const { utteranceEnded } = vadDecision({ level, heardSpeech: true, silenceMs, speechThreshold: threshold });
    if (utteranceEnded || keptMs >= MAX_UTTERANCE_MS) {
      const audio = pcm16(kept);
      if (endless) reset();
      return { level, heard: true, event: "utterance", audio };
    }
    if (started) return { level, heard, event: "speech", audio: pcm16(kept) };
    if (endless && !early && spokenMs >= EARLY_MS) { early = true; return { level, heard, event: "early", audio: pcm16(kept) }; }
    return { level, heard, event: null };
  }
  /** This is speech, whatever its level. Forget all but its last stretch. */
  push.keepLast = ms => {
    heard = true; bar = 0;
    while (kept.length > 1 && keptMs > ms) keptMs -= kept.shift().length * 1000 / HEAR_RATE;
  };
  /** What was just heard is her own voice: only louder sound counts from here. */
  push.ignoreThisLoud = () => { bar = Math.max(bar, loudest * 1.15); };
  push.floor = () => floor;
  /** Nothing more is coming: what was said so far, or null when nobody spoke. */
  push.finish = () => {
    if (!heard) return null;
    const audio = pcm16(kept);
    if (endless) reset();
    return audio;
  };
  return push;
}

/**
 * One microphone opening. `on` receives speech(), utterance(bytes), timeout()
 * and failed(message); after any of the last three the microphone is closed.
 *
 * Opened as "name" or "over" (hands-free.mjs) it stays open instead, never
 * times out, and also gives sound(bytes) while somebody speaks and
 * early(bytes) once there are a few words. Opening it another way while it is
 * open changes how it listens without letting the microphone go.
 */
export function createEar(on, {
  request = constraints => navigator.mediaDevices.getUserMedia(constraints),
  makeContext = () => new AudioContext({ sampleRate: HEAR_RATE }),
  button = "Talk",
} = {}) {
  let turn = 0, stream = null, context = null, active = false, level = 0, mode = null, push = null, blocks = [];

  function listenAs(next, quietMs) {
    mode = next;
    blocks = [];
    const floor = push?.floor();
    push = utteranceCollector(next === "turn" ? { floor, quietMs } : { floor, endless: true, minSpeechMs: next === "over" ? 230 : MIN_SPEECH_MS });
  }
  function flush() { if (blocks.length) on.sound?.(pcm16(blocks)); blocks = []; }

  function close() {
    turn++;
    active = false;
    level = 0;
    stream?.getTracks().forEach(track => track.stop());
    void context?.close().catch(() => {});
    stream = context = mode = push = null;
    blocks = [];
  }

  async function open(as = "turn", { quietMs } = {}) {
    if (active) { if (as !== mode) listenAs(as, quietMs); return; }
    active = true;
    listenAs(as, quietMs);
    const mine = ++turn;
    try {
      const audio = await request({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
      // Closed while the permission question was up: let the microphone go.
      if (mine !== turn) { audio.getTracks().forEach(track => track.stop()); return; }
      stream = audio;
      context = makeContext();
      await context.resume();
      if (mine !== turn) return;
      // An AudioWorklet would load its script outside the page, where an app
      // webview's own protocol may not serve it. This node needs no script.
      const node = context.createScriptProcessor(EAR_BUFFER, 1, 1);
      node.onaudioprocess = ({ inputBuffer }) => {
        const sound = inputBuffer.getChannelData(0);
        for (let at = 0; at < sound.length && mine === turn; at += BLOCK) take(sound.slice(at, at + BLOCK));
      };
      const take = block => {
        const heard = push(block);
        level = heard.level;
        if (mode === "turn") {
          if (heard.event === "speech") on.speech();
          else if (heard.event) { close(); on[heard.event](heard.audio); }
          return;
        }
        // Over her voice her name is always listened for, however quiet.
        if (heard.event === "speech") { blocks = []; on.speech(); on.sound?.(heard.audio); }
        else if (mode === "over" || heard.heard) {
          blocks.push(block);
          if (blocks.length >= 4 || heard.event) flush();
          if (heard.event) on[heard.event]?.(heard.audio);
        }
      };
      context.createMediaStreamSource(audio).connect(node);
      // It only runs while connected. Its output is never written, so it is silent.
      node.connect(context.destination);
      for (const track of audio.getTracks()) track.addEventListener("ended", () => {
        if (mine === turn) { close(); on.failed("The microphone was disconnected."); }
      }, { once: true });
    } catch (error) {
      if (mine !== turn) return;
      close();
      on.failed(error?.name === "NotAllowedError" ? `Athena isn't allowed to use the microphone. Allow it in your device's privacy settings, then press ${button} again.`
        : error?.name === "NotFoundError" ? `No microphone was found. Connect one, then press ${button} again.`
          : "The microphone could not be opened.");
    }
  }

  /** The owner says they are done: hand their words on now, as a pause would. False when there are none. */
  function finish() {
    const audio = active ? push?.finish() : null;
    if (!audio) return false;
    if (mode === "turn") close(); else flush();
    on.utterance(audio);
    return true;
  }

  return { open, close, finish, keepLast: ms => push?.keepLast(ms), ignoreThisLoud: () => push?.ignoreThisLoud(), get active() { return active; }, get mode() { return mode; }, get level() { return level; } };
}
