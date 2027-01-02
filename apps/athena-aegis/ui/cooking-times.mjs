/**
 * COOKING-TIMES-1: "how long do i cook a 14 pound turkey", "we eat at 5, when
 * do i put it in", "what temp for pork chops", "the power is out, what about the
 * food". The figures are those of the US government's charts on foodsafety.gov
 * (meat and poultry roasting, safe minimum temperatures, power outage; read
 * 2026-12-23). What the charts do not hold, such as an air fryer, is hers.
 */
import { RegExp } from "./kept-pattern.mjs";
const plain = text => String(text ?? "").replace(/[’']/g, "").toLowerCase().replace(/½/g, " 1/2").replace(/\s+/g, " ").trim();
const Q = ["", "¼", "½", "¾"];
/** 3.75 hours as "3¾". */
const quarters = hours => `${Math.floor(hours) || ""}${Q[Math.round(hours % 1 * 4)]}`;
const range = (low, high) => low === high ? `${quarters(low)} hour${low === 1 ? "" : "s"}` : `${quarters(low)} to ${quarters(high)} hours`;
const heat = f => `${f}°F (${Math.round((f - 32) * 5 / 9)}°C)`;

// [from pounds, to pounds, hours, hours stuffed]
const TURKEY = [[8, 12, [2.75, 3], [3, 3.5]], [12, 14, [3, 3.75], [3.5, 4]], [14, 18, [3.75, 4.25], [4, 4.25]], [18, 20, [4.25, 4.5], [4.25, 4.75]], [20, 24, [4.5, 5], [4.75, 5.25]]];
const BREAST = [[4, 6, [1.5, 2.25]], [6, 8, [2.25, 3.25], [3, 3.5]]], CHICKEN = [[3, 4, [1.25, 1.5]], [5, 7, [2, 2.25]]], GOOSE = [[8, 12, [2.5, 3]]];
// The chart skips from 4 to 5 pounds; a bird between them takes a time between them.
const BETWEEN = [4, 5, [1.5, 2]];
const THAW = [[4, 12, "1 to 3 days", "2 to 6 hours"], [12, 16, "3 to 4 days", "6 to 8 hours"], [16, 20, "4 to 5 days", "8 to 10 hours"], [20, 24, "5 to 6 days", "10 to 12 hours"]];
// Minutes for each pound: name, words, pounds, minutes, oven, inside.
const BY_POUND = [
  ["spiral ham", /\bspiral\b/, 7, 9, 10, 18, 325, 140, "It is cooked already, so this only warms it. Cover it with foil so it stays moist."],
  ["bone-in prime rib", /\b(?:prime rib|rib roast|standing rib)\b(?!.*\bboneless\b)/, 4, 6, 23, 25, 325, 145],
  ["boneless prime rib", /\bboneless (?:prime rib|rib roast)\b|\b(?:prime rib|rib roast)\b.*\bboneless\b/, 4, 6, 28, 33, 325, 145],
  ["pork loin roast", /\bpork (?:loin|roast)\b(?! chops?)/, 2, 5, 20, 20, 350, 145],
  ["pork butt", /\b(?:pork butt|boston butt)\b/, 3, 6, 45, 45, 350, 145],
  ["boneless leg of lamb", /\bboneless leg of lamb\b|\bleg of lamb\b.*\bboneless\b/, 4, 7, 25, 30, 325, 145],
  ["leg of lamb", /\bleg of lamb\b|\blamb leg\b/, 5, 7, 20, 25, 325, 145],
  ["duck", /\b(?:whole )?duck\b/, 4, 6, 30, 35, 350, 165],
];
// First match wins. Inside, and whether it rests three minutes.
const SAFE = [
  ["Ground poultry", /\bground (?:turkey|chicken)\b|\b(?:turkey|chicken) (?:burgers?|sausages?|meatballs)\b/, 165],
  ["Ground meat and sausage", /\b(?:ground (?:beef|meat|pork|lamb)|(?:ham)?burgers?|meat ?loaf|meatballs|sausages?|brats?|bratwurst)\b/, 160],
  ["Leftovers and casseroles", /\b(?:leftovers?|casseroles?|lasagn[ae]|stuffing)\b/, 165],
  ["A ham that was cooked when you bought it", /\b(?:spiral|precooked|pre cooked|cooked|smoked) ham\b/, 140], ["Raw ham", /\bham\b/, 145, true],
  ["Turkey", /\bturkey\b/, 165], ["Chicken", /\b(?:chicken|poultry|wings|drumsticks|duck|goose)\b/, 165],
  ["Pork chops and roasts", /\bpork\b/, 145, true], ["Venison", /\b(?:venison|deer|rabbit)\b/, 160],
  ["Lamb", /\blamb\b/, 145, true], ["Beef steaks and roasts", /\b(?:beef|steaks?|prime rib|roast)\b/, 145, true],
  ["Fish", /\b(?:fish|salmon|tuna|cod|tilapia|trout|halibut)\b/, 145], ["Quiche and egg dishes", /\b(?:quiche|frittata|egg (?:bake|dish(?:es)?))\b/, 160],
];
/** COOK-1: how hot the meat and fish of a recipe have to be inside, from the same chart. */
export function safeInside(needs) {
  const found = new Map();
  for (const need of needs) { const said = plain(need), hit = !/\b(?:broth|stock|bouillon|gravy|sauce|seasoning|fat|drippings|canned|cans? of)\b/.test(said) && SAFE.find(([, food]) => food.test(said)); if (hit) found.set(hit[0], { food: hit[0], inside: heat(hit[2]), rest: !!hit[3] }); }
  return [...found.values()];
}
const ELSEWHERE = /\b(?:air ?fry\w*|slow cook\w*|crock ?pot|instant ?pot|pressure cook\w*|grill\w*|smoker|smoke it|deep ?fr\w+|fry|fried|microwave|sous ?vide|boil\w*|convection|rotisserie|spatchcock\w*|roaster|bag|pellet|traeger|recipe|calories|buy|cost|dog|cat|soup|stew|chili|joke|story|poem|write|song)\b/;
const COOKS = /\b(?:cook\w*|roast(?:ing|ed)?|bak(?:e|ing)|in the oven|oven|put (?:it|the \w+|my \w+|a \w+|this) in|takes?|done|start(?:ing)?|warm|heat|reheat)\b/;
const SOURCE = "Times and temperatures are from foodsafety.gov.";

/** "14 pound", "14lb", "a 14 pounder" or "6 kg" in pounds, or null. */
function pounds(said) {
  const m = /\b(\d{1,2}(?:\.\d{1,2})?)(?: (?:and (?:a half|1\/2)|1\/2))? ?-?(pounds?|pounders?|lbs?|kgs?|kilos?|kilograms?)\b/.exec(said); if (!m) return null;
  const n = Number(m[1]) + (/ (?:and|1\/2)/.test(m[0]) ? 0.5 : 0);
  return { n: /^k/.test(m[2]) ? n * 2.20462 : n, words: /^k/.test(m[2]) ? `${n} kg` : `${n} pound` };
}
const row = (chart, n) => chart.find(([from, to]) => n >= from && n < to) ?? (n === chart.at(-1)[1] ? chart.at(-1) : chart === CHICKEN && n >= 4 && n < 5 ? BETWEEN : null);
/** "A 14 pound", "an 18 pound". */
const a = (words, big = true) => `${/^(?:8|11|18)(?!\d)/.test(words) ? big ? "An" : "an" : big ? "A" : "a"} ${words}`;
const clock = minutes => { const m = (minutes % 1440 + 1440) % 1440, h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
/** When they want to eat, in minutes after midnight. A bare 5 is the afternoon, a bare 11 the morning. */
function eatAt(said) {
  const m = /\b(?:eat(?:ing)?|dinner|lunch|supper|serv(?:e|ed|ing)|ready|done|table|meal)\b(?: \w+){0,3}? (?:at|by|for|around|is) (\d{1,2})(?::(\d{2}))? ?(am|pm|a\.m\.|p\.m\.|oclock)?\b/.exec(said) ?? /\b(?:at|by|for) (\d{1,2})(?::(\d{2}))? ?(am|pm)?\b(?: \w+){0,2} (?:dinner|lunch|supper|meal)\b/.exec(said);
  if (!m || Number(m[1]) > 12 || Number(m[1]) < 1 || Number(m[2] ?? 0) > 59) return null;
  const hour = Number(m[1]) % 12, late = m[3]?.startsWith("p") || !m[3]?.startsWith("a") && Number(m[1]) !== 11 && Number(m[1]) !== 10;
  return { at: (hour + (late ? 12 : 0)) * 60 + Number(m[2] ?? 0), rest: said.replace(m[0], " ") };
}
/** The figures that are left when weight and hour are taken out must be none. */
const more = said => /\d/.test(said.replace(/\b\d{1,2}(?:\.\d{1,2})?(?: (?:and (?:a half|1\/2)|1\/2))? ?-?(?:pounds?|pounders?|lbs?|kgs?|kilos?|kilograms?)\b/, " "));

function start(eat, high, birds) {
  const rest = birds ? 30 : 20, at = Math.floor((eat - high * 60 - rest) / 15) * 15;
  return `To eat at ${clock(eat)}, put it in at **${clock(at)}**. That counts the longest time, and ${rest} minutes to rest and carve.`;
}

function thaw(said, weight) {
  if (!/\bthaw\w*|\bdefrost\w*|\bfrozen\b|\bout of the freezer\b/.test(said) || !/\bturkey\b/.test(said) || !/\b(?:how long|when|how do|how to|how should|fast\w*|quick\w*|still)\b/.test(said) || more(said)) return null;
  const tail = "Keep it in its wrapper, and in the sink keep it under cold water, never warm. Cook it right away after cold water.";
  const found = weight && row(THAW, weight.n);
  if (weight && !found) return null;
  return found ? `${a(weight.words)} turkey thaws in **${found[2]}** in the refrigerator, or in **${found[3]}** in cold water that you change every 30 minutes.\n\n${tail} ${SOURCE}`
    : `How long a turkey takes to thaw, in the refrigerator or in cold water that you change every 30 minutes:\n\n${THAW.map(([from, to, cold, water]) => `- ${from} to ${to} pounds: ${cold}, or ${water} in cold water`).join("\n")}\n\n${tail} ${SOURCE}`;
}

/** Most hams are cooked when they are bought and only need warming; the label says which. */
function ham({ n, words }, eat) {
  const whole = n >= 9 && n <= 15, half = n >= 4.5 && n < 9; if (!whole && !half) return null;
  const line = (low, high) => { const time = [low, high].map(minutes => Math.ceil(n * minutes / 15) / 4); return { time, words: `**${range(...time)}** (${low} to ${high} minutes a pound)` }; };
  const cooked = whole ? line(15, 18) : line(18, 24), raw = whole ? line(18, 20) : line(22, 25);
  return `Look at the label of the ham first. For ${a(words, false)} ham with the bone in, at ${heat(325)}:\n\n- "Fully cooked" or "ready to eat": ${cooked.words}, until it is ${heat(140)} inside${eat ? `. ${start(eat.at, cooked.time[1], false).split(". That")[0]}` : ""}\n- "Cook before eating": ${raw.words}, until it is ${heat(145)} inside, then 3 minutes of rest${eat ? `. ${start(eat.at, raw.time[1], false).split(". That")[0]}` : ""}\n\nCover it with foil so it stays moist. ${SOURCE}`;
}

function roast(said, weight, eat) {
  const asks = /\b(?:how long|how many (?:hours|minutes)|what time|when (?:do|should|would|to|does|must)|time to)\b/.test(said) && (COOKS.test(said) || weight); if (!asks || /\b(?:thaw\w*|defrost\w*|freezer|keep|last|good|fridge)\b/.test(said)) return null;
  const degrees = /\b(?:at|on) (\d{3})\b(?: ?(?:degrees|f|fahrenheit))?/.exec(said), left = degrees ? said.replace(degrees[0], " ") : said; if (more(left)) return null;
  const other = oven => degrees && Number(degrees[1]) !== oven ? Number(degrees[1]) : 0;
  const chart = (name, rows, oven, tail, birds = true) => {
    const hot = other(oven); if (hot && (hot < 300 || hot > 375)) return null;
    const aside = hot ? ` The chart counts with ${oven}°F. At ${hot}°F it is done a little ${hot > oven ? "sooner" : "later"}, so go by the thermometer.` : "", end = rows.at(-1);
    const stuffed = /\bstuffed\b|\bwith stuffing\b/.test(said) && !/\b(?:un|not )stuffed\b/.test(said), over = weight && weight.n > end[1] && weight.n <= end[1] * 1.25, found = weight && (over ? end : row(rows, weight.n)); if (weight && !found || stuffed && found && !found[3]) return null;
    if (!weight) return `How long a ${name} takes at ${heat(oven)}:\n\n${rows.map(([from, to, time]) => `- ${from} to ${to} pounds: ${range(...time)}`).join("\n")}\n\n${tail}${aside} ${SOURCE}`;
    const time = stuffed ? found[3] : found[2], kind = `${stuffed ? "stuffed " : ""}${name}`;
    if (over) return `The chart ends at ${end[1]} pounds, with ${range(...time)} at ${heat(oven)}. ${a(weight.words)} ${kind} takes a little longer.${aside}\n\n${tail} ${SOURCE}`;
    return `${eat ? `${start(eat.at, time[1], birds)}\n\n` : ""}${a(weight.words)} ${kind} takes **${range(...time)}** at ${heat(oven)}${!stuffed && found[3] ? `, or ${range(...found[3])} if you stuff it` : ""}.${aside}\n\n${tail} ${SOURCE}`;
  };
  const bird = `It is done when a thermometer shows ${heat(165)} in the thickest part of the breast, the thigh and the wing${/\bstuff/.test(said) ? ", and in the middle of the stuffing" : ""}. Start checking half an hour early, and let it rest 20 minutes before you carve it.`;
  if (/\bturkey\b/.test(said) && !/\b(?:ground|burgers?|legs?|thighs?|wings?|bacon|sandwich\w*|necks?|drumsticks?|giblets)\b/.test(said)) return /\bbreast\b/.test(said) ? chart("turkey breast", BREAST, 325, `It is done when a thermometer shows ${heat(165)} in the thickest part. Let it rest 20 minutes before you slice it.`) : chart("turkey", TURKEY, 325, bird);
  if (/\bwhole chicken\b|\broast(?:ing)? (?:a |the |my )?chicken\b|\bchicken\b.*\bwhole\b/.test(said) || weight && weight.n >= 3 && /\bchicken\b/.test(said) && !/\b(?:breasts?|thighs?|wings?|legs?|nuggets|tenders|drumsticks?)\b/.test(said)) return chart("whole chicken", CHICKEN, 350, `It is done when a thermometer shows ${heat(165)} in the thickest part of the breast and the thigh. Let it rest 10 minutes before you carve it.`);
  if (/\bgoose\b/.test(said)) return chart("goose", GOOSE, 325, bird);
  if (/\bham\b/.test(said) && !/\b(?:spiral|fresh|country|canned|steaks?|sandwich\w*|slices?)\b/.test(said) && weight && !other(325)) return ham(weight, eat);
  const cut = BY_POUND.find(([, words]) => words.test(said)); if (!cut || other(cut[6])) return null;
  const [name, , from, to, low, high, oven, inside, note] = cut, each = low === high ? `${low} minutes` : `${low} to ${high} minutes`, rested = inside === 145 ? ", then rest it for at least 3 minutes" : "";
  const done = `${note ?? `It is done when a thermometer shows ${heat(inside)} in the middle, away from the bone${rested}.`}${note ? ` It is ready at ${heat(inside)} inside.` : ""}${/prime rib/.test(name) ? " Many cooks take it out earlier for a pinker middle; 145°F is what the food safety chart asks for." : ""}`;
  if (!weight) return `Count **${each} a pound** at ${heat(oven)} for a ${name}. ${done} ${SOURCE}`;
  // A little outside the chart the minutes still hold; far outside they do not.
  if (weight.n < from - 1 || weight.n > to + 2) return null;
  const hours = minutes => Math.ceil(weight.n * minutes / 15) / 4, time = [hours(low), hours(high)];
  return `${eat ? `${start(eat.at, time[1], false)}\n\n` : ""}${a(weight.words)} ${name} takes about **${range(...time)}** at ${heat(oven)}, ${each} a pound.\n\n${done} ${SOURCE}`;
}

function safe(said) {
  if (!/\b(?:temp|temps|temperature|degrees)\b|\bis \d{3} (?:ok|okay|safe|enough|hot enough|good|done|fine)\b/.test(said) || /\b(?:rare|medium|well done|room temp\w*|fridge|freezer|refrigerator|weather|outside|body|fever|candy|sugar|water|oil|bread|cake|cookies|bake[ds]? (?:at|it))\b/.test(said) || /\bpreheat|\boven (?:temp|be|on)|\bset (?:the|my) oven\b/.test(said)) return null;
  if (!/\b(?:what|whats|how hot|is|safe|should|internal|inside|supposed)\b/.test(said)) return null;
  const food = SAFE.find(([, words]) => words.test(said)); if (!food) return null;
  const asked = /\b(\d{3})(?: ?(?:degrees|f|°f?|fahrenheit))?\b/.exec(said), [name, , inside, rests] = food; if (/\d/.test(asked ? said.replace(asked[0], " ") : said)) return null;
  const rule = `${name} should reach **${heat(inside)}** inside${rests ? ", and then rest 3 minutes" : ""}.`, how = "Measure in the thickest part, not against the bone.";
  if (!asked) return `${rule} ${how} That is from the US food safety chart.`;
  const n = Number(asked[1]); if (n < 100 || n > 250) return null;
  return `${n >= inside ? "Yes, that is hot enough." : "Not yet. Cook it a little longer."} ${rule} ${how} That is from the US food safety chart.`;
}

const OFF = /\b(?:power|electricity|lights?|fridge|refrigerator|freezer)\b.{0,24}\b(?:out|off|went out|cut|died|stopped|broke|outage|failed|unplugged)\b|\bpower (?:outage|cut|failure)\b|\bno (?:power|electricity)\b|\blost power\b|\bblackout\b/;
function outage(said) {
  if (!OFF.test(said) || !/\b(?:food|fridge|refrigerator|freezer|frozen|milk|meat|eggs?|chicken|groceries|leftovers)\b/.test(said) || !/\b(?:how long|what|ok|okay|safe|still|good|bad|keep|throw|toss|eat|do|save|spoil\w*)\b/.test(said) || /\b(?:turn|switch|shut) (?:off|out)\b/.test(said)) return null;
  const m = /\b(\d{1,2}|an?|one|two|three|four|five|six|seven|eight|nine|ten|twelve) (hours?|hrs?|days?|minutes?|mins?)\b/.exec(said), number = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 }, n = m && (number[m[1]] ?? Number(m[1])) * (/^d/.test(m[2]) ? 24 : /^m/.test(m[2]) ? 1 / 60 : 1);
  const long = n ?? (/\b(?:all|over) ?(?:night|day)\b/.test(said) ? 8 : null);
  const first = long === null ? "Keep the refrigerator and the freezer closed. The refrigerator keeps food safe for about **4 hours**, a full freezer for about **48 hours**, and a half-full one for about **24 hours**."
    : long <= 4 ? "If the refrigerator stayed closed, the food in it is still safe. It keeps for about **4 hours** without power, a full freezer for about **48 hours**, a half-full one for about **24 hours**."
      : `After more than 4 hours, what spoils in the refrigerator has to go. ${long <= 24 ? "The freezer is fine if it stayed closed: about 48 hours when it is full, 24 when it is half full." : long <= 48 ? "Only a full freezer that stayed closed lasts this long." : "A freezer lasts about 48 hours at most."}`;
  const goes = "meat, fish, milk, soft cheese, eggs, leftovers and cut fruit";
  return `${first}\n\n- ${long === null ? `After 4 hours, throw out ${goes}` : long <= 4 ? `After that, throw out ${goes}` : `Throw out ${goes}`}\n- Keep butter, hard cheese, bread, whole fruit and vegetables, ketchup, mustard and jam\n- Freeze again only what still has ice crystals or is at 40°F (4°C) or colder\n\nNever taste food to find out. This is from foodsafety.gov.`;
}

const STILL = /\b(?:still|half|partly|partially|completely|totally) ?-?frozen\b|\bfrozen (?:solid|inside|in the middle)\b|\bstill (?:hard as a rock|icy|solid|ice)\b|\b(?:didnt|did not|hasnt|has not|isnt|is not|not) (?:\w+ )?(?:thaw(?:ed)?|defrost(?:ed)?)\b|\bforgot to (?:thaw|defrost|take)\b|\b(?:cook|roast|put)\b.*\bfrozen\b/;
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
/** Whole days until the meal they name, or null. */
function daysLeft(said, now) {
  if (/\b(?:today|tonight|right now|this (?:afternoon|evening)|in (?:a few|\d{1,2}) hours)\b/.test(said)) return 0;
  if (/\b(?:tomorrow|tmrw|tmr|tomorow)\b/.test(said)) return 1;
  const day = DAYS.findIndex(name => new RegExp(`\\b${name}\\b`).test(said)); if (day >= 0) return (day - now.getDay() + 7) % 7;
  if (!/\b(?:christmas|xmas)\b/.test(said)) return null;
  const left = Math.round((new Date(now.getFullYear(), 11, /\beve\b/.test(said) ? 24 : 25) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5); return left >= 0 && left < 60 ? left : null;
}
const MEAT = /\b(ham|chicken|beef|pork|roast|brisket|ribs?|steaks?|lamb|goose|duck|sausages?|bacon|meatballs|shrimp|salmon|fish|ground (?:beef|turkey|pork)|meat)\b/;
/** Any other meat. USDA, "The big thaw", read 2026-12-23: half an hour a pound in cold water, a day for 4 to 5 pounds in the refrigerator. */
function thawMeat(said, weight) {
  const what = MEAT.exec(said)?.[1]; if (!what || !weight || !/\bthaw\w*|\bdefrost\w*/.test(said) || !/\b(?:how long|when|how do|how to|time)\b/.test(said) || more(said) || weight.n > 25) return null;
  const quarter = Math.max(1, Math.ceil(weight.n * 2) / 4), days = Math.max(1, Math.ceil(weight.n / 5));
  const many = weight.words.replace(/ ?(pound|lb|kilogram|kilo|kg)$/, (all, unit) => ` ${unit}${unit.length > 2 && weight.n > 1 ? "s" : ""}`);
  return `${/^(?:ham|chicken|roast|brisket|goose|duck)$/.test(what) ? `${a(weight.words)} ${what} thaws` : `${many} of ${what} thaw`} in about **${range(quarter, quarter)}** in cold water, half an hour a pound. In the refrigerator it takes **${days === 1 ? "about a day" : `about ${days} days`}**.\n\nFor cold water: a bag that doesn't leak, all of it under water, fresh cold water every 30 minutes, and cook it right after. Never on the counter or in warm water. That is the USDA's rule.`;
}
/** "It's still frozen, Christmas is Friday": what still works, and what is too late. USDA, "Let's talk turkey", read 2026-12-23. */
function stillFrozen(said, weight, now) {
  const time = weight && row(TURKEY, weight.n), melt = weight && row(THAW, weight.n), days = daysLeft(said, now); if (weight && !melt) return null;
  const need = melt && Number(/^(\d+)/.exec(melt[2])[1]), most = melt && Number(/to (\d+)/.exec(melt[2])[1]), name = weight ? `${a(weight.words, false)} turkey` : "a turkey";
  const cold = !melt ? "" : days === null ? `- **In the refrigerator** it takes ${melt[2]}.\n` : days >= most ? `- **In the refrigerator** it takes ${melt[2]}, so there is time if it goes in now.\n` : days < need ? "" : `- **In the refrigerator** it takes ${melt[2]}. That is close, so finish it in cold water if the middle is still hard.\n`;
  const late = melt && days !== null && days < need ? ` The refrigerator would take ${melt[2]}, which is too long now.` : "";
  const water = `- **In cold water** ${name} takes ${melt ? melt[3] : "about 30 minutes for each pound"} from fully frozen, less if it is half thawed. Leave it in its wrapper, cover it with cold water in the sink, change the water every 30 minutes, and cook it right away.${late}`;
  const oven = `- **Straight into the oven, still frozen**, is safe too. It takes at least half as long again${time ? `: count about ${range(...time[2].map(hours => Math.ceil(hours * 6) / 4))} at ${heat(325)} instead of ${range(...time[2])}` : ""}. Pull out the bag of giblets with tongs once it has loosened, and leave the stuffing out.`;
  const lead = /\b(?:can|could|may|ok|okay|safe|possible)\b/.test(said) && !/\bstill\b/.test(said) ? "Yes, that works." : "You can still save it.";
  return `${lead}\n\n${cold}${water}\n${oven}\n\nEither way it is done at ${heat(165)} in the breast and the thigh. Never fry a frozen turkey: ice in hot oil throws up burning fat. Don't thaw it on the counter.`;
}
const ROAST = /\b(?:turkey|goose|whole chicken|ham|prime rib|rib roast|leg of lamb|pork (?:loin|butt))\b/;
/** "What time do i put it in" is about the bird of the messages before. */
function withBird(said, earlier) {
  const own = ROAST.test(said), weight = pounds(said); if (own && weight) return said;
  if (!own && !weight && !/\b(?:it|its|that|this|the bird|the thing|one)\b/.test(said) || /\b(?:mail|wash\w*|laundry|trash|car|garage|pool|bank|envelope|text|call|cake|pie|cookies|bread|potatoes|casserole|rolls|lasagna)\b/.test(said)) return said;
  for (const words of earlier.slice(-4).map(plain).reverse()) {
    const bird = ROAST.exec(words)?.[0], was = pounds(words); if (!bird) continue;
    if (own && !new RegExp(`\\b${ROAST.exec(said)[0]}\\b`).test(words)) return said;
    if (/\b(?:in|to|from) turkey\b/.test(words)) return said;
    return `${said}${weight || !was ? "" : ` ${was.words.replace(/pound$/, "pounds")}`}${own ? "" : ` ${/\bbreast\b/.test(words) && bird === "turkey" ? "turkey breast" : /\bspiral\b/.test(words) ? "spiral ham" : bird}`}`;
  }
  return said;
}

// Whole ones at 425 degrees: Instacart, "How long to bake sweet potatoes", and America's Test Kitchen on how hot they have to get inside. Read 2026-12-23.
const YAMS = /\bsweet potato(?:e?s)?\b|\byams?\b/, BAKES = /\b(?:bak\w+|roast\w*|oven|temp\w*|degrees)\b/;
function sweetPotatoes(said, earlier) {
  const NOT = /\b(?:casserole|pie|fries|chips|cubes?|cubed|wedges|mash\w*|soup|recipe|microwav\w*|air ?fry\w*|slow|crock|instant|boil\w*|grill\w*|slic\w+|diced|muffins?|bread|biscuits?|calories|cups?|pounds?|dog)\b/;
  const take = /\bhow long\b.{0,30}\b(?:take|need|cook)\b/.test(said) && !/\b(?:grow|keep|last|store|stay|plant|harvest|soak)\b/.test(said);
  if (YAMS.test(said) && (BAKES.test(said) || take) && !NOT.test(said) && /\b(?:how long|what|whats|how hot|which|when|time|how (?:do|to|should))\b/.test(said) && !/\d{3}/.test(said)) return `Bake them whole at **${heat(425)}**:\n\n- Small, about 4 ounces: 30 to 35 minutes\n- Medium, 5 to 8 ounces: 40 to 45 minutes\n- Large, 8 to 12 ounces: 55 to 65 minutes\n\nPrick them with a fork first and put foil under them, because they drip. They are done when a knife slides into the middle without a push. Cut in half they need about a third less time.`;
  // "And for 10?", right after that.
  const last = plain(earlier.at(-1)), more = /^(?:(?:and|n|so|ok|what about|how about|what if)[, ]+)*(?:for |its |it is |i have |theres |i need |i make |im making )?(\d{1,2}|a dozen|ten|twelve|more)(?: (?:of them|of those|potatoes|sweet potatoes|people|at once|big ones|small ones|instead))?\??$/.exec(said);
  return more && YAMS.test(last) && BAKES.test(last) && !NOT.test(last) ? `The same heat and the same time. It goes by how big each one is, not by how many there are. Leave a little space between them. A very full oven is slower, so push a knife into the biggest one before you take them all out.` : null;
}

/** The whole answer, or null when this is something else. */
export function cookingTimes(text, earlier = [], now = new Date()) {
  const alone = plain(text); if (alone.length > 220 || /\n/.test(String(text ?? "").trim())) return null;
  const power = outage(alone) ?? sweetPotatoes(alone, earlier); if (power) return power;
  const about = STILL.test(alone) || /\b(?:put (?:it|the \w+) in|cook\w*|roast\w*|oven|thaw\w*|defrost\w*|out of the freezer|(?:is|be|get) (?:it )?(?:done|ready)|carve)\b/.test(alone) || /^(?:so |and |ok )?how long (?:does|will|do|would) (?:it|that|this|i)\b.{0,12}$/.test(alone.replace(/\?/g, "")), said = about ? withBird(alone, earlier) : alone;
  if (ELSEWHERE.test(said) || /\b(?:in|to|from|visit\w*) turkey\b|\b(?:istanbul|flights?|fly|visa)\b/.test(said)) return null;
  const weight = pounds(said), eat = eatAt(said), left = eat ? eat.rest : said;
  if (/\bturkey\b/.test(said) && STILL.test(said) && !/\b(?:breast|burgers?|ground|sandwich\w*|dinner box|meal)\b/.test(said)) { const saved = stillFrozen(said, weight, now); if (saved) return saved; }
  const told = thaw(left, weight) ?? thawMeat(left, weight) ?? roast(eat ? `${left} ` : said, weight, eat), time = eat && weight && /\bturkey\b/.test(said) && !/\bbreast\b/.test(said) && row(TURKEY, weight.n);
  // "It's still frozen" came just before "what time do i put it in".
  if (told && time && earlier.slice(-3).some(words => STILL.test(plain(words)) && !/\bpipes?\b/.test(plain(words)))) return `${told}\n\n**If it is still frozen when it goes in**, count at least half as long again and start at ${clock(Math.floor((eat.at - time[2][1] * 90 - 30) / 15) * 15)}.`;
  return told ?? safe(said);
}
