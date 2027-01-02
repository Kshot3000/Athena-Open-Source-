/**
 * WORLD-TIMES-1: what the clock says in another place, in the ways people ask:
 * "what time is it in Florida", "is it too late to call London", "what day is
 * it in Australia", "is it night in Japan", "what time zone is Denver in",
 * "what time will it be in Paris in 3 hours", "when is it morning in Sydney",
 * then "and in Tokyo?" and "what time is it there?". Her model is told neither
 * the hour nor any clock but the date, so it could only guess.
 *
 * Pure logic from the device's own time zone data. A place it cannot pin down
 * returns null and goes to Athena.
 */
import { RegExp } from "./kept-pattern.mjs";
import { PEOPLE, partsOf, placeZone, titled, wideOf } from "./place-zones.mjs";
import { nextClockChange, wall } from "./time-places.mjs";

const HOUR = 3_600_000, DAY = 24 * HOUR;
const PLACE = "([\\p{L} .,'-]{2,40}?)", NOW = "(?: (?:right now|now|currently|at the moment|at this moment|today|yet|already|these days))*";
const WHO = "(?:(?:for|where) (?:my |our |the )?[\\p{L}' -]{1,30}? (?:(?:is|are|lives?|works?) )?)?(?:over |out |down |up )?";
const IN = `${WHO}in `;
const read = source => new RegExp(`^(?:${source})$`, "iu");
const clockAt = (zone, at, options) => new Intl.DateTimeFormat("en-US", { timeZone: zone, ...options }).format(at).replace(/\u202f/g, " ");
const hm = (zone, at) => clockAt(zone, at, { hour: "numeric", minute: "2-digit" }), weekday = (zone, at) => clockAt(zone, at, { weekday: "long" }), fullDay = (zone, at) => clockAt(zone, at, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const dayGap = (zone, mine, at) => Math.floor(wall(at, zone) / DAY) - Math.floor(wall(at, mine) / DAY);
const span = ms => { const all = Math.round(Math.abs(ms) / 60_000), hours = Math.floor(all / 60), rest = all % 60; return [hours ? `${hours} hour${hours === 1 ? "" : "s"}` : "", rest ? `${rest} minutes` : ""].filter(Boolean).join(" and "); };
const NEXT = { 1: ", a day ahead of you", 0: ", the same day as yours", "-1": ", a day behind you" };

/** One answer for every zone of the place: a sentence for one, a list for several. */
function told(place, one, line) {
  if (place.zone) return `${one(place)}${place.note ? ` ${place.note}` : ""}`;
  return place.zones.map(([name, zone]) => `- ${name}: ${line({ zone, name })}`).join("\n");
}

// ---- which part of the day ----
const hourOf = (zone, at) => new Date(wall(at, zone)).getUTCHours();
const partOf = hour => hour < 5 ? "the middle of the night" : hour < 7 ? "early morning" : hour < 12 ? "morning" : hour < 17 ? "the afternoon" : hour < 21 ? "evening" : hour < 23 ? "late evening" : "the middle of the night";
const lightOf = hour => hour >= 9 && hour < 16 ? "it is the middle of the day there" : hour >= 22 || hour < 4 ? "it is night there" : `it is ${partOf(hour)} there. Whether it is light out at that hour depends on the season`;
const sleepOf = hour => hour >= 23 || hour < 6 ? "most people there are asleep" : hour < 8 ? "many people there are just getting up" : hour < 21 ? "most people there are awake" : "many people there are getting ready for bed";
/** Whether somebody there can be called now. */
const callOf = hour => hour >= 23 || hour < 5 ? [false, "it is the middle of the night there. Better not call now"] : hour < 8 ? [false, "it is still early there. Better wait a little"] : hour < 21 ? [true, "this is a fine time to call"] : [false, "it is getting late there. Fine for somebody who stays up, otherwise better tomorrow"];

const CALL = "(?:call(?:ing)?|phone|phoning|ring(?:ing)?|text(?:ing)?|message|facetime|skype|video ?call|video ?chat(?: with)?|talk to|reach|wake)";
const CALLS = [
  read(`(?:is it|would it be|isn't it) (?:still |now |already |currently )?(?:(?:too|very|really|kind of|a bit) (?:late|early)|late|early|ok|okay|alright|all right|fine|safe|rude|(?:a |the )?(?:good|bad|right|decent|fine|reasonable) (?:time|hour)|the middle of the night)(?: now| right now)? (?:for me )?(?:to |for |if i )(?:a |make a )?${CALL} (.{2,60}?)${NOW}`),
  read(`(?:can|could|should|may|do) i (?:still |already )?${CALL} (.{2,60}?)(?: right now| now| at this hour| yet| already| this late| this early)`),
];
/** "my mom in California", "London", but not "Jordan", who may be a person. */
function calledPlace(rest, find, earlier) {
  const within = /(?:^|.* )(?:in|over in|down in|back in) (.+)$/iu.exec(rest); if (within) return find(within[1]);
  if (/^(?:(?:my |our )?[\p{L}]+ )?there$|^(?:him|her|them|my [\p{L}]+(?: [\p{L}]+)?)$/iu.test(rest)) return earlier();
  const said = rest.replace(/^(?:someone|somebody|people|family) /i, "");
  return PEOPLE.has(said.toLowerCase()) ? null : find(said);
}

const NUMBERS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, couple: 2 };
const SPAN = `(half an hour|(?:\\d{1,3}|a couple(?: of)?|${Object.keys(NUMBERS).join("|")})(?: and a half)? (?:hours?|hrs?|minutes?|mins?))`;
function spanOf(words) {
  if (/^half/i.test(words)) return HOUR / 2;
  const [, n, half, unit] = /^(\d+|a couple(?: of)?|[a-z]+)( and a half)? ([hm])/i.exec(words), number = /couple/i.test(n) ? 2 : NUMBERS[n.toLowerCase()] ?? Number(n);
  return (number + (half ? .5 : 0)) * (unit.toLowerCase() === "h" ? HOUR : HOUR / 60);
}

