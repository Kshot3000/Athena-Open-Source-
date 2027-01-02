/**
 * SKY-WORDS-1: the questions people really ask about the sky.
 *
 * "When is the new Moon", "what time can I see Mars tonight", "what's that
 * bright star in the west" had no reader, so her model guessed at times it
 * cannot know. "Is it a full moon tonight" was read, and never said yes or no.
 *
 * Pure: no DOM, no network, no model. The day and the place are taken out
 * first; what is left must be a known question, or the answer is null and the
 * words go on. Everything said is worked out by astronomy-engine for one
 * place, and `now` is always given.
 */
import { RegExp } from "./kept-pattern.mjs";
import * as A from "./vendor/sky/astronomy.min.js";
import { PLAIN_WORDS, TARGETS, bestTime, bodyAt, clock, compass, dateLabel, findPlace, observerAt, parseSkyRequest, phaseName, riseSet, showersAhead, skyAt, sunAltitude, targetById, whenLabel, whenSun, whereText } from "./sky-math.mjs";
import { WEEKDAYS, takeTime } from "./weather-ask.mjs";

const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR, KM = 149_597_870.7;
const capital = text => text[0].toUpperCase() + text.slice(1);
const listed = names => (names.length < 2 ? names[0] ?? "" : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
const named = target => (target.code === "Cru" && target.kind === "constellation" ? "the Southern Cross" : target.name);
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

// ---- Reading ---------------------------------------------------------------
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|also|well)[, ]+)*(?:athena[,:]? )?(?:(?:can|could|would|will) you (?=tell|check|look|find|say))?(?:please )?(?:(?:tell me|check|look up|find out|do you know|say|i wonder|i want to know)(?: if| whether)? )?/;
const TAIL = /(?:,? (?:please|for me|do you think|you think|exactly|from here|around here|here|where i am|from my (?:house|home|place|backyard|back yard|garden|yard|window)|outside|with (?:my|the) (?:own |naked )?eyes?|without a telescope))+$/;
const PHASE = "(full|new|first quarter|last quarter|third quarter|half|super|blue)[ -]?moons?", ASK_WHEN = "(?:when(?:'s|s| is| was| will| does| do| are)?|what (?:day|date|time|night)(?: is| was| will)?|how (?:long|many (?:days|weeks|nights|more days)|soon|much longer)(?: is it| are left| left| to go)?(?: until| till| to| before)?|(?:the )?dates? (?:of|for))";
const whole = source => new RegExp(`^(?:${source})$`);
const PHASE_WHEN = whole(`(${ASK_WHEN} )?(?:there (?:be )?|we (?:get|have|see) )?(?:the |a |an |our |it be )*(next |last |previous )?${PHASE}(?: (?:be|happen|coming(?: up)?|going to be|due|again|occur))?(?: (?:in|of) (${MONTHS.join("|")}|this month|next month)| (this month|next month))?`);
const PHASE_IS = whole(`(?:is|will|was|are)(?: it| there| the moon| we)?(?: going to)?(?: be| have| having)?(?: a| the| it)? ?(?:${PHASE}|(full|new))`);
const PHASE_WHAT = whole("(?:what|which)(?:'s|s| is| was| will be)? (?:the )?(?:current )?(?:moon phase|phase (?:of the moon|is the moon|is it|will the moon be|was the moon|of the moon is it)|moon is it)(?: in| at)?|(?:what|which) (?:moon )?phase (?:is|will|was) (?:the )?moon(?: be)?(?: in| at)?|(?:the )?moon phase|(?:the )?phase of the moon|how (?:full|big|bright) (?:is|will|was) the moon(?: be)?|what (?:does|will|did) the moon look like|what(?:'s|s| is) the moon (?:doing|like)|what kind of moon is it|how much of the moon (?:is|will be) (?:lit|visible|showing)|is the moon (?:waxing or waning|waning or waxing|growing or shrinking|waxing|waning)");
const RISE = "(rises?|comes? up|comes? out|(?:be |is )?(?:up|out|visible)|appears?|sets?|goes? down|go(?:ing)? down|disappears?)", FALL = /set|down|disappear/;
const CLOCK_ASK = "(?:(?:at )?what time|when|how late|how early|how long)";
const MOON_RISE = whole(`(?:${CLOCK_ASK} (?:does|will|is|do|did) (?:the )?moon ${RISE}|(?:(?:when|what time|what)(?:'s|s| is) (?:the )?)?moon ?(rise|set)(?: time)?|${CLOCK_ASK} (?:can|could|will) (?:i|we) (?:be able to )?(?:see|spot) the moon)`);
const MOON_WHERE = whole("why (?:can't|cant|cannot|can|don't|dont|do) (?:i|we)(?: not)? (?:see|find) the moon|why (?:is|isn't) (?:the moon (?:not )?(?:out|up|visible|gone)|there no moon)|where (?:did|has) the moon go(?:ne)?");
const LOOK = "(?:see|spot|find|look for|look at|watch|view|catch|observe)", ABOUT = "(?:the )?(?:planet |star |constellation )?(.{3,24}?)(?: constellation)?";
const SEEN_WHEN = [
  whole(`${CLOCK_ASK} (?:does|will|is|do) ${ABOUT} ${RISE}`), whole(`${CLOCK_ASK} (?:can|could|will|should|do) (?:i|we) (?:be able to )?${LOOK} ${ABOUT}`),
  whole(`(?:(?:what|when)(?:'s|s| is) )?(?:the )?best time (?:of (?:the )?night )?to ${LOOK} ${ABOUT}`),
];
const SEEN_YES = [whole(`(?:can|could|will) (?:i|we) (?:be able to )?(?:still )?${LOOK} ${ABOUT}`), whole(`(?:is|will) ${ABOUT} (?:be )?(?:visible|up|out)`)];
const HALF_STAR = whole("is (venus|jupiter|mercury|saturn|mars) (?:a |an |the )?(morning|evening) star");
const PLANET_LIST = whole("(?:what|which|how many)(?: of the)? (?:visible )?planets?(?: (?:can|could|will|are|is|should) (?:(?:i|we) (?:be able to )?(?:see|spot|look for)|(?:be )?(?:visible|up|out|showing|in the sky|overhead)))(?: in the (?:night )?sky)?|(?:can|could|will) (?:i|we) (?:be able to )?(?:see|spot) (?:any|the|all the|all of the) planets|(?:are|will) (?:there )?(?:any|the|all the)(?: visible)? planets (?:be )?(?:visible|up|out|aligned|lined up|in alignment|in a line|in the sky)|(?:the )?(?:visible )?planets");
const COLOUR = "(red|reddish|orange|orangish|blue|bluish|white|yellow)", THING = "(star|stars|light|lights|planet|dot|object|thing|spot)";
const WAY = "(north|south|east|west|north ?east|north ?west|south ?east|south ?west)", TOWARD = `(?: (?:low|high|up|way up|right|down))*(?: (?:(?:in|to|toward|towards|over) (?:the |my )?${WAY}(?:ern)?(?: sky)?|((?:right |just )?(?:next to|near|beside|by|close to|under|below|above|with|left of|right of|to the left of|to the right of) the moon)|(in the (?:night |evening |morning )?sky|up there|overhead|above (?:me|us)|out there)))?`;
const BRIGHT = whole(`(?:what|which)(?:'s|s| is| are)?(?: that| the| those| this)?((?: (?:really|very|super|so|big|huge|tiny|single|one|shiny|bright|brightest|shining|steady|twinkling|${COLOUR}))*) ${THING}(?: (?:is|are)(?: (?:that|it|this))?)?(?: i(?:'m| am)? (?:see|seeing|looking at|can see))?${TOWARD}(?: (?:is|are) (?:that|it|this))?`);
const LOOKING = whole(`what am i (?:looking at|seeing)${TOWARD}|what(?:'s|s| is) ((?:next to|near|beside|by|close to) the moon)`);
const SHOWER = "(perseid|geminid|quadrantid|lyrid|orionid|leonid|ursid|(?:eta )?aquar(?:i)?id)s?", SHOWER_WHEN = whole(`(${ASK_WHEN} )?(?:the )?(?:next )?${SHOWER}( meteor showers?| meteors?| showers?| shooting stars)?(?: (?:be|peak(?:ing)?|start|happen|visible|coming|best|this year|next year|at their peak))*|(?:when|what time) (?:can|should) (?:i|we) (?:see|watch|look for) (?:the )?${SHOWER}(?: meteor showers?| meteors?| shower)?`);
const SHOWER_IS = whole("(?:is|are|will)(?: there)?(?: going to)?(?: be)?(?: an?| any)? ?(?:meteor showers?|meteors?|shooting stars?|falling stars?)(?: showers?| going on| happening| visible)*|(?:can|will) (?:i|we) (?:be able to )?see (?:any |a |the )?(?:meteor shower|meteors|shooting stars?|falling stars?)");
const TOTAL = whole(`(?:${ASK_WHEN} )?(?:the |a |an |there be )*(?:next )?total (?:(solar|lunar) )?eclipse(?: of the (sun|moon))?(?: (?:be|happen|coming(?: up)?|visible))*|(?:when|what year) (?:can|will) (?:i|we) (?:see|get|have) (?:the next|a|another) total (?:(solar|lunar) )?eclipse`);
const SEASON = whole(`(${ASK_WHEN} )?(?:it be |the |is |it )*(?:next )?(?:(winter|summer|june|december) solstice|(spring|vernal|fall|autumn|autumnal|march|september) equinox|(?:official(?:ly)? )?(?:first day|start|beginning) of (spring|summer|fall|autumn|winter)|(spring|summer|fall|autumn|winter) (?:officially )?(?:start|begin|arrive|here)s?|(shortest|longest) day(?: of the year)?)`);
const DARK_ENOUGH = whole("(?:when|what time|how late) (?:will it be|is it|does it get|can i go out|will the sky be|is the sky)(?: (?:fully|completely|totally|really|truly|properly|pitch))? dark(?: enough)?(?: (?:for (?:stargazing|star gazing|the stars|stars|my telescope|a telescope)|to (?:see|look at|watch|photograph) (?:the |any )?(?:stars|sky|night sky|planets|milky way)|to star ?gaze))?|(?:when|what time) (?:do|will|can i see|can we see|does) the (?:first )?stars?(?: (?:come|be|start to come|go|show)(?:s)?(?: (?:out|visible|up))?)?");
const MILKY = whole("(?:(?:can|could|will) (?:i|we) (?:be able to )?(?:see|spot|photograph)|(?:is|will)|(?:when|what time|where) (?:can|could|will|should|is|do)(?: (?:i|we))?(?: (?:be able to )?(?:see|spot|find|look for|photograph))?|(?:what(?:'s|s| is) )?(?:the )?best time to (?:see|photograph)) the milky way(?: (?:be )?(?:visible|up|out|tonight|best))*");
const PLAIN_SKY = whole("(?:what (?:will|does|is) )?(?:the )?(?:night )?sky(?: (?:going to )?look like)?|(?:the )?stars|(?:what(?:'s|s| is| will be)|anything|is there anything)(?: up)?(?: (?:interesting|good|worth seeing|to see))? in the (?:night )?sky");

