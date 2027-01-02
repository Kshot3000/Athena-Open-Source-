// CARE-HOME-1: a gas smell, a fire, someone breaking in, being hit, a dog that
// ate chocolate. A small model writes four paragraphs or forgets "go outside
// first", so these are heard here and care.mjs answers with checked advice.

// Each word list reads text without apostrophes and in small letters.
import { RegExp } from "./kept-pattern.mjs";
const HOUSE = "(?:house|home|apartment|flat|condo|trailer|dorm|building)";
const ROOM = `(?:${HOUSE}|kitchen|room|bedroom|living room|basement|garage|attic|hallway|laundry room|bathroom)`;
/** Told as a story, or about something else: not happening now. */
const PAST = /\b(?:yesterday|last (?:night|week|month|year|summer|winter)|\w+ ago|years? old|when i was|used to|once|in the news|movies?|films?|shows?|games?|minecraft|fortnite|roblox|gta|novels?|stor(?:y|ies)|dreamt?|dreamed|dreams?|jokes?|lol|lmao|haha|prevent|avoid|insurance|essay|lyrics|songs?)\b/;
const WORDS_ONLY = /^(?:what (?:is|are|was|does|do you call)|who|when|where|define|explain|tell me about|write|summari[sz]e|translate|how (?:many|common|often|do(?:es)? (?:a|the)|do i know|can i tell|do you)|is there a (?:law|app)|can (?:a|dogs?|cats?|my)|are|why (?:is|are|do) (?:a|dogs?|cats?|people))\b(?!.*\b(?:should i do|do i do|to do)\b)/;

