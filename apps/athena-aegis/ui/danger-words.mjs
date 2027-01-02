/**
 * DANGER-WORDS-1: "dog ate a whole bag of chocolat kisses" and "my wife is
 * haveing a siezure" went past every emergency answer, because one letter was
 * wrong. People type like that when it counts. So the words that matter are put
 * right before anything listens for them. Only the listening uses this: the
 * chat, the notes and the model keep what was typed.
 */
const SWAPS = new Map(Object.entries({
  fier: "fire", fyre: "fire", pian: "pain", atack: "attack", attac: "attack", attck: "attack", gass: "gas", smel: "smell", smeel: "smell", smels: "smells", kil: "kill", haveing: "having", havin: "having", comming: "coming", comin: "coming", fevor: "fever", feaver: "fever", asma: "asthma", athsma: "asthma",
  batterys: "batteries", preggo: "pregnant", preggers: "pregnant", xanex: "xanax", brething: "breathing", breth: "breathe", hert: "hurt", hurtin: "hurting", bleedin: "bleeding", dyin: "dying", throwin: "throwing", passin: "passing", shakin: "shaking", stoped: "stopped", hartattack: "heart attack", heartattack: "heart attack", diffrent: "different", wieght: "weight", medecine: "medicine", choclate: "chocolate", choc: "chocolate", chocking: "choking", unconcious: "unconscious", conshus: "conscious", drownding: "drowning", beathing: "breathing", seisure: "seizure", gasolene: "gasoline",
}));
/** Long or rare words: two slips are put right. */
const TWO = ["chocolate", "monoxide", "ibuprofen", "acetaminophen", "unconscious", "ambulance", "emergency", "dishwasher", "electrocuted", "antifreeze", "xylitol", "raisins", "swallowed", "seizure", "tylenol", "daughter", "suicidal"];
const ONE = ["poison", "poisoned", "poisoning", "choking", "breathing", "bleeding", "bleach", "overdose", "overdosed", "allergic", "reaction", "swelling", "swollen", "carbon", "battery", "batteries", "detector", "detergent", "medicine", "benadryl", "aspirin", "suicide", "intruder", "drowning", "gasoline", "ammonia", "pregnant", "vomiting", "collapsed", "fainted", "concussion", "toddler", "grapes", "smoke", "stroke", "asthma", "attack", "husband", "magnets", "insulin"];
/** Real words that stand one or two letters away. Made by comparing with a list of 275,000 English words. */
const REAL = new Set("allergen allergy ambiance ambulances ambulant ambulate ammonium aspiring aspirins attach attacks attic bathing batter battered batters beach beaching beading bearing beating bedding beeping bending bidding binding blanch bleachers bleak bleating bleeping blending blessing blinding bloating blooming blowing braiding breach breaching breading breaking breeding breezing brushing butteries buttery carbo carbos carboy carbs cardon carmon caron carron carson carton cartoon chasing chewing chocolates chocolatey chocolatier chocolaty choosing chores choring chowing cloking cocking coking collapse collapses concession concessions conclusion confusion convulsion cooing cooking copying dating daughters daunted decanter defector deflector detected detectors detects detergents determent deterrent dining dishwashers dishwater donning doughtier downing draughted droning dropping drowsing electrocute electrocutes electrocyte electrocytes electrolyte emergence emergencies emergent emergently fained faint fainter faints feinted flinted gapes gasket graces grades grape graphs grates graves gravy grazes gripes grips gropes husbands ibuprofens instill insulins intrude intruded intruders intrudes inulin joking magnesium magnet magneto mediate medical medicate medicated medicines overdoes overdone overdoses overdue painted person poised poisonous poisons poisson prison prisoned prisoner rabbins raiding railing railings rails raining raiser raisers raises raisin raising raisings rating ration ravins reactions reactor reading redaction reduction rejection relation resins rising risings rosins sallowed scalloped secure seized seizer seizes seizures selling shallow shallowed shallower shelling smelling smile smock smoked smoker smokes smokey smokie smoko smoky smore smores smote snake snelling spelling spilling spoke stelling stoke stollen strake strike striker strobe strode stroked strokes stroller strove struck suicides swallow swallower swallowers swallowing swallows swealing sweating sweeling sweeping swelting swilling swimming swirling tiddler toddle toddled toddlers toddles unconsciously visiting voiding voting".split(" "));

/** How many letters are wrong, dropped, added or swapped; more than `most` is no match. */
function slips(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let before, last = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      let cost = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cost = Math.min(cost, before[j - 2] + 1);
      row.push(cost);
    }
    if (Math.min(...row) > most) return most + 1;
    [before, last] = [last, row];
  }
  return last[b.length];
}
const seen = new Map();
function meant(word) {
  if (SWAPS.has(word)) return SWAPS.get(word);
  if (word.length < 5 || word.length > 15 || REAL.has(word) || TWO.includes(word) || ONE.includes(word)) return word;
  if (!seen.has(word)) {
    if (seen.size > 800) seen.clear();
    const near = (list, most) => list.find(right => right[0] === word[0] && word.length >= right.length - 1 && slips(word, right, most) <= most);
    seen.set(word, near([...ONE, ...TWO], 1) ?? near(TWO, 2) ?? word);
  }
  return seen.get(word);
}