/** Days from today for what takeTime found, or null when it is no single day. */
function dayAway(when, now) {
  if (when === "now") return 0; if (when === "tomorrow") return 1;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const name = when === "weekend" ? "saturday" : when.replace(/^next /, ""), week = WEEKDAYS.indexOf(name);
  if (week >= 0) { const away = (week - now.getDay() + 7) % 7; return when.startsWith("next ") && away < 7 ? (away || 7) + (away && away < 3 ? 7 : 0) : away; }
  const [, month, day] = /^([a-z]+) (\d+)$/.exec(when) ?? []; if (!day) return null;
  let date = new Date(now.getFullYear(), MONTHS.indexOf(month), Number(day)); if (date < today) date = new Date(now.getFullYear() + 1, MONTHS.indexOf(month), Number(day));
  return Math.round((date - today) / DAY);
}
/** One thing in the sky by its name. Names that are also ordinary words, such as Leo, need more than a "when can I see". */
function thingCalled(name, sure = false) {
  const said = name.replace(/^the /, ""); if (said === "sun") return null;
  const target = TARGETS.find(each => each.names.includes(said));
  return target && (sure || said === "mercury" || !PLAIN_WORDS.has(said)) ? target : null;
}
/**
 * A question about the sky as { ask, target?, days, ... }, or null. `last` is
 * the one before, so "what about tomorrow" and "and Saturn?" follow it.
 */
