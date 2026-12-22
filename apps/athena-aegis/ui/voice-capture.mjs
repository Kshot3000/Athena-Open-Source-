// ATHENA-HEARS-1: the microphone side of talking to Athena. It opens only
// when the app asks after the owner's own press, keeps audio in memory until
// one utterance is finished, and closes the microphone before handing it on.
// Nothing here is saved, played back or sent anywhere.

import { VAD_DEFAULTS, vadDecision } from "./voice-in.mjs";
import { soundFrame } from "./portrait-audio.mjs";

export const HEAR_RATE = 16000;
const LEAD_MS = 320;            // kept from before speech, so first sounds survive
const MIN_SPEECH_MS = 160;      // shorter bursts are taps and clicks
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

/** Cuts a stream of sample blocks into one utterance. Pure: no clock, no audio. */
export function utteranceCollector() {
  let kept = [], keptMs = 0, spokenMs = 0, silenceMs = 0, quietMs = 0, heard = false, floor = .004;
  return function push(block) {
    const ms = block.length * 1000 / HEAR_RATE;
    const level = Math.min(1, soundFrame(block).rms);
    // The room's own noise raises the bar, but never above a quiet voice.
    const threshold = Math.min(.05, Math.max(VAD_DEFAULTS.speechThreshold * .6, floor * 3));
    const loud = level >= threshold;
    if (!heard && !loud) floor += (level - floor) * .05;
    silenceMs = loud ? 0 : silenceMs + ms;
    spokenMs = loud ? spokenMs + ms : heard ? spokenMs : 0;
    kept.push(block);
    keptMs += ms;
    const started = !heard && spokenMs >= MIN_SPEECH_MS;
    if (started) heard = true;
    if (!heard) {
      quietMs += ms;
      while (keptMs - ms >= LEAD_MS + spokenMs) keptMs -= kept.shift().length * 1000 / HEAR_RATE;
      return { level, event: quietMs >= QUIET_LIMIT_MS ? "timeout" : null };
    }
    const { utteranceEnded } = vadDecision({ level, heardSpeech: true, silenceMs, speechThreshold: threshold });
    if (utteranceEnded || keptMs >= MAX_UTTERANCE_MS) return { level, event: "utterance", audio: pcm16(kept) };
    return { level, event: started ? "speech" : null };
  };
}

/**
 * One microphone opening. `on` receives speech(), utterance(bytes), timeout()
 * and failed(message); after any of the last three the microphone is closed.
 */
export function createEar(on, {
  request = constraints => navigator.mediaDevices.getUserMedia(constraints),
  makeContext = () => new AudioContext({ sampleRate: HEAR_RATE }),
} = {}) {
  let turn = 0, stream = null, context = null, active = false, level = 0;

  function close() {
    turn++;
    active = false;
    level = 0;
    stream?.getTracks().forEach(track => track.stop());
    void context?.close().catch(() => {});
    stream = context = null;
  }

  async function open() {
    if (active) return;
    active = true;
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
      const node = context.createScriptProcessor(512, 1, 1), push = utteranceCollector();
      node.onaudioprocess = ({ inputBuffer }) => {
        if (mine !== turn) return;
        const heard = push(inputBuffer.getChannelData(0).slice());
        level = heard.level;
        if (heard.event === "speech") on.speech();
        else if (heard.event) { close(); on[heard.event](heard.audio); }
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
      on.failed(error?.name === "NotAllowedError" ? "Athena isn't allowed to use the microphone. Allow it in your device's privacy settings, then press Talk again."
        : error?.name === "NotFoundError" ? "No microphone was found. Connect one, then press Talk again."
          : "The microphone could not be opened.");
    }
  }

  return { open, close, get active() { return active; }, get level() { return level; } };
}
