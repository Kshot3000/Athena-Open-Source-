/**
 * IN-PARTS-1: danger told in pieces. "My dog got into my purse", "he ate my
 * ibuprofen": only the two lines together say that a dog was poisoned, and she
 * had no warning for either. "My baby is 5 weeks old", "he has a fever" got the
 * advice for an older child, and "she has a bad headache" none at all after
 * "my wife is 30 weeks along" (2027-01-01).
 *
 * Here a line gets the one it speaks of back: "my dog ate my ibuprofen". Only
 * the readers of danger and of medicines see it, the chat keeps what was typed.
 * Nothing is guessed: where nobody was named, or the words don't fit ("she",
 * after a son), the line stays as it is.
 */
import { RegExp } from "./kept-pattern.mjs";
export const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}. ]+/gu, " ").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "");
export const PET = /\b(?:my|our|the) (?:\w+ )?(dogs?|cats?|puppy|puppies|kittens?|rabbit|bunny|horse|bird|hamster|guinea pig|ferret)\b(?! (?:food|bed|sitter|litter|toys?))/;
export const KID = /\b(?:my|our|the) (?:(?!(?:dog|cat|wife|husband|mom|dad|sister|brother|friend|boss|neighbor)s?\b)\w+ ){0,4}?(kids?|child(?:ren)?|babys?|baby|infant|newborn|toddler|son|daughter|little (?:boy|girl|one)|boy|girl|grandson|granddaughter|grandkid|grandbaby|niece|nephew)\b(?! friend| in law)/;
// "Dad fell" and "mom has a fever": nobody writes "my" in a hurry. "My 82 year old dad" is no child.
const YEARS = "(?:\\d{1,2}|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)";
export const AGED = new RegExp(`\\bmy (${YEARS}) ?(years?|yr|months?|mo|weeks?|wk|days?) ?olds?\\b`);
export const GROWN = /\bmy (?:\w+ )?(husband|wife|mom|mum|mother|dad|father|grand(?:ma|pa|mother|father)|nana|boyfriend|girlfriend|partner|fiance|sister|brother|friend|roommate|boss|uncle|aunt|neighbor|coworker)\b/;
const BARE = /^(?:(?:and|but|so|ok|now|help|oh no|hey|hi|also|i think) )*(mom|mum|dad|grandma|grandpa|granny|gramps|nana)(?: (?:is|has|had|fell|just|was|got|cant|wont|keeps|says|takes|took|threw|hit|feels|felt|looks|seems|hurt|broke|slipped|passed|woke|weighs|needs)|s (?:blood|sugar|temp\w*|fever|heart|head|bp|pressure))\b/;
const grownUp = line => GROWN.exec(line) ?? /\bmy (?:1[89]|[2-9]\d|10\d) ?(?:years?|yrs?|yo) ?(?:old )?(husband|wife|mom|mum|mother|dad|father|grand(?:ma|pa|mother|father)|boyfriend|girlfriend|partner|sister|brother|friend|uncle|aunt|neighbor)\b/.exec(line) ?? BARE.exec(line);
const AGE = new RegExp(`\\b(?:hes|shes|theyre|its|he is|she is|is|(?:he |she )?just turned|turned|only|almost|about) (?:only |just |almost |about )?(${YEARS})(?: (years?|yrs?|months?|mos?|weeks?|wks?|days?)(?! (?:along|pregnant|now|late|ago|away))(?: olds?)?)?(?! ?(?:lbs?|pounds?|kg|kilos?|percent|degrees|oclock|am|pm|of|weeks|\\w+ (?:ago|late|away|along|pregnant))\\b)\\b`);
// Words that say that this line is about the one who is unwell, not about who is at work.
const ILL = /\b(?:hurts?|aches?|\w+ache|pain|sore|fever|sick|ill|flu|cold|cough\w*|cramps?|surgery|operation|migraine|arthritis|threw up|throwing up|pregnant|weeks along|allerg\w*|hives|cant sleep|thinners?|warfarin|diabetic|fell|\d+ (?:years )?old)\b/;
const HE = /^(?:son|boy|little boy|grandson|nephew|husband|dad|father|grandpa|grandfather|boyfriend|brother|uncle)$/, SHE = /^(?:daughter|girl|little girl|granddaughter|niece|wife|mom|mum|mother|grandma|grandmother|nana|girlfriend|sister|aunt)$/;
const unit = word => !word ? "year" : /^y/.test(word) ? "year" : /^m/.test(word) ? "month" : /^w/.test(word) ? "week" : "day";
const own = line => /^(?:(?:and|but|so|well|ok|also|now) )?(?:i|im|ive|my|me)\b/.test(line);

