/**
 * REMIND-DONE-1: what is due on a day, what was missed, and crossing off a
 * reminder that is done before it rings.
 *
 * "What's due tomorrow", "mark pay the rent as done" and "I called mom" went to
 * her model, which holds no reminders: it could only say that it was done, and
 * the reminder rang all the same. Pure logic, no DOM and no model; `now` is
 * always given.
 */
import { RegExp } from "./kept-pattern.mjs";
import { spanIn } from "./calendar-talk.mjs";
import { clockWords, dayName, dayStart, plainTitle, timeWords, within } from "./calendar-source.mjs";
import { dueLabel, isKind } from "./athena-reminders.mjs";
import { capital, isPast, sameThing, stems } from "./list-words.mjs";
import { LEAD, TAIL, matching } from "./reminder-moves.mjs";

const DAY = 86_400_000;
const flat = text => String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const plain = text => flat(text).replace(/[?.!\s]+$/, "").replace(LEAD, "").replace(TAIL, "").replace(/^(?:tell me|show me|let me know|check) (?=(?:what|which|if|whether|is|do)\b)(?:(?:if|whether) )?/i, "");

// ── What is due ─────────────────────────────────────────────────
const DUE = /^(?:(?:what(?:'s| is| are| do (?:i|we) have)?|which|is|are|(?:is|are) there|do (?:i|we) have|have i got) ?)?(?:(?:all|still|else|any|anything|something|everything|things?|stuff|tasks?|that's|(?:coming )?up) ?)*\bdue\b(?: (?:for me|up))?(.*)$/i;
/** "What should I do tonight", "what do we do": her ideas, when nothing is planned, and the talk, when one is going on. "What do I have to do" is only ever about the plans. */
const WHAT_TO_DO = /^(?:(?:so|hey|ok|okay|and)[, ]+)?what(?: else)? (?:should|do) (?:i|we) do(?: (?:today|now|next|tonight|tomorrow|this|on|over|for|with)\b.*)?$/i;
export const asksWhatToDo = text => WHAT_TO_DO.test(String(text ?? "").trim().replace(/[?!. ]+$/, ""));
const TO_DO = /^what(?: else| all)? (?:do|should) (?:i|we)(?: still)?(?: need| have)?(?: to)? (?:do|get done) (.+)$/i, LEFT = /^(?:what(?:'s| is)|is (?:there )?(?:anything|something))(?: still)? left(?: for me)? (?:to do|to get done)(.*)$/i, PLANS = /^what(?:'s| is| are) my plans?(?: for| on)? (.+)$/i;
const ONLY = [
  /^(?:(?:what(?:'s| are| were)|show me|read me|read|list|check) )?(?:all )?(?:of )?my reminders(?: set| due)?(?: for| on)? (.+)$/i,
  /^(?:what|which|how many|any)(?: other)? reminders(?: do (?:i|we) have| have i got| are there| are)?(?: set| left| due| coming up)?(?: for| on)? (.+)$/i,
  /^(?:do i have|have i got|are there)(?: any| some)? reminders(?: set| left| due| coming up)?(?: for| on)? (.+)$/i,
];
const MISSED = [
  /^(?:did|have|has) (?:my|the|any)(?: other)? (?:reminder|alarm|timer)s? (?:go off|gone off|ring|rung|rang|come|sound)(?: (?:yet|already|today|this morning|last night|yesterday|on time))?$/i, /^(?:what (?:did|have) (?:i|we) miss(?:ed)?|(?:did|have) (?:i|we) miss(?:ed)? (?:anything|something)(?= ))(?: (?:today|yesterday|last night|while i was (?:away|gone|out|asleep)))?$/i,
  /^(?:did|have) (?:i|we) miss(?:ed)? (?:any|an|a|my)(?: of my)? (?:reminder|alarm|timer)s?(?: today| yesterday| last night| lately)?$/i,
  /^(?:(?:what|which) reminders? (?:did|have) i miss(?:ed)?(?: (?:today|yesterday|last night|this week|lately))?|(?:do i have )?(?:any )?(?:missed|overdue) reminders?|are there (?:any )?(?:missed|overdue) reminders?)$/i,
  /^(?:what(?:'s| is)|is anything|anything|do i have anything|(?:are |do i have )?any reminders|(?:what|which) reminders are)(?: that's)? overdue$/i,
];

/**
 * A question about what is due, or null.
 * @returns {{ do: "due", span: object } | { do: "reminders", span: object } | { do: "missed" } | null}
 */
export function parseDueAsk(content, now = new Date()) {
  const ask = plain(content); if (!ask || ask.length > 90 || /[?!;:]/.test(ask)) return null;
  if (MISSED.some(each => each.test(ask))) return { do: "missed" };
  let m;
  for (const each of ONLY) if ((m = each.exec(ask))) { const span = spanIn(m[1], now); if (span) return { do: "reminders", span }; }
  if ((m = DUE.exec(ask)) && ask.toLowerCase() !== "due") { const span = spanIn(m[1].trim() || "today", now); if (span) return { do: "due", span }; }
  if ((m = LEFT.exec(ask)) && m[1].trim() || (m = PLANS.exec(ask))) { const span = spanIn(m[1], now); if (span) return { do: "due", span }; }
  // "What do I have to do today" is read off the to-do list, which names the rest of the day too.
  if ((m = TO_DO.exec(ask)) && !/^(?:today|now|next)$/i.test(m[1])) { const span = spanIn(m[1], now); if (span) return { do: "due", span }; }
  return null;
}

/**
 * The reminders of that stretch, soonest first: those that come once and each
 * time of one that repeats. Timers count minutes, not days, so they stay out.
 * Over several days one that repeats is named once, with its days.
 * @param {{ text: string, times: Date[], when: string }[]} repeats
 */
export const dueRows = (reminders, repeats, span, now) => [
  ...reminders.filter(r => !r.paused && !isKind(r, "timer")).map(r => ({ id: r.id, text: r.text, due: new Date(r.due) })),
  ...repeats.flatMap(r => { const times = r.times.filter(due => due >= span.from && due < span.to), many = span.to - span.from > 2 * DAY && times.length > 1; return (many ? times.slice(0, 1) : times).map(due => ({ text: many ? `${r.text} (${r.when})` : r.text, due })); }),
].filter(r => r.due > now && r.due >= span.from && r.due < span.to).sort((a, b) => a.due - b.due);

// ── When one thing is ───────────────────────────────────────────
/** "When do I call the dentist", "what time am I taking out the trash". */
const WHEN_DO = /^(?:when|(?:at )?what (?:time|day))(?: (?:do|should|will|must) (?:i|we)(?: (?:have|need|want|got) to)?| (?:am i|are we)(?: (?:supposed|meant|going|due|planning) to)?|(?:'s| is) it time to) (.{3,60}?)(?: again| next)?$/i;
/** "When is trash day": the day is not on the calendar, but a reminder may say it. */
const TRASH = "trash|garbage|rubbish|recycling|bins?|recycling bins?|compost|yard waste", TRASH_DAY = new RegExp(`^(?:when|what day)(?:'s| is|s| are) (?:the |our |my )?(?:next )?(${TRASH})(?: (?:day|pick-?up|collection|night|due|picked up|collected|taken out))?(?: again| this week| next)?$`, "i");
/** "When is rent due": a reminder to pay it, or to take the book back, says it. */
const DUE_THING = /^when(?:'s| is| are) (?:the |our |my )?(.{2,40}?)(?: bill| payment)? due(?: again| next)?$/i, SETTLES = /\b(?:pay|return|bring back|take back|turn in|hand in|submit|send|renew|finish|due|bill)\b/i;
const NO_THING = /^(?:it|that|this|them|those|what|you|she|he|start|begin|leave|go|eat|sleep|wake up|get up|stop)$/i;
/**
 * The same question as one about the reminder that says it, or "" when no
 * reminder does: her model held none and made up a day.
 * @param {{ open?: object[], repeats?: { text: string }[] }} held
 */
export function whenOfThing(content, { open = [], repeats = [] } = {}) {
  const ask = plain(content), trash = TRASH_DAY.exec(ask), due = trash ? null : DUE_THING.exec(ask), words = trash?.[1] ?? due?.[1] ?? WHEN_DO.exec(ask)?.[1]; if (!words || NO_THING.test(words)) return "";
  const rows = [...open.filter(r => !isKind(r, "timer")), ...repeats].map(r => r.text).filter(text => !due || SETTLES.test(text)), holds = asked => { const all = stems(asked); return all.length ? rows.filter(text => { const own = stems(text); return all.every(word => own.includes(word)); }) : []; };
  // Trash and garbage are the same bin, recycling is another.
  let hits = holds(words); if (trash && !hits.length && !/recycl|compost|yard/i.test(words)) hits = ["trash", "garbage", "rubbish", "bin"].map(holds).find(found => found.length) ?? [];
  const each = [...new Set(hits)]; return each.length === 1 ? `when is my ${each[0]} reminder` : each.length ? `when is my ${words} reminder` : "";
}

const MOST = 20;
const things = n => (n === 1 ? "one thing" : `${n} things`);
/** Everything with an hour or a day, and then what else is on the to-do list. `events` is null when the calendar is closed. */
export function dueReply({ rows, events = null, todo = [], bills = [], span, now }) {
  const many = span.to - span.from > DAY + 2 * 3_600_000, on = day => (many ? `${capital(dayName(day, now).replace(/^on /, ""))}, ` : "");
  const entries = within(events ?? [], span.from, span.to).filter(e => e.end > now).map(e => ({ at: e.allDay ? new Date(Math.max(e.start, span.from)) : e.start, line: `${on(e.start < span.from ? span.from : e.start)}${e.allDay ? "all day" : timeWords(e)}: ${plainTitle(e.title)} (calendar)` }));
  const owed = bills.map(each => ({ at: each.at, line: `${each.late ? "Late" : capital(many ? dayName(each.at, now).replace(/^on /, "") : "today")}: ${plainTitle(each.name)}, ${each.cost} (bill)` }));
  const all = [...rows.map(r => ({ at: r.due, line: `${on(r.due)}${clockWords(r.due)}: ${r.text}` })), ...owed, ...entries].sort((a, b) => a.at - b.at);
  const lines = all.length ? [`You have ${things(all.length)} ${span.label}:`, ...all.slice(0, MOST).map(each => `- ${each.line}`)] : [`Nothing is due ${span.label}: no reminder${events ? " and nothing on your calendar" : ""}.`];
  if (all.length > MOST) lines.push(`And ${all.length - MOST} more.`);
  const head = lines.join("\n");
  todo = todo.filter(text => !rows.some(r => sameThing(r.text, text)));
  return todo.length ? `${head}\n\n${all.length ? "Also on" : "On"} your to-do list: ${todo.slice(0, 8).join("; ")}${todo.length > 8 ? `; and ${todo.length - 8} more` : ""}.` : head;
}
export function remindersReply(rows, span, now) {
  if (!rows.length) return `You have no reminders ${span.label}.`;
  return `You have ${rows.length === 1 ? "one reminder" : `${rows.length} reminders`} ${span.label}:\n${rows.slice(0, MOST).map(r => `- ${dueLabel(r.due, now)}: ${r.text}`).join("\n")}${rows.length > MOST ? `\nAnd ${rows.length - MOST} more.` : ""}`;
}
/** Nothing stays overdue: she tells it when its time comes, or as soon as she is open again. `told` is what she told lately. */
export function missedReply(told, now) {
  const recent = told.filter(r => now - r.at < DAY).sort((a, b) => a.at - b.at);
  if (!recent.length) return "Nothing is overdue, and no reminder came due in the last 24 hours.";
  return `Nothing is still waiting. In the last 24 hours I told you:\n${recent.slice(-MOST).map(r => `- ${dueLabel(r.at, now)}: ${r.text}${r.late ? " (it came due while Athena was closed)" : ""}`).join("\n")}`;
}

// ── What is done ────────────────────────────────────────────────
const MARK = /^(?:mark|set) (.+?) (?:as |off as |off )(?:done|finished|completed?|checked|ticked)(?: off)?$|^mark (.+?) (?:done|finished|complete)$/i, OFF = /^(?:check|tick|cross|strike|scratch) (?:off (.+)|(.+?) off)(?: (?:on|from|of) my (?:reminders|list))?$/i;
const SAID = /^(?:(?:i|we|i've|we've|i have|we have)(?: just| already| finally| now| also)* )?(\p{L}+)(?: (.+))?$/iu, OVER = /^(?:(?:i'm|i am|we're|we are) )?(?:all )?(?:done|finished) (?:with )?(.+)$|^(.+?) (?:is|are)(?: all| now| already)* (?:done|finished|taken care of)$/i;
const IT = /^(?:it|that|this|that one|this one)$/i, IT_DONE = /^(?:mark (?:it|that|this|that one) (?:as )?(?:done|finished|complete)|(?:check|tick|cross) (?:it|that|this|that one) off|(?:i|i've|i have)(?: just| already)* (?:did|done) (?:it|that|this|that one)(?: already| now| earlier)?|(?:it's|that's|it is|that is) (?:already )?done(?: already)?|already (?:done|did (?:it|that)))$/i;
const JUST_DONE = /^(?:(?:all|just|i'm|i am) )*(?:done|finished|did it|did that)$|^(?:i|we)(?: just)? did$/i;
const NAMED = /^(?:the |my )?(?:reminder (?:to|about|for) (?:the )?(.+)|(.+?) reminder)$/i, POINTS = /^(?:the )?(?:first|second|third|fourth|fifth|last|next|\d+(?:st|nd|rd|th)?|(?:step|item|number|task|box|one)s?(?: .{1,12})?|.{1,12} one|everything|all.*|them.*|those|these|both)$/i;

/**
 * What the owner says is done, or null.
 * - "Mark pay the rent as done": any reminder it names.
 * - "I paid the rent", in passing: only one that says exactly that and comes
 *   today or tomorrow, or a sentence of a talk would take one away.
 * - `miss`: surely an order, but nothing she holds has those words.
 * @param {{ now?: Date, open?: object[], repeats?: { text: string }[], lately?: object|null }} [held]
 *   `lately` is what her last answer about a reminder was about (reminder-moves.mjs)
 */
export function parseDoneAsk(content, { now = new Date(), open = [], repeats = [], lately = null } = {}) {
  const ask = plain(content); if (!ask || ask.length > 140 || /[?!;:]/.test(ask)) return null;
  if (IT_DONE.test(ask) || lately?.kind === "told" && JUST_DONE.test(ask)) {
    const told = lately?.kind === "told" ? lately.told.filter(r => !isKind(r, "timer")) : [];
    if (told.length) return { over: told.map(r => r.text) };
    return ["set", "moved", "listed"].includes(lately?.kind) && lately.ids?.length === 1 && open.some(r => lately.ids.includes(r.id) && !isKind(r, "timer")) ? { action: "drop", done: true, it: true } : null;
  }
  const ones = open.filter(r => !r.paused && !isKind(r, "timer"));
  let m = MARK.exec(ask) ?? OFF.exec(ask);
  if (m) {
    const said = flat(m[1] ?? m[2]), name = NAMED.exec(said), words = flat(name?.[1] ?? name?.[2] ?? said).replace(/^(?:the|my) (?=\S)/i, ""); if (IT.test(words) || POINTS.test(words)) return null;
    if (matching(ones, words, now).length) return { action: "drop", done: true, kind: "reminder", query: words };
    const again = matching(repeats, words, now); if (again.length) return { repeats: again[0] };
    const told = (lately?.told ?? []).filter(r => sameThing(r.text, words)); if (told.length) return { over: told.map(r => r.text) };
    return words.split(" ").length <= 6 ? { miss: words } : null;
  }
  m = OVER.exec(ask); const verb = m ? null : SAID.exec(ask);
  const words = m ? m[1] ?? m[2] : verb && isPast(verb[1]) ? flat(`${verb[1]} ${verb[2] ?? ""}`) : ""; if (!words) return null;
  const same = ones.filter(r => sameThing(r.text, words) && new Date(r.due) < dayStart(now, 2));
  return same.length === 1 ? { action: "drop", done: true, among: [same[0].id], choice: "all" } : null;
}

/** What she says when nothing has those words, or it is crossed off already. */
export function missReply(words, items = []) {
  const held = items.find(i => i.done && sameThing(i.text, words));
  return held ? `“${held.text}” is crossed off already.` : `“${capital(words)}” is not on any of your lists, and no reminder says it. I crossed nothing off.`;
}
/** The open thing on a list that these words may mean, when they alone were not enough. */
export const nearItem = (words, items) => { const asked = stems(words); return asked.length ? items.find(i => !i.done && asked.every(word => stems(i.text).includes(word))) : undefined; };

/**
 * A thing on a list and a reminder with the same words are one errand: "add
 * pay the rent tomorrow at 5pm to my to-do list" makes both. Crossed off, it no
 * longer rings, and put back among the open ones, it does again.
 * @param {{ items: () => object[], reminders: () => object[], keep: (list: object[], change: { off: object[], back: object[] }) => void, now?: () => Date }} host
 */
export function followLists({ items, reminders, keep, now = () => new Date() }) {
  // Only what changes from now on: what was crossed off long ago has no say.
  const crossed = new Set(items().filter(i => i.done).map(i => i.id)), parked = new Map();
  return () => {
    const held = reminders(), off = [], back = [];
    for (const item of items()) {
      if (item.done && !crossed.has(item.id)) {
        crossed.add(item.id);
        // One set after it was done is another time.
        const same = held.filter(r => !r.paused && !isKind(r, "timer") && !off.includes(r) && sameThing(r.text, item.text) && Date.parse(r.set) <= item.done);
        if (same.length) { parked.set(item.id, same); off.push(...same); }
      } else if (!item.done && crossed.delete(item.id)) {
        back.push(...(parked.get(item.id) ?? []).filter(r => Date.parse(r.due) > now() && !held.some(each => each.id === r.id))); parked.delete(item.id);
      }
    }
    if (off.length || back.length) keep([...held.filter(r => !off.includes(r)), ...back].sort((a, b) => Date.parse(a.due) - Date.parse(b.due)), { off, back });
  };
}
/** " Its reminder, tomorrow at 5:00 pm, is off too." */
export const followWords = ({ off, back }, now) => {
  const say = (list, end) => list.length ? ` ${list.length === 1 ? `Its reminder, ${dueLabel(new Date(list[0].due), now)}, is` : `${list.length} reminders for it are`} ${end}.` : "";
  return say(off, "off too") + say(back, "back too");
};
