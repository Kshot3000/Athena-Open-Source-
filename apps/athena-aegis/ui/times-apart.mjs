/**
 * SEVERAL-TIMES-1: one thing at several times. "Remind me at 9 and at 5 to take
 * my pills", "set alarms for 6, 6:15 and 6:30", "remind me Monday and Thursday
 * at 6 to go to the gym", and two things at two times: "remind me to call Mom
 * at 3 and Dad at 4".
 *
 * Pure logic, no DOM and no model. Each time becomes a plain order of its own,
 * which athena-reminders.mjs carries out and says back, so a misreading shows
 * at once. Whatever can't be read as times alone stays as it was said.
 */
import { RegExp } from "./kept-pattern.mjs";
import { CLOCK_WORDS, PART, isClock, isDay, isWhole, parseClock } from "./reminder-times.mjs";
import { parseReminderCommand } from "./athena-reminders.mjs";
import { parseRoutineCommand } from "./routines.mjs";

const MOST = 5;
const flat = text => String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|now|then|alright)[, ]+)*(?:athena[,:]? )?(?:(?:can|could|would|will) you )?(?:please )?/i;
const TAIL = /(?:,? (?:please|pls|for me|thanks|thank you))+$/i;
const COUNT = "(?:an?|two|three|four|five|[2-5]|a couple of|a few|several|some|my|both)";
const REMIND = new RegExp(`^(?:remind me|(?:set|create|add|make|give me)(?: me)?(?: ${COUNT})?(?: separate| different)? reminders?),? (.+)$`, "i");
const ALARMS = new RegExp(`^(?:(?:set|create|add|make|give me|i need)(?: me)?(?: up)?(?: ${COUNT})?(?: separate| different)? )?alarms?[:,]? (?:for |at )?(.+)$`, "i");
const WAKE = /^(?:wake me(?: up)?|get me up) (.+)$/i;
/** What comes back every week or day is a routine. */
const REPEATS = /\b(?:every|each|daily|weekly|monthly|hourly|(?:mon|tues|wednes|thurs|fri|satur|sun)days|weekdays|weekends|(?:once|twice|times) an? )\b/i;
const JOINT = /\s*,?\s+(?:and|&|plus)\s+(?:(?:then|again|also)\s+)?|\s*,\s*/i;

const CLOCK = new RegExp(`^${CLOCK_WORDS}$`, "i"), PART_ONLY = new RegExp(`^(?:in the |at )?(${PART})$`, "i");
const DAY_CLOCK = new RegExp(`^(.+?),? ((?:at|around) .+|\\d{1,2}(?::\\d{2})? ?[ap]\\.?m\\.?|noon|midnight)$`, "i");
const NUMBER = /^(?:\d{1,3}|one|two|three|four|five|ten|fifteen|twenty|thirty|forty|forty-five)$/i;
const SIZED = /^in (?:about |around )?.+? (seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?)$/i;

/** One time as { day, clock } in its own words, { span } for "in 20 minutes", or null. */
function piece(said, bare) {
  const text = said.replace(/^(?:one|another|another one|the (?:first|second|third|other))(?: one)? (?=(?:for|at|in|on) )/i, "").replace(/^for /i, "").trim();
  if (isClock(text)) return { clock: text };
  if (bare && CLOCK.test(text)) return { clock: `at ${text}` };
  const part = PART_ONLY.exec(text);
  if (part && bare) return { part: part[1] };
  // "20 minutes" after "in 10 and", "5 tomorrow" after "at 9 and".
  if (!isWhole(text) && bare) for (const joined of [`in ${text}`, `at ${text}`]) if (isWhole(joined)) return piece(joined, false);
  if (!isWhole(text)) return null;
  if (/^in (?!the )/i.test(text) || / from now$/i.test(text)) return { span: text };
  if (isDay(text)) return { day: text };
  // "Tomorrow at 9" and "at 9 tomorrow".
  const front = DAY_CLOCK.exec(text);
  if (front && isDay(front[1]) && isClock(front[2])) return { day: front[1], clock: front[2] };
  const spaces = [...text.matchAll(/ /g)].map(hit => hit.index), cut = spaces.find(at => isClock(text.slice(0, at)) && isDay(text.slice(at + 1)));
  if (cut) return { day: text.slice(cut + 1), clock: text.slice(0, cut), dayLast: true };
  return { whole: text };
}