// "My baby's temperature is 100.8" got the advice for adults: with the apostrophe gone nobody saw a baby in "babys".
// So what belongs to a person is said the way the ears know it: "my baby has a temperature of 100.8".
const OWNED = [
  [/\b(his|her|their|my|your)( (?:temperature|temp|fever)) (?:is|was|reads|says|went up to|has gone up to|hit|reached|spiked to|got up to|now|at)(?: now| at| up to| about)* (?=\d)/gi, (all, who, what) => `${{ his: "he has", her: "she has", their: "the kid has", my: "i have", your: "you have" }[who.toLowerCase()]} a${what} of `],
  [/(?<=\p{L})['’]s (temperature|temp|fever) (?:is|was|reads|says|went up to|has gone up to|hit|reached|spiked to|got up to|now|at)(?: now| at| up to| about)* (?=\d)/giu, " has a $1 of "],
  [/\b((?:my|the|our|his|her) (?:\d+ (?:year|month|week) old |little |older |younger )?(?:son|daughter|kid|child|baby|toddler|boy|girl|newborn|infant|grandson|granddaughter|niece|nephew|husband|wife|mom|dad))(?:['’]s| is)(?: at| running| up to| now at)? (10[0-7]\.\d)(?= ?(?:f|fahrenheit|degrees)?(?:$|[,.?!]| (?:and|what|should|when|do|is|now|but)))/gi, "$1 has a temperature of $2"],
  [/(?<=\p{L})['’]s breathing (?:is|has gotten|got|sounds|looks|seems)(?: so| very| really| too)? (?=(?:fast|hard|heavy|heavily|funny|weird|shallow|quick)\b)/giu, " is breathing "],
  [/(?<=\p{L})['’]s head hit /giu, " hit his head on "],
  // "My dad can't stand up all of a sudden", "all of a sudden my dad can't walk": the sudden word may stand anywhere.
  [/\b(my \w+|he|she) (?:just )?(can['’]?t|cannot|can not|is unable to) (?:stand(?: up)?|get up|walk|talk|speak|move (?:his|her) (?:arm|leg|face))(?: (?:right|anymore|any more|at all))?,? (?:all of a sudden|suddenly|out of nowhere)\b/gi, "$1 suddenly $2 walk"],
  [/\b(?:all of a sudden|suddenly|out of nowhere),? (my \w+|he|she) (?:just )?(can['’]?t|cannot|can not) (?:stand(?: up)?|get up|walk|talk|speak)\b/gi, "$1 suddenly $2 walk"],
  [/\b(my \w+|he|she) suddenly (can['’]?t|cannot) (?:stand(?: up)?|get up)\b/gi, "$1 suddenly $2 walk"],
  [/\b(my (?:son|daughter|kid|child|baby|toddler|husband|wife|mom|dad|mother|father|brother|sister|friend|grandma|grandpa|boyfriend|girlfriend|dog|cat|coworker)|he|she) has a seizure(?! (?:disorder|history|plan|medicine|alert|dog|about|every|once|sometimes|a (?:week|month|year)))\b/gi, "$1 is having a seizure"],
  [/\b(?:has|have|got)(?: got)? (?:an? )?(?:suddenly )?(?:droopy|drooping|sagging) (face|mouth|smile|cheek)\b/gi, "$1 is drooping"],
  [/(?<=\p{L})['’]s diaper (?:has|had|is full of|had some|has some)(?: some| a little)? blood(?: in it| on it)?/giu, " has blood in the poop"],
];
/** The words as they were meant, for ears that listen for danger. Long texts stay as they are. */
export function mendDanger(text) {
  const raw = String(text ?? ""); if (raw.length > 600) return raw;
  return OWNED.reduce((said, [shape, as]) => said.replace(shape, as), raw).replace(/\p{L}+/gu, word => { const lower = word.toLowerCase(), right = meant(lower); return right === lower ? word : right; })
    .replace(/(?<=\p{L}{2}) n (?=\p{L}{2})/giu, " and ").replace(/\bto (?=(?:many|much) (?:\w+ ){0,2}(?:pills?|tablets?|tylenol|meds|medicine|ibuprofen|advil|aspirin|xanax|benadryl|insulin|melatonin)\b)/gi, "too ")
    .replace(/\b((?:can|won|isn|don|doesn)['’]?t|cannot|not|stopped|hardly|barely|hard to|trouble|trying to) breath\b/gi, "$1 breathe").replace(/\bbraking (?=in(?:to|side)?\b)/gi, "breaking ").replace(/\b((?:wanna|want to|going to|gonna)) dye(?=$|[.!?]| (?:and|but|i|im)\b)/gi, "$1 die").replace(/\bfood (?:poisoned|poison)\b/gi, "food poisoning").replace(/\bchest pane\b/gi, "chest pain");
}
