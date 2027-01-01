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
/** TRUE-CARDS-1: lists that are known by heart, not written by her model. Their cards are in flash-facts.mjs, loaded with the page. In English only. */
export const FACTS = Object.freeze({ world: "World capitals", europe: "Capitals of Europe", asia: "Capitals of Asia", africa: "Capitals of Africa", north: "Capitals of North America", south: "Capitals of South America", oceania: "Capitals of Oceania", abbreviations: "US state abbreviations", presidents: "US presidents", planets: "The planets", elements: "Chemical elements", bones: "Bones of the body", nato: "NATO alphabet", morse: "Morse code", greek: "Greek alphabet", numerals: "Roman numerals" });
const PLACES = { europe: "europe(?:an)?", asia: "asian?", africa: "africa(?:n)?", north: "(?:north|central) america(?:n)?|caribbean", south: "south america(?:n)?|latin america(?:n)?", oceania: "oceania|australia and oceania", world: "(?:the )?(?:whole |entire )?world|(?:all )?(?:the )?countr(?:y|ies)|country|global" };
const LANDS = "(?:countries|country|countries' |country's |nations?)?", CITIES = "(?:capitals?(?: cities| city)?)";
const FACT_WORDS = [
  ...Object.entries(PLACES).map(([id, where]) => [id, `(?:all )?(?:the )?(?:(?:${where}) ${LANDS} ?(?:and (?:their |its )?)?${CITIES}|(?:${LANDS} ?(?:and (?:their )?)?)?${CITIES} (?:of|in|for|from) (?:all )?(?:the )?(?:countries (?:of|in) )?(?:${where})${id === "world" ? "(?: in the world)?" : ""})`]),
  ["world", "(?:countries and (?:their )?)?capitals|capital cities|geography capitals"],
  ["abbreviations", "(?:the )?(?:us |u\\.s\\. |american |postal )?state (?:abbreviations?|codes?|initials)|abbreviations? (?:of|for) (?:the )?(?:us |american |united )?states|postal abbreviations"],
  ["presidents", "(?:the )?(?:us|u\\.s\\.|american|united states) presidents(?: in order)?|(?:the )?presidents(?: (?:of|in) (?:the )?(?:us|u\\.s\\.|usa|united states|america))?(?: in order)?|(?:the )?order of (?:the )?(?:us )?presidents"],
  ["planets", "(?:the )?(?:eight )?planets(?: (?:in|of) (?:the |our )?solar system)?(?: in (?:the )?(?:right )?order)?|(?:the |our )?solar system|(?:the )?order of (?:the )?planets"],
  ["elements", "(?:the )?(?:chemical )?elements?(?: (?:of|on|in) (?:the )?periodic table)?(?: and (?:their )?symbols)?|(?:the )?periodic table(?: (?:of (?:the )?)?elements)?|(?:the )?(?:chemical |element )?symbols (?:of|for) (?:the )?elements|(?:chemical|element) symbols"],
  ["bones", "(?:the )?(?:names? of (?:the )?)?bones(?: (?:of|in) (?:the |your |our )?(?:human )?(?:body|skeleton))?|(?:the )?(?:human )?skeleton"],
  ["nato", "(?:the )?(?:nato|phonetic|military|aviation|radio|police)(?: phonetic)? alphabet"],
  ["morse", "(?:the )?morse(?: code)?(?: alphabet)?"],
  ["greek", "(?:the )?greek (?:alphabet|letters)"],
  ["numerals", "(?:the )?roman (?:numerals|numbers)"],
].map(([id, words]) => [id, new RegExp(`^(?:${words})$`, "i")]);
/** What people know by heart: a quiz on it needs no lesson, and "teach me" means the list itself. */
export const byHeart = id => id === "tables" || id === "capitals" || id in FACTS;
/** The name of a ready set, still in English. */
export const readyName = (id, own = "en") => FACTS[id] ?? readySet(id, own)?.name ?? "";
/** The ready set a topic names, or null. "Spanish verbs" is not in the phrases, so her model writes those. */
export function readyFor(topic, own = "en") {
  const said = String(topic ?? "").toLowerCase().replace(/^(?:the|some|basic|my) /, "").trim();
  if (/^(?:times[- ]?tables?|multiplications?(?: tables?| facts)?)$/.test(said)) return "tables";
  if (/^(?:(?:us|u\.s\.|usa|american) )?states?(?: and (?:their )?)?(?:'s)? ?capitals$|^capitals of (?:the )?(?:(?:us|u\.s\.|american|united) )?states$/.test(said)) return "capitals";
  if (own === "en") { const fact = FACT_WORDS.find(([, words]) => words.test(said)); if (fact) return fact[0]; }
  const tongue = /^(\p{L}+)(?: (?:phrases|basics|language|for beginners|for travel(?:ers)?))?$/u.exec(said)?.[1];
  if (!tongue) return null;
  const names = own === "en" ? null : new Intl.DisplayNames([own], { type: "language" });
  return tonguesFor(own).find(code => (TONGUES[code] ?? "English").toLowerCase() === tongue || names?.of(code).toLowerCase() === tongue) ?? null;
}
