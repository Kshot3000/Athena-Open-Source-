/**
 * COUNT-UP-1: questions about the owner's log that need more than one step:
 * "how much did I spend on gas and coffee last month", "since Christmas",
 * "without the rent", "did I spend more on gas or groceries", "what percent was
 * food", "what's my average run", "what was my worst night of sleep", "how many
 * ibuprofen have I taken today". Pure logic, read after the home screen (see
 * quick-answers.mjs) and asked before track.mjs, which answers the plain ones.
 *
 * - Every figure comes from what is written down, and the answer says over which
 *   days. Where nothing fits, this returns null and the question goes on.
 * - Two currencies are never added up or compared.
 */
import { nthWeekday } from "./named-days.mjs";
import { amount, answerTrack, cash, clock, dayWords, hours, inUnit, isFor, line, listed, moveTotal, parseTrackRequest, says, standing, total, waterTotal } from "./track.mjs";
import { EXERCISE, LB, NUMBER, PERIOD, capital, dateWords, dayStart, fits, moveOf, numberOf, periodOf, plain, tidyWhat, toMl, weekStart } from "./track-words.mjs";

const DAY = 86_400_000, rule = (source, flags = "i") => new RegExp(source, flags), cents = value => Math.round(value * 100) / 100, figure = value => (Math.round(value * 100) / 100).toLocaleString("en-US");
const times = n => n === 1 ? "once" : n === 2 ? "twice" : `${n} times`, days = n => `${n} ${n === 1 ? "day" : "days"}`;