export function parseSkyTalk(content, { now = new Date(), last = null } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 140 || /[\n\r]/.test(raw)) return null;
  let text = raw.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(/[\s?.!]+$/, "").replace(LEAD, "").replace(TAIL, ""), place = null;
  const spot = / (?:in|from|for|over|at|near) ([a-z][a-z .'-]{2,30}?)(?=$| (?:tonight|tomorrow|today|right now|now|this|on|next)\b)/.exec(text), city = spot && findPlace(spot[1]);
  if (city) { place = city; text = `${text.slice(0, spot.index)}${text.slice(spot.index + spot[0].length)}`.trim(); }
  const took = takeTime(text, now), rest = `${took.rest}${took.out ? " out" : ""}`.replace(/ (?:at )?(?:night|this evening)$/, "").replace(/\s+/g, " ").trim(), days = dayAway(took.when, now);
  if (!rest && !last || days === null) return null;
  const tonight = /\b(?:tonight|this evening|overnight)\b/.test(text), base = { days, ...(tonight ? { tonight } : {}), ...(place ? { place } : {}) };
  const found = question(rest, { ...took, tonight }) ?? (last?.ask ? follow(rest, took, last) : null);
  if (found?.ask === "sky") return { target: null, ...(days ? { night: new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, 12) } : {}), ...(place ? { place } : {}) };
  if (found) return { target: null, ...base, ...found };
  // The night view's own questions, asked of another town.
  if (place) { const known = parseSkyRequest(rest); if (known && (known.coming || known.target) && !took.said) return { ...known, place }; }
  return null;
}
function question(text, { said, tonight, when, hour }) {
  let m = PHASE_WHEN.exec(text);
  if (m && (m[1] || m[2] || m[4] || m[5]) && !said && !(/super|blue/.test(m[3]) && (m[4] || m[5] || /last|previous/.test(m[2] ?? "")))) return { ask: "phase", phase: m[3], back: /last|previous/.test(m[2] ?? "") && !/^(?:how|when will)/.test(text), ...(m[4] ?? m[5] ? { month: m[4] ?? m[5] } : {}) };
  m = PHASE_IS.exec(text); if (m) return { ask: "isPhase", phase: m[1] ?? m[2] };
  if (PHASE_WHAT.test(text) || said && /^(?:the )?moon$/.test(text)) return { ask: "moon", target: "body:Moon" };
  m = MOON_RISE.exec(text); if (m) return { ask: "moonrise", target: "body:Moon", set: FALL.test(m[1] ?? m[2] ?? "") };
  if (MOON_WHERE.test(text)) return { ask: "noMoon", target: "body:Moon" };
  m = HALF_STAR.exec(text); if (m) return { ask: "seen", target: thingCalled(m[1]).id, half: m[2] };
  if (PLANET_LIST.test(text) && (said || !/^(?:the )?(?:visible )?planets$/.test(text))) return { ask: "planets" };
  if (MILKY.test(text)) return { ask: "milky" };
  if (DARK_ENOUGH.test(text) && !/^(?:when|what time) (?:does it get|is it|will it be) dark$/.test(text)) return { ask: "dark" };
  for (const pattern of SEEN_WHEN) {
    m = pattern.exec(text); if (!m) continue;
    const target = thingCalled(m[1], /\bconstellation\b/.test(text)); if (!target || target.kind === "moon") continue;
    return { ask: "seen", target: target.id, ...(m[2] && /^(?:rise|set|come|go)/.test(m[2]) ? { rise: true, set: FALL.test(m[2]) } : {}) };
  }
  for (const pattern of SEEN_YES) {
    // Without a night named, "can I see Mars" and "is Venus up" ask about this minute, and the night view answers them.
    m = pattern.exec(text); const target = m && thingCalled(m[1]);
    if (target && target.kind !== "moon" && (tonight || when !== "now" || m[1] === "mercury")) return { ask: "seen", target: target.id, yes: true };
  }
  m = BRIGHT.exec(text);
  if (m) {
    const bright = /\b(?:bright|brightest|shiny|shining|steady|twinkling)\b/.test(m[1]) || Boolean(m[2]), sure = m[4] || m[5] || m[6];
    // "What's that light" may be on the ceiling, "what is the red planet" is a fact.
    if (/star|planet/.test(m[3]) ? bright && !(m[3] === "planet" && !sure) || sure : sure && (bright || /\bthat\b/.test(text))) return { ask: "bright", way: m[4]?.replace(" ", ""), byMoon: Boolean(m[5]), colour: m[2], only: m[3] === "planet" ? "planet" : undefined, most: /brightest/.test(m[1]) };
  }
  m = LOOKING.exec(text); if (m && (m[1] || m[2] || m[3] || m[4])) return { ask: "bright", way: m[1]?.replace(" ", ""), byMoon: Boolean(m[2] ?? m[4]) };
  m = SHOWER_WHEN.exec(text); if (m && (m[1] || m[3] || m[4])) return { ask: "shower", shower: (m[2] ?? m[4]).replace(/^eta /, "").replace("aquarid", "aquariid") };
  if (SHOWER_IS.test(text) && said) return { ask: "meteors" };
  m = TOTAL.exec(text); if (m) return { ask: "total", of: /lunar|moon/.test(m[1] ?? m[2] ?? m[3] ?? "") ? "moon" : "sun" };
  m = SEASON.exec(text);
  if (m && (m[1] || !(m[4] ?? m[5]))) return { ask: "season", name: m[2] ? `${m[2]} solstice` : m[3] ? `${m[3]} equinox` : m[6] ? `${m[6]} day` : `start of ${m[4] ?? m[5]}` };
  // With an hour in it the night view's own reader knows better.
  if (PLAIN_SKY.test(text) && hour === null && (tonight || when !== "now")) return { ask: "sky" };
  return null;
}
function follow(rest, { said }, last) {
  const { days: _, tonight: __, ...kept } = last, about = /^(?:(?:and|so|but|ok|okay)[, ]*)?(?:(?:what|how) about)?(?: (?:for|on|in))? ?(?:the )?(.*)$/.exec(rest)?.[1];
  if (about === undefined) return null;
  if (!about) return said ? kept : null;
  const phase = new RegExp(`^(?:next )?${PHASE}$`).exec(about); if (phase && ["phase", "isPhase", "moon"].includes(last.ask)) return { ask: "phase", phase: phase[1] };
  const target = ["seen", "planets"].includes(last.ask) ? thingCalled(about, false) : null;
  return target && target.kind !== "moon" ? { ...kept, ask: "seen", target: target.id } : null;
}

// ---- Nights ------------------------------------------------------------------
/** Midday by the Sun on the day `days` from today. */
function noonOf(now, place, days) {
  const shift = (12 - place.lon / 15) * HOUR, before = Math.floor((now.getTime() - shift) / DAY) * DAY + shift;
  // The hour of the day where the place is, by its Sun: before noon, today's noon is still to come.
  return new Date(before + (now.getTime() - before >= 12 * HOUR ? DAY : 0) + days * DAY);
}
/** Before sunrise: is the night that is still going on meant? At 2 in the morning
 *  "tonight" is, at 6 it is the coming one, and "can I see Mars" is about now. */
