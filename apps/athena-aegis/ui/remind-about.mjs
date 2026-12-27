/**
 * REMIND-ABOUT-1: "Dinner is at 6, remind me at 5." The thing to be reminded
 * of stands before "remind me", and after it there is only the time. A
 * reminder command begins with "remind me", so this one went to her model,
 * which has no reminders and answered with advice about dinner.
 *
 * Pure logic: it reads the two halves and hands back the same command the
 * reminder parser gives, for the same door (handleReminderCommand). It says
 * null whenever the words before could be something else: a question, another
 * errand of the app, or a sentence that only runs on into "remind me" ("she
 * always forgets to remind me at 5", "songs remind me of you").
 */
import { parseReminderCommand } from "./athena-reminders.mjs";
import { resolveTime } from "./reminder-times.mjs";

const HEAD = "(?:(?:hey|ok|okay|so|oh|athena)[, ]+)*", JOIN = "((?:(?:and|so|then|please|pls|can you|could you|would you|will you)[, ]+)*)";
const SHAPE = new RegExp(`^${HEAD}(.{2,140}?)([,.;:!]*)\\s+${JOIN}(remind me\\b.{0,80})$`, "i");
/** Words for her that are not a thing to be reminded of. */
const ASKS = /^(?:can|could|will|would|do|does|did|is|are|was|were|what|what's|when|where|who|how|why|should|if|please|don't|do not|never|thanks|thank you)\b/i;
/** The sentence only runs on: "she always forgets to remind me", "you should remind me", "he'd remind me". */
const RUNS_ON = /(?:\b(?:to|not|never|don't|didn't|doesn't|won't|will|would|should|could|can|must|always|usually|who|that|which|they|he|she|you|i|we|or|but|just|please|let|lets|let's|things|songs|photos|pictures|smells|places|people|kids)|'d|'ll)$/i;
/** Without a comma or a joining word, only a sentence with a clock or a doing word in it is a thing on its own. */
const STANDS = /\d|\b(?:is|are|was|starts?|begins?|opens?|closes?|leaves?|arrives?|ends?|due|lands?|comes?)\b|'s\b/i;
const CLOCK = /\b(?:at|@|by|around)\s?(\d{1,2})(?::(\d{2}))?\s?(am|pm|a\.m\.|p\.m\.)?(?=$|[\s,.])|\b(\d{1,2})(?::(\d{2}))?\s?(am|pm|a\.m\.|p\.m\.)(?=$|[\s,.])|\b(noon|midnight)\b/i;
const DAY = /\b(tomorrow|today|tonight|(?:next |this )?(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/i;
const OPENERS = /^(?:(?:i|we)(?:'ve| have|'ve got| have got| got) (?:an? |to )?|(?:i|we) (?:need|ought|want) to |(?:i|we) (?:must|should|gotta) |there(?:'s| is) (?:an? )?|it(?:'s| is) (?=\w))/i;
const IT = /^(?:about )?(?:it|that|this)$/i;

/** "My meeting is at 4, remind me ...": { lead, what, tail }, or null when the first half is no thing of its own. */
export function headOf(said) {
  const m = SHAPE.exec(said), lead = m?.[1].trim(); if (!m || ASKS.test(lead) || RUNS_ON.test(lead) || !m[2] && !m[3] && !STANDS.test(lead)) return null;
  return { lead, tail: m[4], what: lead.replace(OPENERS, "").replace(/[\s,;:.]+$/, "").trim() };
}

/** When the thing before happens, as far as its words say: a Date, or null. */
function happens(lead, now) {
  const clock = CLOCK.exec(lead); if (!clock) return null;
  const day = DAY.exec(lead)?.[1] ?? "", hour = clock[7] ?? `${clock[1] ?? clock[4]}${clock[2] ?? clock[5] ? `:${clock[2] ?? clock[5]}` : ""}${clock[3] ?? clock[6] ? ` ${clock[3] ?? clock[6]}` : ""}`;
  const found = resolveTime(`${day ? `${day} ` : ""}at ${hour}`, now);
  return found.reason === "ok" && found.due ? new Date(found.due) : null;
}

/**
 * { action: "set", text, due, reason } for the reminders, or null.
 * `taken(words)` says that the words before are an errand of the app's own (a timer, a note, a list).
 */
export function remindAbout(text, now = new Date(), { taken = () => false } = {}) {
  const typed = String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "");
  // "..., don't let me forget" asks for the same, and can only mean later.
  const said = typed.replace(/\s+((?:(?:and|so|please)[, ]+)*)(?:don't|do not) let me forget(?: (?:about )?(?:it|that|this))?$/i, " $1remind me"), later = said !== typed;
  // A message that is a reminder as it stands goes the usual way.
  if (!/\bremind me\b/i.test(said) || parseReminderCommand(said, now)) return null;
  const half = headOf(said); if (!half) return null;
  const { lead, tail, what } = half; if (/^remind me of\b/i.test(tail) || taken(lead) || what.length < 2) return null;
  if (/^remind me$/i.test(tail)) {
    // "I have to call the bank at 3, don't let me forget": the time stands with the thing.
    const whole = parseReminderCommand(`remind me to ${what}`, now);
    if (whole?.action !== "set" || whole.reason === "repeats") return null;
    if (whole.due || ["past", "too_soon", "too_far"].includes(whole.reason)) return whole;
    // "Sorry, remind me" asks her to say something again. "..., don't let me forget" with no time gets "tell me when".
    return later ? { action: "set", text: what, due: null, reason: ["which_day", "event"].includes(whole.reason) ? whole.reason : "no_time" } : null;
  }
  const own = parseReminderCommand(tail, now); if (own?.action !== "set" || own.reason === "repeats") return null;
  let command;
  if (own.reason === "no_text" || IT.test(own.text ?? "")) {
    // Only a time stands after "remind me": the thing is what was said before.
    const timed = own.reason === "no_text" ? parseReminderCommand(`${tail} to zzzz`, now) : own;
    if (timed?.action !== "set" || own.reason === "no_text" && timed.text !== "zzzz" || !timed.due && !["past", "too_soon", "too_far"].includes(timed.reason)) return null;
    command = { ...timed, text: what };
  } else {
    // "..., remind me at 5 to set the table": a short fact with a time in it goes along in brackets.
    if (own.reason !== "ok" || !own.due || what.length > 60 || !CLOCK.test(lead) && !DAY.test(lead)) return null;
    command = { ...own, text: `${own.text} (${what})` };
  }
  // "My flight is at 7 am tomorrow, remind me at 5": the five o'clock before the flight, not the next one.
  const bare = /^at (\d{1,2})(?::(\d{2}))?$/i.exec(command.phrase ?? ""), event = bare && happens(lead, now);
  if (event && event > now) {
    const gap = (((event.getHours() % 12) * 60 + event.getMinutes() - (Number(bare[1]) % 12) * 60 - Number(bare[2] ?? 0)) % 720 + 720) % 720;
    if (gap > 0 && gap <= 360) {
      const due = new Date(+event - gap * 60e3);
      command = due > now ? { ...command, due, reason: "ok" } : { ...command, due: null, reason: "past" };
    }
  }
  return command;
}
