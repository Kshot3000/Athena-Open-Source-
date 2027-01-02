/**
 * AFTER-BIRTH-1: "my wife just had a baby and she cries all day", "it's been 3
 * weeks", "is that normal" went to her model, and "I had a baby 3 weeks ago
 * and I can't stop crying" got steps for a fussy baby (2027-01-01).
 *
 * Sources, read 2027-01-01: womenshealth.gov, "Postpartum depression" (the
 * baby blues go within days; longer than two weeks: doctor, nurse or midwife);
 * mchb.hrsa.gov, "National Maternal Mental Health Hotline" and its FAQ (number,
 * call or text, day and night, for families too, no crisis line: 988 and 911);
 * nhs.uk, "Postpartum psychosis" (an emergency); cdc.gov, "Symptoms of
 * Depression Among Women" (about 1 in 8).
 */
import { RegExp } from "./kept-pattern.mjs";
import { numbersFor } from "./care.mjs";

const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim();
const WHO = "(wife|girlfriend|partner|fiancee|daughter|sister|friend|cousin|niece|sister in law|daughter in law)";
const BORN = /\b(?:had|have|having|gave birth to|delivered|got) (?:a|our|my|the|her|twins|(?:a |our |my |her )?(?:first|second|third|new)) ?(?:\w+ )?(?:baby|son|boy|girl|twins)\b|\b(?:had|delivered) (?:our|my|her|the) (?:\w+ )?daughter\b|\bgave birth\b|\b(?:since|after) (?:the|our|my|her) (?:baby|birth|delivery|son|daughter|c section)\b|\bpost ?partum\b|\bbaby blues\b|\b(?:im|i am|shes|she is) a new mom\b|\bnew mom here\b/;
const LOW = "(?:(?:cr(?:y|ies|ying)|sobs?|sobbing|weeps?) (?:all|every|nonstop|non stop|constantly|a lot|so much|for no reason|over (?:everything|nothing))|(?:always|constantly|just|keeps?|keep) (?:cry\\w*|cries|sobbing|sad)|cant stop crying|(?:so|very|really|always) (?:sad|depressed|hopeless)|(?:is|im|shes|feels?|feeling|seems?|been|getting) (?:sad|depressed|hopeless)|(?:feels?|feeling) (?:(?:so|very|really|just) )?(?:down|empty|numb|like a (?:bad|terrible|horrible) mo(?:m|ther))|feels? nothing|(?:doesnt|dont|does not|do not|wont|cant) (?:even )?(?:want to )?(?:hold|touch|look at|see|love|bond with|feel (?:anything for|love for|connected to)|care about) (?:him|her|it|them|(?:the|my|our) (?:\\w+ )?(?:baby|son|daughter|newborn|kid)|being a mo(?:m|ther))\\b|regrets? (?:having|it)|baby blues|post ?partum depression)";
const low = new RegExp(`\\b${LOW}`), NOTHING_FOR = /\b(?:i|she) (?:feels? (?:nothing|no (?:love|connection))|(?:dont|doesnt) (?:feel (?:anything|love|connected)|love|bond with|want to (?:hold|touch|see))) (?:for |to |with )?(?:my|her|the|our) (?:\w+ )?(?:baby|newborn|infant)\b/;
const OTHER = /\b(?:what (?:is|are|causes)|whats|years ago|used to|miscarr\w*|stillborn|lost (?:the|our|my|her) (?:baby|son|daughter)|died|passed away|didnt make it|movie|film|book|story|poem|essay|dog|cat|puppy|the baby (?:cries|wont|is crying)|baby (?:cries|keeps|has been|wont|is) )\b/;
// It is the baby who cries: that is for plain-danger.mjs.
const BABY_DOES = new RegExp(`\\b(?:he|hes|it|its|they|the baby) (?:\\w+ )?${LOW}`), SHE_DOES = new RegExp(`\\b(?:she|shes) (?:\\w+ )?${LOW}`);
const AGE = /\b(\d{1,2}|a|one|two|three|four|five|six|seven|eight|nine|ten|a few|a couple(?: of)?|several) (day|week|month)s?\b/, NUM = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, "a few": 3, "a couple": 2, "a couple of": 2, several: 4 };
const days = said => { const m = AGE.exec(said); return m ? (NUM[m[1]] ?? Number(m[1])) * { day: 1, week: 7, month: 30 }[m[2]] : 0; };
const ASKS = /^(?:so |but |and )?(?:is (?:that|this|it) (?:normal|ok|okay|bad|serious|(?:post ?partum|ppd)(?: depression)?|the baby blues|still normal)|should (?:i|we|she) (?:be )?(?:worr(?:y|ied)|see a doctor|go to (?:a|the) doctor|call (?:someone|somebody|a doctor|the doctor))|(?:what|how) (?:do|can|should) (?:i|we) (?:do|help|help her|say|say to her|tell her|do for her)|(?:does|will|when does) (?:it|that|this) (?:go away|stop|pass|end|get better)(?: by itself| on its own)?|whats wrong with (?:me|her))$/;
const TIME = /^(?:(?:its|it has|it is) been|for|since|about|the baby is|shes|hes|(?:the )?(?:baby|he|she) is|already|like)? ?(?:about |almost |over |like |already )*(?:\d{1,2}|a|one|two|three|four|five|six|seven|eight|nine|ten|a few|a couple(?: of)?|several) (?:day|week|month)s?(?: now| old| already| since)?$/;

