/**
 * PARTY-SUMS-1: "how much wine for 10 adults" got "5 to 10 glasses, which is 3 to
 * 5 bottles". What a table of guests needs is a sum with a known rule. Turkey:
 * a pound for each person (USDA, "Let's talk turkey"). Drinks: guests times hours
 * plus one, and 5 glasses in a bottle (America's Test Kitchen). Read 2026-12-23.
 */
const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/\s+/g, " ").trim().replace(/[?!. ]+$/, "");
const NUMBER = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20 };
const COUNT = `(\\d{1,3}|${Object.keys(NUMBER).join("|")})`, PEOPLE = new RegExp(`\\b${COUNT} (?:\\w+ )?(?:people|persons?|adults?|guests?|grown ?-?ups|of us|friends|family members|drinkers|kids|children)\\b`), KIDS = new RegExp(`\\b(?:and|plus|with) ${COUNT} (?:kids|children|little ones|toddlers)\\b`);
const of = word => NUMBER[word] ?? Number(word), up = value => Math.ceil(value - 1e-9);

// Pounds for one person, from and to. Potatoes: Whole Foods' servings calculator; ham and prime rib: South Dakota State University Extension. Read 2026-12-23.
const PLATES = [
  [/\bpotato(?:e?s)?\b|\bmash(?:ed)?\b/, "potatoes", .5, .5, "That is half a pound each, weighed raw, and leaves a little over. A medium potato weighs about a third of a pound."],
  [/\bboneless ham\b|\bham\b.*\bboneless\b/, "boneless ham", .25, 1 / 3, "That is a quarter to a third of a pound each. Take a little more for sandwiches the next day."],
  [/\bham\b/, "ham with the bone in", 1 / 3, .5, "That is a third to half a pound each, bone included. A boneless one can be a third smaller. Take more if you want leftovers."],
  [/\bboneless (?:prime rib|rib roast|beef roast|roast beef)\b|\b(?:prime rib|rib roast|roast beef|beef roast)\b.*\bboneless\b|\bbeef (?:roast|tenderloin)\b|\broast beef\b/, "boneless beef roast", .5, .75, "That is half to three quarters of a pound each, weighed raw."],
];
export function partySum(text) {
  const said = plain(text); if (said.length > 200 || !/\b(?:how (?:much|many|big|large)|what size|enough)\b/.test(said) || /\b(?:calories|cost|price|money|gifts?|recipe)\b/.test(said)) return null;
  const who = PEOPLE.exec(said) ?? new RegExp(`\\b(?:for|feeds?|serves?) ${COUNT}(?=$| how (?:much|many)\\b)`).exec(said); if (!who) return null;
  const kids = KIDS.exec(said), all = of(who[1]), young = kids ? of(kids[1]) : 0; if (!all || all > 200) return null;
  const people = kids ? `${all} grown-ups and ${young} children` : `${all} people`;
  if (/\bturkey\b/.test(said) && !/\b(?:breast|ground|sandwich\w*|country)\b/.test(said)) {
    const pounds = all + young / 2, more = Math.ceil(pounds * 1.5);
    return `For ${people} get a turkey of about **${up(pounds)} pounds** (${(up(pounds) * 0.4536).toFixed(1)} kg). That counts a pound for each grown-up${kids ? " and half for a child" : ""}, bones included. If you want leftovers, ${more} pounds.${pounds > 20 ? " Two smaller birds cook faster and more evenly than one of that size." : ""}\n\nFrozen, it needs a day in the refrigerator for every 4 to 5 pounds, so count back from the day you cook.`;
  }
  if (/\b(?:prime rib|rib roast|standing rib)\b/.test(said) && !/\bboneless\b/.test(said)) return `For ${people} get a prime rib with **${up((all + young / 2) / 2)} ribs**, one rib for every two people. Without the bone, count half to three quarters of a pound each, so ${up((all + young / 2) * .5)} to ${up((all + young / 2) * .75)} pounds.`;
  // Three to four ounces each (foodrepublic.com, read 2026-12-23), and the usual rule of a roux.
  if (/\bgravy\b/.test(said)) { const cups = up((all + young / 2) * 1.5 / 4), part = Math.round(cups / 2) / 4, fat = cups < 8 ? `${cups * 2} tablespoons` : `${Math.floor(part) || ""}${["", "¼", "½", "¾"][part % 1 * 4]} cup${part > 1 ? "s" : ""}`; return `For ${people} about **${cups} cups** of gravy (${(cups * .237).toFixed(1)} liters), a good third of a cup each. Half more if everyone loves it.\n\nFor ${cups} cups: ${fat} of fat from the pan or butter, the same of flour, and ${cups} cups of broth. Stir the flour into the hot fat for 2 minutes, add the broth little by little, and let it simmer until it is thick. Then salt and pepper.`; }
  const food = PLATES.find(([words]) => words.test(said));
  if (food) {
    const [, name, low, high, tail] = food, eaters = all + young / 2, half = value => Math.ceil(value * 2 - 1e-9) / 2, from = half(eaters * low), to = half(eaters * high), show = value => `${Number.isInteger(value) ? value : `${Math.floor(value) || ""}½`}`;
    return `For ${people} about **${from === to ? show(from) : `${show(from)} to ${show(to)}`} pounds** of ${name} (${(from * .4536).toFixed(1)}${from === to ? "" : ` to ${(to * .4536).toFixed(1)}`} kg). ${tail}${kids ? " A child counts as half." : ""}`;
  }
  const drink = /\b(wine|champagne|prosecco|beers?|liquor|alcohol|drinks)\b/.exec(said)?.[1]; if (!drink || /\bkids\b/.test(who[0])) return null;
  const span = new RegExp(`\\b${COUNT} ?-?(?:hours?|hrs?)\\b`).exec(said), hours = span ? of(span[1]) : 3, glasses = all * (hours + 1), told = `That counts one drink an hour and one more for each of ${all}, over ${hours} hours`;
  const tail = "Not everyone drinks, so have plenty of water and something without alcohol too, and think about who drives.";
  if (/^wine$/.test(drink)) return `About **${up(glasses / 5)} bottles** if wine is all there is, or **${up(glasses / 10)}** if there is beer or something else as well. ${told}, and 5 glasses in a bottle.\n\n${tail}`;
  if (/^(?:champagne|prosecco)$/.test(drink)) return `For one toast **${up(all / 6)} bottle${up(all / 6) > 1 ? "s" : ""}**, 6 glasses from each. To drink it all evening, about ${up(glasses / 5)}.\n\n${tail}`;
  if (/^beers?$/.test(drink)) return `About **${glasses} bottles or cans** if beer is all there is, or ${up(glasses / 2)} if there is wine as well. ${told}.\n\n${tail}`;
  return `About **${glasses} drinks**. ${told}. For example ${up(glasses / 2 / 5)} bottles of wine and ${up(glasses / 2)} beers.\n\n${tail}`;
}

