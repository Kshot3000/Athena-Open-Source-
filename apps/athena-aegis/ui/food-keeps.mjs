/**
 * FOOD-KEEPS-1: "chicken was in the fridge 5 days raw, still ok?" The small
 * model weighed both sides and never said "throw it away". The times are those
 * of the US government's cold food chart (foodsafety.gov), and the rule for
 * food left out is the USDA's: two hours, one on a hot day.
 *
 * LEFTOVERS-WARM-1 (2026-12-23): "left the ham out all night" has no
 * question in it and got no answer, "can i leave the ham out overnight"
 * asks about tonight, and "how do i reheat mashed potatoes" went to the
 * model. A party's food: fda.gov, "Serving Safe Buffets" (content current
 * 2024-03-05). Reheating: fsis.usda.gov, "Leftovers and Food Safety", and
 * for the slow cooker Clemson's fact sheet 3585, which cites the same
 * office. All read 2026-12-23. How each dish stays good is kitchen practice.
 *
 * A baby's milk has its own times, and the two-hour rule threw away good
 * breast milk: cdc.gov, "Breast Milk Storage and Preparation" (updated
 * 2026-08-14) and "Infant Formula Preparation and Storage" (2026-05-14),
 * read 2026-12-23.
 */
import { RegExp } from "./kept-pattern.mjs";
const DAYS = (low, high) => ({ low, high, unit: "days" }), WEEKS = (low, high) => ({ low: low * 7, high: high * 7, unit: "weeks" });
const MEAT = "(?:chicken|turkey|poultry|duck)", RED = "(?:beef|steaks?|pork|pork chops?|chops|lamb|veal|roasts?)";
// First match wins, so the narrow ones come first. `cooked` says whether it
// matters if it is raw: where it does and nobody says, both are told.
const FOODS = [
  ["hard-boiled eggs", /\b(?:hard[- ]?(?:boiled|cooked)|boiled) eggs?\b/, WEEKS(1, 1), "are"],
  ["an egg, chicken, tuna or pasta salad", /\b(?:egg|chicken|ham|tuna|macaroni|pasta|potato) salad\b/, DAYS(3, 4), "keeps"],
  ["eggnog from the shop, once it is open,", /\begg ?nog\b/, DAYS(3, 5), "keeps"],
  ["raw eggs in the shell", /\beggs?\b(?! ?(?:rolls?|nog|noodles?|plants?)\b)/, WEEKS(3, 5), "are"],
  ["raw sausage", /\braw sausages?\b|\buncooked sausages?\b/, DAYS(1, 2), "raw"],
  ["bacon", /\bbacon\b/, DAYS(7, 7), "raw"],
  ["hot dogs from an open pack", /\bhot ?dogs?\b/, DAYS(7, 7), "are"],
  ["sliced lunch meat from an open pack", /\b(?:lunch ?meat|deli (?:meat|turkey|ham|chicken|beef)|cold cuts|sliced (?:ham|turkey))\b/, DAYS(3, 5), "keeps"],
  ["ground meat", /\b(?:ground|minced?) (?:beef|meat|pork|turkey|chicken|lamb)\b|\b(?:hamburger|burger) (?:meat|patties)\b|\bmince\b/, DAYS(1, 2), "either"],
  ["chicken", new RegExp(`\\b${MEAT}\\b`), DAYS(1, 2), "either"],
  ["meat", new RegExp(`\\b${RED}\\b`), DAYS(3, 5), "either"],
  ["shrimp", /\b(?:shrimps?|prawns?)\b/, DAYS(3, 5), "either"],
  ["fish", /\b(?:fish|salmon|tuna|cod|tilapia|trout|halibut)\b/, DAYS(1, 3), "either"],
  ["cooked ham", /\bham\b/, DAYS(3, 5), "keeps"],
  ["soup or stew", /\b(?:soup|stew|chili|broth|curry)\b/, DAYS(3, 4), "keeps"],
  ["leftovers", /\b(?:leftovers?|left ?over \w+|pizza|(?:cooked |fried )?rice|(?:cooked )?pasta|spaghetti|lasagn[ae]|casserole|mac and cheese|takeout|chinese food|meat ?loaf|meatballs|gravy|(?:mashed|cooked|baked) potatoes|stuffing|egg ?rolls?|cooked \w+)\b/, DAYS(3, 4), "are"],
];
const COOKED = /\b(?:cooked|leftovers?|left ?over|fried|roasted?|grilled|baked|rotisserie|smoked|bbq|barbecued?|nuggets|from (?:dinner|lunch|last night|sunday|monday|tuesday|wednesday|thursday|friday|saturday))\b/, RAW = /\b(?:raw|uncooked|not cooked|fresh|thawed|defrosted)\b/;
const NUMBER = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, couple: 2, few: 3 };
const amount = word => NUMBER[word] ?? Number(word);
const WORD = "(\\d{1,3}(?:\\.\\d)?|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|(?:a )?(?:couple|few)(?: of)?)";
const ASKS = /\b(?:freeze|still|ok|okay|safe|good|bad|spoiled|spoilt|gone off|eat|use|cook|toss|throw|keeps?|lasts?|how long|expire[ds]?|fine)\b/;
const FRIDGE = /\b(?:fridge|refrigerator|refrigerated|ice ?box)\b/, FREEZER = /\b(?:freezer|frozen|freeze)\b/;
const OUT = /\bhow long can\b.{0,30}\b(?:sit|stay|be|stand|left|leave)\b.{0,16}\b(?:out|on the (?:counter|table))\b|\b(?:ok|okay|safe) to leave\b.{0,24}\bout\b|\b(?:left|leave|sat|sit|sitting|been|was|were|forgot) (?:\w+ ){0,5}?(?:out(?!side the box| of)|on the (?:counter|table|stove)|in (?:the|my) (?:car|trunk|sink|bag)|at room temp\w*|unrefrigerated)\b|\b(?:on the counter|at room temp\w*) (?:all|over|for)\b/;
const PERISHES = /\b(?:milk|cream|yogh?urt|cheese|butter|mayo\w*)\b/;
const BABY = /\b(?:breast ?milk|(?:pumped|expressed) milk|(?:baby|infant) formula|formula|similac|enfamil|babys? bottles?|bottles? of (?:formula|milk))\b|\bbab(?:y|ies)\b.{0,40}\bbottles?\b|\bbottles?\b.{0,40}\bbab(?:y|ies)\b/;
// "How long can food sit out at a party" names no dish.
const ANY_FOOD = /\b(?:food|buffet|appetizers|snacks|dips?|meat|sandwich(?:es)?|dinner|lunch|supper|meal|take ?out)\b/;
// Said without a question: "soup sat out for 4 hours".
const STOOD = /\b(?:over ?night|all (?:night|day)|(?:\d{1,2}|an?|two|three|four|five|six|seven|eight|nine|ten|twelve|(?:a )?(?:couple|few)(?: of)?) hours?|for hours|since (?:last night|yesterday|this morning|lunch|dinner))\b/;
// About tonight, not about what happened.
const AHEAD = /\b(?:can|could|may|should) (?:i|we|you)\b|\b(?:ok|okay|safe|fine|bad) to (?:leave|let)\b|\bhow long can\b/, HAPPENED = /\b(?:left|sat|been|was|were|forgot|stood)\b/;
const PARTY = /\b(?:party|parties|buffet|guests|potluck|picnic|cookout|bbq|barbecue|christmas|thanksgiving|new years?|open house|game day|tailgate)\b/;
// Already eaten is a question about a body, and these are about shopping or a recipe.
const OTHER = /\b(?:ate|eaten|vomit\w*|throwing up|threw up|stomach|sick|recipe|recipes|dog|cat|puppy|buy|price|calories|protein|thaw|defrost|marinat\w*|degrees|temperature should|oven|to put)\b/;

