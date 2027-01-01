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
export const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}. ]+/gu, " ").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "");
export const PET = /\b(?:my|our|the) (?:\w+ )?(dogs?|cats?|puppy|puppies|kittens?|rabbit|bunny|horse|bird|hamster|guinea pig|ferret)\b(?! (?:food|bed|sitter|litter|toys?))/;
export const KID = /\b(?:my|our|the) (?:(?!(?:dog|cat|wife|husband|mom|dad|sister|brother|friend|boss|neighbor)s?\b)\w+ ){0,4}?(kids?|child(?:ren)?|babys?|baby|infant|newborn|toddler|son|daughter|little (?:boy|girl|one)|boy|girl|grandson|granddaughter|grandkid|grandbaby|niece|nephew)\b(?! friend| in law)/;
const YEARS = "(?:\\d{1,2}|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)";
export const AGED = new RegExp(`\\bmy (${YEARS}) ?(years?|yr|months?|mo|weeks?|wk|days?) ?olds?\\b`);
export const GROWN = /\bmy (?:\w+ )?(husband|wife|mom|mum|mother|dad|father|grand(?:ma|pa|mother|father)|nana|boyfriend|girlfriend|partner|fiance|sister|brother|friend|roommate|boss|uncle|aunt|neighbor|coworker)\b/;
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
    const pet = PET.exec(line), aged = AGED.exec(line), kid = KID.exec(line), grown = GROWN.exec(line), who = pet?.[1] ?? kid?.[1] ?? (aged ? "child" : grown?.[1]);
    if (!who) { if (!own(line)) told.push(line); continue; }
    if (male && SHE.test(who) || female && HE.test(who)) continue;
    // "My husband is at work" stands between a sick baby and the question: that is not who it is about.
    if (!pet && !kid && !aged && !ILL.test(line) && lines.some(each => PET.test(each) || KID.test(each) || AGED.test(each))) continue;
    told.push(line);
    const kind = pet ? "pet" : kid || aged ? "kid" : "grown", bare = told.map(each => each.replace(/\b\d{1,3}(?:\.\d+)? ?(?:lbs?|pounds?|kgs?|kilos?|degrees|f|c)\b/g, " ").replace(/\b(?:fever|temp\w*|temperature) (?:\w+ )?(?:is|of) \d+(?:\.\d+)?/g, " "));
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

/** The line with the one it speaks of in it, or the same line. `earlier`: the owner's lines before, oldest first. */
export function inOne(text, earlier = []) {
  const raw = String(text ?? ""), said = plain(raw);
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
