/**
 * ELDER-1: what somebody who looks after a parent asks. "My grandma has a fever, she's 90" got "mostly you can wait this
 * one out", "my dad's temperature is 101.5 and he is 82" the lines for a child, and "dad fell yesterday", "he's on blood
 * thinners", "he has a headache now" no warning at all (2027-01-01). Told in one line or over several.
 *
 * Read 2027-01-01. Fever: merckmanuals.com, "Fever in Adults" (in older people often a bacterial infection, in the lungs,
 * the urinary tract or the skin; the warning signs; above 104 °F); healthtalk.unchealthcare.org, "Fevers in adults" (from
 * 65 on tell a doctor of any fever, confusion may be the only sign); northfieldhospital.org (over 100 °F counts). Falls:
 * smh.com, "Falls and blood thinners" (the signs for 911, also without a knock on the head; bleeding over 10 minutes);
 * aarp.org, "What to do after a head injury" (it can show days later). Not sure of a pill: sps.nhs.uk, "Advising on missed
 * or delayed doses" (never a double dose unless the prescriber says so). Weight is in told-sums.mjs, from MedlinePlus.
 */
import { mendDanger } from "./danger-words.mjs";
import { emergencyAnswer } from "./emergencies.mjs";
import { numbersFor } from "./care.mjs";
import { KID, PET } from "./in-parts.mjs";

const plain = text => mendDanger(String(text ?? "")).toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}. ]+/gu, " ").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "");
const steps = (...list) => list.map((each, i) => `${i + 1}. ${each}`).join("\n");
const AGED_ONES = /\b(?:my|our|his|her)? ?(?:great )?(?:grand(?:ma|pa|mother|father|dad)|granny|gramps|nana|papa)\b|\bolder (?:man|woman|parent|relative|neighbor)\b|\belderly\b/;
const PARENT = /(?<!\b(?:his|their|your|the|a|for|kids|friends) )\b(?:my )?(?:\w+ )?(mom|mum|dad|mother|father|husband|wife|aunt|uncle|mother in law|father in law)\b/;
const YEARS = /\b(?:is|hes|shes|im|am|theyre|turned|turns|almost|nearly|aged?|my|and|at) (6[5-9]|[7-9]\d)\b(?! ?(?:fever|over|mg|lbs?|pounds?|kilos?|percent|degrees|f\b|bpm|minutes|days|hours|miles|dollars))|\b(6[5-9]|[7-9]\d|10\d) ?(?:years?|yrs?|yo\b|y o\b)/;
const ageOf = lines => { const hit = lines.map(line => YEARS.exec(line)).findLast(Boolean); return hit ? Number(hit[1] ?? hit[2]) : 0; };
const OTHERS = /\bmy (?:son|daughter|kid|baby|toddler|boy|girl|dog|cat|friend|boss|brother|sister)\b/;
const SHE = /\b(?:she|shes|her|(?:mom|mum|mother|grandma|grandmother|granny|nana|wife|aunt)s?)\b/, HE = /\b(?:he|hes|his|him|(?:dad|father|grandpa|grandfather|granddad|gramps|papa|husband|uncle)s?)\b/;
const unlike = (a, b) => SHE.test(a) !== HE.test(a) && SHE.test(b) !== HE.test(b) && SHE.test(a) !== SHE.test(b);
// The line that starts it, and everything said since about the same one. Another person named in between ends it.
function story(said, asks, starts) {
  const lines = [...asks.slice(-5).map(plain).filter(one => one !== said), said], at = lines.findLastIndex(one => starts.test(one)); if (at < 0) return null;
  const since = lines.slice(at), before = at ? lines.slice(Math.max(0, at - 2), at).filter(one => YEARS.test(one) || PARENT.test(one) && one.length < 60).filter(one => !unlike(one, lines[at])) : [];
  if (since.slice(1).some(one => OTHERS.test(one)) || since.some(one => PET.test(one) || KID.test(one) || /\b\d{1,2} (?:months?|weeks?) old\b/.test(one))) return null;
  // "He's 82", said before "his temperature is 101.5", is about the same one.
  const all = /\b(?:he|hes|his|she|shes|her)\b/.test(since[0]) && !PARENT.test(since[0]) && !AGED_ONES.test(since[0]) ? [...before, ...since] : since;
  const text = all.join(" . "), me = /^(?:(?:and|so|help|oh no) )*(?:i|im|ive|my (?:temp\w*|fever))\b/.test(all[0]) && !PARENT.test(all[0]) && !AGED_ONES.test(all[0]), her = !me && SHE.test(text.replace(/\bher\b/g, ""));
  // "She has a fever" after "my dad fell", "I feel dizzy" after his sugar: that is somebody else.
  const mine = /^(?:(?:and|but|now|so|also) )*(?:i|im|ive|my (?:head|arm|leg|hip|back))\b(?! (?:think|guess|gave|checked|took (?:his|her)|called))/;
  if (since.length > 1 && since.slice(1).some(one => mine.test(one) !== me && (mine.test(one) || SHE.test(one) || HE.test(one)) || unlike(one, since[0]))) return null;
  const him = !me && !her && HE.test(text);
  return { text, first: since[0], now: lines.length - 1 === at, age: ageOf(all), old: AGED_ONES.test(text), parent: PARENT.test(text), me, who: me ? ["you", "you", "your"] : her ? ["she", "her", "her"] : him ? ["he", "him", "his"] : ["they", "them", "their"] };
}
const up = text => text[0].toUpperCase() + text.slice(1), does = ([who], one, many) => /^(?:she|he)$/.test(who) ? one : many;

