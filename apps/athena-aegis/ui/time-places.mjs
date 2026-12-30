/**
 * DATE-ASKS-2: clocks in two places. "When it's 3pm in New York what time is
 * it in London", "9am Pacific in Eastern", "the time difference between Tokyo
 * and Paris", "what time zone am I in", "when do the clocks change". Her small
 * model works these out in its head and is an hour off as soon as one of the
 * places has summer time. Here they come from the device's own time zone
 * data. Pure logic; a place it cannot pin down returns null and goes to Athena.
 */
import { titled } from "./place-zones.mjs";

/** What the clock on the wall shows there, as a number that can be taken away from another. */
export const wall = (date, timeZone) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(date).map(({ type, value }) => [type, Number(value)])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); };

const MINUTE = 60_000, DAY = 86_400_000;
// What people call the zones. "EST" in July is said by people on summer time
// too, so a name stands for the place and its clock of the day, never for a
// fixed number of hours. "IST" is India, Ireland or Israel and is not guessed.
const NAMED = Object.freeze({ __proto__: null,
  "America/New_York": ["Eastern time", "eastern", "eastern time", "est", "edt", "et", "eastern standard time", "eastern daylight time", "east coast time", "the east coast", "east coast"],
  "America/Chicago": ["Central time", "central", "central time", "cst", "cdt", "ct", "central standard time", "central daylight time"],
  "America/Denver": ["Mountain time", "mountain", "mountain time", "mst", "mdt", "mt", "mountain standard time", "mountain daylight time"],
  "America/Los_Angeles": ["Pacific time", "pacific", "pacific time", "pst", "pdt", "pt", "pacific standard time", "pacific daylight time", "west coast time", "the west coast", "west coast"],
  "America/Anchorage": ["Alaska time", "alaska", "alaska time", "akst", "akdt"],
  "Pacific/Honolulu": ["Hawaii time", "hawaii time", "hst"],
  "UTC": ["UTC", "utc", "gmt", "zulu", "z", "greenwich mean time", "universal time", "coordinated universal time"],
  "Europe/London": ["UK time", "uk time", "british time", "bst", "british summer time"],
  "Europe/Paris": ["Central European time", "cet", "cest", "central european time", "central european summer time"],
  "Asia/Tokyo": ["Japan time", "jst", "japan time", "japan standard time"],
  "Australia/Sydney": ["Sydney time", "aest", "aedt", "australian eastern time"],
});
const BY_NAME = new Map(Object.entries(NAMED).flatMap(([zone, [shown, ...names]]) => names.map(name => [name, { zone, shown }])));
const HERE = /^(?:here|my time|our time|local time|my local time|my time zone|my timezone|for me|for us|at home|where i am|where i live)$/;

/** { zone, name, here } for "london", "pacific", "est" or "my time", else null. */
function placeOf(words, zoneOf, mine) {
  const said = words.trim().replace(/^(?:in|at|for) /, "");
  if (HERE.test(said)) return { zone: mine, name: "here", here: true };
  const named = BY_NAME.get(said);
  if (named) return { zone: named.zone, name: named.shown };
  const city = said.replace(/ (?:time|local time)$/, ""), zone = zoneOf(city);
  return zone ? { zone, name: titled(city) } : null;
}