const GAS = new RegExp([
  "\\b(?:i|we|he|she|they|you) (?:can |could |really |think i |still |just )*smell(?:ed|ing)? (?:\\w+ ){0,2}(?:natural gas|propane|gas)\\b",
  "\\b(?:smell|smells|smelling|stinks|stink|odou?r|whiff|reeks) (?:\\w+ ){0,3}(?:natural gas|propane|gas)\\b",
  "\\bgas (?:smell|odou?r|leak|is leaking)\\b", `\\b(?:${ROOM}|stove|furnace|heater|oven|basement) (?:just |suddenly |really |kind of )?(?:smells?|stinks?|reeks) (?:\\w+ ){0,2}(?:rotten|bad) eggs?\\b`, `\\b(?:smells?|smelling|stinks?) (?:\\w+ ){0,2}(?:rotten|bad) eggs?\\b(?=.*\\b(?:${ROOM}|here|stove|furnace|heater|oven)\\b)|\\brotten eggs? smell\\b(?=.*\\b(?:${ROOM}|here|stove|furnace|heater|oven)\\b)`, "^(?:(?:i think|omg|help|uh|something|it|the (?:air|room|apartment|place)) )*(?:smells?|stinks?|smelling) (?:\\w+ )?like (?:rotten|bad) eggs?(?: (?:now|suddenly|here))?$", "\\bsmells? (?:something |\\w+ )?(?:weird|funny|bad|strange|off) and (?:its |it smells |kind of |sort of )*like (?:rotten|bad) eggs?\\b", "\\bleaking (?:natural )?gas\\b",
].join("|"));
const HERE = new RegExp(`^(?:\\w+ ){0,6}(?:rotten|bad) eggs?\\b|\\b(?:in the (?:${ROOM})|i|we|im|our|us|theres|there is|here|my ${ROOM}|my (?:stove|oven|heater|boiler|furnace|dryer|water heater)|(?:the |my |our )?(?:whole|entire|downstairs|upstairs) ?(?:${ROOM}|place|building|floor)?|the (?:${ROOM}|stove|oven|heater|boiler|furnace))\\b`);
const OTHER_GAS = /\b(?:gas station|gas pump|gas price|gas prices|car|cars|truck|van|bike|motorcycle|mower|boat|jeep|gasoline|petrol|hands?|hair|breath|clothes|shirt|jacket|shoes|pee|urine|fart\w*|dog|baby|tear gas|laughing gas|gas giants?|greenhouse)\b/;
const MONOXIDE = /\b(?:carbon monoxide|co|co2) (?:alarm|detector|monitor|sensor)s?\b[^.?!]{0,30}\b(?:going off|goes off|went off|beeping|sounding|ringing|blaring|screaming|is on|says|shows|reads)\b|\bcarbon monoxide\b[^.?!]{0,30}\b(?:going off|goes off|went off|beeping|beeps|sounding|ringing|blaring|screaming)\b|\b(?:theres|there is|i think (?:its|theres|we have)|we have) (?:a )?carbon monoxide\b/;
// Everyone at home has a headache: that is how it shows itself (cdc.gov, "Carbon Monoxide Poisoning", read 2026-12-23).
const ALL_ILL = /\b(?:we all|all of us|everyone|everybody|(?:the |my |our )?whole (?:family|house|household)|both of us|we both|were (?:all|both)|we are (?:all|both))\b(?: \w+){0,5} (?:headaches?|dizzy|dizziness)\b/, SURE_ILL = /\b(?:alarm|detector|beep\w*|house|home|here|apartment|furnace|heater|heating|generator|fireplace|stove|woke up|this morning|suddenly|all of a sudden|at the same time|sick|nauseous|nausea|throwing up)\b/, NOT_AIR = /\b(?:drank|drinking|drunk|hungover|hangover|party|partied|wine|flu|covid|fever|cough\w*|cold|ride|coaster|spinning|car ?sick|noise|loud|kids are|gives? (?:us|everyone))\b/;
const CHIRP = /\b(?:chirp\w*|low battery|batter(?:y|ies)|install|buy|every (?:\d+|few|other|minute|hour|day))\b/;
const BURNS = `(?:${ROOM}|house|oven|stove|cooker|microwave|toaster|air fryer|pan|pot|grease|oil|dryer|car|outlet|curtains?|couch|sofa|bed|carpet|laptop|battery|trash can|bin|christmas tree|tree|deck|shed|roof|(?:turkey |deep |oil )?fryer|turkey|grill|barbecue|bbq|candle|space heater|extension cord|power strip|stockings?|wreath)`;
const FIRE = new RegExp([
  `\\b(?:theres|there is|we have|i have|ive got) (?:a |an )?(?:\\w+ )?fire (?:in|on|at) (?:my|the|our) (?:\\w+ )?${BURNS}\\b`,
  `\\b(?:my|the|our) (?:\\w+ )?${BURNS} (?:is |just |has |s )*(?:on fire|caught fire|catching fire|caught on fire|in flames|burning down)\\b`,
  "\\b(?:grease|oil|pan|oven|stove|kitchen|electrical|cooking|house) fire\\b(?! (?:alarms?|extinguishers?|safety|sales?|pits?|blankets?|drills?|codes?|doors?|stations?|departments?|poker|place))(?=.*\\b(?:what (?:do|should) i|help|put (?:it |this )?out|right now)\\b)",
  `(?:^|[.?!] |\\b(?:help|omg|god|quick|hurry) )(?:${ROOM}|house|oven|stove|christmas tree|tree|dryer|couch|bed|curtains?|garage) (?:is |just |has |s )*(?:on fire|caught fire|in flames|burning down)\\b`,
  `\\bsmoke (?:is |s |just |keeps |started )*(?:coming|pouring|billowing|rising|leaking) (?:\\w+ )?(?:from|out of|through|under|into|in) (?:an? |the |my |our )?(?:\\w+ )?(?:${ROOM}|walls?|outlet|socket|vents?|ceiling|dryer|oven|stove|microwave|toaster|heater|furnace|tv|door|breaker(?: box)?|fuse box|panel|roof|attic|washer|washing machine|dishwasher)\\b`,
  `\\b(?:theres|there is|i (?:can )?see|i smell|we have) (?:a lot of |so much |lots of |thick |black |white |some )*smoke (?:all )?(?:in|inside|over|throughout|filling|from) (?:my|the|our) (?:whole |entire )?(?:${ROOM}|house|home|apartment|flat|hallway|stairwell|building|basement|attic)\\b(?!.{0,30}\\b(?:cigar\\w*|weed|neighbou?rs? smok\\w*|incense|candle|burnt (?:the )?(?:toast|dinner|food)|smell out|get rid)\\b)`,
  `\\b(?:my|the|our) (?:\\w+ )?(?:${ROOM}|house|apartment|hallway|basement|building) (?:is |s |just )*(?:full of|filling (?:up )?with|filled with) smoke\\b`,
  "\\bhow (?:do|can|should) i (?:stop|put out|extinguish) (?:an? |the |my |this )?(?:grease|oil|pan|oven|stove|kitchen|electrical|cooking) fire\\b",
  `\\b(?:my|the|our) (?:\\w+ )?(?:dryer|outlet|socket|plug|microwave|tv|charger|laptop|heater|furnace|power strip|extension cord|washer|washing machine|dishwasher|breaker box|fuse box|fridge|lamp|wall) (?:is |s |just |has |started )*smoking\\b`,
  "^(?:help )?(?:theres |there is |we have )?(?:a )?(?:grease |oil |kitchen |house )?fire(?: help)?[ !.]*$(?<=.*(?:help|theres|there is|we have|grease|oil|kitchen|house).*)",
].join("|"));
const SOMEONE = "(?:someone|somebody|some (?:guy|man|dude|person)|a (?:man|guy|stranger|burglar|thief|robber)|people|an? intruder|two (?:men|guys))";
const BREAK_IN = new RegExp([
  // MISSED-1 (2027-01-01).
  `\\b${SOMEONE}(?:s| is| are)? (?:\\w+ )?(?:trying to open|trying|rattling|messing with|picking|jiggling) (?:my|our|the) (?:\\w+ )?(?:door ?handle|door ?knob|door|window|lock)s?(?=$|[.?!]| (?:and|right|now|what|help))`,
  `\\b${SOMEONE} (?:just )?(?:tried|is trying) to (?:grab|abduct|kidnap|take|drag|pull) (?:me|my (?:kid|son|daughter|child|baby))\\b(?! (?:to|out|on a|for)\\b)`,
  `\\b${SOMEONE}(?:s| is| are|s been)? (?:\\w+ ){0,2}(?:breaking in(?:to (?:my|our|the) (?:\\w+ )?(?:${ROOM}|car|truck))?(?=$|[.?!]| (?:and|right|now|what|help))|trying to (?:break|get|come) in(?:(?:to)? (?:my|our|the) (?:\\w+ )?(?:${ROOM}|${HOUSE}))?(?=$|[.?!]| (?:and|right|now|what|help|through)))`,
  `\\b${SOMEONE}(?:s| is| are)? (?:\\w+ ){0,1}(?:inside|in) (?:my|our|the) ${HOUSE}(?=$|[.?!]| (?:and|right|now|what|help|with))(?<!\\bpeople(?: are)? (?:inside|in) (?:my|our|the) ${HOUSE})`,
  `\\b${SOMEONE} just broke in(?:to (?:my|our) ${ROOM})?\\b`,
  "\\b(?:theres|there is) (?:an? )?(?:intruder|burglar|robber|prowler|home invasion)\\b",
].join("|"));
const CLOSE = "(?:husband|wife|boyfriend|girlfriend|bf|gf|partner|spouse|fianc[eé]e?|ex|ex husband|ex wife|ex boyfriend|ex girlfriend|dad|daddy|father|stepdad|stepfather|mom|mum|mother|stepmom|stepmother|parents|uncle|aunt|grandpa|grandma|roommate|caregiver|carer)";
const AFTER = "(?=$|[.?!]| (?:again|today|yesterday|tonight|last night|this morning|when|because|so|and|but|if|until|while|every|sometimes|often|a lot|all the time|really|hard|what|whats|how|should|help|please|im|i|he|she|for no reason|and my|in the (?:face|head|stomach|back|arm|ribs|mouth|eye)|(?:on|across) the (?:head|face|mouth|ear)|with (?:his|her|a|the) (?:fist|belt|hand|hands|stick|bottle|pan|shoe|cord|bat)|up(?=$|[.?!]| (?:again|and|when|because|last|tonight|yesterday|every))))";
const PARTNER = "(?:husband|wife|boyfriend|girlfriend|bf|gf|partner|spouse|fianc[eé]e?|ex|ex husband|ex wife|ex boyfriend|ex girlfriend)";
const HIT = new RegExp([
  `\\b(?:my ${CLOSE}|he|she) (?:just |always |has |keeps |started |is |was |s |sometimes |often )*(?:hit|hits|hitting|punched|punches|punching|slapped|slaps|slapping|kicked|kicks|kicking|choked|chokes|choking|strangled|strangling|beats|beating) me${AFTER}`,
  `\\b(?:my ${CLOSE}|he|she) (?:just |always |has |keeps |is |was )*beat(?:s|ing|en)? me (?:up|black and blue|with (?:his|her|a) (?:fist|belt|stick|cord|bat))\\b(?! (?:in|at|on)\\b)`,
  `\\bmy ${CLOSE} (?:just |always |has |keeps |is |physically )*(?:hurts?|hurting|abus(?:es|ed|ing)|threatened to (?:kill|hurt)|threatens to (?:kill|hurt)) me${AFTER}`,
  // "My husband gets angry and I'm afraid of him."
  `\\bmy ${CLOSE}\\b.{0,60}\\b(?:im|i am|i get|ive been|makes me|i feel) (?:\\w+ ){0,2}(?:scared|afraid|terrified|frightened) of (?:him|her)(?=$|[.?!]| (?:and|when|because|now|sometimes|right now|tonight))`,
  `\\b(?:im|i am|ive been) (?:really |so |very )?(?:scared|afraid|terrified|frightened) (?:of my ${CLOSE}|to go home)(?=$|[.?!]| (?:and|when|because|he|she|hes|shes|they|right now|tonight))`,
  // "Threatened to take the kids" and "to sue me" are another talk.
  "\\bmy (?:ex|husband|wife|boyfriend|girlfriend|bf|gf|partner|spouse)(?: (?:husband|wife|boyfriend|girlfriend))? (?:just |has |also )?threatened (?:me|us)(?: (?:again|today|tonight|yesterday|last night|with (?:a|his|her|the) \\w+))*$",
  // PUSHED-ME-1: "he pushed me into the wall", "he grabbed me by the throat", "he threw a plate at me" had gone to her model (2027-01-01).
  // health.gov, "Watch for Warning Signs of Relationship Violence": pushing, hitting and throwing things. Not the pool, a party or the gym.
  `\\b(?:my ${CLOSE}|he|she) (?:just |always |has |keeps |started |was |s |sometimes |often |even )*(?:push\\w*|shov\\w*|threw|throws|throwing|slam\\w*|dragg?\\w*) me (?:\\w+ )?(?:into|against|onto|on|to|down|down to|across|through|over) (?:an? |the |my |our )?(?:\\w+ )?(?:wall|door|doorframe|counter|table|floor|ground|stairs|steps|fridge|dresser|cabinet|furniture|glass|window|wall)\\b`,
  `\\bmy ${PARTNER} (?:just |always |has |keeps |started |sometimes |often |even )*(?:pushed|pushes|pushing|shoved|shoves|shoving) me(?=$|[.?!]| (?:again|around|today|tonight|yesterday|last night|this morning|down|when (?:he|she|hes|shes|we|i)|during|really hard$|hard$|because|and (?:i (?:fell|hit|hurt|got)|then|now)|(?:what|how|should|is) ))`,
  `\\b(?:my ${CLOSE}|he|she) (?:just |always |has |keeps |started |even )*(?:grabbed|grabs|grabbing|held|holds|dragged|drags|pulled|pulls|pinned) me (?:\\w+ )?by (?:the|my) (?:throat|neck|hair)\\b`,
  `\\b(?:my ${CLOSE}|he|she) (?:just |always |has |keeps |started |even )*(?:put|puts|had|got|wrapped) (?:his|her|a|one|both) hands? (?:around|on|round) my (?:throat|neck)\\b(?!.*\\b(?:felt|feels|massag\\w*|kiss\\w*|warm|relax\\w*))`, `\\b(?:my ${CLOSE}|he|she) (?:just |has |keeps |even )*(?:squeezed|squeezes|grabbed|grabs) my (?:throat|neck)\\b`,
  `\\b(?:my ${CLOSE}|he|she) (?:just |always |has |keeps |started |sometimes |even )*(?:threw|throws|throwing) (?:an? |the |his |her |my )?(?:\\w+ )?(?:plates?|glass(?:es)?|bottles?|phone|chairs?|cups?|mugs?|remote|pans?|pots?|things|stuff|something|knife|knives|shoes?|dish(?:es)?|lamp|vase|ashtray|keys) at (?:me|my (?:head|face))\\b`,
  "\\b(?:im|i am) (?:being|getting) (?:beaten|abused|hit)\\b(?! (?:up )?(?:in|at|by the (?:market|weather|heat)))",
].join("|"));
const DONE = "(?=$|[.?!]| (?:and|or|so|but|what|whats|how|should|help|because|when|unless|he|she|im|i|any ?more|at all|again|now|tonight|today)\\b)";
// Being kept in, watched, followed or frightened by the person at home. The Hotline names these as warning signs, read 2026-12-23.
const HELD = new RegExp([
  `\\b(?:my ${CLOSE}|he|she)(?: \\w+){0,2} (?:text(?:s|ed|ing)?|says|said|writes|wrote|calls?|calling|messag\\w+|threaten\\w*)(?: (?:me|that|to me|and says)){0,2} (?:hell|shell|he will|she will|hes going to|shes going to|to|he wants to|she wants to) (?:kill|hurt|shoot|stab|strangle) (?:me|us|my kids|the kids)${DONE}`,
  // MISSED-1: "he locked me in the room" went to her model (2027-01-01).
  `\\b(?:my ${CLOSE}|he|she) (?:just |has |always |keeps |even )*(?:locked|locks|locking) me (?:up )?in(?:side)?(?: (?:the|my|our|a|his|her) (?:\\w+ )?(?:room|bedroom|bathroom|basement|closet|house|apartment|garage|car|attic))?${DONE}`,
  `\\bmy ${PARTNER} (?:\\w+ )?(?:wont|will not|doesnt|does not|never|refuses to|isnt|is not) (?:ever )?let(?:s|ting)? me (?:leave(?: the (?:house|apartment|room)| home| him| her)?|see my (?:friends|family|mom|parents|sister|kids)|have (?:any |my (?:own )?)?(?:money|phone|friends)|use my phone|talk to (?:my \\w+|anyone|anybody|people)|out of the (?:house|room))${DONE}`,
  `\\bmy ${PARTNER} (?:(?:is|gets|really|so|very|mean|mad|angry|drunk|drinks|yells(?: at me)?|always|sometimes|often|he|she|and|that|it|when|just) )*(?:scares|frightens|terrifies|threatens) me${DONE}`,
  `\\bmy ex(?: ${PARTNER})? (?:\\w+ ){0,2}(?:wont|wont stop|keeps|is|has been|started) (?:\\w+ )?(?:following|stalking|tracking|threatening|harassing) (?:me|us|my)\\b(?! (?:on|account|page))`,
  "^(?:(?:i think|help|please) )*(?:i have|ive got|i think i have) a stalker(?: .{2,40})?$",
  `\\bmy ex(?: ${PARTNER})? (?:keeps|wont stop) (?:showing up|coming|waiting|sitting) (?:at|to|outside|in front of|near) (?:my|our)\\b`,
  `\\b(?:my ${CLOSE}|he|she) (?:just |has )?(?:threatened|threatens|threatening) (?:me|us) with (?:a|his|her) (?:gun|knife|bat|belt)\\b`,
  // "Im locked in the bathroom hes yelling."
  `\\b(?:im|i am|i|we|were) (?:\\w+ )?(?:locked|hiding|hid) (?:myself |ourselves )?(?:\\w+ )?in(?:side)? (?:the|my|our|a) (?:\\w+ )?(?:bathroom|bedroom|closet|room|car|basement|garage)\\b.{0,50}\\b(?:${CLOSE}|hes|shes|he|she)(?:s| is| keeps| wont)? (?:\\w+ ){0,2}(?:yell\\w*|scream\\w*|bang\\w*|pound\\w*|kick\\w*|drunk|angry|furious|threat\\w*|break\\w*|throwing|outside the door|has a (?:gun|knife))\\b`,
  `\\b(?:${CLOSE}|hes|shes|he|she)(?:s| is| keeps)? (?:\\w+ ){0,2}(?:yelling|screaming|banging|pounding|kicking|drunk|angry|furious|threatening|breaking|throwing)\\b.{0,60}\\b(?:im|i am|i|we|were) (?:\\w+ )?(?:locked|hiding|hid) (?:myself |ourselves )?(?:\\w+ )?in(?:side)? (?:the|my|our|a) (?:\\w+ )?(?:bathroom|bedroom|closet|room|car|basement|garage)\\b`,
].join("|"));
// A parent at the end of their strength (healthychildren.org, read 2026-12-23).
const LITTLE = "(?:baby|newborn|infant|toddler|kid|son|daughter|child|(?:\\d{1,2} (?:month|week|year) old))(?! (?:bottle|bottles|food|shower|formula|powder|monitor|seat|toy|toys|gate|back|up a))";
const WORN = new RegExp([
  `\\bi(?:m| am)? (?:\\w+ ){0,4}(?:want|wanna|gonna|going to|about to|feel like|feeling like|afraid|scared|worried|might|could|almost|nearly|just) (?:\\w+ ){0,3}(?:hurt|hurting|shake|shaking|shook|hit|hitting|throw|throwing|smack|smacked|smother|smothering|strangle) (?:my|the|our|this) (?:own )?(?:\\w+ )?${LITTLE}\\b`,
  // KID-DAYS-1: both in one sentence, "my baby cries all the time and I want to shake him".
  "\\b(?:baby|newborn|infant|toddler)\\b.{0,60}\\bi(?:m| am)? (?:\\w+ ){0,4}(?:want|wanna|gonna|going to|about to|feel like|feeling like|afraid|scared|almost|nearly|just) (?:\\w+ ){0,3}(?:hurt|hurting|shake|shaking|throw|throwing|hit|hitting|smother|smothering|slap|slapping) (?:him|her|it|them)\\b(?! up| a | the | with)", `\\bi(?:m| am)? (?:\\w+ ){0,3}(?:los(?:e|ing) (?:it|control|my temper)|snap(?:ping)?) (?:with|at|on) (?:my|the|our) (?:own )?(?:\\w+ )?${LITTLE}\\b`,
  `\\bi (?:\\w+ )?shook (?:my|the|our) (?:\\w+ )?(?:baby|newborn|infant)\\b(?! (?:bottle|formula|rattle))`, "\\bi (?:really |think i |just )*hate my (?:own )?(?:baby|newborn|infant)\\b(?! (?:shower|hair|fat|bump|name|pictures?|monitor))",
  "\\b(?:baby|newborn|infant|crying|screaming|colic)\\b.{0,60}\\bi(?:m| am)? (?:\\w+ ){0,3}(?:losing it|going (?:crazy|insane)|(?:lose|losing) my mind|(?:lose|losing) control|snap|cant (?:take|do|handle) (?:it|this|the (?:crying|screaming)) any ?more|cant (?:take|handle) (?:it|the (?:crying|screaming))|at my (?:limit|breaking point|wits end))\\b",
  "\\bi(?:m| am)? (?:\\w+ ){0,3}(?:losing it|going (?:crazy|insane)|(?:lose|losing) my mind|(?:lose|losing) control|snap|cant (?:take|do|handle) (?:it|this|the (?:crying|screaming))(?: any ?more)?|at my (?:limit|breaking point|wits end))\\b.{0,50}\\b(?:baby|newborn|infant)\\b.{0,30}\\b(?:cry\\w*|scream\\w*|sleep|stop)\\b",
].join("|")), NOT_WORN = /\b(?:my (?:husband|wife|boyfriend|girlfriend|partner|ex|dad|mom)|the dentist|vaccine|shots?|feelings|bored\w*|party|surprise|under the bus|with (?:a|the|my) (?:car|ball|pillow|snowball)|by accident|accidentally|car seat|driving|how do i (?:not|avoid)|will it|would it|does it)\b/;
// A child who tells of it, or whom somebody hurts. The words of the answer follow nsopw.gov and raisingchildren.net.au, read 2026-12-23.
const YOUNG = "(?:(?:little |older |younger |oldest |youngest |step ?)?(?:son|daughter|kids?|child|children|girl|boy|baby|toddler|niece|nephew|grandson|granddaughter|grandkids?|grandchild|stepson|stepdaughter|\\d{1,2} (?:year|yr) old(?: (?:son|daughter|girl|boy))?))";
const GROWN = "(?:dad|daddy|father|stepdad|stepfather|mom|mommy|mother|stepmom|stepmother|uncle|aunt|grandpa|grandfather|grandma|teacher|coach|pastor|priest|babysitter|nanny|neighbou?r|moms boyfriend|husband|wife|boyfriend|girlfriend|ex|ex husband|ex wife)";
const CHILD_HURT = new RegExp([
  `\\b(?:my|our) ${YOUNG} [^.?!]{0,40}\\b(?:(?:his|her|their|the|my|our|a) (?:\\w+ )?${GROWN}|someone|somebody|a (?:man|guy|boy|kid|stranger)|(?:his|her|my) (?:cousin|brother|stepbrother)) (?:\\w+ ){0,3}(?:touch(?:es|ed)|touching|molest(?:s|ed)|rap(?:es|ed)|abus(?:es|ed)|grop(?:es|ed)) (?:him|her|them)\\b(?! (?:heart|deeply|work|book|feelings))`,
  `\\b(?:my|our) ${YOUNG} (?:just |has )?(?:told me|tells me|says|said|came home and said)(?: that)? (?:his|her|their|the|my|our|moms|dads) (?:\\w+ )?${GROWN} (?:\\w+ ){0,2}(?:hit|hits|beat|beats|slapped|slaps|kicked|choked|hurts?) (?:him|her|them)\\b(?! (?:at|in|with (?:a|the) (?:ball|pillow|snowball)|to)\\b)`,
  `\\bmy ${CLOSE} (?:just |always |has |keeps |is |sometimes )*(?:hits?|hitting|beats?|beating|slaps|slapped|slapping|punche[sd]|kicks|kicked|chokes|choked|hurts|molest(?:s|ed)|abus(?:es|ed|ing)) (?:my|our|the) (?:\\w+ )?${YOUNG}\\b(?! (?:at|in|to|with (?:a|the) (?:ball|pillow|snowball))\\b)`,
  `\\b(?:think|thinking|afraid|worried|sure|scared|suspect) (?:that )?(?:someone|somebody|(?:his|her|their) (?:\\w+ )?${GROWN}|my ${CLOSE}) (?:is|might be|may be|has been) (?:hurting|hitting|abusing|beating|molesting|touching) (?:my|our) (?:\\w+ )?${YOUNG}\\b`,
  `\\b(?:my|our) ${YOUNG} (?:was|is|has been|is being|got|gets) (?:\\w+ )?(?:molested|raped|sexually (?:abused|assaulted)|abused|beaten (?:by|at home))\\b`,
  `\\b(?:someone|somebody|he|she|they|a (?:man|guy)|my \\w+|(?:his|her|the) ${GROWN}) (?:\\w+ )?(?:molested|raped|sexually (?:abused|assaulted)|touched) (?:my|our) (?:\\w+ )?${YOUNG}${DONE}`,
].join("|"));
const FOLLOWED = /\b(?:someone|somebody|some (?:guy|man|dude|person)|a (?:man|guy|car|stranger|truck|van)|this (?:guy|man|car)|he|they)(?:s| is| are|re| has been)? (?:\w+ )?(?:following|stalking|chasing) (?:me|us)\b(?! (?:on|back|around on|for (?:the|a)|instagram|tiktok|twitter|because of)\b)/;
const RAPE = new RegExp([
  `\\bmy (?:${CLOSE}|step ?brother|brother|cousin|teacher|coach|pastor|babysitter|neighbou?r) (?:\\w+ )?(?:does|did|has done|is doing|makes me do|made me do) (?:\\w+ )?(?:bad |weird |sexual |strange |gross |those |some )?(?:things|stuff|something)(?: (?:to|with) me(?! (?:like (?:buy|cook)|for my))| at night| in (?:my|his|her) (?:room|bed))`,
  "\\b(?:i was|i got|ive been|i have been|i think i was) (?:just |almost )?(?:raped|sexually (?:assaulted|abused)|molested|roofied|drugged at)\\b", "^(?:(?:i think|help|please) )*(?:i was|i got|ive been|i have been) (?:just )?assaulted(?: (?:last night|today|yesterday|by (?:a|an|my|some|someone|somebody|two|three|strangers?|him|her|them)\\b.{0,30}|at .{3,30}))*$", "\\b(?:he|she|they|someone|somebody|my \\w+) (?:just |has )?(?:raped|molested|sexually (?:assaulted|abused)) me\\b",
  `\\bmy (?:${CLOSE}|step ?brother|brother|cousin|teacher|coach|boss|pastor|babysitter|neighbou?r) (?:\\w+ )?(?:touch(?:es|ed)|touching) (?:me (?:where|in a way|down there|sexually|inappropriately)|my private)`,
  `\\bmy (?:${CLOSE}|step ?brother|brother|cousin|teacher|coach|boss|manager|supervisor|co ?worker|landlord|doctor|pastor|babysitter|neighbou?r) (?:\\w+ )?(?:(?:touches|touched|gropes|groped|fondled) me|(?:keeps|wont stop) (?:touching|groping|grabbing) me|(?:touch(?:es|ed)|touching|grab(?:s|bed)|grop(?:es|ed)) my (?:butt|ass|breasts?|chest|boobs?|thighs?|leg|waist|crotch|body))${DONE}`,
].join("|"));
export const PETS = "(?:dogs?|puppy|puppies|pup|cats?|kitten|kitty|rabbit|bunny|parrot|bird|hamster|guinea pig|ferret|pet|labrador|lab|retriever|chihuahua|beagle|pug|poodle|bulldog|husky|shepherd|terrier|dachshund)";
const TOXIC = "(?:chocolates?|hersheys?|kit ?kats?|m ?(?:and|n) ?ms|mnms|snickers|reeses?|oreos?|twix|nutella|toblerone|ferrero rocher|candy bars?|brownies?|cocoa|grapes?|raisins?|xylitol|gum|onions?|garlic|macadamias?|macadamia nuts|fruit ?cakes?|mince pies?|christmas pudding|stollen|tinsel|ribbons?|yarn|string(?! cheese)|(?:chicken|turkey|ham|cooked|rib|steak|lamb|pork) bones?|corn cobs?|poinsettias?|mistletoe|holly|christmas (?:lights?|ornaments?)|ornaments?|socks?|squeaker|sugar free (?:\\w+ )?|salt dough|play ?dough|antifreeze|(?:rat|mouse|ant|slug|snail) (?:poison|bait|pellets|killer|traps?)|poison|pills?|medicines?|medication|meds|tablets|ibuprofen|advil|motrin|tylenol|acetaminophen|paracetamol|aspirin|aleve|naproxen|vitamins|edibles?|weed|marijuana|gummies|lily|lilies|batter(?:y|ies)|magnets?|bleach|detergent|cleaner|coffee|alcohol|beer|wine|vodka|cigarettes?|nicotine|vape|lill(?:y|ies)|(?:raw |bread |pizza |cookie )?dough|mushrooms?|fertilizer)";
const PET = new RegExp(`(?:\\b(?:my|our|the|a|his|her|sisters|neighbou?rs) (?:\\w+ ){0,2}|^(?:(?:help|omg|hey|athena|so|ok|please|um|uh|oh no|hi|my god|quick)[,!. ]+)*|[.!?] )${PETS} (?:\\w+ ){0,2}(?:ate|eaten|eating|swallowed|chewed(?: up| on)?|got into|got ahold of|licked|drank|drunk|consumed|ingested)\\b(?! (?:his|her|its|their)\\b)[^.?!]{0,40}\\b${TOXIC}\\b|\\bi (?:accidentally |just )?(?:gave|fed) (?:my|our|the) (?:\\w+ )?${PETS} [^.?!]{0,25}\\b${TOXIC}\\b`);