// ---- a fever ----
const HOT = /\b(?:fever|feverish|temp(?:erature)? (?:\w+ ){0,3}?(?:3[89]|40|10[0-7])(?:\.\d)?)\b|\brunning a temp\w*\b/, NO_FEVER = /\b(?:no (?:more )?fever|fever (?:is |has )?(?:gone|broke|went)|without (?:a )?fever|hay fever|cabin fever|dengue|yellow fever|scarlet|last (?:year|month|week)|years ago|used to)\b/;
const WHEN = /^(?:(?:so|and|but|ok) )*(?:when (?:should|do|must) (?:i|we) (?:call|go|worry|take)|should (?:i|we) (?:call|worry|be worried|wait|take (?:him|her|them) (?:in|to))|is (?:that|it|this) (?:bad|serious|dangerous|high|too high|ok|okay|normal)|what (?:should|do|can) (?:i|we) do|can (?:it|this|that) wait|do (?:i|we) need (?:a|the|to call a) doctor)(?: (?:the|a|his|her|my|their|doctor|doc|911|help|him|her|them|it|that|now|then|today|about|until|tomorrow|for|to|with|hospital|er|emergency room|an?))*$/;
const SAYS_AGE = /^(?:(?:and|but|so|oh) )*(?:(?:he|she|they)(?:s|re| is| are)?|hes|shes|my \w+ is|im|i am) (?:\w+ )?(?:6[5-9]|[7-9]\d|10\d)(?: (?:years?|yrs?)(?: old)?)?$/;
function fever(said, asks, n) {
  const s = story(said, asks, HOT); if (!s || NO_FEVER.test(s.text) || /\b(?:oven|turkey|chicken|pool|water|room|house|outside|weather)\b/.test(s.text)) return null;
  const told = s.now || SAYS_AGE.test(said) || WHEN.test(said); if (!told || s.age < 65 && !s.old && !s.parent) return null;
  const heat = Number(/\b(3[6-9]|40|9[6-9]|10[0-7])(\.\d)?\b(?! ?(?:years?|yrs?|and))/.exec(s.first.replace(/\b(?:is|hes|shes) \d+ ?(?:years?|yrs?)?(?: old)?$/, ""))?.[0] ?? 0), f = heat && heat < 45 ? heat * 1.8 + 32 : heat;
  if (f && f < 100) return null; const [who, them, their] = s.who, known = s.age >= 65 || s.old;
  const call = `**Call ${n}** for trouble breathing, chest pain, new confusion, a stiff neck, a seizure, or if ${who} ${does(s.who, "is", "are")} hard to wake or about to faint.`;
  if (!known) {
    if (!s.now) return null; if (/\b(?:husband|wife)\b/.test(s.text)) return null; const grown = emergencyAnswer(/\bmy\b/.test(said) ? said : said.replace(PARENT, all => `my ${all.trim()}`)); return grown ? `**65 or older? Then call the doctor today**, also when the fever isn't high. Younger:\n\n${grown}` : null;
  }
  const line = f >= 104 ? "**Call the doctor now, also at night.** 104 °F (40 °C) or more is a warning sign at any age." : `**Call the doctor today, and don't wait for a higher number.** ${s.age ? `At ${s.age}` : "At that age"} a fever often means an infection that needs treatment, in the lungs, the bladder or the skin, and it can get worse within a day.`;
  return `${line}\n\n${call}\n${steps("Small drinks, often. Light clothes, a light blanket.", `Ask the doctor or pharmacist before the first fever medicine: ibuprofen and aspirin don't go with blood thinners, weak kidneys or a weak heart.`, `Write down the temperature with the time, what ${who} ${does(s.who, "takes", "take")}, and if it burns when ${who} ${does(s.who, "pees", "pee")} or ${who} ${does(s.who, "coughs", "cough")}. They will ask.`, `Older people can be badly ill with hardly any fever. Confused, not eating, or too weak to get up counts just as much.`)}`;
}

