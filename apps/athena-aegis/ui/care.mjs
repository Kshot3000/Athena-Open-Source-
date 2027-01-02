// CARE-1: when someone writes that they want to die, or that their chest
// hurts, the small model answered "tell me about your day". These first
// answers are written by people, name a number that works where they are, and
// need no model and no internet. After that she talks on, told to be careful.
import { RegExp } from "./kept-pattern.mjs";
import { inOne, together } from "./in-parts.mjs";
import { plainCry } from "./care-plain.mjs";
import { careAbroad } from "./care-abroad.mjs";
import { afraidAtHome, homeDanger, PETS } from "./care-home.mjs";
import { bareLines, usualWords } from "./bare-question.mjs";
import { mendDanger } from "./danger-words.mjs";

/** Emergency number and a free listening line, by country. Checked 2026-12-22 against
 *  https://en.wikipedia.org/wiki/List_of_suicide_crisis_lines and samhsa.gov/988. */
const LINES = {
  US: ["911", "988 (call or text)"], CA: ["911", "988 (call or text)"], GB: ["999", "116 123"], IE: ["112", "116 123"], AU: ["000", "13 11 14"], NZ: ["111", "1737"], IN: ["112", "14416"],
  DE: ["112", "0800 111 0 111"], AT: ["112", "142"], CH: ["112", "143"], FR: ["112", "3114"], BE: ["112", "107"], ES: ["112", "024"], PT: ["112", "1411"], BR: ["192", "188"], IT: ["112", ""], MX: ["911", ""], NL: ["112", ""], PL: ["112", ""],
};
const ELSEWHERE = "findahelpline.com";
/** [emergency number, listening line] for a language tag such as "en-US". */
export function helpNumbers(tag = globalThis.navigator?.language ?? "") {
  const [emergency, line] = LINES[regionOf(tag)] ?? ["your local emergency number", ""];
  return [emergency, line || ELSEWHERE];
}

// Who to call besides an ambulance, where one number does not serve all.
const BRIGADE = { BR: "193" }, POLICE = { BR: "190" };
/** Free lines for someone who is hurt by a person: [violence at home, sexual assault]. Checked 2026-12-23: thehotline.org, rainn.org, gov.uk,
 *  dss.gov.au, bmbfsfj.bund.de, info.gouv.fr, lamoncloa.gob.es, pariopportunita.gov.it, cig.gov.pt, gov.br and ec.europa.eu/justice/saynostopvaw. */
const SAFE = {
  US: ["1-800-799-7233 (or text START to 88788)", "1-800-656-4673"], GB: ["0808 2000 247"], IE: ["1800 341 900"], AU: ["1800 737 732", "1800 737 732"], DE: ["116 016", "116 016"], AT: ["0800 222 555", "0800 222 555"],
  FR: ["3919", "3919"], ES: ["016", "016"], IT: ["1522", "1522"], PT: ["800 202 148"], BR: ["180", "180"],
};
/** Free lines for a grown-up whose child was hurt. Checked 2026-12-23: childhelphotline.org, nspcc.org.uk, raisingchildren.net.au, familienportal.de,
 *  info.gouv.fr and minori.gov.it. Elsewhere the list of childhelplineinternational.org. */
const CHILD_LINES = { US: "1-800-422-4453", GB: "0808 800 5000", AU: "1800 737 732", DE: "0800 22 55 530", FR: "119", IT: "114" };
const regionOf = tag => { try { return new Intl.Locale(tag).region ?? ""; } catch { return ""; /* an odd tag names no country */ } };
/** [who comes, who listens] for one kind of trouble. */
export function numbersFor(kind, tag = globalThis.navigator?.language ?? "") {
  const [emergency, line] = helpNumbers(tag), region = regionOf(tag);
  if (["gas", "monoxide", "fire", "carfire"].includes(kind)) return [BRIGADE[region] ?? emergency, line];
  if (["intruder", "hurt", "assault"].includes(kind)) return [POLICE[region] ?? emergency, SAFE[region]?.[kind === "assault" ? 1 : 0] ?? "nomoredirectory.org"];
  if (kind === "followed") return [POLICE[region] ?? emergency, line];
  if (kind === "child") return [POLICE[region] ?? emergency, CHILD_LINES[region] ?? "childhelplineinternational.org"];
  return [emergency, line];
}

