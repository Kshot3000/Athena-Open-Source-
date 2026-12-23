// OLYMPUS-STATE-1: what the core shows, decided only from what the app is
// really doing. Pure logic: no DOM, no clock, no random numbers. A state
// that nothing reported is never shown.
//
//   aegis     Aegis refused something, or a tool is waiting for the owner
//   speaking  Athena's audio is playing
//   listening the microphone is open and hearing sound
//   thinking  a model request is running
//   error     the model, the last request or her voice failed
//   standby   none of the above

export const OLYMPUS_STATE_CONTRACT = 1;

const CYAN = Object.freeze([.384, .898, 1]);      // energy  #62e5ff
const GOLD = Object.freeze([.773, .651, .42]);    // olympian #c5a66b
const MARBLE = Object.freeze([.863, .91, .941]);  // marble  #dce8f0
const STEEL = Object.freeze([.36, .47, .55]);     // aegean lifted toward marble

// How each state looks. `level` is the resting brightness, `churn` how fast
// the inside turns over, `voice` how much a live sound level adds. The last
// four turn on the shader's ward, ripples, swirl and fracture.
const look = values => Object.freeze({ level: 0, churn: 0, voice: 0, ward: 0, ripple: 0, swirl: 0, fault: 0, ...values });
export const CORE_LOOKS = Object.freeze({
  standby: look({ color: CYAN, churn: .02 }),
  listening: look({ color: MARBLE, level: .12, churn: .05, voice: .7, ripple: -1 }),
  thinking: look({ color: CYAN, level: .32, churn: .3, swirl: 1 }),
  speaking: look({ color: CYAN, level: .22, churn: .1, voice: 1.1, ripple: 1 }),
  aegis: look({ color: GOLD, level: .2, churn: .03, voice: .5, ward: 1 }),
  error: look({ color: STEEL, level: -.25, churn: 0, fault: 1 }),
});
export const CORE_STATES = Object.freeze(Object.keys(CORE_LOOKS));
// With her brain switched off she rests: dimmer, paler and slower, her eyes
// closed. Awake and asleep once looked the same but for one small word.
const ASLEEP = look({ color: CYAN, level: -.3, churn: .006, fault: .6 });

const PRESENCE = Object.freeze({ speaking: "speaking", listening: "listening", thinking: "thinking" });
const result = (state, label, detail = "", actions = [], more = {}) =>
  Object.freeze({ state, label, detail, actions: Object.freeze(actions), ...more });
const words = value => typeof value === "string" ? value.replace(/^(?:Error: )+/, "").trim() : "";

/**
 * @param {object} s
 * @param {string}  [s.refusal]   why Aegis refused, while that notice is up
 * @param {object}  [s.approval]  { label } of the tool waiting for the owner
 * @param {string}  [s.activity]  resolvePresence activity
 * @param {string}  [s.voiceIn]   voice-in state while the owner is talking to her
 * @param {boolean} [s.waking]    the microphone is open for her name
 * @param {boolean} [s.writing]   words of her answer are arriving
 * @param {string}  [s.step]      the tool step running now
 * @param {object}  [s.model]     { state, description, missing, arriving }: `arriving` says how
 *   much of her brain is here ({ running, share, line } from first-run.mjs)
 * @param {boolean} [s.loading]   the model is being loaded
 * @param {boolean} [s.wakes]     a question wakes her brain by itself
 * @param {string}  [s.team]      what the helpers on a long job are doing now
 * @param {string}  [s.turnError]  why the last request failed
 * @param {string}  [s.hearingError] why she can't hear the owner
 * @param {string}  [s.voiceError] why her voice stopped
 */
/** What the app says of a brain that is simply not running (src-tauri/src/lib.rs). */
export const NOT_RUNNING = "Qwen is not running. A verified bundled model and native runtime are required.";