// ---- a fall ----
const FELL = /\b(?:fell|fallen|had a (?:bad |little )?fall|took a (?:bad )?(?:fall|tumble|spill)|slipped)\b(?! (?:asleep|in love|for|behind|ill|sick|apart|short|through|out with|into (?:a )?(?:depression|debt|disrepair)|off the wagon|silent|victim))/, NOT_A_FALL = /\b(?:tooth|teeth|price|stocks?|snow|rain|night|phone|picture|hair|rates?|tree|leaves|my mind|years ago|last year|used to|movie|book|dream\w*)\b/;
const THIN = /\b(?:blood ?thinners?|warfarin|coumadin|eliquis|apixaban|xarelto|rivaroxaban|pradaxa|dabigatran|plavix|clopidogrel|brilinta|ticagrelor)\b/, NOT_THIN = /\b(?:not|never|isnt|arent|no longer|dont take|doesnt take|stopped|off|no) (?:\w+ ){0,3}?(?:blood ?thinners?|warfarin|eliquis|xarelto)\b/;
const SIGNS = /\b(?:headache|head (?:really )?(?:hurts|aches|is pounding)|dizz\w+|confus\w+|threw up|throwing up|vomit\w*|nause\w+|sleepy|drowsy|slur\w+|weak(?:ness)?|blurry|double vision|passed out|out cold|unconscious|cant (?:walk|stand|see)|not making sense|acting (?:\w+ )?(?:weird|funny|strange|odd)|hard to wake)\b/;
const HEAD = /\b(?:hit|hurt|banged|bumped|bump on|cut on|landed on) (?:his|her|my|their|the) (?:head|face|forehead)\b/, ASKS_FALL = /\b(?:thinners?|warfarin|coumadin|eliquis|apixaban|xarelto|pradaxa|plavix|brilinta)\b/;
function fall(said, asks, n) {
  const s = story(said, asks, FELL); if (!s || NOT_A_FALL.test(s.first) || NO_FEVER.test(s.first)) return null;
  const thin = THIN.test(s.text) && !NOT_THIN.test(s.text), sign = SIGNS.exec(s.text)?.[0], [who, them, their] = s.who, be = does(s.who, "is", "are");
  if (!s.now && !ASKS_FALL.test(said) && !SIGNS.test(said) && !HEAD.test(said) && !WHEN.test(said)) return null;
  if (thin && sign) return `**Call ${n} now**, or have somebody drive ${s.me ? "you" : them} to an emergency room this minute. After a fall, on blood thinners, ${/head/.test(sign) ? "a headache" : "that"} can be bleeding inside the head, also a day or more later and also when the head hit nothing.\n${steps(`${s.me ? "Don't drive yourself, and don't stay alone" : `Nobody stays away from ${them} until help is there, and ${who} ${does(s.who, "doesn't", "don't")} drive`}.`, "No aspirin, no ibuprofen, and no next dose of the blood thinner until they say so.", `Tell them: the name of the blood thinner, when ${who} last took it, when ${who} fell, and when ${/head/.test(sign) ? "the headache" : "this"} began.`)}`;
  if (thin && HEAD.test(s.text)) return `**Go to an emergency room now, also if ${who} ${does(s.who, "feels", "feel")} fine.** With a blood thinner a knock on the head can bleed inside, slowly, and show only hours or days later. They take a picture of the head.\n\n**Call ${n}** instead for a headache, vomiting, confusion, slurred speech, weakness, or if ${who} ${be} hard to wake.\n\nTake the name of the blood thinner along, and the time of the last dose.`;
  if (thin) return `**Did the head hit anything, or can nobody say for sure? Then go to an emergency room now, also if ${who} ${does(s.who, "feels", "feel")} fine.** With a blood thinner it can bleed inside, slowly, and show only hours or days later.\n\nSurely not the head? Then call ${s.me ? "your" : their} doctor today all the same.\n\n**Call ${n}** for a headache, dizziness, confusion, slurred speech, vomiting, weakness, trouble walking, strong belly pain, or bleeding that won't stop.\n${steps("A cut: press on it for 10 minutes without looking. Still bleeding? Have it seen now.", "A bruise that keeps growing is for the doctor, today.", "No aspirin and no ibuprofen for the pain.")}`;
  return null;
}
/** "Dad fell yesterday but he says he's fine": what to ask him now. Asked last, after every reader that knows what came of a fall. */
export function afterFall(text, tag = globalThis.navigator?.language ?? "") {
  const said = plain(text), s = story(said, [], FELL); if (!s || NOT_A_FALL.test(s.first) || SOFT.test(said)) return null;
  const n = numbersFor("urgent", tag)[0], sign = SIGNS.test(said), [who, them, their] = s.who, be = does(s.who, "is", "are");
  if (s.me || sign || HEAD.test(s.text) || !(s.age >= 65 || s.old || /\b(?:mom|mum|dad|mother|father)\b/.test(s.text)) || said.length > 110) return null;
  return `Three things to ask ${them} now, because after a fall trouble can show days later:\n${steps(`**Did ${their} head hit anything?** Then a doctor looks at it today, also if ${who} ${does(s.who, "feels", "feel")} fine.`, `**${up(does(s.who, "does", "do"))} ${who} take a blood thinner,** such as Eliquis, Xarelto or warfarin? With that and a knock on the head: emergency room now.`, `**Can ${who} stand and walk** without pain in the hip, the groin or the back? If not, have it X-rayed today.`)}\n\nThe next days: **call ${n}** for a headache that grows, confusion, vomiting, slurred speech, or if ${who} ${be} hard to wake.\n\nAnd tell ${their} doctor of the fall, even if nothing came of it. A medicine or low blood pressure may be behind it.`;
}

