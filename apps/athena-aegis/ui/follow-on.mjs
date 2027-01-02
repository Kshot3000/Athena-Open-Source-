/**
 * FOLLOW-ON-1: the second sentence. "Set a timer for 10 minutes for the pasta",
 * and then "and 5 minutes for the sauce". "What reminders do I have", and then
 * "cancel both". Every tool reads a whole order well, but a short one that
 * leans on her last answer matched no rule, went to her model, and the model
 * has no timers, reminders or notes: it could only promise.
 *
 * This turns such a sentence into the whole order, in the words the tools read
 * already, and she says back what she did. Pure logic, no DOM, no model and
 * nothing stored. Null whenever the words can stand for something else.
 */
import { RegExp } from "./kept-pattern.mjs";
import { dueLabel, isKind } from "./athena-reminders.mjs";
import { flat, stems } from "./list-words.mjs";
import { notesWith } from "./note-find.mjs";
import { SPAN, spanMs } from "./reminder-times.mjs";
import { lengthOf } from "./timer-words.mjs";

const LEAD = /^(?:(?:hey|hi|ok|okay|oh|so|and|also|then|now|wait|um+|uh+)[, ]+)*(?:athena[,:]? +)?(?:(?:can|could|would|will) you )?(?:please )?(?:also )?/i;
const TAIL = /(?:,? (?:please|for me|thanks|thank you|too|as well|also))+$/i;
const whole = source => new RegExp(`^(?:${source})$`, "i");
const THE = "(?:the |my |some |our )?", THING = "([a-z][\\w' -]{1,40}?)";
const SIZE = "((?:about |around )?(?:\\d[\\w:. -]*?|(?:an? |one |two |three |four |five |six |seven |eight |nine |ten |twelve |fifteen |twenty |thirty |forty |half )[\\w -]*?)(?: ?(?:seconds?|secs?|minutes?|mins?|hours?|hrs?)))";
const NEW = "(?:(?:set|start|add|make|give me|do|put on) )?(?:me )?(?:(?:another|a second|a third|one more|an extra|a new|a different)(?: one| timer)?,? |one (?=for ))?";

const ONE_MORE = whole(`${NEW}(?:for )?${SIZE}(?: timer)?(?: for| on) ${THE}${THING}`);
const THING_THEN = whole(`${NEW}(?:for |the )${THE}${THING},?(?: for| at)? ${SIZE}`);
const PLAIN_MORE = whole(`(?:(?:set|start|make|give me|do) )?(?:me )?(?:(?:another|a second|one more|a new)(?:(?: one| timer)(?: for|,)?| for)|one for) ${SIZE}`);
const LEFT_ON = whole(`how (?:long|much (?:more )?(?:time|longer)|many (?:more )?minutes)(?: is| are|'s| does| do)?(?: there)?(?: left| to go| remaining)?(?: on| for| until| till| in| before)? ${THE}${THING}(?: (?:has|have|is|are|got))?(?: left| to go| done| ready| need)?|how(?:'s| is| are) ${THE}${THING}(?: (?:doing|coming(?: along)?|going|looking))|when(?:'s| is| are| will)? ${THE}${THING}(?: be)? (?:done|ready|finished)|(?:is|are) ${THE}${THING} (?:done|ready|finished)(?: yet)?`);
const MORE_FOR = whole(`(add|give|put|take)(?: another| an extra)? (${SPAN})(?: more| extra| off)? (to|on|onto|for|off|from) ${THE}${THING}`), GIVE_MORE = whole(`give ${THE}${THING} (?:another |an extra )?(${SPAN})(?: more| extra| longer)?`);
const DO_TO = whole(`(stop|cancel|pause|resume|restart|end|kill|turn off|delete|clear) ${THE}${THING}(?: one)?`);
const NTH = whole("(stop|cancel|pause|resume|restart|end|kill|turn off|delete) the (first|second|third|last|other|new|newest|longest|shortest)(?: one| timer)?");
const ORDER = { first: 0, second: 1, third: 2 };

/** The one timer that is called this, by whole words. */
function timerCalled(name, timers) {
  const asked = stems(name); if (!asked.length || /\btimers?\b|^(?:it|that|this|them|all|both|everything|one)\b/i.test(name)) return null;
  const hits = timers.filter(r => { const own = stems(r.text.replace(/^your /i, "").replace(/ timer$/i, "")); return own.length && asked.every(word => own.includes(word)); });
  return hits.length === 1 ? hits[0] : null;
}
const nameOf = timer => timer.text.replace(/^your /i, "").replace(/ ?timer$/i, "");
const order = (size, name = "") => { const length = lengthOf(size); return length && `set a timer for ${length}${name ? ` for the ${name}` : ""}`; };

