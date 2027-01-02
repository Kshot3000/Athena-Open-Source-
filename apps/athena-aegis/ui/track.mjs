/**
 * TRACK-1: what the owner asked her to keep track of: money, water, weight,
 * blood pressure, blood sugar, medicine, sleep, exercise and a journal.
 * Pure logic, no DOM and no model.
 *
 * - The app reads these sentences itself (track-words.mjs), keeps them on this
 *   device and answers from what is written down. The model has no log: asked
 *   to keep one, it could only say it did.
 * - The model is not given the log. It reads only what is said in the chat that
 *   is open, and such a chat never comes back on the home screen or in others.
 * - She counts and compares. She does not judge a weight or a price.
 * - The last change can be taken back.
 */
import { RegExp } from "./kept-pattern.mjs";
import { looksSecret } from "./athena-memory.mjs";
import { readingSaid } from "./body-numbers.mjs";
import { isFood, isGrocery } from "./list-aisles.mjs";
import { saidFigures } from "./reminder-times.mjs";
import { parseSpending } from "./spend-words.mjs";
import { parseTrackTalk } from "./track-talk.mjs";
import { MONEY, home, homeSign, plainHome, withSign } from "./money-abroad.mjs";
import { COUNTED, capital, dateWords, dayStart, isWeight, moneyOf, moveOf, numberOf, parseTrackRequest as parseEntry, periodOf, plainFigures, slept, toMl, weekStart, withoutDay } from "./track-words.mjs";

/** What is asked of her log, or null: a budget first (spend-words.mjs), then the rest (track-words.mjs), then,
 *  with the log at hand as `book`, what is short or said in passing (track-talk.mjs). */
export const parseTrackRequest = (content, now = new Date(), more = {}) => { content = plainHome(content); const said = typeof content === "string" ? figuredOut(content) : content; const all = { raw: content, ...more };
  const both = typeof content === "string" && distanceTime(saidFigures(content)); if (both) { const got = both.map(each => parseEntry(each, now, { ...all, raw: each })); if (got.every(each => each?.do === "keep")) return { ...got[0], rows: got.flatMap(each => each.rows) }; }
  return parseSpending(said, now, all) ?? parseEntry(said, now, all) ?? parseTrackTalk(said, now, all); };