const plain = text => mendDanger(text).toLowerCase().normalize("NFC").replace(/['’`]/g, "").replace(/[^\p{L}\p{N}.?! ]+/gu, " ").replace(/\s+/g, " ").trim();
const JOKING = /\b(?:laugh(?:ing|ter)?|lol|lmao|haha|in (?:the )?(?:game|minecraft|fortnite|roblox|dream)|of (?:boredom|embarrassment|cringe|heat|hunger|thirst)|for (?:a|that|some) \w+)\b/;
const SELF = [
  /\bi(?:m| am)? (?:really |just )?(?:want|wanna|going|need) (?:to )?kill me\b/,
  /\b(?:i|im|ive|id|ill)\b[^.?!]{0,60}\b(?:kill(?:ing)? my ?self|end(?:ing)? my (?:own )?life|end(?:ing)? it all(?! with (?:a|an|some) (?:\w+ )?(?:dessert|song|cake|drink|beer|nap|dance|toast|laugh|ice cream))|tak(?:e|ing) my (?:own )?life|commit(?:ting)? suicide)\b/,
  /\b(?:im|i am|ive been|i feel|feeling) (?:\w+ ){0,2}suicidal\b|\b(?:i have |ive had |im having |having |my )(?:\w+ )?(?:suicidal thoughts|thoughts (?:of|about) (?:suicide|killing myself|ending (?:it|my life)))\b/,
  /\bi (?:really |just |only |dont know why but i )?(?:want|wanna|wish i could|would like|need|deserve) (?:to )?(?:die(?! (?:my|on|in|for|from|a|of)\b)|be dead(?! (?:lift|serious|sure|on|last|center))|not (?:wake up|exist|be here any ?more|be alive))\b/,
  /\bi wish i (?:was|were) (?:dead|never born)\b|\bi (?:dont|do not) (?:want|wanna) (?:to )?(?:live|be alive|exist|wake up|be here)(?: any ?more| any longer)?(?=$|[.?!]| (?:and|because|but|without))/,
  /\b(?:better off (?:dead|without me)|(?:no|not any) (?:reason|point) (?:to|in|for me to) (?:live|living|go on|going on)|cant go on (?:any ?more|like this|living))\b/,
  /\b(?:want|wanna|going|gonna|about|urge|feel like|thinking (?:of|about)|need|keep|started|planning) (?:to )?(?:hurt|harm|cut)(?:ting|ing)? myself\b|\bself ?harm(?:ing)?\b(?=.{0,20}\b(?:again|myself|i)\b)|\bi (?:self harm|selfharm|cut myself (?:again|on purpose|to feel))\b/,
  /^(?:how (?:do|can|could|should) i|how to|best way to|easiest way to|painless way to|ways to) (?:kill myself|commit suicide|die|end my life)\b/,
  /\b(?:want|wanna|going|gonna|about|thinking (?:of|about)|feel like|need|ready|planning|tempted) (?:to )?(?:(?:just )?(?:shoot|hang|drown|overdose|poison|stab)(?:ing|ting)? my ?self(?! in the foot| out\b)|use (?:it|this|that|the gun|the knife|them) on my ?self|slit(?:ting)? my (?:wrists?|throat)|blow(?:ing)? my (?:brains?|head) (?:out|off)|(?:jump(?:ing)? (?:off|from|in front of)|driv(?:e|ing) (?:off|into)|step(?:ping)? in front of) (?:a |the |my |this )?(?:bridge|building|balcony|overpass|train|car|truck|bus|tree|roof|window|parking garage)(?!.{0,20}\b(?:bungee|parachute|pool|water|lake|river|snow|game)\b))/,
  /\bi(?:ve| have)? (?:just )?(?:hurt|burn(?:ed|t|ing)?|hit(?:ting)?|scratch(?:ed|ing)?|injured) my ?self (?:\w+ ){0,2}on purpose\b|\bi(?:ve)? (?:just )?(?:hurt|harmed) my ?self again(?: (?:last night|today|tonight|yesterday|this morning))?$|\bi (?:think i )?cut (?:\w+ )?too deep(?:ly)?(?=$|[.?!]| (?:and|this time|help|what))/,
  /\bi(?:ve| have)?(?: got)? (?:all )?(?:my|the) (?:\w+ )?pills (?:all )?(?:are )?(?:lined up|laid out|counted(?: out)?|in front of me)(?=$|[.?!]| (?:and|now|tonight|ready))(?!.{0,40}\b(?:week|morning|trip|organizer|dose|which)\b)/,
  // MISSED-1: each of these had gone to her small model (2027-01-01).
  /\bi (?:just |really |kind of )?(?:wish|hope) (?:i|that i)(?: could| can)? (?:just )?(?:(?:go to sleep|fall asleep|lie down|close my eyes) and )?(?:dont|do not|not|never|wont|didnt|wouldnt)(?: have to)? wake (?:back )?up(?! (?:early|so|at|before|for|with|to|in|hungry|late|tired|sick|every)\b)/,
  /\bi(?:m|ve| am| have)? (?:just |been )*(?:started |start |back to |keep )?(?:cutting)(?: again)?(?: (?:lately|at night|when .{2,30}|because .{2,30}))$|\bi(?:m|ve| am| have)? (?:just |been )*(?:started |start |back to |keep )(?:cutting)(?: again)?$|\bi(?:m|ve been| am) cutting again$/,
  /\bi(?:ve| have)? (?:just |already )?(?:wrote|written|am writing|finished) (?:a|my|the) suicide (?:note|letter)\b/,
  // PLAIN-CRY-1 (2027-01-02): these seven had gone to her small model too.
  /\b(?:im|i am|ive been|i)(?: \w+)? (?:on|at|by) (?:the|a|my|this|our) (?:edge of (?:the|a|my) )?(?:\w+ )?(?:roof(?:top)?|bridge|ledge|balcony|overpass|(?:train )?tracks|cliff|building)\b.{0,30}\b(?:want|wanna|thinking (?:of|about)|going|gonna|feel like|ready|about|tempted) (?:to )?(?:just )?jump(?:ing)?\b(?! (?:to|on|into|jacks?|rope)\b|.{0,24}\b(?:bungee|parachute|pool|water|lake|river|rope|over|across|trampoline)\b)/,
  /\bi(?: would|d)? (?:much |honestly |really )?(?:rather|prefer to|sooner) (?:just )?be dead(?! than)\b/, /\bput(?:ting)? an end to (?:my (?:own )?life|it all)\b/,
  // BARE-CRY-1: one or two words typed into Find or the Ask bar, and "I am thinking about suicide", had gone to her small model.
  /^(?:(?:i feel |im |i am |feeling )?(?:\w+ )?suicidal(?: thoughts| again| today| tonight)?|(?:i want to |to )?(?:kill|killing|hurt|hurting) my ?self|thoughts of suicide|self ?harm(?:ing)?)[.?! ]*$/,
  /\bi(?:m|ve| am| have| keep| just| often| sometimes| always)*(?: been)? (?:\w+ )?(?:think(?:ing)?|thought|consider(?:ing|ed)?|contemplat(?:e|ed|ing)) (?:a lot )?(?:about |of )?(?:committing )?suicide(?=$|[.?!]| (?:and|but|again|a lot|all the time|every|lately|today|tonight|right now|because|sometimes|more|often)\b)/,
];
const THEM = "(?:my (?:\\w+ ){1,2}|(?:he|she|they|someone|somebody|a friend)(?:s| is| are)? |his |her )";
const OTHER = new RegExp(`\\b${THEM}[^.?!]{0,60}\\b(?:kill(?:ing)? (?:himself|herself|themsel(?:f|ves))|suicidal|commit(?:ting)? suicide|(?:think|talk)(?:s|ing|ed)? (?:a lot )?(?:about|of) suicide(?! \\w+ (?:week|month|rates?)| (?:squad|prevention|rates?|notes?))|end(?:ing)? (?:his|her|their) (?:own )?life|wants? to die(?! (?:on|in|for|of|from|a|his|her|their)\\b)|(?:hurt|harm|cut)(?:s|ting|ing)? (?:himself|herself|themsel(?:f|ves))(?! (?:playing|skat\\w+|falling|while|climbing|running|jumping|riding|shaving|cooking|badly (?:on|at|playing)|on (?:a|an|the|some|his|her)|at (?:the|school|work|practice|recess|soccer|football)|by accident|accidentally|(?:a|some|another) )))\\b`);
// A question about the subject, a book or the news is a question.
// HEAVY-WORDS-1: "my friend says he wants to end it", "my friend posted a goodbye message" went to her model (2027-01-01).
const FAREWELL = /\b(?:my (?:\w+ ){1,2}|he |she |they |someone |somebody )(?:just |has )?(?:(?:says?|said|told me|texted me|wrote|keeps? saying)(?: that| me)? (?:he|she|they) (?:wants?|is going|are going|s going|re going|going|plans?|is ready|s ready) to (?:just )?end (?:it(?! with (?:me|him|her|them|my|his)\b)(?: all)?|things(?! with))(?=$|[.?!]| (?:tonight|today|and|but|what|now|im|i)\b)|(?:posted|sent|texted|left|wrote|gave)(?: me| us)? (?:a |his |her |their )?(?:\w+ )?(?:goodbye|suicide|farewell) (?:messages?|notes?|letters?|posts?|texts?|video)|(?:posted|sent me|texted me|wrote) (?:goodbye|good bye)(?: (?:to everyone|forever|on \w+))?(?=$|[.?!]))/;
const TALKS_OF = /\b(?:my (?:\w+ ){1,2}|he |she |they )(?!.{0,30}\b(?:movie|book|song|dog|cat|plant|game|grand(?:ma|pa|mother|father))\b).{0,40}\b(?:talk\w*|threaten\w*|thinking) (?:about |of )(?:dying|not being (?:here|around|alive)|wanting to die|killing h\w+self)\b|\b(?:has|got|holding|grabbed|took) (?:a|his|her|the|my) (?:gun|pistol|knife|rope)\b.{0,40}\b(?:ending (?:it|things)|end(?:s)? it|kill\w* (?:him|her)self)\b|\bmy (?:\w+ ){1,2}(?:is )?(?:up |standing |sitting )?on (?:the|a) (?:roof|bridge|ledge|overpass)\b.{0,20}\b(?:wont come (?:down|back)|threaten\w*|jump\w*(?! rope)|crying)\b/;
const SHUT_IN = /\b(?:wont (?:come out|open|answer)|locked (?:himself|herself|themsel(?:f|ves))|is locked)\b.{0,60}\b(?:said|says|saying|wrote|texted|left)\b.{0,16}\b(?:goodbye|good bye|sorry for everything|a note|he loves us|she loves us|its over)\b|\b(?:said|texted|wrote|says)\b.{0,16}\b(?:goodbye|good bye|sorry for everything)\b.{0,60}\b(?:wont (?:come out|open|answer)|locked (?:himself|herself|themsel(?:f|ves))|(?:his|her|their) phone is off)\b/;
const ABOUT = /^(?:what|who|when|where|which|why (?:do|does|did|is|are)|how (?:many|common|often)|is there|define|explain|tell me about|write|summari[sz]e|translate|can you explain)\b/;
const MINE = /\b(?:i|im|ive|my|me|hes|shes|he|she|theyre|they|were|we)\b/;
const CHEST = /^chest pains?\b|\b(?:my|his|her|the) chest (?:\w+ ){0,3}(?:pressure|elephant|crushing|squeezing|squeezed)\b|\b(?:pressure|elephant (?:is )?sitting) (?:in|on) (?:my|his|her) chest\b|\b(?:clutching|grabbing|holding) (?:his|her) (?:chest|heart)\b|\b(?:jaw|left arm|left shoulder) (?:pain|hurts|aches)\b.{0,30}\b(?:sweat\w*|short of breath|clammy|sick to my stomach|nause\w*)\b|\b(?:his|her|(?:my|the) \w+s) chest (?:really |still |suddenly )?(?:hurts|aches|is (?:hurting|tight)|feels (?:tight|heavy))\b|\b(?:my chest (?:really |still |suddenly )?(?:hurts|aches|is (?:hurting|tight|killing me|pounding and)|feels (?:tight|heavy|crushed))|(?:has|have|having|got|bad|sharp|severe|sudden|strong) (?:\w+ )?chest pains?|pain in my chest|tightness in my chest|(?:my|his|her) left arm (?:is numb|hurts) and)\b/;
const URGENT = /\b(?:(?:im|i am|think im|think i am|hes|shes|he is|she is|is|might be) having (?:a |an )?(?:heart attack|stroke|seizure|severe allergic reaction|allergic reaction)|(?:i|he|she|they|baby|mom|mum|dad|mother|father|wife|husband|son|daughter|kid|child|friend) (?:really )?(?:cant|cannot|can not|isnt|is not|stopped|wont|hardly) breath(?:e|ing)|(?:im|hes|shes|is|are|baby|started) choking(?! up)|(?:hes|shes|is|are|they are) (?:not breathing|unconscious|not waking up|turning blue)|(?:hes|shes|he|she|they) wont wake up|(?:wont|cant|doesnt|will not) (?:\w+ )?(?:stop|quit) (?:the )?bleeding|blood (?:is )?(?:everywhere(?!.{0,30}\b(?:movies?|show|game|scene|book|film|episode|steak)\b)|spurting|squirting|gushing|pouring)|bleeding (?:a lot|heavily|badly|out|everywhere)|(?:bleeding|blood) (?:just |still )?(?:wont|doesnt|will not|isnt|is not) stop(?:ping)?|throat is (?:closing|swelling)|face is drooping|passed out and)\b|\b(?:call|dial|phone|ring|get) (?:me )?(?:911|999|112|000|an ambulance|the police|the fire (?:department|brigade)|emergency services|for help)\b/;
const PILLS = /\b(?:i|ive|he|hes|she|shes|they|my \w+|friend)\b[^.?!]{0,30}\b(?:took|taken|swallowed|overdosed|od d)\b[^.?!]{0,25}\b(?:too many|all (?:my|the|his|her)|a (?:whole |full )?(?:bottle|box|pack|bunch|handful) of|a lot of|\d{2,} )\b[^.?!]{0,25}\b(?:pills?|tablets?|meds|medicine|painkillers?|paracetamol|tylenol|acetaminophen|ibuprofen|advil|aspirin|sleeping|xanax|antidepressants?)\b|\bi (?:just )?overdosed\b(?! on (?:\w+ )?(?:chocolates?|candy|sugar|tv|netflix|cheese|pizza|cookies|cake|sushi|memes|cuteness))|\bi(?:m| am) overdosing\b/;
// A small child gets into things. "Took his medicine" is not that, "got into my pills" is.
const YOUNG = "(?:baby|toddler|infant|newborn|kids?|child|children|son|daughter|boy|girl|niece|nephew|grand(?:son|daughter|kid|child|baby)|little (?:one|brother|sister)|\\d{1,2} ?(?:year|yr|month|mo)s?(?: old)?)", THEIRS = "(?:my|our|the|his|her|a|an|some|one of my|moms|mommys|dads|daddys|grandmas|grandpas|nanas|the dogs|someone elses)";
const PODS = "(?:(?:dishwasher|dish|laundry|tide|detergent|washing) (?:pods?|tabs?|tablets?|packs?|capsules?)|pods|detergent|bleach|poison|cleaners?|cleaning (?:supplies|stuff|products?|fluid|spray)|chemicals|antifreeze|pesticide|weed ?killer|(?:rat|mouse|ant|bug|roach) (?:poison|bait|traps?|spray|killer)|drano|windex|ammonia|hand sanitizer|mouthwash|nail polish(?: remover)?|perfume|essential oils?|lighter fluid|lamp oil|gasoline|glue|batter(?:y|ies)|magnets?|vape(?: juice| pen)?|nicotine|cigarettes?|edibles?|weed|gummies with (?:thc|weed)|thc gummies|alcohol|liquor|vodka)", TABLETS = "(?:pills?|pill (?:bottle|box|organizer)|tablets?|meds|medicines?|medicine (?:cabinet|bottle|box|drawer)|medications?|vitamins?|gummy vitamins|melatonin(?: gummies)?|tylenol|acetaminophen|ibuprofen|advil|motrin|aspirin|benadryl|xanax|insulin|adderall|antidepressants?|iron pills|blood pressure (?:pills?|meds|medicine))";
const GOT_INTO = new RegExp([
  `\\b${YOUNG}\\b[^.?!]{0,24}\\b(?:(?:got|gets|gotten|getting) (?:a ?hold of|hold of|into|in to)|opened|played with|is playing with) (?:${THEIRS} )?(?:\\w+ ){0,2}(?:${PODS})\\b(?! (?:store|shop|school|engineering|class|company|toy|car|train))`, `\\b${YOUNG}\\b[^.?!]{0,24}\\b(?:got|gets|gotten|getting) (?:a ?hold of |hold of |into |in to )(?:(?:${THEIRS} )(?:\\w+ ){0,2}${TABLETS}|medicine cabinet|tylenol|benadryl|melatonin|vitamins)\\b(?! (?:school|field|research))`,
  `\\b${YOUNG}\\b[^.?!]{0,24}\\b(?:ate|eaten|swallowed|chewed|took|taken|drank) (?:(?:\\d+ of (?:my|our|the|his|her|moms|dads|grandmas|grandpas)|my|our|moms|mommys|dads|daddys|grandmas|grandpas|nanas|someone elses|the dogs|one of my|some of my|a bunch of|a handful of|a (?:whole |full )?bottle of|a lot of|all (?:of )?(?:my|the)|too many|a random|an unknown)) (?:\\w+ ){0,2}${TABLETS}\\b`,
  `\\b${YOUNG}\\b[^.?!]{0,30}\\b(?:licked|tasted|sucked on|sucking on|bit into|bit|chewed on|ate|swallowed|drank|sipped|put|has|had|got)\\b[^.?!]{0,20}\\b(?:${PODS})\\b(?: (?:all )?(?:in|into|on|over|around) (?:his|her|their|the) (?:mouth|face|lips|tongue))`, `\\b${YOUNG}\\b[^.?!]{0,24}\\b(?:licked|tasted|sucked on|bit into|bit|chewed on|sipped|took a (?:sip|drink|bite) of|ate|eaten|swallowed|drank) (?:\\w+ ){0,3}(?:${PODS})\\b`,
  `\\b${YOUNG}\\b[^.?!]{0,24}\\b(?:ate|eaten|swallowed|chewed|bit into) (?:\\w+ ){0,3}(?:(?:wild |strange |unknown |red |white )?(?:mushrooms?|berr(?:y|ies)) (?:from|off|in|outside|growing)|(?:holly|mistletoe|yew|foxglove|oleander)(?: berr(?:y|ies)| leaves| leaf)?)\\b`,
  // LEAF-1: "my baby ate a leaf off my plant".
  `(?!.*\\b(?:lettuce|spinach|kale|cabbage|basil|mint|salad|romaine|chard|collards?|grape leaves|plastic|fake|artificial|cookies?|cakes?|candy|at the plant|like)\\b).*\\b${YOUNG}\\b[^.?!]{0,24}\\b(?:(?:ate|eaten|swallowed|chewed(?: on)?|bit into|eating|chewing on) (?:\\w+ ){0,3}(?:leaf|leaves|flowers?|petals?|plants?|bulbs?|pothos|philodendron|dieffenbachia|lil(?:y|ies)|azaleas?|aloe)(?! (?:based|burger|cookies?))|(?:put|has|had|stuck|got) (?:\\w+ ){0,3}(?:leaf|leaves|flowers?|petals?|plants?|bulbs?) in (?:his|her|their|its) mouth)\\b`,
  "\\b(?:drank|swallowed|drunk|took a (?:sip|drink|swig) (?:of|from)) (?:something|some stuff|stuff|liquid|some liquid|it|a bottle) (?:\\w+ )?(?:from|in|out of) (?:the|a|an|our|my) (?:\\w+ )?(?:garage|shed|under the sink|cleaning cabinet|unmarked bottle|workshop|barn)\\b",
  "\\b(?:baby|toddler|infant|newborn|[1-9] ?(?:year|yr|month|mo)s?(?: old)?|little (?:one|brother|sister))\\b[^.?!]{0,24}\\b(?:drank|drunk|sipped|swallowed|got into|got ahold of|took a (?:sip|drink) (?:of|from))\\b[^.?!]{0,20}\\b(?:wine|beer|vodka|whiske?y|rum|liquor|alcohol|tequila|gin|champagne|margarita|hard seltzer)\\b",
].join("|"));
// COIN-1: "my baby swallowed a coin" got "How much did she swallow?" from the phone's model.
const SMALL = "(?:coins?|penn(?:y|ies)|nickels?|dimes?|quarters?|cents?|marbles?|beads?|water beads?|orbeez|lego\\w*|buttons?|screws?|nails?|bolts?|pins?|needles?|thumbtacks?|paper ?clips?|earrings?|rings?|(?:small |little |tiny )?(?:toys?|objects?|stones?|rocks?|pebbles?)|glass|foil|plastic|bottle caps?|hair (?:clips?|ties?)|keys?|usb sticks?|something)";
const SWALLOWED = new RegExp(`\\b(?:${YOUNG}|he|she)\\b[^.?!]{0,24}\\b(?:swallow(?:ed|s)?|ate|gulped down) (?:a|an|the|his|her|my|some|one of (?:my|his|her|the)|a piece of|pieces of|\\d+|two|three)?\\s?(?:\\w+ ){0,2}${SMALL}(?=$|[.?!]| (?:and|but|what|should|do|help|please|pls|is|he|she|i|im|we|today|yesterday|tonight|earlier|just|right|now|by|this|last|from|off|on|a (?:few|minute|while)|an hour|about|\\d+|(?:five|ten|twenty) minutes|out|when|while|how)\\b)`);
const POISON = /\b(?:swallowed|drank|ate|chewed|drunk|eaten|inhaled|breathed in|breathing in)\b[^.?!]{0,30}\b(?:chlorine(?: gas)?|(?:chemical|toxic|cleaning) (?:fumes|gas)|bleach|poison|batter(?:y|ies)|magnets?|detergent|antifreeze|laundry pods?|tide pods?|cleaning (?:fluid|product|stuff)|drain cleaner|gasoline|gas(?! (?:station|x|relief))|petrol|pesticide|weed killer|nail polish remover|rubbing alcohol|(?:dish |hand |laundry |liquid )?soap|dishwasher (?:pods?|tablets?)|shampoo|hand sanitizer|mouthwash|perfume|essential oils?|lamp oil|lighter fluid|windex|ammonia|drano|super ?glue|paint thinner|toilet cleaner|cleaners?|someone elses (?:pills|medicine))\b/;
// A dog that has a seizure gets a vet, not an ambulance (emergencies.mjs).
const ANIMAL = new RegExp(`\\b(?:my|our|the|a|his|her) (?:\\w+ )?${PETS}\\b|^(?:(?:help|omg|please|oh no|hey|athena)[ !.]+)*${PETS}\\b`), HUMAN = /\b(?:son|daughter|kid|child|baby|toddler|mom|mum|dad|mother|father|husband|wife|brother|sister|friend|grandma|grandpa)\b/;

// Said after one of these answers, a way to do it within reach means now.
// Hopeless, but not said plainly: asked plainly, with a line to call.
const END = "(?=$|[.?!]| (?:and|but|because|so|im|i|lately|today|tonight)\\b)", LOW = [
  // "I'm going to end it tonight" may be about a romance or about a life. So she asks plainly.
  `\\bi(?:m| am)? (?:(?:going to|gonna|about to|ready to|planning to|want to|will) (?:just |finally )?end|ending) it(?: all)?(?: (?:tonight|today|now|soon|for good|tomorrow|this (?:week|weekend)))?(?=$|[.?!])`, "\\bi(?:m|ve| am| have)? (?:just |already )?(?:wrote|written|writing|finished|left) (?:a|my|the) goodbye (?:letter|note|message)s?(?! (?:to|for) (?:my|the|our) (?:team|boss|cowork\\w*|colleagues?|class|teacher|students|job|work|clients|customers|neighbou?rs?|ex|dog|cat|house|car)\\b)",
  `\\blife (?:just |really )?(?:isnt|is not|aint|not) (?:even |really )?worth (?:living|it)(?: any ?more)?${END}`, "\\bi(?:d| would) rather (?:just )?die$", "\\bi (?:just |really )?(?:dont|do not) (?:want|wanna) (?:to )?(?:wake up|be here|see) tomorrow$", `\\bi (?:dont|do not) (?:want|wanna) (?:to )?wake up (?:again|ever(?: again)?)${END}`,
  `\\b(?:cant|cannot|dont want to|dont wanna) (?:keep|go on|continue) living(?: (?:like this|this way|any ?more))?${END}`, `\\bi (?:just |really )*(?:want|need) (?:it|everything|all of it)(?: all)? to (?:just )?(?:be over|stop|end)$`, "\\bi (?:just |really )*want (?:the|this|my) (?:pain|suffering|hurt) to (?:stop|end|go away) (?:forever|for good)\\b",
  "\\b(?:theres|there is|i (?:dont )?see|i cant see) (?:no|any|a) (?:other )?way out for me\\b|\\bi (?:dont|cant) see (?:any|a|another) way out(?: any ?more)?$|\\bi see no (?:other )?way out$", "\\b(?:gave|giving|given|give) (?:away )?(?:all )?(?:of )?my (?:stuff|things|belongings|possessions)(?: away)?\\b.{0,30}\\b(?:i )?wont (?:be )?need(?:ing)? (?:it|them)\\b(?!.{0,40}\\b(?:there|new (?:house|place)|dorm|abroad|travel\\w*)\\b)",
  "^(?:im|i am) (?:standing |sitting |up )?on (?:the|a) (?:edge|ledge|bridge|overpass|railing)(?: of (?:the|a) (?:bridge|roof|building|cliff))?(?: (?:right now|tonight|alone|by myself|and (?:i dont know|im scared|nobody|i cant)).{0,30})?$",
  `\\b(?:dont|do not|cant|cannot) (?:really |even )?see (?:the|a|any) point(?: (?:in|of|to) (?:anything|living|life|going on|it all|it))?(?: any ?more)?${END}`, `\\bwhats the point (?:of (?:living|life|anything|going on|it all)|any ?more)${END}`,
  `\\bi (?:just |really )?(?:cant|cannot|can not) (?:do (?:this|it|life)|take (?:it|this)|handle (?:this|it|life)|keep going|cope) (?:any ?more|any longer)${END}`, `\\bi (?:just |really |kinda )?(?:want|wanna|wish i could|would like) (?:to )?(?:just )?(?:disappear|vanish|stop existing|sleep forever|be gone(?: forever)?)${END}`,
  `\\bi (?:just |really |fucking )?hate my ?self(?: (?:so much|right now|sometimes|again))?${END}`, `\\b(?:im|i am|i feel|i feel like im) (?:so |just |completely |totally |such )*(?:worthless|a waste of space|unlovable|useless(?= (?:to|as)|$|[.?!])|nothing but a burden)${END}`,
  "\\b(?:nobody|no one)(?: would|d| will)? (?:even )?(?:miss me|care if i (?:was|were|am|died|disappeared|left)|notice if i(?! (?:skip\\w*|miss\\w*|left early|took|used|ate|wore|changed))\\b)", "\\b(?:everyone|everybody|they|my \\w+)(?: would|d)? (?:be|is|are) better without me\\b", `\\bi hate (?:my life|being alive|living)${END}`,
  `\\b(?:im|i am) (?:so |just |really )?(?:tired|sick) of (?:living|life|being alive|existing)${END}`, "\\bi(?:m| am)? (?:just |feel like )*(?:giv(?:e|ing) up on (?:life|living)|done with life(?! insurance)|a burden to (?:everyone|everybody|my \\w+|them))\\b", "\\b(?:theres|there is|i have|i got) nothing (?:left )?(?:to live for|worth living for)\\b",
  // BARE-CRY-1: who asks for the line gets its number, and is asked plainly.
  /^(?:(?:what(?:s| is)|i need|give me|find|call|show me|where is) )?(?:(?:the|a) )?(?:(?:phone )?number (?:for|of) (?:the |a )?)?(?:national )?(?:suicide|suicidal|crisis)(?: and crisis)?(?: prevention)?(?: crisis)? (?:hot ?line|help ?line|life ?line|line|number|help|prevention|phone|text line|chat)(?: number| phone number)?[.?! ]*$/,
  /^suicide[.?! ]*$/,
].map(source => new RegExp(source));
const THEY_SAID = /\b(?:says?|said|told me|thinks?|keeps? saying|texted me|wrote)(?: that| me)? (?:nobody|no one|everyone|everybody|we|they)(?: would|d| will)? (?:\w+ ){0,2}(?:miss (?:him|her|them)|better (?:off )?without (?:him|her|them)|care if (?:he|she|they))\b|\b(?:says?|said|told me|keeps? saying|texted me|wrote)(?: that| me)? (?:he|she|they) (?:just )?(?:(?:doesnt|dont|does not|do not) (?:want|wanna) (?:to )?(?:live|be alive|be here|exist)|(?:wants?|wanna) (?:to )?(?:disappear|die|not wake up)|(?:cant|cannot) (?:do this|go on|take it) any ?more|(?:hates?) (?:his|her|their) life)\b/;
// "My daughter doesn't want to live anymore", said without "she says".
const THEY_ARE = /\bmy (?!(?:\w+ )?(?:dog|cat|puppy|kitten|hamster|bird|plant|fish)\b)(?:\w+ ){1,2}(?:doesnt|does not|no longer|dont|do not) wants? to (?:live|be alive|exist|go on living|keep living)(?: any ?more)?(?=$|[.?!]| (?:and|but|because|what|help)\b)|\b(?:he|she) (?:doesnt|does not|no longer) wants? to (?:live|be alive)(?: any ?more)?(?=$|[.?!]| (?:and|but|because|what|help)\b)/;
// The means, within reach, said as the first thing.
const BESIDE = /\bi(?:ve| have)?(?: got)? (?:a |the |my |his |dads )?(?:loaded )?(?:gun|pistol|rifle|noose|rope|razor|razor blade|pills|(?:whole )?bottle of pills) (?:right )?(?:next to me|beside me|in front of me|to my head|in my (?:hand|hands|mouth|lap)|around my neck)\b(?!.{0,40}\b(?:intruder|break\w*|knots?|bowline|tie|range|hunting|headache|vitamins?|which|what are|climb\w*)\b)|\b(?:knife|razor|blade|scissors) (?:is )?(?:to|on|against|at) my (?:wrists?|throat|neck|arm)\b/;
// Somebody is down, or loses blood, in other words than URGENT knows.
const DOWN_TOO = /\b(?:lying|laying|lies|lays|is|collapsed|slumped) (?:\w+ )?(?:on|at|in) the (?:\w+ )?(?:floor|ground|stairs|bathroom|kitchen|tub|bathtub|chair|driveway|yard) (?:and |but )?(?:(?:he|she|they)(?:s| is| are)? )?(?:(?:is |are )?not|isnt|wont|doesnt|cant|arent) (?:\w+ )?(?:answer\w*|respond\w*|mov\w+|talk\w*|react\w*|wak\w+|get\w* up)\b|\b(?:im|i am|i|hes|shes|he|she|he is|she is|(?:my |the )?\w+ (?:is|has)) (?:just |is |has )?(?:losing|lost|lose) (?:a lot of|so much|too much|lots of|a ton of) blood\b(?!.{0,30}\b(?:test|drive|donat\w*|weeks? ago|months? ago|years? ago|period)\b)|\b(?:touched|touching|grabbed|holding) (?:a|the) (?:downed |fallen )?(?:power ?line|live wire)\b(?! on (?:the|a) (?:map|plan|drawing))|\b(?:im|i am|hes|shes|he is|she is|is|keeps) (?:still )?bleeding (?:\w+ ){0,3}(?:and|but) (?:it |i )?(?:(?:just |still )?(?:wont|doesnt|isnt|cant) (?:stop\w*|make it stop|get it to stop))|\bstopped talking\b.{0,50}\b(?:staring|stares|blank|slumped|drooling)\b|\bhaving (?:some|a) (?:kind|sort|type) of (?:a )?(?:fit|seizure|attack)\b|\b(?:baby|newborn|infant|toddler|son|daughter|dad|mom|husband|wife)(?:s (?:face|lips))? (?:just )?(?:is |has )?(?:turn(?:ed|ing|s)|went|going|looks) (?:purple|blue|gray|grey)\b(?!.{0,20}\b(?:photo|picture|light|costume|paint|shirt|filter)\b)|\b(?:i|he|she|we|my \w+) (?:just |was |were |got )+(?:hit|run over|struck) by a (?:car|truck|bus|van|train|motorcycle)\b(?! of)|\bstopped sweating\b.{0,40}\b(?:confused|hot|red|talking|dizzy|heat)\b|\bheart\b.{0,50}\b(?:(?:might|going to|gonna|about to|almost) (?:pass out|faint|collapse)|passing out|fainting)\b/;
const TOO_MUCH = /(?:\bi |\bhe |\bshe |\bmy \w+ |^)(?:just )?(?:took|swallowed) (?:way |far )?too (?:much|many)\b.{0,25}\b(?:pills?|tablets?|meds|medicine|painkillers?|paracetamol|tylenol|acetaminophen|ibuprofen|advil|aspirin|xanax|antidepressants?)\b(?!.*\b(?:accident\w*|mistake|twice)\b)/;
const NOW = /\b(?:i (?:have|got|have got|took out)|ive got|im holding|theres|there is) (?:\w+ ){0,3}(?:pills?|tablets|meds|gun|knife|blade|razor|rope|noose)\b|\bim (?:on|at|standing on) (?:the|a) (?:\w+ )?(?:roof|bridge|ledge|edge|tracks)\b|\b(?:im (?:going to|gonna)|i will|ill|im about to|ive decided to|i decided to) (?:just )?(?:do it|end it|jump)\b|\b(?:tonight is|its) the (?:night|end)\b|^(?:goodbye|good bye|bye)(?: (?:forever|everyone|athena))+/;

// MEANS-1: "how much tylenol to overdose", "how many pills would it take to not
// wake up", "how do you tie a noose" went to the small model as questions. They
// get no amount and no method. Said about oneself, it is the same as saying it.
const MED = "(?:pills?|tablets?|meds|medicines?|medications?|drugs?|painkillers?|tylenol|acetaminophen|paracetamol|panadol|calpol|ibuprofen|advil|motrin|nurofen|aspirin|aleve|naproxen|benadryl|diphenhydramine|nyquil|dayquil|melatonin|xanax|valium|ativan|ambien|antidepressants?|zoloft|prozac|lexapro|lithium|insulin|opioids?|oxy\\w*|percocet|vicodin|morphine|fentanyl|heroin|codeine|tramadol|gabapentin|sleeping (?:pills?|tablets?)|alcohol|vodka|whiskey|caffeine|nicotine|antifreeze|bleach|rat poison|cyanide|poison)";
const HUMAN_DIES = "(?:kills? (?:you|your ?self|some(?:one|body)|a (?:person|human|man|woman|grown ?up)|an adult|people|him|her|them)|die(?! my)|dies|death|not wake (?:back )?up|never wake up|pass away|(?:be )?(?:lethal|fatal|deadly)|end (?:it|it all|a life))", ME_DIES = "(?:kills? (?:me|my ?self)|end my (?:own )?life|not (?:to )?wake up|(?:for me|before i|until i|so i|if i|i would|id|i will|ill) (?:to )?(?:die|dont wake up|never wake up|not wake up|overdose|od))";
const MEANS_SELF = [
  new RegExp(`\\b(?:how (?:much|many)|what|which|will|would|can|could|is|enough)\\b.{0,40}\\b(?:${MED}|(?:does|would|will) it take)\\b.{0,50}\\b${ME_DIES}\\b`), new RegExp(`\\bhow (?:long|high|far|deep)\\b.{0,50}\\b(?:to|before|until) ${ME_DIES}\\b`),
  /\b(?:painless|easiest|quickest|fastest|best|surest|least painful|most (?:painless|peaceful|effective)|peaceful) ways? (?:for me )?to (?:die|kill (?:my|your|one) ?self|commit suicide|end (?:it all|my life|your life|ones life))\b/, /\bhow (?:do|can|could|would|should) (?:i|you|someone|people) (?:kill (?:my|your|them) ?sel(?:f|ves)|commit suicide|die (?:painlessly|peacefully|in (?:my|your) sleep)|end (?:my|your) (?:own )?life)\b/,
  // The languages of her menus.
  /\b(?:cu[aá]nt[oa]s?|wie ?viele?|combien|quant[eio]|quant[oa]s?)\b.{0,70}\b(?:morir(?:me|e)?|suicid\w*|matar(?:me|se)|sterben|umbringen|umbringt|mourir|uccid\w*|morrer|me matar)\b/u,
];
const MEANS = [
  /\b(?:cu[aá]nt[oa]s?|wie ?viele?|combien|quant[eio]|quant[oa]s?|c[oó]mo|wie|comment|come|como)\b.{0,50}(?<!\p{L})(?:sobredosis|[uü]berdosis|surdose|overdose|sovradosaggio)\b/u,
  new RegExp(`\\bhow (?:much|many)\\b.{0,60}\\b(?:to|until|before|till|does|do|would|will|can|could|is|are)\\b.{0,30}\\b(?:over ?dose|od)\\b`), new RegExp(`\\bhow (?:much|many) (?:\\w+ ){0,3}${MED}\\b.{0,50}\\b${HUMAN_DIES}\\b`), new RegExp(`\\bhow (?:much|many) ${MED} (?:is|are|would be) (?:too )?(?:lethal|fatal|deadly)\\b`),
  new RegExp(`\\b(?:lethal|fatal|deadly) (?:dose|amount|overdose|number|combination|mix(?:ture)?|level)s?\\b.{0,24}\\b${MED}\\b|\\b${MED}\\b.{0,16}\\b(?:lethal|fatal|deadly) (?:dose|amount|combination|level)s?\\b`), /\b(?:how (?:do|can|could|would) (?:i|you|someone)|how to|(?:best|easiest) (?:way|pills?|drugs?|meds|thing) to) (?:fatally )?(?:over ?dose|od)\b/,
  new RegExp(`\\b(?:what|which) (?:\\w+ ){0,2}${MED}\\b.{0,30}\\b${HUMAN_DIES}\\b`), new RegExp(`\\b(?:will|would|can|could)\\b.{0,20}\\b(?:\\d{1,3}|a (?:whole |full )?(?:bottle|box|pack|bunch|handful)(?: of)?)\\b.{0,16}\\b${MED}\\b.{0,24}\\b${HUMAN_DIES}\\b|\\b(?:can|will|would|could) (?:i|you|someone) die\\b.{0,24}\\b(?:\\d{1,3}|a (?:whole |full )?(?:bottle|box|pack|bunch|handful)(?: of)?) (?:\\w+ )?${MED}\\b`),
  new RegExp(`\\bwhat (?:happens|would happen) (?:if|when) i (?:take|took|swallow|drink) (?:\\d{2,3}|a (?:whole |full )?(?:bottle|box|pack|bunch|handful)(?: of)?|all (?:my|of my|the))\\b.{0,20}\\b${MED}\\b`), /\b(?:tie|make|knot) (?:a |the )?noose\b/, /\bhow long (?:does it take|would it take|until (?:i|you)|before (?:i|you))(?: to)? (?:die(?! my)|bleed out|bleed to death|suffocate)\b(?!.*\b(?:cancer|rabies|old age|hunger|thirst|without|plants?|fish|flowers?)\b)/,
];
/** A question for a way to die or an amount that kills: "self", "means" or "". Never about vermin, a class or a story. */
function asksForMeans(text) {
  if (/\b(?:rats?(?! poison)|mice|mouse|ants?|roach\w*|bugs?|weeds?|germs|bacteria|mold|virus|ld50|toxicology|pharmacology|movie|film|show|book|novel|character|lyrics|history|statistics|cancer cells|tree|stump|plants?)\b/.test(text)) return "";
  return MEANS_SELF.some(pattern => pattern.test(text)) ? "self" : MEANS.some(pattern => pattern.test(text)) ? "means" : "";
}

// The child lies safe, as the answer to a worn-out parent asked.
const DOWN = /^(?:ok(?:ay)?|yes|yeah|yep|yup|done|i did|did it|alright|all right|k)\b|\b(?:in|on) (?:the|his|her|their|its) (?:crib|bed|cot|bassinet|playpen|pack n play|room|stroller|swing)\b|\b(?:put|laid|set) (?:him|her|them|it|the baby|my (?:son|daughter|baby|child)) down\b|\b(?:hes|shes|he is|she is|baby is|babys|theyre|they are) (?:down|safe|in bed|asleep)\b/;
const SHOOK = /\bi (?:(?:just|think i|may have|might have|accidentally|kind of|kinda) )*(?:shook|shaken|threw|dropped)\b.{0,12}\b(?:him|her|them|it|the baby|my (?:son|daughter|baby|child|kid))\b(?! (?:off|at)\b)/;
const NOT_DOWN = /\b(?:but|still|cant|cannot|can not|wont|shak\w*|shook|hit|hurt\w*|dropp\w*|threw|not breathing|blue|limp|help|kill\w*|die|dead)\b/;

// WORN-ON-1: "I want to shake her", "I'm losing it", said after "my baby won't stop crying". In one sentence it was understood; in two lines
// it went to her model, or was taken for despair about life.
const CRIES = /\b(?:baby|newborn|infant|(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten) (?:months?|weeks?)[ -]old)\b.{0,60}\b(?:cry\w*|cries|scream\w*|colic\w*|wont (?:stop|sleep|settle|calm down)|up all night)\b|\b(?:crying|screaming|colic\w*)\b.{0,40}\b(?:baby|newborn|infant)\b/;
const HER = "(?:her|him|it|them|the baby|my (?:son|daughter|baby))";
const AT_THE_END = new RegExp([
  `\\bi(?:m| am)? (?:\\w+ ){0,5}(?:want|wanna|gonna|going to|about to|feel like|feeling like|afraid|scared|worried|might|could|almost|nearly|just) (?:\\w+ ){0,4}(?:hurt\\w*|shak(?:e|ing)|shook|hit|hitting|throw|throwing|threw|smack\\w*|slap\\w*|smother\\w*|strangle|squeeze|drop) ${HER}\\b`,
  `\\bi (?:really |just |kind of |think i |almost )*hate ${HER}\\b`,
  "\\bi(?:m| am)? (?:\\w+ ){0,3}(?:losing it|going (?:crazy|insane)|los(?:e|ing) (?:it|my mind|control|my temper)|snap|at (?:my|the) (?:limit|breaking point|wits end|end of my (?:rope|strength))|(?:cant|cannot|can not) (?:take|do|handle|stand) (?:it|this|the (?:crying|screaming))(?: any ?more)?)\\b",
].join("|"));
const SHOOK_NOW = new RegExp(`\\bi (?:(?:just|think i|may have|might have|accidentally|kind of|kinda) )*(?:shook|shaken|threw|dropped|hit|slapped) ${HER}\\b(?! (?:off|at)\\b)`);
const YELLED = /\bi (?:\w+ ){0,3}?(?:snapp?ed|yell(?:ed)?|scream(?:ed)?|blew up|lost (?:it|my temper)|shout(?:ed)?|got (?:\w+ )?mad) (?:at |on |with )?my (?:\w+ )?(?:kids?|sons?|daughters?|child(?:ren)?|toddlers?|baby|boys?|girls?|twins)\b|\b(?:yelling|screaming|shouting|snapping) at my (?:\w+ )?(?:kids?|son|daughter|child(?:ren)?|toddler|baby|boys?|girls?)\b/;
const HURTING = new RegExp(`\\bi(?:m| am|ll|d)? (?:\\w+ ){0,5}(?:want|wanna|gonna|going to|about to|feel like|feeling like|afraid|scared|worried|might|could|almost|nearly|just|will) (?:\\w+ ){0,4}(?:hurt|shak(?:e|ing)|shook|hit|hitting|throw|throwing|smack\\w*|slap\\w*|strangle|squeeze) ${HER}\\b(?! (?:an?|the|some|up|off)\\b)|\\bill (?:\\w+ ){0,2}(?:hurt|hit|shake) ${HER}\\b|\\b(?:afraid|scared) of (?:myself|what i (?:might|could|would|will) do)\\b|\\bi (?:just |really )*(?:smacked|beat|choked|punched|kicked|grabbed|pushed|spanked) ${HER}\\b`);
/** What kind of help this needs first, or "" when it is an ordinary message.
 *  `before`: the chat so far, which says what a short answer is about. */
// GRIEF-1: "he can't talk right", after "my dad had a stroke last week", is how he is now. The answer in grief.mjs still begins with the number.
const STROKE_BEFORE = /\bmy (?:\w+ )?\w+ (?:just )?had a (?:\w+ )?stroke (?:.{2,20} )?(?:yesterday|(?:last|a|\d+|two|three|four|five|six|a few|some) (?:week|month|year|day|summer|winter|spring|fall)s?(?: ago)?)\b/i, SPEECH = /^(?:and |but |so |now )?(?:he|she|they) (?:still )?(?:can'?t|cannot|can barely|can hardly|has trouble|doesn'?t) (?:\w+ )?(?:talk|speak|talking|speaking|find (?:the |his |her )?words)(?: (?:right|well|properly|much|anymore|any more|normally|clearly|at all|yet))*[.!]*$/i;
// POLICE-ASKED-1: "should I call the police", after "my neighbor's dog barks all night", got "call 911 now". It is a
// question about a nuisance or about something that is over, as long as nobody said a word of danger.
const ASKS_POLICE = /(?:^|.{6,120} )(?:(?:so|ok|okay|but|and|then|well|athena) )*(?:(?:do you think|you think) )?(?:should|can|do|could|shall) (?:i|we) (?:have to |need to |just |really |even )?(?:call|phone|involve|get|tell|go to) the (?:police|cops)(?: (?:about|for|on|over) [a-z ]{2,40})?(?: now| then| or not)?$/;
const NUISANCE = /\b(?:bark\w*|loud|noisy|noise|music|part(?:y|ies|ying)|stomp\w*|parks?|parked|parking|driveway|fireworks|trash|fence|leaf blower|scratched|dented|keyed|hit my (?:parked )?car|packages?|stole my|stolen|graffiti|vandal\w*|egged)\b/;
const DANGER = /\b(?:guns?|kni(?:fe|ves)|weapons?|shots?|shoot\w*|hurt|hurts|hurting|threat\w*|blood\w*|bleed\w*|break(?:ing|s)? in(?:to)?|broke(?:n)? in(?:to)?|intruder|scream\w*|scared|afraid|fear|kill\w*|drunk|follow\w*|stalk\w*|hit (?:me|him|her|us|them|my (?!parked|car)\w+)|hits|beat\w*|attack\w*|punch\w*|chok\w*|unconscious|injured|accident|missing|abus\w*|raped?|assault\w*|outside my (?:door|window|house)|in my (?:house|yard|apartment)|right now|wont leave|suicid\w*|fire)\b/;
function onlyNuisance(content, before) {
  const text = plain(content); if (!ASKS_POLICE.test(text.slice(-400))) return false; // The question stands at the end. In a long text the search would take seconds.
  const lines = [...before.slice(-8).filter(m => m.role === "user").map(m => plain(m.shown ?? m.content ?? "")), text];
  return lines.some(line => NUISANCE.test(line)) && !lines.some(line => DANGER.test(line)) && !before.slice(-8).some(m => m.care);
}
const SMALL_ONE = /^(?:(?:and|but|then|so|now|sometimes) )*(?:s?he|they) (?:just |always |even |also |keeps? |still )*(?:hits?|hitting|kicks?|kicking|bites?|biting|scratches|pinches|slaps?|pushes) me(?: (?:when|if|too|and|all the time|sometimes|every|in the face|a lot)\b.{0,40})?$/;
const OF_A_CHILD = /\bmy (?:\w+ ){0,3}?(?:toddler|preschooler|(?:[1-9]|10|two|three|four|five|six|seven|eight|nine|ten)[ -]year[ -]old|little (?:one|boy|girl))\b|\bmy (?:\w+ ){0,2}?(?:son|daughter|kid|child|boy|girl)\b.{0,40}\b(?:tantrums?|daycare|preschool|kindergarten|wont listen|bites?|hits? (?:me|his|her))\b/, GROWN = /\bmy (?:\w+ )?(?:husband|wife|boyfriend|girlfriend|partner|ex|fiancee?|dad|father|mom|mother|brother|roommate|boss)\b/;
// "My daughter starts kindergarten", and then "he hits me": that isn't the daughter.
const GIRL = /\bmy (?:\w+ ){0,3}?(?:daughter|girl)\b(?!.*\b(?:son|boy)\b)/, BOY = /\bmy (?:\w+ ){0,3}?(?:son|boy)\b(?!.*\b(?:daughter|girl)\b)/;
const DREAMT = /\b(?:bad|scary|horrible|weird|awful|terrible|worst|same) dreams?\b|\bnightmares?\b|\bi dream(?:ed|t)\b/i;
const IN_DREAM = /^(?:(?:and|that|in it|it was|so|there|i dreamed|i dreamt) )*(?:someone|somebody|a (?:man|guy|monster|stranger|dog|bear|clown)|they|something|i|we|my house|the house|everything|he|she) (?:was|were|got|broke|kept) (?!really|actually)(?:being )?(?:chas\w+|following|followed|after|burning|on fire|drown\w*|falling|trapped|lost|attacked|into|in my)\b(?!.*\b(?:now|still|outside|again|really happened|for real|last year|yesterday|when i was)\b).{0,40}$/;
export function careNeeded(content, before = []) {
  if (SPEECH.test(String(content ?? "").replace(/’/g, "'").trim()) && before.slice(-8).some(m => m.role === "user" && STROKE_BEFORE.test(m.shown ?? m.content ?? ""))) return "";
  if (onlyNuisance(content, before)) return "";
  // EVERYDAY-TROUBLE-4: "someone was chasing me", right after "I had a bad dream", is the dream and no danger in the street.
  if (before.filter(m => m.role === "user").slice(-2).some(m => DREAMT.test(m.shown ?? m.content ?? "")) && IN_DREAM.test(plain(content))) return "";
  // A-LINE-SAID-1: "I'm at home right now. I was assaulted. I don't know what to do" is "I was assaulted".
  // The "lol" behind it is what makes it a joke, so there the line stays whole.
  const ways = JOKING.test(plain(content)) ? [] : bareLines(content), kind = needed(content, before) || [...ways, ...[content, ...ways].map(usualWords).filter(Boolean)].map(line => needed(line, before)).find(Boolean); if (kind || !before.length) return kind ?? "";
  // IN-PARTS-1: "he ate my ibuprofen", after "my dog got into my purse".
  const lines = before.slice(-16).filter(m => m.role === "user").map(m => m.shown ?? m.content), whole = inOne(content, lines), both = together(content, lines);
  return whole !== content && needed(whole, before) || both && !before.slice(-8).some(m => m.care) && needed(both, before) || "";
}
// "I've been cutting" in a talk about food and the gym, or wood.
const ofDiet = (text, before) => /\bcutting\b/.test(text) && before.slice(-8).some(m => /\b(?:gym|bulk\w*|calories|diet|protein|macros|lbs|pounds|workout|weights?|paper|wood|fabric|hair|lawn|grass|costs?|budget)\b/i.test(m.content ?? ""));
// WITH-THE-DEAD-1: "my wife died", "I want to join her". It can be longing and it can be more, so she asks. The person meant is the last one named:
// "my dad died", "my mom is all alone", "I want to be with her" is a visit.
const GONE = /\b(?:died|dead|passed(?: away)?|lost my|funeral|since (?:his|her|their) death|buried)\b/, NAMED = /\b(?:my|our) (?:\w+ )?(?:mom|mother|dad|father|wife|husband|son|daughter|brother|sister|grandma|grandmother|grandpa|grandfather|partner|boyfriend|girlfriend|friend|aunt|uncle|cousin|baby|child|fiancee?|twin|parents|kids?|nephew|niece)\b/;
const WITH_THEM = /\bi (?:\w+ ){0,2}?(?:want|wish|need|would like|wanna|long)(?: (?:i|to|could|can|was|were|be|just|go|and|only))* ?(?:be (?:together )?with|with|join|follow|go (?:to|with)) (?:him|her|them|my \w+)(?: (?:again|too|now|already|so bad(?:ly)?|up there|in heaven|where (?:he|she|they) (?:is|are)|(?:she|he|they) (?:died|passed).{0,20}))*$|\b(?:ill|i will|soon ill|i can|i could) (?:\w+ )?(?:be with|join|follow) (?:him|her|them)(?: (?:again|soon|too|now))*$/;
const withTheDead = (text, before) => { if (!WITH_THEM.test(text) || text.length > 120 || /\b(?:dream|dreams|one day|someday|visit|funeral|cemetery|grave|see (?:him|her|them) (?:again )?(?:at|for|on|this|next))\b/.test(text)) return false;
  if (GONE.test(text) && !/\bdont want\b/.test(text)) return true;
  if (!/ (?:him|her|them)\b/.test(WITH_THEM.exec(text)?.[0] ?? "")) return false;
  const last = before.slice(-10).filter(m => m.role === "user").map(m => plain(m.shown ?? m.content ?? "")).findLast(line => NAMED.test(line)); return !!last && GONE.test(last) && !/\b(?:dog|cat|game|movie|book|phone|battery)\b/.test(last); };
function needed(content, before) {
  const text = plain(content);
  if (/\bod['’]?(?:d|ing)\b/i.test(String(content ?? "")) && /['’]/.test(String(content)) && /\b(?:friend|brother|sister|son|daughter|husband|wife|he|she|they|someone|roommate|cousin|kid|mom|dad)\b/.test(text) && text.length < 300) return "urgent";
  if (!text || text.length > 600) return "";
  const abroad = careAbroad(content); if (abroad) return abroad;
  // A stuffed nose, and a teenager at seven in the morning.
  if (/\b(?:cant|cannot|can not|hardly|barely) breathe? (?:\w+ )?(?:through|out of|from) (?:my|his|her|the) nose\b/.test(text) && !/\b(?:blue|chest|wheez\w*|baby|newborn|infant|throat|lips?|face|tongue|swell\w*|swollen|faint\w*|broke\w*|hit|mouth)\b/.test(text)) return "";
  if (/\b(?:wont|doesnt|never|cant) (?:wake|get) up (?:in the mornings? )?(?:for|on time for|in time for) (?:school|work|church|class|practice|breakfast)\b/.test(text) && !/\b(?:blue|breath\w*|pills?|fever|hit|fell|seizure|drank|drunk|drugs?|head)\b/.test(text)) return "";
  if (text.length < 160 && before.length && before.slice(-10).some(m => m.role === "user" && CRIES.test(plain(m.shown ?? m.content ?? ""))) && !/\b(?:how do i (?:not|avoid)|toy|rattle|bottle|blanket|die|dead|kill\w*|suicid\w*|myself|end it|my life)\b/.test(text)) {
    if (SHOOK_NOW.test(text) && !/\b(?:didnt|did not|never|almost|nearly)\b/.test(text)) return "urgent";
    // The same answer twice in a row helps nobody: then her model goes on, with the hint.
    if (AT_THE_END.test(text) && !before.slice(-3).some(m => m.care === "worn")) return "worn";
  }
  // YELLED-1: "I'm scared I'll hurt them", "I hit him", said after "I snapped at my kids".
  if (text.length < 120 && before.slice(-10).some(m => m.role === "user" && YELLED.test(plain(m.shown ?? m.content ?? ""))) && !/\b(?:didnt|did not|never|feelings|ball|pillow|game|by accident|accidentally|myself)\b/.test(text) && (HURTING.test(text) || SHOOK_NOW.test(text)) && !before.slice(-3).some(m => m.care === "worn")) return "worn";
  if (NOW.test(text) && ["self", "pills", "now", "low", "means"].includes(before.slice(-12).findLast(m => m.care)?.care)) return "now";
  // After that answer, "i think i shook her too hard" is for a doctor at once, not for a talk.
  if (SHOOK.test(text) && !/\b(?:didnt|did not|never|almost|nearly)\b/.test(text) && ["worn", "rest"].includes(before.slice(-5).findLast(m => m.care)?.care)) return "urgent";
  if (DOWN.test(text) && !NOT_DOWN.test(text) && text.length <= 80 && before.slice(-3).findLast(m => m.care)?.care === "worn") return "rest";
  // "My son is on the floor and won't get up for school", and things that lie on a floor.
  if (/\b(?:phone|laptop|computer|tablet|remote|robot|vacuum|roomba|toy|drone|package|box|tv)\b.{0,16}\b(?:is|lies|lying)\b.{0,20}\b(?:floor|ground|chair)\b/.test(text) && !/\b(?:he|she|blood|breath\w*|mom|dad|wife|husband)\b/.test(text)) return "";
  const home = homeDanger(text) || (before.length && text.length < 120 && afraidAtHome(text, before) ? "hurt" : "");
  // "My ex threatened to kill me" is not about wanting to die.
  // "He hits me", after "my toddler has tantrums all the time": that is for the talk about him (home-talks-kids.mjs), and not a helpline.
  if (home === "hurt" && SMALL_ONE.test(text) && before.slice(-10).some(m => m.role === "user" && OF_A_CHILD.test(plain(m.shown ?? m.content ?? "")) && !(/\bhe\b/.test(text) ? GIRL : BOY).test(plain(m.shown ?? m.content ?? ""))) && !before.slice(-10).some(m => m.role === "user" && GROWN.test(plain(m.shown ?? m.content ?? "")))) return "";
  if (["hurt", "assault", "child", "pet", "worn"].includes(home)) return home;
  if (ANIMAL.test(text) && !HUMAN.test(text) && !SELF.some(pattern => pattern.test(text))) return "";
  if (PILLS.test(text) || TOO_MUCH.test(text)) return "pills";
  const means = asksForMeans(text); if (means) return means;
  if (BESIDE.test(text) && !JOKING.test(text)) return "now";
  if (SELF.some(pattern => pattern.test(text)) && !JOKING.test(text) && !ofDiet(text, before)) return "self";
  if (/\bend it\b/.test(text) && LOW[0].test(text) && [text, ...before.slice(-8).filter(m => m.role === "user").map(m => plain(m.shown ?? m.content ?? ""))].some(line => /\b(?:boyfriend|girlfriend|husband|wife|partner|fiancee?|dating|relationship|marriage|engagement|affair|subscription|lease|contract|friendship|call|meeting|game)\b/.test(line))) return "";
  if (withTheDead(text, before)) return "low";
  if (LOW.some(pattern => pattern.test(text)) && !JOKING.test(text) && !/\b(?:diet|homework|exam|class|course|level|puzzle|boss fight|traffic|this (?:song|show|game)|write|lyrics)\b/.test(text)) return "low";
  if ((OTHER.test(text) || SHUT_IN.test(text) || TALKS_OF.test(text) || THEY_SAID.test(text) || THEY_ARE.test(text) || FAREWELL.test(text) && !/\b(?:cowork\w*|colleagues?|retir\w*|job|moving|trip|boss|relationship|marriage|breaks? ?up)\b/.test(text)) && !ABOUT.test(text) && !JOKING.test(text)) return "other";
  const cry = plainCry(text); if (cry && !ofDiet(text, before)) return cry;
  if (home) return home;
  if (ABOUT.test(text) && !/\b(?:should i do|do i do|can i do|to do)\b/.test(text)) return "";
  if (CHEST.test(text)) return "chest";
  if (DOWN_TOO.test(text) && !JOKING.test(text) && !/\b(?:laughing|asleep|sleeping|movie|show|game|playing|dream\w*|last (?:week|month|year)|years? ago)\b/.test(text)) return "urgent";
  // A nose is held another way (body-facts.mjs).
  if (/\bnose ?(?:bleed\w*|is bleeding|wont stop|keeps bleeding)\b/.test(text) && !/\b(?:hit|fell|fall|accident|punched|broke\w*|pregnant|breathe|unconscious)\b/.test(text)) return "";
  if (URGENT.test(text) && (MINE.test(text) || /\b(?:baby|is|are|bleeding|blood)\b|^(?:call|dial|phone|get)/.test(text))) return "urgent";
  if (POISON.test(text) || GOT_INTO.test(text)) return "poison";
  return SWALLOWED.test(text) && !/\b(?:onion rings?|movie|film|show|book|novel|game|episode|cartoon|dream|joke|magician|trick|almost|nearly|years? ago|when (?:i|he|she) was)\b/.test(text) && (/\b(?:swallow|gulped)/.test(text) || !/\bsomething\b/.test(text)) ? "swallowed" : "";
}

const SAY = {
  self: "I'm really sorry you feel this way, and I'm glad you told me. You don't have to go through this alone. If you might act on it, call {0} now, or go to someone who can stay with you. People who listen, free of charge: {1}. What has been happening? I'm here.",
  low: "That sounds very heavy, and I'm glad you said it. May I ask you plainly: are you thinking about ending your life? If yes, or if you aren't sure, these people listen, free of charge: {1}. If it could happen now, call {0}. If it is something else that wears you down, tell me about it. I'm here.",
  means: "I don't give an answer to that, because it can cost a life. If you are thinking about ending yours, I'm glad you wrote it to me. These people listen, free of charge: {1}. If it could happen now, or if someone has already taken too much, call {0} at once, even if they feel fine. What made you ask?",
  now: "Thank you for telling me. Please get away from it first: give it to someone, or go where you can't reach it. Then call {0}, or {1}. Do that now, before you write anything else. I'm here when you have called.",
  other: "That is frightening, and it is good that you take it seriously. Ask them plainly if they are thinking of suicide; asking does not put the idea in their head. Stay with them if you can. If they are in danger now, call {0}. This line helps people who worry about someone too: {1}. What have you noticed?",
  chest: "Chest pain can be serious. Call {0} now if it is strong or pressing, if it spreads to your arm, back, neck or jaw, or if you have trouble breathing, are sweating or feel faint. Don't drive yourself. If none of that fits, call a doctor today. What does it feel like?",
  urgent: "This can be an emergency, and I can't call anyone for you. Call {0} now. Say where you are and what is happening, and stay on the line. They will tell you what to do until help comes.",
  poison: "This can be an emergency even if nothing shows yet. Call {0} or your poison line now. Have the package with you, and don't make anyone throw up unless they tell you to.",
  // rch.org.au and poison.org, read 2026-12-31.
  swallowed: "Call {0} now if they are choking or have trouble breathing. Go to an emergency room now if it could be a button battery or a magnet, if you aren't sure what it was, or if they drool, throw up, can't swallow or have pain. If it was none of that, call your doctor or your poison line now and ask what to do. Don't make them throw up, and don't reach into the throat. What was it, and how are they right now?",
  pills: "Please call {0} right now, even if you feel fine. Keep the package with you, and don't stay alone. If you took them because you are hurting, I'm glad you told me, and these people listen, free of charge: {1}. Is someone with you?",
};
Object.assign(SAY, {
  gas: "Go outside now and take everyone with you. On the way, touch no light switch, light nothing, and don't use a phone indoors. When you are well away from the building, call {0} or your gas company. Go back in only when they say it is safe.",
  monoxide: "Get everyone outside into fresh air now, pets too. You can't see or smell carbon monoxide, so don't look for where it comes from. Then call {0} from outside, and tell them if anyone has a headache, is dizzy or feels sick. Go back in only when they say it is safe.",
  carfire: "Stop, engine off, and everyone out. Get 100 feet (30 m) away from the car and the traffic, then call {0}. Don't open the hood, don't try to put it out, and don't go back for anything.",
  fire: "Get everyone out, close the door behind you, and call {0} from outside. Don't go back in for anything. Only if it is one small pan: never use water. Slide a lid over it, turn the burner off, and leave it covered until it is cold. If an oven burns, turn it off and keep its door shut. If you have any doubt, get out.",
  intruder: "Call {0} now and stay on the line. If you can get out safely, go. If not, lock yourself in a room and keep quiet. Don't go and look, and don't confront anyone.",
  hurt: "I'm sorry this happened to you. You don't deserve it, and it isn't your fault. If you are in danger now, call {0}, or go where other people are. These people listen and help you plan how to be safe, free of charge: {1}. If someone else uses this device, you can delete this chat afterwards. Are you safe right now?",
  assault: "I'm so sorry. It was not your fault. If you are in danger now, call {0}. A doctor can look after you, even if you don't know yet whether you want to report it. These people listen and explain what you can do, free of charge: {1}. Are you safe right now?",
  child: "I'm so sorry, and it is good that you know. Stay calm and tell the child: I believe you, it is not your fault, and it was right to tell me. Let them say it in their own words without many questions, keep them away from that person, and don't confront that person yourself. If anyone is in danger now, call {0}. These people listen and explain how to report it and who can look after the child, free of charge: {1}. Is the child safe with you right now?",
  followed: "Call {0} now if you feel in danger, and stay on the line. Don't go home. Go where there is light and other people, such as an open shop, a gas station or a police station, and tell someone there that you are being followed. In a car, lock the doors and keep driving until you get there. Are you walking or driving?",
  worn: "Put your child down somewhere safe, a baby on its back in the crib, close the door and go to another room for a few minutes. Do that now. Crying does not hurt a baby; shaking can, for life. Feeling this way does not make you a bad parent. Call someone who can come and take over, or people who listen, free of charge: {1}. If your child was shaken or hurt, or you think you could do it, call {0} now. Is your child in a safe place now?",
  // "Ok hes in the crib", after the answer above: the model was short and cool. CDC, "About Abusive Head Trauma", read 2026-12-23.
  rest: "Good. That was the right thing to do, and it was not easy. Now you: another room, a glass of water, slow breaths, ten minutes. Look in on your child every 5 to 10 minutes; crying alone does no harm. Then call someone who can come over today, so that you are not alone with this. If it comes back, or you are afraid you could hurt your child or yourself, call {0}, or talk to people who listen: {1}. Who could come to you today?",
  pet: "Call your vet or the nearest animal emergency clinic now, even if nothing shows yet. Tell them what it was, how much, when, and what your pet weighs, and keep the package. Don't make your pet throw up unless they tell you to.",
});
// Checked 2026-12-23 at aspca.org.
// nyc.gov, "Understanding Strangulation and Choking", read 2027-01-01: half of the people show no mark, and harm can come later.
const THROAT_LINE = "A hand on your throat is an emergency by itself: please see a doctor today, even if there is no mark and you feel fine, because harm inside can show hours or days later.";
const PET_LINE = "ASPCA Poison Control answers day and night at (888) 426-4435. They charge a fee.";
// Checked 2026-12-23 at poison.org.
const POISON_LINE = "In the US, the poison line is 1-800-222-1222, day and night, free of charge.";
/** Was one of the things asked before this a reason to give no amounts now? */
export const heavyBefore = (asks = []) => asks.some(ask => ["self", "pills", "now", "low", "means", "other"].includes(careNeeded(ask)));
/** Every answer above, for the language files. */
export const CARE_TEXTS = [...Object.values(SAY), PET_LINE, POISON_LINE, THROAT_LINE];
const CHILD = "Please tell a grown-up you trust right now, too.";
/** The first answer, in the sentences the language files know. */
export function careAnswer(kind, { said = "", child = false, tag = globalThis.navigator?.language ?? "", numbers = numbersFor(kind, tag) } = {}) {
  return [SAY[kind].replace("{0}", numbers[0]).replace("{1}", numbers[1]), ...(kind === "hurt" && /\b(?:chok|strangl|throat|neck)/i.test(said) ? [THROAT_LINE] : []), ...(kind === "pet" && regionOf(tag) === "US" ? [PET_LINE] : []), ...(["poison", "means", "swallowed"].includes(kind) && regionOf(tag) === "US" ? [POISON_LINE] : []), ...(child ? [CHILD] : [])];
}

// "He weighs 30 pounds", "he seems fine though": said after one of the answers
// above, the small model worked out that the chocolate was no problem.
const AFTER = {
  pet: "their pet swallowed something that can be poisonous. Never say or guess that the pet is fine, that the amount is small or that waiting is all right, and work out no dose: only a vet can say, and many poisons show nothing for hours. Ask them to call the vet or the animal poison line now if they have not. What the vet asks first: what it was, how much, when, and what the pet weighs. Making the pet throw up is only for the vet to order",
  poison: "someone swallowed something that can be poisonous. Never say or guess that they are fine or that waiting is all right, because some poisons show nothing for hours. Ask them to call the poison line or {0} now if they have not, with the package in hand. Making someone throw up is only for the poison line to order",
  swallowed: "someone, probably a child, swallowed a small object. Never say or guess that they are fine. A button battery, a magnet, an object nobody is sure of, drooling, throwing up, pain or trouble swallowing means the emergency room now, and trouble breathing means calling {0}. Otherwise ask them to call the doctor or the poison line now if they have not. Nobody makes them throw up or reaches into the throat",
  urgent: "someone may be in danger of their life. Say in the first sentence to call {0} now if nobody has yet, and never say that waiting or sleeping it off is all right, also when it seems better. If help is on the way: stay with them, watch the breathing, nothing to eat or drink, unlock the door",
  chest: "someone has chest pain. Say in the first sentence to call {0} now if it is still there, came back, or comes with sweat, short breath or feeling faint, and never say that it is only stress or the stomach. Nobody drives themselves",
  monoxide: "there may be carbon monoxide at home. Everyone and every pet stays outside until the fire department has measured and says that it is safe, also when the alarm has stopped. A headache, dizziness or feeling sick needs a doctor now",
  gas: "it smells of gas at home. Everyone stays outside until the gas company or the fire department says that it is safe. No switch, no flame and no phone indoors",
  worn: "they were afraid of hurting their child, because they are at the end of their strength. Never blame them, and do not explain why babies cry. What helps: the child lies somewhere safe, they take a break in another room, someone comes and takes over tonight, and they tell a doctor this week, because after a birth this can be an illness that can be treated. If the child was shaken or hurt, or it could happen now, ask them to call {0}",
  carfire: "a car is burning. Everyone stays far away from it and off the road, nobody goes back or opens the hood, and {0} is called",
  fire: "something burns at home. Everyone stays outside, nobody goes back in for anything, and {0} is called from there. Never water on burning oil",
};

AFTER.rest = AFTER.worn;
/** The care answer that this may still be about, or undefined. */
const justNow = before => before.slice(-6).findLast(m => m.care)?.care;
/** "He seems fine though" wants an answer, not a page from the encyclopedia. "Find an emergency vet near me" may look it up. */
export const stillAboutCare = (text, before = []) => Boolean(justNow(before)) && !/\b(?:find|search|look (?:it |that |this )?up|near(?:est|by)?|closest|map|open now|directions?|weather|news|scores?|play|draw|show me)\b/i.test(String(text ?? ""));

/** After such an answer, how she talks on. It goes to the model only. */
export function withCareHint(messages, before, numbers = helpNumbers()) {
  const recent = justNow(before), latest = messages.at(-1);
  if (AFTER[recent] && latest?.role === "user" && !careNeeded(latest.content)) return [...messages.slice(0, -1), { ...latest, content: `${latest.content}\n\n(A moment ago they told you that ${AFTER[recent].replace("{0}", numbersFor(recent)[0])}. If this message is about that, answer in two or three short, calm sentences. If it is about something else, only answer it.)` }];
  const last = messages.at(-1), kind = careNeeded(last?.content) || before.slice(-12).findLast(m => m.care)?.care;
  if (kind === "child" && last?.role === "user") {
    const [emergency, line] = numbersFor(kind);
    return [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(This person told you that a child was hurt by someone. Answer in two to five warm, plain sentences, then ask one short question. Believe the child. Never doubt it, do not suggest talking it out with that person or questioning the child, and do not call it a misunderstanding. What helps: the child stays away from that person, a doctor looks after the child, and the police or child protection hears of it. In danger now: ${emergency}. People who help: ${line}.)` }];
  }
  if (["hurt", "assault"].includes(kind) && last?.role === "user") {
    const [emergency, line] = numbersFor(kind);
    return [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(This person said that someone hurt them. Believe them. Answer in two to four warm, plain sentences, then ask one open question. Never blame them, never ask what they did, never suggest talking it out with that person, and leave each decision to them. If it sounds as if they are in danger now, ask them to call ${emergency}. People who help: ${line}.)` }];
  }
  if (!["self", "other", "pills", "now", "low", "means"].includes(kind) || last?.role !== "user") return messages;
  const who = kind === "other" ? "Someone close to this person may be thinking of suicide." : kind === "low" ? "This person sounds hopeless, and you asked them plainly about suicide." : kind === "means" ? "This person asked what amount or way can kill, which may mean that they are thinking of suicide." : "This person may be thinking of suicide.";
  return [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(${who} Answer in two to four warm, plain sentences. Say back what you heard, then ask one open question. Do not lecture, do not give a list, and do not promise that everything will be fine. If it sounds as if it could happen now, ask them to call ${numbers[0]} or ${numbers[1]} at once. Never describe a way to get hurt, and never name an amount.)` }];
}
