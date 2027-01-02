/**
 * PARTY-SUMS-1: "how much wine for 10 adults" got "5 to 10 glasses, which is 3 to
 * 5 bottles". What a table of guests needs is a sum with a known rule. Turkey:
 * a pound for each person (USDA, "Let's talk turkey"). Drinks: guests times hours
 * plus one, and 5 glasses in a bottle (America's Test Kitchen). Read 2026-12-23.
 */
import { RegExp } from "./kept-pattern.mjs";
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
/**
 * CROWD-1: the other things people buy for a crowd. Amounts for one person: dummies.com, "How much to cook when you cook for a crowd"; The Old Farmer's Almanac,
 * "The party planner"; foodnetwork.com, "Barbecue party calculator"; smokedbbqsource.com for brisket and pulled pork, which lose about half; chowhound.com for wings.
 * All read 2027-01-01. Pizza is the 3/8 rule: three of the eight slices of a large one for each. [words, not these, answer(grown-ups, heads), children named in it]
 */
const half = value => Math.ceil(value * 2 - 1e-9) / 2, shownHalf = value => (Number.isInteger(value) ? `${value}` : `${Math.floor(value) || ""}½`), range = (low, high) => (low === high ? `${shownHalf(low)}` : `${shownHalf(low)} to ${shownHalf(high)}`), one = (many, word) => `${many} ${word}${many === 1 ? "" : "s"}`;
// Small amounts in cups or quarts, big ones in gallons.
/** "1 pounds" is a pound. "½ to 1 pounds" stays. */
const single = text => text.replace(/(?<![\d½/.] ?|to )\b1 (pound|cup|quart)s\b/g, "1 $1").replace(/(?<!to )\*\*1\*\* (pound|cup|quart)s\b/g, "**1** $1");
const liquid = cups => (cups <= 7 ? `${shownHalf(half(cups))} cups` : cups < 16 ? `${shownHalf(half(cups / 4))} quarts` : `${shownHalf(half(cups / 16))} gallon${half(cups / 16) > 1 ? "s" : ""}`);
const MADE = /\b(?:dough|flour|sauce|cheese|inch|slices?|seasoning|broth|stock)\b/;
const CROWD = [
  [/\bpizzas?\b/, MADE, (n, heads) => `**${one(up(n * 3 / 8), "large pizza")}**. That counts 3 slices for each grown-up${n < heads ? " and 2 for a child" : ""}, and 8 slices in a large pizza. Very hungry, or nothing else to eat: ${up(n / 2)}.`, true],
  [/\bbuns?\b|\bhamburger rolls?\b/, null, n => `**${one(up(n * 1.25), "bun")}**, one each and some for seconds. In packs of 8 that is ${one(up(up(n * 1.25) / 8), "pack")}.`],
  [/\bhot ?dogs?\b/, /\b(?:hamburgers?|burgers?)\b/, n => `**${up(n * 1.5)} hot dogs**: 1 for each, and a second for the hungry half. Half of that is enough if there are burgers too. They often come in packs of 10 and the buns in packs of 8, so that is ${one(up(up(n * 1.5) / 10), "pack")} and ${one(up(up(n * 1.5) / 8), "pack")} of buns.`],
  [/\btacos?\b/, /\b(?:shells?|tortillas?|salad|lettuce)\b/, n => `**${range(half(n / 4), half(n / 3))} pounds** of ground meat, weighed raw. That is a quarter to a third of a pound each, enough for 2 or 3 tacos, so get ${up(n * 2.5)} shells or tortillas.`],
  [/\b(?:chili|stew|soup|gumbo|chowder)\b/, /\b(?:powder|dogs?|beans|bowls)\b/, n => `**${liquid(n * 1.5)}**. That is a cup and a half each as the main dish. As a first course a cup each is enough: ${liquid(n)}.`],
  [/\b(?:ground beef|ground chuck|hamburger(?: meat)?|(?:hamburger|burger) (?:meat|patties)|burgers?|hamburgers)\b/, /\b(?:meatloaf|meat loaf|lasagna|spaghetti|hot ?dogs?|sloppy)\b/, n => `**${range(half(up(n * 1.25) / 4), half(up(n * 1.25) / 3))} pounds** of ground beef. That makes ${one(up(n * 1.25), "burger")}, one each and some for seconds, of a quarter to a third of a pound raw. Cook them to 160°F (71°C) in the middle.`],
  [/\bpulled pork\b|\bpork (?:shoulder|butt)\b/, null, n => `**${up(n * 2 / 3)} pounds** of boneless pork shoulder, weighed raw, or ${up(n)} pounds with the bone in. It loses about half while it cooks, which leaves a third of a pound each.`],
  [/\bbrisket\b/, null, n => `**${range(half(n * 2 / 3), up(n))} pounds** of brisket, weighed raw. It loses about half while it cooks, which leaves a third to half a pound each. With other meat or many sides, ${up(n / 2)} pounds is enough.`],
  [/^how much (?:\w+ )?meat\b/, /\b(?:taco|lunch|deli|sandwich|ground|hamburger|burger)\b/, n => `**${up(n / 2)} pounds** of meat in all, weighed raw and without bones: half a pound each. With bones, like ribs or drumsticks, count closer to a pound. With burgers and hot dogs and many sides, a third less is enough.`],
  [/\b(?:ribs|spareribs)\b/, null, n => `**${up(n)} pounds** of ribs, a pound each, bones included. That is about half a rack of baby back ribs each.`],
  [/\bwings?\b/, null, n => `**${up(n) * 6} wing pieces** if there is other food, or ${up(n) * 12} if wings are the meal. That is 6 or 12 each, at about 10 pieces to a pound: ${up(n * .6)} or ${up(n * 1.2)} pounds.`],
  [/\bchicken\b/, /\b(?:salad|nuggets|soup|stock|broth|ground|noodle)\b/, n => `**${up(n / 2)} pounds** of boneless chicken, or ${range(up(n * .75), up(n))} pounds with the bone in. That is half a pound each, or three quarters to a pound with bones, weighed raw. Cook it to 165°F (74°C).`],
  [/\bsteaks?\b/, null, n => `**${up(n / 2)} pounds** of boneless steak, or ${up(n)} pounds with the bone in, weighed raw. That is half a pound each, or a pound with the bone.`],
  [/\b(?:shrimp|prawns?)\b/, null, n => `**${range(half(n / 4), half(n / 3))} pounds** of large shrimp as a starter, 5 to 7 each. As the main dish, half a pound each: ${shownHalf(half(n / 2))} pounds.`],
  [/\b(?:fish|salmon|cod|tilapia)\b/, /\b(?:sticks|tank|aquarium)\b/, n => `**${range(half(n / 3), half(n / 2))} pounds** of fillets, a third to half a pound each, weighed raw.`],
  [/\b(?:pasta|spaghetti|macaroni|noodles|penne|ziti)\b/, /\b(?:sauce|salad|meat|meatballs)\b/, n => `**${range(half(n / 4), half(n * 5 / 16))} pounds** of dry pasta as the main dish, 4 to 5 ounces each. As a side half of that is enough, ${shownHalf(half(n / 8))} ${half(n / 8) > 1 ? "pounds" : "pound"}.`],
  [/\brice\b/, /\b(?:cakes?|pudding|krispies|cooker|wine|vinegar)\b/, n => `**${liquid(n / 4)}** of dry rice as a side. It swells to about three times that, so everyone gets three quarters of a cup. As the main part of the meal, half as much again.`],
  [/\bpotato salad\b/, null, n => `**${liquid(n * .6)}** of potato salad, a good half cup each. That takes about ${up(n * .3)} pounds of potatoes.`],
  [/\b(?:coleslaw|cole slaw|slaw)\b/, null, n => `**${liquid(n / 2)}** of coleslaw, half a cup each. That takes about ${up(n / 5)} pounds of cabbage.`],
  [/\bbeans\b/, /\b(?:coffee|jelly|green)\b/, n => `**${liquid(n * .6)}** of baked beans, a good half cup each.`],
  [/\b(?:lettuce|(?:green |garden |caesar |side |tossed )?salad)\b/, /\b(?:dressing|fruit|chicken|pasta|egg|tuna|taco|macaroni|bowls?)\b/, n => `**${one(up(n / 5), "head")} of lettuce**, one for every 5 people, or ${one(up(n * 1.25 / 16), "pound")} of washed greens, and ${liquid(n / 8)} of dressing.`],
  [/\b(?:corn on the cob|ears of corn|corn)\b/, /\b(?:bread|chips|dogs?|syrup|starch|meal)\b/, (n, heads) => `**${one(heads, "ear")} of corn**, one each, and a few more if it is the favorite.`, true],
  [/\b(?:vegetables|veggies|green beans|broccoli|carrots|asparagus|peas)\b/, null, n => `**${shownHalf(half(n / 4))} pounds** of vegetables, 4 ounces each.`],
  [/\bcup ?cakes?\b/, null, (n, heads) => `**${up(heads * 1.2 / 12) * 12} cupcakes**, so ${one(up(heads * 1.2 / 12), "dozen").replace("dozens", "dozen")}: one each and some over.`, true],
  [/\bcookies\b/, null, (n, heads) => `**${up(heads * 2.5 / 12)} dozen cookies**, 2 or 3 each.`, true],
  [/\bbrownies\b/, null, (n, heads) => `**${up(heads * 1.5 / 12)} dozen brownies**, 1 or 2 each.`, true],
  [/\bice cream\b/, null, (n, heads) => `**${liquid(Math.max(4, heads * 16 / 25))} of ice cream**, two good scoops each. A gallon serves about 25.`, true],
  [/\bpies?\b/, /\b(?:crust|dough|pizza)\b/, (n, heads) => `**${one(up(heads / 8), "pie")}** of 9 inches, cut in 8. One or two more if people like to try both kinds.`, true],
  [/\b(?:sheet )?cakes?\b/, /\b(?:pan|batter|mix|flour|cheese|cheesecake)\b/, (n, heads) => `**${heads <= 12 ? "one round cake of 8 or 9 inches" : heads <= 24 ? "one 9 by 13 inch cake" : `${up(heads / 24)} cakes of 9 by 13 inches`}**. A round one gives about 12 slices, a 9 by 13 inch one 24 pieces of 2 inches. A bakery's half sheet serves about 48.`, true],
  [/\bchips\b/, /\bchocolate\b/, n => `**${one(up(n * 1.5 / 8), "bag")}** of 8 ounces. That is an ounce and a half each, a bit more than one serving on the label.`],
  [/\b(?:soda|pop|soft drinks?|cokes?|lemonade|punch|iced tea|juice)\b/, null, (n, heads) => `**${one(up(heads / 2), "two-liter bottle")}**, or ${up(heads * 32 / 12)} cans, for three hours with nothing else to drink. That is two glasses each in the first hour and one an hour after. Half of it is enough if there is beer, wine or water as well.`, true],
  [/\bwater\b/, /\b(?:melons?|chestnuts?|balloons?|boil|cups?)\b/, (n, heads) => `**${heads * 2} half-liter bottles** of water (16.9 ounces), 2 each for about three hours. In the sun count 1 more for everyone. Half is enough if there are other drinks.`, true],
  [/\bsandwiche?s?\b/, null, n => `**${up(n * 1.5)} sandwiches**: 1 for each, and a second for the hungry half. If they are small or there is nothing else, 2 each: ${up(n * 2)}.`],
  [/\bcoffee\b/, /\b(?:cake|filters?)\b/, n => `**${Math.max(.25, Math.ceil(n * .03 * 4 - 1e-9) / 4)} ${Math.ceil(n * .03 * 4 - 1e-9) / 4 > 1 ? "pounds" : "pound"}** of ground coffee, a cup or two for each.`],
  [/\bice\b/, /\b(?:skating|packs?|chest)\b/, (n, heads) => `**${heads} to ${heads * 2} pounds** of ice, a pound or two for each: some for the glasses, the rest to keep the bottles cold. On a hot day take the larger.`, true],
  [/\beggs\b/, /\b(?:deviled|halfs?|halves)\b/, n => `**${up(n * 2)} eggs** for breakfast, 2 each, or ${one(up(n * 2 / 12), "dozen").replace("dozens", "dozen")}.`],
];
export function partySum(text) {
  const said = plain(text); if (said.length > 200 || !/\b(?:how (?:much|many|big|large)|what size|enough)\b/.test(said) || /\b(?:calories|cost|price|money|gifts?|recipe)\b/.test(said)) return null;
  const who = PEOPLE.exec(said) ?? new RegExp(`\\b(?:for|feeds?|serves?) ${COUNT}(?=$| how (?:much|many)\\b)`).exec(said);
  // "How many pizzas should I order for the party": for how many, and the next sentence ("15 people") is counted with it.
  if (!who) return !/\d/.test(said) && said.length < 90 && /^(?:(?:so|ok|okay|hey|athena) )*how (?:much|many)\b/.test(said) && /\b(?:party|cookout|barbecue|bbq|potluck|guests|gathering|reunion|get ?together|super ?bowl|picnic|wedding)\b/.test(said) && !/\b(?:did|were|was|does it take|at the last)\b/.test(said) && CROWD.some(([words, not]) => words.test(said) && !not?.test(said)) ? "For how many people? Say “15 people”, or “10 adults and 6 kids”, and I count it for you." : null;
  const kids = KIDS.exec(said), all = of(who[1]), young = kids ? of(kids[1]) : 0; if (!all || all > 200) return null;
  const people = kids ? `${all} grown-ups and ${young} children` : `${all} people`;
  if (/\bturkey\b/.test(said) && !/\b(?:breast|ground|sandwich\w*|country)\b/.test(said)) {
    const pounds = all + young / 2, more = Math.ceil(pounds * 1.5);
    return `For ${people} get a turkey of about **${up(pounds)} pounds** (${(up(pounds) * 0.4536).toFixed(1)} kg). That counts a pound for each grown-up${kids ? " and half for a child" : ""}, bones included. If you want leftovers, ${more} pounds.${pounds > 20 ? " Two smaller birds cook faster and more evenly than one of that size." : ""}\n\nFrozen, it needs a day in the refrigerator for every 4 to 5 pounds, so count back from the day you cook.`;
  }
  if (/\b(?:prime rib|rib roast|standing rib)\b/.test(said) && !/\bboneless\b/.test(said)) return `For ${people} get a prime rib with **${up((all + young / 2) / 2)} ribs**, one rib for every two people. Without the bone, count half to three quarters of a pound each, so ${up((all + young / 2) * .5)} to ${up((all + young / 2) * .75)} pounds.`;
  // Three to four ounces each (foodrepublic.com, read 2026-12-23), and the usual rule of a roux.
  if (/\bgravy\b/.test(said)) { const cups = up((all + young / 2) * 1.5 / 4), part = Math.round(cups / 2) / 4, fat = cups < 8 ? `${cups * 2} tablespoons` : `${Math.floor(part) || ""}${["", "¼", "½", "¾"][part % 1 * 4]} cup${part > 1 ? "s" : ""}`; return `For ${people} about **${cups} cups** of gravy (${(cups * .237).toFixed(1)} liters), a good third of a cup each. Half more if everyone loves it.\n\nFor ${cups} cups: ${fat} of fat from the pan or butter, the same of flour, and ${cups} cups of broth. Stir the flour into the hot fat for 2 minutes, add the broth little by little, and let it simmer until it is thick. Then salt and pepper.`; }
  const food = !/\b(?:potato|ham) salad\b|\bsweet potato pie\b|\bpotato chips\b/.test(said) && PLATES.find(([words]) => words.test(said));
  if (food) {
    const [, name, low, high, tail] = food, eaters = all + young / 2, half = value => Math.ceil(value * 2 - 1e-9) / 2, from = half(eaters * low), to = half(eaters * high), show = value => `${Number.isInteger(value) ? value : `${Math.floor(value) || ""}½`}`;
    return single(`For ${people} about **${from === to ? show(from) : `${show(from)} to ${show(to)}`} pounds** of ${name} (${(from * .4536).toFixed(1)}${from === to ? "" : ` to ${(to * .4536).toFixed(1)}`} kg). ${tail}${kids ? " A child counts as half." : ""}`);
  }
  const crowd = CROWD.find(([words, not]) => words.test(said) && !not?.test(said));
  if (crowd) {
    const onlyKids = /\b(?:kids|children)\b/.test(who[0]) && !kids, eaters = onlyKids ? all * 2 / 3 : all + young * 2 / 3;
    return single(`For ${onlyKids ? `${all} children` : people} about ${crowd[2](eaters, all + young)}${(onlyKids || kids) && !crowd[3] ? " A child counts as two thirds of a grown-up." : ""}`);
  }
  const drink = /\b(wine|champagne|prosecco|beers?|liquor|alcohol|drinks)\b/.exec(said)?.[1]; if (!drink || /\bkids\b/.test(who[0])) return null;
  const span = new RegExp(`\\b${COUNT} ?-?(?:hours?|hrs?)\\b`).exec(said), hours = span ? of(span[1]) : 3, glasses = all * (hours + 1), told = `That counts one drink an hour and one more for each of ${all}, over ${hours} hours`;
  const tail = "Not everyone drinks, so have plenty of water and something without alcohol too, and think about who drives.";
  if (/^wine$/.test(drink)) return `About **${up(glasses / 5)} bottles** if wine is all there is, or **${up(glasses / 10)}** if there is beer or something else as well. ${told}, and 5 glasses in a bottle.\n\n${tail}`;
  if (/^(?:champagne|prosecco)$/.test(drink)) return `For one toast **${up(all / 6)} bottle${up(all / 6) > 1 ? "s" : ""}**, 6 glasses from each. To drink it all evening, about ${up(glasses / 5)}.\n\n${tail}`;
  if (/^beers?$/.test(drink)) return `About **${glasses} bottles or cans** if beer is all there is, or ${up(glasses / 2)} if there is wine as well. ${told}.\n\n${tail}`;
  return `About **${glasses} drinks**. ${told}. For example ${up(glasses / 2 / 5)} bottles of wine and ${up(glasses / 2)} beers.\n\n${tail}`;
}