const DAYS = "sunday|monday|tuesday|wednesday|thursday|friday|saturday", NEW_YEAR = "(?:the )?new year(?:'?s)?(?: day)?";
const PARTS = { morning: [6, 12], daytime: [8, 18], "day time": [8, 18], day: [8, 18], afternoon: [12, 17], evening: [17, 21], night: [21, 30], nighttime: [21, 30], "night time": [21, 30] };
const oclock = minutes => { const m = ((Math.round(minutes) % 1440) + 1440) % 1440, h = Math.floor(m / 60); return `${h % 12 || 12}${m % 60 ? `:${String(m % 60).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`; };

/** What each wording is answered with. Every form has the place in its last group, unless `at` says which. */
const FORMS = [
  // The hour.
  { form: read(`(?:(?:do you know |i (?:want|need) to know )?(?:what time (?:is it|it is|is it now|it is now|is it right now)|what'?s the (?:current |local )?time|what is the (?:current |local )?time|whats the time|(?:the )?(?:current |local |exact )?time)|what does the clock say)${NOW} ${IN}${PLACE}${NOW}`),
    say: ({ now }) => [p => `It is ${hm(p.zone, now)} on ${weekday(p.zone, now)} in ${p.name}.`, p => `**${hm(p.zone, now)}** on ${weekday(p.zone, now)}`] },
  { form: read(`(?:what'?s|what is) ${PLACE} time${NOW}|(?:the )?${PLACE} time now`),
    say: ({ now }) => [p => `It is ${hm(p.zone, now)} on ${weekday(p.zone, now)} in ${p.name}.`, p => `**${hm(p.zone, now)}** on ${weekday(p.zone, now)}`] },
  // Some hours on or back.
  ...[[`what time (?:will it be|is it|would it be|is it going to be|was it) ${IN}${PLACE} (?:in |(?=.* (?:from now|ago)$))${SPAN}(?: from now| (ago))?`, 1, 2], [`(?:in )?${SPAN}(?: from now)?,? what time (?:will|would) it be ${IN}${PLACE}`, 2, 1]].map(([form, at, length]) => ({ form: read(form), at,
    say: ({ now, m }) => { const then = new Date(+now + spanOf(m[length]) * (m[3] === "ago" ? -1 : 1)), be = m[3] === "ago" ? "It was" : "It will be"; return [p => `${be} ${hm(p.zone, then)} on ${weekday(p.zone, then)} in ${p.name}. It is ${hm(p.zone, now)} there now.`, p => `**${hm(p.zone, then)}** on ${weekday(p.zone, then)}`]; } })),
  // The day.
  { form: read(`(?:what'?s|what is|what|whats) (?:the |today's )?(?:day|date|day and time|date and time|time and date|day of the week)(?: is it| it is| is today)?${NOW} ${IN}${PLACE}${NOW}`),
    say: ({ now, mine }) => [p => `It is ${fullDay(p.zone, now)} in ${p.name}${NEXT[dayGap(p.zone, mine, now)]}. The time there is ${hm(p.zone, now)}.`, p => `**${fullDay(p.zone, now)}**, ${hm(p.zone, now)}`] },
  { form: read(`(?:is it|isn't it) (?:already |still |now )*(tomorrow|yesterday|today|the next day|the same day|${DAYS}|${NEW_YEAR}|20\\d\\d)${NOW} ${IN}${PLACE}${NOW}|(?:has|have|did|is) ()(?:${NEW_YEAR}|20\\d\\d) (?:already )?(?:started|begun|begin|arrived|come|happened|here|there|start)${NOW} ${IN}${PLACE}${NOW}`),
    say: ({ now, mine, m }) => {
      const asked = (m[1] ?? "new year").toLowerCase();
      const holds = zone => { const gap = dayGap(zone, mine, now), date = new Date(wall(now, zone)); return /tomorrow|next/.test(asked) ? gap === 1 : asked === "yesterday" ? gap === -1 : /today|same/.test(asked) ? gap === 0 : /year/.test(asked) ? date.getUTCMonth() === 0 && date.getUTCDate() === 1 : /^20/.test(asked) ? date.getUTCFullYear() === Number(asked) : weekday(zone, now).toLowerCase() === asked; };
      return [p => `${holds(p.zone) ? "Yes" : "No"}. It is ${hm(p.zone, now)} on ${fullDay(p.zone, now)} in ${p.name}${NEXT[dayGap(p.zone, mine, now)]}.`, p => `${holds(p.zone) ? "yes" : "no"}, **${hm(p.zone, now)}** on ${fullDay(p.zone, now)}`];
    } },
  { form: read(`(?:when|what time) (?:is|does|will) (?:it )?(?:be )?(?:${NEW_YEAR}|the new year)(?: eve)?(?: midnight)?(?: start| begin| come| arrive)? ${IN}${PLACE}(?: (?:for me|my time|here|our time))?`),
    say: ({ now, mine }) => {
      const start = zone => { const shown = wall(now, zone), next = Date.UTC(new Date(shown).getUTCFullYear() + 1, 0, 1), first = new Date(+now + next - shown); return new Date(+first + next - wall(first, zone)); };
      return [p => `The new year begins in ${p.name} at **${hm(mine, start(p.zone))}** on ${fullDay(mine, start(p.zone))}, your time.`, p => `**${hm(mine, start(p.zone))}** on ${fullDay(mine, start(p.zone))}, your time`];
    } },
  // Day or night.
  { form: read(`(?:is it|isn't it) (?:still |already |currently |now |very |really |too |the )*(night(?: ?time)?|day(?: ?time)?|late|early|morning|afternoon|evening|middle of the (?:night|day)|bed ?time|day or night|night or day|late or early)(?: there)?${NOW} ${IN}${PLACE}${NOW}`),
    say: ({ now }) => [p => `It is ${hm(p.zone, now)} on ${weekday(p.zone, now)} in ${p.name}, so it is ${partOf(hourOf(p.zone, now))} there.`, p => `**${hm(p.zone, now)}**, ${partOf(hourOf(p.zone, now))}`] },
  { form: read(`(?:is it|isn't it|is the sun) (?:still |already |currently |now )*(?:dark|light|up|out|light or dark|dark or light)(?: out| outside)?${NOW} ${IN}${PLACE}${NOW}`),
    say: ({ now }) => [p => `It is ${hm(p.zone, now)} in ${p.name}, so ${lightOf(hourOf(p.zone, now))}.`, p => `**${hm(p.zone, now)}**, ${partOf(hourOf(p.zone, now))}`] },
  { form: read(`(?:is|are) (?:people|everyone|everybody|most people|my [\\p{L}]+(?: [\\p{L}]+)?|they|the people)(?: still| already)?(?: awake| asleep| sleeping| up)?${NOW} (?:over )?in ${PLACE}(?: still| already| probably)?(?: awake| asleep| sleeping| up)?${NOW}`), only: /\b(?:awake|asleep|sleeping|up)\b/i,
    say: ({ now }) => [p => `It is ${hm(p.zone, now)} on ${weekday(p.zone, now)} in ${p.name}, so ${sleepOf(hourOf(p.zone, now))}.`, p => `**${hm(p.zone, now)}**, ${sleepOf(hourOf(p.zone, now))}`] },
  { form: read(`when is it (?:the )?(${Object.keys(PARTS).join("|")}) ${IN}${PLACE}(?: (?:for me|my time|here|our time))?`),
    say: ({ now, mine, m }) => {
      const word = m[1].toLowerCase(), [from, to] = PARTS[word], here = zone => { const gap = (wall(now, zone) - wall(now, mine)) / 60_000; return `**${oclock(from * 60 - gap)} to ${oclock(to * 60 - gap)}**`; };
      return [p => `${word[0].toUpperCase()}${word.slice(1)} in ${p.name}, about ${oclock(from * 60)} to ${oclock(to * 60)} there, is ${here(p.zone)} your time. It is ${hm(p.zone, now)} there now.`, p => `${here(p.zone)} your time`];
    } },
  // The zone itself.
  { form: read(`(?:what|which) time ?zone (?:is|are|does|do) (?:they )?${PLACE}(?: (?:in|on|use|have|follow))?${NOW}|(?:what'?s|what is) (?:the )?time ?zone (?:of|in|for) ${PLACE}|(?:the )?time ?zone (?:of|in|for) ${PLACE}|(?:what'?s|what is) ${PLACE}(?:'s)? time ?zone`),
    say: ({ now, mine }) => {
      const long = zone => new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "long" }).formatToParts(now).find(part => part.type === "timeZoneName")?.value ?? "", off = zone => { const gap = wall(now, zone) - wall(now, "UTC"); return gap ? `${span(gap)} ${gap > 0 ? "ahead of" : "behind"} UTC` : "the same as UTC"; }, named = zone => /^(?:GMT|UTC)?[+-]?[\d:]*$/.test(long(zone)) ? off(zone) : long(zone);
      return [p => { const gap = wall(now, p.zone) - wall(now, mine); return `${p.name} is ${/ahead|behind|same/.test(named(p.zone)) ? "" : "on "}${named(p.zone)}${gap ? `. That is ${span(gap)} ${gap > 0 ? "ahead of" : "behind"} you` : ", the same time as you"}. It is ${hm(p.zone, now)} there now.`; }, p => `${named(p.zone)}, **${hm(p.zone, now)}** now`];
    } },
  { bare: true, form: read(`(?:does|do) (?:they )?(?:in )?${PLACE} (?:have|observe|do|use|follow|change|switch) (?:to )?(?:their |the )?(?:clocks?|daylight sav(?:ing|ings)(?: time)?|dst|summer time)`),
    say: ({ now }) => { const words = zone => { const change = nextClockChange(zone, now); return change ? `yes, the clocks go ${change.by > 0 ? "forward" : "back"} next on ${clockAt("UTC", new Date(change.shownBefore), { weekday: "long", month: "long", day: "numeric", year: "numeric" })}` : "no, the same time all year"; }; return [p => { const said = words(p.zone); return said.startsWith("yes") ? `Yes. In ${p.name} ${said.slice(5)}.` : `No. ${p.name} keeps the same time all year.${/^arizona$/i.test(p.name) ? " Only the Navajo Nation in the northeast changes its clocks." : ""}`; }, p => words(p.zone)]; } },
];
const AGAIN = read(`(?:(?:and|so|ok|okay|then|now)[, ]+)*(?:(?:what about|how about|what of|and|same for|also)(?: it| the time)? (?:in |for )?|in )${PLACE}${NOW}`);

