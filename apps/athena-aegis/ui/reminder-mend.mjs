/**
 * REMIND-MEND-1: a reminder she holds is put right by asking.
 *
 *   "rename my dentist reminder to call Dr Lee", "make it say call dad", "dad, not mom"
 *   "skip my pill reminder tomorrow", "don't remind me to take my pills today"
 *   "pause my water reminder until Monday", "turn it back on"
 *
 * Pure logic, no DOM and no model. Her model holds no reminders, so left to it
 * all of these were only promises. New words are carried out by planMove
 * (reminder-moves.mjs), days off by planOff here. What repeats keeps its days
 * off itself (`off`, see routines.mjs), so it always comes back by itself.
 */
import { kept, RegExp } from "./kept-pattern.mjs";
import { OTHER_ALARM, dueLabel, isKind } from "./athena-reminders.mjs";
import { nextDate } from "./named-days.mjs";
import { LEAD, TAIL, matching } from "./reminder-moves.mjs";
import { isWhole } from "./reminder-times.mjs";
import { dayKey } from "./routine-rules.mjs";
import { clearOff, dayWords, findRoutines, nextTimes, offWords, readEnd, setOff, whatWords } from "./routines.mjs";

const flat = text => String(text ?? "").replace(/[’]/g, "'").replace(/[“”]/g, "\"").replace(/\s+/g, " ").trim();
const KIND = "(reminder|timer|alarm)";
// "My dentist reminder", "the reminder to call mom", "my 7am alarm".
const REF = `(?:my|the|that|this|our) (?:${KIND} (?:to|about|for|called|at) (.{1,60}?)|(?:(.{1,60}?) )?${KIND})`;
const PART = "(?:(?:the )?(?:text|name|words|wording|title|label|description|message) (?:of|for|on|in) )?";
const re = pattern => kept(`^${pattern}$`, "i");

// ---- its words ----
const NAMED = [re(`(?:rename|relabel|retitle) ${REF} (?:to|as|into) (.+)`), re(`(?:change|edit|update|fix|correct|make|reword|switch|set) ${PART}${REF} (?:to (?:say|read|be called)|say|read|so (?:that )?it says):? (.+)`),
  re(`(?:change|edit|update|fix|correct|reword|switch|set) (?:the )?(?:text|name|words|wording|title|label|description|message) (?:of|for|on|in) ${REF} (?:to|into) (.+)`), re(`${REF} (?:should|needs to|has to|must|ought to) (?:say|read|be called):? (.+)`), re(`(?:name|label) ${REF} (.+)`), re(`call (?:my|the|that|this) ()()(?:(.{1,40}?) )?(timer) (.+)`)];