/** What is said while timers run. `just`: her last answer was about a timer. */
function aboutTimers(text, timers, just) {
  if (!timers.length) return null;
  let m;
  if (just) {
    if ((m = PLAIN_MORE.exec(text))) return order(m[1]);
    if ((m = ONE_MORE.exec(text))) { if (/^(?:me|it|that|this|now|later)$/i.test(m[2])) return null; const there = /\b(?:another|more|extra)\b/i.test(text) ? null : timerCalled(m[2], timers); return there ? null : order(m[1], m[2]); }
    if ((m = THING_THEN.exec(text))) return order(m[2], m[1]);
  }
  if ((m = LEFT_ON.exec(text))) { const name = m.slice(1).find(Boolean), hit = timerCalled(name, timers); return hit && `how much time is left on the ${nameOf(hit)} timer`; }
  if ((m = MORE_FOR.exec(text))) { const hit = timerCalled(m[4], timers), less = /^take$/i.test(m[1]); return hit && less === /^(?:off|from)$/i.test(m[3]) ? `${less ? "take" : "add"} ${m[2]} ${less ? "off" : "to"} the ${nameOf(hit)} timer` : null; }
  if ((m = GIVE_MORE.exec(text))) { const hit = timerCalled(m[1], timers); return hit && `add ${m[2]} to the ${nameOf(hit)} timer`; }
  if (just && (m = NTH.exec(text))) {
    const said = m[2].toLowerCase(), set = [...timers].sort((a, b) => Date.parse(a.set) - Date.parse(b.set)), due = [...timers].sort((a, b) => Date.parse(a.due) - Date.parse(b.due));
    const hit = said === "other" ? null : said === "shortest" ? due[0] : said === "longest" ? due.at(-1) : said in ORDER ? set[ORDER[said]] : set.at(-1);
    return !hit ? null : !/^(?:pause|resume|restart)$/i.test(m[1]) ? { drop: [hit.id] } : nameOf(hit) ? `${m[1].toLowerCase()} the ${nameOf(hit)} timer` : null;
  }
  if ((m = DO_TO.exec(text))) { const hit = timerCalled(m[2], timers), verb = /^(?:pause|resume|restart)$/i.test(m[1]) ? m[1].toLowerCase() : "cancel"; return hit && `${verb} the ${nameOf(hit)} timer`; }
  return null;
}

