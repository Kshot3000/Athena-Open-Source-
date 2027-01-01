/**
 * LASTING-NOTES-1: of fifty everyday lines that stay true ("we adopted a cat, her name is Olive", "I work nights
 * at the hospital", "I hate mushrooms", "my boss is called Linda"), she offered to keep fourteen (2026-12-31). The
 * others were gone with the chat. Only what is lasting and plainly said is taken: a passing mood, a song somebody
 * loves, a loss or a hard illness in the family and anything about faith are never offered as a note.
 */
const NAME = String.raw`\p{Lu}[\p{L}'-]{1,20}(?: \p{Lu}[\p{L}'-]{1,20})?`;
const PET = "(?:dog|cat|puppy|kitten|rabbit|bunny|hamster|parrot|bird|horse|fish|turtle|guinea pig)s?";
const GROWN = { puppy: "dog", kitten: "cat", bunny: "rabbit" };
const PERSON = String.raw`(?:boss|manager|supervisor|neighbou?r|doctor|dentist|vet|teacher|coach|landlord|landlady|babysitter|cousin|uncle|aunt|co-?worker|colleague|therapist|best friend|stepson|stepdaughter|mother-in-law|father-in-law|(?:older |younger |little |big )?(?:brother|sister)|son|daughter|mom|mum|dad|wife|husband|friend)`;
const DAYS = "(?:mondays|tuesdays|wednesdays|thursdays|fridays|saturdays|sundays|weekends)";
const FOODS = "(?:mushrooms?|onions?|olives|cilantro|coriander|garlic|tomato(?:es)?|peppers|spinach|broccoli|cauliflower|brussels sprouts|cabbage|eggplant|zucchini|beets|peas|beans|lentils|tofu|eggs|cheese|blue cheese|mayo|mayonnaise|mustard|ketchup|pickles|fish|seafood|shrimp|salmon|tuna|anchovies|liver|lamb|pork|beef|chicken|spicy food|hot food|sweet stuff|sweets|chocolate|coconut|raisins|bananas|avocados?|celery|kale|oatmeal|yogurt|coffee|tea|milk|beer|wine|pizza|pasta|sushi|tacos|rice|potatoes|ice cream|licorice|mint|ginger|curry|thai food|indian food|mexican food|italian food|chinese food)";
const HOBBIES = "(?:hiking|fishing|hunting|camping|gardening|cooking|baking|reading|knitting|crocheting|sewing|painting|drawing|dancing|swimming|running|cycling|biking|skiing|golfing|golf|tennis|soccer|football|basketball|baseball|chess|puzzles|crosswords|sudoku|photography|woodworking|birdwatching|bird watching|traveling|travelling|yoga|bowling|boating|sailing|surfing|kayaking|video games|board games|card games|jazz|country music|rock music|classical music|old movies|westerns|mysteries|crime shows|musicals)";
const PLAYED = "(?:guitar|piano|violin|drums|bass|cello|flute|clarinet|saxophone|sax|trumpet|trombone|ukulele|banjo|harmonica|accordion|harp|tennis|golf|soccer|football|basketball|baseball|softball|volleyball|hockey|pickleball|chess|bridge|poker|bingo)";
const PILLS = "(?:(?:blood pressure|heart|thyroid|cholesterol|asthma|allergy|diabetes|sleeping|water|iron|vitamin(?: \\w)?) (?:pills?|tablets?|medicine|medication|meds)|blood thinners?|insulin|metformin|warfarin|statins?|levothyroxine|lisinopril|antidepressants?)";

const first = text => text[0].toUpperCase() + text.slice(1);
const said = text => first(text).replace(/\bi\b/g, "I").replace(/^I(?:m| am)\b/, "I'm");
const as = re => text => re.exec(text) && said(text);

const RULES = [
  // "We adopted a cat, her name is Olive", "we got a dog named Rex".
  text => { const m = new RegExp(String.raw`^(?:i|we)(?:'ve| have)? (?:just |finally )?(?:adopted|got|have|bought|rescued)(?: ourselves| myself)? an? (?:new |little |baby |rescue )?(${PET})(?:,? (?:and )?(?:(?:her|his|its|the) name is|(?:she|he|it)(?:'s| is) (?:called|named)|named|called)) (${NAME})$`, "iu").exec(text); return m && /^\p{Lu}/u.test(m[2]) ? `${/^we/i.test(text) ? "Our" : "My"} ${GROWN[m[1].toLowerCase()] ?? m[1].toLowerCase()} is called ${m[2]}` : null; },
  text => { const m = new RegExp(String.raw`^(my|our) (${PERSON})(?:'s name is| is (?:called|named)) (${NAME})$`, "iu").exec(text); return m && /^\p{Lu}/u.test(m[3]) ? said(text) : null; },
  // "My best friend Carla moved to Denver": where she lives is what stays.
  text => { const m = new RegExp(String.raw`^(my|our) (${PERSON}(?: ${NAME})?) (?:just |recently )?moved to (${NAME})$`, "iu").exec(text); return m && /^\p{Lu}/u.test(m[3]) ? `${first(m[1].toLowerCase())} ${m[2]} lives in ${m[3]}` : null; },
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