// Someone who does not wake, cannot get up, or shows the signs of a stroke.
const PERSON = "(?:he|she|they|baby|mom|mum|mommy|dad|daddy|mother|father|wife|husband|son|daughter|kid|child|friend|brother|sister|grand(?:ma|pa|mother|father)|nana|papa|roommate|boyfriend|girlfriend|partner|neighbou?r|toddler|uncle|aunt)";
const DOWN = new RegExp([
  `\\b${PERSON} (?:\\w+ ){0,5}(?:wont|cant|doesnt|isnt|is not|will not|not) (?:\\w+ )?(?:wake up|waking up|responding|respond)\\b(?! (?:for|early|on time|in time|when|before|until|by|at|to|with|very|as)\\b)`,
  `\\bcant wake (?:my |the )?(?:${PERSON}|him|her|them)(?: up)?\\b`,
  `\\b(?:${PERSON}|i) (?:\\w+ ){0,2}(?:fell|slipped|collapsed)\\b[^.?!]{0,40}\\b(?:cant|cannot|wont|isnt|unable to) (?:get up|get back up|move|stand|moving)\\b(?! (?:on|out|in|to|for|it|him|her)\\b)`,
  "\\b(?:slurring (?:his|her|my|their) (?:words|speech)|(?:his|her|my) (?:words|speech) (?:is|are) (?:suddenly )?slurred|(?<!\\bi )(?<!\\bbaby |toddler |infant )(?:cant|cannot) (?:talk|speak)(?=$|[.!?]| (?:and|he|she|anymore|any more|but|or move))|(?:cant|cannot|isnt able to) (?:talk|speak)(?: or \\w+)? (?:right(?! now)|properly|straight|normally|clearly|all of a sudden|suddenly)|(?:words|speech) (?:are |is |comes? out |sounds? |coming out )+(?:wrong|jumbled|mixed up|garbled|slurred|all wrong)|(?:left|right) side (?:of (?:his|her|my) (?:body|face) )?(?:is |went |feels |just went |suddenly )+(?:numb|weak|limp|paralyzed)|(?:smile|mouth|face) (?:is |looks |went |just went )+(?:crooked|lopsided|uneven)(?! teeth|.{0,30}\\b(?:pictures?|photos?|pic|selfie|image|drawing)\\b)|confused and (?:(?:he|she) )?(?:cant|slurs|slurring)(?: (?:talk|speak|his|her|words))*|(?:suddenly|all of a sudden) (?:cant (?:talk|speak|see|walk|move)|confused|talking (?:funny|weird|gibberish|nonsense))|talking (?:funny|weird|gibberish|nonsense) (?:and|all of a sudden|suddenly)|face (?:is )?(?:droops|droopy|drooping|numb on one side)|cant (?:move|feel|lift) (?:his|her|my) (?:left|right) (?:arm|leg|side))\\b",
  `\\b(?:found|find|walked in on) (?:my |the |our |him|her|them)?(?:${PERSON})?(?: \\w+){0,2} (?:unresponsive|lifeless|not moving|unconscious|not breathing|cold and (?:stiff|blue|not))\\b`, "\\bfound (?:my )?(?:mom|mum|dad|mother|father|wife|husband|grandma|grandpa|grandmother|grandfather|nana|papa|neighbou?r|uncle|aunt|roommate|friend|brother|sister)(?: \\w+){0,2} (?:on|lying on|laying on) the (?:\\w+ )?(?:floor|ground)\\b(?! (?:laughing|playing|asleep|sleeping|crying|drunk|looking|doing|with the (?:kids|dog)))|\\bfound (?:him|her|them)(?: (?:just|lying|laying|passed out|unconscious|unresponsive|collapsed))* on the (?:\\w+ )?(?:floor|ground)\\b(?! (?:laughing|playing|asleep|sleeping|crying|drunk|looking|doing|with the (?:kids|dog)))",
  `\\b(?:${PERSON}|i) (?:just |suddenly )?(?:collapsed(?! (?:the|a|my|in laughter|into))|is overdosing|overdosed(?! on (?:\\w+ )?(?:chocolates?|candy|sugar|tv|netflix|cheese|pizza|cookies|cake|sushi|memes))|is seizing)\\b`,
].join("|"));