/** Around the world, for somebody who names no place. */
const WORLD = [["Los Angeles", "America/Los_Angeles"], ["New York", "America/New_York"], ["London", "Europe/London"], ["Paris", "Europe/Paris"], ["Dubai", "Asia/Dubai"], ["India", "Asia/Kolkata"], ["Tokyo", "Asia/Tokyo"], ["Sydney", "Australia/Sydney"]];

/**
 * { answer, place, call } or null. `ask` is the question without its greeting
 * and question mark, `asks` what was asked before in this chat, oldest first.
 * `call` is false where this is no hour to call, so the good hours can follow.
 */
export function thereNow(ask, now, asks = [], mine = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const said = String(ask ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(/[?.!\s]+$/, "").trim();
  if (said.length < 6 || said.length > 110) return null;
  if (/^(?:(?:show|open|give)(?: me)? )?(?:the |a )?world clocks?$|^what time is it (?:all )?(?:around|across|over|in different parts of) the world$/i.test(said)) return { answer: `${WORLD.map(([name, zone]) => `- ${name}: **${hm(zone, now)}** on ${weekday(zone, now)}`).join("\n")}\n\nName any other place and I will tell you its time.`, place: "" };
  // "What time is it there": the place named last.
  const earlier = () => { for (const each of [...asks].reverse().slice(0, 4)) { const words = String(each).replace(/[?.!\s]+$/, ""); for (const [, rest] of words.matchAll(/\b(?:in|to|from) (?=((?:the )?[\p{L}'.-]+(?:,? [\p{L}'.-]+){0,3}))/giu)) for (const list = rest.split(" "); list.length; list.pop()) { const name = list.join(" ").replace(/,$/, ""), hit = find(name); if (hit) return hit; } } return null; };
  function find(words) {
    const name = String(words ?? "").replace(/^(?:over |out |down |up |back )?in /i, "").replace(/[,.\s]+$/, "").trim(); if (!name) return null;
    if (/^(?:here|home|general|town|bed|space|the (?:morning|evening|afternoon|world|us office))$/i.test(name)) return null;
    const zones = wideOf(name); if (zones) return { name: titled(name), said: name, zones };
    const zone = placeZone(name); return zone ? { name: titled(name), said: name, zone, note: partsOf(name) } : null;
  }
  for (const form of CALLS) {
    const m = form.exec(said), place = m && calledPlace(m[1], find, earlier);
    if (!place) continue;
    const at = zone => callOf(hourOf(zone, now));
    return { answer: told(place, p => `It is ${hm(p.zone, now)} on ${weekday(p.zone, now)} in ${p.name}, so ${at(p.zone)[1]}.`, p => `**${hm(p.zone, now)}**, ${at(p.zone)[0] ? "a fine time to call" : partOf(hourOf(p.zone, now))}`), place: place.said, call: !place.zone || at(place.zone)[0] };
  }
  const plainly = said.replace(/ there(?= (?:right )?now$|$)/i, " in there");
  for (const { form, at, only, bare, say } of FORMS) {
    const m = form.exec(plainly); if (!m || only && !only.test(plainly)) continue;
    const words = at ? m[at] : m.slice(1).findLast(Boolean), place = /^(?:over )?(?:in )?there$/i.test(words) ? earlier() : find(words);
    if (place) return { answer: told(bare ? { ...place, note: "" } : place, ...say({ now, mine, m })), place: words };
  }
  // "And in Tokyo?", "what about Paris": the last question, with the new place in it.
  const next = AGAIN.exec(said), place = next && find(next[1]);
  if (!place) return null;
  const base = [...asks].reverse().slice(0, 6).find(each => { const again = AGAIN.exec(String(each).replace(/[?.!\s]+$/, "")); return !(again && find(again[1])); });
  const before = base && thereNow(base.replace(/^(?:hey |ok |okay )?(?:athena[, ]+)?(?:(?:can|could) you )?(?:please )?(?:tell me )?/i, ""), now, [], mine);
  return before?.place && !AGAIN.test(before.place) ? thereNow(base.replace(/^(?:hey |ok |okay )?(?:athena[, ]+)?(?:(?:can|could) you )?(?:please )?(?:tell me )?/i, "").replace(before.place, place.said), now, [], mine) : null;
}