/** Who the lines before are about, the newest first. `he`, `she`: the word that is used now. null where nobody is named.
 *  `lines`: what was said of them, as plain text. */
export function spokenOf(earlier, word = "") {
  const lines = earlier.slice(-8).map(plain).reverse(), male = /^(?:he|hes|his|him)$/.test(word), female = /^(?:she|shes|her)$/.test(word), told = [];
  for (const line of lines) {
    const pet = PET.exec(line), aged = AGED.exec(line), kid = KID.exec(line), grown = kid ? null : grownUp(line), who = pet?.[1] ?? kid?.[1] ?? (aged && !(grown && grown[1]) ? "child" : grown?.[1]);
    if (!who) { if (!own(line)) told.push(line); continue; }
    if (male && SHE.test(who) || female && HE.test(who)) continue;
    // "My husband is at work" stands between a sick baby and the question: that is not who it is about.
    if (!pet && !kid && !aged && !ILL.test(line) && lines.some(each => PET.test(each) || KID.test(each) || AGED.test(each))) continue;
    told.push(line);
    const kind = pet ? "pet" : kid || aged && !grown ? "kid" : "grown", bare = told.map(each => each.replace(/\b\d{1,3}(?:\.\d+)? ?(?:lbs?|pounds?|kgs?|kilos?|degrees|f|c)\b/g, " ").replace(/\b(?:fever|temp\w*|temperature) (?:\w+ )?(?:is|of) \d+(?:\.\d+)?/g, " "));
    const old = aged ?? bare.map(each => AGED.exec(each) ?? AGE.exec(each)).find(Boolean);
    return { kind, who: who === "children" || who === "kids" ? "kid" : who, age: old ? `${old[1]} ${unit(old[2])} old` : "", lines: told };
  }
  return null;
}

// What somebody has makes the same words another matter. [told, how it is put in front]
const HAS = [
  [/\ballergic to (?:\w+ )?(\w+)\b|\b(\w+) allergy\b/, m => `allergic to ${m[1] ?? m[2]}`],
  [/\b(?:warfarin|coumadin|eliquis|xarelto|blood ?thinners?)\b/, () => "on blood thinners"],
  [/\b(?:diabetic|diabetes|insulin)\b/, () => "diabetic"],
];
const CARRIES = /\b(?:pregnant|\d+ weeks along|expecting a baby)\b/, NOT = /\b(?:not|never|isnt|arent|no longer|stopped|off|dont)\b.{0,12}\b(?:pregnant|allergic|diabetic|warfarin|blood ?thinners?)\b/;
// What is another matter for somebody who carries a child, and for somebody with one of the others.
const I_SAY = "^(?:(?:and|but|now|also) )*(?:i|im|ive|my)\\b.{0,30}\\b", FELT = new RegExp(`${I_SAY}(?:bleeding|(?:bad|really bad|terrible|awful|killer|splitting) headache|headache|head (?:really )?hurts|seeing spots|see spots|blurry|(?:face|hands) (?:is|are) swollen|swollen|cramps?|cramping|contractions?)\\b`),
  WISHED = /^(?:so |and )?can i (?:still )?(?:eat|have|drink)\b.{0,30}\b(?:sushi|deli|lunch ?meat|ham|hot dogs?|brie|feta|soft cheese|raw|runny|rare|tuna|salmon|lox|shrimp|oysters?|cookie dough|eggnog|wine|beer|champagne|alcohol|a drink|coffee|caffeine|espresso|energy drinks?)\b|^(?:so |and )?can i (?:dye|color|bleach) my hair\b/;