const stillOn = (now, place, tonight) => { const left = noonOf(now, place, 0) - now; return left > 0 && left < 12 * HOUR && sunAltitude(now, place) < -4 && !(tonight && left < 8 * HOUR); };
/** One night: from midday, or from now when it has begun, to the next midday. */
function nightOf(now, place, days, tonight) {
  let from = noonOf(now, place, days);
  if (!days && stillOn(now, place, tonight)) from = new Date(from.getTime() - DAY);
  return { from: !days && now > from ? now : from, to: new Date(from.getTime() + DAY) };
}
const middleOf = (now, place, days, tonight) => new Date(nightOf(now, place, days, tonight).to.getTime() - DAY / 2);
/** "tonight", "tomorrow night", "on Friday night", "on the night of January 15". */
function nightWord(now, place, days, tonight) {
  const noon = noonOf(now, place, days);
  return days === 0 ? noon - now < 8 * HOUR && stillOn(now, place, tonight) ? "this morning" : "tonight" : days === 1 ? "tomorrow night" : days < 7 ? `on ${weekday(noon, place)} night` : `on the night of ${dateLabel(noon, place)}`;
}
const onDay = (date, place, now) => whenLabel(date, place, now).replace(/, \d+:.*$/, "");
const weekday = (date, place) => new Intl.DateTimeFormat("en-US", { timeZone: place.zone, weekday: "long" }).format(date);
/** "on January 22 at 6:17 AM, in 23 days". */
function ahead(date, place, now) {
  const day = moment => Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: place.zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(moment)), days = Math.round((day(date) - day(now)) / DAY);
  return `${days === 0 ? "today " : ""}${whenLabel(date, place, now, true)}${days > 1 && days < 100 ? `, in ${days} days` : days === -1 ? ", yesterday" : days < -1 ? `, ${-days} days ago` : ""}`;
}
/** How dark it has to be and how high it has to stand for the eye alone. */
function needs(target, mag) {
  if (target.kind === "constellation") return { sun: -12, alt: 15 };
  if (mag >= 5.5) return { sun: -14, alt: 20 };
  return { sun: mag < -3 ? -2 : mag < -1 ? -5 : mag < 1 ? -7 : -9, alt: mag < 1 ? 6 : 10 };
}
const placeAt = target => {
  if (target.id.startsWith("body:")) return (date, observer) => bodyAt(target.name, date, observer);
  return (date, observer, place) => skyAt(date, place).at(target);
};
/** When one thing can be seen in a night: { from, to, best, at }, or null. */
export function seenIn(target, night, place, step = 10) {
  const observer = observerAt(place), where = placeAt(target), mag = target.kind === "constellation" ? 2 : target.kind === "star" ? target.mag : A.Illumination(A.Body[target.name], night.from).mag, need = needs(target, mag);
  let from = null, to = null, best = null, top = -90;
  for (let t = night.from.getTime(); t <= night.to.getTime(); t += step * MINUTE) {
    const date = new Date(t), up = bodyAt("Sun", date, observer).alt < need.sun ? where(date, observer, place) : null;
    if (up && up.alt > need.alt) { from ??= date; to = date; if (up.alt > top) { top = up.alt; best = { date, at: up }; } } else if (from) break;
  }
  return from && (to - from >= 15 * MINUTE || from.getTime() === night.from.getTime()) ? { from, to, best: best.date, at: best.at, start: where(from, observer, place), open: from.getTime() === night.from.getTime() } : null;
}
/** Which end of the night a view lies in. */
function endOf(seen, night, place) {
  const observer = observerAt(place), dusk = bodyAt("Sun", new Date(seen.from.getTime() - 40 * MINUTE), observer).alt > -9, dawn = bodyAt("Sun", new Date(seen.to.getTime() + 40 * MINUTE), observer).alt > -9;
  return { dusk, dawn };
}
/** The first night it can be seen again, looked for in steps of four days, and at which end. */
function nextSeen(target, now, place, days) {
  for (let n = days + 4; n < days + 500; n += 4) { const night = nightOf(now, place, n), seen = seenIn(target, night, place, 20); if (seen) return { night, seen, days: n }; }
  return null;
}
const time = (date, place) => clock(new Date(Math.round(date.getTime() / (5 * MINUTE)) * 5 * MINUTE), place);
/** "up now, partway up in the south, until about 11:10 PM". */
function windowWords(seen, night, place) {
  const { dawn } = endOf(seen, night, place), until = dawn ? "until dawn" : `until about ${time(seen.to, place)}`;
  return seen.open ? `up now, ${whereText(seen.start)}, ${until}` : `from about ${time(seen.from, place)}, ${whereText(seen.start)}, ${until}`;
}

// ---- Answers -------------------------------------------------------------------
const EYES = ["Mercury", "Venus", "Mars", "Jupiter", "Saturn"].map(name => targetById(`body:${name}`));
const PHASES = { new: 0, "first quarter": 90, full: 180, half: 90, super: 180, blue: 180, "last quarter": 270, "third quarter": 270 };
const MOON_NAMES = { new: "new Moon", "first quarter": "first quarter Moon", full: "full Moon", half: "half Moon", super: "supermoon", blue: "blue Moon", "last quarter": "last quarter Moon", "third quarter": "last quarter Moon" };
const phaseAfter = (degrees, date) => A.SearchMoonPhase(degrees, date, 40).date;
function phaseBefore(degrees, date) {
  let found = phaseAfter(degrees, new Date(date.getTime() - 60 * DAY));
  for (;;) { const next = phaseAfter(degrees, new Date(found.getTime() + DAY)); if (next >= date) return found; found = next; }
}
const monthOf = (date, place) => new Intl.DateTimeFormat("en-CA", { timeZone: place.zone, year: "numeric", month: "2-digit" }).format(date);
const kmTo = date => { const v = A.GeoVector(A.Body.Moon, date, true); return Math.hypot(v.x, v.y, v.z) * KM; };
const SUPER = 362_000;
const lit = date => Math.round(A.Illumination(A.Body.Moon, date).phase_fraction * 100);
const moonAt = date => { const degrees = A.MoonPhase(date); return { degrees, name: phaseName(degrees), lit: lit(date), growing: degrees < 180 }; };
/** The Moon as a thing one can call it: "a waning crescent, 35 percent lit". */
const moonWords = moon => `${/^(?:full|new) /.test(moon.name) ? moon.name.split(" ")[0] : `a ${moon.name}`}, ${moon.lit} percent lit`;

