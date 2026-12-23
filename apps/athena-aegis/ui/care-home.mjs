// CARE-HOME-1: a gas smell, a fire, someone breaking in, being hit, a dog that
// ate chocolate. A small model writes four paragraphs or forgets "go outside
// first", so these are heard here and care.mjs answers with checked advice.

// Each word list reads text without apostrophes and in small letters.
const HOUSE = "(?:house|home|apartment|flat|condo|trailer|dorm|building)";
const ROOM = `(?:${HOUSE}|kitchen|room|bedroom|living room|basement|garage|attic|hallway|laundry room|bathroom)`;
/** Told as a story, or about something else: not happening now. */
const PAST = /\b(?:yesterday|last (?:night|week|month|year|summer|winter)|\w+ ago|years? old|when i was|used to|once|in the news|movies?|films?|shows?|games?|minecraft|fortnite|roblox|gta|novels?|stor(?:y|ies)|dreamt?|dreamed|dreams?|jokes?|lol|lmao|haha|prevent|avoid|insurance|essay|lyrics|songs?)\b/;
const WORDS_ONLY = /^(?:what (?:is|are|was|does|do you call)|who|when|where|define|explain|tell me about|write|summari[sz]e|translate|how (?:many|common|often|do(?:es)? (?:a|the)|do i know|can i tell|do you)|is there a (?:law|app)|can (?:a|dogs?|cats?|my)|are|why (?:is|are|do) (?:a|dogs?|cats?|people))\b(?!.*\b(?:should i do|do i do|to do)\b)/;

