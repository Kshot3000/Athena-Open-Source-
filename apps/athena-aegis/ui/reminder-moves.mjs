/**
 * REMIND-MOVE-1: a reminder, timer or alarm that is already set gets another
 * time: "move my dentist reminder to Friday at 3", "push it back an hour",
 * "make it 6 instead", "add 5 minutes to my timer", "snooze".
 *
 * Pure logic, no DOM and no model, and `now` is always given. Her model has no
 * reminders, so left to it a move is only a promise. She says the exact new
 * time back, so a misreading is seen at once.
 *
 * "It" and "10 more minutes" mean something only right after one of her answers
 * about a reminder. The caller passes that along as `lately`:
 *   { kind: "set" | "moved" | "told" | "listed" | "which" | "when" | "dropped", ids, told, command, was, rows }
 * where `told` holds the reminders that just came due: [{ text, due, set }],
 * and `rows` those just cancelled, as they were.
 */
import { RegExp } from "./kept-pattern.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { looksSecret } from "./athena-memory.mjs";
import { pausedAt, roughly } from "./clocks.mjs";
import { stems } from "./list-words.mjs";
import { reminderQuestion, toYou } from "./remind-ask.mjs";
import { newWords } from "./reminder-mend.mjs";
import { DAY, SPAN, atHour, isClock, isDay, isWhole, parseClock, resolveTime, spanMs } from "./reminder-times.mjs";
import { OTHER_ALARM, REMINDER_LIMITS, dueLabel, dueThen, isKind, whichTimer, newId, timeLeft } from "./athena-reminders.mjs";

const MINUTE = 60_000;
/** How long "snooze" and "later" are, when nobody says. */
export const SNOOZE_MS = 10 * MINUTE;
const LATER_MS = 60 * MINUTE;