const HALF = 12, twoDigits = n => String(n).padStart(2, "0");
/** "At 9 and at 5" is the morning and the afternoon, "at 2 and 4 pm" both the afternoon. */
function halves(times, { alarm, now }) {
  const read = times.map(time => time.clock ? parseClock(time.clock) : null);
  const say = (i, half) => {
    const { hour, minute } = read[i], h = hour % HALF + (half === "pm" ? HALF : 0);
    read[i] = { hour: h, minute, explicit: true };
    times[i].clock = `at ${h % HALF || HALF}:${twoDigits(minute)} ${half}`;
  };
  const at = i => read[i].hour % HALF * 60 + read[i].minute, half = i => read[i].hour < HALF ? "am" : "pm", other = { am: "pm", pm: "am" };
  // Neighbours tell each other, on one day only.
  const same = (a, b) => read[a] && read[b] && (times[a].day ?? "") === (times[b].day ?? "");
  for (let i = times.length - 2; i >= 0; i--) if (same(i, i + 1) && !read[i].explicit && read[i + 1].explicit) say(i, at(i) < at(i + 1) ? half(i + 1) : other[half(i + 1)]);
  for (let i = 1; i < times.length; i++) if (same(i - 1, i) && !read[i].explicit && read[i - 1].explicit) say(i, at(i) > at(i - 1) ? half(i - 1) : other[half(i - 1)]);
  // Nothing says which half: once the numbers go down, the afternoon has begun. "At 11 and 1", said in the evening, is the night ahead.
  const undated = times.every(time => time.clock && !time.day), turn = read.findIndex((_, i) => i && read[i] && read[i - 1] && at(i) < at(i - 1));
  if (undated && !alarm && turn > 0 && (now.getHours() < 18 || read.at(-1).hour >= 5) && read.every(clock => !clock.explicit) && read.every((_, i) => i < 1 || i === turn || at(i) > at(i - 1)))
    for (const i of read.keys()) say(i, i < turn ? "am" : "pm");
}

/** "at 9 and at 5", "Monday and Thursday at 6", "in 10 and 20 minutes" as whole times, or null. */
function times(said, { alarm = false, now }) {
  const text = flat(said).replace(/^both /i, "");
  if (isWhole(text)) return null;
  const parts = text.split(JOINT), pieces = parts.map((part, i) => piece(part, alarm || i > 0));
  // "In 5, 10 and 15 minutes": the first ones have no unit yet.
  if (/^in \S+$/i.test(parts[0])) for (const [i, part] of parts.entries()) { const size = part.replace(/^in /i, ""); if (NUMBER.test(size)) pieces[i] = { size }; }
  if (pieces.length < 2 || pieces.length > MOST || pieces.includes(null)) return null;
  return settle(pieces, { alarm, now });
}

function settle(pieces, { alarm = false, now }) {
  if (pieces.some(one => one.span || one.size)) {
    const unit = pieces.map(one => SIZED.exec(one.span ?? "")?.[1]).filter(Boolean).at(-1);
    // "at 5 and in 20 minutes": each is whole. A number alone needs the unit of a neighbour.
    if (pieces.some(one => one.size) && (!unit || pieces.some(one => !one.size && !one.span))) return null;
    return pieces.map(one => one.size ? `in ${one.size} ${unit}` : one.span ?? one.whole ?? [one.day, one.clock].filter(Boolean).join(" "));
  }
  const last = pieces.at(-1);
  // "At 9 and 5 tomorrow": the day at the very end is for all of them.
  if (last.dayLast && pieces.slice(0, -1).every(one => one.clock && !one.day)) for (const one of pieces) one.day = last.day;
  // "Monday and Thursday at 6": so is the hour.
  if (last.clock && last.day && !last.dayLast) for (const one of pieces) if (one.day && !one.clock && pieces.every(each => !each.whole && !each.part)) one.clock = last.clock;
  let day = null, clock = null;
  for (const one of pieces) {
    if (one.whole) { day = /^(tomorrow|(?:on )?(?:next )?\w+day)\b/i.exec(one.whole)?.[1] ?? null; clock = null; continue; }
    if (one.part) { if (!day) return null; one.whole = `${day} ${one.part}`; continue; }
    if (one.day) { day = one.day; clock = one.clock ??= clock ?? undefined; } else { if (day) one.day = day; clock = one.clock; }
  }
  // Clocks are only compared once each has its day.
  if (pieces.every(one => !one.whole)) halves(pieces, { alarm, now });
  const out = pieces.map(one => one.whole ?? [one.day, one.clock].filter(Boolean).join(" "));
  return new Set(out.map(time => time.toLowerCase())).size === out.length ? out : null;
}

