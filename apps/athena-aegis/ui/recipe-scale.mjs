import { kept, RegExp } from "./kept-pattern.mjs";
/**
 * RECIPE-SCALE-1: "make that for 2 people", right after her lasagna for six. The
 * small model turned a pound and a half of meat into a quarter pound, and it
 * should be half a pound. The app multiplies what stands in her recipe, so the
 * amounts are right. Null when her answer holds no list of ingredients.
 */
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const GLYPHS = { "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4", "⅕": "1/5", "⅙": "1/6", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8" };
const PEOPLE = { one: 1, me: 1, "just me": 1, "myself": 1, two: 2, "the two of us": 2, "both of us": 2, "us two": 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, "a dozen": 12 };
const LEAD = "(?:(?:ok|okay|now|so|and|great|thanks|please|can you|could you|hey|athena)[, ]+)*", IT = "(?:it|that|this|(?:the|that|this) (?:recipe|dish|meal))", WHO = `(\\d{1,2}|${Object.keys(PEOPLE).join("|")})(?: (?:people|persons?|servings?|of us|adults|portions?))?`;
const FOR = [new RegExp(`^${LEAD}(?:make|change|scale|adjust|redo|do|rewrite|convert|cut|reduce|size) ${IT}(?: (?:down|up))? (?:for|to(?: serve| feed)?|to be for|into) (?:only |just )?${WHO}(?: (?:instead|please|only))*$`, "i"), new RegExp(`^${LEAD}(?:what|how) (?:about|if (?:its|it's|it is|we are|were|we're|i make it)) (?:only |just )?(?:for )?${WHO}(?: instead)?$`, "i"), new RegExp(`^${LEAD}(?:we are|we're|were|there are|its|it's|i am|im|i'm) (?:only |just )+(?:for )?${WHO}$`, "i")];
const TIMES = [[/^(?:cut|make|split) (?:it|that|this|the recipe) in half$|^half (?:of )?(?:it|that|the recipe)$|^halve (?:it|that|the recipe)$|^(?:make|do) (?:only )?half(?: of (?:it|that|the recipe))?$/i, [1, 2], "half"], [/^(?:double|twice) (?:it|that|this|the recipe)$|^(?:make|do) (?:it |that )?(?:double|twice as much)$/i, [2, 1], "twice"], [/^triple (?:it|that|this|the recipe)$/i, [3, 1], "three times"]];

/** { people } or { by, words } for what was asked, else null. */
export function asksForServings(text) {
  const said = String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim().replace(/[.!?]+$/, ""), bare = said.replace(kept(`^${LEAD}`, "i"), "").replace(/ please$/i, "");
  const times = TIMES.find(([pattern]) => pattern.test(bare)); if (times) return { by: times[1], words: times[2] };
  const m = FOR.map(pattern => pattern.exec(said)).find(Boolean); if (!m) return null;
  const people = PEOPLE[m[1].toLowerCase()] ?? Number(m[1]); return people > 0 && people <= 60 ? { people } : null;
}

// KITCHEN-SIZE-1: with the recipe open, "for two people" and "there are six of us" can only mean the amounts.
const EVERYONE = WHO.replace("servings?|of us", "servings?|of us|guests|eaters|kids|mouths"), SURE_WHO = EVERYONE.replace(/\?$/, "");
const IN_KITCHEN = [
  new RegExp(`^${LEAD}(?:(?:its|it's|it is|this is|make it|actually|only|just|but) )*for (?:only |just |all |the |all the )?${SURE_WHO}(?: (?:instead|only|now|today|tonight))*$`, "i"), new RegExp(`^${LEAD}(?:(?:its|it's|it is|this is|actually|but) )*(?:only|just) for ${EVERYONE}(?: (?:instead|now|today|tonight))*$`, "i"), new RegExp(`^${LEAD}for ${EVERYONE}(?: (?:instead|only|now|today|tonight))+$`, "i"),
  new RegExp(`^${LEAD}(?:actually )?(?:there are|there's|there will be|we are|we're|we'll be|it's|i have|we have|i've got|we've got) (?:only |just |now )?${SURE_WHO}(?: (?:now|today|tonight|coming|eating|for dinner))*$`, "i"), new RegExp(`^${LEAD}(?:actually )?(?:(?:we are|we're|we'll be) (?:only |just |now )?|(?:it is|it's|it'll be) (?:only|just) )${EVERYONE}(?: (?:now|today|tonight))*$`, "i"),
  new RegExp(`^${LEAD}(?:i|we) (?:need|want|have|would like|'d like)(?: to (?:make|cook|do))? ?(?:it |this |that |enough )?(?:for|to feed|to serve) (?:only |just )?${EVERYONE}(?: (?:instead|now|today|tonight))*$`, "i"), new RegExp(`^${LEAD}(?:make|change|scale|do|cook) ${IT}(?: back)? (?:for|to(?: serve| feed)?) (?:only |just )?${EVERYONE}(?: (?:instead|please|only|again|now|today|tonight))*$`, "i"), new RegExp(`^${LEAD}back to ${EVERYONE}(?: again)?$`, "i"), new RegExp(`^${LEAD}(?:(?:its|it's|it is|make it|only|just) )*for (the two of us|both of us|us two)$`, "i")];
const ALL_OF_IT = "(?:it|that|this|everything|all of it|(?:all )?the (?:recipe|amounts?|batch|ingredients|quantit(?:y|ies)|dish))", MANY = [["double|twice|two", [2, 1], "twice"], ["triple|three", [3, 1], "three times"], ["halve|half", [1, 2], "half"]];
const FIRST = /^(?:(?:go |change it |put it )?back to )?(?:the )?(?:original|normal|first|old|written) (?:amounts?|recipe|size|quantit(?:y|ies)|servings?)(?: again)?$/i;
// The few that matter, in the languages of her menus: "Das Doppelte", "la mitad", "pour 8 personnes".
const ELSEWHERE = [[/^(?:(?:bitte )?verdoppeln?|verdopple (?:es|das)|das doppelte|duplica(?:r|lo|la)?|el doble|doublez?(?:[- ]la(?: recette)?)?|le double|raddoppia(?:re|la)?|il doppio|dobr(?:ar|e|a)|o dobro)$/i, [2, 1], "twice"], [/^(?:(?:bitte )?halbieren|halbiere (?:es|das)|die hälfte|la mitad|la moitié|dimezza(?:re|la)?|la metà|(?:a )?metade)$/i, [1, 2], "half"]], PERSONS = /^(?:für|para|pour|per) (\d{1,2}) (?:personen|personas|personnes|persone|pessoas)$/i;
/** The same with the recipe open in the kitchen, where fewer words are enough. `first`: the amounts it was written with. */
export function asksForSize(text) {
  const plain = asksForServings(text); if (plain) return plain;
  const said = String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim().replace(/[.!?]+$/, ""), bare = said.replace(new RegExp(`^${LEAD}(?:(?:let's|lets|i want to|i'd like to|we need to|i need to|can we|can i|actually|just) )*`, "i"), "").replace(/ (?:please|instead|for me|athena)$/i, "");
  if (FIRST.test(bare)) return { first: true };
  const other = ELSEWHERE.find(([pattern]) => pattern.test(bare)), persons = Number(PERSONS.exec(bare)?.[1] ?? 0); if (other) return { by: other[1], words: other[2] }; if (persons > 0 && persons <= 60) return { people: persons };
  for (const [words, by, share] of MANY) if (new RegExp(`^(?:make |do |cook )?(?:(?:${words}) (?:of )?${ALL_OF_IT}|(?:a |the )?(?:${words}) (?:a )?(?:batch(?:es)?|recipes?)|(?:${words})(?: (?:times))? (?:as much|as many|the amounts?))$`, "i").test(bare)) return { by, words: share };
  const m = IN_KITCHEN.map(pattern => pattern.exec(said)).find(Boolean); if (!m) return null;
  const people = PEOPLE[m[1].toLowerCase()] ?? Number(m[1]); return people > 0 && people <= 60 ? { people } : null;
}

const NUMBER = "(?:\\d{1,3} \\d{1,2}\\/\\d{1,2}|\\d{1,2}\\/\\d{1,2}|\\d{1,4}(?:\\.\\d{1,2})?)";
const LINE = new RegExp(`^(\\s*(?:[-*•]|\\d+[.)])\\s+(?:\\*\\*)?(?:[A-Z][\\w ()'-]{1,40}:\\*{0,2} ?)?)(${NUMBER})(?: ?(?:-|–|to) ?(${NUMBER}))?( ?)(.+)$`), EXACT = /^(?:g|grams?|kg|kilograms?|ml|l|liters?|litres?|oz|ounces?)\b/i;
const UNITS = "cups?|tablespoons?|tbsps?|teaspoons?|tsps?|pounds?|lbs?|quarts?|pints?|cloves?|cans?|jars?|packages?|packs?|sticks?|slices?|sheets?|sprigs?|stalks?|heads?|bunch(?:es)?|onions?|eggs?|potato(?:es)?|carrots?|tomato(?:es)?|peppers?|noodles?";
const read = words => { const m = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(words); return m ? Number(m[3]) ? Number(m[1] ?? 0) + Number(m[2]) / Number(m[3]) : NaN : Number(words); };
/** 0.67 as "2/3": the nearest amount that a cup or a spoon can measure. */
export function nice(value) {
  let best = null; for (const bottom of [1, 2, 3, 4, 8]) { const top = Math.round(value * bottom), off = Math.abs(value - top / bottom); if (top && (!best || off < best.off - 1e-9)) best = { top, bottom, off }; }
  if (!best) return value > 0 ? "a pinch of" : "0";
  if (value >= 10) return String(Math.round(value)); const by = gcd(best.top, best.bottom), top = best.top / by, bottom = best.bottom / by, whole = Math.floor(top / bottom), rest = top % bottom;
  return bottom === 1 ? String(top) : `${whole ? `${whole} ` : ""}${rest}/${bottom}`;
}
// Nobody measures a third of a clove, an eighth of a cup or half a noodle.
const WHOLE = /^(?:(?:large|medium|small|whole|fresh|lasagna|bay|flour|corn|garlic) )*(?:cloves?|noodles?|sheets?|slices?|sprigs?|leaves|leaf|bay leaves|tortillas?|buns?|rolls?|strips?)\b/i, EGGS = /^(?:(?:large|medium|small|whole) )?(?:eggs?|egg yolks?)\b/i;
function smaller(value, words) {
  const cup = /^cups?\b/i.exec(words), spoon = /^(?:tablespoons?|tbsps?\.?)(?= |$)/i.exec(words);
  if (cup && value < .24) return [value * 16, `tablespoons${words.slice(cup[0].length)}`];
  if (spoon && value < .9) return [value * 3, `teaspoons${words.slice(spoon[0].length)}`];
  return [value, words];
}
const exact = value => (value >= 100 ? String(Math.round(value / 5) * 5) : value >= 10 ? String(Math.round(value)) : String(Number(value.toFixed(1))));
// "2 large eggs" halved is "1 large egg".
const plural = (words, value) => words.replace(new RegExp(`^((?:(?:extra[- ])?(?:large|medium|small|whole|ripe|fresh) )*)(${UNITS})\\b`, "i"), (_, size, unit) => { const one = value <= 1; if (/^(?:tbsp|tsp|lb)s?$/i.test(unit)) return size + unit; if (one) return size + (/oes$/i.test(unit) ? unit.slice(0, -2) : /bunches$/i.test(unit) ? unit.slice(0, -2) : unit.replace(/s$/i, "")); return size + (/s$/i.test(unit) ? unit : /(?:o|bunch)$/i.test(unit) ? `${unit}es` : `${unit}s`); });

/** How many the recipe is for: its own words first, then what was asked. */
export function servingsOf(answer, ask = "") {
  const of = text => { const m = /\b(?:serves|servings?:?|yields?:?|makes|feeds|portions?:?)\W{0,6}(?:about )?(\d{1,2}|two|three|four|five|six|seven|eight|nine|ten|twelve)\b|\bfor (\d{1,2}|two|three|four|five|six|seven|eight|nine|ten|twelve)\b(?!(?: ?(?:to|or|-|–) ?\w+)?(?: more| additional| full)?[ -](?:min|hour|hr|day|week|sec|cup|pound|inch|degrees))|\b(\d{1,2})(?:-| )(?:servings?|people|persons?)\b/i.exec(String(text ?? "").replace(/\*\*/g, "")); const n = m && (m[1] ?? m[2] ?? m[3]).toLowerCase(); return m ? PEOPLE[n] ?? Number(n) : null; };
  return of(answer) ?? of(ask);
}
/** Her recipe with new amounts, or null. `asked` is what asksForServings gave. */
export function scaleRecipe(answer, ask, asked) {
  const from = asked.people ? servingsOf(answer, ask) : null; if (asked.people && (!from || from === asked.people)) return null;
  const by = asked.people ? asked.people / from : asked.by[0] / asked.by[1], lines = String(answer ?? "").replace(/[½⅓⅔¼¾⅕⅙⅛⅜⅝⅞]/g, (glyph, at, all) => `${/\d/.test(all[at - 1] ?? "") ? " " : ""}${GLYPHS[glyph]}`).split("\n");
  // Only what stands under "Ingredients", when the recipe has such a heading.
  const start = lines.findIndex(line => /^\W*(?:\d+[.)] )?ingredients\b/i.test(line)), rest = start < 0 ? lines : lines.slice(start + 1), end = rest.findIndex(line => /^\W*(?:instructions?|directions?|steps?|method|preparation|how to|to make|cooking)\b/i.test(line)), under = end < 0 ? rest : rest.slice(0, end);
  // PLAIN-RECIPE-1: her model may write the whole list without a mark. Under "Ingredients" every line is one of them, a line that names a part ("For the sauce:") is not.
  const bare = start >= 0 && !under.some(line => /^\s*(?:[-*•]|\d+[.)])\s+\S/.test(line)), list = bare ? under.map(line => !line.trim() || /:\W*$/.test(line) || /^\s*(?:#|\*\*)/.test(line) ? line : `- ${line.trim()}`) : under;
  let count = 0, eggs = false; const out = [];
  for (const line of list) {
    const m = LINE.exec(line);
    if (!m || start < 0 && /^\s*\d+[.)]/.test(line)) { if (/^\s*[-*•]\s+\S/.test(line)) out.push(line.trim()); else if (/^\s*(?:\*\*|#+ )/.test(line) && start >= 0) out.push("", line.trim(), ""); continue; }
    const [, mark, low, high, gap, words] = m, values = [low, high].filter(Boolean).map(read).map(value => value * by); if (values.some(Number.isNaN)) return null;
    // An oven, a pan and a time are not amounts.
    if (/^(?:°|degrees|minutes?|mins?|hours?|inch|"|x \d)/i.test(words)) { out.push(line.trim()); continue; }
    let [first, thing] = high ? [values[0], words] : smaller(values[0], words); const all = high ? values : [first], can = /^\((\d[^)]*)\) ?(can|jar|package|pack|box|bag|carton)s?\b(.*)$/i.exec(thing);
    if (EGGS.test(thing) && Math.abs(first - Math.round(first)) > .01) { eggs = true; }
    const show = EXACT.test(thing) ? exact : WHOLE.test(thing) || EGGS.test(thing) && first < 1 ? value => String(Math.max(1, Math.ceil(value - .05))) : nice, amount = all.map(show); count++;
    if (can && all[0] < 1) { out.push(`${mark.replace(/^\s*\d+[.)]/, "-").trimStart()}${amount[0]} of a ${can[1]} ${can[2]}${can[3]}`); continue; }
    out.push(`${mark.replace(/^\s*\d+[.)]/, "-").trimStart()}${amount[0] === amount[1] || !amount[1] ? amount[0] : `${amount[0]} to ${amount[1]}`}${amount[0].endsWith("of") ? " " : gap}${/^a pinch/.test(amount[0]) ? thing.replace(new RegExp(`^(?:${UNITS})(?: of)? `, "i"), "") : plural(can ? thing.replace(/\b(can|jar|package|pack|box|bag|carton)\b/i, unit => /x$/.test(unit) ? `${unit}es` : `${unit}s`) : thing, show === exact ? all.at(-1) : amount.at(-1).includes("/") && !/ /.test(amount.at(-1)) ? .5 : Number(amount.at(-1).split(" ")[0]) + (/ /.test(amount.at(-1)) ? .5 : 0))}`);
  }
  if (count < 3) return null;
  const less = by < 1, part = nice(by), share = asked.words ? asked.words === "half" ? "half the amounts" : `${asked.words} the amounts` : by === .5 ? "half the amounts" : by === 2 ? "twice the amounts" : less ? `${({ "1/3": "a third", "1/4": "a quarter", "2/3": "two thirds", "3/4": "three quarters" })[part] ?? (from % asked.people ? `${asked.people}/${from}` : `1/${from / asked.people}`)} of the amounts` : `${part} times the amounts`;
  return `${asked.people ? `For ${asked.people} ${asked.people === 1 ? "person" : "people"} instead of ${from}, that is ` : "That is "}${share}:\n\n${out.join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n\n${eggs ? by < 1 ? "One egg is a little much, so use a small one or beat it and leave some out. " : "For part of an egg, beat one and use about that much. " : ""}The steps stay the same. ${less ? "Use a smaller pan, and look at it earlier, because less food is done sooner." : "Use a bigger pan or two, and expect it to take longer."} Add salt and spices little by little and taste.`;
}