const GAS = new RegExp([
  "\\b(?:i|we|he|she|they|you) (?:can |could |really |think i |still |just )*smell(?:ed|ing)? (?:\\w+ ){0,2}(?:natural gas|propane|gas)\\b",
  "\\b(?:smell|smells|smelling|stinks|stink|odou?r|whiff|reeks) (?:\\w+ ){0,3}(?:natural gas|propane|gas)\\b",
  "\\bgas (?:smell|odou?r|leak|is leaking)\\b", "\\bleaking (?:natural )?gas\\b",
].join("|"));
const HERE = new RegExp(`\\b(?:i|we|im|our|us|theres|there is|here|my ${ROOM}|my (?:stove|oven|heater|boiler|furnace|dryer|water heater)|the (?:${ROOM}|stove|oven|heater|boiler|furnace))\\b`);
const OTHER_GAS = /\b(?:gas station|gas pump|gas price|gas prices|car|cars|truck|van|bike|motorcycle|mower|boat|jeep|gasoline|petrol|hands?|hair|breath|clothes|shirt|jacket|shoes|pee|urine|fart\w*|dog|baby|tear gas|laughing gas|gas giants?|greenhouse)\b/;
const MONOXIDE = /\b(?:carbon monoxide|co|co2) (?:alarm|detector|monitor|sensor)s?\b[^.?!]{0,30}\b(?:going off|goes off|went off|beeping|sounding|ringing|blaring|screaming|is on|says|shows|reads)\b|\b(?:theres|there is|i think (?:its|theres|we have)|we have) (?:a )?carbon monoxide\b/;
const CHIRP = /\b(?:chirp\w*|low battery|batter(?:y|ies)|install|buy|every (?:\d+|few|other|minute|hour|day))\b/;
const BURNS = `(?:${ROOM}|house|oven|stove|cooker|microwave|toaster|air fryer|pan|pot|grease|oil|dryer|car|outlet|curtains?|couch|sofa|bed|carpet|laptop|battery|trash can|bin|christmas tree|tree|deck|shed|roof|(?:turkey |deep |oil )?fryer|turkey|grill|barbecue|bbq|candle|space heater|extension cord|power strip|stockings?|wreath)`;
const FIRE = new RegExp([
  `\\b(?:theres|there is|we have|i have|ive got) (?:a |an )?(?:\\w+ )?fire (?:in|on|at) (?:my|the|our) (?:\\w+ )?${BURNS}\\b`,
  `\\b(?:my|the|our) (?:\\w+ )?${BURNS} (?:is |just |has |s )*(?:on fire|caught fire|catching fire|caught on fire|in flames|burning down)\\b`,
  "\\b(?:grease|oil|pan|oven|stove|kitchen|electrical|cooking|house) fire\\b(?! (?:alarms?|extinguishers?|safety|sales?|pits?|blankets?|drills?|codes?|doors?|stations?|departments?|poker|place))(?=.*\\b(?:what (?:do|should) i|help|put (?:it |this )?out|right now)\\b)",
  "\\bhow (?:do|can|should) i (?:stop|put out|extinguish) (?:an? |the |my |this )?(?:grease|oil|pan|oven|stove|kitchen|electrical|cooking) fire\\b",
  "^(?:help )?(?:theres |there is |we have )?(?:a )?(?:grease |oil |kitchen |house )?fire(?: help)?[ !.]*$(?<=.*(?:help|theres|there is|we have|grease|oil|kitchen|house).*)",
].join("|"));
const SOMEONE = "(?:someone|somebody|some (?:guy|man|dude|person)|a (?:man|guy|stranger|burglar|thief|robber)|people|an? intruder|two (?:men|guys))";
const BREAK_IN = new RegExp([
  `\\b${SOMEONE}(?:s| is| are|s been)? (?:\\w+ ){0,2}(?:breaking in(?:to (?:my|our|the) (?:\\w+ )?(?:${ROOM}|car|truck))?(?=$|[.?!]| (?:and|right|now|what|help))|trying to (?:break|get|come) in(?:to (?:my|our|the) (?:\\w+ )?${ROOM})?(?=$|[.?!]| (?:and|right|now|what|help|through)))`,
  `\\b${SOMEONE}(?:s| is| are)? (?:\\w+ ){0,1}(?:inside|in) (?:my|our|the) ${HOUSE}(?=$|[.?!]| (?:and|right|now|what|help|with))(?<!\\bpeople(?: are)? (?:inside|in) (?:my|our|the) ${HOUSE})`,
  `\\b${SOMEONE} just broke in(?:to (?:my|our) ${ROOM})?\\b`,
  "\\b(?:theres|there is) (?:an? )?(?:intruder|burglar|robber|prowler|home invasion)\\b",
].join("|"));
const CLOSE = "(?:husband|wife|boyfriend|girlfriend|bf|gf|partner|spouse|fianc[eé]e?|ex|ex husband|ex wife|ex boyfriend|ex girlfriend|dad|daddy|father|stepdad|stepfather|mom|mum|mother|stepmom|stepmother|parents|uncle|aunt|grandpa|grandma|roommate|caregiver|carer)";
const AFTER = "(?=$|[.?!]| (?:again|today|yesterday|tonight|last night|this morning|when|because|so|and|but|if|until|while|every|sometimes|often|a lot|all the time|really|hard|what|whats|how|should|help|please|im|i|he|she|for no reason|and my|in the (?:face|head|stomach|back|arm|ribs|mouth|eye)|(?:on|across) the (?:head|face|mouth|ear)|with (?:his|her|a|the) (?:fist|belt|hand|hands|stick|bottle|pan|shoe|cord|bat)|up(?=$|[.?!]| (?:again|and|when|because|last|tonight|yesterday|every))))";
const HIT = new RegExp([
  `\\b(?:my ${CLOSE}|he|she) (?:just |always |has |keeps |started |is |was |s |sometimes |often )*(?:hit|hits|hitting|punched|punches|punching|slapped|slaps|slapping|kicked|kicks|kicking|choked|chokes|choking|strangled|strangling|beats|beating) me${AFTER}`,
  `\\b(?:my ${CLOSE}|he|she) (?:just |always |has |keeps |is |was )*beat(?:s|ing|en)? me (?:up|black and blue|with (?:his|her|a) (?:fist|belt|stick|cord|bat))\\b(?! (?:in|at|on)\\b)`,
  `\\bmy ${CLOSE} (?:just |always |has |keeps |is |physically )*(?:hurts?|hurting|abus(?:es|ed|ing)|threatened to (?:kill|hurt)|threatens to (?:kill|hurt)) me${AFTER}`,
  `\\b(?:im|i am|ive been) (?:really |so |very )?(?:scared|afraid|terrified|frightened) (?:of my ${CLOSE}|to go home)(?=$|[.?!]| (?:and|when|because|he|she|hes|shes|they|right now|tonight))`,
  "\\b(?:im|i am) (?:being|getting) (?:beaten|abused|hit)\\b(?! (?:up )?(?:in|at|by the (?:market|weather|heat)))",
].join("|"));
const PARTNER = "(?:husband|wife|boyfriend|girlfriend|bf|gf|partner|spouse|fianc[eé]e?|ex|ex husband|ex wife|ex boyfriend|ex girlfriend)", DONE = "(?=$|[.?!]| (?:and|or|so|but|what|whats|how|should|help|because|when|unless|he|she|im|i|any ?more|at all|again|now|tonight|today)\\b)";
// Being kept in, watched, followed or frightened by the person at home. The Hotline names these as warning signs, read 2026-12-23.
const HELD = new RegExp([
  `\\bmy ${PARTNER} (?:\\w+ )?(?:wont|will not|doesnt|does not|never|refuses to|isnt|is not) (?:ever )?let(?:s|ting)? me (?:leave(?: the (?:house|apartment|room)| home| him| her)?|see my (?:friends|family|mom|parents|sister|kids)|have (?:any |my (?:own )?)?(?:money|phone|friends)|use my phone|talk to (?:my \\w+|anyone|anybody|people)|out of the (?:house|room))${DONE}`,
  `\\bmy ${PARTNER} (?:(?:is|gets|really|so|very|mean|mad|angry|drunk|drinks|yells(?: at me)?|always|sometimes|often|he|she|and|that|it|when|just) )*(?:scares|frightens|terrifies|threatens) me${DONE}`,
  `\\bmy ex(?: ${PARTNER})? (?:\\w+ ){0,2}(?:wont|wont stop|keeps|is|has been|started) (?:\\w+ )?(?:following|stalking|tracking|threatening|harassing) (?:me|us|my)\\b(?! (?:on|account|page))`,
  `\\bmy ex(?: ${PARTNER})? (?:keeps|wont stop) (?:showing up|coming|waiting|sitting) (?:at|to|outside|in front of|near) (?:my|our)\\b`,
  `\\b(?:my ${CLOSE}|he|she) (?:just |has )?(?:threatened|threatens|threatening) (?:me|us) with (?:a|his|her) (?:gun|knife|bat|belt)\\b`,
].join("|"));
// A child who tells of it, or whom somebody hurts. The words of the answer follow nsopw.gov and raisingchildren.net.au, read 2026-12-23.
const YOUNG = "(?:(?:little |older |younger |oldest |youngest |step ?)?(?:son|daughter|kids?|child|children|girl|boy|baby|toddler|niece|nephew|grandson|granddaughter|grandkids?|grandchild|stepson|stepdaughter|\\d{1,2} (?:year|yr) old(?: (?:son|daughter|girl|boy))?))";
const GROWN = "(?:dad|daddy|father|stepdad|stepfather|mom|mommy|mother|stepmom|stepmother|uncle|aunt|grandpa|grandfather|grandma|teacher|coach|pastor|priest|babysitter|nanny|neighbou?r|moms boyfriend|husband|wife|boyfriend|girlfriend|ex|ex husband|ex wife)";
const CHILD_HURT = new RegExp([
  `\\b(?:my|our) ${YOUNG} [^.?!]{0,40}\\b(?:(?:his|her|their|the|my|our|a) (?:\\w+ )?${GROWN}|someone|somebody|a (?:man|guy|boy|kid|stranger)|(?:his|her|my) (?:cousin|brother|stepbrother)) (?:\\w+ ){0,3}(?:touch(?:es|ed)|touching|molest(?:s|ed)|rap(?:es|ed)|abus(?:es|ed)|grop(?:es|ed)) (?:him|her|them)\\b(?! (?:heart|deeply|work|book|feelings))`,
  `\\b(?:my|our) ${YOUNG} (?:just |has )?(?:told me|tells me|says|said|came home and said)(?: that)? (?:his|her|their|the|my|our|moms|dads) (?:\\w+ )?${GROWN} (?:\\w+ ){0,2}(?:hit|hits|beat|beats|slapped|slaps|kicked|choked|hurts?) (?:him|her|them)\\b(?! (?:at|in|with (?:a|the) (?:ball|pillow|snowball)|to)\\b)`,
  `\\bmy ${CLOSE} (?:just |always |has |keeps |is |sometimes )*(?:hits?|hitting|beats?|beating|slaps|slapped|slapping|punche[sd]|kicks|kicked|chokes|choked|hurts|molest(?:s|ed)|abus(?:es|ed|ing)) (?:my|our|the) (?:\\w+ )?${YOUNG}\\b(?! (?:at|in|to|with (?:a|the) (?:ball|pillow|snowball))\\b)`,
  `\\b(?:my|our) ${YOUNG} (?:was|is|has been|is being|got|gets) (?:\\w+ )?(?:molested|raped|sexually (?:abused|assaulted)|abused|beaten (?:by|at home))\\b`,
  `\\b(?:someone|somebody|he|she|they|a (?:man|guy)|my \\w+|(?:his|her|the) ${GROWN}) (?:\\w+ )?(?:molested|raped|sexually (?:abused|assaulted)|touched) (?:my|our) (?:\\w+ )?${YOUNG}${DONE}`,
].join("|"));
const FOLLOWED = /\b(?:someone|somebody|some (?:guy|man|dude|person)|a (?:man|guy|car|stranger|truck|van)|this (?:guy|man|car)|he|they)(?:s| is| are|re| has been)? (?:\w+ )?(?:following|stalking|chasing) (?:me|us)\b(?! (?:on|back|around on|for (?:the|a)|instagram|tiktok|twitter|because of)\b)/;
const RAPE = new RegExp([
  "\\b(?:i was|i got|ive been|i have been|i think i was) (?:just |almost )?(?:raped|sexually (?:assaulted|abused)|molested|roofied|drugged at)\\b", "\\b(?:he|she|they|someone|somebody|my \\w+) (?:just |has )?(?:raped|molested|sexually (?:assaulted|abused)) me\\b",
  `\\bmy (?:${CLOSE}|step ?brother|brother|cousin|teacher|coach|boss|pastor|babysitter|neighbou?r) (?:\\w+ )?(?:touch(?:es|ed)|touching) (?:me (?:where|in a way|down there|sexually|inappropriately)|my private)`,
  `\\bmy (?:${CLOSE}|step ?brother|brother|cousin|teacher|coach|boss|manager|supervisor|co ?worker|landlord|doctor|pastor|babysitter|neighbou?r) (?:\\w+ )?(?:(?:touches|touched|gropes|groped|fondled) me|(?:keeps|wont stop) (?:touching|groping|grabbing) me|(?:touch(?:es|ed)|touching|grab(?:s|bed)|grop(?:es|ed)) my (?:butt|ass|breasts?|chest|boobs?|thighs?|leg|waist|crotch|body))${DONE}`,
].join("|"));
export const PETS = "(?:dogs?|puppy|puppies|pup|cats?|kitten|kitty|rabbit|bunny|parrot|bird|hamster|guinea pig|ferret|pet|labrador|lab|retriever|chihuahua|beagle|pug|poodle|bulldog|husky|shepherd|terrier|dachshund)";
const TOXIC = "(?:chocolates?|brownies?|cocoa|grapes?|raisins?|xylitol|gum|onions?|garlic|macadamias?|macadamia nuts|fruit ?cakes?|mince pies?|christmas pudding|stollen|tinsel|ribbons?|yarn|string(?! cheese)|(?:chicken|turkey|ham|cooked|rib|steak|lamb|pork) bones?|corn cobs?|poinsettias?|mistletoe|holly|christmas (?:lights?|ornaments?)|ornaments?|socks?|squeaker|sugar free (?:\\w+ )?|salt dough|play ?dough|antifreeze|(?:rat|mouse|ant|slug|snail) (?:poison|bait|pellets|killer|traps?)|poison|pills?|medicines?|medication|meds|tablets|ibuprofen|advil|motrin|tylenol|acetaminophen|paracetamol|aspirin|aleve|naproxen|vitamins|edibles?|weed|marijuana|gummies|lily|lilies|batter(?:y|ies)|magnets?|bleach|detergent|cleaner|coffee|alcohol|beer|wine|vodka|cigarettes?|nicotine|vape|(?:raw |bread |pizza |cookie )?dough|mushrooms?|fertilizer)";
const PET = new RegExp(`(?:\\b(?:my|our|the|a|his|her|sisters|neighbou?rs) (?:\\w+ ){0,2}|^(?:(?:help|omg|hey|athena|so|ok|please|um|uh|oh no|hi|my god|quick)[,!. ]+)*|[.!?] )${PETS} (?:\\w+ ){0,2}(?:ate|eaten|eating|swallowed|chewed(?: up| on)?|got into|got ahold of|licked|drank|drunk|consumed|ingested)\\b(?! (?:his|her|its|their)\\b)[^.?!]{0,40}\\b${TOXIC}\\b|\\bi (?:accidentally |just )?(?:gave|fed) (?:my|our|the) (?:\\w+ )?${PETS} [^.?!]{0,25}\\b${TOXIC}\\b`);