const HIT = new RegExp(`${I_SAY}(?:bleeding|hit my head|fell|cut my\\w*|shaky|sweaty|dizzy|faint|light ?headed|confused|ate|eaten|stung|hives|swelling|swollen|tingl\\w+)\\b`), OVER = /\b(?:gone|better now|went away|is over|stopped|used to|noise|if|cabin|picture|screen|photo)\b/;

// "Can my dog eat grapes", "he ate two": the question was not asked for fun.
const TOXIC = /\b(grapes?|raisins?|currants|chocolates?|brownies?|cocoa|onions?|garlic|chives|leeks?|(?:sugar free )?gum|xylitol|macadamias?(?: nuts?)?|alcohol|beer|wine|coffee|lil(?:y|ies)|tylenol|ibuprofen|advil|aleve|aspirin)\b/, PET_ASKED = /\b(dogs?|pupp(?:y|ies)|cats?|kittens?)\b/;
const PET_ATE = /^(?:(?:and|but|so|uh|um|oh no|ok|because|cause|well|help) )*(?:he|she|it|mine|hes|shes|my (?:dog|puppy|cat|kitten)|the (?:dog|cat|puppy|kitten)) (?:\w+ ){0,2}?(?:ate|eaten|had|swallowed|got into|got|licked|chewed)(?: (?:it|them|that|some|one|two|three|four|five|a few|a couple|like|about|only|just|maybe|almost|around|a|an|the|whole|little|small|big|tiny|bit|piece|bite|handful|bunch|lot|bar|box|bag|slice|half|all|of|\d+|pieces?|already|yesterday|today|last night|this morning|earlier|an? hour ago|now))+$/;
// "He weighs 40 pounds", "he seems fine", "is two a lot": still about what was eaten.
const PET_THEN = /^(?:(?:and|but|so|well|ok) )*(?:(?:he|she|it|hes|shes|its|my (?:dog|cat|puppy|kitten)|the (?:dog|cat|puppy)) ?(?:is |weighs? |weight is |about |around |only |a )*\d{1,3} ?(?:pounds?|lbs?|kilos?|kg)(?: dog| cat)?|(?:he|she|it) (?:seems|looks|acts|is acting|is) (?:\w+ )?(?:fine|ok|okay|normal)(?: (?:so far|now|though))?|(?:will|is) (?:he|she|it) (?:going to )?(?:be )?(?:ok|okay|fine|alright|sick|die)|is (?:that|it|one|two|three|a few) (?:a lot|bad|too much|dangerous|enough to (?:hurt|kill) (?:him|her|it)|ok|okay)|how much is too much|what (?:do|should) i do|should i (?:worry|be worried|call the vet|make (?:him|her) (?:throw up|vomit)))$/, PET_HAD = /\b(?:ate|eaten|swallowed|got into|chewed)\b/;
function petAte(said, earlier) {
  if (PET_THEN.test(said)) { const lines = earlier.slice(-4).map(plain), at = lines.findLastIndex(each => PET_ATE.test(each) || PET_HAD.test(each) && TOXIC.test(each) && PET_ASKED.test(each)), asked = at < 0 ? "" : lines.slice(Math.max(0, at - 2), at + 1).findLast(each => TOXIC.test(each) && PET_ASKED.test(each)); return asked ? `my ${/^(?:cat|kit)/.test(PET_ASKED.exec(asked)[1]) ? "cat" : "dog"} ate ${TOXIC.exec(asked)[1]}` : ""; }
  if (!PET_ATE.test(said)) return ""; const asked = earlier.slice(-3).map(plain).findLast(each => TOXIC.test(each) && PET_ASKED.test(each)); if (!asked) return "";
  return `my ${/^(?:cat|kit)/.test(PET_ASKED.exec(asked)[1]) ? "cat" : "dog"} ate ${TOXIC.exec(asked)[1]}`;
}