/** MEALS-1: "how much meat for 5 people", right after "tacos sound good": the meat of the tacos. Null when no dish was named. */
export function meatForDish(text, earlier = []) {
  const said = plain(text), ask = /^((?:(?:and|so|ok|okay) )*how (?:much|many pounds of) (?:ground )?(?:meat|beef)(?: (?:do|should|would) (?:i|we) (?:need|buy|get))?) (for (?:about )?\w+(?: people)?)$/.exec(said); if (!ask) return null;
  const dish = earlier.slice(-3).map(plain).reverse().map(line => /\b(tacos|burgers|chili|meatballs|meatloaf|lasagna|sloppy joes)\b/.exec(line)?.[1]).find(Boolean);
  return dish ? partySum(`${ask[1]} for ${dish} ${ask[2]}`) : null;
}
/**
 * PARTY-CARRY-1: "we're having 12 people for Thanksgiving", "I never cooked a turkey", "how big should it be". The number
 * stood two lines before, and her model guessed ("an extra pound for every person if they are big eaters").
 */
const COMING = /\b(?:party|dinner|lunch|brunch|breakfast|supper|thanksgiving|christmas|easter|birthday|wedding|shower|cookout|barbecue|bbq|potluck|picnic|reunion|super ?bowl|game night|coming|come over|over (?:for|tonight|tomorrow|on)|having|hosting|guests?|cook(?:ing)? for|feed(?:ing)?|order(?:ing)? for)\b/;
const US = new RegExp(`\\b(?:we are|were|well be|therell be|there are|there will be|its) (?:about |around )?${COUNT}(?: of us)?(?= (?:for|tonight|tomorrow|on|at)\\b|$)`);
const LEADS = /^(?:(?:so|and|but|ok|okay|then|well|hey|athena) )*/;
const THAT_ONE = /^(?:how (?:much|many|big|large)(?: of (?:it|that|them|those))?|what size)(?: (?:should|do|does|would|must) (?:i|we|it|they|that) (?:order|get|buy|need|make|cook|be|have|want|prepare))?(?: to (?:order|get|buy|make|cook))?$/;
const AND_THIS = /^(?:(?:and )?(?:what|how) about|and) (?:the |some )?((?:\w+ ?){1,3})$/;
export function partyCarried(text, earlier = []) {
  const said = plain(text).replace(LEADS, ""), full = plain(text); if (!said || said.length > 70 || /\d/.test(said)) return null;
  const lines = earlier.slice(-5).map(plain), at = lines.findLast(line => PEOPLE.test(line) || US.test(line)); if (!at || !lines.some(line => COMING.test(line))) return null;
  const who = PEOPLE.exec(at) ?? US.exec(at);
  // Her model: "Or you could hire a chef to do it. What kind of turkey do you have?" USDA, "Let's talk turkey".
  if (/^(?:ive |i have |i )?(?:never (?:cooked|made|roasted|done) (?:a |one|a whole )?(?:turkey)?(?: before)?|(?:its|this is) my first (?:turkey|time(?: (?:cooking|making) (?:a )?turkey)?))$/.test(said) && [...lines, said].some(line => /\b(?:turkey|thanksgiving)\b/.test(line))) return `Then here's the good news: a turkey is mostly waiting. Four things decide it, and none of them is talent.\n\n1. **Thaw it in time,** in the refrigerator, a day for every 4 to 5 pounds. That's the mistake nearly everybody makes the first time.\n2. **Dry it with paper towels,** rub it with butter and salt, and put it breast up into the oven at 325°F (163°C).\n3. **Trust a thermometer, not the clock.** It's done at 165°F (74°C) in the thickest part of the breast and the thigh.\n4. **Let it rest 20 minutes** before you cut. In that time you make the gravy and warm the sides.\n\nFor ${of(who[1])} people about ${up(of(who[1]))} pounds are enough. Ask me how long it takes, or tell me when you want to eat and I'll count back for you.`;
  const kids = /\b(?:kids|children)$/.test(who[0]), plus = KIDS.exec(at);
  // "8 friends are coming": and the one who cooks eats too.
  const n = of(who[1]) + (/\bfriends$/.test(who[0]) && /\b(?:coming|come|over)\b/.test(at) ? 1 : 0), people = `for ${n} ${kids ? "kids" : "people"}${plus && !kids ? ` and ${plus[1]} kids` : ""}`;
  if (THAT_ONE.test(said)) {
    const size = /^(?:how (?:big|large)|what size)/.test(said);
    for (const line of [...lines].reverse()) for (const word of line.match(/[a-z]+/g) ?? []) {
      if (size && !/^(?:turkey|ham|cake)$/.test(word)) continue;
      const answer = /^(?:people|party|water|ice|drinks?)$/.test(word) ? null : partySum(`how ${size ? "big" : "much"} ${word} ${people}`); if (answer) return answer;
    }
    return null;
  }
  const what = AND_THIS.exec(full)?.[1] ?? /^how (?:much|many|big(?: an?)?) ((?:\w+ ){0,2}?\w+)(?: (?:should|do|does|would) (?:i|we|it) (?:order|get|buy|need|make|cook|have|be))?$/.exec(said)?.[1]; if (!what || /\b(?:table|maker|shop|machine|mugs?)\b/.test(what) || /\beggs?\b/.test(what) && !lines.some(line => /\b(?:breakfast|brunch)\b/.test(line))) return null;
  // "How much pasta", "and sauce".
  if (/^(?:pasta |tomato |spaghetti )?sauce$/.test(what) && lines.some(line => /\b(?:pasta|spaghetti|noodles|penne)\b/.test(line))) return `For ${n} ${kids ? "children" : "people"} about **${one(up(n / 4), "jar")}** of 24 ounces. One jar goes with a pound of dry pasta, and a pound feeds about 4.`;
  return partySum(`how much ${what.trim()} ${people}`);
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