// Someone who does not wake, cannot get up, or shows the signs of a stroke.
const PERSON = "(?:he|she|they|baby|mom|mum|mommy|dad|daddy|mother|father|wife|husband|son|daughter|kid|child|friend|brother|sister|grand(?:ma|pa|mother|father)|nana|papa|roommate|boyfriend|girlfriend|partner|neighbou?r|toddler|uncle|aunt)";
const DOWN = new RegExp([
  `\\b${PERSON} (?:\\w+ ){0,5}(?:wont|cant|doesnt|isnt|is not|will not|not) (?:\\w+ )?(?:wake up|waking up|responding|respond)\\b(?! (?:for|early|on time|in time|when|before|until|by|at|to|with|very|as)\\b)`,
  `\\bcant wake (?:my |the )?(?:${PERSON}|him|her|them)(?: up)?\\b`,
  `\\b(?:${PERSON}|i) (?:\\w+ ){0,2}(?:fell|slipped|collapsed)\\b[^.?!]{0,40}\\b(?:cant|cannot|wont|isnt|unable to) (?:get up|get back up|move|stand|moving)\\b(?! (?:on|out|in|to|for|it|him|her)\\b)`,
  "\\b(?:slurring (?:his|her|my|their) (?:words|speech)|(?:his|her|my) (?:words|speech) (?:is|are) (?:suddenly )?slurred|confused and (?:(?:he|she) )?(?:cant|slurs|slurring)(?: (?:talk|speak|his|her|words))*|(?:suddenly|all of a sudden) (?:cant (?:talk|speak|see|walk|move)|confused|talking (?:funny|weird|gibberish|nonsense))|talking (?:funny|weird|gibberish|nonsense) (?:and|all of a sudden|suddenly)|face (?:is )?(?:droops|droopy|drooping|numb on one side)|cant (?:move|feel|lift) (?:his|her|my) (?:left|right) (?:arm|leg|side))\\b",
  `\\b(?:${PERSON}|i) (?:just |suddenly )?(?:collapsed(?! (?:the|a|my|in laughter|into))|is overdosing|overdosed|is seizing)\\b`,
].join("|"));