/** How the birth, the sadness and its time stand in the lines, or null. */
function read(said, lines) {
  const all = [...lines, said], at = all.findLastIndex(one => BORN.test(one) || NOTHING_FOR.test(one)); if (at < 0) return null;
  const sad = all.slice(at).find(one => low.test(one) && (one !== said || !OTHER.test(one)) || NOTHING_FOR.test(one)) ?? ""; if (!sad || OTHER.test(all[at]) || OTHER.test(sad)) return null;
  const her = all.slice(at).join(" ").match(new RegExp(`\\b(?:my|our) (?:\\w+ )?${WHO}\\b`))?.[1] ?? (/\b(?:she|shes)\b/.test(sad) && !/\b(?:i|im|ive)\b/.test(all[at]) ? "she" : "");
  if (BABY_DOES.test(sad) || !her && SHE_DOES.test(sad)) return null;
  // The sad line of its own has to speak of the same person.
  if (sad !== all[at] && !(her ? /\b(?:she|shes|her|wife|mom)\b/ : /\b(?:i|im|ive|me)\b/).test(sad)) return null;
  return { her, days: days(all.slice(at).join(" ")), sad };
}
/** The answer when somebody is low after a birth, in one line or over several, or null. */
export function afterBirth(text, asks = [], tag = globalThis.navigator?.language ?? "") {
  const said = plain(text), lines = asks.slice(-5).map(plain).filter(one => one !== said); if (!said || said.length > 260 || OTHER.test(said)) return null;
  const now = BORN.test(said) || low.test(said) || NOTHING_FOR.test(said), asked = ASKS.test(said), time = TIME.test(said); if (!now && !asked && !time) return null;
  if (!lines.length && asked) return null;
  const it = read(said, lines); if (!it) return null;
  const earlier = lines.length ? read(lines.at(-1), lines.slice(0, -1)) : null, us = /-US\b/i.test(tag), [n] = numbersFor("urgent", tag), her = !!it.her, late = it.days > 14;
  const now911 = `**Call ${n} or go to an emergency room now if** ${her ? "she talks about hurting herself or the baby, hears or sees things that aren't there, is very confused, or is wound up and hardly sleeps without getting tired. Until help is there, don't leave her alone, and take the baby yourself" : `you have thoughts of hurting yourself or the baby, hear or see things that aren't there, or feel very confused. ${us ? "You can also call or text 988. " : ""}Give the baby to somebody, or lay it down in the crib, and call`}.`;
  const line = us ? `the National Maternal Mental Health Hotline, **1-833-852-6262**. Call or text, free, day and night${her ? ", and families may call too" : ""}` : "";
  const words = `"${her ? "She" : "I"} had a baby${it.days ? ` ${it.days >= 30 ? `${Math.round(it.days / 30)} month${it.days >= 45 ? "s" : ""}` : it.days >= 7 ? `${Math.round(it.days / 7)} week${it.days >= 14 ? "s" : ""}` : `${it.days} day${it.days > 1 ? "s" : ""}`} ago` : ""}, and ${/\b(?:hold|touch|look at|love|bond|nothing|connect\w*|regrets?)\b/.test(it.sad) ? `${her ? "she" : "I"} can't feel close to the baby` : `${her ? "she's" : "I'm"} sad or crying most of the day`}."`;
  // Told before: only what this line adds.
  if (earlier) {
    if (now && !time) return null;
    if (/how (?:do|can|should)|what (?:do|can|should)/.test(said) && her) return `Four things, and the first counts most:\n1. **Make the call for her:** her doctor or midwife${line ? `, or ${line}` : ""}. "I'm calling tomorrow at nine, and I'm coming along" is easier than "you should see somebody".\n2. **Sleep.** Take the baby for one long stretch every night, also if she says she's fine.\n3. **Something to eat in her hand,** and nobody visiting who wants to be served.\n4. **Say:** "This is not your fault. You're not a bad mother. I'm here." Not "but you should be happy".\n\n${now911}`;
    if (/see a doctor|go to (?:a|the) doctor|call/.test(said)) return `Yes. ${it.days && !late ? "Most often it goes by itself within two weeks, but one call too many doesn't exist here" : "One call is enough to begin"}: ${her ? "her" : "your"} doctor or midwife, or the baby's doctor at the next visit, if that comes sooner.${line ? ` Tonight already: ${line}.` : ""}\n\n${now911}`;
    if (it.days && !late) return `Up to two weeks it is mostly the baby blues, and they go by themselves. Sleep and somebody who takes the baby help most. Longer than that, or very strong? Then a call to ${her ? "her" : "your"} doctor or midwife, and not later.\n\n${now911}`;
    if (late && lines.some(one => TIME.test(one)) && read(lines.at(-1), lines.slice(0, -1)).days > 14) return `It happens to about one mother in eight, so you're not alone with it. But it isn't the normal ups and downs any more, and it gets better much faster with help than with waiting.\n\nWill you make that call${line ? `, or ring 1-833-852-6262 tonight` : " tomorrow"}? I can write down with you what you want to say.`;
    if (late) return `Common, yes, but not something to wait out any more. The baby blues are gone after about two weeks. What stays longer can be postpartum depression: an illness, nobody's fault, and it can be treated well, also while nursing.\n\nCall ${her ? "her" : "your"} doctor or midwife ${her ? "with her " : ""}as soon as they open, and say: ${words}${line ? ` Or talk to somebody right now: ${line}.` : ""}\n\n${now911}`;
    return `In the first two weeks, yes, for very many. If it goes on longer, or is very strong, it's time for ${her ? "her" : "your"} doctor or midwife${line ? `, or ${line}` : ""}.\n\n${now911}\n\nHow long ago was the birth?`;
  }
  const open = her ? `That's hard to watch. ${it.days && late ? "And it's good that you ask, because after this long it needs more than patience." : "And it's good that you ask."}` : NOTHING_FOR.test(it.sad) ? "Thank you for telling me. It happens to many, and it doesn't make you a bad mother. For some the love comes late, and when somebody is this worn out or low, it can't get through." : "I'm sorry it's so heavy. You're not a bad mother, and you're not the only one.";
  const what = late ? "**This long after the birth it isn't the baby blues any more.** Those are gone after about two weeks. What stays can be postpartum depression: an illness, nobody's fault, and it can be treated well." : "In the first two weeks, tears and ups and downs are very common, and they pass. That's the baby blues. **Longer than two weeks, or very strong, it can be postpartum depression:** an illness, nobody's fault, and it can be treated well.";
  return `${open}\n\n${what}\n1. **Call ${her ? "her doctor or midwife, and offer to come along" : "your doctor or midwife"}.** The baby's doctor works too. You can say: ${words}${line ? `\n2. **Or talk to somebody right now:** ${line}.` : ""}\n${line ? 3 : 2}. **Tonight:** ${her ? "take the baby for one long stretch so that she can sleep, and put food in her hand. Say \"I'm here\", not \"cheer up\"" : "let somebody take the baby for one long stretch, and sleep. Say it to one person the way you said it to me"}.\n\n${now911}${it.days ? "" : "\n\nHow long ago was the birth?"}`;
}