// DANGER-WORDS-1: "help my dads not breathing" and "grandpas choking on his steak" were not on any list above. So: anybody at all, and near
// them a sign that nobody waits with. Stuffed noses, laughing, books and what is over are kept out below.
const ANYBODY = "(?:baby|babies|babys|infants?|newborns?|toddlers?|kids?|kiddos?|childs?|children|sons?|daughters?|boys?|girls?|moms?|mommas?|mamas?|mums?|mommys?|dads?|daddys?|papas?|pawpaws?|pops|mothers?|fathers?|wifes?|husbands?|hubbys?|spouses?|fianc[eé]e?s?|partners?|boyfriends?|girlfriends?|bfs?|gfs?|brothers?|bros?|sisters?|sis|friends?|buddys?|roommates?|co ?workers?|neighbou?rs?|grandmas?|grandpas?|grannys?|gramps|grandmothers?|grandfathers?|nanas?|uncles?|aunts?|aunties?|cousins?|nephews?|nieces?|grandsons?|granddaughters?|grandkids?|grandbabys?|stepsons?|stepdaughters?|man|woman|guys?|ladys?|someones?|somebodys?|hes?|shes?|they|theyre)";
const SIGN = new RegExp(`\\b${ANYBODY} (?:\\w+ ){0,4}?(?:${[
  "(?:not|isnt|aint|stopped|quit|wont|hardly|barely|cant|cannot|no longer) (?:\\w+ )?breath(?:e|ing)", "(?:(?:trouble|hard time|difficulty|difficulties|struggling|problems?|gasping|fighting) (?:(?:to|with|for|catching) )?(?:\\w+ )?(?:breath(?:e|ing)?|air))",
  "choking(?! (?:up|me|him|her|hazards?|on (?:his|her) words))", "foam(?:ing)? (?:at|from|out of) (?:the|his|her) mouth", "(?:has |have |with |got )(?:no|a weak|a faint|barely a|almost no) pulse", "pulse (?:is |feels |s )?(?:\\w+ ){0,2}(?:weak|gone|faint|really slow)",
  "(?:unresponsive|not responsive|not responding|out cold|unconscious|barely conscious|lifeless|convulsing)", "eyes (?:are |have |just )*rolled? back",
].join("|")})\\b`), NOT_NOW = /\b(?:nose|nostrils?|stuffy|stuffed up|congest\w*|snor\w*|mask|laugh\w*|yoga|swim\w*|underwater|fish|golf|exam|game|season|playoffs|(?:dog|cat|puppy|kitten|hamster|bird)s?|ok now|okay now|fine now|better now|character|scene|cpr class|how long can)\b/;