const ANSWERS = {
  phase({ phase, back, month }, place, now) {
    const name = MOON_NAMES[phase], target = "body:Moon";
    if (month) {
      const today = monthOf(now, place), [year, nr] = today.split("-").map(Number), wanted = month === "this month" ? nr : month === "next month" ? nr % 12 + 1 : MONTHS.indexOf(month) + 1, there = `${wanted < nr ? year + 1 : year}-${String(wanted).padStart(2, "0")}`, all = [];
      for (let at = phaseAfter(PHASES[phase], new Date(Date.parse(`${there}-01T00:00:00Z`) - DAY)); monthOf(at, place) <= there; at = phaseAfter(PHASES[phase], new Date(at.getTime() + DAY))) if (monthOf(at, place) === there) all.push(at);
      const said = month.includes("month") ? capital(month) : `In ${capital(month)}`;
      return { target, date: all[0], text: all.length ? `${said} the ${name} ${all.at(-1) < now ? "was" : "is"} ${listed(all.map(date => ahead(date, place, now)))}${all.length > 1 ? ". Two in one month: the second is called a blue Moon" : ""}.${all.at(-1) < now ? ` The next one is ${ahead(phaseAfter(PHASES[phase], now), place, now)}.` : ""}` : `${said} there is no ${name}. The next one is ${ahead(phaseAfter(PHASES[phase], now), place, now)}.` };
    }
    if (phase === "super" || phase === "blue") {
      let at = phaseAfter(180, now);
      for (let i = 0; i < 80; i++, at = phaseAfter(180, new Date(at.getTime() + DAY))) {
        if (phase === "super" ? kmTo(at) < SUPER : monthOf(phaseBefore(180, new Date(at.getTime() - DAY)), place) === monthOf(at, place)) break;
      }
      return { target, date: at, text: phase === "super" ? `The next supermoon is ${ahead(at, place, now)}. The full Moon is then ${Math.round(kmTo(at) / 1000)} thousand km away, close to the nearest it ever comes. I count a full Moon nearer than ${SUPER / 1000} thousand km; others draw that line elsewhere.` : `The next blue Moon is ${ahead(at, place, now)}. That is the second full Moon in one month. It isn't blue.` };
    }
    const both = phase === "half", date = back ? phaseBefore(PHASES[phase], now) : both ? [90, 270].map(each => phaseAfter(each, now)).sort((a, b) => a - b)[0] : phaseAfter(PHASES[phase], now);
    const more = phase === "new" ? " It can't be seen then, which makes those nights the darkest and best for stars." : phase === "full" && !back ? " It rises around sunset and shines all night." : "";
    return { target, date, text: `The ${back ? "last" : "next"} ${name} ${back ? "was" : "is"} ${ahead(date, place, now)}.${more}` };
  },
  isPhase({ phase, days, tonight }, place, now) {
    if (["super", "blue"].includes(phase)) { const next = ANSWERS.phase({ phase }, place, now), on = Math.abs(next.date - middleOf(now, place, days, tonight)) <= DAY / 2; return { ...next, text: `${on ? "Yes." : "No."} ${next.text}` }; }
    const degrees = PHASES[phase], middle = middleOf(now, place, days, tonight), word = nightWord(now, place, days, tonight);
    const near = [phaseBefore(degrees, middle), phaseAfter(degrees, middle)].sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0], off = Math.abs(near - middle), moon = moonAt(middle), next = phaseAfter(degrees, now), name = MOON_NAMES[phase], exact = `${near < now ? "was" : "is"} ${ahead(near, place, now)}`;
    const text = off <= DAY / 2 ? `Yes, ${word} is the ${name}. The exact moment ${exact}.`
      : off <= 1.6 * DAY && phase === "full" ? `Almost. The Moon is ${moon.lit} percent lit ${word} and looks full. The exact full Moon ${exact}.`
      : `No. ${capital(word)} the Moon is ${moonWords(moon)}. The next ${name} is ${ahead(next, place, now)}.`;
    return { target: "body:Moon", date: showMoon(now, place, days), text };
  },
  moon({ days, tonight }, place, now) {
    const at = days ? new Date(noonOf(now, place, days).getTime() + 9 * HOUR) : now, moon = moonAt(at), next = [["new Moon", 0], ["full Moon", 180]].map(([name, degrees]) => ({ name, date: phaseAfter(degrees, at) })).sort((a, b) => a.date - b.date);
    const way = moon.name === "new Moon" ? ". You can't see it" : moon.name === "full Moon" ? "" : `, and ${moon.growing ? "growing" : "shrinking"}`;
    return { target: "body:Moon", date: showMoon(now, place, days), text: `${days || tonight ? capital(nightWord(now, place, days, tonight)) : "Right now"} the Moon is ${moonWords(moon)}${way}. ${riseWords(now, place, days, false, "It")} The next ${next[0].name} is ${whenLabel(next[0].date, place, now, true)}, the next ${next[1].name} ${whenLabel(next[1].date, place, now, true)}.` };
  },
  moonrise({ days, set }, place, now) {
    const moon = moonAt(days ? new Date(noonOf(now, place, days).getTime() + 9 * HOUR) : now);
    return { target: "body:Moon", date: showMoon(now, place, days), text: `From ${place.name}: ${riseWords(now, place, days, set)} It is ${moonWords(moon)}.` };
  },
  noMoon(_, place, now) {
    const sky = skyAt(now, place), at = sky.bodies.Moon, moon = moonAt(now);
    const text = moon.name === "new Moon" ? `It is new Moon: its lit side faces away from us, so there is nothing to see. A thin crescent comes back in the evening in two or three days.`
      : at.alt < 0 ? `It is below the horizon. ${riseWords(now, place, 0, false, "It")}` : at.alt < 10 ? `It is up, but very low in the ${compass(at.az)}, so houses or trees may hide it.`
      : sky.sunAlt > 0 ? `It is up, ${whereText(at)}, but pale by day: ${moon.lit} percent of it is lit.` : `It should be there: ${whereText(at)}, ${moon.lit} percent lit. If you can't see it, clouds are the likely reason.`;
    return { target: "body:Moon", date: at.alt < 0 ? showMoon(now, place, 0) : now, text };
  },
  seen({ target: id, days, yes, rise, set, half, tonight }, place, now) {
    const target = targetById(id), night = nightOf(now, place, days, tonight), seen = seenIn(target, night, place), word = nightWord(now, place, days, tonight), name = named(target), parts = [], faint = target.id === "body:Uranus" || target.id === "body:Neptune";
    const go = rise ? riseSet(target, night.from, place) : null;
    if (go && !go.rise && !go.set) parts.push(target.vector && skyAt(now, place).at(target).alt < 0 ? `${capital(name)} never rises in ${place.name}.` : `${capital(name)} never sets in ${place.name}: it is in the sky at any hour.`);
    else if (go) { const [first, second] = set ? [["sets", go.set], ["rises", go.rise]] : [["rises", go.rise], ["sets", go.set]]; if (first[1]) parts.push(`${capital(name)} ${first[0]} ${whenLabel(first[1], place, now, true)}${second[1] > first[1] ? ` and ${second[0]} ${whenLabel(second[1], place, now, true)}` : ""}.`); }
    if (seen) {
      const high = whereText(seen.at);
      if (half) { const all = { from: new Date(night.to.getTime() - DAY), to: night.to }, ends = endOf(seenIn(target, all, place) ?? seen, all, place); parts.push(half === "morning" ? ends.dawn ? "Yes." : "No, it goes down before the morning." : ends.dusk ? "Yes." : "No, it comes up later in the night."); }
      else if (yes) parts.push("Yes.");
      parts.push(`From ${place.name} you can see ${name}${faint ? " with binoculars or a telescope" : ""} ${word}: ${windowWords(seen, night, place)}.`);
      if (Math.abs(seen.best - seen.from) > 40 * MINUTE) parts.push(`It is highest at about ${time(seen.best, place)}, ${high}.`);
      if (target.kind === "planet" && !faint) parts.push("Look for a steady light that doesn't twinkle.");
      return { target: id, date: seen.open ? now : seen.best, text: parts.join(" ") };
    }
    const next = go && !go.rise && !go.set && target.vector && skyAt(now, place).at(target).alt < 0 ? null : nextSeen(target, now, place, days), sun = target.id.startsWith("body:") ? apart(target, night.from) : 90;
    // Late in the evening it may simply have gone down already.
    const gone = !days && seenIn(target, { from: new Date(night.to.getTime() - DAY), to: night.to }, place);
    parts.push(`${yes || half ? "No. " : ""}${capital(name)} can't be seen from ${place.name} ${gone ? "any more " : ""}${word}: ${gone ? skyAt(now, place).at(target).alt > 3 ? "it is too light now" : "it has gone down" : sun < 16 ? "it is too close to the Sun" : "it is not up while it is dark"}.`);
    if (gone) { const after = { from: night.to, to: new Date(night.to.getTime() + DAY) }, again = seenIn(target, after, place); if (again) parts.push(`The next night you can see it ${windowWords(again, after, place).replace(/^up now, /, "")}.`); }
    else if (next) { const { dusk, dawn } = endOf(next.seen, next.night, place); parts.push(`From about ${onDay(next.night.from, place, now)} you can see it ${dusk && dawn ? "at night" : dusk ? "after sunset" : dawn ? "before sunrise" : "late at night"}, in the ${compass(next.seen.start.az)}.`); }
    else parts.push(target.vector ? "It never climbs high enough there." : "I found no good time in the next year.");
    return { target: id, date: next && !gone ? next.seen.best : bestTime(now, place).date, text: parts.join(" ") };
  },
  planets({ days, tonight }, place, now) {
    const night = nightOf(now, place, days, tonight), word = nightWord(now, place, days, tonight), rows = EYES.map(target => ({ target, seen: seenIn(target, night, place) })), up = rows.filter(row => row.seen).sort((a, b) => a.seen.from - b.seen.from), down = rows.filter(row => !row.seen).map(row => row.target.name);
    const best = up.find(row => row.seen.open) ?? up[0], count = ["", "one planet", "two planets", "three planets", "four planets", "five planets"][up.length];
    const text = up.length ? `From ${place.name} you can see ${count} with your own eyes ${word}:\n\n${up.map(({ target, seen }) => `- ${target.name}: ${windowWords(seen, night, place)}`).join("\n")}\n\n${down.length ? `Not ${word}: ${listed(down)}. ` : ""}A planet shines steadily, a star twinkles.`
      : `From ${place.name} no planet can be seen with your own eyes ${days || sunAltitude(now, place) > -3 ? word : "in the rest of the night"}.`;
    return { target: best?.target.id ?? null, date: best ? best.seen.open ? now : best.seen.best : bestTime(now, place).date, text };
  },
  bright({ way, byMoon, colour, only, most, days, tonight }, place, now) {
    const dark = !days && sunAltitude(now, place) < -3, date = days ? new Date(nightOf(now, place, days, tonight).from.getTime()) : now, start = dark ? now : bestTime(date, place).date;
    // Beside the Moon: not before the Moon itself is there.
    const later = byMoon && bodyAt("Moon", start, observerAt(place)).alt < 3 ? riseSet(targetById("body:Moon"), start, place).rise : null, when = later ? new Date(later.getTime() + 60 * MINUTE) : start, sky = skyAt(when, place), at = dark && !later ? "now" : whenLabel(when, place, now, true), moon = sky.bodies.Moon;
    const early = later ? "The Moon is not up yet. " : dark || days ? "" : "It is still light, so I looked at the sky once it is dark. ";
    const away = (a, b) => Math.abs((a - b + 540) % 360 - 180), side = way && ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"].indexOf(way) * 45, wide = way && /(?:north|south)(?:east|west)/.test(way) ? 32 : 45;
    const REDS = ["Mars", "Betelgeuse", "Antares", "Aldebaran", "Arcturus", ...(/orang/.test(colour ?? "") ? ["Pollux"] : [])];
    const all = [...EYES.map(target => ({ target, mag: sky.bodies[target.name].mag })), ...(only ? [] : SHINING.map(target => ({ target, mag: target.mag })))].map(each => ({ ...each, at: sky.at(each.target) })).filter(each => each.at.alt > 3).sort((a, b) => a.mag - b.mag);
    const fits = all.filter(each => (side === undefined || side === null || away(each.at.az, side) <= wide) && (!/red|orang/.test(colour ?? "") || REDS.includes(each.target.name)));
    const what = ({ target }) => (target.kind === "planet" ? "a planet" : `a star in ${targetById(`con:${target.code}`)?.name ?? "the sky"}`), here = at === "now" ? "" : ` ${at}`;
    if (byMoon) {
      if (moon.alt < 0 || sky.sunAlt > -3) return { target: "body:Moon", date: when, text: `The Moon is not in the dark sky ${days ? nightWord(now, place, days, tonight) : "tonight"}, so nothing can be seen beside it. ${riseWords(now, place, days)}` };
      const close = all.map(each => ({ ...each, gap: Math.acos(Math.min(1, each.at.dir.reduce((n, v, k) => n + v * moon.dir[k], 0))) * 180 / Math.PI })).sort((a, b) => a.gap - b.gap)[0];
      if (!close) return { target: "body:Moon", date: when, text: `${early}I know of no ${only ?? "bright star or planet"} near the Moon ${at}.` };
      const fists = Math.max(1, Math.round(close.gap / 10));
      return { target: close.target.id, date: when, text: `${early}${close.gap < 16 ? `The bright point nearest to the Moon ${at} is ${close.target.name}, ${what(close)}` : `Nothing bright stands close to the Moon ${at}. The nearest is ${close.target.name}, ${what(close)}`}, about ${fists === 1 ? "a fist" : `${fists} fists`} away at arm's length.` };
    }
    const kind = only ?? (/red|orang/.test(colour ?? "") ? `${colour} point` : "bright point"), where = way ? ` in the ${way}` : "";
    if (!fits.length) return { target: null, date: when, text: `${early}I know of no ${only ? "planet" : /red|orang/.test(colour ?? "") ? `bright ${colour} star or planet` : "bright star or planet"}${where} ${at}. ${only ? "A light there is a star" : "A light there is most likely a plane, a satellite or a lamp on the ground"}.` };
    const [first, second] = fits, parts = [`${early}The brightest ${kind === "bright point" ? "point" : kind}${where}${here || " now"} is ${first.target.name}, ${what(first)}, ${whereText(first.at)}.`];
    if (most && first.target.kind === "planet") { const star = fits.find(each => each.target.kind === "star"); if (star) parts.push(`The brightest real star is ${star.target.name}, ${whereText(star.at)}.`); }
    else if (second) parts.push(`Next comes ${second.target.name}, ${what(second)}, ${whereText(second.at)}.`);
    parts.push("If it moves, it is a plane or a satellite.");
    return { target: first.target.id, date: when, text: parts.join(" ") };
  },
  shower({ shower }, place, now) {
    const event = showersAhead(now, place).find(each => each.name.toLowerCase().includes(shower)); if (!event) return null;
    const moon = lit(event.date);
    return { target: event.target, event, text: event.seen ? `The ${event.name} peak ${ahead(event.date, place, now)}. The nights just before and after are good too. The streaks seem to come from ${targetById(event.target).name}. ${moon > 60 ? `The Moon is ${moon} percent lit then and will hide the faint ones.` : "The Moon won't disturb much then."}` : `The ${event.name} peak ${ahead(event.date, place, now)}, but they can hardly be seen from ${place.name}: they come from a part of the sky that stays too low there.` };
  },
  meteors({ days, tonight }, place, now) {
    const middle = middleOf(now, place, days, tonight), word = nightWord(now, place, days, tonight), all = showersAhead(new Date(Math.min(now, middle - DAY)), place).filter(event => event.seen), on = all.find(event => Math.abs(event.date - middle) <= 1.2 * DAY), next = all.find(event => event.date > middle);
    if (on) return { target: on.target, event: on, text: `Yes, the ${on.name} are at their best ${word}. They peak ${ahead(on.date, place, now)}. Look after midnight, away from lights.` };
    return { target: next.target, event: next, text: `No big one ${word}. A few single shooting stars cross any dark night. The next shower is the ${next.name}, ${ahead(next.date, place, now)}.` };
  },
  total({ of }, place, now) {
    if (of === "moon") {
      let after = now;
      for (let i = 0; i < 40; i++) {
        const eclipse = A.SearchLunarEclipse(after), date = eclipse.peak.date; after = new Date(date.getTime() + 10 * DAY);
        if (eclipse.kind === "total" && bodyAt("Moon", date, observerAt(place)).alt > 3) return { target: "body:Moon", date, near: true, text: `The next total eclipse of the Moon you can see from ${place.name} is ${ahead(date, place, now)}. The Moon turns red for a while. You need nothing but your eyes.` };
      }
      return null;
    }
    const world = TOTALS.find(([day]) => Date.parse(`${day}T23:59:59Z`) > now.getTime()); if (!world) return null;
    const [day, path] = world, start = Date.parse(`${day}T00:00:00Z`), local = A.SearchLocalSolarEclipse(new Date(start - DAY), observerAt(place)), peak = local.peak.time.date, here = Math.abs(peak - start - DAY / 2) < 1.5 * DAY && local.peak.altitude > 0;
    const when = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" }).format(start), share = Math.round(local.obscuration * 100);
    const text = `The next total eclipse of the Sun is on ${when}. It is total along a narrow path over ${path}. ${here && local.kind === "total" ? `${place.name} is on that path: ${whenLabel(peak, place, now, true)}.` : here ? `In ${place.name} the Moon covers ${share || "under 1"} percent of the Sun, most of it ${whenLabel(peak, place, now, true)}.` : `It can't be seen from ${place.name}.`} Never look at the Sun without proper eclipse glasses.`;
    return { target: "body:Sun", date: here ? peak : bestTime(now, place).date, near: here, text, ...(here ? {} : { target: null }) };
  },
  season({ name }, place, now) {
    const south = place.lat < 0, key = /june/.test(name) ? 90 : /december/.test(name) ? 270 : /march/.test(name) ? 0 : /september/.test(name) ? 180
      : ((/spring|vernal/.test(name) ? 0 : /summer|longest/.test(name) ? 90 : /fall|autumn/.test(name) ? 180 : 270) + (south ? 180 : 0)) % 360;
    const date = whenSun(key, now), season = ["spring", "summer", "fall", "winter"][(key / 90 + (south ? 2 : 0)) % 4], morning = new Date(noonOf(date, place, 0).getTime() - 11.9 * HOUR), sun = riseSet(targetById("body:Sun"), morning, place), long = sun.rise && sun.set ? sun.set - sun.rise : 0;
    const day = long > 0 ? `${Math.floor(long / HOUR)} hours and ${Math.round(long % HOUR / MINUTE)} minutes` : "", solstice = key % 180 === 90;
    const text = `${/day$/.test(name) ? `The ${name} of the year is` : `The first day of ${season} is`} ${ahead(date, place, now).replace(/ at (\d)/, ", at $1")}: the ${["spring equinox", "summer solstice", "fall equinox", "winter solstice"][["spring", "summer", "fall", "winter"].indexOf(season)]}.${day ? ` The Sun is up for ${day} in ${place.name} that day${solstice ? `, the ${season === "summer" ? "longest" : "shortest"} day of the year` : ", and day and night are nearly equal"}.` : ""}`;
    return { target: "body:Sun", date, text: /autumn/.test(name) ? text.replace(/\bfall\b/g, "autumn") : text };
  },
  dark({ days, tonight }, place, now) {
    const noon = noonOf(now, place, days), observer = observerAt(place), down = degrees => A.SearchAltitude(A.Body.Sun, observer, -1, noon, 1, degrees)?.date, first = down(-6), full = down(-12), moon = seenMoon(nightOf(now, place, days, tonight), place), word = nightWord(now, place, days, tonight);
    if (!full) return { target: null, date: bestTime(now, place).date, text: `It doesn't get properly dark in ${place.name} ${word}: the Sun stays too close under the horizon.${first ? ` The brightest stars show from about ${time(first, place)}.` : ""}` };
    const past = !days && now > full && sunAltitude(now, place) < -12;
    return { target: null, date: past ? now : new Date(full.getTime() + 20 * MINUTE), text: past ? `It is dark enough now in ${place.name}.${moon}` : `In ${place.name} the first bright stars show at about ${time(first, place)} ${word.replace(/ night$/, "").replace("tonight", "this evening")}, and by ${time(full, place)} it is dark enough for all the rest.${moon}` };
  },
  milky({ days, tonight }, place, now) {
    const night = nightOf(now, place, days, tonight), word = nightWord(now, place, days, tonight), core = { id: "core", kind: "constellation", vector: CORE }, seen = seenIn(core, night, place, 15), next = seen ? null : nextSeen(core, now, place, days), moon = seenMoon(night, place);
    if (seen) return { target: "con:Sgr", date: seen.open ? now : seen.best, text: `Yes, if you are far from city lights. Its bright middle is ${windowWords(seen, night, place)}.${moon}` };
    return { target: "con:Cas", date: bestTime(days ? night.from : now, place).date, text: `Only its faint part ${word}: from a really dark place it is a pale band that runs through ${place.lat < 0 ? "the Southern Cross" : "Cassiopeia"}.${next ? ` Its bright middle comes back about ${onDay(next.night.from, place, now)}, ${endOf(next.seen, next.night, place).dawn ? "before sunrise" : "after dark"} in the ${compass(next.seen.start.az)}.` : ""}${moon}` };
  },
};
/** Bright stars, by name, and where the middle of the Milky Way is. */
const SHINING = TARGETS.filter(target => target.kind === "star" && target.mag < 1.7);
const CORE = (([ra, dec]) => [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)])([266.42, -29.01].map(n => n * Math.PI / 180));
/** Total eclipses of the Sun to 2045 (NASA, Fred Espenak), and a point on each path that the tests check. */
export const TOTALS = Object.freeze([["2027-08-02", "southern Spain, North Africa and Arabia", [25.69, 32.64]], ["2028-07-22", "Australia and New Zealand", [-33.87, 151.21]], ["2030-11-25", "southern Africa and Australia", [-29.86, 31.02]], ["2031-11-14", "the Pacific Ocean", [-0.6, -137.6]], ["2033-03-30", "Alaska", [71.29, -156.79]], ["2034-03-20", "Africa, the Middle East and South Asia", [16.1, 22.2]], ["2035-09-02", "China, Korea and Japan", [36.56, 139.88]],
  ["2037-07-13", "Australia and New Zealand", [-27.47, 153.03]], ["2038-12-26", "Australia and New Zealand", [-40.3, 164]], ["2039-12-15", "Antarctica", [-80.9, 172.8]], ["2041-04-30", "Africa", [-8.84, 13.23]], ["2042-04-20", "Indonesia, Malaysia and the Philippines", [27, 137.3]], ["2043-04-09", "the far east of Russia", [61.3, 152]], ["2044-08-23", "Greenland, Canada and Montana", [64.3, -120.4]], ["2045-08-12", "the United States, from California to Florida", [28.54, -81.38]]]);

