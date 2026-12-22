// Voice-in decision layer — APP-FACE-1 slice 1 (pure logic).
// No microphone, no audio, no engine: given what the owner did,
// what the voice-activity detector measured, and what the speech
// recogniser produced, this module decides the ONE voice-in plan
// both platforms follow. The rules pinned here, from the board:
//
// - A conversation is OWNER-STARTED, never always-listening: by
//   the Talk button, or by the owner saying her name after
//   switching on her wake word (hands-free.mjs, off by default,
//   Kyle 2026-12-22). A request for always-listening capture is
//   refused in the plan itself — not merely left unimplemented.
// - A transcript is not input until it is FINAL and has passed
//   the Aegis input screen (ui/aegis-screen.mjs — the caller runs
//   screenInput and passes the findings; this module never sees
//   raw audio). A passing final transcript enters EXACTLY as
//   typed user input does. A flagged one is blocked: never
//   submitted, never spoken back, and the presence state says
//   blocked. Partial transcripts are preview-only — they are
//   never submitted and never treated as a command.
// - The state machine feeds the goddess presence layer
//   (goddess-presence.mjs): listening/hearing/transcribing all
//   present as "listening"; blocked presents as "blocked".
// - THE ENGINE IS CHOSEN BY MEASUREMENT, not by preference:
//   voiceInEngineChoice returns no engine without a passing
//   verdict. VOICE_IN_MEASUREMENTS records the ones taken
//   (council/reviews/athena-hears-1/).
// - Malformed input throws: a voice-in plan that guesses would
//   misstate whether Athena is listening.

export const VOICE_IN_STATES = Object.freeze([
  "off", "listening", "hearing", "transcribing", "blocked", "error",
]);

export const VOICE_IN_EVENTS = Object.freeze([
  "owner_start", "owner_stop", "vad_speech", "vad_utterance_end",
  "stt_final_pass", "stt_final_blocked", "stt_error", "session_timeout",
]);

// The state machine. owner_stop is always honoured (the owner can
// close the microphone from any state); owner_start is honoured
// from a closed or failed state (off / blocked / error) so a
// blocked or failed session can be deliberately retried, never
// resumed silently.
const TRANSITIONS = Object.freeze({
  off: Object.freeze({ owner_start: "listening" }),
  listening: Object.freeze({
    owner_stop: "off", vad_speech: "hearing",
    stt_error: "error", session_timeout: "off",
  }),
  hearing: Object.freeze({
    owner_stop: "off", vad_utterance_end: "transcribing", stt_error: "error",
  }),
  transcribing: Object.freeze({
    owner_stop: "off", stt_final_pass: "listening",
    stt_final_blocked: "blocked", stt_error: "error",
  }),
  blocked: Object.freeze({ owner_start: "listening", owner_stop: "off" }),
  error: Object.freeze({ owner_start: "listening", owner_stop: "off" }),
});

export function voiceInTransition(state, event) {
  if (!VOICE_IN_STATES.includes(state))
    throw new TypeError(`voice-in: unknown state ${String(state)}`);
  if (!VOICE_IN_EVENTS.includes(event))
    throw new TypeError(`voice-in: unknown event ${String(event)}`);
  const next = TRANSITIONS[state][event];
  if (next === undefined)
    throw new TypeError(`voice-in: event ${event} is not valid in state ${state}`);
  return next;
}

// The presence activity a voice-in state presents as
// (goddess-presence.mjs GODDESS_ACTIVITIES vocabulary). An error
// presents as idle — the figure must never claim to be listening
// when capture has failed; the error itself is the UI's own
// surface, not the goddess's state.
const PRESENCE_BY_STATE = Object.freeze({
  off: "idle", listening: "listening", hearing: "listening",
  transcribing: "listening", blocked: "blocked", error: "idle",
});

export function voiceInPresenceActivity(state) {
  if (!VOICE_IN_STATES.includes(state))
    throw new TypeError(`voice-in: unknown state ${String(state)}`);
  return PRESENCE_BY_STATE[state];
}

// The session plan for one owner interaction. The microphone
// exists in the plan only when the owner started it; an
// always-listening request is refused outright (mic off, refusal
// named) rather than silently downgraded.
export function voiceInSessionPlan({ ownerStarted = false, alwaysListening = false } = {}) {
  if (typeof ownerStarted !== "boolean" || typeof alwaysListening !== "boolean")
    throw new TypeError("voice-in session: ownerStarted and alwaysListening must be booleans");
  if (alwaysListening)
    return Object.freeze({
      micEnabled: false, state: "off", presence: "idle",
      refused: "always-listening",
      reason: "Athena never listens by default; the microphone starts only when the owner starts it.",
    });
  if (!ownerStarted)
    return Object.freeze({
      micEnabled: false, state: "off", presence: "idle",
      refused: null,
      reason: "The microphone is off until the owner starts it.",
    });
  return Object.freeze({
    micEnabled: true, state: "listening", presence: "listening",
    refused: null,
    reason: "Owner-started capture session; speech is recognised on-device and screened before it becomes input.",
  });
}