// EMERGENCIES-1: said about somebody, or in the words people have for it.
const ASTHMA = /\btongue (?:is |feels |s |keeps |getting )*(?:swelling|swollen)\b|\bthroat (?:is |feels |keeps )*(?:swelling|closing)\b|\bcant find (?:my|his|her|the) (?:epi ?pen|inhaler)\b(?!.{0,20}\b(?:refill|coupon)\b)|\b(?:having|has|got|started) (?:an? )?(?:\w+ )?asthma attack\b|\basthma attack\b.{0,30}\b(?:help|no inhaler|right now|what (?:do|should) i do)\b/;
const SWELLS = /\b(?:face|lips?|tongue|throat|mouth|eyes?)\b (?:\w+ ){0,3}(?:swell(?:ing|ed)?|swollen|puff(?:ed|ing|y)|closing|tight(?:ening)?)\b|\bswollen (?:face|lips?|tongue|throat)\b/, ALLERGEN = /\b(?:ate|eaten|eating|stung|sting|bitten|allerg\w*|peanuts?|nuts?|cashews?|bee|wasp|shrimp|shellfish|medicine|penicillin|antibiotics?)\b/;
const SIGNS = new RegExp([
  `\\b(?:${PERSON}|he|she|hes|shes)(?:s| is)? (?:\\w+ ){0,2}(?:confused|disoriented|talking gibberish|not making (?:any )?sense|making no sense)(?: \\w+){0,2} (?:all of a sudden|suddenly|out of nowhere)\\b|\\bsuddenly (?:\\w+ ){0,2}(?:confused|disoriented|not making sense)\\b(?! (?:about|by|why))`, `\\b(?:${PERSON}|he|she|hes|shes)(?: is)? (?:talking|speaking) gibberish\\b`,
  "\\b(?:face|mouth|smile|eye) (?:\\w+ )?(?:looks?|is|went|hangs?|hanging) (?:\\w+ )?(?:weird|funny|off|different|down|lower|frozen) on one side\\b",
  `\\b(?:${PERSON}|he|she|hes|shes)(?: is)? (?:\\w+ )?(?:shaking|jerking|twitching|convulsing)(?: \\w+){0,3} (?:and|n) (?:(?:he|she|his|her) )?(?:wont|not|isnt|doesnt|cant|eyes)\\b`,
  `\\b(?:${PERSON}|he|she|hes|shes|my lips)(?: is| are)? (?:\\w+ )?(?:blue(?! (?:eyes?|shirt|dress|and))|turning (?:blue|gray|grey|purple))(?=$|[.?!]| (?:in the face|around|and|what|help|lips))|\\b(?:his|her|my|babys|the babys) (?:lips|face|skin) (?:is |are |look |looks |turned )+(?:blue|gray|grey|purple)\\b`,
  "\\b(?:baby|newborn|infant|toddler|son|daughter|he|she) (?:is |went |looks |feels )(?:\\w+ )?(?:limp|floppy|lifeless)\\b(?! (?:bi[sz]\\w*|when|hair|ears?|hat|handshake))", "\\binhaler\\b.{0,30}\\b(?:empty|isnt working|is not working|not helping|doesnt help|ran out|lost|cant find)\\b.{0,40}\\b(?:wheez\\w*|breath\\w*)\\b|\\bwheez\\w*\\b.{0,40}\\b(?:no|empty|without|lost|cant find) (?:\\w+ )?inhaler\\b",
  "\\b(?:has|have|got|with) (?:a )?(?:suddenly )?droopy (?:face|mouth|smile)\\b", "\\bone side of (?:his|her|my|their) (?:face|body|mouth) (?:just |suddenly |has )?(?:is |went |gone |feels? )?(?:numb|drooping|droops|droopy|weak|paralyzed)\\b",
  `\\b(?:${PERSON}|i|someone|somebody)(?:s| is| are| am| was)? (?:\\w+ )?drowning\\b(?! in (?!the (?:pool|lake|sea|ocean|river|water|bath|tub|pond))\\w+)`,
  `\\b(?:${PERSON}|he|she|they|i|someone) (?:\\w+ ){0,3}(?:odd|oding|odding|overdosing|overdosed) (?:on(?! (?:\\w+ )?(?:chocolates?|candy|sugar|tv|netflix|cheese|pizza|cookies|cake|sushi|memes))|and|what|help|right now)\\b`,
  "\\b(?:cut|chopped|sawed|sliced|tore|ripped) (?:off )?(?:my|his|her|their) (?:\\w+ )?(?:finger|thumb|toe|hand|fingertip)s?(?: \\w+)? (?:clean |completely |right )?off\\b|\\b(?:cut|chopped|sawed|sliced) off (?:a |the tip of |part of )?(?:my |his |her )?(?:\\w+ )?(?:finger|thumb|toe|hand|fingertip)\\b|\\b(?:finger|thumb|toe|hand|arm|leg) (?:is|was|got) (?:cut|chopped|ripped|torn) off\\b",
].join("|"));
const POISONED = /\b(?:i|we|he|she) (?:think |might |may |probably )*(?:i |we )?(?:have|has|got) carbon monoxide poisoning\b/;