/** How far a planet stands from the Sun, in degrees. */
function apart(target, date) {
  const [a, b] = [target.name, "Sun"].map(name => { const v = A.GeoVector(A.Body[name], date, true), size = Math.hypot(v.x, v.y, v.z); return [v.x / size, v.y / size, v.z / size]; });
  return Math.acos(Math.min(1, a.reduce((n, v, k) => n + v * b[k], 0))) * 180 / Math.PI;
}
/** " The Moon is bright then, which hides the faint ones.", or "". */
function seenMoon(night, place) {
  const at = new Date(night.from.getTime() + (night.to - night.from) / 2), moon = moonAt(at); if (moon.lit < 45) return "";
  return bodyAt("Moon", at, observerAt(place)).alt > 0 || moon.lit > 70 ? ` The Moon is ${moon.lit} percent lit, and its light hides the faint stars while it is up.` : "";
}
/** When the Moon comes and goes. */
function riseWords(now, place, days, setting = false, who = "The Moon") {
  const moon = targetById("body:Moon"), from = days ? noonOf(now, place, days) : now, { rise, set } = riseSet(moon, from, place), at = skyAt(from, place).bodies.Moon, tell = date => whenLabel(date, place, now, true);
  if (at.alt > 0 && !days) return `${who} is up now, ${whereText(at)}.${set ? ` It sets ${tell(set)}${rise && !setting ? ` and rises again ${tell(rise)}` : ""}.` : ""}`;
  if (setting && set) return `${who} sets ${tell(set)}, in the ${compass(skyAt(set, place).bodies.Moon.az)}.`;
  if (!rise) return `${who} does not rise in the next day.`;
  const after = riseSet(moon, rise, place).set;
  return `${who} rises ${tell(rise)}, in the ${compass(skyAt(rise, place).bodies.Moon.az)}${after ? `, and sets ${tell(after)}` : ""}.`;
}
/** A moment at which the Moon can be looked at in the view. */
function showMoon(now, place, days) {
  const from = days ? new Date(noonOf(now, place, days).getTime() + 8 * HOUR) : now, up = date => bodyAt("Moon", date, observerAt(place)).alt > 8;
  if (up(from)) return from;
  const { rise } = riseSet(targetById("body:Moon"), from, place);
  return rise ? new Date(rise.getTime() + 75 * MINUTE) : from;
}
/**
 * The answer to a request of parseSkyTalk, as the view wants it: { best, text,
 * target, event, near }. `text` stays in the chat, `said` is for the ear.
 */
export function skyTalk(request, place, now) {
  const made = ANSWERS[request.ask]?.(request, place, now); if (!made) return null;
  const { target, event, near = false, text } = made, date = made.date ?? event.date, bare = Math.abs(date - now) < MINUTE;
  return { best: { date, why: bare ? "now" : "later" }, target: target ? targetById(target) : null, ...(event && made.date === undefined ? { event } : {}), near, words: true, text, said: text.replace(/^- (\w+): /gm, "- $1, ").replace(/:\n+- /, ": ").replace(/\n- /g, "; ").replace(/\n+/g, ". ").replace(" A planet shines steadily, a star twinkles.", "") };
}
