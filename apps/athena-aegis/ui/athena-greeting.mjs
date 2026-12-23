import { deviceStorage } from "./device-storage.mjs";

// ATHENA-ALIVE-1: Athena greets you from what is actually true — pure
// logic, no DOM, no clock of its own (the caller passes `now`).
//
// A living presence notices time passing and remembers the last thing
// you worked on. Every clause here is derived from real state: the
// local hour, when the app was last open (a timestamp the app stored),
// the last kept conversation's title, the count of owner-asked memory
// notes, and the model's real readiness. Nothing is invented, and no
// clause appears without its fact. Voice per docs/VOICE.md: measured,
// full stops, never an exclamation mark.
//
// This text is the app speaking for Athena from known facts. It is not
// model output, and the UI must not present it as a Qwen reply.

export const LAST_SEEN_KEY = "athena.lastSeenAt";
export const RETURN_AFTER_MS = 6 * 60 * 60 * 1000;
const LONG_AWAY_MS = 3 * 24 * 60 * 60 * 1000;

export function partOfDay(hour) {
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) throw new Error("hour must be 0-23");
  if (hour < 5) return "night";
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  if (hour < 22) return "evening";
  return "night";
}

const SALUTE = Object.freeze({
  morning: "Good morning.",
  afternoon: "Good afternoon.",
  evening: "Good evening.",
  night: "The hour is late.",
});

const clipTitle = title => {
  const flat = String(title ?? "").replace(/\s+/g, " ").trim();
  return flat.length > 48 ? flat.slice(0, 47).trimEnd() + "…" : flat;
};

/**
 * @param {object} facts
 * @param {Date} facts.now
 * @param {Date|null} [facts.lastSeenAt]
 * @param {string|null} [facts.lastTitle]  title of the newest kept conversation
 * @param {number} [facts.memoryCount]
 * @param {string} [facts.modelState]      native status state
 * @param {boolean} [facts.open]           a button offers the chat she left with a question
 * @param {string|null} [facts.ownerName]  only from an owner-asked memory note
 * @returns {{line:string, detail:string, part:string, returning:boolean}}
 */
export function greetingPlan(facts) {
  const now = facts?.now;
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) throw new Error("now must be a Date");
  const part = partOfDay(now.getHours());
  const last = facts.lastSeenAt instanceof Date && !Number.isNaN(facts.lastSeenAt.getTime())
    ? facts.lastSeenAt : null;
  const away = last ? now - last : null;
  const returning = away !== null && away >= RETURN_AFTER_MS;
  const name = typeof facts.ownerName === "string" && /^[\p{L}][\p{L} '.-]{0,30}$/u.test(facts.ownerName.trim())
    ? facts.ownerName.trim() : null;

  let line = SALUTE[part];
  if (name) line = line.replace(/\.$/, `, ${name}.`);
  if (returning) line += away >= LONG_AWAY_MS ? " It has been some days." : " Welcome back.";

  // One sentence, the most useful one: the home screen stays calm.
  const title = clipTitle(facts.lastTitle), count = Number.isInteger(facts.memoryCount) && facts.memoryCount > 0 ? facts.memoryCount : 0;
  const detail = facts.modelState === "starting" ? "I am still waking up. You can ask already."
    : facts.modelState === "missing" ? "My brain is not on this device yet. One download wakes me."
    : facts.modelState === "arriving" ? "My brain is on its way. I wake when it is here."
    : facts.modelState === "error" ? "My model could not start. The note above the message box says why."
    : facts.open ? ""   // the button under it names the chat
    : title && title !== "New conversation" ? `Last time we were on “${title}”.`
    : count ? `I am keeping ${count} ${count === 1 ? "note" : "notes"} you asked me to remember.`
    : facts.modelState === "ready" ? "Ask, and I will answer from this device alone." : "";
  return { line, detail, part, returning };
}

/** Owner name, only from a note like "My name is Kyle." */
export function ownerNameFromNotes(notes) {
  for (let i = (notes?.length ?? 0) - 1; i >= 0; i--) {
    const m = String(notes[i]?.text ?? "").match(/^(?:my name is|call me|i am called)\s+([\p{L}][\p{L}'.-]{0,30}(?:\s[\p{L}][\p{L}'.-]{0,30})?)\.?$/iu);
    if (m) return m[1].replace(/\.$/, "");
  }
  return null;
}

export function loadLastSeen(storage = deviceStorage()) {
  try {
    const raw = storage?.getItem(LAST_SEEN_KEY);
    const d = raw ? new Date(raw) : null;
    return d && !Number.isNaN(d.getTime()) ? d : null;
  } catch { return null; }
}

export function saveLastSeen(now, storage = deviceStorage()) {
  try { storage.setItem(LAST_SEEN_KEY, now.toISOString()); return true; } catch { return false; }
}

/** The owner's local moment for the system prompt (persona.rs caps it). */
export function momentLabel(now) {
  const day = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    .format(now).replace(/[^A-Za-z0-9 ,]/g, "");
  return `${day}, ${partOfDay(now.getHours())}`.slice(0, 64);
}