// ---- did she take it or not ----
const UNSURE = /\b(?:cant|cannot|dont|doesnt|couldnt) (?:remember|recall|know)\b.{0,20}\b(?:if|whether)\b.{0,24}\b(?:took|taken|take|had|gave|given|give)\b.{0,40}\b(pills?|meds|medicines?|medications?|dose|tablets?|insulin|blood ?thinners?|warfarin|eliquis|xarelto|heart \w+|metformin|lisinopril)\b|\b(?:not sure|unsure|forgot|no idea) (?:if|whether)\b.{0,24}\b(?:took|taken|take|had|gave|given)\b.{0,40}\b(pills?|meds|medicines?|medications?|dose|tablets?|insulin|blood ?thinners?|warfarin|eliquis|xarelto|metformin|lisinopril)\b|^(?:(?:so|and|wait|oh no) )*(?:did|have) (?:i|he|she|mom|dad|my \w+) (?:already )?(?:took|taken|take|had) (?:my|his|her|the) (?:\w+ ){0,2}(pills?|meds|medicines?|medications?|dose|insulin|blood ?thinners?)\b.{0,60}\b(?:cant|dont|doesnt) (?:remember|know)\b/;
function unsure(said, n, us) {
  const hit = UNSURE.exec(said); if (!hit || /\b(?:birth control|contracept\w*|the pill\b(?! box)|dog|cat|vitamins?)\b/.test(said)) return null;
  const sugar = /\binsulin\b/.test(said), me = /\b(?:if|whether) i\b|\b(?:did|have) i\b/.test(said) && !/\b(?:gave|give|given)\b/.test(said);
  return `**Don't take${me ? "" : " or give"} another one to be on the safe side.** Two doses at once can do harm${sugar ? ", and with insulin it can be dangerous within the hour" : ", above all with blood thinners, heart, blood pressure, diabetes and strong pain medicine"}.\n${steps(...(sugar ? ["Measure the blood sugar now, and again every hour or two. Have juice ready."] : []), "Count what is left. The date on the label and the number of pills tell whether today's is gone.", "Still not sure? Call the pharmacy, the number is on the label, and say which medicine and when it was due. They know if it should be skipped.", "Then go on with the next one at its usual time. Never two to make up for it.")}\n\n**Two taken after all?** ${us ? "Call Poison Help now, free, day and night: 1-800-222-1222." : "Call your poison line or an emergency room now."} Call ${n} if ${me ? "you faint or struggle to breathe" : "they faint, struggle to breathe or can't be woken"}.\n\nA pill box with a place for each day ends the question. And said to me, “${me ? "I took my pill" : "remember that mom took her pill at 8"}”, it is written down with the time.`;
}