// ---- 17:00 and 5 PM ----
const REGULAR = "(?:regular|normal|standard|civilian|12[ -]?hour|twelve[ -]hour|am ?(?:and|or|\\/)? ?pm)(?: (?:time|clock|format))?", ARMY = "(?:military|army|24[ -]?hour|twenty[ -]four[ -]hour)(?: (?:time|clock|format))?", FOUR = "((?:[01]\\d|2[0-3]):?[0-5]\\d|\\d:[0-5]\\d)", TWELVE = "((?:1[0-2]|0?[1-9])(?::[0-5]\\d)? ?[ap]\\.?m\\.?|noon|midnight)";
const TO_REGULAR = [read(`(?:(?:what'?s|what is|what time is|convert|change|translate|how do you say) )?${FOUR}(?: ?(?:hours|hrs|h))?(?: military(?: time)?)? (?:in|to|as|on) (?:a |the )?${REGULAR}`), read(`(?:what time is|what'?s|what is) ${FOUR} ?(?:hours|hrs|military(?: time)?)`), read(`what time is ((?:1[3-9]|2[0-3]):?[0-5]\\d|0\\d[0-5]\\d)`)];
const TO_ARMY = [read(`(?:(?:what'?s|what is|what time is|convert|change|translate|how do you say) )?${TWELVE} (?:in|to|as|on) (?:a |the )?${ARMY}`), read(`(?:(?:what'?s|what is) (?:the )?)?${ARMY} (?:for|of) ${TWELVE}`)];
/** "What's 1700 in regular time", "military time for 5pm". */
export function armyTime(ask) {
  const said = String(ask ?? "").trim(), to = forms => forms.map(form => form.exec(said)?.[1]).find(Boolean);
  let m = to(TO_REGULAR);
  if (m) { const digits = m.replace(":", "").padStart(4, "0"), h = Number(digits.slice(0, 2)); return `${digits.slice(0, 2)}:${digits.slice(2)} is **${h % 12 || 12}:${digits.slice(2)} ${h < 12 ? "AM" : "PM"}**.`; }
  m = to(TO_ARMY); if (!m) return null;
  const parts = /^(\d{1,2})(?::(\d{2}))? ?([ap])/i.exec(m), h = /noon/i.test(m) ? 12 : /midnight/i.test(m) ? 0 : Number(parts[1]) % 12 + (/p/i.test(parts[3]) ? 12 : 0), min = parts?.[2] ?? "00", hh = String(h).padStart(2, "0");
  return `${parts ? `${Number(parts[1])}:${min} ${parts[3].toUpperCase()}M` : m[0].toUpperCase() + m.slice(1)} is **${hh}:${min}**, said as ${hh}${min} hours.`;
}