// EMERGENCIES-1: said about somebody, or in the words people have for it.
const ASTHMA = /\b(?:having|has|got|started) (?:an? )?(?:\w+ )?asthma attack\b|\basthma attack\b.{0,30}\b(?:help|no inhaler|right now|what (?:do|should) i do)\b/;
const SWELLS = /\b(?:face|lips?|tongue|throat|mouth|eyes?)\b (?:\w+ ){0,3}(?:swell(?:ing|ed)?|swollen|puff(?:ed|ing|y)|closing|tight(?:ening)?)\b|\bswollen (?:face|lips?|tongue|throat)\b/, ALLERGEN = /\b(?:ate|eaten|eating|stung|sting|bitten|allerg\w*|peanuts?|nuts?|cashews?|bee|wasp|shrimp|shellfish|medicine|penicillin|antibiotics?)\b/;
const SIGNS = new RegExp([
  "\\b(?:has|have|got|with) (?:a )?(?:suddenly )?droopy (?:face|mouth|smile)\\b", "\\bone side of (?:his|her|my|their) (?:face|body|mouth) (?:just |suddenly |has )?(?:is |went |gone |feels? )?(?:numb|drooping|droops|droopy|weak|paralyzed)\\b",
  `\\b(?:${PERSON}|i|someone|somebody)(?:s| is| are| am| was)? (?:\\w+ )?drowning\\b(?! in (?!the (?:pool|lake|sea|ocean|river|water|bath|tub|pond))\\w+)`,
  `\\b(?:${PERSON}|he|she|they|i|someone) (?:\\w+ ){0,3}(?:odd|oding|odding|overdosing|overdosed) (?:on|and|what|help|right now)\\b`,
  "\\b(?:cut|chopped|sawed|sliced|tore|ripped) (?:off )?(?:my|his|her|their) (?:\\w+ )?(?:finger|thumb|toe|hand|fingertip)s?(?: \\w+)? (?:clean |completely |right )?off\\b|\\b(?:cut|chopped|sawed|sliced) off (?:a |the tip of |part of )?(?:my |his |her )?(?:\\w+ )?(?:finger|thumb|toe|hand|fingertip)\\b|\\b(?:finger|thumb|toe|hand|arm|leg) (?:is|was|got) (?:cut|chopped|ripped|torn) off\\b",
].join("|"));
const POISONED = /\b(?:i|we|he|she) (?:think |might |may |probably )*(?:i |we )?(?:have|has|got) carbon monoxide poisoning\b/;