export function olympusState(s = {}) {
  const refusal = words(s.refusal);
  if (refusal) return result("aegis", "Aegis stopped this", plainRefusal(refusal), ["dismiss-aegis"]);
  if (s.approval) return result("aegis", "Waiting for your approval", words(s.approval.label), ["allow", "deny"]);
  switch (Object.hasOwn(PRESENCE, s.activity) ? PRESENCE[s.activity] : "") {
    case "speaking": return result("speaking", "Speaking");
    case "listening": return result("listening", "Listening", s.voiceIn === "transcribing" ? "Working out what you said."
      : s.voiceIn === "listening" || s.voiceIn === "hearing" ? "Go ahead. Your voice stays on this device."
        : "Mic motion reacts to how loud you are. It doesn't understand words.");
    case "thinking": return s.writing && !words(s.step) ? result("thinking", "Answering") : result("thinking", "Thinking", words(s.step));
  }
  const model = s.model ?? {}, description = words(model.description);
  if (s.loading || model.state === "starting") return result("standby", "Waking up", "Her brain is loading on this device.", [], { greeted: true });
  // The failed request is the newest news, unless the model itself is down.
  if (model.missing && model.arriving?.running) return result("standby", "On her way", words(model.arriving.line), ["see-downloads"], { light: model.arriving.share });
  if (model.missing && model.arriving?.share) return result("error", "Her download is paused", words(model.arriving.line) || `${Math.round(model.arriving.share * 100)}% of her brain is here. It carries on from there.`, ["carry-on"], { light: model.arriving.share });
  if (model.missing) return result("error", "Not set up yet", "Her brain is not on this PC yet. It is downloaded once.", ["set-up"]);
  if (model.state === "error") return result("error", "Her brain stopped", description || "The app gave no reason.", ["retry-model", "diagnostics"]);
  if (words(s.turnError)) return result("error", "That didn't finish", words(s.turnError), ["edit-again", "dismiss-error"]);
  if (words(s.hearingError)) return result("error", "She can't hear you", words(s.hearingError), ["dismiss-error"]);
  if (words(s.voiceError)) return result("error", "Her voice stopped", words(s.voiceError), ["dismiss-error"]);
  // An open microphone is always named here, whatever else she is doing.
  const waking = s.waking ? "Say “Athena”. The microphone listens only for her name, on this device." : "";
  if (model.state === "ready" && words(s.team)) return result("standby", "Her team is working", [words(s.team), waking].filter(Boolean).join(" "));
  if (model.state === "ready") return result("standby", "Standing by", waking);
  // PC test, 2026-12-23: asleep, the line over the Ask bar read "Qwen is not running. A verified
  // bundled model and native runtime are required." That is what the app says of every brain
  // that is not running, and no news to the owner. A reason of its own is still shown.
  if (model.state === "disconnected" || model.state === "not_installed")
    return result("standby", "Asleep", (model.state === "not_installed" && description !== NOT_RUNNING && description) || (s.wakes ? "Ask something and she wakes up." : "Her brain isn't loaded."), ["retry-model"], { asleep: true });
  return result("standby", "Standing by", description);
}

/** How a mood looks. Her light comes with her brain: `light` is the share that is here. */
export const lookOf = ({ state, light, asleep }) => asleep ? ASLEEP : light === undefined ? CORE_LOOKS[state] : blendLook(CORE_LOOKS.error, CORE_LOOKS.standby, light);

/** Move the drawn look toward its target; `share` is 0 to 1. */
export function blendLook(from, to, share) {
  const mix = (a, b) => a * (1 - share) + b * share;
  return Object.fromEntries(Object.keys(to).map(key =>
    [key, Array.isArray(to[key]) ? to[key].map((value, i) => mix(from[key][i], value)) : mix(from[key], to[key])]));
}

/**
 * What Aegis stopped, in everyday words. The rules have names like
 * "ignore-instructions"; those are for the log, not for the person who wrote.
 */
export function plainRefusal(text) {
  const reason = String(text ?? "").replace(/^Error:\s*/, "").trim();
  if (/^Aegis blocked this message: it looks like a credential/.test(reason))
    return "Something in this chat looks like a password or a key, so it was not sent. Take it out and ask again.";
  if (/^Aegis blocked (?:this message|those words) \(/.test(reason))
    return "It reads like an attempt to switch off Athena's safety rules or to get at secrets, so it was not sent. If you meant something else, say it another way.";
  // What the program that runs her model says about itself.
  if (/^(?:Qwen (?:did not respond|stopped responding|has not started)|Local model response interrupted|Local Qwen runtime returned an error)/.test(reason)) return "Her brain did not answer.";
  return reason;
}