const EVE = "**Christmas Eve** hours, most of them shorter: Walmart closes at 6 PM, Target at 8 PM, Costco, Home Depot and IKEA at 5 PM. Pharmacies such as Walgreens and gas stations stay open longer.";
const EVES = [["Walmart", /\bwal ?mart\b/, "6 PM"], ["Target", /\btarget\b/, "8 PM"], ["Costco", /\bcostco\b/, "5 PM"], ["Home Depot", /\bhome depot\b/, "5 PM"], ["IKEA", /\bikea\b/, "5 PM"], ["Kohl's", /\bkohls\b/, "7 PM at most stores"], ["H-E-B", /\bheb\b/, "8 PM"], ["Cracker Barrel", /\bcracker barrel\b/, "2 PM"]];
const HOLIDAY = /\b(?:christmas|xmas|christmas day|the 25th|december 25(?:th)?)\b/;
/** Which shops are open on Christmas Day. The hours were read 2026-12-23 and differ by store. */
export function openOnChristmas(text, now = new Date()) {
  let said = plain(text);
  // "Tomorrow night" is a name for Christmas Eve on the 23rd.
  if (said.length <= 120 && now.getMonth() === 11 && [23, 24, 25].includes(now.getDate())) said = said.replace(/\b(today|tonight|tomorr?ow|tmrw|tmr)(?: (?:night|evening|morning|afternoon))?\b/, (all, word) => { const day = now.getDate() + (/^tod|^ton/.test(word) ? 0 : 1); return day === 24 ? "on christmas eve" : day === 25 ? "on christmas" : all; });
  if (/\b(?:christmas|xmas) eve\b/.test(said) && said.length <= 120 && now.getFullYear() === 2026 && /\b(?:open|clos\w+|hours|till|until)\b/.test(said) && !/\b(?:presents?|gifts?|open (?:my|our|the|one))\b/.test(said)) {
    const shop = EVES.find(([, words]) => words.test(said)); if (shop) return `${shop[0]} is open on Christmas Eve and closes at **${shop[2]}**. It is closed on Christmas Day. Hours differ from store to store, so call or look at its app before you go.`;
    return /\b(?:whats|what|which|anything|any|stores?|shops?)\b/.test(said) && !/\b(?:is|are) (?:the|my|our) /.test(said) ? `${EVE} On Christmas Day nearly all big stores are closed. Hours differ from store to store, so call before you go.` : null;
  }
  if (said.length > 120 || !HOLIDAY.test(said) || /\b(?:eve|new year|presents?|gifts?|open (?:my|our|the) )\b/.test(said) || !/\b(?:open|closed|close)\b/.test(said) || !/\b(?:what|whats|which|anything|any|is|are|stores?|shops?|restaurants?|places?|who|whos)\b/.test(said)) return null;
  if (now.getFullYear() !== 2026) return null;
  const list = [["Walmart", /\bwal ?mart\b/, 0], ["Target", /\btarget\b/, 0], ["Costco", /\bcostco\b/, 0], ["Home Depot", /\bhome depot\b/, 0], ["Lowe's", /\blowes\b/, 0], ["IKEA", /\bikea\b/, 0], ["Kohl's", /\bkohls\b/, 0], ["Whole Foods", /\bwhole foods\b/, 0], ["Dollar Tree", /\bdollar tree\b/, 0], ["H-E-B", /\bheb\b/, 0],
    ["Walgreens", /\bwalgreens\b/, 1], ["CVS", /\bcvs\b/, 1], ["7-Eleven", /\b7 ?-?(?:11|eleven)\b/, 1], ["Waffle House", /\bwaffle house\b/, 1], ["Starbucks", /\bstarbucks\b/, 1], ["Denny's", /\bdennys\b/, 1], ["McDonald's", /\b(?:mcdonalds|mc ?donalds)\b/, 1], ["Cracker Barrel", /\bcracker barrel\b/, 0], ["Texas Roadhouse", /\btexas roadhouse\b/, 0]];
  const asked = list.filter(([, words]) => words.test(said)); if (!asked.length && /\b(?:is|are) (?!there\b|anything\b|any\b|stores?\b|shops?\b|restaurants?\b|places?\b)/.test(said)) return null;
  const tail = "Hours differ from store to store, so call before you go.";
  if (asked.length) return `${asked.map(([name, , open]) => open ? name === "Walgreens" ? "Walgreens is open on Christmas Day, many stores with shorter hours." : `Many ${name} stores are open on Christmas Day, some with shorter hours and some not at all.` : `${name} is closed on Christmas Day.`).join(" ")} ${tail}`;
  return `Most big stores are closed on Christmas Day: Walmart, Target, Costco, Home Depot, Lowe's, Whole Foods and IKEA. What usually is open:\n- **Pharmacies**: Walgreens, and many CVS stores with shorter hours\n- **Small shops and gas stations**: most 7-Eleven stores\n- **Food**: Waffle House, most Denny's, many McDonald's and Starbucks, hotel restaurants and many Chinese restaurants\n- **Movie theaters**, many of them\n\nOn Christmas Eve many close early, Home Depot and Costco at 5 PM and Walmart at 6 PM. ${tail} Tell me your town and I can look for places near you.`;
}