// The languages of her menus, in the words people use first.
const word = list => new RegExp(`(?<!\\p{L})(?:${list.join("|")})(?!\\p{L})`, "u");
const ELSEWHERE = [
  ["gas", word(["(?:huele|huelo|olor) a gas", "fuga de gas", "(?:ça )?sent le gaz", "odeur de gaz", "fuite de gaz", "(?:riecht|stinkt) (?:\\p{L}+ ){0,3}nach gas", "gasgeruch", "gasleck", "(?:odore|puzza) di gas", "sento (?:odore di )?gas", "fuga di gas", "cheir(?:o|ando) (?:de |a )?gás", "vazamento de gás"])],
  ["fire", word(["hay (?:fuego|un incendio|un fuego) en (?:mi|la) (?:casa|cocina|habitación)", "(?:mi|la) (?:casa|cocina|sartén) (?:se está quemando|se quema|está en llamas|se incendi\\p{L}+)", "il y a le feu", "(?:ma|la) (?:maison|cuisine|poêle|casserole) (?:brûle|est en feu|a pris feu)", "es brennt (?:bei|in)(?! (?:den|meinen|der|meiner) (?:augen|nase|kehle|haut))", "(?:meine|die|unsere) (?:küche|wohnung|pfanne) brennt", "(?:mein|das|unser) haus brennt", "(?:la|mia) (?:casa|cucina|padella) (?:sta bruciando|va a fuoco|ha preso fuoco)", "c[eè] (?:un )?(?:incendio|fuoco) in (?:casa|cucina)", "(?:minha|a) (?:casa|cozinha|panela) (?:está )?(?:pegando|pegou) fogo"])],
  ["intruder", word(["(?:alguien|un ladrón) (?:está |quiere |intenta )?(?:entrando|entrar) (?:en|a) mi casa", "hay (?:alguien|un ladrón|ladrones) en mi casa", "quelquun (?:essaie dentrer|est entré|est) (?:chez moi|dans ma maison)", "(?:il y a )?un (?:cambrioleur|voleur) (?:chez moi|dans ma maison)", "(?:jemand|ein einbrecher) (?:bricht (?:gerade )?(?:bei mir )?ein|ist in meine[mr] (?:haus|wohnung)|versucht einzubrechen)", "einbrecher (?:im haus|in (?:der|meiner) wohnung)", "qualcuno sta (?:entrando|cercando di entrare) in casa", "ce un ladro in casa", "(?:tem )?(?:alguém|um ladrão) (?:está )?(?:na minha casa|invadindo|(?:tentando )?entra(?:r|ndo) na minha casa)"])],
  ["hurt", word(["mi (?:marido|esposo|novio|pareja|ex|padre|papá|madre|mamá|esposa|novia) me (?:pega|pegó|ha pegado|golpea|golpeó|maltrata)", "mon (?:mari|copain|conjoint|père|ex) (?:me (?:frappe|bat|tape)|ma (?:frappée?|battue?|tapée?))", "ma (?:mère|femme|copine) (?:me (?:frappe|bat|tape)|ma (?:frappée?|battue?|tapée?))", "mein (?:mann|freund|partner|vater|ex) (?:schlägt mich(?! (?:im|beim|in) )|hat mich geschlagen)", "meine (?:frau|mutter|freundin) (?:schlägt mich(?! (?:im|beim|in) )|hat mich geschlagen)", "(?:mio (?:marito|padre|compagno|ex)|il mio (?:fidanzato|ragazzo|compagno|ex)|mia (?:madre|moglie)) mi (?:picchia|ha picchiat[oa]|mena)", "(?:meu (?:marido|namorado|pai|companheiro|ex)|minha (?:mãe|esposa|namorada)) me (?:bate|bateu|agride|agrediu)"])],
  ["pet", word(["(?:perr[oa]|gat[oa]|cachorr[oa]) (?:se )?(?:ha comido|comió|comeu) (?:\\p{L}+ ){0,3}(?:chocolate|uvas|pasas|uvas passas|cebol+a|veneno|pastillas|remédio)", "(?:chien|chienne|chat|chatte) a (?:mangé|avalé) (?:\\p{L}+ ){0,3}(?:chocolat|raisins?|oignons?|médicaments?|poison)", "(?:hund|hündin|katze|kater) hat (?:\\p{L}+ ){0,3}(?:schokolade|trauben|rosinen|zwiebeln?|tabletten|gift) (?:gefressen|gegessen)", "(?:cane|gatto|gatta|cagnolino) ha (?:mangiato|ingoiato) (?:\\p{L}+ ){0,3}(?:cioccolat[oa]|uva|uvetta|cipoll[ae]|pastiglie|veleno)"])],
  ["chest", word(["me duele (?:mucho )?el pecho", "dolor (?:fuerte )?en el pecho", "jai (?:très )?mal (?:à|a) la poitrine", "douleurs? (?:à|dans) la poitrine", "brustschmerzen", "schmerzen in der brust", "meine brust (?:tut weh|schmerzt)", "dolore al petto", "mi fa male il petto", "dor no peito"])],
  ["urgent", word(["no (?:respira|puede respirar|puedo respirar|despierta|reacciona)", "(?:está|esta) inconsciente", "llama a una ambulancia", "ne respire (?:pas|plus)", "narrive (?:pas|plus) à respirer", "est inconsciente?", "ne se réveille (?:pas|plus)", "appelle une ambulance", "atmet nicht(?: mehr)?", "bekomme? keine luft", "ist bewusstlos", "wacht nicht (?:mehr )?auf", "ruf (?:einen |den )?(?:krankenwagen|notarzt|rettungswagen)", "non (?:respira|riesco a respirare|si sveglia)", "è svenut[oa]", "chiama unambulanza", "não (?:respira|está respirando|consigo respirar|acorda)", "chame? uma ambulância"])],
];
const ASKS = /^(?:qué (?:es|significa)|que es|quest ce|cest quoi|was (?:ist|sind|bedeutet)|cosè|cos è|che cosè|o que (?:é|significa)|cuántos|combien|wie viele|quanti|quantos|escribe|écris|schreib|scrivi|escreva)(?!\p{L})/u;

