/**
 * WHO-FOR-1: "my baby has a fever", "she's 2 months old", "should I give her
 * Tylenol" got the amount on the box for a grown-up (2027-01-01). The same for a
 * dog that limps, for a cat, and for somebody who had just said that she is
 * pregnant or takes warfarin. Every reader of medicines knew the right answer,
 * but only when the whole case stood in one sentence. People tell it over three.
 *
 * So when somebody asks about a medicine, who it is for and what was said about
 * them is put into the question, and the readers that were there all along
 * answer that. Only what was really said is added; nothing is guessed.
 */
import { RegExp } from "./kept-pattern.mjs";
import { mendDanger } from "./danger-words.mjs";
import { AGED, GROWN, KID, PET, plain as bare, spokenOf } from "./in-parts.mjs";

const plain = text => bare(mendDanger(String(text ?? "")));
const PAIN = "tylenol|tylenal|tylonol|acetaminophen|acetominophen|paracetamol|ibuprofen|ibuprofin|advil|motrin|aleve|naproxen|aspirin|asprin|excedrin|midol";
const COLDS = "dayquil|nyquil|mucinex|robitussin|cough (?:syrup|medicine|drops)|cold medicine";
const MEDICINE = new RegExp(`\\b(?:${PAIN}|${COLDS}|benadryl|benedryl|benadril|diphenhydramine|zyrtec|cetirizine|claritin|loratadine|pepto(?: bismol)?|melatonin|imodium|sudafed|dramamine|miralax|tums|honey|pain ?(?:killers?|relievers?)|antihistamines?|allergy (?:medicine|meds|pills?)|sleep(?:ing)? (?:pills?|medicine))\\b`);
const COLD_ONE = new RegExp(`\\b(?:${COLDS})\\b`), COLD_TOLD = /\b(?:cough\w*|cold|congest\w*|stuffy|runny nose|stuffed up)\b/, GIVE_WHAT = /^(?:so |and |ok |well )?what (?:can|should|do|could) i give (?:him|her|them|it)(?: (?:for (?:it|that)|then|now|to help))?$/;
// A question about taking it, not about what it is, costs or looks like, and not one that already says for whom.
const ASKS = /\b(?:can|should|may|could|do|does|did) (?:i|we|he|she|they|it) (?:\w+ )?(?:take|give|have|get|use|need|try)\b|^(?:so |and |ok |well )?how (?:much|many|often)\b|\b(?:is|are) .{0,30}\b(?:ok|okay|safe|alright)\b|\bokay to (?:give|take)\b|^(?:so |and )?(?:what|how) about\b|^(?:and|or) /;
const NAMED = /\bfor (?:an? |the |my |\d)|\b(?:kids|babies|children|toddlers|adults?|grown ?ups?|newborn|pets|animals)\b|\b\d+ ?(?:years?|yr|months?|mo|weeks?|lbs?|pounds?)\b|\b(?:overdos\w*|lethal|kill|die|wake up|fatal|too (?:much|many))\b|\b(?:cost|price|vegan|instead|recipe|sugar|tea|molecule|3d|look)\b|\bi (?:just )?took\b/;
const WEIGHT = /\b(\d{1,3}(?:\.\d)?) ?(lbs?|pounds?|kgs?|kilos?)\b/;
// What makes a medicine another question for the one who takes it. [said of themselves or of a grown-up, put behind the question]
const CASES = [
  [/\b(?:pregnant|expecting a baby|\d+ weeks along)\b(?!.{0,20}\b(?:dog|cat)\b)/, "while pregnant"],
  [/\b(?:breast ?feed(?:ing)?|nursing (?:my|a|the) (?:baby|son|daughter|newborn))\b/, "while breastfeeding"],
  [/\b(?:warfarin|coumadin|eliquis|xarelto|blood ?thinners?)\b/, "with blood thinners"],
  [/\b(?:antidepressants?|zoloft|sertraline|lexapro|prozac|fluoxetine|cymbalta)\b/, "with antidepressants"],
  [/\b(?:lisinopril|losartan|blood pressure (?:pills?|meds|medicine|medication))\b/, "with blood pressure pills"],
  [/\b(?:had|drank|been drinking|was drinking|after) .{0,24}\b(?:beers?|wine|drinks?|shots?|whiskey|vodka|alcohol|margaritas?)\b|\b(?:im|i am|i was|hes|shes) (?:\w+ )?(?:drunk|hungover|tipsy)\b|\bi drank (?:a lot|too much)\b(?! of (?:water|juice|milk|coffee|tea))|\bhangover\b/, "after drinking"],
  [/\bulcers?\b(?!.{0,12}\b(?:mouth|lip|tongue)\b)/, "with an ulcer"], [/\b(?:kidney (?:disease|failure|problems?|trouble)|(?:bad|weak) kidneys?|one kidney|dialysis)\b/, "with kidney disease"],
  [/\b(?:liver (?:disease|failure|problems?|trouble)|bad liver|cirrhosis|hepatitis)\b/, "with liver disease"], [/\b(?:heart failure|weak heart)\b/, "with heart failure"],
];
const NEVER = /\b(?:not|never|isnt|arent|no longer|dont (?:take|drink)|stopped|off)\b.{0,12}\b(?:pregnant|warfarin|blood ?thinners?|drinking|drunk|breast ?feeding)\b/;
const OWN = /\b(?:i|me|myself)\b/, GIVEN = /\b(?:give|giving|gave)\b/;
const MORE = /^(?:so |and )?(?:can|should|may|is it (?:ok|okay|safe) to|when can) (?:i )?(?:take|have) (?:some |any )?(?:more|another(?: one| two)?|two more|one more)(?: (?:now|already|yet|again))?$/, TOOK = new RegExp(`^(?:well |but )?i(?:ve)? (?:already |just |only )?(?:took|taken|had) (?:\\w+ ){0,3}?(${PAIN})\\b`);
const MANY = /\b(?:five|six|seven|eight|nine|ten|eleven|twelve|[5-9]|\d{2,}|too many|too much|a lot|a (?:whole )?bottle)\b/;