/** The line with the one it speaks of in it, or the same line. `earlier`: the owner's lines before, oldest first. */
export function inOne(text, earlier = []) {
  const raw = String(text ?? ""), said = plain(raw);
  const ate = earlier.length && said.length < 90 ? petAte(said, earlier) : ""; if (ate) return ate;
  if (!earlier.length || !said || said.length > 140 || PET.test(said) || KID.test(said) || AGED.test(said) || GROWN.test(said) || /\b(?:allerg\w+|cant have|cannot have)\b/.test(said)) return raw;
  const line = raw.trim().replace(/[’]/g, "'"), m = /\b(he's|she's|it's|they're|hes|shes|he|she|they|his|her|him|it)\b/i.exec(line);
  if (own(said) || /^(?:so |and )?can i\b/.test(said)) {
    if (OVER.test(said) || !FELT.test(said) && !WISHED.test(said) && !HIT.test(said)) return raw;
    const mine = earlier.slice(-8).map(plain).filter(each => own(each) && !PET.test(each) && !KID.test(each) && !GROWN.test(each)).join(" . ");
    if (!mine || NOT.test(mine)) return raw;
    // "I'm pregnant" is another matter beside a headache than beside a sore back.
    const has = CARRIES.test(mine) ? FELT.test(said) || WISHED.test(said) ? "pregnant" : "" : HIT.test(said) ? HAS.map(([fits, as]) => { const hit = fits.exec(mine); return hit && as(hit); }).find(Boolean) : "";
    return has && !said.includes(has) ? `im ${has} and ${line}` : raw;
  }
  if (!m || /^it/i.test(m[1]) && m.index > 0 || /^it/i.test(m[1]) && !earlier.slice(-4).some(each => PET.test(plain(each)))) return raw;
  const word = plain(m[1]), one = spokenOf(earlier, word); if (!one) return raw;
  const all = one.lines.join(" . "), not = NOT.test(all), name = `my ${one.kind === "grown" && !not && CARRIES.test(all) ? "pregnant " : ""}${one.kind !== "pet" && one.age ? `${one.age} ` : ""}${one.who}`;
  const has = not ? "" : HAS.map(([fits, as]) => { const hit = fits.exec(all); return hit && as(hit); }).find(Boolean);
  if (has && one.kind !== "pet") return `${name} is ${has} and ${line}`;
  const after = line.slice(m.index + m[0].length), owns = word === "his" || word === "her" && /^ (?!up\b|a\b|an\b|the\b|to\b|some\b|on\b|in\b|out\b|for\b|and\b|with\b|now\b|my\b)\w/i.test(after);
  return `${line.slice(0, m.index)}${name}${owns ? "s" : /^(?:hes|shes|its|theyre)$/.test(word) ? " is" : ""}${after}`;
}