const CLOCK = "(noon|midday|midnight|\\d{1,2}(?:[:.]\\d{2})? ?(?:am|pm|a\\.m\\.?|p\\.m\\.?)?|\\d{4} ?(?:hours|hrs))";
/** Minutes after midnight, or null for "25:00" and "13pm". */
function minutes(clock) {
  if (/^(?:noon|midday)$/.test(clock)) return 720;
  if (clock === "midnight") return 0;
  const army = /^(\d{2})(\d{2}) ?h/.exec(clock), m = army ?? /^(\d{1,2})(?:[:.](\d{2}))? ?([ap])?/.exec(clock);
  const hour = Number(m[1]), minute = Number(m[2] ?? 0), half = army ? null : m[3];
  if (minute > 59 || hour > (half ? 12 : 23) || half && hour < 1) return null;
  return (half ? hour % 12 + (half === "p" ? 12 : 0) : hour) * 60 + minute;
}
const say = ms => { const h = new Date(ms).getUTCHours(), min = new Date(ms).getUTCMinutes(); return `${h % 12 || 12}:${String(min).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
/** "5 hours", "5 hours and 30 minutes". */
function gapWords(ms) {
  const all = Math.round(Math.abs(ms) / MINUTE), hours = Math.floor(all / 60), rest = all % 60;
  return [hours ? `${hours} hour${hours === 1 ? "" : "s"}` : "", rest ? `${rest} minutes` : ""].filter(Boolean).join(" and ");
}
const where = place => place.here ? "here" : /time$|^UTC$/.test(place.name) ? place.name : `in ${place.name}`;
const who = place => place.here ? "you" : place.name;
/** "London is 5 hours ahead of New York." */
function ahead(a, b, now) {
  const gap = wall(now, a.zone) - wall(now, b.zone);
  return gap ? `${a.here ? "You are" : `${a.name} is`} ${gapWords(gap)} ${gap > 0 ? "ahead of" : "behind"} ${who(b)}.` : `${a.here ? "You have" : `${a.name} has`} the same time as ${who(b)}.`;
}

/** The moment today when the clock in that zone shows these minutes. */
function momentAt(zone, minute, now) {
  const shown = wall(now, zone), want = Math.floor(shown / DAY) * DAY + minute * MINUTE;
  let moment = new Date(now.getTime() + want - shown);
  // The clocks may change between now and then.
  moment = new Date(moment.getTime() + want - wall(moment, zone));
  return { moment, want };
}

function turned(from, to, clock, now) {
  const minute = minutes(clock);
  if (minute === null) return null;
  if (from.zone === to.zone && from.here === to.here) return from.name === to.name ? null : `${from.name} and ${to.name} have the same time.`;
  const at = minute => { const { moment, want } = momentAt(from.zone, minute, now), there = wall(moment, to.zone), days = Math.floor(there / DAY) - Math.floor(want / DAY); return { moment, want, words: `**${say(there)}**${days === 1 ? " the next day" : days === -1 ? " the day before" : ""}` }; };
  const first = at(minute);
  // "5 Pacific" with no am or pm: both are told, since a guess would be wrong half the time.
  const second = /^\d{1,2}(?:[:.]\d{2})?$/.test(clock.trim()) && minute >= 60 && minute < 780 ? at((minute + 720) % 1440) : null;
  return `${say(first.want)} ${where(from)} is ${first.words} ${where(to)}${second ? `, and ${say(second.want)} is ${second.words}` : ""}. ${ahead(to, from, first.moment)}`;
}

/** The next time the clocks of a zone change after `now`, or null. Looks one year ahead. */
export function nextClockChange(zone, now, way = 0) {
  const offset = at => wall(at, zone) - Math.floor(at.getTime() / MINUTE) * MINUTE;
  let from = now.getTime();
  for (let day = 0; day < 370; day++, from += DAY) {
    const before = offset(new Date(from)), after = offset(new Date(from + DAY));
    if (before === after || way && Math.sign(after - before) !== way) continue;
    // Found the day; now the minute.
    let low = from, high = from + DAY;
    while (high - low > MINUTE) { const mid = low + Math.floor((high - low) / 2 / MINUTE) * MINUTE; if (offset(new Date(mid)) === before) low = mid; else high = mid; }
    return { at: new Date(high), by: after - before, shownBefore: wall(new Date(high - MINUTE), zone) + MINUTE };
  }
  return null;
}

/** "3:05 PM on Friday", as the clock there shows it. */
const shown = (zone, now) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "numeric", minute: "2-digit", weekday: "long" }).formatToParts(now).map(({ type, value }) => [type, value])); return `${p.hour}:${p.minute} ${p.dayPeriod} on ${p.weekday}`; };
const dayWords = (ms, year = true) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric", ...(year ? { year: "numeric" } : {}) }).format(new Date(ms));

function clocksChange(ask, now, mine, place) {
  // "When do the clocks change in London".
  const away = /^(.+?) (?:in|for) ([a-z .'-]{2,40})$/.exec(ask), there = away && place(away[2]), said = there && !there.here ? away[1] : ask, zone = there && !there.here ? there.zone : mine;
  const m = /^when (?:do|does|will|is|are) (?:the |our |my )?(?:clocks?|time|daylight sav(?:ing|ings)(?: time)?|dst|summer time)(?: next)? (?:change|go (forward|ahead|back|backward)|spring (forward)|fall (back)|(start|begin)|(end|stop)|changing|change again)s?(?: (?:this|next) year| next| again)?$/.exec(said)
    ?? /^when (?:do|will) (?:we|i|they|the clocks) (?:(?:have to )?(?:change|turn|set|move) (?:the|our|my|their) clocks?(?: (forward|ahead|back))?|spring (forward|ahead)|fall (back))(?: next| again)?$/.exec(said)
    ?? /^when (?:is|does) (?:the )?(?:next )?(?:time|clock) change$/.exec(said) ?? /^(?:is|are) (?:the )?(?:clocks?|time) (?:changing|going (?:back|forward)) (?:soon|this weekend|tonight)$/.exec(said);
  if (!m) return null;
  const words = m.slice(1).filter(Boolean).join(" "), way = /forward|ahead|start|begin/.test(words) ? 1 : /back|end|stop/.test(words) ? -1 : 0;
  const change = nextClockChange(zone, now, way), named = zone === mine ? `your time zone, ${mine.replaceAll("_", " ")}` : there.name;
  if (!change) return zone === mine ? `Your time zone, ${mine.replaceAll("_", " ")}, keeps the same time all year, so the clocks do not change.` : `${there.name} keeps the same time all year, so the clocks do not change there.`;
  const hour = gapWords(change.by).replace(/^1 hour$/, "one hour"), days = Math.round((Math.floor(change.shownBefore / DAY) * DAY - Math.floor(wall(now, zone) / DAY) * DAY) / DAY);
  return `The clocks go ${change.by > 0 ? "forward" : "back"} ${hour} on ${dayWords(change.shownBefore)}, at ${say(change.shownBefore)}${days === 0 ? ", which is today" : days === 1 ? ", which is tomorrow" : `, ${days} days from now`}. That is for ${named}.`;
}

function myZone(ask, now, mine) {
  if (!/^(?:what|which) (?:time ?zone|timezone) (?:am i|are we|is this|is it here|is this pc|is my (?:pc|computer|clock))(?: in| on| set to)?(?: right now| now)?$|^what(?:'s| is) (?:my|our|the|this) (?:(?:current|local) )?time ?zone(?: here)?$/.test(ask)) return null;
  const long = new Intl.DateTimeFormat("en-US", { timeZone: mine, timeZoneName: "long" }).formatToParts(now).find(part => part.type === "timeZoneName")?.value ?? "";
  const gap = wall(now, mine) - wall(now, "UTC");
  return `${long ? `${long}. ` : ""}This device is set to ${mine.replaceAll("_", " ")}${mine === "UTC" ? "" : `, ${gap ? `${gapWords(gap)} ${gap > 0 ? "ahead of" : "behind"} UTC` : "the same time as UTC"}`}.`;
}

function difference(ask, now, place) {
  const PLACE = "([a-z .'-]{2,40}?)", FAR = "how (?:many hours|far|much) (?:ahead|behind)", US = "(?:me|us|here|my time|our time)";
  // [wording, which group is asked about, which one it is measured from (0 is here)]
  const forms = [
    [`(?:what(?:'s| is) the |how (?:big|much) is the |the )?(?:time|hour) difference between ${US} and ${PLACE}`, 1, 0],
    [`(?:what(?:'s| is) the |how (?:big|much) is the |the )?(?:time|hour) difference between ${PLACE} and ${US}`, 1, 0],
    [`(?:what(?:'s| is) the |how (?:big|much) is the |the )?(?:time|hour) difference between ${PLACE} and ${PLACE}`, 1, 2],
    [`how many hours (?:is|are) (?:there )?between ${PLACE} and ${PLACE}`, 1, 2],
    [`${FAR}(?: of ${US})? is ${PLACE}(?: (?:of|than|from) ${US})?`, 1, 0],
    [`${FAR} of ${PLACE} is ${PLACE}`, 2, 1],
    [`${FAR} is ${PLACE} (?:of|than|from|compared (?:to|with)) ${PLACE}`, 1, 2],
    // "Is China ahead" alone may be about anything.
    [`is ${PLACE} (?:(?:ahead|behind) (?:of )?${US}|(?:ahead or behind|behind or ahead)(?: (?:of )?${US})?)`, 1, 0],
    [`is ${PLACE} (?:ahead of|behind|ahead or behind) ${PLACE}`, 1, 2],
    [`(?:what(?:'s| is) the |the )?(?:time|hour) difference (?:to|with|from|in|for) ${PLACE}`, 1, 0],
  ];
  for (const [words, asked, from] of forms) {
    const m = new RegExp(`^${words}$`).exec(ask);
    if (!m) continue;
    const a = place(m[asked]), b = place(from ? m[from] : "here");
    if (!a || !b || a.here && b.here) continue;
    if (a.zone === b.zone) return `${a.here ? "You have" : `${a.name} has`} the same time as ${who(b)}.`;
    return `${ahead(a, b, now)} Right now it is ${shown(a.zone, now)} ${where(a)} and ${shown(b.zone, now)} ${where(b)}.`;
  }
  return null;
}

function several(ask, now, place) {
  const m = /^(?:what time is it|what(?:'s| is) the time|time)(?: right now| now)? in ([a-z .'-]{2,30}?)(?:,| and|, and) ([a-z .'-]{2,30}?)(?:(?:,| and|, and) ([a-z .'-]{2,30}?))?(?: right now| now)?$/.exec(ask);
  const places = m?.slice(1).filter(Boolean).map(place);
  if (!places || places.some(p => !p || p.here)) return null;
  return places.map(p => `- ${p.name}: **${shown(p.zone, now)}**`).join("\n");
}