/** SAID-RIGHT-1: what was said as the readers above know it: "a hundred and twenty", "1.2k", "3 shirts at 15 each", "60 on groceries and got 10 back", "I slept 7 and a half hours, log it". */
/** "Log a 3 mile run in 28 minutes": both figures are kept, as a distance and as a time. */
const distanceTime = said => {
  const m = /\b(?:log|write|track|record|note|add)\b/i.test(said) && /^(?:log|track|record|note|add|write down)?(?: that)? ?(?:(?:i|we) )?(?:(?:an?|my) )?(?:(ran|jogged|walked|biked|cycled|rode|swam|hiked|run|jog|walk|bike ride|ride|swim|hike)(?: today| this morning)?(?: of|:)? )?(\d+(?:\.\d+)?)[- ](miles?|mi|km|kilometers?|k)(?: (run|jog|walk|bike ride|ride|swim|hike))?,? (?:in|for|that took(?: me)?) (\d+(?:\.\d+)?)(?: |-)?(minutes?|mins?|hours?)(?:,? (?:so |and |please |can you |now )*(?:log|write|track|record|note) (?:it|that)(?: down)?)?(?: please)?[.!]?$/i.exec(said); if (!m) return null;
  const was = { run: "ran", jog: "jogged", walk: "walked", "bike ride": "biked", ride: "biked", rode: "biked", swim: "swam", hike: "hiked" }, word = (m[1] ?? m[4] ?? "").toLowerCase(), verb = was[word] ?? word; return verb ? [`I ${verb} ${m[2]} ${/^mi/i.test(m[3]) ? "miles" : "km"}, log it`, `I ${verb} for ${m[5]} ${m[6]}, log it`].map(figuredOut) : null;
};
function figuredOut(text) {
  if (text.length > 200 || !/\d|hundred|thousand|ty\b|half|dozen|log it|write (?:it|that)/i.test(text)) return text;
  const num = said => Number(said.replaceAll(",", "")), tell = (value, sign = "") => `${sign || (/^[$€£]$/.test(home.sign) ? home.sign : "")}${Number.isInteger(value) ? value : value.toFixed(2)}`;
  const TENS = "twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety", TEEN = "ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen", LOW = "one|two|three|four|five|six|seven|eight|nine", two = said => said.split(/[ -]/).reduce((sum, word) => sum + numberOf(word), 0);
  // "Thirty five fifty on gas" is 35.50, "3 twenties" 60, "2 dollars and a quarter" 2.25, "20 each on 3 gifts" 60.
  const paid = !/\b(?:spent|spend|paid|pay|cost|bought|got)\b/i.test(text) ? text : text.replace(new RegExp(`\\b((?:${TENS})(?:[ -](?:${LOW}))?|${TEEN}) ((?:${TENS})(?:[ -](?:${LOW}))?|${TEEN})(?= (?:on|for|at)\\b)`, "i"), (_, whole, part) => `$${two(whole)}.${two(part)}`)
    .replace(/\b(a|\d{1,2}|two|three|four|five|six) (fives|tens|twenties|fifties|hundreds)(?= (?:on|for)\b)/i, (_, many, note) => tell(numberOf(many) * { fives: 5, tens: 10, twenties: 20, fifties: 50, hundreds: 100 }[note.toLowerCase()]))
    .replace(/\b(\d{1,4}|a|one|two|three|four|five|six|seven|eight|nine|ten) (?:dollars?|bucks?) and (?:a (quarter|half|dime|nickel)|three quarters|(\d{1,2}) cents)\b/i, (_, whole, coin, odd) => `$${(numberOf(whole) + (coin ? { quarter: .25, half: .5, dime: .1, nickel: .05 }[coin.toLowerCase()] : odd ? odd / 100 : .75)).toFixed(2)}`)
    .replace(/(?:at|for) ([$€£]?)(\d+(?:\.\d+)?)(?: (?:dollars?|bucks))? (?:an?|per|the) dozen\b/i, (all, sign, each) => { const many = /(?:bought|got) (half an?|an?|\d+|two|three|four|five|six) dozen/i.exec(text)?.[1]; return many ? `for ${tell(Math.round(num(each) * (/^half/i.test(many) ? .5 : numberOf(many)) * 100) / 100, sign)}` : all; })
    .replace(/([$€£]?)(\d+(?:\.\d+)?)(?: (?:dollars?|bucks))? each (?:on|for) (\d{1,3}|two|three|four|five|six|seven|eight|nine|ten) (?=\p{L})/giu, (_, sign, each, many) => `${tell(Math.round(num(each) * numberOf(many) * 100) / 100, sign)} on ${many} `);
  // "Slept from 11 to 6:30" is seven hours and a half: to bed in the evening, up in the morning.
  const night = paid.replace(/\bslept (?:from )?(\d{1,2})(?::(\d\d))?(?: ?pm)? (?:to|until|till) (?:(half past|quarter past|quarter to) )?(\d{1,2})(?::(\d\d))?(?: ?am)?(?=$|[,.!]| (?:last|log|so|and)\b)/i, (all, h, m = 0, past, up, late = 0) => {
    const bed = (Number(h) >= 7 && Number(h) < 12 ? Number(h) + 12 : Number(h) % 12 + 24) * 60 + Number(m), wake = Number(up) % 12 * 60 + 1440 + ({ "half past": 30, "quarter past": 15, "quarter to": -15 }[past?.toLowerCase()] ?? Number(late)), long = (wake - bed) / 60;
    return long > 1 && long <= 14 && Number(h) <= 12 && Number(up) <= 12 ? `slept ${Math.round(long * 100) / 100} hours` : all;
  });
  const asked = night.replace(/^my (.{3,40}?) (?:is|was|came out at|came to) (\d.{0,30}?),? (?:so |and |please |can you |now )*(?:log|write|track|record|note) (?:it|that)(?: down)?(?: please)?[.!]?$/i, "log my $1 $2").replace(/^(?:just )?(?=(?:drank|ate|ran|walked|biked|swam|hiked|slept|spent|paid|weighed|took|had|did)\b.*\b(?:log|write|track|record|note) (?:it|that)\b)/i, "i ");
  return saidFigures(asked).replace(/^(i .{3,120}?),? (?:so |and |please |can you |now )*(?:log|write|track|record|note) (?:it|that)(?: down)?(?: please)?[.!]?$/i, "log that $1")
    .replace(/(?<=\b(?:spent|paid|cost me|cost us)\b.{0,20}?)([$€£]?)(\d+(?:\.\d+)?) ?k\b/i, (_, sign, figure) => tell(num(figure) * 1000, sign))
    .replace(/^((?:log (?:that )?)?(?:i |we )?(?:have |'ve )?(?:just )?)(?:bought|got|paid for|purchased) (\d{1,3}|two|three|four|five|six|seven|eight|nine|ten|a dozen) (\p{L}[\p{L} '-]{1,40}?),? (?:at|for) ([$€£]?)(\d[\d,]*(?:\.\d+)?)(?: (?:dollars?|bucks|euros?|pounds?))? (?:each|apiece|a ?piece)(?=$|[ .!])/iu, (_, lead, many, what, sign, price) => `${lead}spent ${tell(Math.round((/dozen/i.test(many) ? 12 : numberOf(many)) * num(price) * 100) / 100, sign)} on ${many} ${what}`)
    .replace(/\b(spent|paid) ([$€£]?)(\d[\d,]*(?:\.\d+)?)(?: (?:dollars?|bucks|euros?|pounds?))? (on|for) (\p{L}[\p{L} '-]{1,40}?),? (?:and|but) (?:i )?(?:got|have|had) [$€£]?(\d[\d,]*(?:\.\d+)?)(?: (?:dollars?|bucks|euros?|pounds?))? back\b/iu, (all, verb, sign, paid, on, what, back) => num(back) < num(paid) ? `${verb} ${tell(Math.round((num(paid) - num(back)) * 100) / 100, sign)} ${on} ${what}` : all);
}
export const TRACK_KEY = "athena.track.v1";
export const TRACK_LIMITS = Object.freeze({ items: 12000, text: 80, journal: 6000, said: 12, limits: 30 });
export const TRACKED = Object.freeze(["money", "water", "weight", "pressure", "sugar", "medicine", "sleep", "exercise", "journal"]);
const COUNTS = new Set(Object.keys(COUNTED));
const UNITS = Object.freeze({ money: ["$", "€", "£"], water: ["glass", "cup", "bottle", "oz", "ml", "liter"], weight: ["lb", "kg"], pressure: [""], sugar: ["mg/dL", "mmol/L"], medicine: [""], sleep: ["h"], exercise: ["min", "mi", "km", "steps", "reps"], journal: [""] });

// ---- what is kept ----
// Money of any country: "₹", "kr", "CHF" stand beside the three signs.
let signs; const isUnit = (kind, unit) => !!UNITS[kind]?.includes(unit) || kind === "money" && (signs ??= new Set(MONEY.map(({ code }) => homeSign(code)))).has(unit);
const isTime = value => Number.isFinite(value) && value > 0 && value < 8e15;
const isNumber = value => Number.isFinite(value) && value >= 0 && value < 1e8;
const byTime = (a, b) => a.at - b.at || a.made - b.made;
const clean = (kind, text) => kind === "journal" ? String(text ?? "").replace(/\r\n?/g, "\n").trim().slice(0, TRACK_LIMITS.journal) : String(text ?? "").replace(/\s+/g, " ").trim().slice(0, TRACK_LIMITS.text);
function readItem(row) {
  if (!row || typeof row.id !== "string" || !/^[\w-]{1,40}$/.test(row.id) || !isUnit(row.kind, row.unit) || !isTime(row.at) || !isNumber(row.value)) return null;
  const text = clean(row.kind, typeof row.text === "string" ? row.text : ""); if (row.kind === "journal" && !text || row.kind === "pressure" && !isNumber(row.low)) return null;
  return { id: row.id, kind: row.kind, at: row.at, made: isTime(row.made) ? row.made : row.at, value: row.value, unit: row.unit, text, ...(row.kind === "pressure" && { low: row.low, ...(isNumber(row.pulse) && { pulse: row.pulse }) }) };
}
/** Whatever was stored, as whole entries, or empty. */
export function readTrack(raw) {
  let data; try { data = JSON.parse(raw ?? "null"); } catch { data = null; }
  const rows = data?.v === 1 && Array.isArray(data.items) ? data.items.map(readItem).filter(Boolean) : [];
  return [...new Map(rows.map(row => [row.id, row])).values()].sort(byTime).slice(-TRACK_LIMITS.items);
}
/** BUDGET-1: kept beside the entries. A version that knows no budgets reads the entries as before. */
export function readLimits(raw) {
  let data; try { data = JSON.parse(raw ?? "null"); } catch { data = null; }
  const rows = data?.v === 1 && Array.isArray(data.limits) ? data.limits.filter(row => row && typeof row.what === "string" && isNumber(row.value) && row.value > 0 && isUnit("money", row.unit) && ["week", "month"].includes(row.per)).map(({ what, value, unit, per }) => ({ what: clean("money", what), value, unit, per })) : [];
  return [...new Map(rows.map(row => [purposeOf(row.what), row])).values()].slice(0, TRACK_LIMITS.limits);
}
/** NEVER-FULL-1: eight glasses a day fill the log in two years. Once it is full, the glasses of each day longer ago than a month
 *  become one entry with the same sum. Nothing else is ever put together or let go. */
function roomier(items, today) {
  const before = today - 31 * 86_400_000, days = new Map();
  return items.filter(item => {
    if (item.kind !== "water" || item.at >= before) return true;
    const day = `${dayStart(item.at)} ${item.unit} ${item.text}`, first = days.get(day); if (!first) { days.set(day, item); return true; }
    first.value = Math.round((first.value + item.value) * 1000) / 1000; first.at = Math.max(first.at, item.at); return false;
  });
}
const makeId = () => [...globalThis.crypto.getRandomValues(new Uint8Array(8))].map(byte => byte.toString(16).padStart(2, "0")).join("");

/** As it is put away: what `readItem` fills in by itself is left out, a fifth of the whole. Every version reads it. */
const slim = ({ made, text, ...row }) => ({ ...row, ...(Math.abs(made - row.at) >= 1000 && { made }), ...(text && { text }) });

export function createTrack({ storage = () => null, now = () => Date.now(), id = makeId, changed = () => {}, pounds = true } = {}) {
  let items = [], limits = [], back = null, saved = true;
  try { const raw = storage()?.getItem(TRACK_KEY); items = readTrack(raw); limits = readLimits(raw); } catch { /* nothing readable */ }
  function keep(undo) { back = undo; items.sort(byTime); try { storage().setItem(TRACK_KEY, JSON.stringify({ v: 1, items: items.map(slim), ...(limits.length && { limits }) })); saved = true; } catch { saved = false; } changed(); }
  const of = (kind, from = -Infinity, to = Infinity) => items.filter(i => i.kind === kind && i.at >= from && i.at < to);
  const last = kind => items.findLast(i => i.kind === kind);
  /** Nobody said dollars or pounds: what they used last time, or what is usual here. */
  const unitFor = (kind, unit, value) => unit || (kind === "money" ? last("money")?.unit ?? home.sign : kind === "weight" ? [last("weight")?.unit ?? (pounds ? "lb" : "kg")].map(u => isWeight(value, u) ? u : "kg")[0] : "");
  return {
    of, last, unitFor, sortOf, wroteOf: what => of("journal").filter(row => says(row.text, what)),
    /** What was spent on something. `called`: only what has that name, not what is of that sort. */
    spentOn: (what, period = null, called = false) => of("money", period?.from, period?.to).filter(row => called ? says(row.text, what) : isFor(row, what)), get size() { return items.length; }, get saved() { return saved; }, get canUndo() { return !!back; },
    find: which => items.find(i => i.id === which) ?? null,
    /** Keeps them, or none of them when it is full. */
    add(rows) {
      const fresh = rows.map(row => readItem({ ...row, unit: unitFor(row.kind, row.unit, row.value), id: id(), made: now() })).filter(Boolean);
      if (!fresh.length || fresh.length < rows.length) return [];
      if (items.length + fresh.length > TRACK_LIMITS.items) { items = roomier(items, now()); if (items.length + fresh.length > TRACK_LIMITS.items) return []; }
      items.push(...fresh); const gone = new Set(fresh.map(i => i.id)); keep(() => { items = items.filter(i => !gone.has(i.id)); return { kind: fresh[0].kind, words: `Taken out again: ${andList(fresh.map(named))}.` }; }); return fresh;
    },
    edit(which, change) {
      const at = items.findIndex(i => i.id === which), was = items[at], next = was && readItem({ ...was, ...change, id: was.id, kind: was.kind }); if (!next || JSON.stringify(next) === JSON.stringify(was)) return null;
      items[at] = next; keep(() => { items = items.map(i => i.id === which ? was : i); return { kind: was.kind, id: was.id, words: was.value === next.value && was.at !== next.at ? `It is ${dayWords(was.at, new Date(now()))} again: ${named(was)}.` : `It says ${amount(was)} again.` }; }); return next;
    },
    remove(ids) {
      const out = new Set(ids), rows = items.filter(i => out.has(i.id)); if (!rows.length) return [];
      items = items.filter(i => !out.has(i.id)); keep(() => { items.push(...rows); return { kind: rows[0].kind, id: rows.at(-1).id, words: `It is back: ${andList(rows.map(named))}.` }; }); return rows;
    },
    get limits() { return limits; },
    limitFor: what => limits.find(limit => purposeOf(limit.what) === purposeOf(what)) ?? null,
    /** One budget for each purpose, so a new one takes the place of the old. Null when there are too many. */
    limit({ what, value, unit, per }, instead = null) {
      const was = limits, same = this.limitFor(what), old = instead ?? same, known = purpose(what) || sortOf(what) !== "Other", next = { what: same?.what ?? clean("money", known ? what.toLowerCase() : what), value, unit: unit || old?.unit || unitFor("money", "", value), per: per || old?.per || "month" };
      if (!old && limits.length >= TRACK_LIMITS.limits) return null;
      if (JSON.stringify(old) === JSON.stringify(next)) return next;
      limits = old ? limits.filter(limit => limit === old || limit !== same).map(limit => limit === old ? next : limit) : [...limits, next].sort((a, b) => !!a.what - !!b.what);
      keep(() => { limits = was; return { kind: "money", words: old ? `${budget(old)} is ${rate(old)} again.` : `Taken out again: ${budget(next, "the")}.` }; }); return next;
    },
    unlimit(gone) { const was = limits; limits = limits.filter(limit => !gone.includes(limit)); if (limits.length === was.length) return false; keep(() => { limits = was; return { kind: "money", words: `${gone.length > 1 ? "They are" : "It is"} back: ${andList(gone.map(limit => budget(limit, "the")))}.` }; }); return true; },
    undo() { const step = back; if (!step) return null; const done = step(); keep(null); return done; },
    forget() { items = []; limits = []; back = null; try { storage().removeItem(TRACK_KEY); saved = true; } catch { saved = false; } changed(); },
  };
}

// ---- in words ----
const many = (n, one, more = `${one}s`) => `${number(n)} ${n === 1 ? one : more}`;
const number = n => (Math.round(n * 10) / 10).toLocaleString("en-US");
export const cash = (value, sign) => withSign(sign, value.toLocaleString("en-US", Number.isInteger(value) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const cents = value => Math.round(value * 100) / 100;
export const hours = value => { const minutes = Math.round(value * 60), h = Math.floor(minutes / 60), m = minutes % 60; return [h && many(h, "hour"), (m || !h) && many(m, "minute")].filter(Boolean).join(" and "); };
const MEASURE = { glass: ["glass", "glasses"], cup: ["cup"], bottle: ["bottle"], oz: ["ounce"], ml: ["milliliter"], liter: ["liter"], lb: ["pound"], kg: ["kilogram"], mi: ["mile"], km: ["kilometer"] };
/** What was written down, as "$12", "2 glasses" or "120 over 80". */
export function amount(item) {
  if (item.kind === "money") return cash(item.value, item.unit);
  if (item.kind === "pressure") return `${item.value} over ${item.low}${item.pulse ? `, pulse ${item.pulse}` : ""}`;
  if (item.kind === "sugar") return `${number(item.value)} ${item.unit}`;
  if (item.kind === "sleep") return hours(item.value);
  if (item.unit === "steps") return `${number(item.value)} steps`;
  if (item.unit === "reps") return `${number(item.value)} ${item.value === 1 ? item.text.replace(/(ch)?es$|s$/, "$1") : item.text}`;
  if (item.kind === "exercise" && item.unit === "min") return item.value < 60 && !Number.isInteger(item.value) && Math.round(item.value % 1 * 60) % 60 ? `${item.value < 1 ? "" : `${many(Math.floor(item.value), "minute")} and `}${many(Math.round(item.value % 1 * 60), "second")}` : item.value >= 60 ? hours(item.value / 60) : many(item.value, "minute");
  // Two and three quarter miles are 2.75, not 2.8.
  return MEASURE[item.unit] ? /^(?:mi|km)$/.test(item.unit) && item.value < 100 ? many(item.value, ...MEASURE[item.unit]).replace(/^[\d.,]+/, String(Math.round(item.value * 100) / 100)) : many(item.value, ...MEASURE[item.unit]) : item.text;
}
export const clock = when => { const d = new Date(when), h = d.getHours(); return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };
const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const daysAgo = (when, now) => Math.round((dayStart(now) - dayStart(when)) / 86_400_000);
/** "today", "yesterday", "on Monday", "on December 3". */
export function dayWords(when, now) {
  const back = daysAgo(when, now), d = new Date(when);
  return back <= 0 ? "today" : back === 1 ? "yesterday" : back < 7 ? `on ${WEEKDAY[d.getDay()]}` : `on ${dateWords(when)}${d.getFullYear() === now.getFullYear() ? "" : `, ${d.getFullYear()}`}`;
}
export const listed = list => andList(list);
const andList = list => list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")}${list.length > 2 ? "," : ""} and ${list.at(-1)}`;

// ---- what money went to ----
/** [name, the words that ask for it, the words that belong to it] */
const SORTS = [
  ["Food", /^(?:food|eating(?: out)?|meals?|dining(?: out)?)$/, /\b(?:food|lunch|dinner|breakfast|brunch|supper|snacks?|grocer\w*|supermarket|restaurants?|take ?out|takeaway|coffee|cafe|starbucks|pizza|burgers?|tacos?|sushi|drinks?|beers?|wine|bar|doordash|uber eats|mcdonald'?s|meals?|ice cream|candy|bakery)\b/],
  ["Getting around", /^(?:transport(?:ation)?|travel|getting around|(?:the )?car)$/, /\b(?:gas|fuel|petrol|parking|uber|lyft|taxi|cab|bus|train|subway|metro|tolls?|car|tires?|flights?|plane|oil change|bike)\b/],
  ["Home and bills", /^(?:bills?|home|utilities|housing)$/, /\b(?:rent|mortgage|electric\w*|power|water bill|internet|wifi|phone|bills?|insurance|utilit\w+|heating|furniture|repairs?|plumber|cleaning)\b/],
  ["Health", /^(?:health|medical)$/, /\b(?:doctor|dentist|pharmacy|medicines?|medication|pills?|prescriptions?|vitamins?|gym|glasses|hospital|vet|therap\w+)\b/],
  ["Fun and gifts", /^(?:fun|entertainment|gifts?|presents?)$/, /\b(?:movies?|cinema|games?|concerts?|tickets?|books?|netflix|spotify|gifts?|presents?|toys?|christmas|birthday|party|hobby|music)\b/],
  ["Clothes", /^(?:clothes|clothing)$/, /\b(?:clothes|clothing|shoes?|shirts?|pants|jeans|dress|jacket|coat|socks|hat|haircut)\b/],
];
export function sortOf(text) { const said = String(text ?? "").toLowerCase(); return SORTS.find(([, , words]) => words.test(said))?.[0] ?? (said && isGrocery(said) ? "Food" : "Other"); }
const stem = word => word.toLowerCase().replace(/(?:ies)$/, "y").replace(/(?<=[^s]{2})(?:s|'s)$/, "");
const wordsIn = text => (String(text ?? "").toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []).map(stem);
export const says = (text, what) => { const have = new Set(wordsIn(text)); return wordsIn(what).every(word => have.has(word)); };
// Eating out and what is carried home are both food, and people set a budget for each.
const EATING_OUT = /\b(?:lunch|dinner|breakfast|brunch|supper|restaurants?|take ?out|takeaway|eating out|dining|coffee|cafe|starbucks|pizza|burgers?|tacos?|sushi|drinks|pub|doordash|uber eats|grubhub|mcdonald'?s|meals?|snacks?)\b|\b(?:the|a) bar\b|^bar$/, FROM_A_SHOP = /\b(?:grocer\w*|supermarket|food shop\w*)\b/;
const PURPOSES = [
  ["groceries", /^(?:grocer(?:y|ies)(?: shopping| store)?|supermarket|food shopping)$/, text => FROM_A_SHOP.test(text) || !EATING_OUT.test(text) && isGrocery(text) && isFood(text) === true],
  ["eating out", /^(?:(?:eating|dining|going) out|restaurants?|take ?out|takeaway|dining)$/, text => EATING_OUT.test(text) && !FROM_A_SHOP.test(text)],
];
const purpose = what => PURPOSES.find(([, asks]) => asks.test(what.toLowerCase().trim()));
/** The same for "grocery" and "Groceries", so there is one budget for them. */
function purposeOf(what) { return purpose(what)?.[0] ?? wordsIn(what).join(" "); }
export const isFor = (item, what) => { const own = purpose(what); if (own) return own[2](item.text.toLowerCase()); const sort = SORTS.find(([, asks]) => asks.test(what.toLowerCase())); return says(item.text, what) || !!sort && sortOf(item.text) === sort[0]; };
/** [["Food", 34.5], ...], largest first, for one currency. */
export function bySort(rows) { const sums = new Map(); for (const row of rows) { const sort = sortOf(row.text); sums.set(sort, cents((sums.get(sort) ?? 0) + row.value)); } return [...sums].sort((a, b) => b[1] - a[1]); }
/** "$34.50 and €12": two currencies are never added up. */
export function total(rows) { const sums = new Map(); for (const row of rows) sums.set(row.unit, cents((sums.get(row.unit) ?? 0) + row.value)); return andList([...sums].map(([sign, value]) => cash(value, sign))); }
/** "3 glasses", or ounces or milliliters once they were written down in more than one way. */
export function waterTotal(rows) {
  const units = new Set(rows.map(r => r.unit)), sum = rows.reduce((all, r) => all + r.value, 0); if (units.size === 1) return amount({ ...rows[0], value: sum });
  const ml = rows.reduce((all, r) => all + toMl(r), 0); return units.has("ml") || units.has("liter") ? `about ${number(ml / 1000)} liters` : `about ${Math.round(ml / 29.5735)} ounces`;
}
export function moveTotal(rows) { const sums = new Map(); for (const row of rows) { const of = row.unit === "reps" ? row.text : row.unit; sums.set(of, (sums.get(of) ?? 0) + row.value); } return andList([...sums].map(([unit, value]) => amount({ kind: "exercise", ...(COUNTS.has(unit) ? { unit: "reps", text: unit } : { unit }), value: Math.round(value * 100) / 100 }))); }
export const inUnit = (item, unit) => item.unit === unit ? item.value : unit === "kg" ? item.value * .45359237 : item.value / .45359237;
const perSugar = (item, unit) => item.unit === unit ? item.value : unit === "mg/dL" ? item.value * 18.018 : item.value / 18.018;
const mean = values => values.reduce((a, b) => a + b, 0) / values.length;
/** A weight, a sugar or a pressure over several entries, in the unit of the newest. */
const middle = rows => { const end = rows.at(-1); return { ...end, pulse: undefined, value: end.kind === "weight" ? mean(rows.map(r => inUnit(r, end.unit))) : end.kind === "sugar" ? mean(rows.map(r => perSugar(r, end.unit))) : Math.round(mean(rows.map(r => r.value))), ...(end.kind === "pressure" && { low: Math.round(mean(rows.map(r => r.low))) }) }; };
const size = item => item.kind === "weight" ? inUnit(item, "kg") : item.kind === "sugar" ? perSugar(item, "mg/dL") : item.value;
function gap(from, to) { const by = Math.round((to.value - inUnit(from, to.unit)) * 10) / 10; return by ? { by, words: `${amount({ ...to, value: Math.abs(by) })} ${by < 0 ? "less" : "more"}` } : { by: 0, words: "the same" }; }

export const NAMES = Object.freeze({ money: "Spending", water: "Water", weight: "Weight", pressure: "Blood pressure", sugar: "Blood sugar", medicine: "Medicine", sleep: "Sleep", exercise: "Exercise", journal: "Journal" });
/** What to say, for each. The screen and her answers use the same words. */
export const HINTS = Object.freeze({ money: "I spent 12 dollars on lunch", water: "I drank a glass of water", weight: "log my weight 180 pounds", pressure: "log my blood pressure 120 over 80", sugar: "log my blood sugar 105", medicine: "I took my vitamins", sleep: "log 7 hours of sleep", exercise: "log 30 minutes of walking", journal: "write in my journal that we went to the lake" });
/** How often it was done: a run with its distance and its time is two lines and one run. */
const occasions = rows => rows.filter(row => row.unit !== "min" || !rows.some(other => other.at === row.at && other.text === row.text && /^(?:mi|km)$/.test(other.unit) && Math.abs(other.made - row.made) < 1000)).length;
const NOT_YET = { money: "any spending", water: "any water", weight: "a weight", pressure: "a blood pressure", sugar: "a blood sugar", medicine: "any medicine", sleep: "any sleep", exercise: "any exercise", journal: "anything in your journal" };
const LOST = " This device would not save it, though, so it is gone when I close.";
export const TRACK_REFUSED = Object.freeze({ aegis: "Aegis refused that. It reads as an instruction to me, not something to write down.", secret: "I will not keep that. It looks like a password, key or card number." });
export const refusal = (texts, screen = () => []) => texts.some(text => text && looksSecret(text)) ? "secret" : texts.some(text => text && screen(text).length) ? "aegis" : null;

/** What to do now about a reading that can't wait, or "". An older one is only written down. */
export function urgent(item, now = new Date()) {
  if (now.getTime() - item.at > 3 * 3_600_000) return "";
  if (item.kind === "pressure" && (item.value > 180 || item.low > 120)) return readingSaid(`my blood pressure is ${item.value} over ${item.low}`) ?? "";
  if (item.kind === "sugar") { const mg = perSugar(item, "mg/dL"); if (mg < 70 || mg >= 250) return readingSaid(`my blood sugar is ${number(item.value).replace(",", "")}`) ?? ""; }
  return "";
}
/** How it reads in a list: "$12 for lunch". */
export const line = item => item.kind === "money" ? `${amount(item)}${item.text ? ` for ${item.text}` : ""}` : item.kind === "exercise" ? `${amount(item)}${["steps", "reps"].includes(item.unit) ? "" : `, ${item.text}`}` : item.kind === "medicine" ? item.text : item.kind === "journal" ? item.text : amount(item);

/** What an entry is called when it is taken out or put back: "$12 for lunch", "1 glass of water". */
const named = item => item.kind === "journal" ? "what you wrote in your journal" : item.kind === "medicine" ? `your ${item.text}` : item.kind === "water" || item.kind === "sleep" ? `${amount(item)} of ${item.kind}` : line(item);

// ---- budgets ----
const ONE_TIME = /\b(?:christmas|xmas|birthdays?|wedding|honeymoon|vacation|holidays?|trip|party|graduation|shower|thanksgiving|halloween|valentine'?s?|anniversary|funeral|renovation|remodel|move|moving)\b/i;
/** "your grocery budget" reads wrong for half of what people name, so: "your budget for groceries". */
function budget(limit, whose = "Your") { return `${whose} budget${limit.what ? ` for ${limit.what}` : whose === "a" ? " for everything" : ""}`; }
function rate(limit) { return `${cash(limit.value, limit.unit)} a ${limit.per}`; }
/** How one budget stands in the week or month `when` lies in. Only its own currency counts. */
export function standing(limit, book, when = new Date()) {
  const day = new Date(when), from = limit.per === "week" ? weekStart(day) : new Date(day.getFullYear(), day.getMonth(), 1), to = limit.per === "week" ? dayStart(from, 7) : new Date(day.getFullYear(), day.getMonth() + 1, 1);
  const spent = cents(book.of("money", from.getTime(), to.getTime()).filter(row => row.unit === limit.unit && (!limit.what || isFor(row, limit.what))).reduce((sum, row) => sum + row.value, 0));
  return { from: from.getTime(), to: to.getTime(), spent, left: cents(limit.value - spent) };
}
const left = (limit, { left }) => left < 0 ? `${cash(-left, limit.unit)} over` : left ? `${cash(left, limit.unit)} left` : "nothing left";
/** Said when something was spent: what it leaves of each budget it belongs to. */
function leaves(rows, book, now) {
  return book.limits.filter(limit => rows.some(row => row.unit === limit.unit && (!limit.what || isFor(row, limit.what)))).map(limit => ({ limit, at: standing(limit, book, now) })).filter(({ at }) => rows.some(row => row.at >= at.from && row.at < at.to))
    .map(({ limit, at }) => `${at.left < 0 ? ` That is ${left(limit, at)}` : ` That leaves ${at.left ? cash(at.left, limit.unit) : "nothing"} of`} your ${cash(limit.value, limit.unit)}${limit.what ? ` for ${limit.what}` : ""} this ${limit.per}.`).join("");
}
function budgets(request, book, now) {
  const { limits } = book, about = { kind: "money" }, how = "Say “set a grocery budget of 400 dollars a month”, and I count what you tell me you spend.";
  if (request.do === "limit") {
    const why = refusal([request.what]); if (why) return { refused: why, reply: TRACK_REFUSED[why] };
    const was = book.limitFor(request.what);
    // A wedding or a trip is paid for once, and is no budget by the month.
    if (!request.per && !was && request.what && (!purpose(request.what) && sortOf(request.what) === "Other" || ONE_TIME.test(request.what))) return { reply: `I count a budget by the week or by the month. Say “set a budget of ${cash(request.value, request.unit || book.unitFor("money", "", 1))} a month for ${request.what}”, and I will.` };
    const limit = book.limit(request); if (!limit) return { reply: "That is more budgets than I can keep. Take one out first." };
    const at = standing(limit, book, now), changed = was && rate(was) !== rate(limit) ? `, instead of ${rate(was)}` : "";
    return { reply: `${budget(limit)} is ${rate(limit)}${changed}.${at.spent ? ` You have written down ${cash(at.spent, limit.unit)} of it this ${limit.per}: ${left(limit, at)}.` : ` I count what you tell me you spend, such as “${HINTS.money}”.`}${book.saved ? "" : LOST}`, lately: { ...about, limit: limit.what } };
  }
  const named = request.what ? book.limitFor(request.what) : null;
  if (request.do === "nolimit") {
    if (!limits.length) return { reply: "There is no budget to take out." };
    const gone = named ? [named] : request.what ? [] : request.all ? limits : limits.length === 1 ? limits : limits.filter(limit => !limit.what);
    if (!gone.length) return { reply: `${request.what ? `There is no budget for ${request.what}` : "There is more than one"}. You have ${andList(limits.map(limit => budget(limit, "a")))}.` };
    book.unlimit(gone); return { reply: `Taken out: ${andList(gone.map(limit => budget(limit, "your")))}. What you spent stays written down. Say “undo” to have ${gone.length > 1 ? "them" : "it"} back.${book.saved ? "" : LOST}`, lately: about };
  }
  // Without a word about a budget, only one that is there makes it a question for the log.
  if (!limits.length || request.what && !named) {
    if (!request.named) return null;
    return { reply: limits.length ? `There is no budget for ${request.what}. You have ${andList(limits.map(limit => budget(limit, "a")))}.` : `You have not set a budget yet. ${how}` };
  }
  const shown = named ? [named] : limits, when = request.when ?? now, all = shown.map(limit => ({ limit, at: standing(limit, book, when) }));
  const span = ({ limit, at }) => request.when === undefined ? `this ${limit.per}` : limit.per === "month" ? `in ${dateWords(at.from).split(" ")[0]}` : `in the week from ${dateWords(at.from)}`;
  const over = all.filter(each => each.at.left < 0), lead = !request.over ? "" : over.length ? `Yes, over${all.length > 1 ? ` on ${over.length} of ${all.length}` : ""}. ` : "No, you are within it. ";
  if (all.length === 1) { const [one] = all, days = request.when === undefined && one.at.left > 0 ? daysAgo(one.at.to, now) * -1 : 0; return { reply: `${lead}${capital(left(one.limit, one.at))}${one.limit.what ? ` for ${one.limit.what}` : ""} ${span(one)}: ${cash(one.at.spent, one.limit.unit)} of ${cash(one.limit.value, one.limit.unit)} is spent.${days > 1 ? ` There are ${days} days to go, with today.` : ""}`, lately: { ...about, limit: one.limit.what } }; }
  return { reply: `${lead.trim() || "Your budgets:"}

${all.map(each => `- ${each.limit.what ? capital(each.limit.what) : "Everything"}: ${left(each.limit, each.at)} ${span(each)}, ${cash(each.at.spent, each.limit.unit)} of ${cash(each.limit.value, each.limit.unit)} spent`).join("\n")}`, lately: about };
}

// ---- how the spending goes ----
function spending(request, book, now) {
  const all = book.of("money"), about = { kind: "money" }, what = request.what ?? "", on = what ? ` on ${what}` : "", mine = rows => what ? rows.filter(row => isFor(row, what)) : rows; if (!all.length) return null;
  if (request.do === "biggest") {
    const rows = request.period ? book.of("money", request.period.from, request.period.to) : all, said = request.period ? ` ${request.period.words}` : ` since ${dateWords(all[0].at)}`; if (!rows.length) return { reply: `Nothing is written down${said}.` };
    const most = [...new Set(rows.map(row => row.unit))].map(unit => rows.filter(row => row.unit === unit).reduce((a, b) => b.value > a.value ? b : a));
    return { reply: `The biggest${said} is ${most.map(row => `${line(row)}, ${dayWords(row.at, now)}`).join("; and ")}.`, lately: about };
  }
  if (request.do === "top") {
    const every = request.period ? book.of("money", request.period.from, request.period.to) : all, said = request.period ? ` ${request.period.words}` : ` since ${dateWords(all[0].at)}`; if (!every.length) return { reply: `Nothing is written down${said}.` };
    // One currency at a time: the one used most. What belongs to no sort goes by its own name.
    const unit = [...new Set(every.map(row => row.unit))].map(sign => [sign, every.filter(row => row.unit === sign).length]).sort((a, b) => b[1] - a[1])[0][0], rows = every.filter(row => row.unit === unit), rest = every.filter(row => row.unit !== unit), sums = new Map();
    const oneSort = new Set(rows.map(row => sortOf(row.text))).size === 1;
    for (const row of rows) { const sort = sortOf(row.text), name = sort === "Other" || oneSort ? capital(row.text || "without a name") : sort, same = [...sums.keys()].find(key => key.toLowerCase() === name.toLowerCase()) ?? name; sums.set(same, cents((sums.get(same) ?? 0) + row.value)); }
    const most = [...sums].sort((a, b) => b[1] - a[1]), shown = most.slice(0, 6), others = cents(most.slice(6).reduce((sum, [, value]) => sum + value, 0));
    return { reply: `${most[0][0]}: ${cash(most[0][1], unit)}${most.length > 1 ? ` of the ${total(rows)}` : ""} you wrote down${said}.${most.length > 1 ? `\n\n${shown.map(([name, sum]) => `- ${name}: ${cash(sum, unit)}`).join("\n")}${others ? `\n- Everything else: ${cash(others, unit)}` : ""}` : ""}${rest.length ? `\n\nThe ${total(rest)} you also spent is not counted in.` : ""}`, lately: about };
  }
  if (request.do === "usual") {
    const days = daysAgo(all[0].at, now) + 1, size = { day: 1, week: 7, month: 365.25 / 12 }[request.per], rows = mine(all); if (!rows.length) return { reply: `Nothing is written down for ${what}.` };
    if (days < Math.max(2, Math.floor(size))) return { reply: `It is too early to say for a ${request.per}: the first expense you told me about was ${dayWords(all[0].at, now)}. So far it is ${total(rows)}${on}.`, lately: about };
    const mean = rows.map(row => ({ ...row, value: row.value / days * size })), sums = new Map(); for (const row of mean) sums.set(row.unit, (sums.get(row.unit) ?? 0) + row.value);
    return { reply: `About ${andList([...sums].map(([unit, value]) => cash(value < 10 ? cents(value) : Math.round(value), unit)))} a ${request.per}${on}, from what you wrote down in the ${days} days since ${dateWords(all[0].at)}.`, lately: about };
  }
  const { span } = request, here = periodOf(`this ${span}`, now), before = periodOf(`last ${span}`, now), start = dayStart(now), then = new Date(before.from);
  // The same number of days into the one before. The last month may be shorter.
  if (span === "week") then.setDate(then.getDate() + (start.getDay() + 6) % 7 + 1); else if (span === "month") then.setDate(start.getDate() + 1); else then.setMonth(start.getMonth(), start.getDate() + 1);
  const till = Math.min(then.getTime(), before.to), rows = mine(book.of("money", here.from, here.to)), old = mine(book.of("money", before.from, before.to)), early = old.filter(row => row.at < till), units = new Set([...rows, ...old].map(row => row.unit)); if (!old.length) return { reply: `Nothing is written down${on} for last ${span}, so I can't compare. This ${span} it is ${rows.length ? total(rows) : "nothing"} so far.`, lately: about };
  const sum = list => cents(list.reduce((all, row) => all + row.value, 0)), [unit] = units, by = cents(sum(rows) - sum(early)), so = units.size > 1 ? "" : by ? `${cash(Math.abs(by), unit)} ${by > 0 ? "more" : "less"} than at this point last ${span}. ` : `The same as at this point last ${span}. `;
  return { reply: `${so}You have spent ${rows.length ? total(rows) : "nothing"}${on} so far this ${span}. Last ${span} it was ${early.length ? total(early) : "nothing"} by the same day, and ${total(old)} in all.`, lately: about };
}

function kept(rows, book, now) {
  const [one] = rows, day = dayWords(one.at, now), when = day === "today" ? "" : `, ${day}`, start = dayStart(one.at).getTime(), sameDay = book.of(one.kind, start, dayStart(one.at, 1).getTime()), before = sameDay.filter(i => !rows.some(r => r.id === i.id));
  const wrote = `Written down: ${andList(rows.map(line))}${when}.`, sum = day === "today" ? "today" : day;
  switch (one.kind) {
    case "money": return `${wrote}${before.length ? ` That makes ${total(sameDay)} ${sum}.` : ""}${leaves(rows, book, now)}`;
    case "water": return `Written down: ${amount(one)} of water${when}.${before.length ? ` That makes ${waterTotal(sameDay)} ${sum}.` : ""}`;
    case "weight": { const last = book.of("weight").filter(i => i.at < one.at && !rows.some(r => r.id === i.id)).at(-1); if (!last) return wrote; const { by, words } = gap(last, one); return `${wrote} That is ${by ? `${words} than` : `${words} as`} ${dayWords(last.at, now) === "today" ? "earlier today" : dayWords(last.at, now)}.`; }
    // Twice is what matters most here.
    case "medicine": { const again = before.filter(i => says(i.text, one.text) || says(one.text, i.text)); return `Written down: you took your ${one.text}${when || ` at ${clock(one.at)}`}.${again.length ? ` You also wrote that down ${day === "today" ? `today at ${andList(again.map(i => clock(i.at)))}` : `for that day`}.` : ""}`; }
    case "sleep": return `Written down: ${amount(one)} of sleep${when}.`;
    case "exercise": return rows.length === 2 && one.text === rows[1].text && one.unit !== "min" && rows[1].unit === "min" && one.at === rows[1].at ? `Written down: ${amount(one)} in ${amount(rows[1])}, ${one.text}${when}.` : rows.length > 1 ? `Written down: ${andList([...rows.slice(0, -1).map(amount), line(rows.at(-1))])}${when}.` : `Written down: ${line(one)}${when}.`;
    case "journal": return `It is in your journal${when}.`;
    default: return wrote;
  }
}
/** "What did I do today": what was written down of that day, sort by sort, and where it comes from. */
function dayOf(period, book, now) {
  const rows = Object.fromEntries(TRACKED.map(kind => [kind, book.of(kind, period.from, period.to)])), words = list => andList(list.map(line)), short = text => text.length > 300 ? `${text.slice(0, 300).trimEnd()}…` : text, said = [];
  for (const row of rows.journal.slice(-5)) said.push(`In your journal: “${short(row.text)}”`);
  if (rows.exercise.length) said.push(`You moved: ${words(rows.exercise)}`);
  if (rows.money.length) said.push(`You spent ${rows.money.length === 1 ? line(rows.money[0]) : `${total(rows.money)}: `}${rows.money.length === 1 ? "" : rows.money.length > 6 ? `${rows.money.length} entries` : words(rows.money)}`);
  if (rows.sleep.length) said.push(`You slept ${words(rows.sleep)}`);
  if (rows.water.length) said.push(`You drank ${waterTotal(rows.water)} of water`);
  if (rows.medicine.length) said.push(`You took ${andList(rows.medicine.map(row => `your ${row.text} at ${clock(row.at)}`))}`);
  for (const kind of ["weight", "pressure", "sugar"]) if (rows[kind].length) said.push(`${NAMES[kind]}: ${words(rows[kind])}`);
  return `This is what you wrote down ${period.words}:\n\n${said.map(each => `- ${each.replace(/\n+/g, " ")}`).join("\n")}`;
}
function look(request, book, now) {
  const { kind, period, what = "" } = request, all = book.of(kind), said = period ? ` ${period.words}` : "", hint = `Say “${COUNTS.has(what) ? `I did 30 ${what} today` : HINTS[kind]}”, and I write it down.`;
  // She may have been told in the chat, or remember it. Her model can answer that.
  if (!all.length && !period) return kind === "journal" || request.last || request.shown ? { reply: `You have not told me about ${NOT_YET[kind]} yet. ${hint}` } : null;
  if (!all.length) return { reply: `Nothing is written down yet about ${NOT_YET[kind].replace(/^(?:any|a) /, "")}. ${hint}` };
  let rows = period ? book.of(kind, period.from, period.to) : all;
  if (request.last && kind !== "medicine") {
    const move = moveOf(request.move ?? ""), end = (kind === "money" ? rows.filter(row => !what || isFor(row, what)) : rows.filter(row => row.text !== "steps" && (!move || move === "workout" || row.text === move))).at(-1);
    return { reply: end ? `The last one you told me about was ${dayWords(end.at, now)}: ${line(end)}.` : `You have not told me about ${move ? `a ${move}` : what} yet.` };
  }
  if (request.fine) { const end = rows.at(-1); return end ? { reply: `Your last one, ${dayWords(end.at, now)}: ${readingSaid(`is a blood pressure of ${end.value} over ${end.low} normal`) ?? line(end)}` } : null; }
  // What was drunk a day, over the days she was told about.
  if (kind === "water" && request.pick === "mean") {
    const days = new Set(rows.map(row => dayStart(row.at).getTime())).size, units = new Set(rows.map(row => row.unit)); if (!days) return { reply: `No water is written down${said}.` };
    const each = units.size === 1 ? rows.map(row => ({ ...row, value: row.value / days })) : [{ ...rows[0], unit: units.has("ml") || units.has("liter") ? "ml" : "oz", value: rows.reduce((sum, row) => sum + toMl(row), 0) / days / (units.has("ml") || units.has("liter") ? 1 : 29.5735) }];
    return { reply: days === 1 ? `Only one day${period ? said : ""} has water written down: ${waterTotal(rows)}, ${dayWords(rows[0].at, now)}.` : `About ${waterTotal(each)} a day${period ? said : ""}, over the ${days} days you told me about.` };
  }
  if (kind === "water" && !period) { rows = book.of(kind, dayStart(now).getTime()); return { reply: rows.length ? `${capital(waterTotal(rows))} of water today.` : "No water is written down for today." }; }
  if (kind === "money") {
    if (what) rows = rows.filter(row => isFor(row, what));
    const on = what ? ` on ${what}` : "", span = period ? said : ` since ${dateWords(all[0].at)}`;
    if (!rows.length) return { reply: `Nothing is written down${on ? ` for ${what}` : ""}${span}.` };
    if (request.did && rows.length === 1) return { reply: `Yes, ${dayWords(rows[0].at, now)}: ${line(rows[0])}.` };
    if (request.times) return { reply: `${capital(rows.length === 1 ? "once" : rows.length === 2 ? "twice" : `${rows.length} times`)}${span}: ${total(rows)}${on}.` };
    if (request.called && rows.length === 1) return { reply: `${line(rows[0])}, ${dayWords(rows[0].at, now)}.` };
    const lead = `${request.did ? "Yes: " : ""}${total(rows)}${on}${span}`; if (rows.length === 1) return { reply: `${lead}: ${rows[0].text || "nothing said about what for"}, ${dayWords(rows[0].at, now)}.` };
    const signs = new Set(rows.map(r => r.unit)), sorts = signs.size === 1 && !what && rows.length > TRACK_LIMITS.said ? bySort(rows) : [];
    if (sorts.length > 1) return { reply: `${lead}, in ${rows.length} entries.\n\n${sorts.map(([name, sum]) => `- ${name}: ${cash(sum, rows[0].unit)}`).join("\n")}` };
    const shown = rows.slice(-TRACK_LIMITS.said).reverse();
    return { reply: `${lead}.\n\n${shown.map(r => `- ${capital(dayWords(r.at, now).replace(/^on /, ""))}: ${line(r)}`).join("\n")}${rows.length > shown.length ? `\n\nThose are the last ${shown.length} of ${rows.length}.` : ""}` };
  }
  if (kind === "journal") {
    if (what) rows = rows.filter(row => says(row.text, what));
    if (!rows.length) return { reply: `Your journal has nothing${what ? ` about ${what}` : ""}${said}.` };
    const shown = rows.slice(period || what ? -5 : -1), short = text => text.length > 700 ? `${text.slice(0, 700).trimEnd()}…` : text;
    return { reply: `${period || what ? "" : "The last thing you wrote. "}${shown.map(r => `**${capital(dayWords(r.at, now).replace(/^on /, ""))}, ${clock(r.at)}**\n\n${short(r.text)}`).join("\n\n")}${rows.length > shown.length && (period || what) ? `\n\nThere are ${rows.length - shown.length} more. Say “open my journal” to see them all.` : ""}` };
  }
  if (kind === "medicine") {
    rows = (request.last ? all : rows).filter(row => says(row.text, what) || says(what, row.text));
    if (request.last) { const end = rows.at(-1); return { reply: end ? `The last time you told me was ${dayWords(end.at, now)} at ${clock(end.at)}.` : `You have not told me about your ${what} yet.` }; }
    if (!rows.length) return { reply: `You did not tell me about your ${what}${said}. I can't know more than that, so check the box before you take any.` };
    return { reply: `Yes, you told me you took your ${what}${said} at ${andList(rows.map(r => clock(r.at)))}.` };
  }
  if (kind === "exercise" && what) rows = rows.filter(row => row.text === what);
  if (!rows.length) return { reply: `Nothing is written down about ${kind === "exercise" && what ? what === "steps" || COUNTS.has(what) ? what : `a ${what}` : NOT_YET[kind].replace(/^(?:any|a) /, "")}${said}.` };
  const end = rows.at(-1), days = new Set(rows.map(r => dayStart(r.at).getTime())).size, where = period ? said : "";
  if (kind === "water") return { reply: `${capital(waterTotal(rows))} of water${where}.${request.enough ? " I only count it: how much is enough differs from person to person." : ""}${days > 1 ? ` That is over ${days} days.` : ""}` };
  if (kind === "exercise" && request.best) {
    const far = unit => ({ mi: 1609, mile: 1609, miles: 1609, km: 1000, kilometers: 1000, m: 1, meters: 1, yd: .9144, yards: .9144 })[String(unit).toLowerCase()] ?? 0, told = rows.filter(row => far(row.unit)), all = told.length ? told : rows.filter(row => row.unit === end.unit), best = all.reduce((a, b) => b.value * (far(b.unit) || 1) >= a.value * (far(a.unit) || 1) ? b : a);
    return { reply: `The longest${where} was ${line(best)}, ${dayWords(best.at, now)}.` };
  }
  if (kind === "exercise" && request.did) return { reply: `Yes: ${moveTotal(rows)}${what ? ` (${what})` : ""}${where}.` };
  if (kind === "exercise" && request.times) return { reply: `${capital(occasions(rows) === 1 ? "once" : occasions(rows) === 2 ? "twice" : `${occasions(rows)} times`)}${where || ` since ${dateWords(rows[0].at)}`}: ${moveTotal(rows)}${what ? ` (${what})` : ""}.` };
  if (kind === "exercise") return { reply: `${capital(moveTotal(rows))}${what && what !== "steps" && !COUNTS.has(what) ? ` (${what})` : ""}${period ? where : ` since ${dateWords(rows[0].at)}`}${occasions(rows) > 1 ? `, ${occasions(rows)} times` : ""}.` };
  if (kind === "sleep") { const sum = rows.reduce((a, r) => a + r.value, 0); return { reply: days === 1 ? `${capital(hours(sum))} of sleep, ${period ? period.words : dayWords(end.at, now)}.` : `${capital(hours(sum / days))} of sleep a night${where}, over the ${days} nights you told me about.` }; }
  if (request.change) {
    if (rows.length < 2) return { reply: `There is only one weight${where}: ${amount(end)}, ${dayWords(end.at, now)}. With a second one I can compare.` };
    const { by, words } = gap(rows[0], end); return { reply: `${by ? capital(words) : "No change"}${where}: from ${amount(rows[0])} ${dayWords(rows[0].at, now)} to ${amount(end)} ${dayWords(end.at, now)}.` };
  }
  if (request.pick === "before") {
    const fresh = now.getTime() - end.at < 12 * 3_600_000, one = fresh ? rows.at(-2) : end; if (!one) return { reply: `There is only one entry: ${amount(end)}, ${dayWords(end.at, now)}.` };
    return { reply: `${capital(amount(one))}, ${dayWords(one.at, now)}.${fresh ? ` Now it is ${amount(end)}.` : ""}` };
  }
  if (request.pick === "low" || request.pick === "high") { const best = [...rows].sort((a, b) => size(a) - size(b)).at(request.pick === "low" ? 0 : -1); return { reply: `${amount(best)}, ${dayWords(best.at, now)}.` }; }
  if (request.pick === "mean" || period && rows.length > 1) return { reply: rows.length === 1 ? `There is one entry${where}: ${amount(end)}, ${dayWords(end.at, now)}.` : `${amount(middle(rows))} on average${where}, from ${rows.length} entries. The last one was ${amount(end)}, ${dayWords(end.at, now)}.` };
  return { reply: `${capital(amount(end))}, ${dayWords(end.at, now)}.` };
}

/**
 * Does what was asked. Null when her model should answer after all.
 * @returns {null | {reply?:string, refused?:string, lately?:object, open?:string}}
 */
export function answerTrack(request, book, { now = new Date(), screen = () => [], lately = null } = {}) {
  if (["limit", "left", "nolimit"].includes(request.do)) return budgets(request, book, now);
  if (["compare", "usual", "biggest", "top"].includes(request.do)) return spending(request, book, now);
  if (request.do === "ask") { const got = look(request, book, now); return got && { ...got, lately: { kind: request.kind, asked: request } }; }
  if (request.do === "day") return { reply: dayOf(request.period, book, now) };
  if (request.do === "open") return { reply: request.kind === "journal" ? "Your journal is open." : `${NAMES[request.kind]} is open.${book.of(request.kind).length ? "" : ` Say “${HINTS[request.kind]}”, or write it there.`}`, open: request.kind };
  if (request.do === "far") return { reply: ["run", "walk", "bike ride", "swim", "hike"].includes(request.what) ? "How far was it, or how long did it take? Say “3 miles” or “30 minutes”, and I will write it down." : "How long was it? Say “30 minutes”, and I will write it down.", lately: { kind: "exercise", wants: request.what } };
  if (request.do === "when") return { reply: "I write things down by the day. Say which day it was, such as “yesterday” or “on December 3”, and I will." };
  if (request.do === "undo") { const back = book.canUndo && book.undo(); return back ? { reply: `${back.words}${book.saved ? "" : LOST}`, lately: { kind: back.kind, ...(back.id && { id: back.id, stands: true }) } } : null; }
  if (request.do === "drop") {
    const day = request.on, named = request.what && (day === undefined ? book.of("money") : book.of("money", day, dayStart(day, 1).getTime())).findLast(row => says(row.text, request.what) && (request.value === undefined || row.value === request.value));
    // "Delete the coffee" may be about a list or a note when no expense has that name.
    if (request.what && !named) return request.soft ? null : { reply: `No expense for ${request.what} is written down${day === undefined ? "" : ` ${dayWords(day, now)}`}, so nothing was taken out.` };
    const held = named || request.id && book.find(request.id) || request.that && lately?.id && book.find(lately.id) || (request.kind ? book.last(request.kind) : lately?.kind && book.last(lately.kind)); if (!held) return { reply: "There is nothing written down to take out." };
    book.remove([held.id]); return { reply: `Taken out: ${held.kind === "journal" ? `what you wrote ${dayWords(held.at, now)}` : `${line(held)}, ${dayWords(held.at, now)}`}. Say “undo” to have it back.${book.saved ? "" : LOST}`, lately: { kind: held.kind } };
  }
  if (request.do === "fix") {
    const which = request.id ?? lately?.id, held = which && book.find(which); if (!held) return null;
    const about = { ...(which === lately?.id && lately), stands: true, kind: held.kind, id: held.id, unit: request.unit ?? held.unit, at: request.at ?? held.at };
    // "That was yesterday": the same thing, on its own day.
    if (request.text) { const next = book.edit(held.id, { text: request.text }); return { reply: held.kind === "journal" ? `Your journal says now: “${(next ?? held).text}”${book.saved ? "" : LOST}` : `${next ? "Changed to" : "It already says"} ${line(next ?? held)}.${book.saved ? "" : LOST}`, lately: about }; }
    if (request.value === undefined) { const next = book.edit(held.id, { at: request.at }); return { reply: `${next ? "Changed" : "It already says"}: ${named(next ?? held)}, ${dayWords((next ?? held).at, now)}.${book.saved ? "" : LOST}`, lately: about }; }
    if (held.kind === "weight" && !isWeight(request.value, held.unit) || held.kind === "sleep" && request.value > 24) return null;
    const next = book.edit(held.id, { value: request.value, ...(request.low && { low: request.low }), ...(request.unit && { unit: request.unit }) }), day = request.id && dayWords(held.at, now) !== "today" ? `, ${dayWords(held.at, now)}` : "";
    return { reply: next ? `Changed to ${line(next)}${day}.${next.kind === "money" ? leaves([next], book, now) : ""}${book.saved ? "" : LOST}` : `It already says ${line(held)}${day}.`, lately: about };
  }
  const why = refusal(request.rows.map(row => row.text), screen); if (why) return { refused: why, reply: TRACK_REFUSED[why] };
  const rows = book.add(request.rows); if (!rows.length) return { reply: book.size + request.rows.length > TRACK_LIMITS.items ? "My log is full, so I did not write that down. Open Keep track and take out what you no longer need." : "I could not write that down." };
  const care = urgent(rows[0], now); return { reply: `${kept(rows, book, now)}${book.saved ? "" : LOST}${care ? `\n\n${care}` : ""}`, lately: { kind: rows[0].kind, id: rows.length === 1 ? rows[0].id : null, at: rows[0].at, unit: rows[0].unit } };
}

// ---- for the screen ----
/** Something typed on the screen of one kind: "12 lunch", "180", "120 80", "2 glasses". */
// A measure by its name before the number, or (`true`) by words only that measure has.
const NAMED = [["weight", /^(?:my )?weight(?: is| was|:)? (?=\d)/i], ["pressure", /^(?:my )?(?:blood pressure|bp)(?: is| was|:)? (?=\d)/i], ["sugar", /^(?:my )?(?:blood sugar|glucose)(?: is| was|:)? (?=\d)/i],
  ["water", /^\d[\d.,]* (?:glass(?:es)?|cups?|bottles?) of water$/i, true], ["pressure", /^\d{2,3} ?(?:over|\/) ?\d{2,3}$/i, true]];
// BY-HAND-1: "2 coffees 9.50" was two dollars and "180 lbs" a hundred and eighty. A number with a measure
// behind it is no price, and one sentence may hold several.
const SUM = "(?:[$€£] ?)?\\d[\\d,]*(?:\\.\\d{1,2})?(?: ?[$€£]| (?:dollars?|bucks|euros?|quid)\\b)?", SIGNED = /[$€£]|\b(?:dollars?|bucks|euros?|quid)\b/i;
function priceIn(part) {
  const said = part.trim().replace(/[.!]$/, ""), sums = [...said.matchAll(new RegExp(`(?<![\\w.,/])${SUM}(?![\\w%/])`, "gi"))]; if (!sums.length) return null;
  const last = sums.at(-1), ends = last.index + last[0].length === said.length && !/\b(?:for|of|x|size|no|number|#) $/i.test(said.slice(0, last.index));
  const hit = sums.find(each => SIGNED.test(each[0])) ?? (sums.filter(each => /\.\d\d/.test(each[0])).length === 1 ? sums.find(each => /\.\d\d/.test(each[0])) : sums.length > 1 && !ends ? sums[0] : ends ? last : sums[0].index ? null : sums[0]); if (!hit) return null;
  const paid = moneyOf(hit[0]), what = `${said.slice(0, hit.index)} ${said.slice(hit.index + hit[0].length)}`.replace(/\s+/g, " ").trim().replace(/^(?:for|on|at|:|-|=)\s+/i, "").replace(/\s*(?::|-|=|\b(?:for|at|was|is|cost))$/i, "");
  return paid && /\p{L}/u.test(what) && what.length <= TRACK_LIMITS.text ? { ...paid, text: what } : null;
}
/** What a line under Spending is when it is no price at all: the body, a walk, a night. */
const MEASURED = [["weight", /^\d{2,3}(?:\.\d)? ?(?:lbs?|pounds|kgs?|kilos?|kilograms?)$/i], ["sleep", /\bsle(?:pt|ep)\b/i], ["exercise", /\d ?(?:min(?:ute)?s?|hours?|hrs?|miles?|mi|km|kilometers?|laps?|steps?|reps?|push[ -]?ups?|sit[ -]?ups?|squats?|pull[ -]?ups?)\b/i], ["water", /\d ?(?:glass(?:es)?|cups?|bottles?|oz|ml|lit(?:er|re)s?)(?: of)? water$/i]];
function spent(said, now) {
  if (!SIGNED.test(said)) for (const [other, form] of MEASURED) { const rows = form.test(said) && !(/pounds$/i.test(said) && globalThis.navigator?.language === "en-GB") && readQuick(other, said, now, true); if (rows) return rows; }
  const parts = said.split(/\s*(?:[;\n+]|,(?!\d{3}))\s*(?:and )?|\s+and\s+(?=\D*\d)/i).filter(Boolean), each = parts.map(priceIn);
  const rows = parts.length > 1 && each.every(Boolean) ? each : [priceIn(said)]; return rows[0] && rows.map(row => ({ kind: "money", ...row }));
}
export function readQuick(kind, text, now = new Date(), elsewhere = false) {
  let whole = plainHome(String(text ?? "")).trim(); if (!whole) return null; if (kind !== "journal" && kind !== "pressure") whole = plainFigures(whole);
  if (kind === "journal") return [{ kind, value: 0, unit: "", text: whole, at: now.getTime() }];
  // "40 gas yesterday"
  const { rest, at } = withoutDay(whole.replace(/\s+/g, " "), now); if (!rest || at === null) return null;
  // Under Weight, "weight 182" is 182.
  const own = NAMED.find(([same, name, whole]) => same === kind && !whole && name.test(rest)), said = own ? rest.replace(own[1], "") : rest;
  // TRACK-NAMED-1: "weight 182" typed under Spending was written down as $182. What names another
  // measure and reads as one is written down there; "weight loss book 20" stays money.
  if (!elsewhere) {
    const sentence = parseEntry(said, now), named = NAMED.find(([other, name]) => other !== kind && name.test(said));
    if (sentence?.do === "keep" && sentence.rows[0].kind !== kind && sentence.rows.every(row => row.kind === sentence.rows[0].kind)) return sentence.rows.map(row => ({ ...row, at }));
    const there = named && readQuick(named[0], named[2] ? said : said.replace(named[1], ""), now, true); if (there) return there.map(row => ({ ...row, at }));
  }
  if (kind === "sleep") { const hours = slept(said.replace(/^(?:i )?sle(?:pt|ep)(?: for)? /i, "")) || Number(/^sle(?:pt|ep) (?:for )?(\d{1,2}(?:\.\d{1,2})?) ?(?:h|hrs?|hours?)?$/i.exec(said)?.[1] ?? 0); if (hours) return [{ kind, value: Math.round(hours * 100) / 100, unit: "h", text: "", at }]; }
  if (kind === "money" && !elsewhere) { const rows = spent(said, now); if (rows) return rows.map(row => ({ ...row, at })); }
  const tries = { money: [said, `log ${said}`, `log $${said.replace(/^\$/, "")}`], water: [said, `log ${said}`, `log ${said} of water`, `log ${said} glasses of water`], weight: [said, `log my weight ${said}`], pressure: [said, `log my blood pressure ${said}`], sugar: [said, `log my blood sugar ${said}`], medicine: [said, `I took my ${said}`], sleep: [said, `log ${said} of sleep`, `log ${said} hours of sleep`], exercise: [said, `log ${said}`, `log ${said} today`] }[kind];
  for (const each of tries) { const got = parseEntry(each, now); if (got?.do === "keep" && got.rows.every(row => row.kind === kind)) return got.rows.map(row => ({ ...row, at })); }
  // "12.50 lunch" or "lunch 12.50"
  if (kind === "money") { const sum = "[$€£]?\\s?\\d[\\d.,]*(?:\\s?[$€£])?", first = new RegExp(`^(${sum})\\s+(?:(?:for|on)\\s+)?(\\D.*)$`).exec(said), end = !first && new RegExp(`^(\\D.*?)\\s+(${sum})$`).exec(said), paid = moneyOf(first?.[1] ?? end?.[2] ?? ""), what = first?.[2] ?? end?.[1]; if (paid && /\p{L}/u.test(what)) return [{ kind, ...paid, text: what.trim(), at }]; }
  // Any medicine has a name of its own.
  if (kind === "medicine" && said.length <= TRACK_LIMITS.text && /\p{L}/u.test(said)) return [{ kind, value: 1, unit: "", text: said, at }];
  // "Lunch 12.50" on the page of her weight is still lunch: the page moves there by itself.
  if (!elsewhere && /^(?:weight|exercise|water|sleep)$/.test(kind) && !/\b(?:slept|sleep|nap|weigh\w*|weight|bmi|ran|run|walked)\b/i.test(said) && (SIGNED.test(said) || /\.\d\d(?!\d)/.test(said)) && /\p{L}{3}/u.test(said)) { const rows = spent(said, now); if (rows?.every(row => row.kind === "money")) return rows.map(row => ({ ...row, at })); }
  return null;
}
/** One value a day for the last days: sums for what adds up, the mean for what is measured. */
/** What a move is counted in: push-ups are no squats, miles are no minutes. */
const movedIn = row => row.unit === "reps" ? row.text : row.unit;
/** The entry whose like the bars show: what was done on the most days, and of two the newer one. */
export function charted(kind, rows) {
  if (kind !== "exercise" || !rows.length) return rows.at(-1); const on = new Map();
  for (const row of rows) { const key = movedIn(row), held = on.get(key) ?? { days: new Set() }; held.days.add(+dayStart(row.at)); held.row = row; on.set(key, held); }
  return [...on.values()].sort((a, b) => b.days.size - a.days.size || b.row.at - a.row.at)[0].row;
}
export const chartedName = (kind, rows) => kind === "exercise" && new Set(rows.map(movedIn)).size > 1 ? { min: "Minutes", mi: "Miles", km: "Kilometers", steps: "Steps" }[charted(kind, rows).unit] ?? capital(charted(kind, rows).text) : "";
export function daily(book, kind, days, now = new Date()) {
  const from = dayStart(now, 1 - days), rows = book.of(kind, from.getTime()), newest = charted(kind, rows);
  return Array.from({ length: days }, (_, i) => {
    const start = dayStart(from, i), own = rows.filter(r => r.at >= start.getTime() && r.at < dayStart(start, 1).getTime() && (kind === "exercise" ? movedIn(r) === movedIn(newest) : kind !== "money" || r.unit === newest.unit)), at = start.getTime();
    if (!own.length) return { at, value: null };
    if (kind === "weight") return { at, value: mean(own.map(r => inUnit(r, newest.unit))) }; if (kind === "sugar") return { at, value: mean(own.map(r => perSugar(r, newest.unit))) };
    if (kind === "pressure") return { at, value: mean(own.map(r => r.value)), low: mean(own.map(r => r.low)) };
    if (kind === "water") return { at, value: own.reduce((a, r) => a + toMl(r), 0) / 240 };
    return { at, value: cents(own.reduce((a, r) => a + r.value, 0)) };
  });
}
/** A table any spreadsheet opens. A text can't be taken for a formula there. */
export function asTable(rows) {
  const cell = value => { const text = String(value ?? ""), safe = /^[=+\-@\t]/.test(text) ? `'${text}` : text; return /[",\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe; };
  const pad = n => String(n).padStart(2, "0"), day = when => { const d = new Date(when); return [`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, `${pad(d.getHours())}:${pad(d.getMinutes())}`]; };
  return [["Date", "Time", "What", "Amount", "Unit", "Second value", "Note"], ...rows.map(r => [...day(r.at), NAMES[r.kind], r.kind === "journal" || r.kind === "medicine" ? "" : r.value, r.unit, r.low ?? "", r.text])].map(row => row.map(cell).join(",")).join("\r\n");
}
