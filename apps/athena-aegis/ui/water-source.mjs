import { kept, RegExp } from "./kept-pattern.mjs";
/**
 * WATER-1: what the Living water view can do, and when it is asked for.
 * Breathing patterns are counted here, so they can be tested without a clock.
 */
export const PATTERNS = Object.freeze([
  { id: "slow", name: "Slow", about: "In for four, out for six. Six breaths a minute.", steps: [["in", 4], ["out", 6]] },
  { id: "box", name: "Box", about: "In, hold, out, hold, four counts each.", steps: [["in", 4], ["hold", 4], ["out", 4], ["rest", 4]] },
  { id: "long", name: "Long", about: "In for four, hold for seven, out for eight. For winding down.", steps: [["in", 4], ["hold", 7], ["out", 8]] },
].map(Object.freeze));
export const patternById = id => PATTERNS.find(p => p.id === id);
export const WORDS = Object.freeze({ in: "Breathe in", hold: "Hold", out: "Breathe out", rest: "Rest" });
export const MINUTES = Object.freeze([1, 3, 5]);
export const CARE = "If you feel light-headed, breathe the way you normally do.";

const lengthOf = pattern => pattern.steps.reduce((sum, [, n]) => sum + n, 0);
/** Whole breaths that fit the time: a session never ends in the middle of one. */
export const breathsIn = (pattern, minutes) => Math.max(1, Math.round(minutes * 60 / lengthOf(pattern)));
/** Where a session is after some seconds: the step, the count that is left,
 * how full the lungs are (0..1), and the breath. Null when it is over. */
export function breathAt(pattern, seconds, breaths = Infinity) {
  const whole = lengthOf(pattern), breath = Math.floor(seconds / whole); if (seconds < 0 || breath >= breaths) return null;
  let into = seconds - breath * whole;
  for (const [index, [step, n]] of pattern.steps.entries()) {
    if (into < n) { const part = into / n, smooth = part * part * (3 - 2 * part); return { step, index, breath, left: Math.ceil(n - into), full: step === "in" ? smooth : step === "hold" ? 1 : step === "out" ? 1 - smooth : 0 }; }
    into -= n;
  }
  return null;
}

const fold = text => String(text ?? "").toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const kind = text => /\bbox\b|\bsquare\b/.test(text) ? "box" : /\b4[- ]7[- ]8\b|\bfour[- ]seven[- ]eight\b|\bsleep\b|\bwind(?:ing)? down\b/.test(text) ? "long" : "slow";
// The owner's own number of minutes is kept, from one to ten: asked for two,
// she used to lead one.
const NUMBERS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const length = text => { const n = new RegExp(`\\b(\\d+|${NUMBERS.join("|")}) ?-?(?:minutes?|min)\\b`).exec(text)?.[1]; if (!n) return 3; const minutes = NUMBERS.indexOf(n) + 1 || Number(n); return Math.min(10, Math.max(1, minutes)); };
/** { breathe } to start a session, {} for the water alone, or null. Anyone
 * who says they cannot breathe needs an answer, not a picture. */
export function parseWaterRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 120 || /[\n\r]/.test(raw)) return null;
  const text = fold(raw).replace(/[?.!\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would|will) you )?(?:please )?/, "").replace(/ please$/, ""), session = () => ({ breathe: kind(text), minutes: length(text) });
  if (/\b(?:can't|cannot|can not|trouble|hard to|hurts|struggling|unable)\b/.test(text)) return null;
  if (/^\/water$/.test(text) || /^(?:show(?: me)?|open|pull up|bring up|play with|let me play with) (?:the |some |your )?(?:living |liquid )(?:water|light)$/.test(text)) return {};
  if (/^\/(?:breathe|relax)\b/.test(text)) return session();
  const time = "(?: for (?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|a few) ?-?(?:minutes?|min))?";
  if (kept(`^(?:help me (?:to )?(?:relax|calm down|unwind|wind down|de-?stress)|(?:let's|i want to|i need to) (?:relax|unwind|wind down|calm down)|calm me down|(?:let's )?(?:breathe with me|breathe together|do (?:some |a )?(?:deep |slow |box )?breathing(?: exercises?)?))(?: (?:with you|before (?:bed|sleep)|to sleep))?${time}$`).test(text)) return session();
  if (/^(?:start|open|begin|do|give me|show me|i need|i want|let's do|let's try|guide me through|take me through|walk me through|lead me through|lead) (?:a |an |some |the )?(?:(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[- ]?(?:minutes?|min) (?:of )?)?(?:guided |deep |slow |quick |short |box |square |calming |4[- ]7[- ]8 |four[- ]seven[- ]eight )*breath(?:ing|s)(?: exercises?| sessions?| breaks?)?(?: for (?:\d+|one|two|three|four|five|six|seven|eight|nine|ten) (?:minutes?|min))?$/.test(text)) return session();
  return null;
}
export function waterAnswer(request) {
  if (!request.breathe) return "This is living water. Stir it with a finger, the mouse or your hands.";
  const p = request.own ?? patternById(request.breathe); return `${request.first ? `${request.first} ` : ""}Let's breathe together for ${request.minutes === 1 ? "one minute" : `${NUMBERS[request.minutes - 1]} minutes`}. Follow the ring. ${p.about}`;
}
export const doneWords = breaths => `That was ${breaths} slow ${breaths === 1 ? "breath" : "breaths"}. Stay as long as you like.`;