// USPS, "2026 holiday shipping dates" for the lower 48 states, read 2026-12-23.
const MAIL = [["First-Class Mail, which is a normal card or letter", 17], ["Priority Mail", 18], ["Priority Mail Express", 19]];
/** "Is it too late to mail cards", in December 2026. */
export function mailByChristmas(text, now = new Date()) {
  const said = plain(text); if (said.length > 140 || now.getFullYear() !== 2026 || now.getMonth() !== 11 || now.getDate() > 25) return null;
  if (!/\b(?:mail|send|ship|post)(?:ing|ed)?\b/.test(said) || !/\b(?:cards?|letters?|gifts?|presents?|packages?|box|parcels?|it|christmas|xmas)\b/.test(said) || !/\btoo late\b|\b(?:get|arrive|be) (?:there|here)?\b.{0,24}\b(?:by|before|for|in time)\b.{0,12}\b(?:christmas|xmas)\b|\b(?:deadline|last day|when (?:do|should|must) i|how late can)\b.{0,50}\b(?:christmas|xmas|cards?)\b/.test(said) || /\b(?:e-?mail|text|reply|thank you|birthday|valentine\w*|new years?|return)\b/.test(said)) return null;
  const day = now.getDate(), left = MAIL.filter(([, last]) => last >= day), card = /\bcards?|letters?\b/.test(said);
  if (left.length) return `Not too late. The post office's own last days for the 48 states, to arrive before December 25:\n${left.map(([name, last]) => `- ${name}: December ${last}`).join("\n")}\n\nThose are its advice and not a promise, so earlier is better.`;
  return card ? "It is too late for Christmas Day itself: the post office's last day for cards was December 17. Send them anyway. They arrive between Christmas and New Year, and most people like a card then too.\n\nTo be there on the day, send a photo of the card, or call. If you like, tell me who it is for and I write a few lines."
    : "It is most likely too late for Christmas Day. The post office's own last days were December 18 for Priority Mail and December 19 for Priority Mail Express. Ask at the counter whether Express still reaches that address, and what it costs.\n\nA gift that needs no post: a gift card or a subscription by email, or a photo of the present with \"it is on its way\".";
}