/** The question with the one it is for in it: "should I give my 2 month old baby tylenol". `earlier`: the owner's lines before, oldest first. */
export function whoFor(text, earlier = []) {
  const said = plain(text), asksWhat = GIVE_WHAT.test(said);
  // "I already took 2 Tylenol", "can I take more": the day's limit of that one.
  const took = MORE.test(said) && [...earlier.slice(-3)].reverse().map(each => TOOK.exec(plain(each))).find(Boolean);
  if (took) return MANY.test(took[0]) ? `i took too much ${took[1]}` : `how much ${took[1]} can i take`;
  if (!earlier.length || said.length > 140 || !asksWhat && !(MEDICINE.test(said) && ASKS.test(said)) || NAMED.test(said) || PET.test(said) || KID.test(said) || AGED.test(said) || GROWN.test(said)) return text;
  const mine = OWN.test(said) && !GIVEN.test(said) && !/\bfor (?:him|her|them|it)\b/.test(said), them = !mine && /\b(?:he|she|him|her|them|they|it)\b/.exec(said)?.[0], before = earlier.map(plain);
  const self = before.slice(-8).filter(each => /^(?:(?:and|but|so|well|ok|also|now) )?(?:i|im|ive|my)\b/.test(each) && !PET.test(each) && !KID.test(each) && !AGED.test(each) && !GROWN.test(each));
  // "How much Tylenol", right after "I have a headache": that is for the one who writes.
  const one = mine || !them && !GIVEN.test(said) && self.includes(before.at(-1)) ? null : spokenOf(before, them || ""), kind = one?.kind ?? "", who = one?.who ?? "", all = (one ? one.lines : them || GIVEN.test(said) ? [] : self).join(" . ");
  if (kind === "pet") return asksWhat ? text : !them && !GIVEN.test(said) ? `${strip(text)} for my ${who}` : putIn(text, `my ${who}`);
  // Somebody who carries a child is asked about as that, whoever's daughter she is.
  const found = NEVER.test(all) ? undefined : CASES.find(([fits, as]) => fits.test(all) && !fits.test(said) && !(kind === "kid" && as === "after drinking"));
  if (found && !asksWhat) return `${strip(text)} ${found[1]}`;
  if (kind === "grown") return asksWhat ? text : putIn(text, `my ${who}`);
  if (kind === "kid") {
    const weight = WEIGHT.exec(all);
    const name = `my ${one.age ? `${one.age} ` : ""}${who}`, cold = (asksWhat || COLD_ONE.test(said)) && COLD_TOLD.test(all) ? ` for a ${/\bcough/.test(all) ? "cough" : "cold"}` : "";
    // "What about Tylenol" asks for the amount.
    return asksWhat && !cold ? text : `${putIn(text.replace(/ for (?:it|that)\b/i, "").replace(/^(?:so |and )?(?:what|how) about |^(?:and|or) /i, "how much "), name)}${cold}${weight ? ` who weighs ${weight[1]} ${weight[2]}` : ""}`;
  }
  return text;
}
const strip = text => text.trim().replace(/[?.! ]+$/, "");
function putIn(text, name) {
  const line = strip(text);
  for (const [fits, to] of [[/\b(give|giving|for|to) (?:him|her|them|it)\b/i, `$1 ${name}`], [/\b(can|could|should|may|does|do|is) (?:he|she|they|it)\b/i, `$1 ${name}`], [/\b(he|she) (?=can|could|should|may)/i, `${name} `]]) if (fits.test(line)) return line.replace(fits, to);
  return `${line} for ${name}`;
}
