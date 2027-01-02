/**
 * LASTING-NOTES-1: of fifty everyday lines that stay true ("we adopted a cat, her name is Olive", "I work nights
 * at the hospital", "I hate mushrooms", "my boss is called Linda"), she offered to keep fourteen (2026-12-31). The
 * others were gone with the chat. Only what is lasting and plainly said is taken: a passing mood, a song somebody
 * loves, a loss or a hard illness in the family and anything about faith are never offered as a note.
 */
import { kept, RegExp } from "./kept-pattern.mjs";
import { isFirstName } from "./proper.mjs";

// Always read with the i flag: there \p{Lu} means any letter in Chromium, but only a capital in WebKit (Linux).
const NAME = String.raw`\p{L}[\p{L}'-]{1,20}(?: \p{L}[\p{L}'-]{1,20})?`;
const PET = "(?:dog|cat|puppy|kitten|rabbit|bunny|hamster|parrot|bird|horse|fish|turtle|guinea pig)s?";
const GROWN = { puppy: "dog", kitten: "cat", bunny: "rabbit" };
const PERSON = String.raw`(?:boss|manager|supervisor|neighbou?r|doctor|dentist|vet|teacher|coach|landlord|landlady|babysitter|cousin|uncle|aunt|co-?worker|colleague|therapist|best friend|stepson|stepdaughter|mother-in-law|father-in-law|(?:older |younger |little |big )?(?:brother|sister)|son|daughter|mom|mum|dad|wife|husband|friend)`;
const DAYS = "(?:mondays|tuesdays|wednesdays|thursdays|fridays|saturdays|sundays|weekends)";
const KIN = String.raw`(?:(?:older |younger |oldest |youngest |little |big |middle |step ?)?(?:son|daughter|brother|sister)|wife|husband|partner|girlfriend|boyfriend|mom|mum|dad|mother|father|grandma|grandpa|grandmother|grandfather|grandson|granddaughter|niece|nephew|cousin|uncle|aunt|best friend|friend|roommate|stepson|stepdaughter|mother-in-law|father-in-law)`;
/** "My son mateo", typed small, is Mateo. */
const NO_NAME = /^(?:is|was|has|had|and|who|that|plays?|goes|lives?|works?|just|also|still|really|never|always|teaches|drives|in|at|on|with|wants|needs|likes?|loves?|hates?|speaks|uses|wears|takes|stutters|got|can|will|does)$/i;
const withName = (text, name) => { const word = name?.trim(); return !word || /^\p{Lu}/u.test(word) ? text : NO_NAME.test(word) || !isFirstName(word) ? null : text.replace(new RegExp(`\\b${word}\\b`), first(word)); };
const FOODS = "(?:mushrooms?|onions?|olives|cilantro|coriander|garlic|tomato(?:es)?|peppers|spinach|broccoli|cauliflower|brussels sprouts|cabbage|eggplant|zucchini|beets|peas|beans|lentils|tofu|eggs|cheese|blue cheese|mayo|mayonnaise|mustard|ketchup|pickles|fish|seafood|shrimp|salmon|tuna|anchovies|liver|lamb|pork|beef|chicken|spicy food|hot food|sweet stuff|sweets|chocolate|coconut|raisins|bananas|avocados?|celery|kale|oatmeal|yogurt|coffee|tea|milk|beer|wine|pizza|pasta|sushi|tacos|rice|potatoes|ice cream|licorice|mint|ginger|curry|thai food|indian food|mexican food|italian food|chinese food)";
const HOBBIES = "(?:hiking|fishing|hunting|camping|gardening|cooking|baking|reading|knitting|crocheting|sewing|painting|drawing|dancing|swimming|running|cycling|biking|skiing|golfing|golf|tennis|soccer|football|basketball|baseball|chess|puzzles|crosswords|sudoku|photography|woodworking|birdwatching|bird watching|traveling|travelling|yoga|bowling|boating|sailing|surfing|kayaking|video games|board games|card games|jazz|country music|rock music|classical music|old movies|westerns|mysteries|crime shows|musicals)";
const PLAYED = "(?:guitar|piano|violin|drums|bass|cello|flute|clarinet|saxophone|sax|trumpet|trombone|ukulele|banjo|harmonica|accordion|harp|tennis|golf|soccer|football|basketball|baseball|softball|volleyball|hockey|pickleball|chess|bridge|poker|bingo)";
const PILLS = "(?:(?:blood pressure|heart|thyroid|cholesterol|asthma|allergy|diabetes|sleeping|water|iron|vitamin(?: \\w)?) (?:pills?|tablets?|medicine|medication|meds)|blood thinners?|insulin|metformin|warfarin|statins?|levothyroxine|lisinopril|antidepressants?)";

