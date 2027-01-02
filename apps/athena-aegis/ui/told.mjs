// TOLD-ME-1: "where did I park?", "when is mom's birthday?", "what's my name?"
//
// Her notes and the owner's own sentences hold the answer, but her small
// model sees them without the day they were said, so with two parking places
// it cannot tell which one is new, and it counts days wrong. The app reads
// them itself: newest first, in the owner's words, with the day they were
// said. Pure logic, no DOM, and nothing is stored here. Anything it can't pin
// down returns null and goes to her model.
import { kept as keptForm, RegExp } from "./kept-pattern.mjs";
import { selfNamed } from "./proper.mjs";
import { wellSpelled } from "./typing.mjs";
import { identityName, planRemember } from "./athena-memory.mjs";
import { MONTHS } from "./named-days.mjs";
import { dayOf } from "./date-sums.mjs";
import { capital, flat, stems } from "./list-words.mjs";
import { isFirstName } from "./proper.mjs";
import { asksDeal, dealReply } from "./told-deals.mjs";
import { lifeAsked, lifeReply } from "./told-life.mjs";

const plain = text => flat(text).replace(/[\u2018\u2019]/g, "'");
const midnight = date => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const daysTo = (from, to) => Math.round((Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) - Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / 86_400_000);
const words = (date, options) => new Intl.DateTimeFormat("en-US", options).format(date).replace(/\u202f/g, " ");
const covers = (held, asked) => asked.length > 0 && asked.every(word => held.includes(word));
const same = (a, b) => a.length === b.length && a.every(word => b.includes(word));