// ---- low sugar, and how it feels ----
const LOW = /\b(?:blood sugar|blood glucose|glucose|sugar) (?:\w+ ){0,3}?([3-6]\d)\b(?! ?(?:percent|grams|mg of))/, FEELS = /^(?:(?:and|but|now|so) )*(?:he|she|they|i|hes|shes|im|theyre) (?:\w+ ){0,2}?(?:shak\w+|sweat\w*|dizzy|confused|pale|clammy|weak|faint|weird|hungry|sleepy|not making sense|acting (?:\w+ )?(?:weird|funny|strange))\b/;
function low(said, asks, n) {
  if (!FEELS.test(said)) return null; const s = story(said, asks.slice(-3), LOW); if (!s || s.now) return null; const [who, them] = s.who, bad = /\b(?:confus\w+|sleepy|making sense|acting|faint)\b/.test(said);
  return `That is the low sugar. ${bad ? `**Call ${n} now** if ${who} can't swallow safely or ${does(s.who, "gets", "get")} harder to wake, and put nothing into the mouth then. Use glucagon if there is some. If ${who} ${does(s.who, "is", "are")} awake and can swallow: ` : ""}**Sugar now:** half a cup (4 oz) of juice or regular soda, a tablespoon of sugar or honey, or 3 to 4 glucose tablets.\n\nMeasure again after 15 minutes. Still under 70? The same again. Over 70: something to eat with protein, such as a cheese sandwich.\n\nStay with ${them === "you" ? "somebody" : them}.${bad ? "" : ` **Call ${n}** if ${who} ${does(s.who, "gets", "get")} confused, can't swallow or can't be woken.`} Then call the doctor today, so it doesn't happen again.`;
}

const SOFT = /\b(?:joke|story|poem|song|movie|lyrics|essay|novel|write|card|cards|recipe|cant|isnt|wont|hurts?|pain|bleeding|broke\w*|hip|answer)\b/;
/** What to do now for an old parent, in one line or over several. Or null. `asks`: the owner's lines before, oldest first. */
export function elderAnswer(text, asks = [], tag = globalThis.navigator?.language ?? "") {
  const said = plain(text); if (!said || said.length > 240 || /\b(?:joke|story|poem|song|movie|lyrics|essay|novel|write|card|recipe)\b/.test(said)) return null;
  const n = numbersFor("urgent", tag)[0]; return fall(said, asks, n) ?? fever(said, asks, n) ?? unsure(said, n, /-US\b/i.test(tag)) ?? low(said, asks, n);
}