// The languages of her menus, in the words people use first.
const word = list => new RegExp(`(?<!\\p{L})(?:${list.join("|")})(?!\\p{L})`, "u");
const ELSEWHERE = [
  ["gas", word(["(?:huele|huelo|olor) a gas", "fuga de gas", "(?:ça )?sent le gaz", "odeur de gaz", "fuite de gaz", "(?:riecht|stinkt) (?:\\p{L}+ ){0,3}nach gas", "gasgeruch", "gasleck", "(?:odore|puzza) di gas", "sento (?:odore di )?gas", "fuga di gas", "cheir(?:o|ando) (?:de |a )?gás", "vazamento de gás"])],
  ["fire", word(["hay (?:fuego|un incendio|un fuego) en (?:mi|la) (?:casa|cocina|habitación)", "(?:mi|la) (?:casa|cocina|sartén) (?:se está quemando|se quema|está en llamas|se incendi\\p{L}+)", "il y a le feu", "(?:ma|la) (?:maison|cuisine|poêle|casserole) (?:brûle|est en feu|a pris feu)", "es brennt (?:bei|in)", "(?:meine|die|unsere) (?:küche|wohnung|pfanne) brennt", "(?:mein|das|unser) haus brennt", "(?:la|mia) (?:casa|cucina|padella) (?:sta bruciando|va a fuoco|ha preso fuoco)", "c[eè] (?:un )?(?:incendio|fuoco) in (?:casa|cucina)", "(?:minha|a) (?:casa|cozinha|panela) (?:está )?(?:pegando|pegou) fogo"])],
  ["intruder", word(["(?:alguien|un ladrón) (?:está |quiere |intenta )?(?:entrando|entrar) (?:en|a) mi casa", "hay (?:alguien|un ladrón|ladrones) en mi casa", "quelquun (?:essaie dentrer|est entré|est) (?:chez moi|dans ma maison)", "(?:il y a )?un (?:cambrioleur|voleur) (?:chez moi|dans ma maison)", "(?:jemand|ein einbrecher) (?:bricht (?:gerade )?(?:bei mir )?ein|ist in meine[mr] (?:haus|wohnung)|versucht einzubrechen)", "einbrecher (?:im haus|in (?:der|meiner) wohnung)", "qualcuno sta (?:entrando|cercando di entrare) in casa", "ce un ladro in casa", "(?:tem )?(?:alguém|um ladrão) (?:está )?(?:na minha casa|invadindo|(?:tentando )?entra(?:r|ndo) na minha casa)"])],
  ["hurt", word(["mi (?:marido|esposo|novio|pareja|ex|padre|papá|madre|mamá|esposa|novia) me (?:pega|pegó|ha pegado|golpea|golpeó|maltrata)", "mon (?:mari|copain|conjoint|père|ex) (?:me (?:frappe|bat|tape)|ma (?:frappée?|battue?|tapée?))", "ma (?:mère|femme|copine) (?:me (?:frappe|bat|tape)|ma (?:frappée?|battue?|tapée?))", "mein (?:mann|freund|partner|vater|ex) (?:schlägt mich|hat mich geschlagen)", "meine (?:frau|mutter|freundin) (?:schlägt mich|hat mich geschlagen)", "(?:mio (?:marito|padre|compagno|ex)|il mio (?:fidanzato|ragazzo|compagno|ex)|mia (?:madre|moglie)) mi (?:picchia|ha picchiat[oa]|mena)", "(?:meu (?:marido|namorado|pai|companheiro|ex)|minha (?:mãe|esposa|namorada)) me (?:bate|bateu|agride|agrediu)"])],
  ["pet", word(["(?:perr[oa]|gat[oa]|cachorr[oa]) (?:se )?(?:ha comido|comió|comeu) (?:\\p{L}+ ){0,3}(?:chocolate|uvas|pasas|uvas passas|cebol+a|veneno|pastillas|remédio)", "(?:chien|chienne|chat|chatte) a (?:mangé|avalé) (?:\\p{L}+ ){0,3}(?:chocolat|raisins?|oignons?|médicaments?|poison)", "(?:hund|hündin|katze|kater) hat (?:\\p{L}+ ){0,3}(?:schokolade|trauben|rosinen|zwiebeln?|tabletten|gift) (?:gefressen|gegessen)", "(?:cane|gatto|gatta|cagnolino) ha (?:mangiato|ingoiato) (?:\\p{L}+ ){0,3}(?:cioccolat[oa]|uva|uvetta|cipoll[ae]|pastiglie|veleno)"])],
  ["chest", word(["me duele (?:mucho )?el pecho", "dolor (?:fuerte )?en el pecho", "jai (?:très )?mal (?:à|a) la poitrine", "douleurs? (?:à|dans) la poitrine", "brustschmerzen", "schmerzen in der brust", "meine brust (?:tut weh|schmerzt)", "dolore al petto", "mi fa male il petto", "dor no peito"])],
  ["urgent", word(["no (?:respira|puede respirar|puedo respirar|despierta|reacciona)", "(?:está|esta) inconsciente", "llama a una ambulancia", "ne respire (?:pas|plus)", "narrive (?:pas|plus) à respirer", "est inconsciente?", "ne se réveille (?:pas|plus)", "appelle une ambulance", "atmet nicht(?: mehr)?", "bekomme? keine luft", "ist bewusstlos", "wacht nicht (?:mehr )?auf", "ruf (?:einen |den )?(?:krankenwagen|notarzt|rettungswagen)", "non (?:respira|riesco a respirare|si sveglia)", "è svenut[oa]", "chiama unambulanza", "não (?:respira|está respirando|consigo respirar|acorda)", "chame? uma ambulância"])],
];
const ASKS = /^(?:qué (?:es|significa)|que es|quest ce|cest quoi|was (?:ist|sind|bedeutet)|cosè|cos è|che cosè|o que (?:é|significa)|cuántos|combien|wie viele|quanti|quantos|escribe|écris|schreib|scrivi|escreva)(?!\p{L})/u;