/**
 * The answer in words, or null. `ask` is the question without its greeting and
 * question mark; `zoneOf` turns "london" into "Europe/London".
 */
export function placeTimes(ask, now, zoneOf, mine = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const said = String(ask ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
  if (!said || said.length > 110) return null;
  const place = words => placeOf(words, zoneOf, mine), PLACE = "([a-z .'-]{2,40}?)", IS = "(?:it'?s|it is)", ASK = "(?:what|whats|what's)(?: is)? ?(?:time|the time)? ?(?:is it|it is|will it be|would it be|is that)?";
  const own = clocksChange(said, now, mine, place) ?? myZone(said, now, mine) ?? difference(said, now, place) ?? several(said, now, place);
  if (own) return own;
  // [clock, from, to] in the order each wording names them.
  const forms = [
    [new RegExp(`^(?:if|when) ${IS} ${CLOCK} (?:in |at )?${PLACE},? (?:then )?${ASK} ?(?:in |at |for )?${PLACE}$`), 1, 2, 3],
    [new RegExp(`^${ASK} ?(?:in |at )?${PLACE},? (?:if|when) ${IS} ${CLOCK} (?:in |at )?${PLACE}$`), 2, 3, 1],
    [new RegExp(`^(?:(?:what|whats|what's)(?: time)?(?: is| would| will)?|convert|change|turn|translate) ?${CLOCK} (?:in )?${PLACE}(?: be)? (?:in|to|into|for|is what(?: time)? in) ${PLACE}$`), 1, 2, 3],
    [new RegExp(`^${CLOCK} (?:in )?${PLACE} (?:in|to|into|is what(?: time)? in|is what time|=) ?${PLACE}$`), 1, 2, 3],
    [new RegExp(`^${CLOCK} (?:in )?${PLACE} is what(?: time)? (?:in |for )?${PLACE}$`), 1, 2, 3],
    [new RegExp(`^(?:what time is|what's|whats|what is) ${CLOCK} ${PLACE} (?:in |for )?(here|my time|our time|local time|my local time|for me|my time zone|my timezone)$`), 1, 2, 3],
    // WORLD-TIMES-1: "the game is at 7pm eastern, what time is that for me", "when is it 9am in London".
    [new RegExp(`^(?:.{2,60} (?:at|by|around|is|are|from) |at )?${CLOCK} (?:in )?${PLACE}(?: time)?[,.;:]? (?:(?:so|and) )?(?:what time (?:is|would|will) (?:that|it|this)(?: be)?|what(?:'s| is) that|when is that)(?: (?:in |for |at )?${PLACE})?$`), 1, 2, 3],
    [new RegExp(`^(?:when|what time) (?:is|will) (?:it )?(?:be )?${CLOCK} (?:in |over in )?${PLACE}(?: (?:for|in|at) (my time|here|me|us|home|our time))?$`), 1, 2, 3],
  ];
  for (const [form, clock, from, to] of forms) {
    const m = form.exec(said);
    if (!m) continue;
    const a = place(m[from]), b = place(/^(?:me|us|home)$/.test(m[to] ?? "me") ? "here" : m[to]);
    // Here and a town with no zone name are the older reader's, which names the gap its own way.
    if (a && b && !(a.here && b.here)) { const out = turned(a, b, m[clock], now); if (out) return out; }
  }
  return null;
}
