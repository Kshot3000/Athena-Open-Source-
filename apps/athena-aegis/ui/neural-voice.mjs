import { meter } from "./portrait-audio.mjs";
// ATHENA-VOICE-1: Athena's own neural voice in the renderer.
//
// The native core synthesises one approved speech chunk at a time
// (src-tauri/src/speech_out.rs: Kokoro via sherpa-onnx,
// offline) and returns a WAV; this module plays it through Web Audio,
// produces decoded chunks ahead of playback in plan order, and measures
// the playing audio's loudness so her mouth can follow real sound
// (the APP-FACE-2 rule: the mouth moves only from audio that is
// actually playing).
//
// Kyle's rule (2026-12-12): Kokoro-82M is the ONLY engine that
// ever reads Athena's text, on PC and phone. She starts as its
// bf_isabella; the owner may pick another of its voices
// (HER-VOICES-1, ui/her-voices.mjs).
// - If the native side does not report Kokoro installed, she stays
//   silent and the status reason is shown — no other voice reads
//   in its place.
// - A synthesis failure mid-answer stops that answer's speech and
//   reports why; it never continues in another voice, and never
//   claims to be speaking while silent.
// - Only Athena uses this voice. Aegis has no text-reading voice
//   at all — only his pre-rendered cast verdict clip.

export const NEURAL_VOICE = Object.freeze({ engine: "kokoro-82m/sherpa-onnx", voice: "bf_isabella" });

/** Validate the native status object; anything odd means "not available". */
export function readVoiceStatus(raw) {
  if (!raw || typeof raw !== "object" || typeof raw.available !== "boolean" || typeof raw.reason !== "string") {
    return Object.freeze({ available: false, reason: "Athena's Kokoro voice status could not be read, so she stays silent." });
  }
  const reason = raw.reason.trim().slice(0, 200);
  return Object.freeze({
    available: raw.available,
    reason: reason || (raw.available
      ? "Athena's Kokoro voice is installed on this device."
      : "Athena's Kokoro voice is unavailable on this device, so she stays silent."),
  });
}

/**
 * Which engine speaks this persona's chunk: Kokoro ("neural") for
 * Athena while it is installed and has not failed on this answer,
 * "silent" in every other case. There is no third answer.
 */
export function voiceEngineFor({ status, persona, failed = false } = {}) {
  if (persona !== "athena" || failed || !status?.available) return "silent";
  return "neural";
}

/**
 * The honest visible reason speech is silent, or null when Kokoro
 * will speak. Unavailability carries the native status reason
 * verbatim, so the owner sees what is actually missing.
 */
export function voiceSilenceReason({ status, persona = "athena", failed = false } = {}) {
  if (persona === "aegis")
    return "Aegis has no text-reading voice — only his recorded verdict clip — so this stays silent.";
  if (persona !== "athena")
    return "Only Athena's Kokoro voice reads text in this app, so this stays silent.";
  if (failed)
    return "Athena's Kokoro voice failed on this answer, so she stopped rather than speak in another voice.";
  if (!status?.available)
    return typeof status?.reason === "string" && status.reason.trim()
      ? status.reason
      : "Athena's Kokoro voice is unavailable on this device, so she stays silent.";
  return null;
}

/** Mouth openness 0..1 from a measured RMS level; closed when quiet. */
export function mouthOpenness(rms) {
  if (!Number.isFinite(rms) || rms <= 0.015) return 0;
  return Math.min(1, Math.pow((rms - 0.015) / 0.17, .64));
}

// How many decoded chunks the producer tries to keep ready beyond
// the one playing. Bounded on purpose: native synthesis cannot be
// cancelled, so the whole answer is never queued into the engine —
// but one chunk of lookahead starved playback whenever a short
// chunk finished playing before the next synthesis did.
export const NEURAL_BUFFER_AHEAD = 2;
const SOFT = .18;
const now = () => globalThis.performance?.now() ?? Date.now();

/** How long she is quiet before the sound card is let go. */
export const REST_AFTER = 20_000;

/**
 * A player bound to the native invoke and an AudioContext factory.
 *
 * speakChunk(chunks, index) plays one chunk of a frozen
 * speechChunkPlan (ui/speech-stream.mjs) — the plan's own chunk
 * array, so only post-gate text can ever be synthesised here, in
 * plan order. The first call for a plan starts an ordered, bounded
 * producer: the chunk being waited on is synthesised FIRST (never
 * behind a prefetch of its successor on the native engine's lock),
 * exactly one native synthesis invoke is in flight at a time, and
 * as soon as one finishes the next is produced immediately until
 * NEURAL_BUFFER_AHEAD decoded chunks sit ahead of playback — the
 * engine does not idle waiting for playback to advance. Chunks are
 * cached as decoded AudioBuffers, so a transition does no decoding.
 *
 * speakChunk resolves true when the chunk finished playing, false
 * when it was stopped, and rejects when synthesis or decoding
 * failed. stop() silences playback, discards the buffer, and issues
 * no further synthesis; a native call already in flight cannot be
 * cancelled, so its result is dropped and any later plan's first
 * invoke waits for it to settle.
 */
