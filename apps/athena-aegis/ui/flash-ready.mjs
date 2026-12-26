/**
 * FLASH-CARDS-1: sets that need no model, so nothing in them is guessed: the
 * phrases of the language courses, the times tables and the US state capitals.
 */
import { MEANINGS, PHRASES } from "./lesson-phrases.mjs";

export const TONGUES = Object.freeze({ es: "Spanish", fr: "French", it: "Italian", pt: "Portuguese", de: "German", nl: "Dutch", ja: "Japanese", zh: "Chinese", ko: "Korean", ru: "Russian", ar: "Arabic", hi: "Hindi" });
export const CAPITALS = Object.freeze("Alabama:Montgomery|Alaska:Juneau|Arizona:Phoenix|Arkansas:Little Rock|California:Sacramento|Colorado:Denver|Connecticut:Hartford|Delaware:Dover|Florida:Tallahassee|Georgia:Atlanta|Hawaii:Honolulu|Idaho:Boise|Illinois:Springfield|Indiana:Indianapolis|Iowa:Des Moines|Kansas:Topeka|Kentucky:Frankfort|Louisiana:Baton Rouge|Maine:Augusta|Maryland:Annapolis|Massachusetts:Boston|Michigan:Lansing|Minnesota:Saint Paul|Mississippi:Jackson|Missouri:Jefferson City|Montana:Helena|Nebraska:Lincoln|Nevada:Carson City|New Hampshire:Concord|New Jersey:Trenton|New Mexico:Santa Fe|New York:Albany|North Carolina:Raleigh|North Dakota:Bismarck|Ohio:Columbus|Oklahoma:Oklahoma City|Oregon:Salem|Pennsylvania:Harrisburg|Rhode Island:Providence|South Carolina:Columbia|South Dakota:Pierre|Tennessee:Nashville|Texas:Austin|Utah:Salt Lake City|Vermont:Montpelier|Virginia:Richmond|Washington:Olympia|West Virginia:Charleston|Wisconsin:Madison|Wyoming:Cheyenne".split("|").map(row => Object.freeze(row.split(":"))));

/** A phrase in a language of the table, or in English, which the table explains itself in. */
const said = (code, at, n) => code === "en" ? MEANINGS[at][n] : PHRASES[code][at][n][0];
/** The meaning stands in the app's own language; how to say it is spelled for English readers only. */
const phrases = (code, own) => MEANINGS.flatMap((lesson, at) => lesson.map((_, n) => ({ front: said(code, at, n), back: own === "en" ? `${said("en", at, n)}\n${PHRASES[code][at][n][1]}` : said(own, at, n) })));
/** The languages somebody who reads `own` can learn here. */
export const tonguesFor = (own = "en") => [...(own === "en" ? [] : ["en"]), ...Object.keys(TONGUES).filter(code => code !== own)];
const tables = () => { const cards = []; for (let a = 2; a <= 12; a++) for (let b = a; b <= 12; b++) cards.push({ front: `${a} × ${b}`, back: String(a * b) }); return cards; };

/** @param own the language of the app
 * @returns {name, lang, cards} for "es", "tables" or "capitals"; the name is still English. */
export function readySet(id, own = "en") {
  if (id === "tables") return { name: "Times tables", lang: "", cards: tables() };
  if (id === "capitals") return { name: "US state capitals", lang: "", cards: CAPITALS.map(([front, back]) => ({ front, back })) };
  return tonguesFor(own).includes(id) ? { name: `${TONGUES[id] ?? "English"} phrases`, lang: id, cards: phrases(id, own) } : null;
}
/** The ready set a topic names, or null. "Spanish verbs" is not in the phrases, so her model writes those. */
export function readyFor(topic, own = "en") {
  const said = String(topic ?? "").toLowerCase().replace(/^(?:the|some|basic|my) /, "").trim();
  if (/^(?:times[- ]?tables?|multiplications?(?: tables?| facts)?)$/.test(said)) return "tables";
  if (/^(?:(?:us|u\.s\.|usa|american) )?states?(?: and (?:their )?)?(?:'s)? ?capitals$|^capitals of (?:the )?(?:(?:us|u\.s\.|american|united) )?states$/.test(said)) return "capitals";
  const tongue = /^(\p{L}+)(?: (?:phrases|basics|language|for beginners|for travel(?:ers)?))?$/u.exec(said)?.[1];
  if (!tongue) return null;
  const names = own === "en" ? null : new Intl.DisplayNames([own], { type: "language" });
  return tonguesFor(own).find(code => (TONGUES[code] ?? "English").toLowerCase() === tongue || names?.of(code).toLowerCase() === tongue) ?? null;
}
