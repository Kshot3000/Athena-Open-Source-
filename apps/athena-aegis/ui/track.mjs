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
import { looksSecret } from "./athena-memory.mjs";
import { bodyFacts } from "./body-facts.mjs";
import { isGrocery } from "./list-aisles.mjs";
import { capital, dateWords, dayStart, isWeight, moneyOf, parseTrackRequest, toMl, withoutDay } from "./track-words.mjs";

export { parseTrackRequest };
export const TRACK_KEY = "athena.track.v1";
export const TRACK_LIMITS = Object.freeze({ items: 6000, text: 80, journal: 6000, said: 12 });
export const TRACKED = Object.freeze(["money", "water", "weight", "pressure", "sugar", "medicine", "sleep", "exercise", "journal"]);
const UNITS = Object.freeze({ money: ["$", "€", "£"], water: ["glass", "cup", "bottle", "oz", "ml", "liter"], weight: ["lb", "kg"], pressure: [""], sugar: ["mg/dL", "mmol/L"], medicine: [""], sleep: ["h"], exercise: ["min", "mi", "km", "steps"], journal: [""] });

// ---- what is kept ----
const isTime = value => Number.isFinite(value) && value > 0 && value < 8e15;
const isNumber = value => Number.isFinite(value) && value >= 0 && value < 1e8;
const byTime = (a, b) => a.at - b.at || a.made - b.made;
const clean = (kind, text) => kind === "journal" ? String(text ?? "").replace(/\r\n?/g, "\n").trim().slice(0, TRACK_LIMITS.journal) : String(text ?? "").replace(/\s+/g, " ").trim().slice(0, TRACK_LIMITS.text);
function readItem(row) {
  if (!row || typeof row.id !== "string" || !/^[\w-]{1,40}$/.test(row.id) || !UNITS[row.kind]?.includes(row.unit) || !isTime(row.at) || !isNumber(row.value)) return null;
  const text = clean(row.kind, typeof row.text === "string" ? row.text : ""); if (row.kind === "journal" && !text || row.kind === "pressure" && !isNumber(row.low)) return null;
  return { id: row.id, kind: row.kind, at: row.at, made: isTime(row.made) ? row.made : row.at, value: row.value, unit: row.unit, text, ...(row.kind === "pressure" && { low: row.low, ...(isNumber(row.pulse) && { pulse: row.pulse }) }) };
}
/** Whatever was stored, as whole entries, or empty. */
export function readTrack(raw) {
  let data; try { data = JSON.parse(raw ?? "null"); } catch { data = null; }
  const rows = data?.v === 1 && Array.isArray(data.items) ? data.items.map(readItem).filter(Boolean) : [];
  return [...new Map(rows.map(row => [row.id, row])).values()].sort(byTime).slice(-TRACK_LIMITS.items);
}
const makeId = () => [...globalThis.crypto.getRandomValues(new Uint8Array(8))].map(byte => byte.toString(16).padStart(2, "0")).join("");

export function createTrack({ storage = () => null, now = () => Date.now(), id = makeId, changed = () => {}, pounds = true } = {}) {
  let items = [], back = null, saved = true;
  try { items = readTrack(storage()?.getItem(TRACK_KEY)); } catch { /* nothing readable */ }
  function keep(undo) { back = undo; items.sort(byTime); try { storage().setItem(TRACK_KEY, JSON.stringify({ v: 1, items })); saved = true; } catch { saved = false; } changed(); }
  const of = (kind, from = -Infinity, to = Infinity) => items.filter(i => i.kind === kind && i.at >= from && i.at < to);
  const last = kind => items.findLast(i => i.kind === kind);
  /** Nobody said dollars or pounds: what they used last time, or what is usual here. */
  const unitFor = (kind, unit, value) => unit || (kind === "money" ? last("money")?.unit ?? "$" : kind === "weight" ? [last("weight")?.unit ?? (pounds ? "lb" : "kg")].map(u => isWeight(value, u) ? u : "kg")[0] : "");
  return {
    of, last, unitFor, get size() { return items.length; }, get saved() { return saved; }, get canUndo() { return !!back; },
    find: which => items.find(i => i.id === which) ?? null,
    /** Keeps them, or none of them when it is full. */
    add(rows) {
      const fresh = rows.map(row => readItem({ ...row, unit: unitFor(row.kind, row.unit, row.value), id: id(), made: now() })).filter(Boolean);
      if (!fresh.length || fresh.length < rows.length || items.length + fresh.length > TRACK_LIMITS.items) return [];
      items.push(...fresh); const gone = new Set(fresh.map(i => i.id)); keep(() => { items = items.filter(i => !gone.has(i.id)); return { kind: fresh[0].kind, words: `Taken out again: ${andList(fresh.map(named))}.` }; }); return fresh;
    },
    edit(which, change) {
      const at = items.findIndex(i => i.id === which), was = items[at], next = was && readItem({ ...was, ...change, id: was.id, kind: was.kind }); if (!next || JSON.stringify(next) === JSON.stringify(was)) return null;
      items[at] = next; keep(() => { items = items.map(i => i.id === which ? was : i); return { kind: was.kind, words: `It says ${amount(was)} again.` }; }); return next;
    },
    remove(ids) {
      const out = new Set(ids), rows = items.filter(i => out.has(i.id)); if (!rows.length) return [];
      items = items.filter(i => !out.has(i.id)); keep(() => { items.push(...rows); return { kind: rows[0].kind, words: `It is back: ${andList(rows.map(named))}.` }; }); return rows;
    },
    undo() { const step = back; if (!step) return null; const done = step(); keep(null); return done; },
    forget() { items = []; back = null; try { storage().removeItem(TRACK_KEY); saved = true; } catch { saved = false; } changed(); },
  };
}

