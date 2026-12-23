// RELIABLE-1: questions with one exact answer, worked out here and never by
// the model: the time, a date, the days until something, sums and unit
// conversions. Pure logic; every function takes `now`. Anything this file is
// not sure about returns null and goes to Athena as usual.

import { aboutApp, nextFact, nextJoke, parseFactRequest, parseJokeRequest } from "./jokes.mjs";
// The model spells letter by letter badly. These are the words people ask
// about; a near miss ("neccessary") finds the right one, any other word goes
// to Athena, because echoing a typo back would be worse.
const TRICKY = `absence accommodate accidentally achieve acknowledge acquire acquaintance address aisle amateur apparent appreciate argument assassinate beautiful because beginning believe bouquet broccoli bureaucracy business calendar camouflage cemetery changeable chauffeur colleague colonel column commitment committee conscience conscientious conscious convenient criticism definitely diarrhea dilemma disappear disappoint discipline ecstasy eighth embarrass entrepreneur environment exaggerate exhilarate existence familiar february fiery foreign fourth fulfill gauge genius government grammar grateful guarantee guard handkerchief harass height hierarchy hygiene immediately independent indispensable inoculate intelligence jewelry judgment knowledge leisure liaison library license lieutenant lightning maintenance maneuver mayonnaise medieval millennium miniature miscellaneous mischievous misspell mississippi mortgage necessary neighbor niece noticeable occasion occasionally occurred occurrence onomatopoeia parallel parliament pastime perseverance phenomenon pneumonia possession potatoes prejudice privilege pronunciation psychology publicly queue questionnaire receipt receive recommend rehearsal relevant restaurant rhythm sandwich schedule scissors seize separate sergeant silhouette sincerely supersede surprise temperature tomatoes tomorrow tongue twelfth tyranny unfortunately until vacuum vegetable villain wednesday weird wholly yacht zucchini`.split(" ");
const FIRST = new Set(TRICKY.map(word => word[0]));
function apart(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) row = row.reduce((next, up, j) => (next.push(j ? Math.min(up + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) : i), next), []);
  return row[b.length];
}
function spelling(text) {
  const said = /^(?:how (?:do|would) (?:you|i|u) spell|how(?:'s| is)|spell|what(?:'s| is) the (?:right |correct )?spelling (?:of|for))(?: out)?(?: the word)? "?([a-z'-]{4,18})"?( spelled| spelt)?$/i.exec(tidy(text));
  if (!said || /^how(?:'s| is)/i.test(tidy(text)) && !said[2] || !FIRST.has(said[1][0].toLowerCase())) return null;
  const asked = said[1].toLowerCase(), best = TRICKY.map(word => [apart(asked, word), word]).sort((a, b) => a[0] - b[0]);
  const [far, word] = best[0];
  if (far > (asked.length > 7 ? 2 : asked.length > 5 ? 1 : 0) || far && best[1][0] === far) return null;
  const name = /^(?:february|wednesday|mississippi)$/.test(word) ? word[0].toUpperCase() + word.slice(1) : word;
  return `${name[0].toUpperCase()}${name.slice(1)}: ${word.toUpperCase().replace(/[^A-Z]/g, " ").split("").join("-").replace(/- -/g, " ")}.`;
}
const LEAD = /^(?:(?:hey|hi|ok|okay)[, ]+)?(?:athena[,:]? )?(?:(?:can|could|would) you )?(?:please )?(?:tell me |quick question[:,]? )?/i;
const tidy = text => String(text ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim().replace(LEAD, "").replace(/[?.!\s]+$/, "").replace(/,? (?:please|athena|for me)$/i, "").trim();

const DAY = 86_400_000;
const dateWords = date => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(date);
const timeWords = date => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(date).replace(/\u202f/g, " ");
/** Whole calendar days, whatever the clocks do in between. */
const daysTo = (from, to) => Math.round((Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) - Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / DAY);

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const FIXED = Object.freeze({ __proto__: null, "christmas": [12, 25], "christmas day": [12, 25], "christmas eve": [12, 24], "xmas": [12, 25], "new year": [1, 1], "new years": [1, 1], "new year's": [1, 1], "new year's day": [1, 1], "new years day": [1, 1],
  "new year's eve": [12, 31], "new years eve": [12, 31], "halloween": [10, 31], "valentine's day": [2, 14], "valentines day": [2, 14], "saint patrick's day": [3, 17], "st patrick's day": [3, 17], "st. patrick's day": [3, 17], "independence day": [7, 4], "the fourth of july": [7, 4], "veterans day": [11, 11] });
/** The nth weekday of a month; the last one when nth is 0. */
function nthWeekday(year, month, weekday, nth) {
  if (!nth) { const last = new Date(year, month, 0); return new Date(year, month - 1, last.getDate() - (last.getDay() - weekday + 7) % 7); }
  const first = new Date(year, month - 1, 1);
  return new Date(year, month - 1, 1 + (weekday - first.getDay() + 7) % 7 + (nth - 1) * 7);
}
const MOVING = Object.freeze({ __proto__: null, "thanksgiving": [11, 4, 4], "mother's day": [5, 0, 2], "mothers day": [5, 0, 2], "father's day": [6, 0, 3], "fathers day": [6, 0, 3], "labor day": [9, 1, 1], "memorial day": [5, 1, 0], "martin luther king day": [1, 1, 3] });
/** The next time a named day comes round, today included, or null. */
export function nextDate(name, now) {
  // "July 4th next year", "Christmas in 2027".
  const later = /^(.{3,30}?),? (?:(next year)|(?:in |of )?(20\d\d))$/i.exec(name.trim());
  if (later && (/\d/.test(later[1]) || /^(?:christmas|halloween|thanksgiving|easter|new year|valentine|mother|father|labor|memorial|independence)/i.test(later[1]))) {
    const year = later[2] ? now.getFullYear() + 1 : Number(later[3]);
    return year < now.getFullYear() ? null : nextDate(later[1], new Date(year, 0, 1));
  }
  const said = name.toLowerCase().replace(/^(?:this |next )(?=[a-z']+ (?:day|eve)$|christmas|halloween|thanksgiving)/, ""), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const coming = make => { const date = make(now.getFullYear()); return date && date < today ? make(now.getFullYear() + 1) : date; };
  if (FIXED[said]) return coming(year => new Date(year, FIXED[said][0] - 1, FIXED[said][1]));
  if (MOVING[said]) return coming(year => nthWeekday(year, ...MOVING[said]));
  const weekday = WEEKDAYS.indexOf(said);
  if (weekday >= 0) return new Date(today.getFullYear(), today.getMonth(), today.getDate() + ((weekday - today.getDay() + 7) % 7 || 7));
  const hit = /^(?:the )?(?:([a-z]+) (\d{1,2})(?:st|nd|rd|th)?|(\d{1,2})(?:st|nd|rd|th)? (?:of )?([a-z]+))(?:,? (\d{4}))?$/.exec(said);
  const month = hit ? MONTHS.findIndex(full => full === (hit[1] ?? hit[4]) || full.slice(0, 3) === (hit[1] ?? hit[4])) : -1;
  if (month < 0) return null;
  const day = Number(hit[2] ?? hit[3]), make = year => { const date = new Date(year, month, day); return date.getMonth() === month ? date : null; };
  return hit[5] ? make(Number(hit[5])) : coming(make);
}

// Cities come from the device's own time zone list; these are the places it
// files under another name. A country with several zones is not guessed.
const ZONES = Object.freeze({ __proto__: null, "new york city": "America/New_York", nyc: "America/New_York", boston: "America/New_York", miami: "America/New_York", atlanta: "America/New_York", washington: "America/New_York", "washington dc": "America/New_York", philadelphia: "America/New_York", orlando: "America/New_York",
  dallas: "America/Chicago", houston: "America/Chicago", austin: "America/Chicago", nashville: "America/Chicago", "new orleans": "America/Chicago", minneapolis: "America/Chicago", "salt lake city": "America/Denver", california: "America/Los_Angeles", "san francisco": "America/Los_Angeles", "san diego": "America/Los_Angeles", "las vegas": "America/Los_Angeles", vegas: "America/Los_Angeles", seattle: "America/Los_Angeles", portland: "America/Los_Angeles", hawaii: "Pacific/Honolulu",
  montreal: "America/Toronto", england: "Europe/London", "the uk": "Europe/London", uk: "Europe/London", scotland: "Europe/London", ireland: "Europe/Dublin", france: "Europe/Paris", germany: "Europe/Berlin", munich: "Europe/Berlin", italy: "Europe/Rome", milan: "Europe/Rome", spain: "Europe/Madrid", barcelona: "Europe/Madrid", greece: "Europe/Athens", sweden: "Europe/Stockholm", norway: "Europe/Oslo", switzerland: "Europe/Zurich", geneva: "Europe/Zurich", netherlands: "Europe/Amsterdam", "the netherlands": "Europe/Amsterdam", poland: "Europe/Warsaw", ukraine: "Europe/Kyiv", kyiv: "Europe/Kyiv", turkey: "Europe/Istanbul",
  japan: "Asia/Tokyo", osaka: "Asia/Tokyo", china: "Asia/Shanghai", beijing: "Asia/Shanghai", india: "Asia/Kolkata", mumbai: "Asia/Kolkata", delhi: "Asia/Kolkata", "new delhi": "Asia/Kolkata", bangalore: "Asia/Kolkata", "south korea": "Asia/Seoul", korea: "Asia/Seoul", thailand: "Asia/Bangkok", vietnam: "Asia/Ho_Chi_Minh", philippines: "Asia/Manila", "the philippines": "Asia/Manila", israel: "Asia/Jerusalem", "abu dhabi": "Asia/Dubai", egypt: "Africa/Cairo", nigeria: "Africa/Lagos", kenya: "Africa/Nairobi", "south africa": "Africa/Johannesburg", "cape town": "Africa/Johannesburg", "new zealand": "Pacific/Auckland" });
let cities = null;
function zoneOf(place) {
  const said = place.toLowerCase().replace(/^in /, "");
  cities ??= new Map((Intl.supportedValuesOf?.("timeZone") ?? []).filter(zone => /^(?:Africa|America|Asia|Atlantic|Australia|Europe|Pacific)\//.test(zone)).map(zone => [zone.split("/").at(-1).replaceAll("_", " ").toLowerCase(), zone]));
  return ZONES[said] ?? cities.get(said) ?? null;
}
function timeIn(place, now) {
  const timeZone = zoneOf(place);
  if (!timeZone) return null;
  const at = options => new Intl.DateTimeFormat("en-US", { timeZone, ...options }).format(now).replace(/\u202f/g, " ");
  const name = place.replace(/^in /i, "").replace(/\b(?!of\b|the\b)[a-z]/g, letter => letter.toUpperCase()).replace(/\b(?:Uk|Nyc|Dc)\b/, word => word.toUpperCase());
  return `It is ${at({ hour: "numeric", minute: "2-digit" })} on ${at({ weekday: "long" })} in ${name}.`;
}

function clock(ask, now) {
  const away = /^(?:what time is it|what's the time|what is the time|what(?:'s| is) the (?:current |local )?time|current time|time)(?: right now| now)? in ([a-z .'-]{2,30}?)(?: (?:right )?now)?$/i.exec(ask);
  if (away) return timeIn(away[1], now);
  if (/^(?:what time is it|what's the time|what is the time|whats the time|do you (?:have|know) the time|the time|time)(?: (?:right )?now)?$/i.test(ask)) return `It is ${timeWords(now)}.`;
  if (/^(?:what day is (?:it|today)|what's (?:the date|today's date|today)|what is (?:the date|today's date|today)|what(?:'s| is) the date today|what date is it|what day of the week is it|today's date)(?: today| now)?$/i.test(ask)) return `It is ${dateWords(now)}.`;
  if (/^what year is it$/i.test(ask)) return `It is ${now.getFullYear()}.`;
  const until = /^(?:how (?:many days|long)(?: is it)?(?: (?:left|to go))? (?:until|till|til|to|before)|days (?:until|till|til)|how far away is|how far off is) (.{3,40})$/i.exec(ask), when = /^(?:what day (?:is|of the week is)|when is|when's|what date is) (.{3,40}?)(?: this year)?$/i.exec(ask);
  const name = (until ?? when)?.[1], date = name && nextDate(name, now);
  if (!date) return null;
  const left = daysTo(now, date), words = dateWords(date);
  if (left < 0) return null;
  return left === 0 ? `That is today, ${words}.` : until ? `${left} ${left === 1 ? "day" : "days"}. It falls on ${words}.` : `${words}, ${left} ${left === 1 ? "day" : "days"} from now.`;
}

// ---- Sums ------------------------------------------------------------------
const show = value => {
  if (!Number.isFinite(value) || Math.abs(value) >= 1e15) return null;
  const rounded = Number(value.toPrecision(12)), few = Number(rounded.toFixed(Math.abs(rounded) < 1 ? 6 : 4));
  return { text: few.toLocaleString("en-US", { maximumFractionDigits: 6 }), exact: few === rounded };
};
const answer = (value, said, unit = "") => { const out = show(value); return out && (value === 0 || out.text !== "0") ? `${said} is ${out.exact ? "" : "about "}${out.text}${unit}.` : null; };

/** Adds, takes away, multiplies, divides, powers and brackets. Throws on anything else. */
export function calculate(source) {
  const tokens = source.match(/\d+(?:\.\d+)?|\.\d+|[-+*/^()]|\S/g) ?? [];
  let at = 0;
  const bad = () => { throw new Error("not a sum"); };
  const base = () => {
    const token = tokens[at++];
    if (token === "(") { const value = sum(); return tokens[at++] === ")" ? value : bad(); }
    if (token === "-") return -power();
    return /^[\d.]/.test(token ?? "") ? Number(token) : bad();
  };
  const power = () => { const value = base(); if (tokens[at] !== "^") return value; at++; return value ** power(); };
  const product = () => { let value = power(); while (tokens[at] === "*" || tokens[at] === "/") value = tokens[at++] === "*" ? value * power() : value / power(); return value; };
  const sum = () => { let value = product(); while (tokens[at] === "+" || tokens[at] === "-") value = tokens[at++] === "+" ? value + product() : value - product(); return value; };
  const value = sum();
  return at === tokens.length ? value : bad();
}
const NUMBER = String.raw`[$€£]?(-?\d[\d,]*(?:\.\d+)?)`, number = text => Number(text.replaceAll(",", ""));
const ASKS = /^(?:what(?:'s| is|s)|how much is|calculate|compute|work out|solve) /i;

function sums(ask) {
  const bare = ask.replace(ASKS, "").replace(/ ?=$/, "");
  const share = new RegExp(`^(?:an? )?(\\d+(?:\\.\\d+)?) ?(?:%|percent)(?: (tip|discount))? (?:of|on|off(?: of)?) ${NUMBER}$`, "i").exec(bare);
  if (share) {
    const part = number(share[1]) / 100 * number(share[3]), whole = number(share[3]), money = /\$/.test(bare) || share[2], cash = value => (money ? "$" + value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : show(value)?.text);
    if (/ off /i.test(bare) || share[2]?.toLowerCase() === "discount") return `${share[1]}% off ${cash(whole)} is ${cash(whole - part)}. You save ${cash(part)}.`;
    if (share[2]) return `A ${share[1]}% tip on ${cash(whole)} is ${cash(part)}, so ${cash(whole + part)} in all.`;
    return `${share[1]}% of ${cash(whole)} is ${cash(part)}.`;
  }
  const bill = new RegExp(`^(?:split|divide)(?: (?:a|the|my|our|this))?(?: (?:bill|check|total|dinner|tab))?(?: of)? ${NUMBER}(?: (?:dollars?|euros?|pounds?|bucks))?(?: bill| check| total)?,? (?:(?:between|among|by|with|for|into|over)? ?(\\d{1,3}|two|three|four|five|six|seven|eight|nine|ten)(?: of us| people| persons?| friends| ways?| parts?| adults)?)(?:,? (?:with|plus|and|including|incl|adding|add)(?: an?)? (\\d{1,2}(?:\\.\\d)?) ?(?:%|percent)(?: tip)?)?$`, "i").exec(ask);
  // "Divide 126 by 5" is a sum; a bill has people, or a tip.
  if (bill && (/^split/i.test(ask) || /\b(?:between|among|us|people|persons?|friends|ways?|tip)\b/i.test(ask))) {
    const whole = number(bill[1]), people = Number(bill[2]) || ["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"].indexOf(bill[2].toLowerCase()), tip = Number(bill[3] ?? 0), all = whole * (1 + tip / 100);
    // A share is rounded up to the cent, so the bill is never short.
    const cash = value => value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), sign = /[€£]/.exec(ask)?.[0] ?? "$";
    if (people > 1) return `${tip ? `With a ${bill[3]}% tip it comes to ${sign}${cash(all)}. ` : ""}Each of the ${people} pays ${sign}${cash(Math.ceil(Number((all / people * 100).toFixed(6))) / 100)}.`;
  }
  const root = new RegExp(`^(?:the )?square root of ${NUMBER}$`, "i").exec(bare);
  if (root) return number(root[1]) < 0 ? null : answer(Math.sqrt(number(root[1])), `The square root of ${root[1]}`);
  const text = bare.toLowerCase().replaceAll(",", "").replace(/\b(?:times|multiplied by)\b|×|(?<=\d) ?x ?(?=\d)/g, "*").replace(/\b(?:divided by|over)\b|÷/g, "/").replace(/\bplus\b/g, "+").replace(/\bminus\b|−/g, "-")
    .replace(/\bto the power of\b/g, "^").replace(/ squared\b|²/g, "^2").replace(/ cubed\b|³/g, "^3").replace(/\s+/g, " ").trim();
  // A bare "555-1234" or "9/11" is a phone number or a date, not a sum.
  if (!/^[\d.+\-*/^() ]+$/.test(text) || !/\d\)* ?[-+*/^] ?[(\d.-]/.test(text) || (bare === ask && !/[*^+]| [-/] /.test(text))) return null;
  if (/^(?:9\/11|24\/7|7\/11)$/.test(text)) return null;
  try { return answer(calculate(text), text.replace(/ ?([-+*/]) ?/g, " $1 ").replaceAll("*", "×").replaceAll("/", "÷").replace(/^ - /, "-").replace(/([×÷+(^-]) - /g, "$1 -").trim()); }
  catch { return null; }
}

// ---- Units -----------------------------------------------------------------
// [kind, size in the kind's base unit, singular, plural, other spellings]
const UNITS = [
  ["length", .001, "millimeter", "millimeters", "mm"], ["length", .01, "centimeter", "centimeters", "cm"], ["length", 1, "meter", "meters", "m", "metre", "metres"], ["length", 1000, "kilometer", "kilometers", "km", "kms", "kilometre", "kilometres"],
  ["length", .0254, "inch", "inches", "in"], ["length", .3048, "foot", "feet", "ft"], ["length", .9144, "yard", "yards", "yd", "yds"], ["length", 1609.344, "mile", "miles", "mi"],
  ["weight", .001, "gram", "grams", "g"], ["weight", 1, "kilogram", "kilograms", "kg", "kgs", "kilo", "kilos"], ["weight", .45359237, "pound", "pounds", "lb", "lbs"], ["weight", .028349523125, "ounce", "ounces", "oz"], ["weight", 6.35029318, "stone", "stone"], ["weight", 907.18474, "ton", "tons"],
  // US kitchen measures.
  ["volume", .001, "milliliter", "milliliters", "ml", "millilitre", "millilitres"], ["volume", 1, "liter", "liters", "l", "litre", "litres"], ["volume", .00492892159375, "teaspoon", "teaspoons", "tsp"], ["volume", .01478676478125, "tablespoon", "tablespoons", "tbsp"],
  ["volume", .0295735295625, "fluid ounce", "fluid ounces", "fl oz"], ["volume", .2365882365, "cup", "cups"], ["volume", .473176473, "pint", "pints", "pt"], ["volume", .946352946, "quart", "quarts", "qt"], ["volume", 3.785411784, "gallon", "gallons", "gal"],
  ["time", 1, "second", "seconds", "sec", "secs"], ["time", 60, "minute", "minutes", "min", "mins"], ["time", 3600, "hour", "hours", "hr", "hrs"], ["time", 86400, "day", "days"], ["time", 604800, "week", "weeks"],
  ["speed", 1.609344, "mile an hour", "miles an hour", "mph", "miles per hour"], ["speed", 1, "kilometer an hour", "kilometers an hour", "kph", "km/h", "kmh", "kilometers per hour"],
].map(([kind, size, one, many, ...more]) => ({ kind, size, one, many, names: [one, many, ...more] }));
const unitOf = name => UNITS.find(unit => unit.names.includes(name.toLowerCase()));
const TEMPERATURE = /^(?:degrees? )?(f|fahrenheit|c|celsius|centigrade)$/i;

function units(ask) {
  const many = /^how many ([a-z ]{1,15}?) (?:are |is )?(?:there )?(?:in|per) (?:(an?|one|half an?|\d[\d,]*(?:\.\d+)?) )?([a-z ]{1,18}?)$/i.exec(ask);
  const turn = new RegExp(`^(?:convert |what(?:'s| is) |how much is )?${NUMBER} ?(?:°|degrees? )?([a-z/ ]{1,18}?) (?:to|in|into) (?:°|degrees? )?([a-z/ ]{1,18})$`, "i").exec(ask);
  if (!many && !turn) return null;
  const amount = turn ? number(turn[1]) : /^half/i.test(many[2] ?? "") ? .5 : /^\d/.test(many[2] ?? "") ? number(many[2]) : 1, from = turn ? turn[2] : many[3], to = turn ? turn[3] : many[1];
  const [hot, cold] = [TEMPERATURE.exec(from), TEMPERATURE.exec(to)];
  if (hot && cold) {
    const f = /^f/i.test(hot[1]), value = f ? (amount - 32) * 5 / 9 : amount * 9 / 5 + 32;
    return f === /^f/i.test(cold[1]) ? null : `${amount}°${f ? "F" : "C"} is ${Number(value.toFixed(1))}°${f ? "C" : "F"}.`;
  }
  let a = unitOf(from), b = unitOf(to);
  // "Ounces in a cup" means fluid ounces.
  const fluid = unit => (unit?.one === "ounce" ? unitOf("fluid ounce") : unit);
  if (a?.kind === "volume") b = fluid(b); else if (b?.kind === "volume") a = fluid(a);
  if (!a || !b || a === b || a.kind !== b.kind) return null;
  const out = amount * a.size / b.size, value = out >= 100 ? Number(out.toFixed(1)) : Number(out.toPrecision(4)), exact = Math.abs(value - out) < 1e-9 * Math.abs(out);
  const words = n => n.toLocaleString("en-US", { maximumFractionDigits: 6 });
  return `${words(amount)} ${amount === 1 ? a.one : a.many} is ${exact ? "" : "about "}${words(value)} ${value === 1 ? b.one : b.many}.`;
}

/** { answer } with the exact answer in words, or null when Athena should answer. */
export function parseQuickRequest(text, now = new Date(), before = "") {
  if (/[\n\r]/.test(String(text ?? "").trim()) || String(text ?? "").length > 120) return null;
  const ask = tidy(text);
  // "Another one", right after a joke or a fun fact.
  if (before && /^(?:(?:tell me|give me|and) )?(?:another|one more|another one|more)(?: (?:joke|fact|please))*$/i.test(ask)) text = parseJokeRequest(before) || parseFactRequest(before) ? before : text;
  if (parseJokeRequest(text)) return { answer: nextJoke(), source: "" };
  if (parseFactRequest(text)) return { answer: nextFact(), source: "" };
  const word = spelling(text);
  if (word) return { answer: word, source: "" };
  const own = aboutApp(text);
  if (own) return { answer: own, source: "" };
  const answer = ask && (clock(ask, now) ?? sums(ask) ?? units(ask));
  return answer ? { answer } : null;
}