export function createNeuralPlayer({ invoke, makeContext = () => new AudioContext(), learn = null } = {}) {
  if (typeof invoke !== "function") throw new TypeError("neural voice needs the native invoke");
  let context = null;
  let analyser = null, measure = null, volume = null, soft = false;
  let source = null, playing = null;   // `playing`: the chunk being heard and when it began
  let finish = null;
  let generation = 0;
  let plan = null;
  // SOUND-REST-1: when she has been quiet for a while the sound card is let go. An open one costs battery, also in silence.
  let speaking = 0, resting = 0;
  // Tail of the one-at-a-time native synthesis chain, across plans.
  let synthesisTail = Promise.resolve();

  const ctx = () => {
    if (!context || context.state === "closed") {
      // A close with no delivered statechange can leave a source and
      // its finish bound to the old context (a buffered chunk's
      // decode may be what notices). End that playback first so it
      // cannot outlive the recreation or drive the new meter.
      if (context) silence();
      measure = null;
      context = makeContext();
      analyser = context.createAnalyser?.() ?? null;
      volume = context.createGain?.() ?? null;
      if (volume) { volume.gain.value = soft ? SOFT : 1; volume.connect(context.destination); }
      if (analyser) { measure = meter(analyser); analyser.connect(volume ?? context.destination); }
    }
    return context;
  };

  const silence = () => {
    const done = finish; finish = null;
    try { source?.stop(); } catch { /* already stopped */ }
    source = null; playing = null;
    done?.(false);
  };

  const discardPlan = () => {
    if (!plan) return;
    plan.cancelResume?.();
    for (const entry of plan.entries.values()) entry.resolve({ stopped: true });
    plan = null;
  };

  const entryFor = (p, index) => {
    if (!p.entries.has(index)) {
      let resolve;
      const promise = new Promise(r => { resolve = r; });
      p.entries.set(index, { promise, resolve });
    }
    return p.entries.get(index);
  };

  // One chunk, synthesised and decoded, or null when its plan was
  // stopped along the way (checked before the invoke, after it, and
  // after decoding, so a stopped plan does no further work).
  const produce = (p, index) => {
    const run = synthesisTail.then(async () => {
      if (p.generation !== generation) return null;
      const began = now();
      const bytes = await invoke("athena_speak", { text: p.chunks[index].text });
      const making = (now() - began) / 1000;
      if (p.generation !== generation) return null;
      const buf = bytes instanceof ArrayBuffer ? bytes : bytes?.buffer instanceof ArrayBuffer
        ? bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
        : Array.isArray(bytes) ? new Uint8Array(bytes).buffer : null;
      if (!buf || buf.byteLength <= 44) throw new Error("Athena's voice returned no audio");
      const buffer = await ctx().decodeAudioData(buf.slice(0));
      // OWN-PACE-1: how long this PC took, for the plan of what comes next.
      learn?.(p.chunks[index].text, making, buffer?.duration);
      return p.generation === generation ? buffer : null;
    });
    synthesisTail = run.then(() => {}, () => {});
    return run;
  };

  // Keep producing, in plan order, until the buffer ahead of the
  // chunk playing (or waited on) reaches the target, the plan ends,
  // a chunk fails, or the plan is stopped. A failure is stored on
  // its own chunk and stops production: playback reaches it, rejects
  // there, and the caller stops that answer's speech — nothing past
  // it is synthesised, and no other voice takes over.
  const kick = p => {
    if (p.producing || p.error || p.generation !== generation) return;
    if (p.next >= p.chunks.length || p.next > p.current + NEURAL_BUFFER_AHEAD) return;
    p.producing = true;
    (async () => {
      try {
        while (p.generation === generation && !p.error
            && p.next < p.chunks.length && p.next <= p.current + NEURAL_BUFFER_AHEAD) {
          const index = p.next++;
          const entry = entryFor(p, index);
          try {
            const buffer = await produce(p, index);
            if (buffer === null) { for (const e of p.entries.values()) e.resolve({ stopped: true }); break; }
            entry.resolve({ buffer });
          } catch (error) {
            if (p.generation !== generation) { for (const e of p.entries.values()) e.resolve({ stopped: true }); break; }
            p.error = error;
            // This chunk and anything already waiting on a later one.
            for (const e of p.entries.values()) e.resolve({ error });
          }
        }
      } finally { p.producing = false; }
    })();
  };

  return {
    async speakChunk(chunks, index) {
      clearTimeout(resting);
      speaking++;
      try { return await this.sayChunk(chunks, index); }
      finally {
        if (!--speaking) {
          resting = setTimeout(() => { if (!speaking && context?.state === "running") void context.suspend?.()?.catch?.(() => {}); }, REST_AFTER);
          resting.unref?.();
        }
      }
    },
    async sayChunk(chunks, index) {
      if (!Array.isArray(chunks) || !Number.isInteger(index) || index < 0 || index >= chunks.length
          || typeof chunks[index]?.text !== "string")
        throw new TypeError("neural voice needs a speech plan chunk");
      // A new plan — or a jump to a chunk this plan already consumed
      // (a replay) — starts a fresh producer at the chunk waited on.
      if (!plan || plan.chunks !== chunks
          || (index < plan.next && !plan.entries.has(index))) {
        discardPlan();
        generation++;
        silence();
        plan = { chunks, generation, entries: new Map(), next: index, current: index, producing: false, error: null };
      }
      const p = plan;
      // Request playback while Listen still has user activation. Some
      // WebViews leave resume pending indefinitely without another tap.
      const audioCtx = ctx();
      if (audioCtx.state === "suspended" || audioCtx.state === "interrupted") {
        let timer;
        const cancelled = new Promise(resolve => { p.cancelResume = resolve; });
        try {
          await Promise.race([
            audioCtx.resume(),
            cancelled,
            new Promise((_, reject) => {
              timer = setTimeout(() => reject(new Error("Audio resume timed out")), 5000);
            }),
          ]);
        } finally {
          clearTimeout(timer);
          p.cancelResume = null;
        }
        if (p.generation !== generation) return false;
      }
      if (audioCtx.state !== "running") throw new Error("Audio playback unavailable");
      p.current = index;
      kick(p);
      if (p.error && !p.entries.has(index)) throw p.error;
      const result = await entryFor(p, index).promise;
      p.entries.delete(index);
      if (result.stopped || p.generation !== generation) return false;
      if (result.error) throw result.error;
      // The device may have suspended again during synthesis.
      if (audioCtx.state !== "running") throw new Error("Audio playback interrupted");
      return new Promise((resolve, reject) => {
        const node = audioCtx.createBufferSource();
        node.buffer = result.buffer;
        node.connect(analyser ?? volume ?? audioCtx.destination);
        // A suspended audio clock can leave onended pending indefinitely.
        // Detach before stopping so a late event cannot affect a replay.
        const complete = (played, error) => {
          audioCtx.removeEventListener?.("statechange", interrupted);
          node.onended = null;
          if (source === node) { source = null; finish = null; playing = null; }
          if (error) reject(error);
          else resolve(played);
        };
        const interrupted = () => {
          if (source !== node || audioCtx.state === "running") return;
          generation++;
          discardPlan();
          complete(false, new Error("Audio playback interrupted"));
          try { node.stop(); } catch { /* already stopped */ }
        };
        source = node;
        finish = complete;
        node.onended = () => complete(p.generation === generation);
        audioCtx.addEventListener?.("statechange", interrupted);
        try { node.start(); playing = { index, sound: result.buffer, began: audioCtx.currentTime }; } catch (error) { complete(false, error); }
      });
    },
    /** The plan being read has grown (SPEAK-EARLY-1): make the next chunk ready now. */
    more() { if (plan) kick(plan); },
    /**
     * The speed she speaks at has changed (PACE-2): what was made ahead but is
     * not yet heard is made again. The passage sounding now ends as it began.
     */
    remake() {
      const p = plan;
      if (!p || p.error) return;
      for (const index of [...p.entries.keys()]) if (index > p.current) p.entries.delete(index);
      p.next = Math.min(p.next, p.current + 1);
      kick(p);
    },
    /** Lower her voice while someone may be speaking to her. */
    soften(on) {
      soft = on === true;
      if (volume && context) volume.gain.setTargetAtTime(soft ? SOFT : 1, context.currentTime, .03);
    },
    stop() {
      this.soften(false);
      generation++;
      discardPlan();
      silence();
    },
    /** RMS of what is playing right now; 0 when silent or stopped. */
    sound() {
      return measure && source && context.state==="running" ? measure() : {rms:0,bright:0};
    },
    level() { return this.sound().rms; },
    /** Which chunk is heard now, and how far in: the loudspeaker is a little behind the clock. */
    place() {
      if (!playing || context?.state !== "running") return null;
      return { index: playing.index, sound: playing.sound, seconds: Math.max(0, context.currentTime - playing.began - (context.outputLatency || 0)) };
    },
  };
}
