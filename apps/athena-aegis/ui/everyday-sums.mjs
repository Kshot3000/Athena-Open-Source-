/**
 * EVERYDAY-SUMS-1: sums around the house, worked out exactly. Fractions with
 * the steps a child has to write down, half of 3/4 cup, 900 g for six turned
 * into two, how tall 5 foot 11 is, grams in a cup of flour. Paint and tiles are in how-much.mjs.
 * As with a bill, every figure in the message must have found its place.
 */
import { RegExp } from "./kept-pattern.mjs";
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const cut = ([n, d]) => { const g = gcd(n, d) || 1; return d < 0 ? [-n / g, -d / g] : [n / g, d / g]; };
/** [7, 4] as "1 3/4". */
const mixed = f => { const [n, d] = cut(f); if (d === 1) return String(n); const whole = Math.trunc(n / d), rest = Math.abs(n % d); return `${whole ? `${whole} ` : n < 0 ? "-" : ""}${rest}/${d}`; };
const bare = ([n, d]) => (d === 1 ? String(n) : `${n}/${d}`);
const GLYPHS = { "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4", "⅕": "1/5", "⅙": "1/6", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8" };
const FRACTION = "(?:\\d{1,3} (?:and )?\\d{1,3}/\\d{1,3}|\\d{1,4}/\\d{1,4})", NUMBER = `(?:${FRACTION}|\\d{1,5}(?:\\.\\d{1,4})?|\\.\\d{1,4})`;
/** "1 1/2", "3/4", "2" or "0.375" as [top, bottom], or null. */
function read(words) {
  const m = /^(?:(\d{1,3}) (?:and )?)?(\d{1,4})\/(\d{1,4})$/.exec(words);
  if (m) return Number(m[3]) ? cut([Number(m[1] ?? 0) * Number(m[3]) + Number(m[2]), Number(m[3])]) : null;
  if (!/^\d*\.?\d+$/.test(words)) return null;
  const places = (words.split(".")[1] ?? "").length;
  return cut([Math.round(Number(words) * 10 ** places), 10 ** places]);
}
const neat = (value, places = 2) => value.toLocaleString("en-US", { maximumFractionDigits: places });
const times = ([a, b], [c, d]) => cut([a * c, b * d]);

// ---- Fractions --------------------------------------------------------------
const SIGNS = { "+": "+", plus: "+", and: "+", "-": "-", minus: "-", "take away": "-", "*": "×", x: "×", "×": "×", times: "×", of: "×", "multiplied by": "×", "÷": "÷", "divided by": "÷" };
const SUM = new RegExp(`^(${NUMBER}) ?(\\+|plus|-|minus|take away|\\*|x|×|times|of|multiplied by|÷|divided by) ?(${NUMBER})$`);
const wide = f => `${bare(f)}${Math.abs(f[0]) > f[1] && f[1] > 1 ? `, that is ${mixed(f)}` : ""}`;
function fractionSum(said) {
  const m = SUM.exec(said); if (!m || !/\//.test(m[1] + m[3])) return null;
  // Dates and "24/7" are not sums.
  const a = read(m[1]), b = read(m[3]), sign = SIGNS[m[2]]; if (!a || !b) return null;
  const top = `${m[1].replace(" and ", " ")} ${sign} ${m[3].replace(" and ", " ")}`, first = /^\d+ /.test(m[1]) || /^\d+ /.test(m[3]) ? `As plain fractions that is ${bare(a)} ${sign} ${bare(b)}. ` : "";
  if (sign === "×") {
    const raw = [a[0] * b[0], a[1] * b[1]], out = cut(raw);
    return `${top} = **${mixed(out)}**\n\n${first}Multiply the tops, ${a[0]} × ${b[0]} = ${raw[0]}, and the bottoms, ${a[1]} × ${b[1]} = ${raw[1]}. That is ${bare(raw)}${out[1] !== raw[1] ? `, and both divide by ${raw[1] / out[1]}: ${wide(out)}` : out[0] > out[1] ? `, or ${mixed(out)}` : ""}.`;
  }
  if (sign === "÷") {
    if (!b[0]) return null;
    const raw = [a[0] * b[1], a[1] * b[0]], out = cut(raw);
    return `${top} = **${mixed(out)}**\n\n${first}Dividing by ${bare(b)} is multiplying by ${bare([b[1], b[0]])}, the same fraction upside down. ${bare(a)} × ${bare([b[1], b[0]])} is ${bare(raw)}${out[1] !== raw[1] ? `, and both divide by ${raw[1] / out[1]}: ${wide(out)}` : out[0] > out[1] && out[1] > 1 ? `, or ${mixed(out)}` : ""}.`;
  }
  const common = a[1] * b[1] / gcd(a[1], b[1]), left = a[0] * common / a[1], right = b[0] * common / b[1], sum = sign === "+" ? left + right : left - right, out = cut([sum, common]);
  const match = a[1] === b[1] ? `The bottom numbers are the same, ${common}` : `Give both the same bottom number, ${common}: ${[[a, left], [b, right]].map(([f, n]) => (f[1] === common ? `${bare(f)} stays` : `${bare(f)} is ${n}/${common}`)).join(" and ")}`;
  return `${top} = **${mixed(out)}**\n\n${first}${match}. Then ${sign === "+" ? "add" : "take away"} the tops: ${left} ${sign} ${right} = ${sum}, so ${sum}/${common}${out[1] !== common ? `. Both divide by ${common / out[1]}: ${wide(out)}` : sum > common ? `, or ${mixed(out)}` : ""}.`;
}
function reshape(said) {
  let m = new RegExp(`^(?:simplify|reduce|(?:what(?:'s| is) )?the simplest form of|simplest form of) (\\d{1,5})/(\\d{1,5})$`).exec(said) ?? /^(\d{1,5})\/(\d{1,5}) (?:simplified|in (?:its |the )?simplest form|reduced|in lowest terms)$/.exec(said);
  if (m) {
    const n = Number(m[1]), d = Number(m[2]), by = gcd(n, d); if (!d || !n) return null;
    return by === 1 ? `${n}/${d} is already as simple as it gets${n > d ? `. It is ${mixed([n, d])}` : ""}.` : `${n}/${d} is **${wide(cut([n, d]))}**. Both divide by ${by}.`;
  }
  m = new RegExp(`^(${NUMBER}) (?:as|to|into|in) (?:a |an )?(decimal|percent(?:age)?|%|fraction)$`).exec(said); if (!m) return null;
  const value = read(m[1]); if (!value) return null;
  const amount = value[0] / value[1], exact = places => (Number(amount.toFixed(places)) === amount ? "" : "about ");
  if (/^f/.test(m[2])) return /\//.test(m[1]) || value[1] === 1 ? null : `${m[1]} is **${mixed(value)}**.`;
  return /^d/.test(m[2]) ? `${m[1]} is ${exact(4)}**${neat(amount, 4)}**.` : `${m[1]} is ${Math.abs(amount * 100 - Number((amount * 100).toFixed(2))) < 1e-9 ? "" : "about "}**${neat(amount * 100)}%**.`;
}

// ---- The kitchen -------------------------------------------------------------
// In teaspoons, so every step is a whole number or a plain fraction.
const SPOONS = { cup: 48, tablespoon: 3, teaspoon: 1, pint: 96, quart: 192, gallon: 768, "fluid ounce": 6, "stick of butter": 24 };
const MEASURE = "(cups?|tablespoons?|tbsps?|tbs|teaspoons?|tsps?|pints?|quarts?|gallons?|fluid ounces?|fl oz|ounces?|oz|sticks? of butter)";
const nameOf = said => { const w = said.replace(/\.$/, ""); return /^tb/.test(w) ? "tablespoon" : /^ts/.test(w) ? "teaspoon" : /^(?:fl|fluid|oz|ounce)/.test(w) ? "fluid ounce" : /^stick/.test(w) ? "stick of butter" : w.replace(/s$/, ""); };
const many = (amount, name) => { const one = amount[0] <= amount[1]; return `${mixed(amount)} ${one ? name : name === "stick of butter" ? "sticks of butter" : `${name}s`}`; };
const words = said => said.replace(/\bhalf an? /g, "1/2 ").replace(/\ba half /g, "1/2 ").replace(/\ba quarter (?:of an? )?(?=cup)/g, "1/4 ").replace(/\b(?:a|one) third (?:of an? )?(?=cup)/g, "1/3 ").replace(/\bthree quarters (?:of an? )?(?=cup)/g, "3/4 ").replace(/\btwo thirds (?:of an? )?(?=cup)/g, "2/3 ");
function measure(said) {
  const text = words(said).replace(/\ban? (?=(?:cup|tablespoon|teaspoon|pint|quart|gallon|stick)\b)/g, "1 ");
  let m = new RegExp(`^(?:convert |turn |change |how much is )?(${NUMBER}) (?:of an? )?${MEASURE} (?:in|to|into|as) ${MEASURE}$`).exec(text), amount, from, to;
  if (m) [, amount, from, to] = m;
  else { m = new RegExp(`^how many ${MEASURE} (?:(?:are |is |go )?(?:there )?(?:in|into|to|make|makes|equals?)|is|are) (${NUMBER}) (?:of an? )?${MEASURE}$`).exec(text); if (!m) return null; [, to, amount, from] = m; }
  const value = read(amount), a = nameOf(from), b = nameOf(to); if (!value || a === b) return null;
  const out = times(value, [SPOONS[a], SPOONS[b]]);
  // Whole numbers of cups in a gallon are answered with the other units.
  if (!/\//.test(amount) && out[1] === 1 && !/stick/.test(a + b)) return null;
  if (out[1] > 16) return `${many(value, a)} is about ${neat(out[0] / out[1])} ${b}s.`;
  // 2 2/3 tablespoons is easier to measure as 2 tablespoons and 2 teaspoons.
  const spoons = b === "tablespoon" && out[1] === 3 && out[0] > 3 ? `, so ${Math.trunc(out[0] / 3)} tablespoon${out[0] >= 6 ? "s" : ""} and ${out[0] % 3} teaspoon${out[0] % 3 > 1 ? "s" : ""}` : "";
  return `${many(value, a)} is ${many(out, b)}${spoons}.`;
}
const PARTS = { half: [1, 2], "a half": [1, 2], "a third": [1, 3], "one third": [1, 3], "a quarter": [1, 4], "one quarter": [1, 4], "a fourth": [1, 4], double: [2, 1], twice: [2, 1], triple: [3, 1] };
/** What a cook can measure: 3/8 cup is 6 tablespoons. */
function handy(amount, name) {
  if (!["cup", "tablespoon"].includes(name) || [1, 2, 3, 4].includes(amount[1])) return "";
  const spoons = amount[0] * SPOONS[name] / amount[1]; if (!Number.isInteger(spoons)) return "";
  const table = Math.trunc(spoons / 3), tea = spoons % 3;
  return `, which is ${[table && `${table} tablespoon${table > 1 ? "s" : ""}`, tea && `${tea} teaspoon${tea > 1 ? "s" : ""}`].filter(Boolean).join(" and ")}`;
}
function part(said) {
  const share = new RegExp(`^(\\d{1,3}) ?(?:%|percent) of (${NUMBER}|an?) (?:of an? )?${MEASURE}$`).exec(said);
  if (share && Number(share[1])) {
    const value = /^a/.test(share[2]) ? [1, 1] : read(share[2]), name = nameOf(share[3]); if (!value) return null;
    const out = times(value, cut([Number(share[1]), 100])), spoons = handy(out, name), awkward = out[1] > 16 || out[1] === 5 || out[1] === 10;
    return `${share[1]}% of ${many(value, name)} is **${awkward ? `about ${neat(out[0] / out[1])} ${name}s` : many(out, name)}**${awkward && name === "cup" ? `, about ${neat(out[0] / out[1] * 16, 1)} tablespoons` : spoons}.`;
  }
  const m = new RegExp(`^(half|a half|a third|one third|a quarter|one quarter|a fourth|double|twice|triple)(?: of)? (${NUMBER}|an?) (?:of an? )?${MEASURE}$`).exec(said.replace(/\bhalf an? (?=cup)/, "1/2 ")); if (!m) return null;
  const value = /^a/.test(m[2]) ? [1, 1] : read(m[2]), name = nameOf(m[3]); if (!value) return null;
  const out = times(value, PARTS[m[1]]), lead = `${m[1][0].toUpperCase()}${m[1].slice(1)}${/double|twice|triple/.test(m[1]) ? "" : " of"}`;
  return `${lead} ${many(value, name)} is **${many(out, name)}**${handy(out, name)}.`;
}
// Grams in one cup. Source: King Arthur Baking, Ingredient Weight Chart, read 2026-12-23.
const CUP = [["all-purpose flour|all purpose flour|plain flour|white flour|bread flour|flour", 120, "flour"], ["powdered sugar|confectioners'? sugar|icing sugar", 113, "powdered sugar"], ["brown sugar", 213, "packed brown sugar"], ["granulated sugar|white sugar|sugar", 198, "sugar"],
  ["butter", 226, "butter"], ["milk", 227, "milk"], ["sour cream", 227, "sour cream"], ["honey", 336, "honey"], ["maple syrup", 312, "maple syrup"], ["rolled oats|oats|oatmeal", 113, "rolled oats"], ["(?:uncooked |dry |white |long grain )*rice", 198, "dry long grain rice"], ["chocolate chips", 170, "chocolate chips"], ["peanut butter", 270, "peanut butter"], ["vegetable oil|oil", 198, "vegetable oil"], ["corn ?starch", 112, "cornstarch"], ["almond flour", 96, "almond flour"], ["(?:chopped )?walnuts", 113, "chopped walnuts"]].map(([test, grams, name]) => [new RegExp(`^(?:${test})$`), grams, name]);
const cupOf = said => CUP.find(([test]) => test.test(said));
function weigh(said) {
  const stick = /^how (?:many|much)(?: (?:grams|g|ounces|oz))? (?:(?:are |is )?(?:there )?in|is|are|does|do) (an?|one|two|three|four|half an?|\d{1,2}) sticks? of butter(?: weigh| in (?:grams|g|ounces|oz))?$/.exec(said);
  if (stick && /\b(?:grams|g|ounces|oz|weigh)\b/.test(said)) {
    const n = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 }[stick[1]] ?? (/^half/.test(stick[1]) ? 0.5 : Number(stick[1])); if (!n) return null;
    return `${n === 1 ? "A stick" : n < 1 ? "Half a stick" : `${n} sticks`} of butter ${n > 1 ? "are" : "is"} about ${neat(n * 113, 0)} grams, or ${neat(n * 4)} ounces. That is ${n * 8} tablespoons.`;
  }
  const text = words(said).replace(/\ban? (?=(?:cup|gallon|quart|pint)\b)/g, "1 ");
  // Pounds in a US gallon.
  const jug = new RegExp(`^how (?:much|heavy|many (?:pounds|lbs?)) (?:does|do|is|are) (${NUMBER}) (gallon|quart|pint)s? of (water|milk|gas(?:oline)?)(?: weigh)?$`).exec(text);
  if (jug && /weigh|heavy|pounds|lb/.test(text)) {
    const n = read(jug[1]); if (!n) return null; const pounds = { w: 8.34, m: 8.6, g: 6 }[jug[3][0]] * SPOONS[jug[2]] / 768 * n[0] / n[1];
    return `${many(n, jug[2])} of ${jug[3]} weigh${n[0] > n[1] ? "" : "s"} about **${neat(pounds, 1)} pounds**, or ${neat(pounds * 0.45359237, 1)} kg${jug[3] === "milk" ? ", without the jug" : ""}.`;
  }
  let m = new RegExp(`^how (?:many|much) (grams|g|ounces|oz|weight)?(?: (?:are |is )?(?:there )?in| does| is| weighs?)? (${NUMBER}) cups?(?: of)? ([a-z' -]{3,24}?)(?: weigh| in (grams|g|ounces|oz))?$`).exec(text) ?? null, amount, unit, thing, grams;
  if (m) { [, unit, amount, thing] = m; unit = m[4] ?? unit ?? "grams"; }
  else if ((m = new RegExp(`^(?:convert |turn )?(${NUMBER}) cups?(?: of)? ([a-z' -]{3,24}?) (?:in|to|into) (grams|g|ounces|oz)$`).exec(text))) [, amount, thing, unit] = m;
  else if ((m = /^(?:convert |turn )?(\d{1,4}) ?(?:g|grams)(?: of)? ([a-z' -]{3,24}?) (?:in|to|into) cups$/.exec(text)) || (m = /^how many cups (?:are |is )?(?:there )?(?:in )?(\d{1,4}) ?(?:g|grams)(?: of)? ([a-z' -]{3,24})$/.exec(text)) || (m = /^how (?:much|many) (?:cups )?([a-z' -]{3,24}?) (?:is|are|in) (\d{1,4}) ?(?:g|grams)(?: (?:in|to|into) cups)?$/.exec(text)) && (m = [m[0], m[2], m[1].replace(/^(?:of|cups of) /, "")]) && (/\bcups?\b/.test(text)) || (m = /^(?:what is |whats )?(\d{1,4}) ?(?:g|grams)(?: of)? ([a-z' -]{3,24}?) (?:is |equals )?(?:how many|how much)(?: in)? cups$/.exec(text))) {
    const found = cupOf(m[2]); grams = Number(m[1]); if (!found || !grams) return null;
    const near = Math.max(1, Math.round(grams / found[1] * 8)); return `${grams} g of ${found[2]} is about ${many([near, 8], "cup")}. A cup is about ${found[1]} g, and it depends on how it is filled.`;
  } else return null;
  const found = cupOf(thing), value = read(amount); if (!found || !value) return null;
  grams = found[1] * value[0] / value[1];
  return `${many(value, "cup")} of ${found[2]} is about ${/^o/.test(unit) ? `${neat(grams / 28.3495, 1)} ounces` : `${neat(grams, 0)} grams`}. It depends on how the cup is filled, so scales are surer.`;
}

/** "Recipe for 6 people but we are only 2, it says 900g potatoes and 6 eggs". */
function scale(said) {
  const m = /\bfor (\d{1,2})(?: people| persons?| servings?| of us)?,? (?:but |and )?(?:we(?:'re| are)|there(?:'s| are| is)|i(?:'m| am)|it'?s|i only (?:need|want) (?:it |enough )?for|i (?:need|want) (?:it |enough )?for|we (?:need|want) (?:it |enough )?for|make it for)(?: only| just)? (?:for )?(\d{1,2}|me|one|two|three|four)(?: people| persons?| of us)?\b/.exec(said);
  const make = m && ({ me: 1, one: 1, two: 2, three: 3, four: 4 }[m[2]] ?? Number(m[2])), from = m && Number(m[1]); if (!m || !from || !make || from === make) return null;
  if (!/\brecipe\b|\bit says\b|\bingredients\b|\bserves\b|\bcook/.test(said)) return null;
  const rest = said.slice(m.index + m[0].length).replace(/^[^\d]*?\b(?:it says|it needs|it calls for|the recipe says|says|needs|with|calls for|ingredients(?: are)?:?)\b/, "").replace(/\b(?:how much|what|so how|how do|can you|help)\b.*$/, "");
  if (/\d/.test(said.slice(0, m.index))) return null;
  const items = rest.split(/,| and (?=\d)|;|\n/).map(item => item.replace(/^[\s.:]+|[\s.?!]+$/g, "").replace(/^and /, "")).filter(Boolean), out = [], by = cut([make, from]);
  for (const item of items) {
    const found = new RegExp(`^(${NUMBER}) ?(kg|g|grams?|ml|l|liters?|litres?|lbs?|pounds?|oz|ounces?)?\\b ?(?:of )?(.{0,40})$`).exec(item); if (!found || /\d/.test(found[3])) return null;
    const amount = times(read(found[1]), by), unit = found[2] ?? "", name = found[3].trim(), exact = amount[0] / amount[1];
    if (!name) return null;
    if (/^(?:g|grams?|ml)$/.test(unit)) out.push(`- ${exact >= 50 ? Math.round(exact / 5) * 5 : Math.round(exact)}${unit.length > 2 ? " " : " "}${unit} ${name}`);
    else if (unit) out.push(`- ${neat(exact)} ${unit} ${name}`);
    else { const measured = new RegExp(`^${MEASURE} (?:of )?(.*)$`).exec(name); out.push(measured ? `- ${many(amount, nameOf(measured[1]))} ${measured[2]}` : amount[1] === 1 ? `- ${amount[0]} ${name}` : `- ${mixed(amount)} ${name}${/^eggs?/.test(name) ? ` (use ${Math.max(1, Math.round(exact))})` : ""}`); }
  }
  if (!out.length) return null;
  const share = by[0] === 1 ? { 2: "half", 3: "a third", 4: "a quarter" }[by[1]] ?? `1/${by[1]}` : by[0] > by[1] ? `${mixed(by)} times` : bare(by);
  return `For ${make} instead of ${from}, take ${share}${make > from ? "" : " of"} everything:\n\n${out.join("\n")}\n\n${make < from ? "A smaller amount is done sooner, so look at it earlier than the recipe says." : "A bigger amount takes longer, so keep an eye on it."}`;
}

// ---- A dog's and a cat's years -----------------------------------------------
/** The first year counts 15, the second 9, then about 5 for a dog of middle size (AVMA) and 4 for a cat (AAHA). */
function petYears(said) {
  if (!/\b(?:human|people|person|dog|cat) years?\b/.test(said)) return null;
  const dog = /\b(?:dogs?|puppy)\b/.test(said), cat = /\b(?:cats?|kitten|kitty)\b/.test(said); if (dog === cat) return null;
  const figures = said.match(/\d+(?:\.5)?/g) ?? [], age = Number(figures[0]);
  // Her 4B: "a dog of 3 is roughly 31".
  if (!figures.length && /^(?:so |and |hey |athena )*(?:how old is (?:my|our|a|the) (?:\w+ )?(?:dog|cat|puppy|kitten)(?: \w+)? in (?:human|people|person) years|(?:how do|how does|how) (?:i |you |they )?(?:work|calculate|figure out|convert)? ?(?:dog|cat) years(?: work| to human years)?)[?. ]*$/.test(said)) return `The first year counts for 15, the second for 9, and each one after that for about ${dog ? 5 : 4}. So a ${dog ? "dog" : "cat"} of 3 is about **${dog ? 29 : 28}**, one of 7 about **${dog ? 49 : 44}**, one of 12 about **${dog ? 74 : 64}**.${dog ? " Big dogs age faster than that, and small ones slower." : ""}\n\nHow old is yours?`;
  if (figures.length !== 1 || !age || age > 30 || /\bmonths?\b|\bi(?:'m| am)\b|\bmy (?:son|daughter|kid)\b/.test(said) || !/\b(?:how|what|what's|convert)\b/.test(said)) return null;
  const each = dog ? 5 : 4, years = Math.round(age <= 1 ? age * 15 : age <= 2 ? 15 + (age - 1) * 9 : 24 + (age - 2) * each);
  return `A ${dog ? "dog" : "cat"} of ${age} is about as old as a person of **${years}**. The first year counts for 15, the second for 9, and each one after that for about ${each}.${dog && age > 5 ? " Big dogs age faster than that, and small ones slower." : ""}`;
}

// ---- Height, races ------------------------------------------------------
function height(said) {
  let m = /^(?:convert |turn |how tall is |how much is |what is )?(\d) ?(?:'|ft|foot|feet) ?(?:and )?(\d{1,2}(?:\.5)?)? ?(?:"|''|in|inch|inches)? (?:in|to|into) (cm|centimeters|centimetres|m|meters|metres)$/.exec(said);
  if (m) { const inches = Number(m[1]) * 12 + Number(m[2] ?? 0); if (Number(m[2] ?? 0) >= 12) return null; const cm = inches * 2.54; return `${m[1]} ${m[2] || m[1] === "1" ? "foot" : "feet"}${m[2] ? ` ${m[2]}` : ""} is ${/^c/.test(m[3]) ? `${neat(cm, 0)} cm, or ${neat(cm / 100)} m` : `${neat(cm / 100)} m`}.`; }
  m = /^(?:convert |turn |how tall is |how much is |what is )?(\d{2,3}|\d\.\d{1,2}) ?(cm|centimeters|centimetres|m|meters|metres) (?:in|to|into) (?:feet(?: and inches)?|foot(?: and inches)?|ft(?: and in(?:ches)?)?)$/.exec(said);
  if (!m) return null;
  const cm = Number(m[1]) * (/^c/.test(m[2]) ? 1 : 100); if (cm < 40 || cm > 280) return null;
  const inches = Math.round(cm / 2.54); return `${m[1]} ${/^c/.test(m[2]) ? "cm" : "m"} is about ${Math.trunc(inches / 12)} foot ${inches % 12}.`;
}
const RACES = [["(?:a )?(\\d{1,3}) ?k(?: run| race)?", null], ["(?:a )?half ?-?marathon", 21.0975, "A half marathon"], ["(?:a )?(?:full )?marathon", 42.195, "A marathon"]];
function race(said) {
  const m = /^how (?:many (miles|km|kilometers|kilometres) (?:is|are in|in)|(?:long|far) is) (.{2,24})$/.exec(said); if (!m) return null;
  for (const [test, fixed, name] of RACES) { const hit = new RegExp(`^${test}$`).exec(m[2]); if (!hit) continue; const km = fixed ?? Number(hit[1]); return `${name ?? `${/^8/.test(hit[1]) || /^1[18]$/.test(hit[1]) ? "An" : "A"} ${hit[1]}K`} is ${/^k/.test(m[1] ?? "") ? `${neat(km)} kilometers` : `${neat(km / 1.609344, 1)} miles${name ? `, or ${neat(km)} km` : ""}`}.`; }
  return null;
}

const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|athena)[, ]+)*(?:(?:can|could|would) you )?(?:please )?(?:(?:help me|help my \w+) (?:with|do|solve) (?:(?:my |this |these |a |some )?(?:math|maths|homework|fractions?)(?: homework| problem| question)?[:,]? ?)?|tell me |solve |calculate |work out )?/;
/** The exact answer in words, or null when Athena should answer. */
export function everydaySum(text) {
  let said = String(text ?? "").toLowerCase().replace(/[’`]/g, "'").replace(/[½⅓⅔¼¾⅕⅙⅛⅜⅝⅞]/g, (glyph, at, all) => `${/\d/.test(all[at - 1] ?? "") ? " " : ""}${GLYPHS[glyph]}`).replace(/⁄/g, "/").replace(/\s+/g, " ").trim();
  if (!said || said.length > 260 || !/\d|\b(?:cup|marathon|sticks?|half|gallon|quart|pint)\b|\b(?:dog|cat|human) years\b/.test(said)) return null;
  const whole = said.replace(/[?!.\s]+$/, "");
  said = whole.replace(LEAD, "").replace(/,? (?:please|for me)$/, "").replace(/ ?=$/, "").replace(/ is what$/, "");
  const sum = said.replace(/^(?:what(?:'?s| is) |how much is )/, "");
  return fractionSum(sum) ?? reshape(sum) ?? part(sum) ?? measure(sum) ?? weigh(said) ?? petYears(said) ?? height(sum) ?? race(said) ?? scale(whole);
}