// ---- where things are ----
const CAR = "(?:car|truck|van|suv|jeep)", CARS = new RegExp(`^${CAR}$`, "i");
const PLACE = String.raw`(?:in(?:side|to)?|on(?: top of)?|under(?:neath)?|at|behind|beside|by|near|next to|between|above|below|beneath|outside|across from|in front of|with|over)`;
const THING = String.raw`((?:[\p{L}\p{N}'-]+ ){0,3}[\p{L}\p{N}'-]+?)`;
const LEAD = String.raw`^(?:(?:ok(?:ay)?|so|and|also|oh|btw|fyi|by the way|just so you know|note to self|athena)[,:]? )*`;
const PARKED = new RegExp(LEAD + String.raw`(?:(?:i|we)(?:'ve| have|'m| am|'re| are)? (?:just )?|(?:it'?s|it is|it was) |(?:my|our|the) ${CAR}(?:'s| is| was)? )?parked(?: (?:my|our|the|it)(?: ${CAR})?)?(?: (?:over|out|up|down))? (${PLACE} .{2,}|(?:here|there),? .{3,})$`, "iu");
const PUT = new RegExp(LEAD + String.raw`(?:i|we)(?:'ve| have)? (?:just )?(?:put|left|hid|stored|stashed|placed|keep|kept|stuck|tucked|locked) (?:my|our|the) ${THING} (?:away )?(${PLACE} .{2,})$`, "iu");
const IS_AT = new RegExp(LEAD + String.raw`(?:my|our|the) ${THING} (?:is|are) (?:kept |stored |hidden |hanging |sitting |lying )?(${PLACE} .{2,})$`, "iu");
// "My car is in great shape", "my son is at school", "the meeting is at 3".
const NO_PLACE = /^(?:in|on|at|under|with|over|by|near) (?:(?:a|an|the|my|our|very|really|such) )*(?:(?:great|good|bad|poor|perfect|terrible|rough|awful|high|low|full|deep|serious|big) )*(?:silent|mute|vibrate|speaker|airplane|ebay|market|god|shape|condition|pain|trouble|mood|love|danger|fire|sale|time|hold|order|stock|repair|use|charge|tears|progress|need|way|loan|control|pressure|construction|warranty|budget|schedule|average|risk|theory|general|fact|me|you|him|her|them|us|noon|midnight|night|once|least|last|first|january|february|march|april|may|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|^(?:in|on|at|by|over|under|near|between) (?:about |around )?(?:\d|one\b|two\b|three\b|half\b)/i;
const SOMEBODY = /\b(?:wife|husband|partner|girlfriend|boyfriend|son|daughter|kids?|children|child|baby|boys?|girls?|twins|mom|mum|mama|mother|dad|father|parents|sister|brother|grand\w+|niece|nephew|aunt|uncle|cousin|friends?|roommate|boss|neighbou?rs?|dog|cat|puppy|kitten|family|team|teacher|doctor|head|mind|life|heart|house|home|office|meeting|appointment|flight|birthday|class|party|dinner|lunch|deadline|job|work|problem|question|answer|point|idea|plan)$/i;
const NOT_SAID = /\?\s*$|\b(?:if|maybe|perhaps|might|suppose|imagine|pretend|never|not|used to|should|could|would|wish)\b|n't\b|\b(?:but|and) (?:i|it|they|now|then|he|she|we)\b/i;
const TAIL = /[\s,.!]+$|,? (?:by the way|btw|thanks|thank you|fyi|just so you know|now|again|today|this (?:morning|afternoon|evening)|tonight|for now)$/i;
const trim = text => { let out = text, before; do { before = out; out = out.replace(TAIL, ""); } while (out !== before); return out; };

/** "My keys are in the blue bowl" as {car, thing, at}, or null. */
export function placeIn(sentence) {
  const said = trim(plain(sentence));
  if (!said || said.length > 200 || /\?\s*$/.test(plain(sentence)) || NOT_SAID.test(said)) return null;
  const parked = PARKED.exec(said);
  if (parked) return NO_PLACE.test(parked[1]) && !/^(?:in|on|at|near|by) (?:\d|one\b|two\b|three\b)/i.test(parked[1]) ? null : { car: true, thing: [], at: parked[1] };
  const m = PUT.exec(said) ?? IS_AT.exec(said);
  if (!m || SOMEBODY.test(m[1]) || NO_PLACE.test(m[2])) return null;
  const car = CARS.test(m[1]), thing = stems(m[1]);
  return car || thing.length ? { car, thing: car ? [] : thing, name: m[1], at: m[2] } : null;
}
const sentencesOf = text => String(text ?? "").match(/[^.!?\n]+(?:\.(?=\S)[^.!?\n]+)*[.!?]*/g)?.map(s => s.trim()).filter(Boolean) ?? [];

// The thing was found, moved or lost since, so the old place may be wrong.
const GONE = /\b(?:found|moved|lost|sold|took|taken|grabbed|picked up|got|gave|threw|can't find|cannot find|not there|isn't|aren't|not in|not on|drove)\b/i;

const KNOW = String.raw`(?:do you (?:know|remember)|can you (?:tell me|remember)|tell me|remind me|any idea|i forgot|i forget|i don't (?:know|remember)) `;
const WHERE = new RegExp(String.raw`^(?:${KNOW})?where (?:(?:did|do|have) )?(?:i|we)(?:'ve| have)? (put|leave|left|hide|hid|store|stored|keep|kept|place|placed|stash|stashed) (?:my|our|the) (.{2,40})$`, "i");
const WHERE_IS = new RegExp(String.raw`^(?:${KNOW})?where(?:'s| is| are|'re)? (my|our|the) (.{2,40}?)(?: is| are)?(?: at| now)?$`, "i");
const SEEN = /^(?:have you seen|did you see) (my|our) (.{2,40})$/i;
const PARK = new RegExp(String.raw`^(?:${KNOW})?where(?: did| have|'d)? (?:i|we)(?:'ve| have)? park(?:ed)?(?: (?:my|our|the|it)(?: ${CAR})?)?$|^(?:${KNOW})?where(?:'s| is)? (?:my|our|the) ${CAR}(?: is)?(?: parked)?(?: at| now)?$|^(?:what|which) (?:level|floor|spot|row|section|street|space) (?:did (?:i|we) park|(?:am i|are we|is (?:my|our|the) ${CAR}) parked)(?: (?:on|in|at))?$`, "i");
// Only for these does "you have not told me" help. Anything else may be a
// file, a parcel or a place on the map, which others answer.
const POCKET = /^(?:(?:car|house|spare|office|reading|sun|front door) ?)?(?:keys?|wallet|purse|handbag|glasses|sunglasses|passport|umbrella|remote|headphones|earbuds|charger)$/i;

function whereReply(ask, facts, now) {
  const car = PARK.test(ask), m = car ? null : WHERE.exec(ask) ?? SEEN.exec(ask) ?? WHERE_IS.exec(ask);
  if (!car && !m) return null;
  const name = car ? "" : m[2], asked = car ? [] : stems(name), loose = !car && /^the$/i.test(m[1]);
  if (!car && (!asked.length || SOMEBODY.test(name))) return null;
  const about = text => car ? new RegExp(`\\b(?:${CAR}|park(?:ed)?)\\b`, "i").test(text) : covers(stems(text), asked);
  const found = [];
  for (const fact of facts) for (const sentence of sentencesOf(fact.text).reverse()) {
    const place = placeIn(sentence);
    if (place ? car ? place.car : !place.car && covers(place.thing, asked) && place.thing.at(-1) === asked.at(-1) : false) {
      // The laptop charger is not the laptop. "Keys" can be the car keys and the spare keys: the newest of each.
      if (!found.some(other => same(other.thing, place.thing))) found.push({ ...place, ts: fact.ts });
    } else if (!found.length && about(sentence) && GONE.test(plain(sentence))) return null;
  }
  const exact = found.filter(place => same(place.thing, asked)), hits = (exact.length ? exact : found).slice(0, 3);
  if (hits.length === 1) return `${capital(hits[0].at)}. You told me that ${saidOn(hits[0].ts, now)}.`;
  if (hits.length) return hits.map(place => `Your ${place.name}: ${place.at}, as you told me ${saidOn(place.ts, now)}.`).join("\n\n");
  if (loose || facts.some(fact => about(fact.text))) return null;
  if (car) return "You have not told me where you parked. Next time say “remember I parked on level 3”, and ask me when you need it.";
  return POCKET.test(name) ? `You have not told me where your ${name} ${/[^s]s$/i.test(name) ? "are" : "is"}. When you put something away, tell me “remember my ${name} ${/[^s]s$/i.test(name) ? "are" : "is"} in the drawer”, and ask me when you need it.` : null;
}

/** "today at 2:05 PM", "yesterday at 9:10 AM", "on Tuesday, December 1". */
export function saidOn(ts, now) {
  const at = new Date(ts), days = daysTo(at, now), clock = words(at, { hour: "numeric", minute: "2-digit" });
  if (days <= 0) return `today at ${clock}`;
  if (days === 1) return `yesterday at ${clock}`;
  return `on ${words(at, { weekday: "long", month: "long", day: "numeric", ...(at.getFullYear() !== now.getFullYear() && { year: "numeric" }) })}`;
}

// ---- birthdays and anniversaries ----
export const FAMILY = Object.freeze({ __proto__: null, mum: "mom", mama: "mom", mommy: "mom", mother: "mom", father: "dad", daddy: "dad", papa: "dad", grandmother: "grandma", granny: "grandma", grandfather: "grandpa", granddad: "grandpa", bf: "boyfriend", gf: "girlfriend" });
const KIN = /^(?:mom|dad|grandma|grandpa|wife|husband|partner|girlfriend|boyfriend|fiancée?|son|daughter|sister|brother|niece|nephew|aunt|uncle|cousin|friend|best|oldest|youngest|older|younger|step\w+|grandson|granddaughter|boss|roommate|dog|cat|baby)$/;
/** Whose day it is, as words: [] is the owner. */
const whose = text => plain(text).toLowerCase().replace(/'s?\b/g, "").split(/[^\p{L}\p{N}]+/u).filter(word => word && !/^(?:my|our|the|mine|s)$/.test(word)).map(word => { const one = word.replace(/s$/, ""); return FAMILY[word] ?? FAMILY[one] ?? (KIN.test(one) ? one : word); });
const HOLDER = String.raw`((?:my|our)|(?:(?:my|our) )?(?:[\p{L}-]+ ){0,2}[\p{L}-]+(?:'s?|s))`;
const BIRTHDAY = new RegExp(LEAD + String.raw`${HOLDER} (birthday|bday|b-day|anniversary|wedding anniversary) (?:is|was|falls on|'s) (?:on )?(.{3,40})$`, "iu");
const BIRTHDAY_TURNED = new RegExp(LEAD + String.raw`(.{3,30}) is ${HOLDER} (birthday|bday|b-day|anniversary|wedding anniversary)$`, "iu");
const BORN = new RegExp(LEAD + String.raw`(i|(?:(?:my|our) )?(?:[\p{L}-]+ ){0,2}[\p{L}-]+) (?:was|were) born (?:on )?(.{3,40})$`, "iu");
const MARRIED = new RegExp(LEAD + String.raw`(?:we|i) (?:got|were|was) married (?:on )?(.{3,40})$`, "iu");

/** A day someone named, said on `ts`: {month, day, year?}, or null. */
function dayIn(phrase, ts) {
  const said = trim(phrase).toLowerCase().replace(/\b(\d{1,2})(?:st|nd|rd|th)\b/g, "$1").replace(/^the /, "").replace(/\bsept\b/, "sep").replace(/,/g, "");
  const m = /^(?:([a-z]{3,9})\.? (\d{1,2})|(\d{1,2}) (?:of )?([a-z]{3,9})\.?)(?: (?:in )?(\d{4}))?$/.exec(said);
  if (m) {
    const name = m[1] ?? m[4], month = MONTHS.findIndex(full => full === name || full.slice(0, 3) === name), day = Number(m[2] ?? m[3]);
    // 2024 had a February 29.
    return month < 0 || new Date(2024, month, day).getMonth() !== month || day < 1 ? null : { month, day, ...(m[5] && { year: Number(m[5]) }) };
  }
  // "Tomorrow" and "next Friday" count from the day it was said.
  if (!/^(?:today|tomorrow|yesterday|(?:(?:on|next|this) )?(?:mon|tues|wednes|thurs|fri|satur|sun)day|day (?:after tomorrow|before yesterday))$/.test(said)) return null;
  const date = dayOf(said, new Date(ts));
  return date ? { month: date.getMonth(), day: date.getDate() } : null;
}
/** "Remember that Mom's birthday is May 3", said in a chat, is about Mom, not about "remember that Mom". */
const unasked = said => said.replace(/^(?:please |can you |could you )?(?:remember|note|don'?t forget|keep in mind)(?: that|:)? (?=\S)/i, "");
/** "Mom's birthday is May 3" as {who, kind, month, day, year?}, or null. */
export function dayFact(sentence, ts = Date.now()) {
  const said = unasked(trim(plain(sentence)));
  if (said.length > 200 || /\?\s*$/.test(plain(sentence)) || NOT_SAID.test(said)) return null;
  const turned = BIRTHDAY_TURNED.exec(said), stated = BIRTHDAY.exec(said) ?? (turned && [turned[0], turned[2], turned[3], turned[1]]);
  // What is born "in Texas" or "in 1980" has no day, and dayIn says so.
  const born = stated ? null : BORN.exec(said), married = stated || born ? null : MARRIED.exec(said);
  const date = dayIn((stated?.[3] ?? born?.[2] ?? married?.[1]) || "", ts);
  if (!date) return null;
  // The year of a birthday to come is not the year of birth.
  if (stated && date.year && date.year >= new Date(ts).getFullYear()) delete date.year;
  const kind = married || /anniversary/i.test(stated?.[2] ?? "") ? "anniversary" : "birthday";
  return { who: married ? [] : whose(stated ? stated[1] : /^i$/i.test(born[1]) ? "" : born[1]), kind, ...date };
}

/** Every birthday and anniversary in one kept note, for the wall calendar (WALL-CAL-1): [{ who, kind, month, day }]. */
export function toldDays(note) {
  if (note?.date) return /\b(?:birthday|bday|b-day|anniversary)\b/i.test(note.text) ? [{ who: whose(note.text).filter(word => !/^(?:birthday|bday|day|b|anniversary)$/.test(word)), kind: /anniversary/i.test(note.text) ? "anniversary" : "birthday", month: note.date.getMonth(), day: note.date.getDate() }] : [];
  return sentencesOf(note?.text).map(sentence => dayFact(sentence, note.ts)).filter(Boolean);
}

const DAY = String.raw`(birthday|bday|b-day|anniversary|wedding anniversary)`;
const WHEN = new RegExp(String.raw`^(?:${KNOW})?(?:(?:what|which) (?:day|date)(?: of the week)?(?: is)?|when(?:'?s| is)?|what(?:'?s| is)?) (?:(?:it|the date of) )?${HOLDER} ${DAY}(?: is| on| this year| coming up)*$`, "iu");
const LEFT = new RegExp(String.raw`^how (?:long|many (?:days|weeks|months)|far(?: away)?|soon|much longer|many more days)(?: is| are)?(?: it| there| left| away)*(?: is)?(?: until| till| til| to| before)? ${HOLDER} ${DAY}$`, "iu");
const AGE = /^how old (?:am i|is ((?:(?:my|our) )?(?:[\p{L}-]+ ){0,1}[\p{L}-]+))(?: now| today)?$/iu;

/** The next time a day comes round, today included. February 29 waits for its year. */
function coming({ month, day }, now) {
  const today = midnight(now);
  for (let year = now.getFullYear(); year < now.getFullYear() + 9; year++) {
    const date = new Date(year, month, day);
    if (date.getMonth() === month && date >= today) return date;
  }
  return null;
}
const many = (n, one) => `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;
const ofWhom = said => /^(?:my|our)$/i.test(said) ? "your" : plain(said).replace(/^(?:my|our) /i, "your ").replace(/([^'])s$/i, (all, letter) => `${letter}'s`);

function dayReply(ask, facts, now) {
  const old = AGE.exec(ask), m = WHEN.exec(ask) ?? LEFT.exec(ask);
  if (!old && !m) return null;
  const said = m ? m[1] : old[1] ?? "my", kind = m && /anniversary/i.test(m[2]) ? "anniversary" : "birthday";
  // "Moms birthday", typed without its mark.
  const asked = whose(/'|^(?:my|our)$/i.test(said) || !m ? said : said.replace(/s$/i, ""));
  const known = [], mentions = text => asked.length ? covers(whose(text), asked) : /\b(?:my|our) (?:wedding )?(?:birthday|bday|b-day|anniversary)\b|\bi was born\b|\bmarried\b/i.test(text);
  for (const fact of facts) for (const sentence of sentencesOf(fact.text).reverse()) {
    const day = fact.date ? { who: whose(fact.text).filter(word => word !== kind), kind: /anniversary/i.test(fact.text) ? "anniversary" : "birthday", month: fact.date.getMonth(), day: fact.date.getDate() } : dayFact(sentence, fact.ts);
    if (day?.kind === kind && (asked.length ? covers(day.who, asked) : !day.who.length || kind === "anniversary" && day.who.join() === "wedding")) known.push(day);
  }
  const hit = known[0];
  // Two sisters, two birthdays: her model has both sentences and can ask.
  if (hit && known.some(day => !same(day.who, hit.who) && !same(day.who, asked)) && !same(hit.who, asked)) return null;
  // The year may stand in an older sentence about the same day.
  const year = hit?.year ?? known.find(day => day.year && day.month === hit.month && day.day === hit.day)?.year;
  if (old) {
    if (!hit || !year) return null;
    const age = now.getFullYear() - year - (now.getMonth() < hit.month || now.getMonth() === hit.month && now.getDate() < hit.day ? 1 : 0);
    return age < 0 || age > 130 ? null : `${age}, going by the birthday you told me: ${words(new Date(year, hit.month, hit.day), { month: "long", day: "numeric", year: "numeric" })}.`;
  }
  const name = `${ofWhom(said)} ${kind}`;
  if (!hit) {
    const ours = !asked.length || asked.every(word => KIN.test(word));
    return !ours || facts.some(fact => new RegExp(kind === "birthday" ? "\\bb(?:irth)?-?day|\\bborn\\b" : "\\banniversary|\\bmarried\\b", "i").test(fact.text) && mentions(fact.text)) ? null
      : `You have not told me ${name} yet. Say “remember that ${name.replace(/^your/, "my")} is”, then the day, and I will know it from then on.`;
  }
  const next = coming(hit, now), days = daysTo(midnight(now), next), date = words(next, { weekday: "long", month: "long", day: "numeric", ...(next.getFullYear() !== now.getFullYear() && { year: "numeric" }) });
  const turning = year && next.getFullYear() > year ? ` That makes ${kind === "anniversary" ? many(next.getFullYear() - year, "year") : next.getFullYear() - year}.` : "";
  if (!days) return `${capital(name)} is today, ${date}.${turning}`;
  const far = days === 1 ? "tomorrow" : `in ${many(days, "day")}`, weeks = days > 13 ? `, about ${many(Math.round(days / 7), "week")}` : "";
  return LEFT.test(ask) ? `${many(days, "day")}${weeks}. ${capital(name)} is ${date}.${turning}` : `${capital(name)} is ${words(next, { month: "long", day: "numeric" })}. The next one is ${days === 1 ? "tomorrow" : `a ${words(next, { weekday: "long" })}, ${far}`}.${turning}`;
}

// NEXT-BIRTHDAY-1: "whose birthday is next?", "any birthdays coming up this month?" Every birthday told or on the calendar, the soonest first.
const NEXT_DAYS = /^(?:(?:who(?:'?s|se)?|who has (?:a|the)|whose) (?:next )?(?:birthday|bday|b-day)(?: is| comes)?(?: (?:next|coming up(?: next)?|(?:up )?soon|first))*|(?:when|what|who)(?:'?s| is) (?:the )?next (?:birthday|bday)|(?:what|which|whose|are there any|do i have any|any)(?: upcoming)? (?:birthdays|bdays)(?: (?:are|do i have|do we have|is|there|coming|up|next|soon))*(?: (?:in )?(this|next) (week|month))?|upcoming birthdays|(?:list|show me|tell me)(?: (?:all|the|my))* (?:upcoming )?birthdays(?: you know)?|birthdays? (?:coming up|(this|next) (week|month)))$/i;
function nextDays(ask, facts, now) {
  const m = NEXT_DAYS.exec(ask); if (!m) return null;
  const known = [];
  for (const fact of facts) for (const sentence of sentencesOf(fact.text)) for (const day of toldDays({ text: fact.date ? fact.text : sentence, ts: fact.ts, date: fact.date })) {
    // The newest that was said of somebody stands; an older day for the same one is out of date.
    if (day.kind === "birthday" && !known.some(each => same(each.who, day.who) || fact.date && each.month === day.month && each.day === day.day && each.who.some(word => day.who.includes(word)))) { const date = coming(day, now); if (date) known.push({ ...day, date, name: day.who.length ? holderSaid(fact.date ? fact.text : sentence) : "yours" }); }
  }
  if (!known.length) return "You have not told me any birthdays yet. Say “remember that Mom's birthday is”, then the day, and I will know it from then on.";
  const reach = m[1] ?? m[3], unit = (m[2] ?? m[4] ?? "").toLowerCase(), today = midnight(now), at = add => unit === "month" ? new Date(now.getFullYear(), now.getMonth() + add, 1) : new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() + 7 * add);
  known.sort((a, b) => a.date - b.date); const later = /next/i.test(reach ?? "") ? 1 : 0, held = unit ? known.filter(each => each.date >= at(later) && each.date < at(later + 1)) : known;
  const line = each => { const days = daysTo(today, each.date); return `${capital(each.name)}, ${words(each.date, { weekday: "long", month: "long", day: "numeric" })}, ${days ? days === 1 ? "tomorrow" : `in ${many(days, "day")}` : "today"}`; };
  if (!held.length) return `None that I know of ${reach.toLowerCase()} ${unit}. The next one is ${lower(line(known[0]))}.`;
  if (held.length === 1 || !unit && !/birthdays|bdays/i.test(ask)) return `${line(held[0])}.${held[1] ? ` After that comes ${lower(line(held[1]))}.` : ""}`;
  return held.slice(0, 12).map(each => `- ${line(each)}`).join("\n");
}
const lower = text => text.replace(/^(?:Your|Yours|The)\b/, all => all.toLowerCase());
/** "My mom's birthday is May 3" is about "your mom". */
const holderSaid = sentence => { const said = unasked(trim(plain(sentence))), m = BIRTHDAY.exec(said)?.[1] ?? BIRTHDAY_TURNED.exec(said)?.[2] ?? BORN.exec(said)?.[1] ?? /^(.+?) (?:birthday|bday)$/i.exec(said)?.[1] ?? ""; return plain(m).replace(/'s$|(?<=s)'$/i, "").replace(/^(?:my|our) /i, "your "); };

// ---- what is due: "my library book is due on the 20th" ----
const DUE = /^when(?:'s| is| are) (?:my |our |the )?(.{2,50}?)(?: due)(?: back)?(?: again)?$/i, DUE_SAID = /^(?:(?:remember|note|fyi|btw|by the way|just so you know|also|and|so|ok(?:ay)?)[,:]? (?:that )?)*((?:my|our|the) .{2,50}?) (?:is|are|comes?) due (?!(?:soon|now|again|already|any)\b)(?:back )?(.{2,40}?)$/i;
function dueTold(ask, facts, now) {
  const asked = stems(DUE.exec(ask)?.[1] ?? ""); if (!asked.length) return null;
  for (const fact of facts) for (const sentence of sentencesOf(fact.text).reverse()) {
    const said = trim(plain(sentence)), got = NOT_SAID.test(said) ? null : DUE_SAID.exec(said); if (!got || !covers(stems(got[1]), asked)) continue;
    return `${capital(got[1].replace(/^(?:my|our) /i, "your "))} ${/ are due/i.test(said) ? "are" : "is"} due ${got[2]}. You told me that ${saidOn(fact.ts, now)}.`;
  }
  return null;
}

// ---- the owner's name ----
const NAME = new RegExp(String.raw`^(?:${KNOW})?(?:what(?:'s| is)? my (?:first )?name(?: is)?|my name|what am i called|what do you call me|who am i)$`, "i");
function nameReply(ask, facts) {
  if (!NAME.test(ask)) return null;
  for (const fact of facts) for (const sentence of sentencesOf(fact.text).reverse()) {
    const said = plain(wellSpelled(sentence)).replace(/^(?:(?:hi|hello|hey|actually|and|so|oh|btw|by the way|athena)[,:]? )+/i, ""), name = /\?\s*$/.test(said) || NOT_SAID.test(said) ? null : identityName(said) ?? (selfNamed(said) || null);
    // "My name is hard to pronounce" gives none.
    if (name && (name.split(" ").length < 3 || !/(?:^| )\p{Ll}/u.test(name))) return /^(?:please )?call me\b/i.test(said) ? `You asked me to call you ${capital(name)}.` : `Your name is ${capital(name)}.`;
  }
  return /^who am i$/i.test(ask) || facts.some(fact => /\bname\b|\bcall me\b/i.test(fact.text)) ? null : "You have not told me yet. Say “remember my name is”, then your name, and I will know it from then on.";
}

// KNOW-ME-1: "do you remember me" got "No, I don't remember you yet" from her model. She says what she does know.
const KNOW_ME = /^(?:do|don't|dont) you (?:still |even |really )?(?:remember|know|recognize) me$/i;
const TELLS = /^(?:my|our) (?:wife|husband|son|daughter|partner|girlfriend|boyfriend|dog|cat|mom|dad|sister|brother|birthday|anniversary|job|favou?rite)\b|^(?:i|we) (?:work|live|have|am|love|play|drive|study)\b|^i'm (?:a|an|from|allergic)\b/i;
function knowsMe(ask, facts) {
  if (!KNOW_ME.test(ask)) return null;
  const name = /is (.+)\.$/.exec(nameReply("who am i", facts) ?? "")?.[1] ?? "", told = [];
  for (const fact of facts) { const said = plain(String(fact.text)).replace(/[.! ]+$/, ""); if (said.length < 70 && !/[.!?]/.test(said) && !NOT_SAID.test(said) && TELLS.test(said) && !told.some(each => each.toLowerCase() === said.toLowerCase()) && !/\b(?:today|tomorrow|tonight|now|not|no longer|any ?more|hate|died|sick|scared|sad)\b|n't\b/i.test(said)) told.push(said); if (told.length === 2) break; }
  if (!name && !told.length) return "Not yet, this is where we begin. What should I call you? And anything you want me to keep, just say “remember that” in front of it.";
  return `Of course${name ? `, ${name}` : ""}.${told.length ? ` You told me: ${told.map(each => `“${capital(each)}.”`).join(" And: ")}` : ""} Ask “what do you know about me” and I'll show you everything I keep.`;
}

// ---- a fact with a name: "my locker combination is 12-30-8" ----
const FACT = /^(?:(?:remember|note|fyi|btw|by the way|just so you know|also|and|oh|so|ok(?:ay)?)[,:]? (?:that )?)*(.{2,80}?)(?: is| are|:|=) (?!(?:not|very|so|too|really|pretty|quite|a bit|a little|getting|going|being|coming|gone|broken|late|done|over|off|on(?! (?:the|my|our|an?) \w)|out|back|up|down|here|there|killing|driving)\b)(.{1,160})$/i;
/** "Dr. Lee" is one name, not the end of a sentence. */
const TITLES = /\b(Dr|Mrs?|Ms|St|Prof|Jr|Sr|No|Apt)\.(?= )/g;
const WHAT = new RegExp(String.raw`^(?:${KNOW})?(?:what|who)(?:'s|s| is| are| was)? (?:(my|our|the) )?(.{3,60}?)(?: is| are)?$`, "i"), WEAR = /^what (?:size (\w+)|(\w+) size) does ([\p{L}'-]+(?: [\p{L}'-]+)?) (?:wear|take|have|need)$/iu;
/** The thing asked for when it is the owner's own, or one only somebody who was told can know. Else "". */
function factAsked(ask) {
  // "What was that paint color", "what's the paint color for the hall": under the very words it was told.
  const was = /^what (?:was|is) (?:that|the) (\p{L}[\p{L} ]{4,50}?)(?: again)?$/iu.exec(ask); if (was && (/^what was|\bfor (?:the|my|our)\b/i.test(ask)) && stems(was[1]).length > 1 && !/\b(?:name|birthday|age|plans?|weather|schedule|calendar|day|time|date|news|next|score|price)\b/i.test(was[1])) return was[1];
  const size = WEAR.exec(ask); if (size) return `${size[3]}'s ${size[1] ?? size[2]} size`;
  const m = WHAT.exec(ask), name = m?.[2] ?? "";
  return !name || /\b(?:name|birthday|age|plan|plans|weather|schedule|calendar|day|time|date|news|next)\b/i.test(name) || !/^(?:my|our)$/i.test(m[1] ?? "") && !/\b(?:pass ?(?:word|code)|code|combination|combo|pin|plate|(?:account|member(?:ship)?|serial|model|phone|policy|room|locker) (?:number|no)|wi-?fi|(?:shoe|ring|shirt|dress|pants|filter|tire) size)\b/i.test(name) ? "" : name;
}
/** "The plumber is Mike 555-0188", "what's the plumber's number". */
const OF_ONE = /^what(?:'s|s| is| was) (?:the |my |our )?([\p{L}][\p{L}. ]{1,30}?)'s (?:(?:phone |cell |telephone )?(number)|(name)|(email)(?: address)?)$/iu;
function personReply(ask, facts, now) {
  const m = OF_ONE.exec(ask), asked = m && stems(m[1]); if (!asked?.length) return null;
  for (const fact of facts) {
    const said = trim(plain(fact.text)), own = m[3] ? null : new RegExp(`^(?:the |my |our )?${m[1].replace(/[^\p{L} ]/gu, "")}'s (?:(?:phone|cell|telephone) )?(?:${m[2] ? "number" : "email(?: address)?"}) is (?:now )?(.{3,60}?)$`, "iu").exec(said), got = own ? null : FACT.exec(said);
    const value = own ? own[1] : got && same(stems(got[1]), asked) ? got[2] : m[2] && said.length < 200 && covers(stems(said), asked) && /\b(?:number|phone|cell|call)\b/i.test(said) && (said.match(/\d[\d\s().-]{5,}\d/g) ?? []).length === 1 ? said : ""; if (!value || /\?\s*$/.test(fact.text)) continue;
    const held = m[2] ? /\+?\(?\d[\d\s().-]{5,}\d/.exec(value)?.[0] : m[4] ? /[^\s@]+@[^\s@]+\.[a-z]{2,}/i.exec(value)?.[0] : /^\p{Lu}[\p{L}'-]+(?: \p{Lu}[\p{L}'-]+){0,2}/u.exec(value)?.[0]; if (!held) continue;
    return { answer: `${capital(held)}. You told me that ${saidOn(fact.ts, now)}.`, from: fact.text };
  }
  return null;
}
/** Asked for by the name it was told under, a number or a code is read back as it stands: her model may miss a digit. */
function factReply(ask, facts, now) {
  const name = factAsked(ask), asked = name && stems(name); if (!asked?.length) return null;
  const hits = [];
  for (const fact of facts) for (const part of sentencesOf(fact.text.replace(TITLES, "$1\u2024")).reverse()) {
    const sentence = part.replaceAll("\u2024", "."), said = trim(plain(sentence)), got = /\?\s*$/.test(plain(sentence)) || NOT_SAID.test(said) ? null : FACT.exec(said); if (!got) continue;
    const words = stems(got[1]);
    // Under the very same name, or one that only says more: "license plate" for "my car's license plate".
    if (covers(words, asked) && words.length - asked.length < 3 && !hits.some(hit => same(hit.words, words))) hits.push({ words, thing: got[1], value: got[2], verb: / are /i.test(said.slice(0, got[1].length + 5)) ? "are" : "is", from: fact.text, ts: fact.ts });
  }
  const exact = hits.filter(hit => same(hit.words, asked)), hit = (exact.length ? exact : hits)[0];
  if (!hit || !exact.length && hits.length > 1) return null;
  // Only what is short enough to be the thing itself, and what no rule of hers reads otherwise.
  if (hit.value.split(" ").length > 8) return null;
  // "My son is sick" is no answer to "who is my son".
  if (/^who\b/i.test(ask) && !/^\p{Lu}/u.test(hit.value) && !isFirstName(hit.value.split(" ")[0]) && !/^(?:an?|the|my|our|called|named) /i.test(hit.value)) return null;
  return { answer: `${capital(hit.thing.replace(/^(?:my|our) /i, "your "))} ${hit.verb} ${hit.value.replace(/^(?:now|actually|really) (?=\S)|(?<=\S) now$/gi, "").replace(/\bmy\b/gi, "your")}. You told me that ${saidOn(hit.ts, now)}.`, from: hit.from };
}

/**
 * The answer to a question about something the owner told her, or null.
 * @param {string} said the owner's question
 * @param {{text: string, ts: number|string|Date, date?: Date}[]|(() => object[])} facts
 *   her notes and the owner's own sentences; `date` marks something on the
 *   calendar. As a function it is asked only for a question of this kind,
 *   because the Ask bar reads every letter typed
 */
export function parseToldAsk(said, facts = [], now = new Date()) {
  const ask = plain(said).replace(/^(?:(?:hey|hi|ok(?:ay)?|so|um|please|wait|and|athena)[,:]? )+/i, "").replace(/[?.!\s]+$/, "").replace(/,? (?:please|again|thanks|athena)$/i, "")
    // "Do you remember where I work" is the same question, and took her model 85 seconds.
    .replace(/^(?:do|can|did) you (?:still |even )?(?:remember|recall|know) (?=(?:what|when|where|who|how)(?:'?s)? )/i, "").replace(/^((?:what|when|where|who)) (my|our) (.+?) (is|are|was)$/i, "$1 $4 $2 $3").replace(/^(what|where|who) (my|our) (.+?) (is|are) (called|named)$/i, "$1 $4 $2 $3 $5").replace(/^(what|when|where|who|how) i (work|live|do|start|like|drive|want|go|need)\b/i, "$1 do i $2").replace(/^(where|when) i (?:parked|left|put)\b/i, (all, w) => `${w} did i ${/parked/i.test(all) ? "park" : /left/i.test(all) ? "leave" : "put"}`);
  if (!ask || ask.length > 110) return null;
  if (![NAME, KNOW_ME, AGE, WHEN, LEFT, PARK, WHERE, SEEN, WHERE_IS, DUE].some(shape => shape.test(ask)) && !NEXT_DAYS.test(ask) && !asksDeal(ask) && !factAsked(ask) && !OF_ONE.test(ask) && !lifeAsked(ask)) return null;
  const newest = (typeof facts === "function" ? facts() : facts).filter(fact => fact?.text && !Number.isNaN(new Date(fact.ts).getTime())).sort((a, b) => new Date(b.ts) - new Date(a.ts));
  const answer = nameReply(ask, newest) ?? knowsMe(ask, newest) ?? nextDays(ask, newest, now) ?? dayReply(ask, newest, now) ?? whereReply(ask, newest, now) ?? dealReply(ask, newest, now, saidOn) ?? dueTold(ask, newest, now);
  return answer ? { answer } : personReply(ask, newest, now) ?? factReply(ask, newest, now) ?? lifeReply(ask, newest, now, saidOn);
}

// "I left my laptop at work" is talk; a drawer, a level or a hiding place is
// what people ask for later.
const WORTH_KEEPING = new RegExp(`^${PLACE} (?:the|my|our|a|an) `, "i");
/** A sentence that says where the car or a thing was put, as a note to offer, or null. */
export function placeNote(sentence) {
  const place = placeIn(sentence), said = trim(plain(sentence)).replace(keptForm(LEAD, "i"), "");
  if (!place) return null;
  return place.car && PARKED.test(said) || !place.car && WORTH_KEEPING.test(place.at) && (POCKET.test(place.name) || /^(?:i|we)(?:'ve| have)? (?:just )?(?:put|hid|stored|stashed|tucked|locked|keep) my\b/i.test(said)) ? capital(said) : null;
}

/**
 * planRemember, except that a new place for the same thing takes the place of
 * the old note: the car stands in one spot. She says which note went.
 */
export function planTold(notes, raw, options = {}) {
  // NOTE-TRUTH-1: `old` is the note that is no longer so.
  const place = placeIn(raw), old = notes.filter(note => { if (options.old && note.id === options.old) return true; const held = place && placeIn(note.text); return held && held.car === place.car && same(held.thing, place.thing); });
  if (!old.length) return planRemember(notes, raw, options);
  const plan = planRemember(notes.filter(note => !old.includes(note)), raw, options);
  if (!plan.ok) return { ...plan, notes };
  const other = old.filter(note => note.text.toLowerCase() !== plan.notes.at(-1).text.toLowerCase());
  return other.length ? { ...plan, reply: `${plan.reply} It takes the place of “${other.at(-1).text.replace(/\.$/, "")}”.` } : plan;
}