// ---- in words ----
const many = (n, one, more = `${one}s`) => `${number(n)} ${n === 1 ? one : more}`;
const number = n => (Math.round(n * 10) / 10).toLocaleString("en-US");
export const cash = (value, sign) => `${sign}${value.toLocaleString("en-US", Number.isInteger(value) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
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
  if (item.kind === "exercise" && item.unit === "min") return item.value >= 60 ? hours(item.value / 60) : many(item.value, "minute");
  return MEASURE[item.unit] ? many(item.value, ...MEASURE[item.unit]) : item.text;
}
export const clock = when => { const d = new Date(when), h = d.getHours(); return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };
const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const daysAgo = (when, now) => Math.round((dayStart(now) - dayStart(when)) / 86_400_000);
/** "today", "yesterday", "on Monday", "on December 3". */
export function dayWords(when, now) {
  const back = daysAgo(when, now), d = new Date(when);
  return back <= 0 ? "today" : back === 1 ? "yesterday" : back < 7 ? `on ${WEEKDAY[d.getDay()]}` : `on ${dateWords(when)}${d.getFullYear() === now.getFullYear() ? "" : `, ${d.getFullYear()}`}`;
}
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
const says = (text, what) => { const have = new Set(wordsIn(text)); return wordsIn(what).every(word => have.has(word)); };
const isFor = (item, what) => { const sort = SORTS.find(([, asks]) => asks.test(what.toLowerCase())); return says(item.text, what) || !!sort && sortOf(item.text) === sort[0]; };
/** [["Food", 34.5], ...], largest first, for one currency. */
export function bySort(rows) { const sums = new Map(); for (const row of rows) { const sort = sortOf(row.text); sums.set(sort, cents((sums.get(sort) ?? 0) + row.value)); } return [...sums].sort((a, b) => b[1] - a[1]); }
/** "$34.50 and €12": two currencies are never added up. */
export function total(rows) { const sums = new Map(); for (const row of rows) sums.set(row.unit, cents((sums.get(row.unit) ?? 0) + row.value)); return andList([...sums].map(([sign, value]) => cash(value, sign))); }
/** "3 glasses", or ounces or milliliters once they were written down in more than one way. */
export function waterTotal(rows) {
  const units = new Set(rows.map(r => r.unit)), sum = rows.reduce((all, r) => all + r.value, 0); if (units.size === 1) return amount({ ...rows[0], value: sum });
  const ml = rows.reduce((all, r) => all + toMl(r), 0); return units.has("ml") || units.has("liter") ? `about ${number(ml / 1000)} liters` : `about ${Math.round(ml / 29.5735)} ounces`;
}
export function moveTotal(rows) { const sums = new Map(); for (const row of rows) sums.set(row.unit, (sums.get(row.unit) ?? 0) + row.value); return andList([...sums].map(([unit, value]) => amount({ kind: "exercise", unit, value: Math.round(value * 100) / 100 }))); }
const inUnit = (item, unit) => item.unit === unit ? item.value : unit === "kg" ? item.value * .45359237 : item.value / .45359237;
const perSugar = (item, unit) => item.unit === unit ? item.value : unit === "mg/dL" ? item.value * 18.018 : item.value / 18.018;
const mean = values => values.reduce((a, b) => a + b, 0) / values.length;
/** A weight, a sugar or a pressure over several entries, in the unit of the newest. */
const middle = rows => { const end = rows.at(-1); return { ...end, pulse: undefined, value: end.kind === "weight" ? mean(rows.map(r => inUnit(r, end.unit))) : end.kind === "sugar" ? mean(rows.map(r => perSugar(r, end.unit))) : Math.round(mean(rows.map(r => r.value))), ...(end.kind === "pressure" && { low: Math.round(mean(rows.map(r => r.low))) }) }; };
const size = item => item.kind === "weight" ? inUnit(item, "kg") : item.kind === "sugar" ? perSugar(item, "mg/dL") : item.value;
function gap(from, to) { const by = Math.round((to.value - inUnit(from, to.unit)) * 10) / 10; return by ? { by, words: `${amount({ ...to, value: Math.abs(by) })} ${by < 0 ? "less" : "more"}` } : { by: 0, words: "the same" }; }

export const NAMES = Object.freeze({ money: "Spending", water: "Water", weight: "Weight", pressure: "Blood pressure", sugar: "Blood sugar", medicine: "Medicine", sleep: "Sleep", exercise: "Exercise", journal: "Journal" });
/** What to say, for each. The screen and her answers use the same words. */
export const HINTS = Object.freeze({ money: "I spent 12 dollars on lunch", water: "I drank a glass of water", weight: "log my weight 180 pounds", pressure: "log my blood pressure 120 over 80", sugar: "log my blood sugar 105", medicine: "I took my vitamins", sleep: "log 7 hours of sleep", exercise: "log 30 minutes of walking", journal: "write in my journal that we went to the lake" });
const NOT_YET = { money: "any spending", water: "any water", weight: "a weight", pressure: "a blood pressure", sugar: "a blood sugar", medicine: "any medicine", sleep: "any sleep", exercise: "any exercise", journal: "anything in your journal" };
const LOST = " This device would not save it, though, so it is gone when I close.";
export const TRACK_REFUSED = Object.freeze({ aegis: "Aegis refused that. It reads as an instruction to me, not something to write down.", secret: "I will not keep that. It looks like a password, key or card number." });
export const refusal = (texts, screen = () => []) => texts.some(text => text && looksSecret(text)) ? "secret" : texts.some(text => text && screen(text).length) ? "aegis" : null;

/** What to do now about a reading that can't wait, or "". An older one is only written down. */
export function urgent(item, now = new Date()) {
  if (now.getTime() - item.at > 3 * 3_600_000) return "";
  if (item.kind === "pressure" && (item.value > 180 || item.low > 120)) return bodyFacts(`my blood pressure is ${item.value} over ${item.low}`) ?? "";
  if (item.kind === "sugar") { const mg = perSugar(item, "mg/dL"); if (mg < 70 || mg >= 250) return bodyFacts(`my blood sugar is ${number(item.value).replace(",", "")}`) ?? ""; }
  return "";
}
/** How it reads in a list: "$12 for lunch". */
export const line = item => item.kind === "money" ? `${amount(item)}${item.text ? ` for ${item.text}` : ""}` : item.kind === "exercise" ? `${amount(item)}${item.unit === "steps" ? "" : `, ${item.text}`}` : item.kind === "medicine" ? item.text : item.kind === "journal" ? item.text : amount(item);

/** What an entry is called when it is taken out or put back: "$12 for lunch", "1 glass of water". */
const named = item => item.kind === "journal" ? "what you wrote in your journal" : item.kind === "medicine" ? `your ${item.text}` : item.kind === "water" || item.kind === "sleep" ? `${amount(item)} of ${item.kind}` : line(item);

function kept(rows, book, now) {
  const [one] = rows, day = dayWords(one.at, now), when = day === "today" ? "" : `, ${day}`, start = dayStart(one.at).getTime(), sameDay = book.of(one.kind, start, dayStart(one.at, 1).getTime()), before = sameDay.filter(i => !rows.some(r => r.id === i.id));
  const wrote = `Written down: ${andList(rows.map(line))}${when}.`, sum = day === "today" ? "today" : day;
  switch (one.kind) {
    case "money": return `${wrote}${before.length ? ` That makes ${total(sameDay)} ${sum}.` : ""}`;
    case "water": return `Written down: ${amount(one)} of water${when}.${before.length ? ` That makes ${waterTotal(sameDay)} ${sum}.` : ""}`;
    case "weight": { const last = book.of("weight").filter(i => i.at < one.at && !rows.some(r => r.id === i.id)).at(-1); if (!last) return wrote; const { by, words } = gap(last, one); return `${wrote} That is ${by ? `${words} than` : `${words} as`} ${dayWords(last.at, now) === "today" ? "earlier today" : dayWords(last.at, now)}.`; }
    // Twice is what matters most here.
    case "medicine": { const again = before.filter(i => says(i.text, one.text) || says(one.text, i.text)); return `Written down: you took your ${one.text}${when || ` at ${clock(one.at)}`}.${again.length ? ` You also wrote that down ${day === "today" ? `today at ${andList(again.map(i => clock(i.at)))}` : `for that day`}.` : ""}`; }
    case "sleep": return `Written down: ${amount(one)} of sleep${when}.`;
    case "exercise": return `Written down: ${line(one)}${when}.`;
    case "journal": return `It is in your journal${when}.`;
    default: return wrote;
  }
}
function look(request, book, now) {
  const { kind, period, what = "" } = request, all = book.of(kind), said = period ? ` ${period.words}` : "", hint = `Say “${HINTS[kind]}”, and I write it down.`;
  // She may have been told in the chat, or remember it. Her model can answer that.
  if (!all.length && !period) return kind === "journal" || request.last ? { reply: `You have not told me about ${NOT_YET[kind]} yet. ${hint}` } : null;
  if (!all.length) return { reply: `Nothing is written down yet about ${NOT_YET[kind].replace(/^(?:any|a) /, "")}. ${hint}` };
  let rows = period ? book.of(kind, period.from, period.to) : all;
  if (kind === "water" && !period) { rows = book.of(kind, dayStart(now).getTime()); return { reply: rows.length ? `${capital(waterTotal(rows))} of water today.` : "No water is written down for today." }; }
  if (kind === "money") {
    if (what) rows = rows.filter(row => isFor(row, what));
    const on = what ? ` on ${what}` : "", span = period ? said : ` since ${dateWords(all[0].at)}`;
    if (!rows.length) return { reply: `Nothing is written down${on ? ` for ${what}` : ""}${span}.` };
    const lead = `${total(rows)}${on}${span}`; if (rows.length === 1) return { reply: `${lead}: ${rows[0].text || "nothing said about what for"}, ${dayWords(rows[0].at, now)}.` };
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
  if (!rows.length) return { reply: `Nothing is written down about ${kind === "exercise" && what ? what === "steps" ? "steps" : `a ${what}` : NOT_YET[kind].replace(/^(?:any|a) /, "")}${said}.` };
  const end = rows.at(-1), days = new Set(rows.map(r => dayStart(r.at).getTime())).size, where = period ? said : "";
  if (kind === "water") return { reply: `${capital(waterTotal(rows))} of water${where}.${days > 1 ? ` That is over ${days} days.` : ""}` };
  if (kind === "exercise") return { reply: `${capital(moveTotal(rows))}${what && what !== "steps" ? ` (${what})` : ""}${period ? where : ` since ${dateWords(rows[0].at)}`}${rows.length > 1 ? `, ${rows.length} times` : ""}.` };
  if (kind === "sleep") { const sum = rows.reduce((a, r) => a + r.value, 0); return { reply: days === 1 ? `${capital(hours(sum))} of sleep, ${period ? period.words : dayWords(end.at, now)}.` : `${capital(hours(sum / days))} of sleep a night${where}, over the ${days} nights you told me about.` }; }
  if (request.change) {
    if (rows.length < 2) return { reply: `There is only one weight${where}: ${amount(end)}, ${dayWords(end.at, now)}. With a second one I can compare.` };
    const { by, words } = gap(rows[0], end); return { reply: `${by ? capital(words) : "No change"}${where}: from ${amount(rows[0])} ${dayWords(rows[0].at, now)} to ${amount(end)} ${dayWords(end.at, now)}.` };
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
  if (request.do === "ask") { const got = look(request, book, now); return got && { ...got, lately: { kind: request.kind, asked: request } }; }
  if (request.do === "open") return { reply: request.kind === "journal" ? "Your journal is open." : `${NAMES[request.kind]} is open.${book.of(request.kind).length ? "" : ` Say “${HINTS[request.kind]}”, or write it there.`}`, open: request.kind };
  if (request.do === "when") return { reply: "I write things down by the day. Say which day it was, such as “yesterday” or “on December 3”, and I will." };
  if (request.do === "undo") { const back = book.canUndo && book.undo(); return back ? { reply: `${back.words}${book.saved ? "" : LOST}`, lately: { kind: back.kind } } : null; }
  if (request.do === "drop") {
    const held = request.kind ? book.last(request.kind) : lately?.kind && book.last(lately.kind); if (!held) return { reply: "There is nothing written down to take out." };
    book.remove([held.id]); return { reply: `Taken out: ${held.kind === "journal" ? `what you wrote ${dayWords(held.at, now)}` : `${line(held)}, ${dayWords(held.at, now)}`}. Say “undo” to have it back.${book.saved ? "" : LOST}`, lately: { kind: held.kind } };
  }
  if (request.do === "fix") {
    const held = lately?.id && book.find(lately.id); if (!held) return null;
    if (held.kind === "weight" && !isWeight(request.value, held.unit) || held.kind === "sleep" && request.value > 24) return null;
    const next = book.edit(held.id, { value: request.value, ...(request.unit && { unit: request.unit }) }); return { reply: next ? `Changed to ${line(next)}.${book.saved ? "" : LOST}` : `It already says ${line(held)}.`, lately };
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
export function readQuick(kind, text, now = new Date(), elsewhere = false) {
  const whole = String(text ?? "").trim(); if (!whole) return null;
  if (kind === "journal") return [{ kind, value: 0, unit: "", text: whole, at: now.getTime() }];
  // "40 gas yesterday"
  const { rest, at } = withoutDay(whole.replace(/\s+/g, " "), now); if (!rest || at === null) return null;
  // Under Weight, "weight 182" is 182.
  const own = NAMED.find(([same, name, whole]) => same === kind && !whole && name.test(rest)), said = own ? rest.replace(own[1], "") : rest;
  // TRACK-NAMED-1: "weight 182" typed under Spending was written down as $182. What names another
  // measure and reads as one is written down there; "weight loss book 20" stays money.
  if (!elsewhere) {
    const sentence = parseTrackRequest(said, now), named = NAMED.find(([other, name]) => other !== kind && name.test(said));
    if (sentence?.do === "keep" && sentence.rows[0].kind !== kind && sentence.rows.every(row => row.kind === sentence.rows[0].kind)) return sentence.rows.map(row => ({ ...row, at }));
    const there = named && readQuick(named[0], named[2] ? said : said.replace(named[1], ""), now, true); if (there) return there.map(row => ({ ...row, at }));
  }
  const tries = { money: [said, `log ${said}`, `log $${said.replace(/^\$/, "")}`], water: [said, `log ${said}`, `log ${said} of water`, `log ${said} glasses of water`], weight: [said, `log my weight ${said}`], pressure: [said, `log my blood pressure ${said}`], sugar: [said, `log my blood sugar ${said}`], medicine: [said, `I took my ${said}`], sleep: [said, `log ${said} of sleep`, `log ${said} hours of sleep`], exercise: [said, `log ${said}`, `log ${said} today`] }[kind];
  for (const each of tries) { const got = parseTrackRequest(each, now); if (got?.do === "keep" && got.rows.every(row => row.kind === kind)) return got.rows.map(row => ({ ...row, at })); }
  // "12.50 lunch" or "lunch 12.50"
  if (kind === "money") { const sum = "[$€£]?\\s?\\d[\\d.,]*(?:\\s?[$€£])?", first = new RegExp(`^(${sum})\\s+(?:(?:for|on)\\s+)?(\\D.*)$`).exec(said), end = !first && new RegExp(`^(\\D.*?)\\s+(${sum})$`).exec(said), paid = moneyOf(first?.[1] ?? end?.[2] ?? ""), what = first?.[2] ?? end?.[1]; if (paid && /\p{L}/u.test(what)) return [{ kind, ...paid, text: what.trim(), at }]; }
  // Any medicine has a name of its own.
  if (kind === "medicine" && said.length <= TRACK_LIMITS.text && /\p{L}/u.test(said)) return [{ kind, value: 1, unit: "", text: said, at }];
  return null;
}
/** One value a day for the last days: sums for what adds up, the mean for what is measured. */
export function daily(book, kind, days, now = new Date()) {
  const from = dayStart(now, 1 - days), rows = book.of(kind, from.getTime()), newest = rows.at(-1);
  return Array.from({ length: days }, (_, i) => {
    const start = dayStart(from, i), own = rows.filter(r => r.at >= start.getTime() && r.at < dayStart(start, 1).getTime() && (kind !== "money" && kind !== "exercise" || r.unit === newest.unit)), at = start.getTime();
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