const FACT = /\b(?:is|are|was|were|starts?|begins?|opens?|closes?|leaves|departs?|arrives?|lands?|ends?)$/i;
const FACT_FIRST = /^(?:is|are|starts?|begins?|opens?|closes?|ends?|leaves|arrives?|it|he|she|they|that|then)\b/i;
/** What goes with the first thing's own verb: "Dad", "my vitamins", "the dentist". */
const NO_VERB = /^(?:(?:my|the|our|a|an|some|his|her|their)\s|\p{L}+'s\s|(?:mom|mum|dad|grandma|grandpa|granny|mama|papa|my|him|her)$)|^\p{Lu}[\p{L}'-]*(?: \p{Lu}[\p{L}'-]*)?$/u;
/** "Call Mom at 3 and Dad at 4", "at 5 to call Mom and at 6 to call Dad": [[what, when], [what, when]], or null. */
function twoThings(body, now) {
  for (const joint of body.matchAll(/,? and (?:then )?(?:remind me )?/gi)) {
    const both = [body.slice(0, joint.index), body.slice(joint.index + joint[0].length)].map(half => [...half.matchAll(/,? to /gi)].map(hit => [half.slice(hit.index + hit[0].length), half.slice(0, hit.index)]).find(([, when]) => isWhole(when)));
    if (!both.every(Boolean)) continue;
    const when = settle(both.map(([, said]) => piece(said, false)), { now });
    return when && both.map(([what], i) => [what, when[i]]);
  }
  const m = /^(?:(.+?),? )?to (.+)$/i.exec(body);
  if (!m || m[1] && !isDay(m[1])) return null;
  const parts = m[2].split(/,? and (?:then )?(?:to )?/i);
  if (parts.length !== 2) return null;
  const read = parts.map(part => {
    for (const { index } of part.matchAll(/ /g)) { const when = part.slice(index + 1); if (isWhole(when) && /^(?:at|around|in|on|today|tonight|tomorrow|next|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/i.test(when)) return { what: part.slice(0, index).replace(/,$/, ""), when: piece(when, false) }; }
    return null;
  });
  if (read.includes(null)) return null;
  const [a, b] = read;
  if (FACT.test(a.what) || FACT.test(b.what) || FACT_FIRST.test(b.what) || !/\p{L}{2}/u.test(b.what) || CLOCK.test(b.what) || /\b(?:that|if|when|who|what|between)\b/i.test(m[2])) return null;
  if (a.when.day && !b.when.day && b.when.clock && !m[1]) return null;
  if (m[1]) { if (a.when.day || b.when.day || !a.when.clock || !b.when.clock) return null; a.when.day = m[1]; }
  const when = settle([a.when, b.when], { now });
  const verb = /^\p{L}+(?: (?:up|off|out|back|in|on)\b)?/u.exec(a.what)?.[0], what = NO_VERB.test(b.what) && / /.test(a.what) ? `${verb} ${b.what}` : b.what;
  return when && [[a.what, when[0]], [what, when[1]]];
}

/** Each time as an order of its own, in the order said, or null. The ones that lack something come last. */
export function timesApart(said, now = new Date()) {
  const text = flat(said).replace(/[?.!\s]+$/, "").replace(LEAD, "").replace(TAIL, "");
  if (!text || text.length > 300 || !/ and |,| & | plus /i.test(text) || REPEATS.test(text)) return null;
  let out = null;
  const wake = WAKE.exec(text), alarm = wake ? null : ALARMS.exec(text), remind = wake || alarm ? null : REMIND.exec(text);
  if (wake) out = times(wake[1], { alarm: true, now })?.map(when => `wake me up ${when}`);
  else if (alarm) {
    out = times(alarm[1].replace(/^(?:for|at) /i, ""), { alarm: true, now })?.map(when => `set an alarm for ${when.replace(/^at /, "")}`);
  } else if (remind) {
    // "A reminder for 9 and 5 to ...": the times after "for".
    const body = /reminder/i.test(text.slice(0, text.length - remind[1].length)) ? remind[1].replace(/^for /i, "").replace(new RegExp(`^(?=${CLOCK_WORDS}(?![\\w:]))`, "i"), "at ") : remind[1];
    for (const m of body.matchAll(/,? (to|about|that) /gi)) {
      const when = times(body.slice(0, m.index), { now });
      if (when) { out = when.map(time => `remind me ${time} ${m[1].toLowerCase()} ${body.slice(m.index + m[0].length)}`); break; }
    }
    const last = out ? null : /^(?:to|about) (.+)$/i.exec(body);
    if (last) for (const { index } of last[1].matchAll(/ /g)) {
      const when = times(last[1].slice(index + 1), { now }), what = last[1].slice(0, index).replace(/,$/, "");
      if (when && !FACT.test(what)) { out = when.map(time => `remind me ${time} ${body.slice(0, body.indexOf(" "))} ${what}`); break; }
    }
    out ??= twoThings(body, now)?.map(([what, when]) => `remind me ${when} to ${what}`);
  }
  if (!out || parseRoutineCommand(text, now)) return null;
  const read = out.map(order => ({ order, due: parseReminderCommand(order, now)?.due }));
  // Two that can't be set would be two questions at once.
  if (read.filter(one => !one.due).length > 1) return null;
  return [...read.filter(one => one.due), ...read.filter(one => !one.due)].map(one => one.order);
}