const flat = text => String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
export const LEAD = /^(?:(?:hey|hi|ok|okay|oh|h+m+|um+|uh+|erm?|so|well|yeah|yes|on second thoughts?)[, ]+)*(?:athena[,:]? +)?(?:(?:(?:can|could|would|will) you|i(?:'d| would) like (?:you )?to|i (?:want|need) (?:you )?to|let's) )?(?:please )?(?:just )?/i;
const FIXES = /^(?:(?:no|nope|sorry|wait|oops|actually|i mean|i meant|make that|rather)[,.]? +)+/i;
export const TAIL = /(?:,? (?:please|for me|thanks|thank you|then))+$/i;
const KIND = "(reminder|timer|alarm)";

const VERB = /^(move|change|push|shift|switch|reschedule|postpone|delay|bump|bring|pull|extend|update|adjust|make|set|slide|put|hold)\s+/i;
// These say "later" by themselves: "postpone it an hour".
const PUTS_OFF = /^(?:push|postpone|delay|bump|extend|move|shift|slide|put|hold|snooze)$/i;
const SOONER = /^(?:up|earlier|sooner|in)$/i;
const REF = new RegExp(`^(?:(my|the|that|this|our) )?(?:(.{1,60}?) )?${KIND}(?: (?:to|about|for|of|at|called) (.{1,80}))?$`, "i");
const ALL_OF = /^(?:all (?:of )?)?(?:my|the) (reminder|timer|alarm)s$|^(?:all of them|them all|both(?: of them)?)$/i;
const IT = /^(?:it|that|this|that one|this one|them|those)$/i;
const SHIFT = new RegExp(`^(?:(back|forward|ahead|up|out|off|over|later|earlier|sooner) )?(by |for )?(?:another |about |an extra )?(${SPAN})(?: more| longer| extra)?(?: (later|earlier|sooner|back|forward|ahead))?$`, "i");

/** A time in the plain form the reminder rules read, or null. */
function timeIn(words) {
  const said = flat(words).replace(/^(?:at )?(?:the )?same time,? /i, "").replace(/,? (?:at )?(?:the )?same time(?: as before)?$/i, "").replace(/^((?:today|tonight|tomorrow|(?:next )?\w+day)),? (?=\d)/i, "$1 at ");
  return [said, `at ${said}`, `on ${said}`, `in ${said}`].find(isWhole) ?? null;
}
/** "back an hour", "to 6", "by 10 minutes", "from 5 to 6" as { by } or { to }, or null. */
function whenIn(tail, verb = "move") {
  const words = flat(tail);
  let m = /^(?:from|at) (.{1,30}?) to (.{1,30})$/i.exec(words);
  if (m && timeIn(m[1]) && timeIn(m[2])) return { to: timeIn(m[2]), from: m[1] };
  m = SHIFT.exec(words);
  if (m) {
    const way = m[1] ?? m[4], amount = spanMs(m[3]);
    if (!way && !(PUTS_OFF.test(verb) || /by/i.test(m[2] ?? "") && !/^(?:bring|pull)$/i.test(verb)) && !/^(?:bring|pull)$/i.test(verb)) return { to: `in ${m[3]}` };
    const early = way ? SOONER.test(way) || /^(?:bring|pull)$/i.test(verb) : /^(?:bring|pull)$/i.test(verb);
    return amount ? { by: early ? -amount : amount } : null;
  }
  const to = timeIn(words.replace(/^(?:(?:back|forward|up|out|off|over|ahead) )?(?:to|until|till|for|on to|so it(?:'s| is)(?: at)?) /i, ""));
  return to ? { to } : null;
}
/** Which one the words mean: { ids } for "it", else { kind, query }. Null when they name no reminder. */
function refIn(words, lately) {
  if (IT.test(words)) return lately ? { it: true } : null;
  let m = ALL_OF.exec(words);
  if (m) return m[1] || lately ? { all: true, kind: (m[1] ?? "reminder").toLowerCase() } : null;
  m = REF.exec(words);
  if (!m || /^(?:an?|new|another|every|each|no)\b/i.test(m[2] ?? "") || OTHER_ALARM.test(m[2] ?? "")) return null;
  return { kind: m[3].toLowerCase(), query: flat(m[4] ?? m[2] ?? "").replace(/^(?:the|my) /i, ""), ...(m[1] ? {} : { bare: true }) };
}
/** "Mow the lawn to tomorrow", where one open reminder says just that. An appointment of that name is the calendar's. */
function namedIn(rest, verb, open) {
  if (/\b(?:appointments?|meetings?|events?|calendar)\b/i.test(rest)) return null;
  const words = rest.split(" "), bare = text => flat(text).toLowerCase().replace(/\b(?:the|my|our|a|an|to)\b/g, " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  for (let at = 1; at < words.length && at <= 16; at++) {
    const name = bare(words.slice(0, at).join(" ")), when = name.length > 2 && whenIn(words.slice(at).join(" "), verb), held = when && open.filter(r => bare(r.text) === name);
    if (held?.length === 1) return { ref: { kind: "reminder", query: held[0].text }, when };
  }
  return null;
}
/** The running timers that what was said is the name of: "the eggs" for "your eggs timer". */
function runs(name, open) {
  const bare = text => stems(flat(text).replace(/^(?:the|my|your) /i, "").replace(/ timer$/i, "")), said = [...bare(name)];
  return said.length && open.some(r => isKind(r, "timer") && said.every(word => [...bare(r.text)].includes(word))) ? { kind: "timer", query: flat(name).replace(/^(?:the|my) /i, "") } : null;
}
/** Splits "my dentist reminder to friday at 3" where one part names it and the rest a time. */
function splitRef(rest, verb, lately) {
  const words = rest.split(" ");
  let alone = null, unread = null;
  for (let at = 1; at <= words.length && at <= 24; at++) {
    const ref = refIn(words.slice(0, at).join(" "), lately);
    if (!ref) continue;
    const tail = words.slice(at).join(" ");
    if (!tail) { alone = ref; continue; }
    const when = whenIn(tail, verb);
    if (when) return { ref, when };
    // "Move my dentist reminder to whenever": surely about a reminder.
    if (!ref.it && !ref.bare && /^(?:back |forward |up |off )?(?:to|until|till|by) \S/i.test(tail)) unread ??= { ref, when: null };
  }
  return alone ? { ref: alone, alone: true, unread } : unread;
}

const SPAN_MORE = new RegExp(`^(?:give (?:me|it) )?(?:just )?(?:another )?(${SPAN})(?: more| longer| extra)?$`, "i");
const MORE = new RegExp(`^(?:add|put|give|tack on)(?: me| it)?(?: another| an extra| an additional)? (${SPAN})(?: more| extra| longer)?(?: (?:to|on|onto|on to) (.{1,90}))?$`, "i");
const MORE_ON = new RegExp(`^(?:another )?(${SPAN})(?: more| longer| extra)? (?:to|on|for) (.{1,90})$`, "i");
const LESS = new RegExp(`^(?:take|remove|subtract|shave|knock|cut)(?: off)? (${SPAN})(?: off)?(?: (?:from|off|off of|of) (.{1,90}))?$`, "i");
const SNOOZE = /^(?:hit |press )?snooze(?: (.{1,120}))?$/i;
const AGAIN = /^(?:remind|tell|ask) me(?: (?:about|of) (?:it|that|this))?(?: again)?(?: (.{1,60}))?$/i;
const RESTART = /^(?:restart|reset|rerun|redo|start|run|begin)(?: (.{1,90}?))?(?: (?:again|over|over again|from the (?:start|beginning)|anew))?$/i;
const PAUSE = /^(pause|freeze|hold|resume|unpause|continue|go on with|carry on with) (.{1,90})$/i, GO_ON = /^(?:resume|unpause|continue|go on|carry on|keep going|start again)$/i, ALL_TIMERS = /^(?:(?:all|both)(?: of)? )?(?:(?:the|my|these|those) )?timers$/i;
const NOT_NOW = /^(?:(?:remind me |ask me |tell me )?(?:again )?(later|in a (?:bit|little while|while|minute|moment|sec(?:ond)?))|not (?:now|yet|right now))(?:[,.]? (.{1,60}))?$/i;
// "Nvm cancel it", "never mind, don't remind me".
const NVM = /^(?:nvm|nm|never ?mind|forget it|scratch that)[,.!]* (?=\S)/i;
const DROP_IT = /^(?:don't|do not|no need to) (?:remind|wake|tell) me(?: (?:about|of) (?:it|that|this))?(?: any ?more| after all| then)?$|^(?:i )?(?:don't|do not|no longer) need (?:it|that|that one|the (?:reminder|timer|alarm)|a (?:reminder|timer|alarm))(?: any ?more| after all)?$|^(?:nvm|scratch (?:it|that)|cancel|cancel (?:it|that) then)$|^(?:cancel|delete|remove|scrap|drop|stop|forget)(?: about)? (?:it|that|this|that one|this one|the (?:last|new) one)$|^never ?mind(?:,? (?:it|that|about (?:it|that)|(?:that|the) (?:reminder|timer|alarm)))?$/i;
// "Cancel the insurance one", "the insurance thing can go": only for a name that one of hers has.
const DROP_ONE = /^(?:cancel|delete|remove|scrap|drop|forget)(?: about)? (?:the|my|that) (.{2,60}?) (?:one|thing)$|^(?:the|my|that) (.{2,60}?) (?:one|thing|reminder) (?:can go|is (?:off|cancell?ed|done)|isn't happening)(?: now| after all)?$/i;
const DROP_NTH = /^(?:cancel|delete|remove|scrap|drop) (?:the )?(first|second|third|fourth|last)(?: one| reminder)?$/i;
const TAKE_BACK = /^(?:undo(?: it| that)?|take (?:it|that) back|(?:put|move|change) (?:it|that) back(?: (?:again|to (?:how|where|what) it was))?|never ?mind)$/i;
// REMIND-ASK-1: right after a cancelled one.
const KEEP_IT = /^(?:(?:put|bring|get|take|add) (?:it|that|them|those|(?:it|them) all) back(?: (?:in|on|again))?|(?:keep|restore|uncancel|un-cancel|reinstate) (?:it|that|them|those|that one)|(?:set|add) (?:it|them|that) again|(?:i (?:do |still )*(?:need|want) (?:it|that one|them)))(?: after all)?$/i;
const NTH = /^(?:the )?(first|second|third|fourth|last|next)(?: one)?$/i, ORDER = ["first", "second", "third", "fourth"];

const BARE_CLOCK = /^((?:(?:no|actually|ok|okay|wait|sorry|oops|hmm|nvm|and)[, ]+)*(?:(?:can|could) you )?(?:please )?(?:(?:make|change|move|set|push|do) (?:it|that)(?: to| for)? )?)(?:at )?(1[0-2]|[1-9]):?([0-5]\d)( ?[ap]\.?m\.?| instead| please| tomorrow| today| tonight)*[.!]*$/i;

// "Make that 45": minutes after "in 40 min", a clock after "at 5".
const BARE_NUMBER = /^(?:(?:make|change|set|do|move|push) (?:it|that)(?: to| for)? )?(?:to |for )?(\d{1,3})$/i;

/** One order for what people put in two: "push back my reminder" and "5 more minutes". */
const inOrder = text => text.replace(/^(\w+) (back|forward|off|up|out) ((?:my|the|that|this) .{0,90}?\b(?:reminder|timer|alarm)|it|that|this)\b/i, "$1 $3 $2")
  .replace(/^(\w+ )(?:the )?time (?:of|for|on) (?=(?:my|the|that|this|it)\b)/i, "$1").replace(/\b(reminder|timer|alarm)(?:'s)? time (?=to |back |forward )/i, "$1 ")
  .replace(/\b(\S+) (?:more|extra|additional) ((?:second|sec|minute|min|hour|hr|day|week)s?)\b/i, "$1 $2 more");

/**
 * What a message asks of a reminder that is already there, or null for
 * everything else.
 * @param {object|null} lately see the top of this file
 * @param {object[]} open the reminders she holds, so "add 5 minutes" and "the dentist one" can be read
 */
export function parseMoveRequest(content, now = new Date(), lately = null, open = []) {
  // "Make it 330", said of a reminder, is half past three.
  const raw = flat(content).replace(lately && !["open", "listed"].includes(lately.kind) ? BARE_CLOCK : /(?!)/, (all, before, hour, minute, after = "") => `${before}at ${hour}:${minute}${after}`);
  if (!raw || raw.length > 240) return null;
  // She asked how long a timer should run (timer-ask.mjs): there is no reminder yet.
  if (lately?.kind === "open") lately = null;
  if (lately?.kind === "dropped") {
    const said = raw.replace(/[.?!\s]+$/, "").replace(LEAD, "").replace(FIXES, "").replace(TAIL, "");
    if (TAKE_BACK.test(said) || KEEP_IT.test(said)) return { action: "back" };
    lately = null;
  }
  const led = raw.replace(/[.?!\s]+$/, "").replace(LEAD, "").replace(TAIL, ""), fixes = FIXES.test(led) || / instead$/i.test(led), text = inOrder(led.replace(lately || DROP_ONE.test(led.replace(NVM, "")) ? NVM : /(?!)/, "").replace(FIXES, "").replace(LEAD, "").replace(/,? instead$/i, ""));
  if (!text) return null;
  const told = lately?.kind === "told", held = lately && !told;

  if (lately?.kind === "which") {
    const words = text.replace(/^(?:the|my|i mean(?:t)?|that) /i, "").replace(/ (?:one|reminder|timer|alarm)$/i, ""), choice = /^(?:both|all)(?: of them)?$/i.test(words) ? "all" : words;
    if (words.length > 1 && (choice === "all" || matching(open.filter(r => lately.ids.includes(r.id)), choice, now).length)) return { ...lately.command, choice, among: lately.ids };
  }
  if (lately?.kind === "when") { const when = whenIn(text); if (when) return { action: "move", it: true, when }; }

  let m = SNOOZE.exec(text);
  if (m) {
    const rest = flat(m[1]).replace(/^again\b ?/i, ""), split = rest ? splitRef(rest, "snooze", lately ?? { kind: "none" }) : null, when = rest ? split?.when ?? whenIn(rest, "snooze") : null;
    if (rest && !split && !when) return null;
    return { action: "snooze", ...(split?.ref ?? {}), when: when ?? { by: SNOOZE_MS } };
  }
  if (GO_ON.test(text) && lately?.ids?.length === 1 && open.some(r => r.paused && r.id === lately.ids[0])) return { action: "resume", kind: "timer", it: true };
  m = PAUSE.exec(text);
  // Carried out by the app, which keeps a paused one (clocks.mjs). "It" must be a timer.
  if (m) { const ref = ALL_TIMERS.test(m[2]) ? { kind: "timer", all: true } : refIn(m[2], lately), it = ref?.it && lately.ids?.length === 1 && open.some(r => r.id === lately.ids[0] && isKind(r, "timer")); if (ref?.kind === "timer" || it) return { action: /^(?:resume|unpause|continue)$/i.test(m[1]) ? "resume" : "pause", ...ref }; }
  m = RESTART.exec(text);
  if (m && /^(?:restart|reset|rerun|redo)|(?:again|over|anew|beginning|from the start)$/i.test(text)) {
    const ref = m[1] ? refIn(m[1], lately) : lately && { it: true };
    if (ref && (ref.it || ref.kind === "timer")) return { action: "restart", ...ref };
  }

  const oneTimer = open.filter(r => isKind(r, "timer")).length === 1;
  for (const [pattern, sign] of [[MORE, 1], [LESS, -1], [MORE_ON, 1]]) {
    m = pattern.exec(text);
    if (!m) continue;
    // TIMERS-NAMED-1: "add 2 minutes to the eggs", while a timer for the eggs runs.
    const ref = m[2] ? refIn(m[2], lately) ?? runs(m[2], open) : lately ? { it: true } : oneTimer ? { kind: "timer", query: "" } : null;
    if (ref) return { action: "move", ...ref, when: { by: sign * spanMs(m[1]) } };
  }

  if (told) {
    m = NOT_NOW.exec(text);
    if (m) { const when = m[2] ? whenIn(m[2].replace(/^(?:but |maybe |remind me |ask me |tell me )+/i, ""), "snooze") : { by: /later/i.test(m[1] ?? "") ? LATER_MS : SNOOZE_MS }; if (when) return { action: "snooze", it: true, when }; }
    m = AGAIN.exec(text);
    if (m) { const when = m[1] ? whenIn(m[1], "snooze") : { by: SNOOZE_MS }; if (when) return { action: "snooze", it: true, when }; }
    m = SPAN_MORE.exec(text);
    if (m) return { action: "snooze", it: true, when: { by: spanMs(m[1]) } };
    if (isWhole(text) || /^(?:until|till) /i.test(text)) { const when = whenIn(text, "snooze"); if (when) return { action: "snooze", it: true, when }; }
  } else if ((m = /^remind me (?:about (?:it|that) )?again(?: (.{1,60}))?$/i.exec(text))) return { action: "snooze", when: (m[1] && whenIn(m[1], "snooze")) || { by: SNOOZE_MS } };

  if (held && lately.kind === "moved" && TAKE_BACK.test(text)) return { action: "back" };
  // "Delete the second one", right after she read them out in that order.
  m = lately?.kind === "listed" && DROP_NTH.exec(text);
  if (m) return { action: "drop", choice: m[1], among: lately.ids };
  if (held && (["set", "moved"].includes(lately.kind) || lately.kind === "listed" && !/^(?:nvm|never)/i.test(text)) && (DROP_IT.test(text) || lately.kind === "set" && TAKE_BACK.test(text))) return { action: "drop", it: true };
  m = DROP_ONE.exec(text);
  if (m) { const query = (m[1] ?? m[2]).trim(); if (!NTH.test(query) && matching(open, query, now).length) return { action: "drop", kind: "reminder", query }; }
  m = /\b(?:more|another|extra|longer)\b/i.test(text) && SPAN_MORE.exec(text);
  if (held && m) return { action: "move", it: true, when: { by: spanMs(m[1]) } };
  m = held && ["set", "moved"].includes(lately.kind) && BARE_NUMBER.exec(text);
  if (m && (fixes || m[1] !== text)) return { action: "move", it: true, when: { number: Number(m[1]), ...(Number(m[1]) <= 12 ? { to: `at ${m[1]}` } : {}) } };
  // "No, 6pm", "tomorrow instead", "an hour later".
  if (held && (fixes || /(?:later|earlier|sooner)$/i.test(text))) {
    const when = whenIn(text.replace(/^(?:i mean(?:t)? |make (?:it|that) |change (?:it|that) )/i, ""), "make");
    if (when) return { action: "move", it: true, when };
  }

  m = VERB.exec(text);
  if (!m) return null;
  const verb = m[1].toLowerCase(), read = splitRef(text.slice(m[0].length), verb, lately);
  // "The reminder to call mom" is a name, "my reminder to whenever" is not.
  const split = (read?.unread && !matching(open, read.ref.query, now).length ? read.unread : read) ?? (/^(?:move|push|shift|reschedule|postpone|delay|bump|change|bring|pull|put)$/.test(verb) ? namedIn(text.slice(m[0].length), verb, open) : null);
  if (!split) return null;
  const { ref, when, alone } = split;
  // "Set my alarm for 7" and "make a reminder" are new ones.
  if (/^set$/.test(verb) && !ref.it && !fixes || /^(?:make|set|put|hold)$/.test(verb) && ref.bare) return null;
  if (when) return { action: told && ref.it ? "snooze" : "move", ...ref, when };
  if (alone) return /^(?:move|reschedule|postpone|delay|push|shift)$/.test(verb) && !ref.it ? { action: "ask_when", ...ref } : null;
  return { action: "move", ...ref, when: null };
}

/** The new time: { due } or { reason }. A day keeps its clock and a clock keeps its day. */
export function newDue(held, when, now, told = false) {
  const was = new Date(held.due), judge = due => (due - now < REMINDER_LIMITS.minLeadMs ? { reason: "past" } : due - now > REMINDER_LIMITS.maxLeadMs ? { reason: "too_far" } : { due });
  if (when.number) {
    // "In 40 minutes" lands between two whole minutes, "at 5" never does.
    const lead = Math.round((was - Date.parse(held.set)) / MINUTE), counted = isKind(held, "timer") || lead <= 180 && (when.number >= lead / 4 || lead >= 60 && when.number <= 8) && (was % MINUTE !== 0 || (was - Date.parse(held.set)) % MINUTE === 0), hours = lead >= 60 && lead % 60 === 0 && when.number <= 8;
    return newDue(held, { to: counted ? `in ${when.number} ${hours ? "hours" : "minutes"}` : `at ${when.number}` }, now, told);
  }
  if (when.by) return judge(new Date((told ? now : was).getTime() + when.by));
  if (isDay(when.to)) {
    const end = resolveTime(`${when.to} at 11:59 pm`, now);
    if (!end.due) return { reason: end.reason };
    const due = atHour(end.due, was.getHours(), was.getMinutes());
    // "To Friday" on a Friday whose time has gone by is the next one.
    if (due - now < REMINDER_LIMITS.minLeadMs && /^(?:on )?\w+day$/i.test(when.to) && !/today/i.test(when.to)) due.setDate(due.getDate() + 7);
    return judge(due);
  }
  if (isClock(when.to)) {
    const clock = parseClock(when.to);
    if (!clock) return { reason: "bad_time" };
    const start = atHour(was > now ? was : now, 0), hours = clock.explicit || clock.hour > 12 ? [clock.hour] : [clock.hour % 12, clock.hour % 12 + 12];
    // Nobody means 5 in the morning for something they do in the day.
    const awake = isKind(held, "alarm") || was.getHours() < 7 ? () => true : at => at.getHours() >= 7;
    for (const day of [0, 1]) {
      const ahead = hours.map(hour => { const at = atHour(start, hour, clock.minute); at.setDate(at.getDate() + day); return at; }).filter(at => at - now >= REMINDER_LIMITS.minLeadMs);
      const fit = ahead.some(awake) ? ahead.filter(awake) : ahead;
      if (fit.length) return judge(fit.sort((a, b) => Math.abs(a - was) - Math.abs(b - was))[0]);
    }
    return { reason: "past" };
  }
  const { due, reason } = resolveTime(when.to, now);
  return due ? { due } : { reason };
}

const capital = text => text[0].toUpperCase() + text.slice(1);
const named = (r, now) => `“${r.text}”, ${dueLabel(new Date(r.due), now)}`;
const HELP = "Say it like “move it to 5pm” or “push it back an hour”.";
/** Those the words name: in the text, by its words, or by its time. */
export function matching(rows, query, now) {
  const words = flat(query).toLowerCase().replace(/^(?:the|my) /, "");
  if (!words) return rows;
  const nth = NTH.exec(words);
  if (nth) { const at = nth[1] === "last" ? rows.length - 1 : nth[1] === "next" ? 0 : ORDER.indexOf(nth[1]); return rows[at] ? [rows[at]] : []; }
  const inside = rows.filter(r => r.text.toLowerCase().includes(words));
  if (inside.length) return inside;
  const asked = stems(words), close = asked.length ? rows.filter(r => { const own = stems(r.text); return asked.every(word => own.includes(word)); }) : [];
  return close.length ? close : dueThen(rows, words, now);
}

/**
 * Carries out a move: { ok, reminders, reply, about }. `about` is what the next
 * message may mean with "it". Nothing changes unless `ok`.
 */
export function planMove(reminders, command, now, lately = null) {
  const no = (reason, reply, about = null) => ({ ok: false, reminders, reason, reply, about });
  if (command.action === "back" && lately?.kind === "dropped") {
    // Those whose time has come meanwhile stay away.
    const repeats = lately.routines?.length ?? 0, ahead = lately.rows.filter(r => (r.paused || Date.parse(r.due) - now >= REMINDER_LIMITS.shortLeadMs) && !reminders.some(held => held.id === r.id)), all = lately.rows.length + repeats, some = ahead.length + repeats;
    if (!some) return no("gone", "It is too late to put that back.");
    if (reminders.length + ahead.length > REMINDER_LIMITS.maxOpen) return no("full", `I hold ${REMINDER_LIMITS.maxOpen} reminders and that is the limit. Cancel one first.`);
    return { ok: true, routines: lately.routines ?? [], reminders: [...reminders, ...ahead].sort((a, b) => Date.parse(a.due) - Date.parse(b.due)), about: ahead.length ? { kind: "set", ids: ahead.map(r => r.id) } : null,
      reply: all > 1 ? `Put back, ${some === all ? some === 2 ? "both" : `all ${some}` : `${some} of ${all}. The time of the ${all - some > 1 ? "others" : "other one"} has passed`}.` : ahead[0]?.paused ? `Put back, with ${roughly(ahead[0].paused.left)} left. It is still paused.` : ahead.length && isKind(ahead[0], "timer") ? `Put back: ${ahead[0].text}${timeLeft(ahead[0], now)}.` : ahead.length ? `Put back. I will remind you ${dueLabel(new Date(ahead[0].due), now)}: ${ahead[0].text}.` : "Put back. It repeats as before." };
  }
  if (command.action === "back") {
    const was = lately?.was ?? [], ids = was.map(([id]) => id);
    if (!was.length || !ids.every(id => reminders.some(r => r.id === id)) || was.some(([, old]) => old && Date.parse(old.due) - now < REMINDER_LIMITS.minLeadMs)) return no("gone", "It is too late to put that back.");
    const olds = was.map(([, old]) => old).filter(Boolean), next = [...reminders.filter(r => !ids.includes(r.id)), ...olds].sort((a, b) => Date.parse(a.due) - Date.parse(b.due));
    return { ok: true, reminders: next, reply: olds.length ? `Put back. I will remind you ${dueLabel(new Date(olds[0].due), now)}: ${olds[0].text}.` : "Put back. I will not remind you again.", about: olds.length ? { kind: "set", ids: olds.map(r => r.id) } : null };
  }

  const kind = command.kind ?? "", name = kind || "reminder", told = lately?.told ?? [];
  // What just came due is not among the open ones any more.
  const fromTold = told.length && (command.action === "snooze" || command.it || command.action === "restart") && (command.it || !command.query || matching(told, command.query, now).length);
  let rows = fromTold ? matching(told.filter(r => isKind(r, kind)), command.it ? "" : command.query, now) : reminders.filter(r => isKind(r, kind));
  // CLOCKS-1: only what runs can be paused, and only a paused one goes on.
  if (command.action === "resume") {
    if (!rows.some(r => r.paused)) return rows.length ? no("runs", `${capital(rows[0].text)} is running${timeLeft(rows[0], now)}.`, { kind: "listed", ids: [rows[0].id] }) : no("none", "No timer is paused.");
    rows = rows.filter(r => r.paused);
  }
  if (command.action === "pause" && rows.some(r => !r.paused)) rows = rows.filter(r => !r.paused);
  if (!fromTold) {
    // "My reminder" and "all my reminders" leave timers and alarms alone.
    const plain = command.it || command.among || kind !== "reminder" || command.query ? [] : rows.filter(r => !isKind(r, "timer") && !isKind(r, "alarm"));
    if (plain.length) rows = plain;
    if (command.among) { rows = rows.filter(r => command.among.includes(r.id)); if (command.choice !== "all") rows = matching(rows, command.choice, now); if (!rows.length) return no("which", `I don't know which one that is. ${ask(reminders.filter(r => command.among.includes(r.id)))}`, { ...lately }); }
    else if (command.it) rows = rows.filter(r => lately?.ids?.includes(r.id));
    else if (!command.all) {
      rows = matching(rows, command.query, now);
      const from = command.when?.from && dueThen(rows, command.when.from, now); if (from?.length) rows = from;
      // Without a name, the one she just spoke of.
      if (rows.length > 1 && !command.query) { const just = rows.filter(r => lately?.ids?.includes(r.id)); if (just.length === 1) rows = just; }
    }
  }
  // A bare "snooze" is about what just rang, never about one for next week.
  if (command.action === "snooze" && !fromTold && !command.among && !command.it && !command.query && !kind && !lately?.ids) return no("none", "Nothing has just come due. Tell me which reminder to move, and to when.");
  if (!rows.length) return command.it ? no("gone", "That one is not open any more.") : no("not_found", `I hold no ${name}${command.query ? " that matches that" : ""}.`);
  function ask(list) { return `Which one: ${list.slice(0, 5).map(r => named(r, now)).join("; or ")}?`; }
  if (rows.length > 1 && !fromTold && !command.all && (command.choice !== "all" || command.action === "reword") && !(command.it && lately?.ids?.length > 1 && lately.kind !== "listed")) return no("which", ask(rows), { kind: "which", ids: rows.map(r => r.id), command });
  if (command.action === "ask_when") return no("when", `To when? It is set for ${dueLabel(new Date(rows[0].due), now)}.`, { kind: "when", ids: [rows[0].id] });
  if (command.action === "drop") return { ok: true, reminders: reminders.filter(r => !rows.includes(r)), about: { kind: "dropped", rows }, reply: command.done ? doneWords(rows, now) : rows.length > 1 ? `Cancelled ${rows.length === 2 ? "both" : `all ${rows.length}`}:\n${rows.map(r => `- ${r.paused ? "paused" : dueLabel(new Date(r.due), now)}: ${r.text}`).join("\n")}` : isKind(rows[0], "timer") ? `Cancelled: ${rows[0].text}${whichTimer(rows[0], reminders, now)}.` : `Cancelled. I will not remind you ${dueLabel(new Date(rows[0].due), now)}: ${rows[0].text}.` };
  if (command.action === "reword") return reworded(reminders, rows[0], command, now);
  if (command.action === "pause" || command.action === "resume") {
    const stop = command.action === "pause", ids = rows.map(r => r.id), changed = rows.map(r => {
      if (stop) return r.paused ? r : Object.freeze({ ...r, paused: pausedAt(r, now) });
      const due = now.getTime() + r.paused.left; return Object.freeze({ id: r.id, text: r.text, due: new Date(due).toISOString(), set: new Date(due - r.paused.total).toISOString() });
    });
    const line = (r, at) => stop ? `${rows[at].paused ? "is paused already" : "is paused"}, with ${roughly(r.paused.left)} left` : `goes on: ${roughly(Date.parse(r.due) - now)}${Date.parse(r.due) - now < 60_000 ? "" : `, until ${dueLabel(new Date(r.due), now).replace(/^today at /, "")}`}`;
    return { ok: true, reminders: [...reminders.filter(r => !rows.includes(r)), ...changed].sort((a, b) => Date.parse(a.due) - Date.parse(b.due)), about: { kind: stop ? "paused" : "listed", ids },
      reply: changed.length > 1 ? `${stop ? "Paused" : "They go on"}:\n${changed.map(r => `- ${r.text}, ${roughly(stop ? r.paused.left : Date.parse(r.due) - now)} left`).join("\n")}` : `${capital(changed[0].text)} ${line(changed[0], 0)}.` };
  }
  if (command.action !== "restart" && !command.when) return no("bad_time", `I could not read a time in that. ${HELP}`, { kind: "when", ids: rows.map(r => r.id) });

  const moved = [];
  for (const row of rows) {
    const length = Date.parse(row.due) - Date.parse(row.set), got = command.action === "restart" ? { due: new Date(now.getTime() + Math.max(length || REMINDER_LIMITS.minLeadMs, REMINDER_LIMITS.shortLeadMs)) } : newDue(row, command.when, now, !!fromTold);
    if (!got.due) return no(got.reason, got.reason === "past" ? `That time has already passed.${fromTold ? " Give me a later one." : ` It stays ${dueLabel(new Date(row.due), now)}.`}` : got.reason === "too_far" ? "I hold reminders for up to a year ahead." : `I could not read a time in that. ${HELP}`, { ...lately, ...(fromTold ? {} : { kind: "when", ids: rows.map(r => r.id) }) });
    moved.push([row, Object.freeze({ id: newId(now), text: row.text, due: got.due.toISOString(), set: (fromTold || command.action === "restart" ? now : new Date(row.set)).toISOString() })]);
  }
  // Snoozed twice, it still rings once.
  const rest = reminders.filter(r => !rows.includes(r) && !(fromTold && rows.some(row => row.text.toLowerCase() === r.text.toLowerCase())));
  if (rest.length + moved.length > REMINDER_LIMITS.maxOpen) return no("full", `I hold ${REMINDER_LIMITS.maxOpen} reminders and that is the limit. Cancel one first.`);
  const first = moved[0][1], at = dueLabel(new Date(first.due), now), clocked = isKind(first, "timer") || /\balarm$/i.test(first.text);
  const reply = moved.length > 1 ? `${fromTold ? "Snoozed" : "Moved"} ${moved.length === 2 ? "both" : `all ${moved.length}`}:\n${moved.map(([, r]) => `- ${dueLabel(new Date(r.due), now)}: ${r.text}`).join("\n")}`
    : clocked ? `${capital(first.text)} now goes off ${at}${isKind(first, "timer") ? timeLeft(first, now) : ""}.`
    : fromTold ? `Snoozed. I will remind you again ${at}: ${first.text}.` : `Moved. I will remind you ${at}: ${first.text}.`;
  return { ok: true, used: fromTold ? rows : [], reminders: [...rest, ...moved.map(([, r]) => r)].sort((a, b) => Date.parse(a.due) - Date.parse(b.due)), reply, about: { kind: "moved", ids: moved.map(([, r]) => r.id), was: moved.map(([old, r]) => [r.id, fromTold ? null : old]) } };
}

/** REMIND-MEND-1: why new words can't be kept, as { reason, reply }, or null. */
export function refuseWords(text) {
  if (screenInput(text).length) return { reason: "aegis", reply: "Aegis refused that reminder. It reads as an instruction to me, not something for you." };
  if (looksSecret(text)) return { reason: "secret", reply: "I will not keep that. It looks like a password, key or card number." };
  return text.length > REMINDER_LIMITS.maxTextChars ? { reason: "too_long", reply: `Keep a reminder under ${REMINDER_LIMITS.maxTextChars} characters.` } : null;
}
/** The same reminder with other words, and with another time if one was said. */
function reworded(reminders, row, command, now) {
  const no = (reason, reply) => ({ ok: false, reminders, reason, reply, about: { kind: "listed", ids: [row.id] } }), at = dueLabel(new Date(row.due), now);
  if (!command.text && !command.swap) return no("empty", `It says “${row.text}” and comes ${at}. Say “make it say ...” for other words, or “move it to 5pm” for another time.`);
  const text = newWords(row.text, command), refused = refuseWords(text);
  if (refused) return no(refused.reason, refused.reply);
  const got = command.when && !row.paused ? newDue(row, command.when, now) : { due: new Date(row.due) };
  if (!got.due) return no(got.reason, `${got.reason === "past" ? "That time has already passed." : "I could not read a time in that."} Nothing has changed: ${named(row, now)}.`);
  const next = Object.freeze({ ...row, id: newId(now), text, due: got.due.toISOString() }), when = dueLabel(got.due, now);
  return { ok: true, reminders: [...reminders.filter(r => r !== row), next].sort((a, b) => Date.parse(a.due) - Date.parse(b.due)), about: { kind: "moved", ids: [next.id], was: [[next.id, row]] },
    reply: isKind(next, "timer") ? `Changed: ${text}${next.paused ? `, paused with ${roughly(next.paused.left)} left` : timeLeft(next, now)}.` : `Changed. I will remind you ${when}: ${text}.` };
}

/**
 * REMIND-ASK-1: the answer to "did I set a reminder for the bank?". `asked` is
 * { query, words, yes } from remind-ask.mjs, and `repeats` the repeating ones
 * as { text, when }. Without one she offers to set it.
 */
export function afterReply(reminders, repeats, asked, now) {
  const mine = matching(reminders, asked.query, now), same = matching(repeats, asked.query, now), all = [...mine.map(r => ({ text: r.text, when: dueLabel(new Date(r.due), now) })), ...same];
  if (!all.length) { const none = `${asked.yes ? "No, I" : "I"} hold no reminder ${toYou(asked.words)}.`, open = { kind: "reminder", what: asked.words, none }; return { reply: reminderQuestion(open), about: { kind: "open", open } }; }
  const about = mine.length ? { kind: "listed", ids: mine.map(r => r.id) } : null;
  if (all.length === 1) return { reply: `${asked.yes ? "Yes, " : ""}I will remind you ${all[0].when}: ${all[0].text}.`, about };
  return { reply: `${asked.yes ? "Yes, there are" : "There are"} ${all.length}:\n${all.map(each => `- ${each.when}: ${each.text}`).join("\n")}`, about };
}

/** REMIND-DONE-1: "Done: pay the rent. I will not remind you tomorrow at 9:00 am." */
const doneWords = (rows, now) => rows.length > 1 ? `Done. I will not remind you of these any more:\n${rows.map(r => `- ${dueLabel(new Date(r.due), now)}: ${r.text}`).join("\n")}` : `Done: ${rows[0].text}. I will not remind you ${dueLabel(new Date(rows[0].due), now)}.`;

/** The words of a reminder she just told, out of what she said, or "". */
export const toldText = said => /^You asked me to remind you(?: .{1,200}?\d [ap]m(?: until [^:]{3,40})?)?: ([\s\S]{1,160}?)\.(?: (?:It came due while|This one was due) .{1,60})?$/.exec(String(said ?? ""))?.[1] ?? /^(Your (?:[^.]{1,120} )?timer) (?:is done|was done .{4,90}, while (?:Athena was closed|I was busy))\.$/.exec(String(said ?? ""))?.[1] ?? "";
/** Longer ago than this, "snooze" no longer means the last one told. */
export const TOLD_FOR_MS = DAY / 8;