const REMIND = "(?:(?:set|add|make) (?:me )?(?:another|a second|one more)(?: one| reminder)?|remind me(?: again)?)";
const AFTER = new RegExp(`^${REMIND}(?: (?:to|about) (.{2,120}?))?,? (?:(an?|${SPAN}|half an hour|an hour) (?:(later|earlier)|(after|before) (?:that|it|then|that one))|(at the same time|then too|right after(?: that)?))(?: (?:to|about) (.{2,120}))?$`, "i");
const SAME_DAY = new RegExp(`^${REMIND} (?:(that|the same) (?:day|morning|afternoon|evening|night)|the (?:day|night) (after)(?: that)?|the next (day)) (at .{1,14}?|)(?: ?(?:to|about) (.{2,120}))$`, "i");
const BEFORE_IT = new RegExp(`^(?:remind|tell|warn) me (?:again )?(?:about (?:it|that) )?(?:(${SPAN}|half an hour) (?:before|ahead|early|earlier)|the (day|night|evening) before)(?:hand)?(?: (?:it|that))?$`, "i");
const BOTH = /^(?:cancel|delete|remove|clear|drop|stop|get rid of) (?:both|all|all (?:of )?(?:them|those)|both (?:of )?(?:them|those)|them all|everything|(?:all )?(?:two|three|four|five)(?: of them)?)$/i;
const WHAT_TIME = /^(?:(?:at |for )?(?:what|which) (?:time|day|date)|when)(?: is| was|'s)? (?:it|that|this|that one)(?: (?:for|at|on|set for|again))*$|^when (?:does|will|do) (?:it|that|this) (?:go off|ring|end|finish)$/i;
const NEXT = /^(?:what(?:'s| is) (?:next|the next one|coming up(?: next)?|after that)|and next|what(?:'s| is) my next one)$/i;
const TURN_OFF = /^(?:turn|switch|shut) (?:it|that|them) off$|^(?:turn|switch|shut) off (?:it|that)$/i;

/**
 * FOLLOW-ROUTINE-1: "and the recycling every other Tuesday", "and on Thursdays
 * too", right after a reminder that repeats. An hour that is not said is the
 * one of the reminder before.
 */
const WEEKDAY = "(?:mon|tues|wednes|thurs|fri|satur|sun)days?", DAYS = `(?:(?:every|each) )?${WEEKDAY}(?:(?:,? and |, )(?:(?:every|each) )?${WEEKDAY})*`;
const EVERY = "(?:every (?:other |second |single )?(?:day|week|month|morning|evening|night|weekday|weekend|(?:mon|tues|wednes|thurs|fri|satur|sun)day)|(?:on )?(?:(?:mon|tues|wednes|thurs|fri|satur|sun)days|weekdays|weekends)|daily|weekly|once a (?:week|month|day))";
const AND = /^(?:(?:ok|okay|oh|yes|great|thanks|thank you)[, ]+)*(?:and|also|plus|then)\b/i, MORE_DAYS = new RegExp(`^(?:the same |same (?:thing )?|it |that )?(?:on )?(${DAYS})$`, "i"), HOUR = /\bat (?:\d|noon|midnight)|\b\d{1,2}(?::\d\d)? ?[ap]\.?m\b|\b(?:morning|evening|night|noon)\b/i;
const MORE_THING = new RegExp(`^(?:remind me )?(?:(?:to|about) )?(.{3,80}?,? ${EVERY}(?: .{1,40})?)$`, "i"), A_THING = /^(?:the|my|our|a|an|some|his|her|their) /i, NOT_THIS = /^(?:how|what|when|where|who|why|which|is|are|do|does|did|can|could|will|would|should|show|tell|i|we|it|he|she|they|cancel|stop|delete|remove|change|move|set|wake|give|add|put|alarm|timer)\b/i;
function moreOften(said, text, again) {
  if (!again?.text || !AND.test(flat(said))) return "";
  const at = again.times?.length === 1 ? ` at ${Math.floor(again.times[0] / 60) % 12 || 12}:${String(again.times[0] % 60).padStart(2, "0")} ${again.times[0] < 720 ? "am" : "pm"}` : "", days = MORE_DAYS.exec(text)?.[1];
  if (days) return `remind me every ${days.replace(/\b(?:every|each) /gi, "").replace(/days\b/gi, "day")}${at} to ${again.text}`;
  // "Recycling is every other week": the thing is the recycling.
  const thing = MORE_THING.exec(text)?.[1]?.replace(new RegExp(` (?:is|are|goes? out|comes?|(?:is|are|gets?) picked up)(?=,? ${EVERY})`, "i"), ""); if (!thing || NOT_THIS.test(thing)) return "";
  return `remind me ${A_THING.test(thing) ? "about" : "to"} ${thing}${HOUR.test(thing) ? "" : at}`;
}

/** @param {{ open: object[], lately: object|null, just: object|null, routine: boolean }} on */
function aboutReminders(text, { open, lately, just, routine }, now) {
  // One that repeats leaves no single reminder behind for "it".
  if (routine && TURN_OFF.test(text)) return "cancel the routine";
  if (!lately) return null;
  let m;
  const plain = open.filter(r => !isKind(r, "timer")), timers = open.filter(r => isKind(r, "timer"));
  if (BOTH.test(text) && ["set", "moved", "listed", "which", "paused", "dropped"].includes(lately.kind)) {
    // "Both" is two: what she just listed, or the only two of that kind.
    const about = open.filter(r => lately.ids?.includes(r.id)), kind = (about.length || lately.rows?.length) && [...about, ...lately.rows ?? []].every(r => isKind(r, "timer")) ? timers : plain, rows = about.length > 1 ? about : kind;
    const said = /\b(both|two|three|four|five)\b/i.exec(text)?.[1].toLowerCase(), count = { both: 2, two: 2, three: 3, four: 4, five: 5 }[said];
    if (rows.length > 1 && (!count || count === rows.length)) return { drop: rows.map(r => r.id) };
    // Told to end two of three, she never picks them herself.
    if (count && rows.length) return { say: rows.length === 1 ? `There is only one: ${rows[0].text}. Say “cancel it” and it goes.` : `There are ${rows.length}: ${rows.map(r => r.text).join("; ")}. Tell me which ones, or say “cancel all of them”.` };
  }
  if (lately.kind === "dropped" && !open.length && BOTH.test(text)) return { say: "Nothing is left to cancel." };
  if (NEXT.test(text)) return "when is my next reminder";
  if (!just) return null;
  if (TURN_OFF.test(text)) return "cancel it";
  if (WHAT_TIME.test(text)) return { say: isKind(just, "timer") ? `It goes off ${dueLabel(new Date(just.due), now)}.` : `${dueLabel(new Date(just.due), now).replace(/^./, first => first.toUpperCase())}: ${just.text}.` };
  if (isKind(just, "timer")) return null;
  const due = new Date(just.due);
  if ((m = AFTER.exec(text))) {
    const [, first, amount, way, side, same, last] = m, what = flat(last ?? first ?? "");
    if (first && last || amount && !spanMs(/^half an hour$/i.test(amount) ? "30 minutes" : amount)) return null;
    const by = same ? 0 : spanMs(/^half an hour$/i.test(amount) ? "30 minutes" : amount) * (/^earlier$/i.test(way ?? "") || /^before$/i.test(side ?? "") ? -1 : 1);
    if (what || by && /^remind me again\b/i.test(text)) return `remind me ${dueLabel(new Date(+due + by), now)} to ${what || just.text}`;
  }
  if ((m = SAME_DAY.exec(text))) {
    const day = new Date(due.getFullYear(), due.getMonth(), due.getDate() + (m[2] || m[3] ? 1 : 0), due.getHours(), due.getMinutes()), label = dueLabel(day, now);
    return `remind me ${m[4] ? label.replace(/ at .*$/, ` ${m[4]}`) : label} to ${m[5]}`;
  }
  // "And remind me the day before too": the reminder itself is the thing it comes before, at its own hour.
  // "Start studying (chem midterm, Thursday, January 14)": there the day before is the exam's, and told-dates.mjs knows it.
  if (!/\((?:[^()]{2,80}, )?(?:sun|mon|tues|wednes|thurs|fri|satur)day, [^()]+\)$/i.test(just.text) && (m = BEFORE_IT.exec(text))) {
    const days = m[2] ? 1 : 0, by = days ? 0 : spanMs(/^half an hour$/i.test(m[1]) ? "30 minutes" : m[1]), at = days ? new Date(due.getFullYear(), due.getMonth(), due.getDate() - 1, /night|evening/i.test(m[2]) ? 19 : due.getHours(), /night|evening/i.test(m[2]) ? 0 : due.getMinutes()) : new Date(+due - by);
    if (!days && !by) return null;
    const when = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }).format(due).replace(/\u202f/g, " ");
    return at - now < 60_000 ? { say: `That reminder is for ${dueLabel(due, now)}, so the time before it has gone by already. Tell me another one, such as “remind me in 10 minutes”.` } : { action: "set", text: `${just.text} (${when})`, due: at, reason: null };
  }
  return null;
}