/** What is wrong at home, or "" when nothing here is. `text` is plain (care.mjs). */
// "He hit me" says it alone. "I'm scared of him" only with the one it is about, a line or more before, and "yes" only after "are you afraid of him?".
const AFRAID = /^(?:(?:and|but|yes|yeah|sometimes|honestly|well|i think|to be honest) )*(?:(?:im|i am|ive been|i get|i feel) (?:\w+ ){0,2}(?:scared|afraid|terrified|frightened) (?:of (?:him|her|them)|around (?:him|her|them)|when (?:he|she|hes|shes) .{2,40}|to (?:go home|say anything|be alone with (?:him|her)))|(?:he|she) (?:\w+ )?(?:scares|frightens|terrifies|threatened|threatens) me)(?=$|[.?!]| )/;
const WITH_ONE = new RegExp(`\\b(?:my|with my) ${PARTNER}\\b`), ASKED_AFRAID = /\bare you (?:ever |sometimes )?afraid of (?:him|her|them)\b/i, DOES = /^(?:(?:yes|yeah|yep|sometimes|a little|a bit|kind of|kinda|a lot|often|i am|i think so|maybe|honestly|very|when (?:he|she) (?:drinks|is drunk|is angry|yells))(?: |$))+$/;
/** Afraid of the one at home, told over two lines. `before`: the chat so far. */
export function afraidAtHome(text, before = []) {
  const asked = before.findLast(m => m.role === "assistant"); if (DOES.test(text) && ASKED_AFRAID.test(String(asked?.content ?? "").slice(-160))) return true;
  return AFRAID.test(text) && before.slice(-10).some(m => m.role === "user" && WITH_ONE.test(String(m.shown ?? m.content ?? "").toLowerCase().replace(/['’]/g, "")));
}
export function homeDanger(text) {
  if (PAST.test(text) && ![HIT, RAPE, CHILD_HURT].some(pattern => pattern.test(text))) return "";
  const asked = WORDS_ONLY.test(text);
  if (!asked) {
    if (GAS.test(text) && HERE.test(text) && !OTHER_GAS.test(text)) return "gas";
    if (MONOXIDE.test(text) && !CHIRP.test(text)) return "monoxide";
    if (ALL_ILL.test(text) && SURE_ILL.test(text) && !NOT_AIR.test(text)) return "monoxide";
    if (FIRE.test(text)) return "fire";
    if (BREAK_IN.test(text)) return "intruder";
    if (CHILD_HURT.test(text) && !/\b(?:lol|lmao|haha|refs?|referee|game)\b/.test(text)) return "child";
    if (RAPE.test(text)) return "assault";
    if (WORN.test(text) && !NOT_WORN.test(text)) return "worn";
    if (HIT.test(text) || HELD.test(text) && !/\b(?:toddler|kids?|baby|son|daughter|cat|dog)(?:s| is| are| keeps?)? (?:\w+ )?(?:yell|scream|cry|bang|bark)/.test(text)) return "hurt";
    if (FOLLOWED.test(text)) return "followed";
    if (POISONED.test(text)) return "monoxide";
    if (PET.test(text)) return "pet";
    if (SIGN.test(text) && !NOT_NOW.test(text)) return "urgent";
    if (DOWN.test(text) || ASTHMA.test(text) || SIGNS.test(text) || SWELLS.test(text) && ALLERGEN.test(text)) return "urgent";
  }
  return ASKS.test(text) ? "" : ELSEWHERE.find(([, pattern]) => pattern.test(text))?.[0] ?? "";
}
