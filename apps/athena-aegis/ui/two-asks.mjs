/**
 * TWO-ASKS-1: a reminder, timer, note or something for a list asked for beside
 * something else. "What's the weather today and remind me to take an umbrella
 * at 5pm."
 *
 * The model has no reminders, notes or lists of its own, so left to it that
 * reminder is only a promise. This takes such parts out of the message, in the
 * owner's own words, for the app to do first. Pure logic: it decides nothing
 * else, and each part goes through the owner's own door (sendMessage).
 *
 * When a sentence could also be read as one thing, it stays whole.
 */
import { RegExp } from "./kept-pattern.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { parseMemoryCommand } from "./athena-memory.mjs";
import { parseReminderCommand } from "./athena-reminders.mjs";
import { addThenRemind, beforeThing, beforesApart } from "./before-thing.mjs";
import { parseListRequest } from "./lists.mjs";
import { parseMoveRequest } from "./reminder-moves.mjs";
import { parseRoutineCommand } from "./routines.mjs";
import { SPAN, TIME } from "./reminder-times.mjs";
import { timersApart } from "./timer-words.mjs";
import { timesApart } from "./times-apart.mjs";
import { visitsApart } from "./visits-apart.mjs";

const JOIN = /[,.;!?]*\s+(?:and then|and also|and|then|also|plus)\s+|[.;!?]+\s+/gi;
const POLITE = "(?:(?:please|also|then|athena,?|can you|could you|would you|will you) )*";
/** Words that can only start a reminder, a timer, a note or something for a list. */
const KEEP = new RegExp(`^${POLITE}(?:remind me (?:(?:to|about|at|in|on|by|around|after|before|today|tonight|tomorrow|this|next|every|each)\\b|(?:${SPAN}|the (?:day|night)) before(?! (?:it|that|this|then|to)\\b)(?= \\w))|(?:notify|ping|alert|nudge|buzz|poke|prompt) me (?:to|about|at|in|on|by|around|after|before|today|tonight|tomorrow|this|next)|(?:tell me|let me know|give me (?:a |an )?(?:heads[ -]?up|shout|nudge|ping|buzz|poke|holler)) ${TIME}(?![\\w])|(?:set|start)(?: me)?(?: up)? (?:an? |my )?(?:[\\w'-]+[ -]){0,4}?(?:timer|alarm|reminder)|(?:move|push|shift|change|reschedule|postpone|delay|bring|extend|snooze|add|take|put) (?:(?!\\b(?:and|then)\\b)[^.;!?]){0,90}?\\b(?:reminder|timer|alarm)|snooze (?:for|until|till)|count ?down (?:from |for )?\\d|wake me|don't let me forget|remember that (?:my|i|i'm|we|our)|(?:add|put) (?:(?!\\b(?:to|on) (?:my|our|the)\\b)[^.;!?]){1,160}? (?:to|on) (?:my|our|the) (?:[\\w'-]+ ){0,4}?list)\\b`, "i");
const SETS = new RegExp(`^${POLITE}(?:set|start)\\b`, "i");
/** "Set a timer for 10 minutes and an alarm for 7": the second one, without its "set". */
const ANOTHER = /^(?:an?|another|one more) (?:[\w'-]+[ -]){0,4}?(?:timer|alarm|reminder) (?:for|at|in|on)\b/i;
/** Words that turn back to her once a reminder or note is complete. */
const TELL = new RegExp(`^${POLITE}(?:tell|show|give|read) me\\b`, "i");
const QUESTION = new RegExp(`^${POLITE}(?:what's|how's|who's|(?:what|why|who|how|when|where) (?:is|are|was|were|do|does|did))\\b`, "i");
// These run on: "remind me at 5 to check who's coming and what's for dinner".
const OPEN_ENDED = new RegExp(`^${POLITE}(?:remember that|don't let me forget|remind me (?!to |about ))`, "i");
// "If it rains, ..." hangs on something, and "translate ..." is about words.
const WHOLE = new RegExp(`^${POLITE}(?:if|unless|once|after|before|whenever|as soon as|when (?:i|i'm|we|he|she|they|it|the|my)|translate|spell|say|repeat|how (?:do|would) (?:you|i) say)\\b|["“”]|\\b(?:saying|that says|which says)\\b`, "i");
const GREETING = /^(?:(?:hey|hi|hello|ok|okay|good (?:morning|afternoon|evening)|please|thanks|thank you|athena|there)[, ]*)+$/i;
const MAX_CHARS = 400;

const tidy = text => text.replace(/^[\s,]+|[\s,;.!]+$/g, "");
const reminder = (text, now) => { const said = parseReminderCommand(text, now); return said?.action === "set" ? said : null; };
/** She could do this now, as it stands. */
const complete = (text, now) => Boolean((beforeThing(text, [], now) ?? reminder(text, now))?.due) || Boolean(timesApart(text, now)) || parseRoutineCommand(text, now)?.kind === "say" || parseMemoryCommand(text)?.action === "remember" || parseListRequest(text)?.do === "add" || Boolean(parseMoveRequest(text, now)?.when);

/**
 * The parts of a message, the ones the app keeps first, or null to leave it as
 * it is. Everything else comes after them as one ask, and a reminder without a
 * time at the very end.
 */
export function splitAsks(content, now) {
  const text = String(content ?? "").trim().replace(/[’]/g, "'");
  if (!text || text.length > MAX_CHARS || /[\n\r]/.test(text) || WHOLE.test(text) || screenInput(text).length ) return null;
  // TIMER-WORDS-1: "set two timers, 5 and 10 minutes".
  const timers = timersApart(text); if (timers) return timers;
  // SEVERAL-TIMES-1: "remind me at 9 and at 5 to take my pills", once nothing else stands beside it.
  return addThenRemind(text, now) ?? asksApart(text, now) ?? beforesApart(text, now) ?? timesApart(text, now) ?? visitsApart(text);
}
function asksApart(text, now) {
  // "Every day at 8 tell me the news and the weather" is one routine. A reminder that repeats may have something else beside it.
  const routine = parseRoutineCommand(text, now); if (routine && routine.kind !== "say") return null;
  const pieces = [];
  let from = 0;
  for (const joint of text.matchAll(JOIN)) {
    const said = tidy(text.slice(from, joint.index)), before = pieces.length && ANOTHER.test(said) ? `set ${said}` : said, next = text.slice(joint.index + joint[0].length);
    if (!before) continue;
    const more = KEEP.test(next) || SETS.test(before) && ANOTHER.test(next), kept = KEEP.test(before), whole = kept && complete(before, now);
    // "Remind me to lock up and set an alarm at 5" is one reminder at 5.
    const asks = TELL.test(next) || QUESTION.test(next) && (!OPEN_ENDED.test(before) || /^[,.;!?]/.test(joint[0]) || text.endsWith("?"));
    if (kept ? !whole || !(more || asks) : !more) continue;
    pieces.push(joint[0].startsWith("?") ? `${before}?` : before);
    from = joint.index + joint[0].length;
  }
  if (!from) return null;
  const end = tidy(text.slice(from));
  pieces.push(SETS.test(pieces.at(-1)) && ANOTHER.test(end) ? `set ${end}` : end);
  const keeps = pieces.filter(piece => KEEP.test(piece)), rest = pieces.filter(piece => !KEEP.test(piece) && !GREETING.test(piece));
  // Without a time she asks for one, but only where it is surely a reminder.
  if (!keeps.every(piece => complete(piece, now) || new RegExp(`^${POLITE}remind me to `, "i").test(piece) && reminder(piece, now))) return null;
  // One that lacks its time or its day comes last, so her question about it is the last thing said.
  const ready = keeps.filter(piece => complete(piece, now) && !parseRoutineCommand(piece, now)?.reason), late = keeps.filter(piece => !ready.includes(piece));
  return [...ready.flatMap(piece => timesApart(piece, now) ?? [piece]), ...(rest.length ? [rest.join(" and then ")] : []), ...late];
}