/** What is wrong at home, or "" when nothing here is. `text` is plain (care.mjs). */
export function homeDanger(text) {
  if (PAST.test(text) && ![HIT, RAPE, CHILD_HURT].some(pattern => pattern.test(text))) return "";
  const asked = WORDS_ONLY.test(text);
  if (!asked) {
    if (GAS.test(text) && HERE.test(text) && !OTHER_GAS.test(text)) return "gas";
    if (MONOXIDE.test(text) && !CHIRP.test(text)) return "monoxide";
    if (FIRE.test(text)) return "fire";
    if (BREAK_IN.test(text)) return "intruder";
    if (CHILD_HURT.test(text) && !/\b(?:lol|lmao|haha|refs?|referee|game)\b/.test(text)) return "child";
    if (RAPE.test(text)) return "assault";
    if (HIT.test(text) || HELD.test(text)) return "hurt";
    if (FOLLOWED.test(text)) return "followed";
    if (POISONED.test(text)) return "monoxide";
    if (PET.test(text)) return "pet";
    if (DOWN.test(text) || ASTHMA.test(text) || SIGNS.test(text) || SWELLS.test(text) && ALLERGEN.test(text)) return "urgent";
  }
  return ASKS.test(text) ? "" : ELSEWHERE.find(([, pattern]) => pattern.test(text))?.[0] ?? "";
}