// One voice-activity decision from a measured level. The level is
// a normalised RMS in [0, 1] the capture layer measured — this
// module never invents one. An utterance ends only after speech
// was heard and then silence has lasted the end-of-utterance
// window; silence alone never manufactures an utterance.
export const VAD_DEFAULTS = Object.freeze({
  speechThreshold: 0.02, endSilenceMs: 800,
});

export function vadDecision({ level, heardSpeech = false, silenceMs = 0,
  speechThreshold = VAD_DEFAULTS.speechThreshold,
  endSilenceMs = VAD_DEFAULTS.endSilenceMs } = {}) {
  if (typeof level !== "number" || !Number.isFinite(level) || level < 0 || level > 1)
    throw new TypeError("voice-in VAD: level must be a number in [0, 1]");
  if (typeof heardSpeech !== "boolean")
    throw new TypeError("voice-in VAD: heardSpeech must be a boolean");
  for (const [name, value] of [["silenceMs", silenceMs], ["speechThreshold", speechThreshold], ["endSilenceMs", endSilenceMs]])
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0)
      throw new TypeError(`voice-in VAD: ${name} must be a non-negative number`);
  const speaking = level >= speechThreshold;
  return Object.freeze({
    speaking,
    heardSpeech: heardSpeech || speaking,
    utteranceEnded: heardSpeech && !speaking && silenceMs >= endSilenceMs,
  });
}

// What happens to one recogniser transcript. `findings` is the
// Aegis input screen's verdict on the transcript text — the
// screenInput(text) array from ui/aegis-screen.mjs (empty = pass).
// Partials are preview-only. A final transcript is submitted as
// ordinary user input only when the screen passed it; a flagged
// final is blocked with the screen's rule ids named (ids only —
// the transcript text itself is not echoed into the plan).
export function voiceInTranscript({ text, final = false, findings = [] } = {}) {
  if (typeof text !== "string")
    throw new TypeError("voice-in transcript: text must be a string");
  if (typeof final !== "boolean")
    throw new TypeError("voice-in transcript: final must be a boolean");
  if (!Array.isArray(findings))
    throw new TypeError("voice-in transcript: findings must be the screen's findings array");
  if (!final)
    return Object.freeze({ action: "preview", submits: false, text: text.trim(), presence: "listening" });
  const clean = text.trim();
  if (!clean)
    return Object.freeze({ action: "discard", submits: false, text: "", reason: "empty transcript", presence: "listening" });
  if (findings.length > 0) {
    const ruleIds = findings.map(f => (typeof f === "string" ? f : f?.rule ?? f?.id ?? "unknown"));
    return Object.freeze({
      action: "block", submits: false, text: null, ruleIds: Object.freeze(ruleIds),
      reason: "Aegis input screen flagged the transcript; it was not submitted.",
      presence: "blocked",
    });
  }
  return Object.freeze({ action: "submit", submits: true, text: clean, as: "user-input", presence: "listening" });
}

// The board's engine candidates, in evaluation order.
export const VOICE_IN_ENGINES = Object.freeze([
  Object.freeze({ id: "sherpa-onnx", role: "first candidate", license: "Apache-2.0", status: "measured" }),
  Object.freeze({ id: "whisper.cpp", role: "comparative fallback", license: "MIT", status: "unevaluated" }),
]);

// ATHENA-HEARS-1, 2026-12-22: sherpa-onnx running Whisper base.en was
// measured against five other models on the same sentences.
export const VOICE_IN_MEASUREMENTS = Object.freeze([
  Object.freeze({ engine: "sherpa-onnx", verdict: "pass" }),
]);

// The engine choice, from measurement verdicts only. A verdict is
// {engine, verdict: "pass"|"fail"} recorded by ADDON-VOICE-EVAL-1.
// No passing verdict -> no engine (the decision layer ships
// engine-free and says why). With passes, the board's evaluation
// order decides — sherpa-onnx was named first candidate, so a tie
// goes to it; a fail is never chosen.
export function voiceInEngineChoice(measurements = []) {
  if (!Array.isArray(measurements))
    throw new TypeError("voice-in engine choice: measurements must be an array");
  const known = new Set(VOICE_IN_ENGINES.map(e => e.id));
  const passed = new Set();
  for (const m of measurements) {
    if (!m || typeof m !== "object" || !known.has(m.engine))
      throw new TypeError(`voice-in engine choice: unknown engine ${String(m?.engine)}`);
    if (!["pass", "fail"].includes(m.verdict))
      throw new TypeError(`voice-in engine choice: unknown verdict ${String(m.verdict)}`);
    if (m.verdict === "pass") passed.add(m.engine);
  }
  const chosen = VOICE_IN_ENGINES.find(e => passed.has(e.id));
  if (!chosen)
    return Object.freeze({
      engine: null,
      reason: "No engine has a passing ADDON-VOICE-EVAL-1 verdict yet; voice-in ships as a decision layer with no engine bound.",
    });
  return Object.freeze({ engine: chosen.id, role: chosen.role, reason: "Selected by a passing ADDON-VOICE-EVAL-1 verdict." });
}