const first = text => text[0].toUpperCase() + text.slice(1);
const said = text => first(text).replace(/\bi\b/g, "I").replace(/^I(?:m| am)\b/, "I'm");
const as = re => text => re.exec(text) && said(text);

const PLACES = /^(?:alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new (?:hampshire|jersey|mexico|york|orleans)|(?:north|south) (?:carolina|dakota)|ohio|oklahoma|oregon|pennsylvania|rhode island|tennessee|texas|utah|vermont|virginia|washington|west virginia|wisconsin|wyoming|atlanta|austin|baltimore|boston|charlotte|chicago|cincinnati|cleveland|columbus|dallas|denver|detroit|el paso|houston|indianapolis|jacksonville|kansas city|las vegas|los angeles|louisville|memphis|miami|milwaukee|minneapolis|nashville|oakland|omaha|orlando|philadelphia|phoenix|pittsburgh|portland|raleigh|richmond|sacramento|salt lake city|san (?:antonio|diego|francisco|jose)|seattle|st\.? louis|tampa|toronto|tucson|tulsa|vancouver|london|paris|berlin|canada|mexico|england|ireland|scotland|germany|france|spain|italy|australia|japan)(?:,? (?:[a-z]{2}|texas|ohio|florida|california|georgia|oregon|colorado))?$/i;
/** A place as it is written, or "" where it may be none ("we moved to accounting"). */
export const placed = text => { const name = String(text ?? "").trim(); return /^(?:mon|tues|wednes|thurs|fri|satur|sun)day$|^(?:phase|level|room|plan|step|stage)\b/i.test(name) ? "" : /^\p{Lu}/u.test(name) ? name : PLACES.test(name) ? name.split(" ").map(word => word.length === 2 && word !== "el" && word !== "st" ? word.toUpperCase() : first(word)).join(" ") : ""; };
const RULES = [
  // "We adopted a cat, her name is Olive", "we got a dog named Rex".
  text => { const m = kept(String.raw`^(?:i|we)(?:'ve| have)? (?:just |finally )?(?:adopted|got|have|bought|rescued)(?: ourselves| myself)? an? (?:new |little |baby |rescue )?(${PET})(?:,? (?:and )?(?:(?:her|his|its|the) name is|(?:she|he|it)(?:'s| is) (?:called|named)|named|called)) (${NAME})$`, "iu").exec(text); return m && /^\p{Lu}/u.test(m[2]) ? `${/^we/i.test(text) ? "Our" : "My"} ${GROWN[m[1].toLowerCase()] ?? m[1].toLowerCase()} is called ${m[2]}` : null; },
  text => { const m = kept(String.raw`^(my|our) (${PERSON})(?:'s name is| is (?:called|named)) (${NAME})$`, "iu").exec(text); return m && /^\p{Lu}/u.test(m[3]) ? said(text) : null; },
  // "My best friend Carla moved to Denver": where she lives is what stays.
  text => { const m = kept(String.raw`^(my|our) (${PERSON}(?: ${NAME})?) (?:just |recently )?moved to (${NAME})$`, "iu").exec(text); return m && /^\p{Lu}/u.test(m[3]) ? `${first(m[1].toLowerCase())} ${m[2]} lives in ${m[3]}` : null; },
  as(new RegExp(String.raw`^(?:my|our) ${PERSON}(?: ${NAME})? lives (?:with (?:me|us)|alone|next door|nearby|upstairs|downstairs|across the street|down the street|in the same (?:house|building|street))$`, "iu")),
  as(new RegExp(String.raw`^(?:i|we) have (?:\d|one|two|three|four|five|six) (?:kids|children|sons|daughters|boys|girls|grandkids|grandchildren|dogs|cats)(?:,|:) ${NAME}(?:(?:, | and |, and )${NAME})*$`, "iu")),
  as(/^i work (?:nights|days|evenings|weekends|(?:the )?(?:night|day|early|late|evening|graveyard) shifts?|part[- ]time|full[- ]time|from home)(?: (?:at|for|in|as) .{2,60})?$/i),
  as(/^i(?:'m| am) (?:retired|self[- ]employed|hard of hearing|a widow|a widower|a single (?:mom|mum|dad|parent)|a stay[- ]at[- ]home (?:mom|mum|dad|parent)|left[- ]handed|dyslexic)$/i),
  text => { const m = /^(i(?:'m| am) hard of hearing|i have trouble (?:hearing|seeing|reading small (?:text|print|letters)|sleeping|walking(?: far)?))\b(?:,.*)?$/i.exec(text); return m && said(m[1]); },
  as(/^we live in .{2,60}$/i),
  as(new RegExp(String.raw`^(?:i (?:take|am on|have to take|need to take)|i'm on) (?:my |an? )?${PILLS}(?: (?:every|each|twice|once|in the|at|for|before|after|with) .{2,40})?$`, "i")),
  as(new RegExp(String.raw`^i (?:really |just |absolutely )?(?:hate|love|can't stand|cannot stand|don't like|do not like|can't eat|adore) (?:eating |the taste of )?${FOODS}(?: (?:and|or) ${FOODS})?$`, "i")),
  as(new RegExp(String.raw`^i (?:really |just |absolutely )?(?:love|enjoy|like|adore) (?:to go |going )?${HOBBIES}(?: (?:and|or) ${HOBBIES})?$`, "i")),
  as(new RegExp(String.raw`^i (?:play|am learning to play|'m learning to play) (?:the )?${PLAYED}(?: (?:in|on|every|with) .{2,40})?$`, "i")),
  as(/^i don't (?:drink|smoke|drive|eat (?:out|meat|breakfast|sugar))$/i),
  // LASTING-NOTES-2: "my son mateo plays trumpet", "my wife works nights", "my daughter is in third grade".
  text => { const m = kept(String.raw`^(?:my|our) ${KIN}(?:,? ([\p{L}'-]{2,20}),?)? (?:(?:plays|is learning(?: to play)?) (?:the )?${PLAYED}(?: (?:in|on|every|with|for) .{2,40})?|is in (?:\w+ grade|kindergarten|preschool|middle school|high school|college|the (?:army|navy|marines|air force|coast guard))|is (?:a (?:freshman|sophomore|junior|senior|vegetarian|vegan)|dyslexic|hard of hearing|deployed(?: (?:in|to) .{2,30})?|left[- ]handed|retired)|goes to (?!the\b|a\b|work\b|bed\b|sleep\b|school\b)[\p{L}' ]{3,40}|works? (?:nights|days|evenings|weekends|from home|the \w+ shift)(?: (?:at|for|in|as) .{2,50})?|uses a (?:wheelchair|walker|cane)|wears (?:glasses|hearing aids|a hearing aid)|stutters|speaks (?:only )?(?:spanish|english|french|german|italian|portuguese|chinese|mandarin|korean|japanese|vietnamese|tagalog|russian|arabic|polish|hindi))$`, "iu").exec(text); const own = m && withName(text, m[1]); return own && said(own).replace(/\b(?:spanish|english|french|german|italian|portuguese|chinese|mandarin|korean|japanese|vietnamese|tagalog|russian|arabic|polish|hindi|army|navy|marines|air force|coast guard)\b/g, first); },
  as(/^i live (?:alone|by myself|with my (?:parents|mom|mum|dad|mom and dad|sister|brother|grandma|grandpa|grandparents|son|daughter|wife|husband|partner|girlfriend|boyfriend|kids|family|roommates?))$/i),
  text => { const m = kept(String.raw`^((?:my|our) (?:${KIN}|parents|in-laws|kids|grandparents) (?:(?:still |now )?lives? with (?:me|us)|(?:just |recently )?moved in(?: with (?:me|us))?)) ?(?:now|these days|last \w+|(?:\w+ ){2}ago)?(?:,? (?:and )?(?:she|he|they)(?:'s|'re| is| has| are| have)? .*)?$`, "iu").exec(text); return m && said(m[1].replace(/ (?:just |recently )?moved in(?: with (?:me|us))?$/i, " lives with us").replace(/(parents|in-laws|kids|grandparents) lives /i, "$1 live ")); },
  // "We moved to denver last month" is "We live in Denver" a year later.
  text => { const m = /^(i|we) (?:just |recently |finally )?moved (here from|to) ([\p{L}][\p{L}' ,.]{2,30}?)(?:,? (?:last|in|a|this|about|two|three|\d+|from) .*)?$/iu.exec(text), place = m && placed(m[3]); return place ? `${/^i$/i.test(m[1]) ? "I" : "We"} ${/^to$/i.test(m[2]) ? "live in" : "moved here from"} ${place}` : null; },
  as(/^i (?:take care of|am the caregiver for|'m the caregiver for|look after) my (?:mom|mum|dad|mother|father|parents|grandma|grandpa|grandmother|grandfather|husband|wife|brother|sister|grandkids|grandson|granddaughter)$/i),
  as(/^i (?:drive a (?:truck|bus|taxi|cab|school bus|forklift)|clean houses|babysit|nanny|tutor|cut hair|fix cars)(?: for (?:a living|work))?$/i),
  as(/^i (?:use a (?:wheelchair|walker|cane)|(?:can't|cannot) (?:have|drink|eat) (?:gluten|dairy|milk|lactose|caffeine|alcohol|salt|sugar|nuts|peanuts|shellfish|meat|pork))$/i),
  as(/^i(?:'m| am) (?:deaf(?: in (?:one|my \w+) ear)?|blind(?: in (?:one|my \w+) eye)?|colou?r ?blind|a vegetarian|a vegan|learning (?:to (?:play|cook|drive|code|swim|sew|knit) ?[\p{L} ]{0,20}|spanish|english|french|german|italian|japanese|korean|chinese|guitar|piano|sign language)|training for (?:a|my first) (?:marathon|half marathon|5k|10k|triathlon))$/iu),
  as(/^i have a bad (?:knee|back|hip|shoulder|heart|ankle|neck)$/i),
  as(/^i (?:get|wake) up at \d{1,2}(?::\d\d)?(?: ?[ap]m)? (?:every (?:day|morning)|on weekdays|for work)$/i),
  as(/^i want to lose (?:\d+|some|a few) pounds$/i),
  as(/^i wear (?:glasses|contacts|contact lenses|hearing aids|a hearing aid|dentures|size [\w./ ]{1,8}(?: (?:shoes|pants|jeans|shirts|rings?))?|an? \w{1,6} in (?:shirts|pants|shoes|dresses))$/i),
  as(/^my (?:(?:shoe|ring|shirt|pants|dress|hat|waist|neck) size|blood type|wi-?fi name) is .{1,20}$/i),
  as(/^(?:(?:i|we) drive|(?:my|our) (?:car|truck|van) is) an? (?:(?:19|20)\d\d )?(?:\w+ )?(?:honda|toyota|ford|chevy|chevrolet|nissan|hyundai|kia|subaru|mazda|volkswagen|vw|bmw|audi|mercedes|lexus|jeep|dodge|ram|gmc|tesla|volvo|acura|buick|cadillac|chrysler|lincoln|mini|fiat|porsche|mitsubishi|infiniti|renault|peugeot|skoda|seat|opel|vauxhall)\b.{0,30}$/i),
  as(new RegExp(String.raw`^i (?:go to (?:the gym|yoga|bingo|dance class|swim class|my book club|book club|physical therapy|therapy|class)|have (?:yoga|bingo|book club|band practice|choir practice|physical therapy|piano lessons|guitar lessons|dance class)) (?:on|every) (?:${DAYS}|\w+days?)(?: and (?:${DAYS}|\w+days?))*$`, "i")),
  as(/^i was born (?:in|on) (?!a\b|the\b).{2,40}$/i),
  as(/^i(?:'m| am) (?:trying to (?:eat (?:less|more) \w+(?: \w+)?|cut (?:down|back) on \w+(?: \w+)?|lose weight|lose (?:\d+|some|a few) pounds|save money|drink more water)|on a (?:low[- ]\w+|keto|diabetic|paleo) diet)$/i),
];
// Faith is theirs to bring up, and what changes by tomorrow is no note.
const NOT_KEPT = /\b(?:church|mass|temple|mosque|synagogue|bible|pray\w*|god|died|death|cancer|dying|divorc\w*|today|tonight|tomorrow|yesterday|right now|anymore|any more|this (?:week|weekend|morning|month)|so much|song|movie)\b/i;

/** The note one plain sentence about the owner's life would become, or null. */
export function lastingNote(sentence) {
  const text = String(sentence ?? "").replace(/[’‘]/g, "'").replace(/^(?:also|and|oh|btw|fyi|by the way|just so you know|so|well|actually)[,:]? +/i, "").replace(/[.! ]+$/, "").trim();
  if (text.length < 8 || text.length > 160 || NOT_KEPT.test(text)) return null;
  for (const rule of RULES) { const note = rule(text); if (note) return note; }
  return null;
}