// ---- a stretch of time, said in more ways than track-words.mjs knows ----
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\b";
// "May" and "march" are words of their own, so alone they name no month.
const BARE = "(?:january|february|april|june|july|august|september|october|november|december|jan|feb|apr|aug|sept?|oct|nov|dec)\\b";
const WEEKDAY = "(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday)", FEW = "(?:\\d{1,2}|an?|one|two|three|four|five|six|seven|eight|nine|ten|a couple(?: of)?|a few)";
const DATE = `(?:(?:the )?${MONTH} (?:the )?\\d{1,2}(?:st|nd|rd|th)?(?:,? 20\\d\\d)?|the \\d{1,2}(?:st|nd|rd|th)(?: of ${MONTH})?|\\d{1,2}(?:st|nd|rd|th) of ${MONTH})`;
const FEAST = "(?:christmas(?: eve| day)?|xmas|new year'?s?(?:'? eve| day)?|thanksgiving(?: day)?|halloween|valentine'?s(?: day)?|independence day|the (?:4th|fourth) of july|labor day|memorial day)";
const POINT = `(?:${DATE}|${FEAST}|(?:last )?${WEEKDAY}|yesterday|the (?:start|beginning) of (?:the|this|last) (?:week|month|year)|last (?:week|month|year)|${MONTH}(?: 20\\d\\d)?)`;
const PART = `(?:in |during |for )?the (?:first|second|last) (?:week|half) of (?:${MONTH}|(?:this|last|the) month)`;
const MORE = `(?:${PART}|(?:at |around )?the (?:start|beginning|end) of (?:${MONTH}|(?:this|last|the) (?:month|year))|(?:before|until|up to) ${POINT}|(?:(?:in|over|during|within) )?the (?:last|past) (?:${NUMBER} )?hours?|since ${POINT}|(?:between|from) ${POINT} (?:and|to|through|thru|until|till) (?:${POINT}|today|now)|on ${DATE}|(?:on |for |at |over |last )?${FEAST}|(?:over|on|during) the (?:last |past )?weekend|(?:in |during )?the week before last|(?:in )?${FEW} (?:days?|weeks?|months?) ago|(?:on )?the day before yesterday|(?:in |during )${MONTH} 20\\d\\d|(?:in|during) 20\\d\\d)`;
const feast = (said, year) => {
  const on = (m, d) => new Date(year, m - 1, d);
  return /eve/.test(said) ? /new/.test(said) ? on(12, 31) : on(12, 24) : /christ|xmas/.test(said) ? on(12, 25) : /new/.test(said) ? on(1, 1) : /thanks/.test(said) ? nthWeekday(year, 11, 4, 4) : /hallo/.test(said) ? on(10, 31) : /valen/.test(said) ? on(2, 14) : /labor/.test(said) ? nthWeekday(year, 9, 1, 1) : /memorial/.test(said) ? nthWeekday(year, 5, 1, 0) : on(7, 4);
};
const whole = (from, to, words) => ({ from: dayStart(from).getTime(), to: dayStart(to, 1).getTime(), words });
/** The newest day or days this can mean, never one to come: {from, to, words}, without "on" or "in". */
function point(said, now) {
  const text = said.toLowerCase().trim(), today = dayStart(now), back = make => { for (const year of [now.getFullYear(), now.getFullYear() - 1]) { const d = make(year); if (d && dayStart(d) <= today) return d; } return null; }, one = d => d && whole(d, d, dateWords(d));
  if (rule(`^${FEAST}$`).test(text)) { const d = back(year => feast(text, year)); return d && { ...one(d), words: text.replace(/^xmas$/, "christmas").replace(/(?<![\p{L}'])(?!of |the )\p{L}/gu, c => c.toUpperCase()).replace(/^New Year'?s?'?/, "New Year's") }; }
  const weekday = rule(`${WEEKDAY}$`).exec(text)?.[0]; if (weekday) { const p = periodOf(`on ${weekday}`, now); return p && { ...p, words: p.words.replace(/^on /, "") }; }
  if (text === "yesterday" || /^last /.test(text)) { const p = periodOf(text, now); return p && { ...p, words: text }; }
  if (text === "today" || text === "now") return { ...periodOf("today", now), words: "today" };
  const edge = /^the (?:start|beginning) of (the|this|last) (week|month|year)$/.exec(text); if (edge) { const p = periodOf(`${edge[1] === "last" ? "last" : "this"} ${edge[2]}`, now); return p && { from: p.from, to: dayStart(p.from, 1).getTime(), words: dateWords(p.from) }; }
  const month = rule(MONTH).exec(text)?.[0], which = month ? MONTHS.findIndex(name => name.startsWith(month.slice(0, 3))) : -1, year = Number(/\b20\d\d$/.exec(text)?.[0] ?? 0), day = Number(/\b(\d{1,2})(?:st|nd|rd|th)?\b/.exec(text.replace(/\b20\d\d$/, ""))?.[1] ?? 0);
  const real = (y, m, d) => { const on = new Date(y, m, d); return on.getDate() === d ? on : null; };
  if (which >= 0 && day) { const d = year ? real(year, which, day) : back(y => real(y, which, day)); return d && dayStart(d) <= today ? one(d) : null; }
  if (which >= 0) { const y = year || (which > now.getMonth() ? now.getFullYear() - 1 : now.getFullYear()), from = new Date(y, which, 1); return from > now ? null : { from: from.getTime(), to: new Date(y, which + 1, 1).getTime(), words: `${capital(MONTHS[which])}${year ? ` ${year}` : ""}` }; }
  // "The 24th": of this month, or of the last one that had such a day behind us.
  for (let m = 0; day && m < 3; m++) { const d = real(now.getFullYear(), now.getMonth() - m, day); if (d && d <= today) return one(d); }
  return null;
}
function longer(said, now) {
  const text = said.toLowerCase().trim(), end = dayStart(now, 1).getTime(); let hit;
  if ((hit = rule(`^since (${POINT})$`).exec(text))) { const p = point(hit[1], now); return p && { from: p.from, to: end, words: `since ${p.words}` }; }
  if ((hit = rule(`^(?:between|from) (${POINT}) (?:and|to|through|thru|until|till) (${POINT}|today|now)$`).exec(text))) {
    let first = point(hit[1], now), last = point(hit[2], now), again = null; if (!first || !last) return null;
    // "From December 28 to the 3rd", "from the 10th to the 20th".
    if (first.from > last.from) { again = point(hit[1], new Date(last.from)); if (!again) return null; first = again; }
    return { from: first.from, to: Math.min(last.to, end), words: `from ${first.words} to ${last.words}` };
  }
  if ((hit = rule(`^(?:in |during |for )?the (first|second|last) (week|half) of (.+)$`).exec(text))) {
    const p = /month$/.test(hit[3]) ? periodOf(hit[3].replace(/^the /, "this "), now) : point(hit[3], now); if (!p) return null;
    const start = new Date(p.from), end_ = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate(), [a, b] = hit[2] === "week" ? { first: [1, 7], second: [8, 14], last: [end_ - 6, end_] }[hit[1]] : hit[1] === "first" ? [1, 15] : [16, end_], from = new Date(start.getFullYear(), start.getMonth(), a), to = new Date(start.getFullYear(), start.getMonth(), b);
    return from > now ? null : { from: from.getTime(), to: Math.min(dayStart(to, 1).getTime(), end), words: `from ${dateWords(from)} to ${dateWords(to)}` };
  }
  if ((hit = rule(`^(?:at |around )?the (start|beginning|end) of (.+)$`).exec(text))) { const p = /month$|year$/.test(hit[2]) ? periodOf(hit[2].replace(/^the /, "this "), now) : point(hit[2], now); if (!p) return null; const late = hit[1] === "end", last = Math.min(p.to, end), from = late ? dayStart(last - 1, -6) : new Date(p.from), to = late ? last : Math.min(dayStart(from, 7).getTime(), end); return { from: from.getTime(), to, words: `from ${dateWords(from)} to ${dateWords(to - 1)}`, about: late ? last - 1 : p.from }; }
  if ((hit = rule(`^(?:before|until|up to) (${POINT})$`).exec(text))) { const p = point(hit[1], now); return p && { from: 1, to: /^before/.test(text) ? p.from : Math.min(p.to, end), words: `${/^before/.test(text) ? "before" : "up to"} ${p.words}`, about: (/^before/.test(text) ? p.from : Math.min(p.to, end)) - 1 }; }
  // To the hour, because this is how a medicine is asked about.
  if ((hit = rule(`(?:last|past) (?:(${NUMBER}) )?hours?$`).exec(text))) { const n = hit[1] ? numberOf(hit[1]) : 1; return n > 0 && n < 1000 ? { from: now.getTime() - n * 3_600_000, to: end, words: `in the last ${n === 1 ? "hour" : `${figure(n)} hours`}` } : null; }
  if (/weekend$/.test(text)) return periodOf("last weekend", now);
  if (/week before last$/.test(text)) { const from = dayStart(weekStart(now), -14); return { ...whole(from, dayStart(from, 6), `in the week of ${dateWords(from)}`), stretch: true }; }
  if (/day before yesterday$/.test(text)) return { ...whole(dayStart(now, -2), dayStart(now, -2), dayWords(dayStart(now, -2), now)) };
  if ((hit = rule(`^(?:in )?(${FEW}) (day|week|month)s? ago$`).exec(text))) {
    const many = /couple/.test(hit[1]) ? 2 : /few/.test(hit[1]) ? 3 : /^an?$/.test(hit[1]) ? 1 : numberOf(hit[1]); if (!many) return null;
    if (hit[2] === "day") { const d = dayStart(now, -many); return whole(d, d, dayWords(d, now)); }
    if (hit[2] === "week") { const from = dayStart(weekStart(now), -7 * many); return { ...whole(from, dayStart(from, 6), many === 1 ? "last week, Monday to Sunday" : `in the week of ${dateWords(from)}`), about: dayStart(now, -7 * many).getTime() }; }
    const from = new Date(now.getFullYear(), now.getMonth() - many, 1), same = new Date(now.getFullYear(), now.getMonth() - many, Math.min(now.getDate(), 28)); return { from: from.getTime(), to: new Date(from.getFullYear(), from.getMonth() + 1, 1).getTime(), words: `in ${capital(MONTHS[from.getMonth()])}`, about: same.getTime() };
  }
  if ((hit = /^(?:in|during) (20\d\d)$/.exec(text))) { const y = Number(hit[1]); return y > now.getFullYear() ? null : { from: new Date(y, 0, 1).getTime(), to: Math.min(end, new Date(y + 1, 0, 1).getTime()), words: y === now.getFullYear() ? "this year" : `in ${y}` }; }
  const p = point(text.replace(/^(?:on|for|at|over|in|during|last) /, ""), now); return p && { ...p, to: Math.min(p.to, end), words: `${/^(?:in|during) /.test(text) ? "in" : "on"} ${p.words}` };
}
/** The sentence with @0, @1 where its stretches of time stood, and those stretches. */
function periodsIn(text, now) {
  const found = [], pattern = rule(`(?<![\\w@])(?:${MORE}|${PERIOD}|(?:for |of )?${BARE}(?! \\d))(?![\\w'])`, "gi"); let fresh = false, lost = false;
  const rest = text.replace(pattern, said => {
    const low = said.toLowerCase(), more = rule(`^${MORE}$`).test(low), bare = rule(`^(?:for |of )?(${BARE})$`).exec(low);
    if (/^(?:(?:of )?all time|ever|so far|in total|altogether|(?:up )?(?:to|until) now)$/.test(low)) return " ";
    const p = more ? longer(low, now) : bare ? periodOf(`in ${bare[1].replace(/^sept$/, "september")}`, now) : periodOf(low, now) ?? periodOf(low.replace(/^(?:for|from|of|in|over|during) /, ""), now); if (!p) { lost = true; return said; }
    fresh ||= more || !!bare; return ` @${found.push(p) - 1} `;
  }).replace(/\s+/g, " ").trim();
  return { rest, found, fresh, lost };
}

// ---- what was spent ----
const WITHOUT = "(?:,? (?:without|not (?:counting|including)|excluding|leaving out|besides|except(?: for)?|other than|apart from|aside from|but not|minus)| on (?:everything|all) (?:but|except(?: for)?|besides|other than)) (?:the |my )?(.+)";
/** "Gas and coffee" is two things, unless something was written down under that whole name. */
function things(what, rows) {
  const name = tidyWhat(what.replace(/ (?:trips?|runs?|bills?|purchases?|expenses?)$/i, "")), one = tidyWhat(what), has = each => rows.some(row => isFor(row, each));
  if (/^grocery$/i.test(name) && has("groceries")) return ["groceries"]; if (has(one)) return [one]; if (has(name)) return [name];
  if (/^(?:groceries|(?:grocery )?store|supermarket)$/i.test(name) || /^grocer(?:y|ies)(?: shopping)?$/i.test(name)) return has("groceries") ? ["groceries"] : null;
  const parts = what.split(/,? (?:and|&|plus|or) |, ?/).map(tidyWhat).filter(Boolean); return parts.length > 1 && parts.length < 7 && parts.every(part => fits(part) && part.length < 30) && parts.some(has) ? parts : null;
}
const sum = rows => cents(rows.reduce((all, row) => all + row.value, 0)), onlyOne = rows => new Set(rows.map(row => row.unit)).size === 1;
function spent(text, rest, period, { book, now }) {
  const all = book.of("money"); if (!all.length) return null;
  const inside = period ? all.filter(row => row.at >= period.from && row.at < period.to) : all, span = period ? ` ${period.words}` : ` since ${dateWords(all[0].at)}`, about = { kind: "money" }, none = { reply: `Nothing is written down${span}.`, lately: about }, when = row => dayWords(row.at, now), sign = all.at(-1).unit;
  // How many days the stretch had so far, from the first entry on.
  const long = Math.max(1, Math.round((Math.min(period?.to ?? Infinity, dayStart(now, 1).getTime()) - Math.max(period?.from ?? 0, dayStart(all[0].at).getTime())) / DAY)), count = `over ${days(long)}`; let hit;
  const plainly = list => ({ reply: list.length > 1 ? `${total(list)}${span}.\n\n${list.slice(-12).reverse().map(r => `- ${capital(when(r).replace(/^on /, ""))}: ${line(r)}`).join("\n")}${list.length > 12 ? `\n\nThose are the last 12 of ${list.length}.` : ""}` : `${total(list)}${span}: ${list[0].text || "nothing said about what for"}, ${when(list[0])}.`, lately: about });

  if ((hit = rule(`^(?:how much|what) did i spend${WITHOUT}$`).exec(rest) ?? rule(`^(?:total|(?:what(?:'s| is| was) )?my(?: total)?) spending${WITHOUT}$`).exec(rest))) {
    const parts = things(hit[1], all); if (!parts) return null; const left = inside.filter(row => !parts.some(part => isFor(row, part))), out = inside.filter(row => !left.includes(row)); if (!inside.length) return none;
    return { reply: `${left.length ? total(left) : "Nothing"}${span} without ${listed(parts)}${out.length ? ` (${total(out)})` : ", and none of that was written down anyway"}.`, lately: about };
  }
  const which = rule("^(?:did i spend|do i spend) more(?: money)? on (.+?) (?:or|than)(?: on)? (.+)$").exec(rest) ?? rule("^(?:how much )(more|less) (?:did|do) i spend on (.+?) than(?: on)? (.+)$").exec(rest);
  if (which) {
    const [a, b] = which.slice(-2).map(tidyWhat), [one, two] = [a, b].map(what => inside.filter(row => isFor(row, what))); if (![...one, ...two].length || !fits(a) || !fits(b) || !onlyOne([...one, ...two])) return null;
    const by = cents(sum(one) - sum(two)), unit = [...one, ...two][0].unit, [more, less] = by >= 0 ? [a, b] : [b, a]; if (!by) return { reply: `The same on both${span}: ${cash(sum(one), unit)}.`, lately: about };
    return { reply: `${cash(Math.abs(by), unit)} more on ${more}${span}: ${cash(Math.max(sum(one), sum(two)), unit)} on ${more} and ${cash(Math.min(sum(one), sum(two)), unit)} on ${less}.`, lately: about };
  }
  if ((hit = /^(?:how much|what) (?:did|do) i spend(?: on average)?(?: (?:a|per|each|every) day| on average (?:a|per|each) day| on average| daily)$/i.exec(rest) ?? /^what(?:'s| is| was) my (?:average daily spending|daily (?:average|spending)|average spending (?:a|per) day)$/i.exec(rest)) && period) {
    if (!inside.length) return none; return { reply: `About ${listed([...new Set(inside.map(row => row.unit))].map(unit => cash(cents(sum(inside.filter(row => row.unit === unit)) / long), unit)))} a day${span}: ${total(inside)} ${count}.`, lately: about };
  }
  if (!period && (hit = /^what(?:'s| is) the average (?:i|that i) spend(?: on (.+?))? (?:a|per|each|every) (day|week|month)$/i.exec(rest))) return answerTrack({ do: "usual", what: hit[1] ? tidyWhat(hit[1]) : "", per: hit[2].toLowerCase() }, book, { now });
  if ((hit = /^(?:(?:what(?:'s| is| was) )?(?:my|the) average|what(?:'s| is| was) the average cost of (?:my|a|an)) (?!daily|weekly|monthly|spending)(.+)$/i.exec(rest) ?? rule("^how much do i (?:usually |normally |typically )?spend (?:each time|every time|when|whenever) i (?:buy|get|go to|go for|go out for|order|pay for) (?:the |my |a |some )?(.+)$").exec(rest) ?? /^how much does (?:my |a |an )?(.+?) (?:usually|normally|typically) cost(?: me)?$/i.exec(rest) ?? /^how much (?:is|does) (?:my |an )average (.+?)(?: cost(?: me)?)?$/i.exec(rest))) {
    const parts = things(hit[1], all), got = parts && inside.filter(row => parts.some(part => isFor(row, part))); if (!got?.length || !onlyOne(got)) return null;
    return { reply: got.length === 1 ? `Only one is written down${period ? span : ""}: ${line(got[0])}, ${when(got[0])}.` : `${cash(cents(sum(got) / got.length), got[0].unit)} on average for ${listed(parts)}${period ? span : ""}, from ${got.length} times. The lowest was ${cash(Math.min(...got.map(r => r.value)), got[0].unit)} and the highest ${cash(Math.max(...got.map(r => r.value)), got[0].unit)}.`, lately: about };
  }
  if (/^(?:what|which)(?: was the)? day did i spend (?:the )?most(?: money)?(?: on)?$|^(?:what|which)(?: day)? was my (?:most expensive|biggest spending|priciest) day$|^when did i spend the most(?: money)?$|^what(?:'s| is| was) the most i(?:'ve| have)?(?: ever)? spent in (?:a|one) (?:single )?day$/i.test(rest)) {
    const own = inside.filter(row => row.unit === sign); if (!own.length) return none; const sums = new Map(); for (const row of own) { const day = dayStart(row.at).getTime(); sums.set(day, [...sums.get(day) ?? [], row]); }
    const [day, list] = [...sums].reduce((a, b) => sum(b[1]) > sum(a[1]) ? b : a); return { reply: `${capital(dayWords(day, now))}: ${list.length === 1 ? line(list[0]) : `${total(list)} (${listed(list.map(line))})`}. That was the most in one day${span}.`, lately: about };
  }
  if (/^(?:what(?:'s| is| was) |show me )?(?:my |the )?(?:smallest|cheapest|lowest|least expensive) (?:expense|purchase|thing i bought)$/i.test(rest)) {
    const own = inside.filter(row => row.unit === sign); if (!own.length) return none; const low = own.reduce((a, b) => b.value <= a.value ? b : a); return { reply: `The smallest${span} is ${line(low)}, ${when(low)}.`, lately: about };
  }
  if ((hit = rule(`^(?:(?:what(?:'re| are| were|'s| is| was)|show(?: me)?|list|give me) )?(?:my |the )?(?:top )?(${NUMBER})? ?(?:top |biggest |largest |highest |most expensive )+(?:expenses|purchases|things i (?:bought|spent money on)|spendings?)$`).exec(rest) ?? rule(`^(?:(?:what(?:'re| are| were)|show(?: me)?|list|give me) )?(?:my |the )?top (${NUMBER}) (?:expenses|purchases)$`).exec(rest))) {
    const most = Math.min(12, Math.max(2, hit[1] ? numberOf(hit[1]) : 5)), own = inside.filter(row => row.unit === sign).sort((a, b) => b.value - a.value || b.at - a.at).slice(0, most); if (!own.length) return none;
    return { reply: `The largest${span}:\n\n${own.map(row => `- ${capital(line(row))}, ${when(row)}`).join("\n")}`, lately: about };
  }
  if ((hit = /^(?:what|how many|how much|which) (?:percent|percentage|share|part)(?: of (?:my |the )?(?:spending|money|expenses|total))? (?:was|were|is|are|goes?|went|did i spend|do i spend|have i spent)(?: to| on| for)? (?:my |the )?(.+)$/i.exec(rest) ?? /^how much of my (?:spending|money|expenses) (?:is|was|goes?|went)(?: to| on| for)? (?:my |the )?(.+)$/i.exec(rest))) {
    const parts = things(hit[1], all), own = inside.filter(row => row.unit === sign), got = parts && own.filter(row => parts.some(part => isFor(row, part))); if (!parts || !own.length) return null;
    return { reply: `${Math.round(sum(got) / sum(own) * 100)}%: ${got.length ? total(got) : "nothing"} of the ${total(own)}${span} went to ${listed(parts)}.`, lately: about };
  }
  if ((hit = /^how much (?:was|were) (?:my|our|the) (?:last|latest|most recent) (.+)$/i.exec(rest) ?? /^(?:how much|what) did my (?:last|latest|most recent) (.+?) cost(?: me)?$/i.exec(rest) ?? /^how much did i spend (?:the )?last time(?: that)? i (?:bought|got|went to|went for|went out for|paid for|paid|ordered|had) (?:the |my |a |some )?(.+)$/i.exec(rest) ?? /^how much did i spend on (.+?) (?:the )?last time$/i.exec(rest))) {
    const parts = things(hit[1], all), last = parts && all.findLast(row => parts.some(part => isFor(row, part))); return last ? { reply: `${capital(line(last))}, ${when(last)}.`, lately: about } : null;
  }
  // ---- one by one ----
  const sums_ = rows => rows.slice(-10).reverse().map(row => `- ${capital(when(row).replace(/^on /, ""))}: ${line(row)}`).join("\n") + (rows.length > 10 ? `\n\nThose are the last 10 of ${rows.length}.` : "");
  if (/^what(?: all)? did i (?:buy|pay for|spend (?:my |the )?(?:money )?on|spend my money)$/i.test(rest) && period) return inside.length ? plainly(inside) : none;
  if (/^how many (?:expenses|purchases|things|payments)(?: did i (?:have|make|buy|write down|log)| are there)$/i.test(rest) && (period || !/things/i.test(rest))) return inside.length ? { reply: `${inside.length}${span}: ${total(inside)}.`, lately: about } : none;
  if ((hit = rule(`^(?:(?:list|show(?: me)?|what (?:are|were)|how many|which)(?: of)? (?:my |the )?|(?:did i|what did i) (?:have|make|buy) (?:any |anything )?)?(?:(?:expenses|purchases|things|payments|anything) )?(?:(?:that )?(?:were|was|cost|are) )?(over|above|under|below|more than|less than|at least) [$€£]?(${NUMBER})(?: ?(?:dollars|bucks|euros|pounds|[$€£]))?(?: (?:did i (?:make|have|buy)|on (?:anything|one thing)))?$`).exec(rest) ?? rule(`^did i (?:go|spend) (over|above|more than) [$€£]?(${NUMBER})(?: ?(?:dollars|bucks|euros|pounds))? on (?:anything|one thing|something|any one thing)$`).exec(rest)) && /expense|purchase|anything|thing|payment|buy/i.test(rest)) { const many_ = numberOf(hit[2]), got = inside.filter(row => row.unit === sign && (/under|below|less/i.test(hit[1]) ? row.value < many_ : /least/i.test(hit[1]) ? row.value >= many_ : row.value > many_)), edge = `${hit[1].toLowerCase()} ${cash(many_, sign)}`; return { reply: got.length ? `${capital(times(got.length))}${span} ${edge}: ${total(got)}.\n\n${sums_(got)}` : `Nothing ${edge} is written down${span}.`, lately: about }; }
  if ((hit = /^what(?:'s| is| was) the (most|least)(?: money)? (?:that )?(?:i(?:'ve| have)?|i) (?:ever )?(?:spent|paid|spend)(?: (?:on|for) (.+?))?(?: (?:ever|at once|in one go))?$/i.exec(rest))) { const parts = hit[2] && !/^(?:anything|one thing|something)$/i.test(hit[2]) ? things(hit[2], all) : [], rows = inside.filter(row => row.unit === sign && (!parts?.length || parts.some(part => isFor(row, part)))); if (!parts || !rows.length) return null; const one = rows.reduce((a, b) => (/most/i.test(hit[1]) ? b.value > a.value : b.value < a.value) ? b : a); return { reply: `${capital(line(one))}, ${when(one)}.`, lately: about }; }
  if ((hit = /^how much (?:money )?(?:went|goes|has gone) (?:to|on|for|toward|towards|into) (.+)$/i.exec(rest))) { const parts = things(hit[1], all); if (!parts) return null; const got = inside.filter(row => parts.some(part => isFor(row, part))); return got.length ? { ...plainly(got), reply: plainly(got).reply.replace(span, ` on ${listed(parts)}${span}`) } : { reply: `Nothing is written down for ${listed(parts).replace(/ and /, " or ")}${span}.`, lately: about }; }
  if ((hit = /^how (?:long|many days)(?: has it been| is it)? since i(?: last)? (?:bought|got|paid(?: for)?|went to|ordered) (?:the |my |a |an |some )?(.+)$/i.exec(rest))) { const parts = things(hit[1], all), last = parts && all.findLast(row => parts.some(part => isFor(row, part))); if (!last) return null; const back = Math.round((dayStart(now) - dayStart(last.at)) / DAY); return { reply: `${back ? capital(days(back)) : "It was today"}: ${line(last)}${back ? `, ${when(last)}` : ""}.`, lately: about }; }
  if (/^how (?:many times|often) did i (?:eat|go) out(?: to eat)?$/i.test(rest)) { const got = inside.filter(row => isFor(row, "eating out")); return got.length ? { reply: `${capital(times(got.length))}${span}: ${total(got)} on eating out.`, lately: about } : null; }
  if ((hit = /^(?:what(?:'s| is| was) )?(?:my )?average (?:spending|expenses)(?: (?:(?:a|per|each) )?(day|week|month))?$/i.exec(rest)) && !period) return answerTrack({ do: "usual", what: "", per: hit[1]?.toLowerCase() ?? "week" }, book, { now });
  if (/^how much (?:did|have) i saved?(?: compared to| over)?$/i.test(rest) && /compared/i.test(text) && period && /^in /.test(period.words)) return answerTrack({ do: "compare", span: "month", what: "" }, book, { now });
  if ((hit = /^(?:how much|what) did i spend(?: on (.+?))? on (weekends|weekdays|(?:mon|tues|wednes|thurs|fri|satur|sun)days)$/i.exec(rest))) { const which_ = hit[2].toLowerCase(), day = ["sun", "mon", "tues", "wednes", "thurs", "fri", "satur"].findIndex(name => which_.startsWith(name) && which_.endsWith("days")), parts = hit[1] ? things(hit[1], all) : []; if (!parts) return null; const got = inside.filter(row => { const on = new Date(row.at).getDay(); return (which_ === "weekends" ? on === 0 || on === 6 : which_ === "weekdays" ? on > 0 && on < 6 : on === day) && (!parts.length || parts.some(part => isFor(row, part))); }); return { reply: got.length ? `${total(got)}${parts.length ? ` on ${listed(parts)}` : ""} on ${hit[2].replace(/^[a-z](?=.*days$)(?!eekdays)/i, c => c.toUpperCase())}${span}, ${times(got.length)}.` : `Nothing is written down on ${hit[2]}${span}.`, lately: about }; }
  if (/^how many days (?:did|have) i (?:not |go(?:ne)? without )(?:spend|spent|spending)(?: any(?:thing| money)?| money)?$|^how many no[- ]spend days(?: did i have)?$|^(?:on )?how many days did i spend nothing$/i.test(rest)) {
    const busy = new Set(inside.map(row => dayStart(row.at).getTime())).size; return { reply: `${long - busy || "None"} of the ${days(long)}${span} ${long - busy === 1 ? "has" : "have"} nothing written down.`, lately: about };
  }
  if ((hit = /^how (?:often|many times) (?:a|per|each) (day|week|month) do i (?:buy|get|go to|go for|go out for|order|pay for|spend money on) (?:the |my |a |some )?(.+)$/i.exec(rest))) {
    const parts = things(hit[2], all), got = parts && inside.filter(row => parts.some(part => isFor(row, part))), size = { day: 1, week: 7, month: 365.25 / 12 }[hit[1].toLowerCase()]; if (!got?.length || long < Math.max(2, size)) return null;
    return { reply: `About ${figure(Math.round(got.length / long * size * 10) / 10)} times a ${hit[1].toLowerCase()}: you wrote down ${listed(parts)} ${times(got.length)}${span}.`, lately: about };
  }
  if (!period && /^(?:is my spending (?:going )?(?:up|down)(?: or (?:up|down))?|am i (?:spending|overspending)(?: (?:more|less|too much))?(?: than (?:usual|normal))?)$/i.test(rest)) return answerTrack({ do: "compare", span: "month", what: "" }, book, { now });
  if (/^(?:how much )?is my spending(?: up| down| higher| lower| more| less)(?: or (?:up|down|higher|lower|more|less))?(?: (?:from|than|compared to))?$/i.test(rest) && (!period || /^in /.test(period.words))) return answerTrack({ do: "compare", span: "month", what: "" }, book, { now });
  // "Gas last month", "December spending", "how much on coffee this month": no verb, but something in the log and a time.
  // "Lunch today" alone may be a plan, and "how much for gas" a price.
  const ago = period && !/^(?:today|yesterday|this week|(?:last|this) weekend|on )/.test(period.words);
  const bare = /^(?:total |all )?(?:my )?(?:total )?(?:spending|expenses|spent)(?: in| for| of)?(?: (?:on|for) (.+))?$/i.exec(rest) ?? (period ? /^(?:how much|total)(?: money)? (?:on|for) (.+)$/i : /^(?:how much on|total (?:on|for)) (.+)$/i).exec(rest) ?? /^(.+?) (?:spending|expenses)$/i.exec(rest) ?? (ago ? /^([\p{L}' ]{2,30})$/iu.exec(rest) : null);
  const what = bare ? bare[1] : rule("^(?:how much|what) did i spend(?: (?:on|for|at) (.+?))$").exec(rest)?.[1]; if (!bare && !what) return null;
  const parts = what ? things(what, all) : []; if (!parts || !what && !period) return null;
  // One thing the plain way is answered where it always was.
  if (!bare && parts.length < 2 && parts[0] === tidyWhat(what)) return null;
  const got = parts.length ? inside.filter(row => parts.some(part => isFor(row, part))) : inside;
  if (parts.length < 2) { const asked = { do: "ask", kind: "money", what: parts[0] ?? "", period }; if (rest === what && !got.length) return null; return { ...answerTrack(asked, book, { now }), lately: { kind: "money", asked } }; }
  if (!got.length) return { reply: `Nothing is written down for ${listed(parts).replace(/ and /, " or ")}${span}.`, lately: about };
  return { reply: `${total(got)} on ${listed(parts)}${span}.\n\n${parts.map(part => { const own = got.filter(row => isFor(row, part)); return `- ${capital(part)}: ${own.length ? `${total(own)}${own.length > 1 ? `, ${times(own.length)}` : ""}` : "nothing"}`; }).join("\n")}`, lately: about };
}

// ---- steps, runs, walks and workouts ----
/** Steps are counted by the day, and never together with miles. */
function steps(rest, period, { book, now }) {
  const ask = rule("^(?:how many steps (?:(?:a|per|each|every) day )?(?:do|did|have) i (?:walk|take|taken|get|gotten|do|done)(?: in)?|(?:what(?:'s| is| was| are) )?my (?:average|usual)(?: daily)? steps?(?: count)?)(?: (?:(?:a|per|each|every) day|daily))?(?: on average)?$").test(rest) && (/\bday\b|daily|average|usual/i.test(rest)), top = !ask && /^(?:what|which) day did i (?:walk|take|get|do) (?:the )?(most|least|fewest) steps$|^(?:what(?:'s| is| was) )?my (best|highest|lowest|worst) (?:day for steps|steps? (?:day|count)|steps)$/i.exec(rest); if (!ask && !top) return null;
  const sums = new Map(); for (const row of book.of("exercise", period?.from, period?.to)) if (row.unit === "steps") { const day = dayStart(row.at).getTime(); sums.set(day, { ...row, value: (sums.get(day)?.value ?? 0) + row.value }); } if (!sums.size) return null;
  const list = [...sums.values()], span = period ? ` ${period.words}` : "", low = top && /least|few|low|worst/i.test(top[1] ?? top[2]), one = list.reduce((a, b) => (low ? b.value < a.value : b.value > a.value) ? b : a);
  return { reply: top ? `${capital(dayWords(one.at, now))}: ${amount(one)}.` : list.length === 1 ? `Only one day has steps written down: ${amount(one)}, ${dayWords(one.at, now)}.` : `About ${amount({ ...one, value: Math.round(list.reduce((a, r) => a + r.value, 0) / list.length) })} a day${span}, over the ${list.length} days you told me about.`, lately: { kind: "exercise" } };
}
function moved(rest, period, { book, now }) {
  const walked = steps(rest, period, { book, now }); if (walked) return walked;
  const all = book.of("exercise").filter(row => row.unit !== "steps"); if (!all.length) return null;
  const E = `(${EXERCISE}|exercised?|work(?:ed)? out|workouts?|runs|walks|hikes|swims|bike rides|rides)`, nameOf = word => { const move = moveOf(word) ?? moveOf(word.replace(/s$/i, "")); return !move || move === "workout" || /^(?:exercise|work)/i.test(word) ? "" : move; }, span = period ? ` ${period.words}` : ` since ${dateWords(all[0].at)}`, about = { kind: "exercise" };
  const of = name => (period ? all.filter(row => row.at >= period.from && row.at < period.to) : all).filter(row => !name || row.text === name), when = row => dayWords(row.at, now), called = name => name ? ` (${name})` : "";
  // Miles and minutes are not added up: what most entries are told in.
  const main = rows => { const units = new Map(); for (const row of rows) units.set(row.unit, (units.get(row.unit) ?? 0) + 1); const unit = [...units].sort((a, b) => b[1] - a[1])[0]?.[0]; return rows.filter(row => row.unit === unit); }, size = (rows, value) => amount({ ...rows[0], value: Math.round(value * 100) / 100 }), none = name => ({ reply: `Nothing is written down about ${name ? `a ${name}` : "exercise"}${span}.`, lately: about }); let hit;
  const per = /(?:^|\s)(?:a|per|each|every) (day|week|month)\b/i.exec(rest), flat = rest.replace(/ (?:a|per|each|every) (?:day|week|month)\b/i, "").replace(/ on average\b|\busually |\bnormally |\btypically /gi, " ").replace(/\s+/g, " ").trim();
  if (per && (hit = rule(`^how (?:much|far|long|often|many (miles|minutes|hours|kilometers|km|times))(?: exercise)? (?:do|did|have|am) i (?:been )?(?:go (?:for a )?)?${E}$`).exec(flat))) {
    const rows = of(nameOf(hit[2])), first = Math.max(period?.from ?? 0, dayStart(all[0].at).getTime()), long = Math.max(1, Math.round((Math.min(period?.to ?? Infinity, dayStart(now, 1).getTime()) - first) / DAY)), part = { day: 1, week: 7, month: 365.25 / 12 }[per[1].toLowerCase()]; if (!rows.length) return none(nameOf(hit[2])); if (long < part) return null;
    const often = /^times$/i.test(hit[1] ?? "") || /^how often/i.test(flat), own = main(rows), each = often ? rows.length / long * part : own.reduce((a, r) => a + r.value, 0) / long * part;
    return { reply: `About ${often ? `${figure(Math.round(each * 10) / 10)} times` : size(own, Math.round(each * 10) / 10)} a ${per[1].toLowerCase()}${called(nameOf(hit[2]))}: ${often ? times(rows.length) : moveTotal(own)}${span}, over ${days(long)}.`, lately: about };
  }
  if ((hit = rule(`^(?:what(?:'s| is| was) )?(?:my )?average (?:length of (?:my |a )?)?${E}(?: distance| length| time)?$`).exec(flat) ?? (/on average|usually|normally|typically/i.test(rest) ? rule(`^how (?:far|long|much) (?:do|did) i ${E}$`).exec(flat) : null))) {
    const name = nameOf(hit[1]), rows = main(of(name)); if (!rows.length) return none(name); return { reply: rows.length === 1 ? `Only one is written down${period ? span : ""}: ${line(rows[0])}, ${when(rows[0])}.` : `${capital(size(rows, rows.reduce((a, r) => a + r.value, 0) / rows.length))} on average${called(name)}${span}, from ${rows.length} times.`, lately: about };
  }
  if ((hit = rule(`^how many days (?:did|have) i (?:go (?:for a )?)?${E}$`).exec(rest))) { const name = nameOf(hit[1]), rows = of(name), on = new Set(rows.map(row => dayStart(row.at).getTime())).size; return rows.length ? { reply: `On ${days(on)}${span}${called(name)}: ${moveTotal(rows)}.`, lately: about } : none(name); }
  if ((hit = rule(`^(?:how many (?:times|days) (?:did|have) i (?:do )?|how (?:many|often) )(exercised?|work(?:ed)? out|workouts?)(?: (?:did|have) i (?:do|done|have|had|get|got)(?: in)?)?$`).exec(rest) ?? rule(`^(?:how many|number of) (?:times i )?${E}$`).exec(rest))) { const name = nameOf(hit[1]), rows = of(name); return rows.length ? { reply: `${capital(times(rows.length))}${span}: ${moveTotal(rows)}${called(name)}.`, lately: about } : none(name); }
  if ((hit = rule(`^(?:(?:what|which|when|how (?:long|far)) (?:is|was|'s)|what's) my (?:shortest|worst) ${E}$`).exec(rest))) { const rows = main(of(nameOf(hit[1]))); if (!rows.length) return none(nameOf(hit[1])); const low = rows.reduce((a, b) => b.value <= a.value ? b : a); return { reply: `The shortest${period ? span : ""} was ${line(low)}, ${when(low)}.`, lately: about }; }
  if ((hit = rule(`^(?:what|which) day did i ${E} (?:the )?(?:farthest|furthest|most|longest)$`).exec(rest))) { const rows = main(of(nameOf(hit[1]))), sums = new Map(); if (!rows.length) return none(nameOf(hit[1])); for (const row of rows) { const day = dayStart(row.at).getTime(); sums.set(day, (sums.get(day) ?? 0) + row.value); } const [day, value] = [...sums].reduce((a, b) => b[1] > a[1] ? b : a); return { reply: `${capital(dayWords(day, now))}: ${size(rows, value)}${called(nameOf(hit[1]))}.`, lately: about }; }
  if ((hit = rule(`^how (?:long|many days)(?: has it been| is it)? since (?:my last ${E}|i(?:'ve)?(?: last)? ${E})$`).exec(rest))) { const name = nameOf(hit[1] ?? hit[2]), last = all.findLast(row => !name || row.text === name); if (!last) return none(name); const back = Math.round((dayStart(now) - dayStart(last.at)) / DAY); return { reply: `${back ? capital(days(back)) : "It was today"}${back ? `. The last one was ${when(last)}` : ""}: ${line(last)}.`, lately: about }; }
  if ((hit = rule(`^when did i ${E} (${NUMBER}) (miles?|minutes?|hours?|kilometers?|km)$`).exec(rest))) { const name = nameOf(hit[1]), unit = /^mile/i.test(hit[3]) ? "mi" : /^k/i.test(hit[3]) ? "km" : "min", many = numberOf(hit[2]) * (/^hour/i.test(hit[3]) ? 60 : 1), rows = of(name).filter(row => row.unit === unit && Math.abs(row.value - many) < .05); return rows.length ? { reply: `${capital(listed(rows.slice(-5).map(when)))}.`, lately: about } : of(name).length ? { reply: `No ${name || "workout"} of ${hit[2]} ${hit[3]} is written down${span}.`, lately: about } : null; }
  if ((hit = rule(`^(?:what(?:'s| is| was) )?(?:my )?(?:total )?(miles|mileage|kilometers|minutes|workouts|runs|walks)(?: (run|ran|walked|biked))?$`).exec(rest)) && period) { const unit = { miles: "mi", mileage: "mi", kilometers: "km", minutes: "min" }[hit[1].toLowerCase()], name = nameOf(hit[2] ?? hit[1]), rows = of(name).filter(row => !unit || row.unit === unit); return rows.length ? { reply: `${capital(unit ? moveTotal(rows) : times(rows.length))}${called(name)}${span}${unit ? "" : `: ${moveTotal(rows)}`}.`, lately: about } : null; }
  return null;
}

// ---- sleep, water, weight, blood pressure ----
function body(rest, period, { book, now }) {
  const span = period ? ` ${period.words}` : "", of = kind => period ? book.of(kind, period.from, period.to) : book.of(kind), when = row => dayWords(row.at, now).replace("today", "last night"); let hit;
  if (period && /\blast night\b/i.test(period.asked ?? "") && book.of("sleep").length) period = { ...periodOf("today", now), words: "last night", asked: "" };
  const since = kind => period ? span : ` since ${dateWords(book.of(kind)[0].at)}`, none = (kind, name) => book.of(kind).length ? { reply: `No ${name} is written down${span}.`, lately: { kind } } : null, flat = rest.replace(/ on average\b|\busually |\bnormally |\btypically /gi, " ").replace(/\s+/g, " ").trim(), mean = rows => rows.reduce((a, r) => a + r.value, 0) / rows.length;
  // ---- sleep ----
  const nights = () => { const sums = new Map(); for (const row of of("sleep")) { const day = dayStart(row.at).getTime(); sums.set(day, { ...row, value: (sums.get(day)?.value ?? 0) + row.value }); } return [...sums.values()]; };
  if ((hit = /^(?:(?:what|which|when)(?:'s| is| was) )?(?:my )?(best|worst|longest|shortest)(?: night| sleep| night'?s? (?:of )?sleep)(?: of sleep)?$/i.exec(rest) ?? /^(?:what|which) night did i sleep (?:the )?(best|worst|most|least|longest|shortest)$/i.exec(rest))) { const rows = nights(); if (!rows.length) return none("sleep", "sleep"); const top = /best|longest|most/i.test(hit[1]), one = rows.reduce((a, b) => (top ? b.value >= a.value : b.value <= a.value) ? b : a); return { reply: `The ${top ? "longest" : "shortest"} night${since("sleep").replace(/,.*$/, "")} was ${hours(one.value)}, ${when(one)}.`, lately: { kind: "sleep" } }; }
  if (/^how (?:many hours|much)(?: of)?(?: sleep)? (?:did|have) i (?:sleep|slept|get|got)(?: in all| total)?$/i.test(rest) && /sle(?:ep|pt)/i.test(rest) && /\b(?:in total|altogether|in all|total)\b/i.test(period?.asked ?? "")) { const rows = nights(); return rows.length ? { reply: `${capital(hours(rows.reduce((a, r) => a + r.value, 0)))} of sleep in all${since("sleep")}, over ${rows.length} ${rows.length === 1 ? "night" : "nights"}.`, lately: { kind: "sleep" } } : none("sleep", "sleep"); }
  if ((hit = rule(`^how many nights (?:did|have) i (?:sleep|slept|get|got) (?:(less|fewer|more|under|over|at least) (?:than )?)?(${NUMBER}) (?:or more )?hours(?: of sleep)?$`).exec(rest))) { const line_ = numberOf(hit[2]), rows = nights(), got = rows.filter(row => !hit[1] || /at least/i.test(hit[1]) ? row.value >= line_ : /more|over/i.test(hit[1]) ? row.value > line_ : row.value < line_); return rows.length ? { reply: `${got.length} of the ${rows.length} nights written down${since("sleep")}${got.length && got.length < 8 ? `: ${listed(got.map(row => `${hours(row.value)} ${when(row)}`))}` : ""}.`, lately: { kind: "sleep" } } : none("sleep", "sleep"); }
  if (/^(?:am|was|have) i (?:sleeping|been sleeping|getting|been getting)(?: enough)?(?: sleep)?(?: enough)?$|^(?:do|did) i (?:sleep|get) enough(?: sleep)?$|^how much sleep am i getting$/i.test(rest) && book.of("sleep").length) { const p = period ?? periodOf("last 7 days", now), rows = book.of("sleep", p.from, p.to); if (!rows.length) return none("sleep", "sleep"); const over = new Set(rows.map(row => dayStart(row.at).getTime())).size, each = rows.reduce((a, r) => a + r.value, 0) / over; return { reply: `${p.words === "last night" ? `${capital(hours(each))} last night.` : `${capital(hours(each))} a night ${p.words}, over the ${over === 1 ? "one night" : `${over} nights`} you told me about.`}${/enough/i.test(rest) ? ` Most grown-ups need at least 7 hours, so that is ${each >= 7 ? "enough for most people" : "less than most people need"}.` : ""}`, lately: { kind: "sleep" } }; }
  if (/^(?:my )?average (?:hours of )?sleep$|^how (?:many hours|much)(?: of)? sleep (?:did|do) i average$|^(?:what was|how(?:'s| is| was| has)) my sleep(?: been)?(?: like)?$/i.test(flat) && book.of("sleep").length) return answerTrack({ do: "ask", kind: "sleep", period }, book, { now });
  // ---- water ----
  const wet = book.of("water").length > 0;
  if (wet && (/^(?:what(?:'s| is| was) )?my average water(?: intake)?(?: (?:a|per|each) day)?$/i.test(flat) || /^how (?:much|many (?:glasses|cups|bottles|ounces)(?: of)?)(?: water)? (?:do|did|have) i (?:drink|have|drunk)(?: of water)? (?:(?:a|per|each|every) day|daily)$/i.test(flat.replace(/^(.+?)( (?:a|per|each|every) day)( (?:do|did|have) i .+)$/i, "$1$3$2")) || /^how much water (?:do|did) i drink$/i.test(flat) && flat !== rest)) return answerTrack({ do: "ask", kind: "water", period, pick: "mean" }, book, { now });
  if (wet && /^how many (?:glasses|cups|bottles|ounces)(?: of water)? (?:have|did) i (?:had|have|drunk|drink|drank)(?: of water)?$/i.test(rest)) return answerTrack({ do: "ask", kind: "water", period: period ?? periodOf("today", now) }, book, { now });
  if (wet && (hit = /^(?:what|which) day did i drink (?:the )?(most|least)(?: water)?$/i.exec(rest))) { const sums = new Map(); for (const row of of("water")) { const day = dayStart(row.at).getTime(); sums.set(day, [...sums.get(day) ?? [], row]); } if (!sums.size) return none("water", "water"); const size = list => list.reduce((a, r) => a + toMl(r), 0), [day, list] = [...sums].reduce((a, b) => (/most/i.test(hit[1]) ? size(b[1]) > size(a[1]) : size(b[1]) < size(a[1])) ? b : a); return { reply: `${capital(dayWords(day, now))}: ${waterTotal(list)}.${/least/i.test(hit[1]) ? " Days with nothing written down are not counted." : ""}`, lately: { kind: "water" } }; }
  if (wet && !period && (hit = rule(`^how many more (glasses|cups|bottles|ounces)(?: of water)? (?:do i need |do i have |should i drink |to go )?(?:to (?:drink |have )?)?(?:(?:to |until |till )?(?:get to |reach |hit |make |i (?:hit|reach|get to) ))?(${NUMBER})(?: glasses| cups)?(?: today)?$`).exec(rest))) { const unit = { glasses: "glass", cups: "cup", bottles: "bottle", ounces: "oz" }[hit[1].toLowerCase()], rows = book.of("water", dayStart(now).getTime()); if (rows.some(row => row.unit !== unit)) return null; const had = rows.reduce((a, r) => a + r.value, 0), goal = numberOf(hit[2]), left = goal - had, say = value => amount({ kind: "water", unit, value: Math.round(value * 10) / 10 }); return { reply: left > 0 ? `${capital(say(left))} more: you had ${had ? say(had) : "none"} so far today.` : `You are there: ${say(had)} so far today.`, lately: { kind: "water" } }; }
  // ---- weight ----
  const weights = book.of("weight"), last = weights.at(-1); if (last) {
    const to = value => ({ ...last, value: Math.round(Math.abs(value) * 10) / 10 }), day = row => dayWords(row.at, now);
    if ((hit = rule(`^(?:how far (?:am i|off am i|away am i) (?:from|off)|how (?:much|many (?:more )?(?:pounds|kilos))(?: more)?(?: weight)? (?:do|must|should) i (?:still )?(?:have|need)(?: left)? to (?:lose|gain)(?: (?:to (?:get (?:down )?to|be|reach|weigh|hit)|until|for))?|how (?:much|many (?:pounds|kilos))(?: (?:left|to go))? (?:until|till|to) (?:i(?:'m| am| reach| weigh| hit) )?) (${NUMBER}) ?(${LB})?$`).exec(rest))) { const goal = numberOf(hit[1]), by = last.value - goal; if (Math.abs(by) / last.value > .5) return null; return { reply: by ? `${capital(amount(to(by)))} ${by > 0 ? "to lose" : "to gain"}: your last weight was ${amount(last)}, ${day(last)}.` : `You are there: your last weight was ${amount(last)}, ${day(last)}.`, lately: { kind: "weight" } }; }
    const change = /^how (?:much(?: weight)?|many (?:pounds|lbs|kilos)) (?:did|have) i (lose|lost|gain|gained)(?: since i (?:started|began))?$/i.exec(rest) ?? /^how (?:has|did) my weight (?:changed?|gone|go|going)$/i.exec(rest), rate = /^how much(?: weight)? (?:do|did|am|have) i (?:lose|lost|losing|gain|gaining)(?: weight)? (?:a|per|each|every) (day|week|month)$/i.exec(flat);
    // Measured from the last weight before that time, or else from the first one in it.
    if (change && (period || !/^how much(?: weight)? \w+ i \w+$/i.test(rest)) || rate) { const end = weights.findLast(row => !period || row.at < period.to), from = (period && weights.findLast(row => row.at < dayStart(period.from, 1).getTime())) ?? weights.find(row => !period || row.at >= period.from); if (!end || !from || from.id === end.id) return { reply: `There is only one weight to go by${span}: ${amount(end ?? last)}, ${day(end ?? last)}. With a second one I can compare.`, lately: { kind: "weight" } };
      const by = end.value - inUnit(from, end.unit), flat_ = Math.abs(by) < .05, ends = `from ${amount(from)} ${day(from)} to ${amount(end)} ${day(end)}`; if (rate) { const long = (dayStart(end.at) - dayStart(from.at)) / DAY, size = { day: 1, week: 7, month: 365.25 / 12 }[rate[1].toLowerCase()]; return long < 2 ? null : { reply: flat_ ? `No change: ${ends}.` : `About ${amount(to(by / long * size))} ${by < 0 ? "less" : "more"} a ${rate[1].toLowerCase()}: ${ends}.`, lately: { kind: "weight" } }; }
      return { reply: `${flat_ ? "No change" : `${capital(amount(to(by)))} ${by < 0 ? "less" : "more"}`}: ${ends}.`, lately: { kind: "weight" } }; }
    if (period && /^(?:how much|what) did i weigh$|^what(?:'s| is| was) my weight$/i.test(rest)) { const inside = of("weight"); if (!inside.length || period.about) { const at = period.about ? dayStart(period.about, 1).getTime() : period.to, near = [weights.findLast(row => row.at < at), weights.find(row => row.at >= at)].filter(Boolean).sort((a, b) => Math.round((Math.abs(a.at - at) - Math.abs(b.at - at)) / DAY))[0]; return { reply: inside.includes(near) ? `${capital(amount(near))}, ${day(near)}.` : `No weight is written down ${period.about ? "for that day" : period.words}. The nearest one is ${amount(near)}, ${day(near)}.`, lately: { kind: "weight" } }; } }
  }
  // ---- blood pressure ----
  if (/^(?:did|has|is) my (?:blood pressure|bp) (?:go(?:ne)? |going |come |been )?(?:down|up|better|worse|lower|higher|changed?|improved?|getting (?:better|worse|higher|lower)|improving)(?: or (?:down|up|lower|higher))?$/i.test(rest) && book.of("pressure").length) { const rows = of("pressure"); if (rows.length < 2) return { reply: `There is only one blood pressure to go by${span}${rows[0] ? `: ${amount(rows[0])}, ${dayWords(rows[0].at, now)}` : ""}. With a second one I can compare.`, lately: { kind: "pressure" } }; const [a, b] = [rows[0], rows.at(-1)]; return { reply: `From ${a.value} over ${a.low} ${dayWords(a.at, now)} to ${b.value} over ${b.low} ${dayWords(b.at, now)}.`, lately: { kind: "pressure" } }; }
  return null;
}

// ---- medicine ----
function pills(rest, period, { book, now }) {
  const all = book.of("medicine"); if (!all.length) return null;
  const T = "(?:take|taken|took|have|had)", hit = rule(`^how (?:many|much)(?: (?:times|doses|pills|tablets))?(?: of)?(?: (?:my|the))? ?(.*?) (?:did|have) i(?: already)? ${T}$`).exec(rest) ?? rule(`^how (?:many times|often) (?:did|have) i(?: already)? ${T} (?:my |any |some |the |an? )?(.+)$`).exec(rest) ?? rule(`^(?:did|have) i(?: already)? ${T} (?:my |any |some |the |an? )?(.+?)(?: yet| already)?$`).exec(rest);
  if (/^how long/i.test(rest) && !/\b(?:ago|since)\b/i.test(rest)) return null;
  const last = !hit && (rule(`^(?:when|what time) (?:did i(?: last)?|was the last time i) ${T} (?:my |any |some |the |an? )?(.+?)(?: last)?$`).exec(rest) ?? rule(`^when was my last (?:dose of (?:my )?)?(.+)$`).exec(rest) ?? rule(`^how long(?: ago| has it been| is it)?(?: (?:did i(?: last)?|since (?:i(?: last)?|my last dose of)))(?: ${T})? (?:my |any |some |the )?(.+)$`).exec(rest)), what = (hit || last)?.[1]?.trim() || (hit && /^how many (?:pills|doses|tablets)\b/i.test(rest) ? "pills" : ""); if (!what || what.length > 40) return null;
  // "My pills" are all of them. A word nobody wrote down ("with food", "for Tom") is another question.
  const any = /^(?:(?:pills?|meds|medicines?|medications?|tablets?|doses?)(?: of medicine)?|anything|something)$/i.test(what), known = new Set(all.flatMap(row => row.text.toLowerCase().split(/[^\p{L}\p{N}]+/u))), mine = any ? all : all.filter(row => says(row.text, what) || says(what, row.text)); if (!mine.length || !any && !what.toLowerCase().split(/[^\p{L}\p{N}]+/u).every(word => known.has(word) || known.has(word.replace(/s$/, "")) || known.has(`${word}s`) || /^(?:pills?|tablets?|doses?|medicine|meds)$/.test(word))) return null;
  // "Did I take my pills?" when only an ibuprofen is written down: never a plain yes, the name is said.
  const plainName = text => /^(?:my )?(?:pills?|meds|medicines?|medications?|tablets?)$/i.test(text), sure = any ? mine.every(row => plainName(row.text)) : true;
  if (last) { const one = mine.at(-1), ago = now.getTime() - one.at, minutes = Math.round(ago / 60_000), words = minutes < 90 ? `${minutes} minutes` : minutes < 48 * 60 ? `about ${Math.round(minutes / 60)} hours` : days(Math.round((dayStart(now) - dayStart(one.at)) / DAY)); return { reply: `The last ${sure ? "time you told me was" : `one you told me about was ${one.text},`} ${dayWords(one.at, now)} at ${clock(one.at)}, ${words} ago.`, lately: { kind: "medicine" } }; }
  const p = period ?? periodOf("today", now), rows = mine.filter(row => row.at >= p.from && row.at < p.to), many = /^how/i.test(rest), named = [...new Set(rows.map(row => row.text))], name = !any ? mine.at(-1).text : rows.length && !sure ? listed(named) : "medicine", seen = rows.slice(-8).map(row => `${p.to - p.from > DAY + 7_200_000 ? `${dayWords(row.at, now)} ` : ""}at ${clock(row.at)}${any && named.length > 1 ? ` (${row.text})` : ""}`);
  if (!rows.length) return { reply: `You did not tell me about any ${name} ${p.words}. I can't know more than that, so check the box before you take any.`, lately: { kind: "medicine" } };
  return { reply: `${many ? `You told me about ${name} ${times(rows.length)} ${p.words}` : `${sure ? "Yes, you" : "You"} told me you took ${name} ${p.words}`}: ${listed(seen)}.${many || !sure ? " I only know of the ones you told me about." : ""}`, lately: { kind: "medicine" } };
}

// ---- a budget (BILLS-REAL-1) ----
const SPAN_LEFT = "(?: (?:for the rest of|until the end of|for the remainder of|through the end of) (?:the|this) (?:month|week)| (?:to stay|and stay|without going|if i want to stay) .{2,40}| from now on| this (?:month|week))?";
const SPEND_LEFT = new RegExp(`^how much (?:money )?(?:(?:can|could|may|should) i (?:still )?|do i (?:still )?have (?:left )?to )spend(?: (?:a|per|each|every) (day|week))?(?: (?:on|for) (?!the (?:rest|remainder))(.+?))?(?: (?:a|per|each|every) (day|week))?${SPAN_LEFT}$`, "i");
/** What a budget leaves by the day, whether it goes well, and by how much not. Null when it is no question about one that is there. */
function budgeted(text, book, now, lately) {
  const { limits } = book, about = limit => ({ kind: "money", limit: limit.what }), name = limit => limit.what ? ` for ${limit.what}` : "", ask = what => { const got = answerTrack({ do: "left", what, named: true }, book, { now }); return got?.reply ? got : null; }; let hit;
  const which_ = said => { const what = said?.trim() ? tidyWhat(said) : ""; if (what) return book.limitFor(what); return (lately?.limit !== undefined && book.limitFor(lately.limit)) || (limits.length === 1 ? limits[0] : limits.find(limit => !limit.what) ?? null); };
  const pace = limit => { const at = standing(limit, book, now), day = at => dayStart(at).getTime(), go = Math.round((day(at.to) - day(now)) / DAY), all = Math.round((at.to - at.from) / DAY); return { ...at, go, all, gone: all - go + 1 }; }, money = (value, limit) => cash(cents(value), limit.unit);
  if (/^(?:what|which|how many) budgets? (?:do i have|have i(?: got| set)?|did i set|are there)$|^(?:(?:what|how) are|show me|list|what's in) (?:all )?my budgets(?: doing| looking)?$/i.test(text)) return ask("");
  if ((hit = SPEND_LEFT.exec(text)) && (hit[1] || hit[3])) {
    const limit = which_(hit[2]); if (!limit) return null; const at = pace(limit), week = /week/i.test(hit[1] ?? hit[3]); if (at.left <= 0) return { reply: `Nothing${name(limit)}: ${money(at.spent, limit)} of ${money(limit.value, limit)} is spent this ${limit.per}${at.left < 0 ? `, ${money(-at.left, limit)} over` : ""}.`, lately: about(limit) };
    if (week && at.go < 8) return { reply: `${money(at.left, limit)}${name(limit)}: that is all that is left this ${limit.per}, with ${days(at.go)} to go.`, lately: about(limit) };
    return { reply: `${money(at.left / (week ? at.go / 7 : at.go), limit)} a ${week ? "week" : "day"}${name(limit)}: ${money(at.left, limit)} of ${money(limit.value, limit)} is left this ${limit.per}, with ${days(at.go)} to go, today counted in.`, lately: about(limit) };
  }
  if ((hit = /^(?:am i|are we) (?:still )?(?:on track|doing (?:ok|okay|well|good|fine|all right|alright)|on target|on pace|keeping|sticking|staying)(?: (?:with|to|for|within|in|on|inside))?(?: (?:my|our|the))?(?: (.+?))??(?: ?budgets?)?(?: (?:for|on) (.+?))?(?: this (?:month|week))?$/i.exec(text)) && (/budget/i.test(text) || lately?.limit !== undefined || hit[1] && book.limitFor(tidyWhat(hit[1])))) {
    const limit = which_(hit[1] ?? hit[2]); if (!limit) return limits.length > 1 && !hit[1] && !hit[2] ? ask("") : null; const at = pace(limit), even = limit.value * at.gone / at.all, done = `${money(at.spent, limit)} of ${money(limit.value, limit)}${name(limit)} is spent after ${at.gone} of ${at.all} days`;
    if (!at.spent) return { reply: `Yes: nothing of your ${money(limit.value, limit)}${name(limit)} is written down as spent yet this ${limit.per}, after ${at.gone} of ${at.all} days.`, lately: about(limit) };
    return { reply: at.left < 0 ? `No, you are ${money(-at.left, limit)} over: ${done}.` : at.spent <= even ? `Yes, ${done}, and evenly it would be ${money(even, limit)} by now.` : `Not quite: ${done}, and evenly it would be ${money(even, limit)} by now. ${at.left ? `${money(at.left, limit)} is left, which is ${money(at.left / at.go, limit)} a day.` : "Nothing is left."}`, lately: about(limit) };
  }
  if (/^(?:and )?(?:what(?:'s| is)|how much(?: is| do i have)?) left(?: (?:now|then|of it|over|in it|for it))*$/i.test(text) && lately?.limit !== undefined && book.limitFor(lately.limit)) return ask(lately.limit);
  if (/^(?:by )?how much(?: over(?: am i)?)?$/i.test(text) && lately?.kind === "money") { const over = limits.map(limit => ({ limit, at: standing(limit, book, now) })).filter(({ at }) => at.left < 0); return over.length ? { reply: `${capital(listed(over.map(({ limit, at }) => `${money(-at.left, limit)} over your ${money(limit.value, limit)}${name(limit)} this ${limit.per}`)))}.`, lately: { kind: "money" } } : null; }
  return null;
}

// ---- one time beside another ----
function beside(rest, [a, b], { book, now }) {
  const text = rest.replace(/@0 (?:or|and|than|to|vs\.?|versus|against|compared (?:to|with)|with)(?: in| for)? @1/i, "@@").replace(/\s+/g, " ").trim(); if (!text.includes("@@")) return null;
  const VERB = `(spend|run|walk|bike|swim|hike|exercise|work out|sleep|drink)`, hit = rule(`^did i ${VERB} (?:more|less|longer|farther|further|better)(?: money| water| miles| sleep)?(?: on (.+?))? @@$`).exec(text) ?? rule(`^how (?:much|far|long|many (?:miles|minutes|hours|glasses))(?: more| less| longer| farther| further)?(?: money| water| miles| sleep)? did i ${VERB}(?: (?:more|less|longer))?(?: water)?(?: on (.+?))? @@$`).exec(text);
  const named = hit ? null : /^(?:compare )?(?:my )?(spending|expenses|runs?|running|walks?|walking|sleep|exercise|workouts|water)(?: (?:on|for) (.+?))? @@$/i.exec(text); if (!hit && !named) return null;
  const word = (hit ?? named)[1].toLowerCase(), what = (hit ?? named)[2] ?? "", inside = (kind, p) => book.of(kind, p.from, p.to), going = [a, b].find(p => p.to > now.getTime() && p.words !== "today"), start = going ? `\n\n${capital(going.words.replace(/,.*$/, "").replace(/^since.*/, "that time"))} is not over yet.` : "";
  // "More this month than last": by the same day of the month, which is how track.mjs compares them.
  const turn = /^this (week|month|year)/.exec(a.words)?.[1]; if (turn && /^(?:spend|expen)/.test(word) && b.from === periodOf(`last ${turn}`, now).from && b.to === a.from && !/@1 @0/.test(rest)) { const parts = what ? things(what, book.of("money")) : [""]; if (parts?.length === 1) return answerTrack({ do: "compare", span: turn, what: parts[0] }, book, { now }); }
  const say = (kind, [x, y], words) => { const by = cents(x - y); return { reply: `${by ? `${words(Math.abs(by))} ${by > 0 ? "more" : "less"} ${a.words.replace(/,.*$/, "")} than ${b.words.replace(/,.*$/, "")}` : `The same ${a.words.replace(/,.*$/, "")} and ${b.words.replace(/,.*$/, "")}`}: ${x ? words(x) : "nothing"} and ${y ? words(y) : "nothing"}.${start}`, lately: { kind } }; };
  if (/^(?:spend|expen)/.test(word)) { const all = book.of("money"), parts = what ? things(what, all) : []; if (!all.length || !parts) return null; const [x, y] = [a, b].map(p => inside("money", p).filter(row => !parts.length || parts.some(part => isFor(row, part)))); if (!x.length && !y.length || !onlyOne([...x, ...y])) return null; const unit = [...x, ...y][0].unit, got = say("money", [sum(x), sum(y)], value => cash(value, unit)); return parts.length ? { ...got, reply: `${capital(listed(parts))}: ${got.reply}` } : got; }
  if (/^sleep/.test(word)) { const mean = p => { const rows = inside("sleep", p), over = new Set(rows.map(row => dayStart(row.at).getTime())).size; return over ? rows.reduce((s, r) => s + r.value, 0) / over : 0; }, x = mean(a), y = mean(b); if (!x || !y) return null; const got = say("sleep", [x, y], value => `${hours(value)} a night`); return { ...got, reply: got.reply.replace(/^(.+?) a night (more|less)/, "$1 $2 a night") }; }
  if (/^(?:drink|water)/.test(word)) { const x = inside("water", a), y = inside("water", b); if (!x.length && !y.length || !onlyOne([...x, ...y])) return null; const one = [...x, ...y][0]; return say("water", [x, y].map(rows => rows.reduce((s, r) => s + r.value, 0)), value => amount({ ...one, value })); }
  const move = /^(?:exercise|work)/.test(word) ? "" : moveOf(word.replace(/s$/, "")) ?? "", own = book.of("exercise").filter(row => row.unit !== "steps" && (!move || row.text === move)), x = own.filter(row => row.at >= a.from && row.at < a.to), y = own.filter(row => row.at >= b.from && row.at < b.to), both = [...x, ...y]; if (!both.length) return null;
  const counts = new Map(); for (const row of both) counts.set(row.unit, (counts.get(row.unit) ?? 0) + 1); const unit = [...counts].sort((p, q) => q[1] - p[1])[0][0], got = say("exercise", [x, y].map(rows => rows.filter(row => row.unit === unit).reduce((s, r) => s + r.value, 0)), value => amount({ ...both.find(row => row.unit === unit), value })); return got;
}

/**
 * What is asked of the log in more than one step, answered, or null.
 * @returns {null | {reply: string, lately?: object}}
 */
export function logFigures(said, book, now = new Date(), { lately = null } = {}) {
  if (typeof said === "string" && said.length < 161 && book?.limits?.length) { const got = budgeted(plain(said).replace(/[’]/g, "'").replace(/^whats /i, "what's "), book, now, lately); if (got) return got; }
  if (typeof said !== "string" || !book?.size || said.length > 160 || /[\n\r]/.test(said)) return null;
  const text = plain(said).replace(/[’]/g, "'").replace(/^whats /i, "what's ").replace(/^what'd i /i, "what did i ").replace(/^(?:(?:tell|show) me|(?:do|can) you (?:know|tell me)|i(?:'d| would) like to know|i want to know) (?=how|what|which|when|did)/i, "").replace(/\b(how much|any|more|less) (?:money|cash)\b/gi, "$1")
    .replace(/\b(?:have|had|did) (?:i|we) (?:already |just )?(?:spent|spend)\b/gi, "did i spend").replace(/\bi(?:'ve| have) spent\b/gi, "i spent").replace(/\b(?:we|our)\b/gi, word => /^we$/i.test(word) ? "i" : "my").replace(/\bhave i (run|walked|biked|hiked|slept|exercised)\b/gi, "did i $1").trim();
  const { rest, found, fresh, lost } = periodsIn(text, now); if (lost || found.length > 2) return null;
  const whole_ = { book, now };
  if (found.length === 2) return /\b(?:or|than|vs\.?|versus|and|to|with|against)(?: in| for)? @1/i.test(rest) ? beside(rest, found, whole_) : null;
  const period = found[0] ? { ...found[0], asked: text } : null, bare = rest.replace(/ ?@0\b/, "").replace(/\s+/g, " ").replace(/(?:,| in| for| of| from| on)$/i, "").trim();
  // "And since Christmas?", right after a question about the log.
  if (fresh && period && lately?.asked && /^(?:and |what about |how about )/i.test(said.trim()) && /^(?:(?:and )?(?:what|how) about)?$/i.test(bare)) { const asked = { ...lately.asked, do: "ask", period }; return { ...answerTrack(asked, book, { now }), lately: { kind: asked.kind, asked } }; }
  // The same after an answer of this file ("without rent last month", "and in November?"): its question is asked again.
  if (period && lately?.again && /^(?:and |what about |how about )/i.test(said.trim()) && /^(?:(?:and )?(?:what|how) about)?$/i.test(bare)) return logFigures(`${lately.again} ${said.trim().replace(/^(?:and )?(?:(?:what|how) about )?/i, "")}`, book, now);
  // "And groceries?", after "how much did I spend on gas last month".
  const other = !period && lately?.asked?.kind === "money" && /^(?:and|what about|how about|and what about)(?: on| for)? (?:the |my )?([\p{L}' ]{2,30})$/iu.exec(said.trim().replace(/[?.! ]+$/, "")); if (other && book.spentOn(tidyWhat(other[1])).length) { const asked = { ...lately.asked, do: "ask", what: tidyWhat(other[1]) }; return { ...answerTrack(asked, book, { now }), lately: { kind: "money", asked } }; }
  const total_ = !period && /\b(?:in total|altogether|in all)\b/i.test(text) ? { asked: text } : period;
  const got = pills(bare, period, whole_) ?? body(bare, period, whole_) ?? moved(bare, period, whole_) ?? spent(text, bare, period, whole_) ?? (total_ !== period && body(bare, null, whole_)) ?? null; if (got) return got.lately && !got.lately.asked ? { ...got, lately: { ...got.lately, again: bare } } : got;
  // A plain question with a stretch of time that only this file reads.
  const told = text.toLowerCase() !== plain(said).toLowerCase(); if (!told && (!period || !fresh && rest.endsWith("@0"))) return null;
  const asked = parseTrackRequest(bare, now, { book }); if (!asked || !["ask", "biggest", "top"].includes(asked.do)) return null;
  const all = period ? { ...asked, period } : asked, answer = answerTrack(all, book, { now }); return answer?.reply ? { ...answer, ...(asked.do === "ask" && { lately: { kind: asked.kind, asked: all } }) } : null;
}