const TOLD = /^what (?:did|have) i (?:tell|told|say|said)(?: to)? you about (.{2,60})$|^what do you (?:know|remember|have)(?: written down)? about (.{2,60})$/i;
const CHANGE = /^(?:change|update|set|make) (?:the |my |our )?(.{3,60}?) to (.{1,80})$/i;
/** What stands before "is" in a note: "Jake's shoe size". */
const subject = text => /^(.{2,80}?) (?:is|are|was|were)(?::)? \S/i.exec(flat(text))?.[1] ?? "";
const sameWords = (a, b) => { const x = stems(a), y = stems(b); return x.length > 1 && x.length === y.length && x.every(word => y.includes(word)); };
function aboutNotes(text, notes) {
  if (!notes.length) return null;
  let m = TOLD.exec(text);
  if (m) { const about = m[1] ?? m[2]; return /^(?:me|us|myself|yourself|you|it|that|this)$/i.test(about) || !notesWith(notes, about).length ? null : `find my notes about ${about}`; }
  m = CHANGE.exec(text);
  // Only for the very thing a note is about, so that "change the dentist to 10" stays with the calendar.
  if (m && notes.filter(note => sameWords(subject(note.text), m[1])).length === 1) return `change my note about ${m[1]} to: ${m[2]}`;
  return null;
}

/**
 * The whole order for a sentence that leans on what went before:
 * a string for the readers in app.js, `{ drop: ids }` for reminders that go,
 * `{ say }` for an answer, a reminder command, or null.
 * @param {string} said
 * @param {{ open?: object[], lately?: object|null, just?: object|null, routine?: boolean, again?: { text: string, times: number[] }|null, notes?: object[] }} on
 *   `open` are the reminders and timers she holds, `lately` what her last answer
 *   about them was, `just` the one it named, `notes` what she was told to keep
 */
export function followOn(said, { open = [], lately = null, just = null, routine = false, again = null, notes = [] } = {}, now = new Date()) {
  const text = flat(said).replace(/[’]/g, "'").replace(/[?.!\s]+$/, "").replace(LEAD, "").replace(TAIL, "").replace(/\b(\d{1,3}|an?|one|two|three|five|ten) (?:more|extra) (seconds?|minutes?|mins?|hours?)$/i, "$1 $2 more");
  if (!text || text.length > 200) return null;
  const timers = open.filter(r => isKind(r, "timer")), rang = lately?.told?.some(r => isKind(r, "timer"));
  const lastTimer = !!rang || !!lately?.ids?.some(id => timers.some(r => r.id === id)) || lately?.kind === "timers";
  return moreOften(said, text, again) || aboutTimers(text, timers, lastTimer) || aboutReminders(text, { open, lately, just, routine }, now) || aboutNotes(text, notes) || null;
}