const plain = text => String(text ?? "").replace(/[’']/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const days = n => n === 1 ? "1 day" : `${n} days`;
function time(t) { const [low, high] = t.unit === "weeks" ? [t.low / 7, t.high / 7] : [t.low, t.high]; return low === high ? low === 1 ? `1 ${t.unit.slice(0, -1)}` : `${low} ${t.unit}` : `${low} to ${high} ${t.unit}`; }
const WEEK = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
/** How many days it has been there, or null. */
function kept(said, now) {
  let m = new RegExp(`\\b${WORD} (day|week|month)s?\\b`).exec(said);
  if (m) return amount(m[1].replace(/^a (?=couple|few)/, "").replace(/ of$/, "")) * { day: 1, week: 7, month: 30 }[m[2]];
  if (/\byesterday\b|\blast night\b/.test(said)) return 1;
  m = new RegExp(`\\b(?:from|since|on|last) (${WEEK.join("|")})\\b`).exec(said);
  if (m) return (now.getDay() - WEEK.indexOf(m[1]) + 7) % 7 || 7;
  return null;
}
/** "Can you freeze leftover ham": from the same chart, where the months are for the taste. */
function freezes(food, cooked = false) {
  if (cooked && ["chicken", "meat", "fish", "shrimp"].includes(food)) food = "leftovers";
  if (/salad|hard-boiled/.test(food)) return `Better not: ${food} do${/eggs/.test(food) ? "" : "es"} not freeze well. That is from the US food safety chart.`;
  // Raw and cooked have times of their own, and raw meat is frozen the day it is bought, not after cooling.
  const raw = { chicken: "Raw, a whole one is at its best for a year and pieces for 9 months", meat: "Raw steaks, chops and roasts are at their best for 4 to 12 months", fish: "Raw, a fatty fish such as salmon or tuna is at its best for 2 to 3 months and a lean one such as cod for 6 to 8 months", shrimp: "Raw, they are at their best for 6 to 18 months" }[food];
  if (raw) return `Yes. ${raw}, and frozen at 0°F (-18°C) ${food === "shrimp" || food === "meat" ? "they stay" : "it stays"} safe after that too.${food === "chicken" || food === "meat" ? " Cooked: 2 to 6 months." : ""}\n1. Into the freezer while it is fresh, within a day or two of buying it\n2. Wrap it tightly or press the air out of the bag, and write the date on it\n3. Thaw it in the fridge, not on the counter\n\nThe months are from the US food safety chart.`;
  const months = { "raw eggs in the shell": "", "eggnog from the shop, once it is open,": "6 months", "cooked ham": "1 to 2 months", "soup or stew": "2 to 3 months", leftovers: "2 to 6 months", bacon: "1 month", "ground meat": "3 to 4 months", "hot dogs from an open pack": "1 to 2 months", "sliced lunch meat from an open pack": "1 to 2 months", "raw sausage": "1 to 2 months" }[food];
  if (months === "") return "Yes, but not in the shell. Beat them first, then freeze them, up to a year. That is from the US food safety chart.";
  return months ? `Yes. It tastes best within **${months}**, and frozen at 0°F (-18°C) it stays safe after that too.\n1. Let it cool, but freeze it within two hours of cooking\n2. Small flat portions in freezer bags, with the air pressed out. Write the date on them\n3. Thaw it in the fridge overnight, then heat it until it steams all through\n\nThe months are from the US food safety chart.` : null;
}
const WHERE = "That is from the US food safety chart, for a fridge at 40°F (4°C) or colder.";
const WHY = "Bad germs can be there when it still smells and looks fine, and cooking does not always make it safe.";
/** The whole answer, or null when this is something else. */
export function foodKeeps(text, now = new Date()) {
  const said = plain(text);
  if (said.length > 200 || OTHER.test(said) || BABY.test(said)) return null;
  const out = OUT.test(said) && !/\b(?:santa|reindeers?|elf|elves|birds?|squirrels?|deer|raccoons?|strays?|easter bunny|tooth fairy)\b/.test(said), ahead = out && AHEAD.test(said) && !HAPPENED.test(said);
  if (!ASKS.test(said) && !(out && (STOOD.test(said) || ahead))) return null;
  // "How do I boil eggs and how long do they keep" is no question about raw ones.
  const food = FOODS.find(([, words]) => words.test(/\b(?:boil|boiled|boiling)\b.{0,16}\beggs?\b/.test(said) ? said.replace(/\beggs?\b/, "boiled eggs") : said));
  if (out && (food || PERISHES.test(said) || ANY_FOOD.test(said))) {
    const hours = new RegExp(`\\b${WORD} hours?\\b`).exec(said), n = hours ? amount(hours[1].replace(/^a (?=couple|few)/, "").replace(/ of$/, "")) : /\bminutes?\b|\bhalf an hour\b/.test(said) ? 0.5 : /\b(?:over ?night|all (?:night|day)|last night|yesterday|since|days?)\b/.test(said) ? 12 : null;
    // Shell eggs keep on a counter in many countries.
    if (food && /^raw eggs/.test(food[0]) || /\b(?:butter|cheese)\b/.test(said) && !food) return null;
    const rule = "Food that spoils may stand out for two hours at most, and only one hour when it is over 90°F (32°C). That is the US food safety rule.";
    if (ahead) {
      const party = PARTY.test(said) ? "\n\nFor a party that lasts longer:\n1. Keep hot dishes hot, at 140°F (60°C) or more: in a slow cooker or on a warming tray, and the ones waiting in the oven at 200 to 250°F (95 to 120°C)\n2. Set cold dishes on ice\n3. Put out small platters and bring full ones from the fridge, instead of topping up a dish that has stood out" : "";
      if (n === null) return `No more than two hours, and only one hour when it is over 90°F (32°C). After that, throw away what spoils. That is the US food safety rule.${party}`;
      return n > 2 ? `No. Put it in the fridge within two hours. ${rule}${party}` : `Yes, that is fine${n > 1 ? " if the room is not hot" : ""}. ${rule}`;
    }
    if (n === null) return `If it was longer than two hours, throw it away. ${rule}`;
    if (n > 2 && !food && !PERISHES.test(said)) return `If it is something that spoils, such as meat, fish, eggs, milk, cooked dishes or cut fruit, throw it away. ${rule} Warming it up again does not always make it safe. Bread, crackers, chips, cookies and whole fruit are fine.`;
    return n > 2 ? `Throw it away. ${rule} Warming it up again does not always make it safe.` : n > 1 ? `It should be fine if the room was not hot. Put it in the fridge now. ${rule}` : `It should be fine. Put it in the fridge now. ${rule}`;
  }
  if (!food) return null;
  if (FREEZER.test(said) && !FRIDGE.test(said)) {
    if (/\bcan (?:i|you|we) freeze\b|\b(?:ok|okay|safe) to freeze\b/.test(said)) return freezes(food[0], COOKED.test(said) && !RAW.test(said));
    return /\b(?:still|ok|okay|safe|good|bad|how long|lasts?|keeps?)\b/.test(said) && !/\bthaw|refreeze|again\b/.test(said) ? `Food that stayed frozen the whole time, at 0°F (-18°C), stays safe. Only the taste and texture get worse over the months. That is from the US food safety chart.` : null;
  }
  // "How long is leftover turkey good for" and "is 5 day old chicken still good" mean the fridge.
  if (!FRIDGE.test(said) && !/\bhow (?:long|many days)\b.{0,50}\b(?:good|lasts?|keeps?|ok|okay|safe|before (?:it|they) (?:goes?|go|spoils?))\b(?! (?:at|with|to))|\b\w+ days? old\b|\bafter (?:\d{1,2}|an?|two|three|four|five|six|seven|eight|nine|ten) (?:days?|weeks?)\b/.test(said) || /\b(?:counter|pantry|shelf|sun|cooked? (?:it|them)|cook|fresh|battery|farm)\b/.test(said) && !FRIDGE.test(said)) return null;
  const [group, words, limit, kind] = food, name = group === "chicken" ? words.exec(said)[0] : group, been = kept(said, now), cooked = COOKED.test(said), raw = RAW.test(said), after = DAYS(3, 4);
  const Name = name[0].toUpperCase() + name.slice(1), verb = kind === "are" ? "keep" : "keeps";
  if (kind === "either" && !cooked && !raw) {
    if (been === null) return `In the fridge, raw ${name} keeps ${time(limit)} and cooked ${name} ${time(after)}. ${WHERE}`;
    if (been > Math.max(limit.high, after.high)) return `Throw it away. Raw ${name} keeps ${time(limit)} in the fridge and cooked ${name} ${time(after)}, and yours has been there ${days(been)}. ${WHY} ${WHERE}`;
    if (been <= Math.min(limit.high, after.high)) return `It should still be fine if it was in the fridge the whole time. Raw ${name} keeps ${time(limit)} there and cooked ${name} ${time(after)}. Use it today, and throw it away if it smells sour or feels slimy. ${WHERE}`;
    const [old, fine] = limit.high < after.high ? ["raw", "cooked"] : ["cooked", "raw"];
    return `If it is ${old}, throw it away. If it is ${fine}, it should still be fine today. In the fridge, raw ${name} keeps ${time(limit)} and cooked ${name} ${time(after)}. ${WHERE}`;
  }
  const lasts = kind === "either" && cooked && !raw ? after : limit, what = kind === "either" ? `${cooked && !raw ? "Cooked" : "Raw"} ${name}` : Name;
  if (been === null) return `${what} ${verb} ${time(lasts)} in the fridge. ${WHERE}`;
  if (been > lasts.high) return `Throw it away. ${what} ${verb} ${time(lasts)} in the fridge, and yours ${kind === "are" ? "have" : "has"} been there ${days(been)}. ${WHY} ${WHERE}`;
  return `${kind === "are" ? "They" : "It"} should still be fine if ${kind === "are" ? "they were" : "it was"} in the fridge the whole time. ${what} ${verb} ${time(lasts)} there.${been >= lasts.low ? " Use it today, and throw it away if it smells sour or feels slimy." : ""} ${WHERE}`;
}

// Raw dough: cdc.gov, "Raw Flour and Dough", and its signs of food poisoning, read 2026-12-23.
const DOUGH = /\b(?:(?:raw|uncooked|unbaked) (?:\w+ ){0,2}(?:dough|batter|flour)|(?:cookie|cake|brownie|pizza|bread) (?:dough|batter))\b/;
/** "Is it bad to eat raw cookie dough", "my son ate raw cookie dough is he ok". */
export function rawDough(text) {
  const said = plain(text).replace(/[?!. ]+$/, ""); if (said.length > 140 || !DOUGH.test(said) || !/\b(?:eat|eating|ate|eaten|lick\w*|tast\w*)\b/.test(said) || /\b(?:dog|cat|puppy|ice cream|recipe|edible|make)\b/.test(said)) return null;
  const look = "See a doctor for bloody diarrhea, a fever over 102 °F (39 °C), throwing up so often that nothing stays down, diarrhea for more than 3 days, or signs of drying out: hardly peeing, a dry mouth, dizzy when standing up. Go sooner with a small child, someone pregnant, or someone with a weak immune system.";
  return /\b(?:ate|eaten|licked|tasted|had)\b/.test(said) && !/\b(?:can|bad to|safe to|ok to|should)\b/.test(said) ? `Most likely nothing happens. A little raw dough makes few people sick, but raw flour and raw eggs can carry germs, so watch for a few days. It can start within hours, or up to about 6 days later.\n\n${look}` : `Better not, not even a taste. Raw flour and raw eggs can both carry germs that make people really sick, small children most of all. Dough sold as safe to eat raw is fine: its flour was heated and it has no raw egg.`;
}

// Baked things, from North Dakota State, Clemson and Maine Extension, read 2026-12-23.
const BAKED = [
  [/\b(?:pumpkin|pecan|sweet potato|custard|cream|coconut cream|key lime|lemon meringue|quiche|cheese ?cake)\b/, /\b(?:pies?|cheese ?cakes?|quiche|tarts?)\b/, "It belongs in the fridge once it has cooled, because of the eggs and milk in it, and keeps **3 to 4 days** there. If it stood out for more than two hours, throw it away."],
  [/\b(?:pies?|cobblers?|tarts?)\b/, /\b(?:apple|cherry|blueberry|berry|peach|fruit|pies?|cobblers?)\b/, "A fruit pie keeps **1 to 2 days** on the counter, covered, and after that up to a week in the fridge. A pie with eggs or milk in it, like pumpkin, pecan or cream pie, goes in the fridge at once and keeps 3 to 4 days."],
  [/\bcookies?\b|\bgingerbread\b/, /./, "In a tin or box that closes tightly, most cookies keep **2 to 3 weeks** at room temperature, and taste best in the first days. Frozen, they keep for months. Cookies with cream cheese, custard or fresh cream go in the fridge.\n\nKeep soft and crisp ones apart, or the crisp ones go soft. A slice of bread in the tin keeps soft ones soft."],
  [/\b(?:cakes?|cupcakes?|brownies|muffins?)\b/, /./, "Covered on the counter, most cakes keep **3 to 7 days**; one with a lot of fruit in it only about 2. With cream cheese, whipped cream or custard, keep it in the fridge. Frozen and without frosting it keeps for months."],
  [/\bbread\b|\brolls\b/, /./, "On the counter, well wrapped, bread keeps about **3 to 7 days**, homemade bread the shorter time. The fridge makes it stale sooner. The freezer keeps it for about 3 months: slice it first, and toast it straight from there. With mold on it, throw the whole loaf away."],
];
/** "How long do cookies stay fresh", "does pumpkin pie need to be in the fridge". */
export function bakedKeeps(text) {
  const said = plain(text).replace(/[?!. ]+$/, "");
  if (said.length > 120 || /\b(?:bak(?:e|ing)|cook|oven|browser|cache|website|computer|ate|dog|cat|recipe|mix|dough|batter|buy|calories|rise|proof|fry|warm|reheat|thaw|santa|eat a day|movies?|films?|songs?|albums?|games?|egg rolls?)\b/.test(said)) return null;
  if (!/\bhow long\b.{0,60}\b(?:last|lasts|keep|keeps|stay|stays|good|fresh|sit out|store|stored)\b|\b(?:need|needs|have|has|go|goes|should|does|do)\b.{0,50}\b(?:fridge|refrigerat\w*)\b|\b(?:still (?:good|ok|okay|safe)|go(?:es)? bad|get stale)\b|\bhow (?:do|should) i (?:store|keep)\b|\b(?:can|should) i leave\b.{0,40}\bout\b|\bleft\b.{0,30}\bout\b/.test(said)) return null;
  return BAKED.find(([what, also]) => what.test(said) && also.test(said))?.[2] ?? null;
}

const HOT = "Leftovers are safe when they are hot all the way through: 165°F (74°C) on a food thermometer. That is the US food safety rule.";
// First match wins. [the dish, how, whether the rule above belongs under it]
const WARM = [
  [/\b(?:gravy|soups?|stews?|chili|chowder|broth|sauces?|curry)\b/, "In a pot on the stove, stirring, until it **boils**. Whisk in a little broth or water if it got thick. In the microwave: covered, stirred every minute, until it bubbles all through.", true],
  [/\b(?:mashed|creamed|whipped) potato(?:es)?\b|\bmash\b/, "Mashed potatoes dry out, so give them back some liquid.\n1. Stir in a splash of milk and a little butter\n2. Oven: in a covered dish at 350°F (175°C) for about 20 to 30 minutes, stirred once. Stove: in a pot on low heat, stirring often\n3. Microwave: covered, a minute at a time, stirred in between", true],
  [/\b(?:stuffing|dressing)\b/, "1. Put it in a baking dish and sprinkle a few spoonfuls of broth over it\n2. Cover it with foil and heat it at 350°F (175°C) for about 20 to 30 minutes\n3. Take the foil off for the last 5 minutes if you want the top crisp", true],
  [/\b(?:mac(?:aroni)? (?:and|n|&) cheese|mac ?n ?cheese)\b/, "1. Stir in a splash of milk, about a spoonful for each cup\n2. Oven: covered with foil at 350°F (175°C) for about 20 minutes. Stove: on low heat, stirring\n3. Microwave: covered, a minute at a time, stirred in between", true],
  [/\b(?:fried chicken|chicken (?:tenders|nuggets|wings)|wings|french fries|fries|onion rings|egg ?rolls?|tater tots)\b/, "In the oven or an air fryer at 375 to 400°F (190 to 200°C), spread out on a rack or tray, until hot and crisp again: a few minutes for fries, about 15 for pieces of chicken. The microwave makes them soggy.", true],
  [/\b(?:pizza)\b/, "In a dry pan on medium heat with a lid on, for a few minutes: the bottom gets crisp and the cheese melts. Or on a tray in the oven at 375°F (190°C) for about 10 minutes. The microwave makes the crust chewy.", true],
  [/\b(?:prime rib|roast beef|beef roast|steaks?|brisket|tenderloin|pot roast)\b/, "Heated all the way through, to the 165°F (74°C) of the US food safety rule, it turns grey and dry. So many eat leftover roast beef cold, in sandwiches. That is safe when it went into the fridge within two hours.\n\nTo serve it warm, heat the slices in gravy or broth in a pan until the gravy bubbles.", false],
  [/\b(?:turkey|chicken|duck|goose)\b/, "1. Slice it, and lay the slices in a baking dish\n2. Pour a few spoonfuls of broth or gravy over them\n3. Cover the dish tightly with foil and heat it at 325°F (165°C) for about 20 to 30 minutes\n\nIn the microwave: covered, with a spoonful of broth, a minute at a time.", true],
  [/\bham\b/, "1. Slice what you need and lay it in a baking dish with a few spoonfuls of water or broth\n2. Cover it tightly with foil and heat it at 325°F (165°C) until hot, about 10 minutes for slices\n\nA slice also warms well in a pan, a minute or two on each side.", true],
  [/\b(?:casseroles?|lasagn[ae]|enchiladas?|pot ?pie|shepherds pie|green beans?|sweet potato(?:es)?|yams|scalloped potatoes|au gratin|vegetables|veggies|brussels sprouts|carrots|corn)\b/, "Covered with foil in the oven at 350°F (175°C), about 20 to 30 minutes for a full dish and less for a little. Take the foil off at the end for a crisp top. One portion: covered in the microwave, a minute at a time.", true],
  [/\b(?:(?:baked|roast(?:ed)?) potato(?:es)?|potatoes)\b/, "In the oven at 400°F (200°C) for 10 to 15 minutes, so the outside gets crisp again. The microwave is quicker and makes them soft.", true],
  [/\brice\b/, "With a spoonful of water for each cup, covered, in the microwave or in a pot on low heat, until it steams all through. Stir it once on the way.", true],
  [/\b(?:pasta|spaghetti|noodles)\b/, "With sauce: in a pan on low heat with a splash of water, stirring. Plain: half a minute in boiling water. In the microwave: covered, with a spoonful of water, a minute at a time.", true],
  [/\b(?:rolls?|buns?|biscuits?|bread|corn ?bread|croissants?)\b/, "Wrap them in foil and warm them in the oven at 350°F (175°C) for about 10 minutes. In the microwave only 10 to 15 seconds, wrapped in a damp paper towel, or they get tough.", false],
  [/\b(?:pies?|cobblers?)\b/, "A fruit pie: in the oven at 350°F (175°C), about 10 minutes for a slice and 15 to 20 for a whole pie, with foil over the edge if it gets dark. Pumpkin, pecan and cream pies are best cold or at room temperature.", false],
  [/\b(?:leftovers?|food|dinner|meal|plate)\b/, "Cover it, so that it stays moist and heats all the way through. In the microwave, stir or turn it halfway, add a spoonful of water if it looks dry, and let it stand a minute. Gravy, soup and sauce should boil.", true],
];
const REHEAT = /\b(?:re-?heat(?:ing|ed)?|re-?warm(?:ing)?|warm(?:ing)? (?:\w+ ){0,4}?(?:up|over)|warm up|heat(?:ing)? (?:\w+ ){0,4}?up|heat up)\b/;
const SLOW = /\b(?:slow ?cookers?|crock ?-?pots?)\b/;
/** "How do i reheat mashed potatoes", "can i warm the ham up in the crock pot". */
export function reheats(text) {
  const said = plain(text).replace(/[?!. ]+$/, "");
  if (said.length > 120 || !REHEAT.test(said) || !/\b(?:how|can|could|should|may|best|whats?|is it|ok|okay|safe|way to|need to|want to|tips?|help)\b|^(?:re-?heat|re-?warm|warm|heat)/.test(said) || /\b(?:pre-?heat\w*|house|room|car|engine|pool|coffee|tea|baby|bottle|formula|breast ?milk|milk|dog|cat|ate|sick|stomach|twice|times|again|recipe|heating pad|water heater|hands|feet|voice)\b/.test(said)) return null;
  const dish = WARM.find(([words]) => words.test(said)); if (!dish) return null;
  if (SLOW.test(said)) return `Better not from cold: a slow cooker warms food too slowly. Heat it first on the stove, in the oven or in the microwave until it steams, 165°F (74°C). Then the slow cooker, already hot, keeps it warm for serving, at 140°F (60°C) or more. That is the US food safety advice.`;
  return dish[2] ? `${dish[1]}\n\n${HOT}` : dish[1];
}

const CDC = "That is from the CDC.";
const BREAST = `Freshly pumped breast milk keeps:\n- up to **4 hours** on the counter, at 77°F (25°C) or cooler\n- up to **4 days** in the fridge\n- about 6 months in the freezer at its best, and up to 12 months\n\nThawed milk: use it within 24 hours from the fridge, and within 2 hours once it is warm or at room temperature. Never freeze it again. What is left in the bottle after a feeding: use it within 2 hours, then throw it away.\n\n${CDC}`;
const FORMULA = `Formula that is mixed:\n- use it within **2 hours** of mixing, and within **1 hour** once the baby has started the bottle\n- or put it in the fridge right after mixing and use it within 24 hours\n- throw away what is left in the bottle after a feeding\n\n${CDC}`;
const HOW_WARM = "hold the closed bottle under warm running water, or set it in a bowl of warm water for a few minutes. Then test a few drops on your wrist: warm, not hot.";
const NO_MICROWAVE = "it heats unevenly, and hot spots can burn a baby's mouth.";
/** "Breast milk sat out for 3 hours", "how long is formula good for", "can i microwave a bottle". */
export function babyMilk(text) {
  const said = plain(text).replace(/[?!. ]+$/, "");
  if (said.length > 160 || !BABY.test(said) || /\b(?:vomit\w*|throw(?:ing|s)? up|threw up|spit(?:ting|s)? up|diarrhea|fever|sick|rash|allerg\w*|constipat\w*|gas|gassy|colic|recall\w*|shortage|buy|price|cost|brand|best|switch\w*|ounces|oz|how much|how many|how often|supply|pump(?:ing)? (?:more|schedule)|alcohol|wine|beer|medicine|ibuprofen|tylenol|coffee|caffeine|recipe|bath|soap|lotion|cow|dog|cat|kitten|puppy|formula (?:one|1|e|for)|math|excel|chemical|boil\w*|steril\w*|clean\w*|wash\w*|dishwasher|nipples?|plastic|glass)\b/.test(said)) return null;
  if (/\b(?:gave|fed|drank|drunk|swallowed|ate)\b/.test(said) && !/\b(?:save|keep|rest|left ?over|later|finish|re-?use|again)\b/.test(said)) return null;
  const breast = /\b(?:breast ?milk|pumped|expressed)\b/.test(said), formula = /\b(?:formula|similac|enfamil)\b/.test(said);
  // "Formula" alone is also a thing of sums: it needs a word of the kitchen beside it.
  if (formula && !breast && !/\b(?:baby|babies|babys|infant|newborn|bottles?|similac|enfamil|feeding|nursing)\b/.test(said)
    && (!/\b(?:how long|keeps?|lasts?|sat|sit|sitting|left out|leave out|counter|room temp\w*|fridge|refrigerat\w*|freez\w*|frozen|microwav\w*|warm\w*|mixed|made|prepared|powder(?:ed)?|hours?|over ?night|spoil\w*|go(?:es)? bad)\b/.test(said)
      || /\b(?:work\w* out|equations?|calculat\w*|solv\w*|area|volume|sum|math\w*|physics|chemi\w*|quadratic|molecular|spreadsheet|cells?|racing|race|f1|sheet)\b/.test(said))) return null;
  if (/\b(?:microwav\w*|warm\w*|heat\w*|re-?heat\w*|stove)\b/.test(said) && !/\b(?:warm(?:ed)?|heated) (?:\w+ ){0,3}?(?:sat|left|been|out)\b|\balready (?:warm|heat)ed\b/.test(said)) return /\bmicrowav\w*\b/.test(said)
    ? `Not in the microwave: ${NO_MICROWAVE} The milk does not have to be warm at all.\n\nTo warm it, ${HOW_WARM} ${CDC}`
    : `To warm it, ${HOW_WARM} The milk does not have to be warm at all: cold or at room temperature is fine too.\n\nNever use the microwave: ${NO_MICROWAVE} ${CDC}`;
  if (!/\b(?:how long|sit|sat|left|leave|out|counter|room temp\w*|fridge|refrigerat\w*|freez\w*|frozen|thaw\w*|defrost\w*|still|good|ok|okay|safe|bad|spoil\w*|expire\w*|keeps?|lasts?|stor\w*|save|rest|left ?over|re-?use|re-?freez\w*|finish|later|throw|toss|dump)\b/.test(said)) return null;
  const hours = new RegExp(`\\b${WORD} hours?\\b`).exec(said), n = hours ? amount(hours[1].replace(/^a (?=couple|few)/, "").replace(/ of$/, "")) : /\b(?:over ?night|all (?:night|day)|since (?:last night|yesterday|this morning))\b/.test(said) ? 12 : null;
  const stood = n !== null && /\b(?:sat|sitting|left|been|was|out|counter|room temp\w*|ago|for)\b/.test(said) && !/\b(?:fridge|refrigerat\w*|freez\w*|frozen)\b/.test(said);
  if (breast && !formula) {
    if (/\bre-?freez\w*|\bfreeze (?:\w+ ){0,3}?again\b/.test(said)) return `No. Thawed breast milk is never frozen again. ${BREAST}`;
    if (stood) {
      const used = /\b(?:thawed|defrosted|warm(?:ed)?|heated|left ?over|didnt finish|half|started|drank|rest)\b/.test(said), limit = used ? 2 : 4;
      return n > limit ? `Throw it away. ${BREAST}` : `It should still be fine${used ? "" : ", if it was freshly pumped and the room was 77°F (25°C) or cooler"}. ${BREAST}`;
    }
    return BREAST;
  }
  if (formula && !breast) {
    if (stood) return n > 2 ? `Throw it away. ${FORMULA}` : n > 1 ? `It is fine if the baby has not drunk from it yet. ${FORMULA}` : `It is fine, and once the baby has started the bottle it is good for an hour. ${FORMULA}`;
    return FORMULA;
  }
  return `${BREAST.replace(`\n\n${CDC}`, "")}\n\n${FORMULA}`;
}
