/**
 * FOOD-KEEPS-1: "chicken was in the fridge 5 days raw, still ok?" The small
 * model weighed both sides and never said "throw it away". The times are those
 * of the US government's cold food chart (foodsafety.gov), and the rule for
 * food left out is the USDA's: two hours, one on a hot day.
 */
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
const PERISHES = /\b(?:milk|cream|yogh?urt|cheese|butter|mayo\w*|formula|breast ?milk)\b/;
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
function freezes(food) {
  if (/salad|hard-boiled/.test(food)) return `Better not: ${food} do${/eggs/.test(food) ? "" : "es"} not freeze well. That is from the US food safety chart.`;
  const months = { "raw eggs in the shell": "", "eggnog from the shop, once it is open,": "6 months", "cooked ham": "1 to 2 months", "soup or stew": "2 to 3 months", leftovers: "2 to 6 months", bacon: "1 month", "ground meat": "3 to 4 months", "hot dogs from an open pack": "1 to 2 months", "sliced lunch meat from an open pack": "1 to 2 months", "raw sausage": "1 to 2 months" }[food];
  if (months === "") return "Yes, but not in the shell. Beat them first, then freeze them, up to a year. That is from the US food safety chart.";
  return months ? `Yes. It tastes best within **${months}**, and frozen at 0°F (-18°C) it stays safe after that too.\n1. Let it cool, but freeze it within two hours of cooking\n2. Small flat portions in freezer bags, with the air pressed out. Write the date on them\n3. Thaw it in the fridge overnight, then heat it until it steams all through\n\nThe months are from the US food safety chart.` : null;
}
const WHERE = "That is from the US food safety chart, for a fridge at 40°F (4°C) or colder.";
const WHY = "Bad germs can be there when it still smells and looks fine, and cooking does not always make it safe.";
/** The whole answer, or null when this is something else. */
export function foodKeeps(text, now = new Date()) {
  const said = plain(text);
  if (said.length > 200 || OTHER.test(said) || !ASKS.test(said)) return null;
  const food = FOODS.find(([, words]) => words.test(said));
  if (OUT.test(said) && (food || PERISHES.test(said))) {
    const hours = new RegExp(`\\b${WORD} hours?\\b`).exec(said), n = hours ? amount(hours[1].replace(/^a (?=couple|few)/, "").replace(/ of$/, "")) : /\bminutes?\b|\bhalf an hour\b/.test(said) ? 0.5 : /\b(?:over ?night|all (?:night|day)|last night|yesterday|since|days?)\b/.test(said) ? 12 : null;
    // Shell eggs keep on a counter in many countries.
    if (food && /^raw eggs/.test(food[0]) || /\b(?:butter|cheese)\b/.test(said) && !food) return null;
    const rule = "Food that spoils may stand out for two hours at most, and only one hour when it is over 90°F (32°C). That is the US food safety rule.";
    if (n === null) return `If it was longer than two hours, throw it away. ${rule}`;
    return n > 2 ? `Throw it away. ${rule} Warming it up again does not always make it safe.` : n > 1 ? `It should be fine if the room was not hot. Put it in the fridge now. ${rule}` : `It should be fine. Put it in the fridge now. ${rule}`;
  }
  if (!food) return null;
  if (FREEZER.test(said) && !FRIDGE.test(said)) {
    if (/\bcan (?:i|you|we) freeze\b|\b(?:ok|okay|safe) to freeze\b/.test(said)) return freezes(food[0]);
    return /\b(?:still|ok|okay|safe|good|bad|how long|lasts?|keeps?)\b/.test(said) && !/\bthaw|refreeze|again\b/.test(said) ? `Food that stayed frozen the whole time, at 0°F (-18°C), stays safe. Only the taste and texture get worse over the months. That is from the US food safety chart.` : null;
  }
  // "How long is leftover turkey good for" and "is 5 day old chicken still good" mean the fridge.
  if (!FRIDGE.test(said) && !/\bhow (?:long|many days)\b.{0,50}\b(?:good|lasts?|keeps?|ok|okay|safe|before (?:it|they) (?:goes?|go|spoils?))\b(?! (?:at|with|to))|\b\w+ days? old\b/.test(said) || /\b(?:counter|pantry|shelf|sun|cooked? (?:it|them)|cook|fresh|battery|farm)\b/.test(said) && !FRIDGE.test(said)) return null;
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