const LOOSE = re(`(?:change|edit|update|fix|correct|switch|make) ${REF} (?:to|into) (.+)`), BARE = re(`(?:edit|change|update|fix|correct|reword|rename|relabel) ${PART}${REF}`);
const ADD = re(`(?:add|put) (.+?) (?:to|on|onto|in) ${REF}`), ADD_NOTE = re(`(?:add|put) (?:a |the )?note (?:to|on) ${REF}:?(?: (?:to|that|saying|about))? (.+)`);
const IT_NAMED = re("(?:(?:change|edit|make|set|update|fix|correct) (?:it|that) (?:to )?(?:say|read)|(?:rename|relabel) (?:it|that)(?: (?:to|as))?|(?:it|that) (?:should|needs to|has to|must) (?:say|read)|it's (?:called|supposed to say)|(?:call|name) it(?! (?:a|an|off|quits)\\b)):? (.+)"), IT_LOOSE = re("(?:change|switch|make|correct) (?:it|that) (?:to|into) (.+)"), IT_ADD = re("(?:add|put) (.+?) (?:to|on) (?:it|that|that one|the reminder)");
const NOT_THIS = /^(?:(?:no|nope|sorry|wait|oops|actually)[,.]? +)*(?:it's |it is |i said |i meant |that's )?(.{2,80}?),? not (.{2,60})$/i, INSTEAD_OF = /^(?:(?:no|nope|sorry|wait|oops|actually)[,.]? +)*(?:it's )?not (.{2,60}?)(?:, |,? but |[.;] )(?:it's |i said |i meant )?(.{2,80})$/i;
// A wish for another time or manner, never the words of a reminder.
const TIMED = /\b(?:[ap]\.?m|o'?clock|noon|midday|midnight|today|tonight|tomorrow|(?:sun|mon|tues|wednes|thurs|fri|satur)days?|weekdays?|weekends?|weeks?|weekly|months?|monthly|yearly|days?|daily|every|each|hours?|hourly|minutes?|mins?|seconds?|time|later|earlier|sooner|early|late|whenever|sometime|mornings?|afternoons?|evenings?|nights?|once|twice|january|february|april|june|july|august|september|october|november|december)\b|\d(?:st|nd|rd|th)\b|^(?:at|on|in|by|before|after|around|until|till|from|next|this|half|quarter|\d+(?!\w* [a-z])|\d+:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|lunch|dinner|breakfast|bedtime|sunrise|sunset|dawn)(?: |$)/i;
const VAGUE = /^(?:something|anything|another|an? (?:different|better|new|nicer|other)|the other|else|it|that|this|one|off|on|be|ring|buzz|vibrate|repeat\w*|recur\w*|loud\w*|quiet\w*|silent|louder|softer|different|better)\b/i;
const STARTS_TIME = /^(?:at|on|in|tomorrow|tonight|today|next|this|(?:sun|mon|tues|wednes|thurs|fri|satur)day)\b/i;

/** "Call Dr Lee tomorrow at 3" as its words and, when one stands at the end, its time. */
function wordsAndTime(said) {
  const words = said.split(" ");
  for (let at = 1; at < words.length; at++) { const tail = words.slice(at).join(" "); if (STARTS_TIME.test(tail) && isWhole(tail)) return { text: words.slice(0, at).join(" ").replace(/,$/, ""), when: { to: tail } }; }
  return { text: said };
}
function newText(said, loose) {
  const quoted = /^"([^"]+)"$/.exec(said) ?? /^'([^']+)'$/.exec(said); if (quoted) return { text: flat(quoted[1]) };
  const { text, when } = wordsAndTime(said.replace(/^(?:to|that|i (?:have|need) to) /i, "").replace(/"/g, ""));
  if (VAGUE.test(text)) return loose ? null : { text: "" };
  // "Call grandma about sunday lunch" is something to do, whatever day stands in it.
  if (loose && (TIMED.test(text) && !/^(?:call|phone|text|e-?mail|write|ask|tell|pick up|drop off|buy|order|bring|pay|send|meet|visit|book|clean|wash|feed|walk|water|check|take (?!it|place)\w+|return|renew|cancel|finish|prepare|pack) \w/i.test(text) || !/\p{L}{3}/u.test(text))) return null;
  return { text, ...(when ? { when } : {}) };
}
/** Which one the words of REF mean, or null for "a new alarm" and "the smoke alarm". */
function refOf(kindAfter, after, before, kind) {
  if (/^(?:an?|new|another|every|each|no|next)\b/i.test(before ?? "") || OTHER_ALARM.test(before ?? "")) return null;
  return { kind: (kind ?? kindAfter).toLowerCase(), query: flat(after ?? before ?? "").replace(/^(?:the|my) /i, "") };
}
const held = (ref, { open, repeats }) => !open || matching(open.filter(r => isKind(r, ref.kind)), ref.query, new Date()).length > 0 || findRoutines(repeats ?? [], ref.query, "say").some(r => isKind(r, ref.kind));

/** "Rename my reminder to call mom to call dad": "call mom" is its name only when she holds such a one. */
function named(ref, [, , after, , , said], loose, ctx) {
  // The name may hold a "to" itself: the longest one she holds counts.
  const cuts = after ? `${after} to ${said}`.split(" to ") : [];
  for (let at = cuts.length - 1; at > 0; at--) { const own = { ...ref, query: cuts.slice(0, at).join(" to ") }; if (held(own, ctx)) { const got = newText(cuts.slice(at).join(" to "), loose); if (got) return { ...own, ...got }; } }
  const got = newText(after ? cuts.join(" to ") : said, loose);
  return got && { ...ref, ...(after ? { query: "" } : {}), ...got };
}
function reword(text, ctx) {
  let m = ADD_NOTE.exec(text), ref = m && refOf(...m.slice(1));
  if (ref) return { action: "reword", ...ref, add: true, text: m[5].replace(/"/g, "") };
  for (const pattern of NAMED) {
    m = pattern.exec(text); if (!m) continue;
    ref = refOf(...m.slice(1)); if (!ref) continue;
    return { action: "reword", ...named(ref, m, false, ctx) };
  }
  m = LOOSE.exec(text); ref = m && refOf(...m.slice(1));
  if (ref) { const got = named(ref, m, true, ctx); if (got) return { action: "reword", ...got }; }
  m = ADD.exec(text); ref = m && refOf(...m.slice(2));
  if (ref && ref.kind === "reminder" && !TIMED.test(m[1]) && !VAGUE.test(m[1]) && !/^(?:an?|the|my) (?:\w+ )?(?:reminder|alarm|timer|time|date)$/i.test(m[1])) return { action: "reword", ...ref, add: true, text: m[1].replace(/"/g, "") };
  m = BARE.exec(text); ref = m && refOf(...m.slice(1));
  // "Change my alarm to 6:30" is a move.
  if (ref && !(m[2] && TIMED.test(m[2])) && held(ref, ctx)) return { action: "reword", ...ref, text: "" };
  // "It": only right after she spoke of a single one.
  const one = ctx.just; if (!one) return null;
  const at = { it: true, ...(ctx.routine ? { id: ctx.routine.id } : {}) };
  m = IT_NAMED.exec(text); if (m) { const got = newText(m[1], false); return got.text ? { action: "reword", ...at, ...got } : null; }
  m = IT_LOOSE.exec(text); if (m) { const got = newText(m[1], true); if (got) return { action: "reword", ...at, ...got }; }
  m = IT_ADD.exec(text); if (m && !TIMED.test(m[1]) && !VAGUE.test(m[1])) return { action: "reword", ...at, add: true, text: m[1].replace(/"/g, "") };
  // "Dad, not mom": the wrong word must really stand in it.
  const swap = NOT_THIS.exec(text)?.slice(1) ?? INSTEAD_OF.exec(text)?.slice(1).reverse(), wrong = swap && flat(swap[1]).replace(/[.!]+$/, "");
  if (swap && !TIMED.test(swap[0]) && whole(wrong).test(one.text) && !whole(swap[0]).test(one.text)) return { action: "reword", ...at, swap: [wrong, swap[0]] };
  return null;
}
const whole = words => new RegExp(`(?<![\\p{L}\\p{N}])${words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "iu");

/** The words a reminder gets: a timer stays a timer, an alarm an alarm. */
export function newWords(old, { text = "", add, swap }) {
  if (swap) {
    // "Call dad, not mom" says the whole thing again; "dad, not mom" only one word of it.
    const own = new Set(old.toLowerCase().split(/[^\p{L}\p{N}]+/u)), again = swap[1].toLowerCase().split(/[^\p{L}\p{N}]+/u).some(word => word.length > 2 && own.has(word));
    return again ? swap[1] : old.replace(whole(swap[0]), () => swap[1]);
  }
  if (add) return `${old}, and ${text.replace(/^(?:to|and) /i, "")}`;
  const kind = isKind({ text: old }, "timer") ? "timer" : isKind({ text: old }, "alarm") ? "alarm" : "";
  return kind ? `Your ${text.replace(/^(?:my|the|your|an?) /i, "").replace(new RegExp(`\\s*\\b${kind}$`, "i"), "")} ${kind}`.replace(/ {2,}/, " ") : text;
}

// ---- days off ----
const addDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const DAYNAME = "(?:sun|mon|tues|wednes|thurs|fri|satur)day";
/** "tomorrow", "this weekend", "for a week", "until monday" as the first and last day off, or null. What it is paused until is a day it comes again. */
export function offDays(words, now) {
  const said = flat(words).toLowerCase().replace(/^(?:just |only )+/, "").replace(/^(?:for|on) (?=today|tonight|tomorrow|this|the (?:day|rest|weekend)|next|\w+day\b)/, "").replace(/,? (?:only|just)$/, ""), today = addDays(now, 0), day = at => dayKey(addDays(today, at)), sunday = (7 - today.getDay()) % 7;
  if (/^(?:today|tonight|this (?:morning|afternoon|evening)|(?:the )?rest of (?:the day|today)|the day)$/.test(said)) return [day(0), day(0)];
  if (/^tomorrow(?: (?:morning|afternoon|evening|night))?$/.test(said)) return [day(1), day(1)];
  if (/^(?:the |this )?weekend$/.test(said)) return [day(sunday === 0 ? 0 : sunday - 1), day(sunday)];
  if (/^(?:this week|(?:the )?rest of (?:the|this) week)$/.test(said)) return [day(0), day(sunday)];
  if (/^next week$/.test(said)) return [day(sunday + 1), day(sunday + 7)];
  if (/^(?:for )?(?:the next )?(?:a )?couple (?:of )?days$/.test(said)) return [day(0), day(1)];
  const lasts = /^(?:for|the next) /.test(said) ? readEnd(said.replace(/^the next/, "for the next"), now)?.lasts : null; if (lasts) return [day(0), day(lasts - 1)];
  const till = /^(?:until|till|'til|til|through|thru|up until|up to) (.+)$/.exec(said);
  if (till) {
    const thing = till[1].replace(/^(?:and including|including) /, "").replace(/^(?:the|this) (?=weekend$)/, "").replace(/ (?:morning|afternoon|evening|night)$/, "");
    if (/^(?:today|tonight)$/.test(thing)) return null;
    if (thing === "weekend") return sunday > 1 ? [day(0), day(sunday - 2)] : null;
    const end = readEnd(`until ${thing}`, now)?.until; if (!end) return null;
    const last = new Date(`${end}T12:00`), given = /^(?:through|thru)/.test(said) || /including/.test(till[1]) || /^(?:(?:the )?end of |next )?(?:the |this )?(?:week|month|year)$|^(?:january|february|march|april|may|june|july|august|september|october|november|december)$/.test(thing), key = dayKey(given ? last : addDays(last, -1));
    return key >= day(0) ? [day(0), key] : null;
  }
  const named = re(`(?:(?:this|next|coming) )?(${DAYNAME})(?: (?:morning|afternoon|evening|night))?`).exec(said)?.[1] ?? (/^(?:the )?[a-z.' ]+ \d{1,2}(?:st|nd|rd|th)?$|^(?:the )?\d{1,2}(?:st|nd|rd|th)? (?:of )?[a-z]+$|christmas|new year|thanksgiving|easter|halloween/.test(said) ? said : ""), date = named && nextDate(named, now);
  return date ? [dayKey(date), dayKey(date)] : null;
}
const AWAY = /^i(?:'m| am| will be|'ll be) .{2,50}?(?:,|\bso\b|\.) ?(?:so )?(?:please )?(?=(?:pause|skip|mute|suspend|turn off|no|don't) )/i;
const PUT_OFF = "(skip|pause|suspend|mute|silence|disable|cancel|stop|hold|turn off|switch off|shut off)", ALL_OF = "(?:all (?:of )?)?(?:(?:my|the) )?(reminder|alarm)s";
const OFF_ONE = re(`${PUT_OFF} ${REF}(?:,? (.+))?`), OFF_ALL = re(`${PUT_OFF} ${ALL_OF}(?:,? (.+))?`), OFF_DAYS = re(`${PUT_OFF} (today|tonight|tomorrow|${DAYNAME})'?s (?:(.{1,60}?) )?(reminder|alarm)s?`), NONE = re("no (?:more )?(?:(.{1,60}?) )?(reminder|alarm)s? (.+)");
const DONT = /^(?:don't|do not|no need to|stop|you (?:don't|do not) (?:need|have) to) (remind(?:ing)?|wake|waking|nudg(?:e|ing)) me(?: up)?(?: (?:to|about|of|that) (.+?))?$/i, OFF_IT = re(`${PUT_OFF} (?:it|that|this|that one|this one|the next one)(?: (.+))?`), NOT_THEN = re(`(?:(?:no|oh|ok|okay|actually|and|but|just)[, ]+)*(?:not|skip) (today|tomorrow|(?:this|next) ${DAYNAME}|this weekend|this week|next week)`);
const ON_AGAIN = [re(`(?:resume|unpause|unmute|reactivate|re-?enable|unskip|don't skip|bring back) ${REF}(?: (?:again|now))?`), re(`(?:turn|switch) ${REF} (?:back )?on(?: again)?`), re(`(?:turn|switch) (?:back )?on ${REF}(?: again)?`), re(`(?:start|continue|restart) ${REF}(?: (?:again|back up))?`)], ON_ALL = re("(?:(?:resume|unpause|unmute|re-?enable|restart) (?:all (?:of )?)?(?:my |the )?reminders|(?:turn|switch) (?:all (?:of )?)?(?:my |the )?reminders back on)");
const ON_IT = re("(?:resume(?: it| that)?|unpause(?: it)?|(?:turn|switch) (?:it|that) back on|start (?:it )?again|(?:don't|do not) (?:skip|pause) it)(?: (?:again|now|after all))?");
/** Cuts the days off the end of "to take my pills tomorrow": [the thing, the days], or null. */
function cutDays(said, now) {
  const words = said.split(" ");
  for (let at = 0; at < words.length; at++) { const off = offDays(words.slice(at).join(" "), now); if (off) return [words.slice(0, at).join(" ").replace(/,$/, ""), off, words.slice(at).join(" ")]; }
  return null;
}
function daysOff(text, now, ctx) {
  // "Tomorrow, skip my alarm" is the same wish.
  text = text.replace(AWAY, "").replace(re(`(today|tonight|tomorrow|(?:on |this |next )?${DAYNAME}),? (${PUT_OFF.slice(1, -1)}|don't|do not) (.+)`), "$2 $3 $1");
  // She asked until when.
  if (ctx.lately?.kind === "until") {
    const off = offDays(/^(?:for|until|till|til|through|just|only|this|the|next week|rest|today)\b/i.test(text) ? text : /^(?:an?|\d+|one|two|three|four|five|six|seven|ten) (?:day|week|month)/i.test(text) ? `for ${text}` : `until ${text}`, now);
    if (off) return { action: "off", ids: ctx.lately.ids, off };
  }
  if (ctx.lately?.kind === "repeats_which") {
    const fit = (ctx.repeats ?? []).filter(r => ctx.lately.ids.includes(r.id)), query = text.replace(/^(?:the|my) /i, "").replace(/ (?:one|reminder|alarm)$/i, ""), ids = /^(?:both|all)(?: of them)?$/i.test(text) ? fit.map(r => r.id) : findRoutines(fit, query, "say").map(r => r.id);
    if (query && ids.length && ids.length <= (/^(?:both|all)/i.test(text) ? 99 : 1)) return { ...ctx.lately.command, ids };
  }
  let m = OFF_ALL.exec(text), off = m?.[3] ? offDays(m[3], now) : null;
  if (off || m && !m[3] && /^(?:pause|suspend|mute|silence)$/i.test(m[1])) return { action: "off", all: true, kind: m[2].toLowerCase(), ...(off ? { off } : {}) };
  m = OFF_DAYS.exec(text); off = m && offDays(m[2], now);
  if (off) return { action: "off", kind: m[4].toLowerCase(), query: flat(m[3]), off, single: true };
  m = NONE.exec(text); off = m && offDays(m[3], now);
  if (off) return { action: "off", kind: m[2].toLowerCase(), query: flat(m[1]), off, single: true, ...(m[1] ? {} : { all: true }) };
  m = DONT.exec(text);
  if (m) {
    const waking = /^wak/i.test(m[1]), cut = m[2] ? cutDays(m[2], now) : null, tail = m[2] ? null : cutDays(text.replace(/^.*? me(?: up)? ?/i, ""), now);
    const kind = waking ? "alarm" : "reminder";
    if (cut?.[0]) { const command = { action: "off", kind, query: cut[0], off: cut[1], single: true }; return held(command, ctx) ? command : null; }
  }
  m = /^(?:don't|do not|no need to|stop) (remind(?:ing)?|wake|waking) me(?: up)? (.+)$/i.exec(text); off = m && offDays(m[2], now);
  if (off) return ctx.routine && !/^wak/i.test(m[1]) ? { action: "off", ids: [ctx.routine.id], off } : { action: "off", all: true, kind: /^wak/i.test(m[1]) ? "alarm" : "reminder", off, single: true };
  m = OFF_ONE.exec(text);
  if (m) {
    const verb = m[1].toLowerCase(), kind = (m[2] ?? m[5]).toLowerCase(); let after = m[3], rest = m[6];
    if (kind === "timer") return null;
    // "The reminder to call mom tomorrow": the days stand at the end of the name.
    if (after) {
      const thing = rest ? `${after} ${rest}` : after, span = /\b(?:reminder|alarm) for /i.test(text) && offDays(`for ${thing}`, now), cut = span ? ["", span, `for ${thing}`] : cutDays(thing, now);
      [after, rest] = cut ? [cut[0], cut[2]] : [thing, ""];
    }
    const ref = refOf(m[2], after, m[4], m[5]); if (!ref) return null;
    // "Until I get back" is no day she can count to, so she asks for one.
    if (/^(?:until|till) /i.test(rest) && /^(?:pause|suspend|mute|silence|skip)$/.test(verb) && !offDays(rest, now)) return { action: "off", ...ref };
    if (rest) { off = offDays(rest, now); return off && !(verb === "stop" && !/^(?:for|until|till|through|today|tomorrow)/i.test(rest)) ? { action: "off", ...ref, off, single: /^(?:skip|cancel|turn|switch|shut|disable)/.test(verb) && off[0] === off[1] } : null; }
    if (verb === "skip") return { action: "off", ...ref, next: true, single: true };
    return /^(?:pause|suspend|mute|silence)$/.test(verb) ? { action: "off", ...ref } : null;
  }
  for (const pattern of ON_AGAIN) {
    m = pattern.exec(text); if (!m) continue;
    const ref = refOf(...m.slice(1)); if (!ref || ref.kind === "timer") return null;
    const rows = ctx.repeats ? findRoutines(ctx.repeats, ref.query, "say").filter(r => isKind(r, ref.kind)) : [null];
    // "Turn on my alarm" is about one of hers only when there is one.
    return rows.length ? { action: "on", ...ref } : null;
  }
  if (ON_ALL.test(text)) return { action: "on", all: true, kind: "reminder" };
  if (!ctx.routine) return null;
  const ids = [ctx.routine.id];
  m = OFF_IT.exec(text);
  if (m) { off = m[2] ? offDays(m[2], now) : null; if (off) return { action: "off", ids, off, single: off[0] === off[1] }; if (!m[2] && /^skip$/i.test(m[1])) return ctx.lately?.told ? null : { action: "off", ids, next: true }; if (!m[2] && /^(?:pause|suspend|mute|silence)$/i.test(m[1])) return { action: "off", ids }; }
  m = NOT_THEN.exec(text); off = m && offDays(m[1], now); if (off) return { action: "off", ids, off, single: off[0] === off[1] };
  return ON_IT.test(text) && ctx.routine.off ? { action: "on", ids } : null;
}

/**
 * What a message puts right in a reminder she holds, or null for everything else.
 * @param {{ open?: object[], repeats?: object[], routine?: object|null, lately?: object|null }} ctx
 *   the one-time reminders, those that repeat, the repeating one her last answer
 *   was about, and what `it` means (see reminder-moves.mjs)
 */
export function parseMendAsk(said, now = new Date(), ctx = {}) {
  const text = flat(said).replace(/[.?!\s]+$/, "").replace(LEAD, "").replace(TAIL, "");
  if (!text || text.length > 260) return null;
  const { lately, routine } = ctx, one = ["set", "moved", "listed", "when"].includes(lately?.kind) && lately.ids?.length === 1 ? ctx.open?.find(r => r.id === lately.ids[0]) : null;
  const seen = { ...ctx, just: routine ?? one ?? null };
  return daysOff(text, now, seen) ?? reword(text, seen);
}

const capital = text => text[0].toUpperCase() + text.slice(1);
/**
 * Days off for what repeats, and the end of them: { ok, routines, reply, about?, routine?, was? }.
 * `null` when only one-time reminders fit, with those in `once`.
 */
export function planOff(routines, open, command, now) {
  const no = (reply, more = {}) => ({ ok: false, routines, reply, ...more }), kind = command.kind ?? "", say = routines.filter(r => r.kind === "say");
  // "My reminders" leave the alarms alone: nobody should oversleep over that.
  const fits = r => isKind(r, kind) && !isKind(r, "timer") && !(kind === "reminder" && !command.query && isKind(r, "alarm"));
  let rows = command.ids ? routines.filter(r => command.ids.includes(r.id)) : say.filter(fits);
  const alarms = command.all && kind === "reminder" && command.action === "off" && say.some(r => isKind(r, "alarm"));
  const on = command.action === "on", [from, to] = command.off ?? [];
  if (!command.ids && !command.all) rows = command.query ? findRoutines(rows, command.query, "say") : rows;
  const inDays = r => from && dayKey(new Date(r.due)) >= from && dayKey(new Date(r.due)) <= to;
  const once = command.ids || on ? [] : (command.all || !command.query ? open.filter(fits) : matching(open.filter(fits), command.query, now));
  // "Cancel my reminder for tomorrow" names no thing: the one set for that day, or what comes then.
  if (from && !command.ids && !command.all) {
    if (!command.query && command.single && once.some(inDays)) return { ok: false, routines, once: once.filter(inDays) };
    const then = rows.length > 1 ? rows.filter(r => setOff(r, command.off, now).routine) : rows; if (then.length) rows = then;
  }
  if (!rows.length) {
    const hit = once.filter(inDays);
    // It comes a single time, on that very day: not then means not at all, and it can be put back.
    if (hit.length && command.single) return { ok: false, routines, once: hit };
    if (once.length) return no(`${once.length > 1 ? "Those come" : "That one comes"} a single time${once.length > 1 ? "" : `, ${dueLabel(new Date(once[0].due), now)}`}. Tell me another time for it, or say “cancel it”.`, { about: { kind: "listed", ids: once.map(r => r.id) } });
    return no(command.ids ? "That one is gone already." : `I hold no ${kind || "reminder"} that ${command.query ? "matches that" : "repeats"}.`);
  }
  if (on) {
    const away = rows.filter(r => offWords(r, now));
    if (!away.length) return no(rows.length > 1 ? "None of them is paused." : `That one is not paused. The next time is ${dayWords(nextTimes(rows[0], now, 1)[0], now)}.`, { routine: rows.length === 1 ? rows[0] : null });
    const next = new Map(away.map(r => [r.id, clearOff(r, now)]));
    return { ok: true, routines: routines.map(r => next.get(r.id) ?? r), routine: away.length === 1 ? next.get(away[0].id) : null, was: away.length === 1 ? away[0] : null,
      reply: away.length > 1 ? `They come again as before: ${away.map(whatWords).join("; ")}.` : `It comes again as before: ${whatWords(away[0])}. The next time is ${dayWords(nextTimes(next.get(away[0].id), now, 1)[0], now)}.` };
  }
  if (rows.length > 1 && !command.all && !command.ids) return no(`Which one do you mean?\n${rows.map(r => `- ${whatWords(r)}`).join("\n")}`, { about: { kind: "repeats_which", ids: rows.map(r => r.id), command } });
  let days = command.off;
  if (!days && command.next && rows.length === 1 && rows[0].times.length === 1) { const at = nextTimes(rows[0], now, 1)[0]; if (at) days = [dayKey(at), dayKey(at)]; }
  if (!days) return no(`Until when? Say “until Monday”, “for a week” or “just today”. To end it for good, say “cancel it”.`, { about: { kind: "until", ids: rows.map(r => r.id), today: rows.some(r => setOff(r, [dayKey(now), dayKey(now)], now).routine) }, routine: rows.length === 1 ? rows[0] : null });
  const done = rows.map(r => [r, setOff(r, days, now)]), changed = done.filter(([, got]) => got.routine), first = done[0][1];
  // "Don't wake me up tomorrow": the weekday one rests then anyway, but one set for that single day would still ring.
  if (!changed.length && command.single && once.some(inDays)) return { ok: false, routines, once: once.filter(inDays) };
  if (!changed.length) return no(first.over ? `That would leave no time for it before it ends. To end it now, say “cancel it”.` : rows.length > 1 ? "None of them comes then anyway." : `It does not come then anyway. The next time is ${dayWords(nextTimes(rows[0], now, 1)[0], now)}.`, { routine: rows.length === 1 ? rows[0] : null });
  const next = new Map(changed.map(([r, got]) => [r.id, got.routine])), one = changed.length === 1 ? changed[0] : null, words = offWords(changed[0][1].routine, now, days);
  const still = command.all ? once.filter(r => dayKey(new Date(r.due)) >= days[0] && dayKey(new Date(r.due)) <= days[1]) : [];
  const reply = one ? `${capital(words)}: ${whatWords(one[0])}. The next time is ${dayWords(nextTimes(one[1].routine, now, 1)[0], now)}.` : `${capital(words)}:\n${changed.map(([r]) => `- ${whatWords(r)}`).join("\n")}\nAfter that they come again as before.`;
  return { ok: true, routines: routines.map(r => next.get(r.id) ?? r), routine: one?.[1].routine ?? null, was: one?.[0] ?? null,
    reply: still.length || alarms ? `${reply}${alarms ? "\nYour alarms still ring." : ""}${!still.length ? "" : `\nStill set for then, a single time: ${still.map(r => `${r.text}, ${dueLabel(new Date(r.due), now)}`).join("; ")}.`}` : reply };
}