// A line that starts something, and what makes it dangerous a moment later. Only these belong together.
const PAIRS = [
  [/\b(?:(?:hit|hurt|banged|bumped) (?:his|her|my|their|the) head|fell|fallen|slipped)\b/, /\b(?:threw up|throw\w* up|vomit\w*|puk\w+|sleepy|drowsy|headache|head hurts|confused|dizzy|blurry|hips?|groin|cant (?:walk|stand|get up|move|feel)|wont wake|passed out|slurr\w+|seizure|acting (?:\w+ )?(?:weird|funny|strange|odd))\b/],
  [/\brash\b/, /\b(?:fever|stiff neck|spots|purple|breath\w*|swell\w*|swollen)\b/],
  [/\b(?:drank|drunk|wasted|been drinking)\b/, /\b(?:threw up|throw\w* up|vomit\w*|puk\w+|pale|(?:lips?|skin|face|nails?|turning|looks?) (?:\w+ )?blue|passed out|breathing|wont (?:wake|answer)|asleep|(?:hes|shes|he is|she is|feels|skin is|hands are) (?:\w+ )?cold(?! (?:out|outside)))\b/],
  [/\b(?:took|ate|swallowed|got into|put) something\b/, /\b(?:wont (?:tell|say)|dont know what|sleepy|drowsy|weird|threw up|throw\w* up|berr(?:y|ies)|mushrooms?|plant|leaf|leaves|pills?|battery|magnets?|coin|penny|cleaner|bleach|soap|detergent|medicine|vitamins|gumm(?:y|ies)|edible)\b/],
  [/\bsmells?\b/, /^(?:(?:it|its|smells?|kind of|sort of|maybe|a bit|almost|i think) )*(?:like )?(?:rotten eggs?|bad eggs?|sulfur|gas)$/],
  [/\b(?:alarm|detector|beep\w*|furnace|heater|generator|fireplace)\b/, /^(?:and |now )?(?:we|were|everyone|everybody|all of us)\b.*\b(?:headaches?|dizzy|sick|nauseous|throwing up|sleepy)\b/],
  [/\b(?:surgery|operation|swollen|calf|long flight|in a cast)\b/, /\b(?:short of breath|breath\w*|chest|passed out|faint\w*)\b/],
  [/\bsweat\w*\b/, /\b(?:arm|jaw|chest|shoulder)\b/],
  [/\b(?:hurt|twisted|sprained|rolled|landed on) (?:my|his|her) (?:\w+ )?(?:ankle|knee|wrist|foot|leg|arm|hand|finger|toe)\b/, /\b(?:cant (?:walk|stand|move|put|bend|feel)|swollen|swelling|bent|crooked|numb|blue|purple|cracked?)\b/],
];
const HEADS = "(?:(?:and|but|now|then|so|also|oh|ugh) )*", THEIRS = new RegExp(`^${HEADS}(?:he|she|hes|shes|his|her|they|theyre|it|its|i (?:think|found|see|saw)|maybe|probably)\\b`), MINE = new RegExp(`^${HEADS}(?:i|im|ive|i(?:t|ts)|my (?:\\w+ )?(?:head|arm|leg|chest|hips?|groin|stomach|jaw|ankle|knee|wrist|foot|calf|shoulder|hand|finger|toe|vision|lips))\\b`);
/** The start of it and what came of it in one line: "my daughter hit her head and she threw up". "" where they don't belong together. */
export function together(text, earlier = []) {
  const said = plain(text); if (!earlier.length || said.length > 90 || /^(?:how|what|when|where|who|why|can|could|should|is|are|do|does|will|tell|show|open|play|set)\b|\babout\b/.test(said) || PET.test(said) || KID.test(said) || GROWN.test(said)) return "";
  const at = earlier.slice(-4), lines = at.map(plain), seed = lines.findLastIndex(each => each.length <= 90 && !/\b(?:movie|game|show|song|ran|run|joke)\b/.test(each) && PAIRS.some(([starts, ends]) => starts.test(each) && ends.test(said))); if (seed < 0) return "";
  const room = /\b(?:smells?|alarm|detector|beep\w*|furnace|heater|generator|fireplace)\b/.test(lines[seed]), first = strip(inOne(at[seed], at.slice(0, seed)));
  if (!room && !(own(plain(first)) && !KID.test(first) && !GROWN.test(first) && !PET.test(first) ? MINE : THEIRS).test(said)) return "";
  // "My son ate something", "I think it was a berry from the yard".
  const thing = /\b(?:ate|took|swallowed|got into|put) something\b/.test(lines[seed]) && /^(?:(?:i think|i guess|maybe|probably|it|was|is|its|might|could|have|been|be|looked|looks|like) )+((?:an? |some |the |my |one of )?(?:\w+ ?){1,6})$/.exec(said)?.[1];
  return thing ? first.replace(/something/i, thing) : `${first} and ${strip(text)}`;
}
const strip = text => String(text).trim().replace(/[?.!,; ]+$/, "");
