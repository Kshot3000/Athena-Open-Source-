/**
 * DOSE-NEXT-1: what comes after "how much tylenol can i give my baby".
 *
 * She answered with a table by weight. "18 pounds", "he threw it up", "can i give motrin too" and "when can i give it
 * again" then went to the small model, which makes amounts up (2027-01-01: 20 of 27 such lines). Here they are read
 * with the medicine that was asked about.
 *
 * Sources, read 2027-01-01. Both medicines: stlouischildrens.org and seattlechildrens.org ("Fever": not together, a
 * risk of giving too much; 1 or 2 hours until it is seen; 2 to 3 °F lower, not to normal), blog.cincinnatichildrens.org
 * (pick one; don't wake a sleeping child for it). Thrown up or spat out: nemours.org/kidshealth ("don't give another
 * dose, call your doctor"), nationwidechildrens.org and childrens.health.qld.gov.au (wait for the next one).
 * Mixing: nemours.org/kidshealth, "Helping Kids Take Medicine". Three days: dailymed.nlm.nih.gov (Children's Motrin),
 * nationwidechildrens.org. Grown-ups: nhs.uk (both together, try one first), health.clevelandclinic.org (in turns).
 */
import { heavyBefore, numbersFor } from "./care.mjs";
import { ACET, ageOf, amountFor, doseAnswer, DRUG, IBU, kidsMedicine, plain, weightOf } from "./medicine-dose.mjs";
import { kept } from "./kept-pattern.mjs";

const WHOLE = (...ways) => kept(`^(?:(?:ok|okay|so|and|but|well|oh|um|uh|hi|hey|thanks|thank you|please|also|wait|sorry|athena|no|yes|yeah|no wait) )*(?:${ways.join("|")})(?: (?:now|then|again|though|please|thanks|thank you|today|tonight))*$`);
const SMALL = "(?:him|her|them|the (?:baby|kid|child|toddler)|my (?:baby|son|daughter|kid|child|toddler|little one|grandson|granddaughter|niece|nephew|boy|girl))", ONE = `(?:he|she|they|it|${SMALL.slice(3, -1).replace("him|her|them|", "")})`;
const MED = "(?:it|that|this|them|one|another(?: (?:one|dose))?|the (?:medicine|meds|syrup|tylenol|motrin|ibuprofen|advil|acetaminophen|dose|next (?:one|dose))|(?:his|her|their) (?:medicine|meds|tylenol|motrin|ibuprofen|advil|dose)|medicine|tylenol|motrin|ibuprofen|advil|acetaminophen|more|some)";
const BOTH = "(?:both(?: of them)?|(?:the two|them) together|(?:tylenol|acetaminophen|motrin|advil|ibuprofen)(?: and| with| or| too| as well)?(?: (?:the )?(?:tylenol|acetaminophen|motrin|advil|ibuprofen))?(?: too| as well| together| on top| at the same time)+|(?:tylenol|acetaminophen) (?:and|with) (?:motrin|advil|ibuprofen)|(?:motrin|advil|ibuprofen) (?:and|with) (?:tylenol|acetaminophen))";
const FOR = `(?: (?:for|to) ${SMALL})?`, CAN = "(?:can|could|should|may|do) (?:i|we|he|she|they|you)(?: \\w+)?", TAIL = "(?: .{1,40})?";

const TOPICS = [
  // Too much, or the bottle is empty: first of all.
  ["much", () => WHOLE(`(?:what (?:if|happens if|do i do if|should i do if) )?(?:i|we|my (?:husband|wife|mom|mum|dad|mother|father|partner)|grandma|the (?:sitter|babysitter|nanny)) (?:think i |think we |may have |might have |accidentally |just |already |both )*(?:gave|given|give|have given) (?:${SMALL} )?(?:way |a bit |a little )?(?:too much|too many|double|a double dose|two doses|2 doses|twice (?:as much|the (?:dose|amount))|the wrong (?:dose|amount)|the grown ?up (?:one|dose)|an extra dose)${TAIL}`,
    `${ONE} (?:just |has |have )*(?:drank|drunk|finished|emptied|swallowed|got into|ate|eaten|took|taken) (?:the (?:whole|entire|rest of the|full)(?: (?:bottle|box|pack|thing))?|(?:half|most|all) (?:of )?(?:the |it)?(?:bottle|box|pack)?|the bottle|too (?:much|many))${TAIL}`, "(?:what if |is )?(?:it was|its|that was|was that|is that|that)? ?too much")],
  ["twice", () => WHOLE(`(?:his|her|their|my|the) (?:dad|mom|mum|father|mother|husband|wife|grandma|grandpa|sitter|babysitter|nanny|teacher|daycare|partner|sister|brother) (?:also |already |just )*(?:gave|has given) (?:${SMALL} )?${MED}(?: (?:too|already|as well|before|earlier))*(?: .{1,20})?`, `(?:i think |maybe )?we both gave ${SMALL}${TAIL}`)],
  ["half", () => WHOLE(`${ONE} (?:just |only )*(?:took|had|drank|swallowed|got) (?:only |just )?(?:about |maybe )?(?:half|part|some|most|a (?:little|bit|sip))(?: (?:of|the|it|a|dose|bit|half|down))*`, `(?:not|only half|half|some) (?:of it )?(?:went|got|stayed) (?:in|down)`)],
  ["infant", () => WHOLE(`(?:is|are) (?:the )?(?:infants?|baby|childrens?)(?: (?:tylenol|motrin|ibuprofen|advil|one|drops?|kind|version|medicine|acetaminophen))? (?:the )?(?:same|different|stronger|weaker)(?: (?:as|from|than|thing|to) .{1,30})*`, `(?:can i use |what about |i have |its |it is |i only have |is that |this is |i got )?(?:the )?(?:infants?|baby)s? (?:tylenol|motrin|ibuprofen|advil|one|drops?|kind|acetaminophen)(?: .{1,24})?`, `whats the difference between (?:the )?(?:infant|baby|children).{1,40}`)],
  ["chew", () => WHOLE(`(?:what about |whats the dose for |what is the dose for |how many |how much for |can i give ${SMALL} |i have |we have |its )*(?:the |a )?(?:chewables?|chewable (?:tablets?|ones?|tylenol|motrin)|childrens tablets?)(?: .{1,24})?`)],
  ["spoon", () => WHOLE(`(?:can i use |how much is (?:that|it) in |what about |whats that in |is that |how many )(?:a |an )?(?:tea ?spoons?|table ?spoons?|spoons?|tsp|regular spoon|kitchen spoon)${TAIL}`, "i (?:dont have|lost|cant find) (?:a|the) (?:syringe|cup|dropper).{0,20}")],
  ["instead", () => WHOLE(`(?:can|could|should) (?:i|he|she|they)(?: just)? (?:give|have|take|use)(?: ${SMALL})? (?:tylenol|acetaminophen|motrin|advil|ibuprofen)(?: instead| for (?:it|that|the fever)| then| rather)*`, "(?:what about |how about |or )(?:tylenol|acetaminophen|motrin|advil|ibuprofen)(?: instead| then)*", "is (?:tylenol|acetaminophen|motrin|advil|ibuprofen) (?:better|ok|okay|stronger)(?: .{1,16})?", "which (?:one )?is better", "tylenol or (?:motrin|advil|ibuprofen)", "(?:motrin|advil|ibuprofen) or tylenol")],
  ["again", () => WHOLE(`(?:${ONE}|i) (?:just |already |last )*(?:took|had|got) (?:some|one|it|a dose|${MED}|\\d|two|four|three|2|4)(?: (?:some|one|at|of them|tablets?|pills?))* ?(?:already|(?:about )?(?:an?|one|two|three|four|five|\\d{1,2}) (?:hours?|hrs?|minutes?) ago|at .{1,12}|this morning|last night|earlier)?(?:,? (?:when|can|how long|is it)\\b.{1,40})?`, `i (?:just |already )*gave (?:it|some|that|this) to ${SMALL}(?: .{1,40})?`, `(?:when|how soon|what time) (?:can|could|should|may|do|will|is|would)(?: (?:i|we|he|she|they|the))?(?: (?:give|have|take|get|repeat|redose|be))?(?: ${SMALL})?(?: ${MED})?(?: (?:again|due|next|the next (?:one|dose)|another(?: (?:one|dose))?|${MED}))+`, "(?:when|what time)(?:s| is)? (?:the )?next (?:one|dose)(?: due)?",
    `how (?:often|many times(?: a day)?|long (?:between|until|till|before|do i (?:have to )?wait)|many hours)(?: (?:can|could|should|do|does|may|must|is|are|to|i|we|he|she|they|you|it|that|him|her|them|my|his|the|a|an|in|give|given|have|take|taken|get|use|repeat|wait|between|until|till|before|each|doses?|one|ones|another|more|again|next|day|a day|per day|safe|ok|okay|for|medicine|meds|tylenol|motrin|ibuprofen|advil|acetaminophen|son|daughter|baby|kid|child|toddler|adults?))*`, `(?:can|could|should|may) (?:i|we) (?:give|repeat|redose)(?: ${SMALL})? ${MED} (?:again|already|now|sooner|early|every .{3,20})`,
    `(?:i|we) (?:just |already |last )*(?:gave|give|had|took)(?: ${SMALL})?(?: ${MED})?(?: (?:some|a dose|the first(?: dose| one)?|\\d[\\d.]* ?ml|\\w+ (?:tablets?|pills?)|2|two|one|1))*(?: (?:about|around|like))? ?(?:(?:an?|one|two|three|four|five|six|half an|\\d{1,2})(?: and a half)? ?(?:hours?|hrs?|minutes?|mins?) ago|at .{1,12})(?:,? (?:when|how long|can (?:i|he|she|they)|whens|what time|is it|and when)\\b.{1,50})?`)],
  ["still", () => WHOLE(`(?:${MED.replace("more|some", "the fever")}|${ONE}(?:s| is)?|(?:i|we) (?:just |already )?(?:gave|took|give|had|tried)|(?:his|her|the|my) fever|fever|temp(?:erature)?)\\b.{0,60}\\b(?:still (?:has|have|there|high|hot|burning|a fever|running|\\d\\d)|(?:isnt|is not|not|wont|hasnt|didnt|doesnt) (?:\\w+ )?(?:go(?:ing|ne)? down|come down|break(?:ing)?|broken?))\\b.{0,30}`, `(?:${MED.replace("more|some", "the fever")}|its)(?: is| does| did| has| just| really)*(?: ?(?:isnt|is not|not|wont|hasnt|didnt|doesnt))(?: (?:even|really|been|do|doing))* (?:work(?:ing|ed)?|help(?:ing|ed)?|anything)(?: .{1,30})?`, `(?:why )?(?:is ?nt|isnt|is not) (?:it|the fever|${MED}) (?:working|helping|going down)`, `what if (?:it|${MED}|the fever) (?:doesnt|does not|wont) (?:work|help|go down|come down|break)`)],
  ["work", () => WHOLE(`how (?:long|fast|quick(?:ly)?|soon|much time)(?: (?:does|do|will|until|till|before|is it|for))*(?: ${MED}| tylenol| motrin| advil| the fever| to)*(?: (?:it|take|takes|to|work|works|kick|kicks|in|start|starts|working|help|helps|go|goes|down|act|until|feel|better|his|her|for|the|fever|i|see|anything|something))+`, `when (?:does|will|should) ${MED.replace("more|some", "the fever")} (?:start(?: (?:to work|working))?|work|kick in|help|go down|come down)`)],
  ["wake", () => WHOLE(`(?:should|do|can|must) (?:i|we)(?: (?:have|need) to)? wake(?: ${SMALL})?(?: up)?(?: (?:to (?:give|take)|for)${TAIL})?`, `${ONE}(?:s| is| fell| are) ?(?:sleeping|asleep|napping|in bed)(?: (?:now|already))?(?:,? (?:should|do|can) i wake(?: ${SMALL})?(?: up)?${TAIL})?`, `is it (?:ok|okay|bad) to (?:let ${SMALL} sleep|wake(?: ${SMALL})?(?: up)?)${TAIL}`)],
  ["back", () => WHOLE(`(?:what if |what do i do if |what should i do if |i think )?${ONE} (?:just |immediately |already |keeps? |kept )*(?:threw|throws?|throwing|vomit(?:ed|s|ing)?|puked?|puking|spit(?:s|ting)?|spat|gagg?ed|coughed|barfed|(?:refuse[sd]?|wont|will not|doesnt want to|hates?)(?= (?:to )?(?:take|swallow|drink|have|open|it|the|his|her|taking|medicine)\\b))\\b${TAIL}`, `(?:it|half of it|most of it|some of it) (?:came|went|ran|dribbled) (?:back |right |all )*(?:up|out|down (?:his|her|their) (?:chin|shirt))${TAIL}`)],
  ["both", () => WHOLE(`(?:can|could|should|may|do) (?:i|we|he|she|they) (?:also |still |just |safely )?(?:give|take|have|use|do|alternate|switch|combine|mix|rotate|go back and forth)(?: ${SMALL})?(?: (?:between|with))?(?: ${BOTH}| them)${TAIL}`, `is it (?:ok|okay|safe|bad|fine) to (?:give|take|use|alternate|combine|mix|switch)(?: ${SMALL})?(?: between)? ${BOTH}${TAIL}`, `(?:what about |how about |why not )?(?:both|alternating|switching)(?: ${BOTH})?`, `(?:can|should) i alternate${TAIL}`)],
  ["mix", () => WHOLE(`(?:can|could|should|may|do) (?:i|we|he|she|they)(?: (?:just|have to|need to))? (?:mix|put|hide|sneak|give|take|have|stir|add)(?: ${SMALL})?(?: ${MED})?(?: .{1,16})? (?:(?:in|into|with|on|before|after|without) .{0,16}(?:milk|juice|bottle|formula|food|water|yogurt|applesauce|apple sauce|pudding|breakfast|dinner|lunch|eating|empty stomach|snack|meal|drink))`, `(?:is it |its )?(?:ok|okay|fine|better|safe)? ?(?:with|without|on) (?:food|milk|an empty stomach|juice|water)`, `does (?:he|she|it|i) need to (?:eat|be taken with food)${TAIL}`)],
  ["drink", () => WHOLE(`(?:can|could|should|may) i (?:still )?(?:drink|have (?:a |some )?(?:drink|beer|wine|alcohol|glass of wine))(?: (?:alcohol|wine|beer|a beer))?(?: (?:with|on|after|while taking) ${MED})?`, `is (?:alcohol|wine|beer|drinking) (?:ok|okay|safe|bad)(?: with ${MED})?`, `(?:what about |with |and )?(?:alcohol|wine|beer)`)],
  ["days", () => WHOLE(`(?:for )?how (?:many days|long) (?:can|should|may|could) (?:i|we|he|she|they) (?:keep |go on |safely )?(?:giv(?:e|ing)|tak(?:e|ing)|us(?:e|ing))${TAIL}`, `how (?:many days|long) is (?:it )?(?:ok|okay|safe)(?: .{1,20})?`, `can (?:i|he|she|they) (?:give|take|have)(?: ${SMALL})? ${MED} (?:every ?day|for (?:a week|days|\\w+ days|more than .{3,12}))`)],
  ["unweighed", () => WHOLE(`(?:(?:but|if) )?i (?:really )?(?:dont|do not|have no idea|havent|cant) (?:know |have |got |weigh(?:ed)? )?(?:how much|what|(?:his|her|their|a|the) (?:weight|scale)|(?:him|her|them)\\b|how heavy)?${TAIL}`, `(?:im )?not sure(?: (?:how much|what|of) .{2,30})?`, "no (?:idea|clue)(?: how much .{2,20})?", `how (?:do|can) i weigh ${SMALL}${TAIL}`)],
  ["adults", () => WHOLE(`(?:i|we) (?:only|just) have (?:the |some )?(?:adult|grown ?up|regular|extra strength|normal|my own|tablets?|pills?|500|325|200)\\b${TAIL}`, `(?:can|could) (?:i|he|she|they) (?:give|use|take|have|cut|crush|split|halve|break)(?: ${SMALL})? (?:an? |the |half (?:an? |of an? )?|one |my )*(?:adult|grown ?up|regular|extra strength|normal|tablets?|pills?)\\b${TAIL}`)],
];
const FILLER = /\b(?:ok|okay|so|and|but|well|oh|um|uh|yes|yeah|no|hes|shes|theyre|he|she|they|its|it|is|are|was|like|about|around|roughly|maybe|probably|almost|nearly|just|only|weighs?|weight|weighing|at|a|an|the|my|i|think|guess|last|time|old|now|turned|almost|over|under|little|bit|more|less|than|or|his|her|their|age|son|daughter|baby|kid|child|toddler|boy|girl|then|for|one|who|with|of|im|sure|to|say|lets|months?|years?|weeks?|days?)\b|[.?!,]/g;
const GAVE = /\b(?:tylenol|motrin|ibuprofen|advil|acetaminophen|medicine|meds|fever reducer)\b/, BARE = /^(?:about |around |like |maybe |(?:hes|shes|he is|she is|its|it is) |(?:he|she) weighs )*(\d{1,3})(?:ish)?$/, UNIT = /^(?:in )?(pounds?|lbs?|kilos?|kgs?|years?(?: old)?|months?(?: old)?|weeks?(?: old)?)$/;
// Something else is wrong too: that is for the readers of dangers.
const SICK = /\b(?:rash|stiff|limp|floppy|seizures?|shaking|breath\w*|blue|blood\w*|diarrhea|drowsy|confused|hives|swell\w*|swollen|yellow|purple|unconscious|passed out|faint\w*|head|wont wake|cant wake|not waking|all day|all night|pregnant|breast ?feeding|dying|die)\b/;
const COUNTED = { three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, ten: 10 };
const BOTH_OF_THEM = "**Better one of the two, not both**, unless their doctor says so. In turns or together the times get mixed up, and it's easy to give too much. Stay with the one that helps, and give it 1 to 2 hours to work.\n\nIf the doctor does want both: write down each time and each medicine.";
const HOURS = { an: 1, a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, "half an": .5 };

/** What was asked about in the last lines: { kind, child, name, lines since }, or null. */
function doseTalk(text, earlier, tag) {
  const lines = earlier.slice(-8); let found = null;
  const look = line => {
    const said = plain(line), acet = ACET.test(said), ibu = IBU.test(said);
    const answer = acet === ibu ? null : doseAnswer(line, [], tag);
    return answer ? { kind: acet ? "acet" : "ibu", child: !/^For a healthy grown-up/.test(answer) } : null;
  };
  for (let i = lines.length - 1; i >= 0 && !found; i--) { const hit = look(lines[i]); if (hit) found = { ...hit, since: lines.slice(i) }; }
  return found;
}
const clock = (hours, minutes, pm) => `${(hours + 11) % 12 + 1}${minutes ? `:${String(minutes).padStart(2, "0")}` : ""}${pm === null ? "" : hours % 24 >= 12 ? " PM" : " AM"}`;
/** "Gave it at 8", "an hour ago": when the next one may be given at the earliest. */
function nextAt(text, hours) {
  const said = text.replace(/\bat noon\b/, "at 12 pm").replace(/\bat midnight\b/, "at 12 am");
  const ago = /\b(half an|an?|one|two|three|four|five|six|\d{1,2})( and a half)? ?(hours?|hrs?|minutes?|mins?) ago\b/.exec(said), at = /\bat (?:about |around |like )?(\d{1,2})(?:[: .](\d{2}))? ?(am|pm|a m|p m)?\b/.exec(said);
  if (ago) {
    const gone = (/^m/.test(ago[3]) ? 1 / 60 : 1) * (HOURS[ago[1]] ?? Number(ago[1])) + (ago[2] ? .5 : 0), left = hours - gone;
    if (left <= 0) return `That was long enough ago: ${hours} hours are over, so another one is all right if it is still needed.`;
    const whole = Math.round(left * 2) / 2; return `**Not yet.** At least ${hours} hours have to lie between two doses, so wait another ${left < .75 ? "half hour" : whole === 1 ? "hour" : `${String(whole).replace(".5", "½")} hours`}.`;
  }
  if (!at || Number(at[1]) > 23 || Number(at[1]) < 1) return "";
  const pm = at[3] ? at[3][0] : Number(at[1]) > 12 ? "p" : null, from = Number(at[1]) % 12 + (pm === "p" ? 12 : 0), then = from + hours;
  return `**At ${clock(then, Number(at[2] ?? 0), pm)} at the earliest**, ${hours} hours after the last one.`;
}

/** The answer to what comes next after a question for an amount. `earlier`: the lines before. */
export function doseNext(text, earlier = [], tag = globalThis.navigator?.language ?? "") {
  const said = plain(text); if (!said || said.length > 140 || /^(?:what time|when) is (?:it|that)$/.test(said) || /\b(?:dogs?|cats?|puppy|kitten|remind|reminder|timer|alarm)\b/.test(said)) return null;
  const talk = earlier.length ? doseTalk(text, earlier, tag) : null, acet = ACET.test(said), ibu = IBU.test(said);
  const us = /-US\b/i.test(tag), named = GAVE.test(said), theirs = kept(`\\b${SMALL}\\b`).test(said) || (ageOf(said) ?? 999) < 144;
  // "How often can I give my son Advil" is a whole question, and the table answers it.
  if (/^how /.test(said) && (acet || ibu) && theirs && !(talk?.child && talk.kind === (acet ? "acet" : "ibu"))) return null; if (!talk && !named || heavyBefore([...earlier, text])) return null;
  const small = talk?.child || theirs || !talk && (kept(`\\b${SMALL}\\b`).test(said) || /\b(?:hes|shes|he|she|his|her|give|giving)\b/.test(said) && !kept("\\bmy (?:husband|wife|mom|mum|dad|mother|father|grandma|grandpa|boyfriend|girlfriend)\\b").test(said)), kind = acet && !ibu ? "acet" : ibu && !acet ? "ibu" : talk?.kind ?? "acet", drug = DRUG[kind], hours = kind === "acet" ? 4 : 6, poison = us ? "Poison Help, 1-800-222-1222, free, day and night" : "your poison line or a doctor";
  if (talk?.child && us) {
    // The weight or the age, said alone, with what was said since the question.
    const before = talk.since.map(plain).filter((line, n) => !n || !/\bi (?:weigh|am)\b/.test(line)), bare = BARE.exec(said), unit = UNIT.exec(said), last = BARE.exec(before.at(-1) ?? "");
    const line = unit && last && before.length > 1 ? `${last[1]} ${unit[1].replace(/ old$/, "")}` : said;
    if (bare && Number(bare[1]) > 98 && Number(bare[1]) < 107 && earlier.slice(-6).some(each => /\bfever|\btemp/i.test(each))) return null;
    if (bare && weightOf(said) === null) {
      if (/\b(?:hes|shes|he is|she is) /.test(said) || weightOf(before.join(" ")) !== null) { const age = `${bare[1]} years old`; if (Number(bare[1]) < 12) return answerFor(age, before); if (Number(bare[1]) < 24 && /\b(?:hes|shes|he is|she is) /.test(said)) return `${bare[1]} months old, or years?`; }
      const told = before.map(ageOf).findLast(each => each !== null) ?? null, n = Number(bare[1]);
      // At 2 years 27 can only be pounds. At 12 months it may be neither.
      if (told !== null && told >= 24 && n >= 15 + told / 12 * 3 && n <= 24 + told / 12 * 9) return answerFor(`${n} pounds`, before);
      return `${bare[1]} pounds, or ${told === null && Number(bare[1]) < 30 ? "months old" : "kilos"}? I want to be sure before I name an amount.`;
    }
    const pounds = weightOf(line), age = ageOf(line);
    if ((pounds !== null || age !== null) && !line.replace(/\d+(?:\.\d+)?|\b(?:lbs?|pounds?|kgs?|kilos?|yrs?|yo|y o|mos?|wks?|and a half|half)\b|(?:lbs?|kgs?|yo|yrs?|mos?)\b/g, " ").replace(FILLER, " ").trim()) return answerFor(line, before);
  }
  function answerFor(line, before) {
    const weight = [line, ...before.toReversed()].map(each => weightOf(each)).find(each => each !== null) ?? null, age = [line, ...before.toReversed()].map(each => ageOf(each)).find(each => each !== null) ?? null;
    if (age !== null && age >= 144) return "From 12 years on it goes by the label for grown-ups on the box, and the children's liquid isn't meant any more. Which one do you have there?";
    return amountFor(kind, `${weight === null ? "" : `${weight.toFixed(1)} pounds`} ${age === null ? "" : age >= 24 ? `${Math.floor(age / 12)} years old` : `${Math.floor(age * 2) / 2 < 1 ? "2 weeks" : `${Math.floor(age * 2) / 2} months`} old`}`.trim(), tag);
  }
  const topic = TOPICS.find(([, shape]) => shape().test(said))?.[0]; if (!topic || topic !== "much" && SICK.test(said)) return null;
  // "His medicine" may be an antibiotic: nothing of Tylenol's rules is said about it.
  if (!talk && !acet && !ibu && topic !== "back" && topic !== "much" && !(topic === "both")) return null;
  // Without a talk about it, the line itself must name the medicine, and both of them for "both".
  if (!talk && (topic === "unweighed" || topic === "days" && !(acet || ibu) || topic === "again" && !(acet || ibu) || topic === "mix" && !(acet || ibu))) return null;
  // "She already had Tylenol", in a talk about Motrin, is a question for both of them.
  const otherOne = talk && (acet && talk.kind === "ibu" || ibu && talk.kind === "acet");
  if (small && (topic === "again" || topic === "instead") && otherOne && /\b(?:had|took|gave|got|too|also)\b/.test(said)) return BOTH_OF_THEM;
  if (small && talk && (topic === "instead" || topic === "chew")) {
    if (/\b(?:better|stronger|which|or)\b/.test(said)) return "For a fever or pain both help about the same. **Tylenol** is the gentler one for the stomach, and the only one under 6 months. **Ibuprofen** lasts longer, 6 to 8 hours, and does more for a swelling, a bad ear or a sprain. Take one of them and stay with it.";
    const weight = talk.since.map(each => weightOf(plain(each))).findLast(each => each !== null) ?? null, age = talk.since.map(each => ageOf(plain(each))).findLast(each => each !== null) ?? null, amount = us && answerFor("", talk.since.map(plain)); if (!amount) return null;
    return topic === "chew" ? weight === null && age === null ? "How many pounds do they weigh? Then I say how many. They are from 2 years on, and have to be chewed well." : weight === null ? `${amount}\n\nA chewable has as much as 5 mL of the liquid: ${drug.chew} each, if the box says so.` : amount : `Yes, instead, but not on top of it. ${amount}`;
  }
  if (topic === "much") return small || talk ? `**${us ? "Call Poison Help now: 1-800-222-1222, free, day and night." : "Call your poison line or a doctor now."}** They tell you at once if this amount matters, and they don't judge.\n1. Have the bottle in your hand: the strength, how much, and when. And the age and weight.\n2. Give nothing more of it, and don't make them throw up.\n3. Don't wait for a sign. ${kind === "acet" ? "Too much acetaminophen looks like nothing for a day and still harms the liver." : "It can take hours until it shows."}\n\nHard to wake, a seizure or trouble breathing: call ${numbersFor("urgent", tag)[0]}. How much was it, and when?` : null;
  if (!small) {
    const took = /\b(?:took|had) (3|4|5|6|7|8|9|1\d|three|four|five|six|seven|eight|ten)\b/.exec(said), many = took ? Number(took[1]) || COUNTED[took[1]] : 0;
    if (talk && many) return `That's more than the box says for one time. Take nothing more of it today before you have asked. Call ${poison}: they say at once if it matters, and they don't judge.\n\nWhich strength was it, and when? ${numbersFor("urgent", tag)[0]} if you feel very ill, sleepy or confused.`;
    if (!talk && !(acet || ibu)) return null;
    const grown = { again: () => { const at = nextAt(said, kind === "acet" ? 6 : 4); return `${at ? `${at} ` : ""}${kind === "acet" ? `${at ? "With the 325 mg tablets 4 hours are enough." : "Every 4 to 6 hours with the 325 mg tablets, every 6 hours with the 500 mg ones."} Never more than the box says for 24 hours.` : "Every 4 to 6 hours, and no more than 6 tablets of 200 mg in 24 hours."}`; },
      instead: () => otherOne ? `Yes, one instead of the other is fine. ${doseAnswer(acet ? "how much tylenol can i take" : "how much advil can i take", [], tag) ?? ""}`.trim() : null,
      still: () => kind === "acet" ? "Don't take more of it. You can add ibuprofen if nothing speaks against it: it's a different medicine. Against it speak a stomach ulcer, kidney or heart trouble, blood thinners, or a pregnancy. Bad pain that two medicines don't touch belongs to a doctor today." : "Don't take more of it. You can add acetaminophen (Tylenol), it's a different medicine, unless your liver is sick or you drink a lot. Bad pain that two medicines don't touch belongs to a doctor today.",
      both: () => "For a healthy grown-up, yes: they are two different medicines. Try one alone first. If that isn't enough, many doctors take them in turns: one, and the other 4 hours later. Each keeps its own limit for the day, and ibuprofen goes with food.\n\n**Not ibuprofen without asking** with a stomach ulcer, kidney or heart trouble, blood thinners, or in pregnancy.",
      work: () => kind === "acet" ? "Mostly within 30 to 60 minutes. Nothing by then? Don't take more before 4 hours are over." : "Mostly within half an hour to an hour. Nothing by then? Don't take more before 4 hours are over.",
      days: () => `On your own, ${kind === "acet" ? "no more than 10 days for pain" : "no more than 10 days for pain"}, and 3 days for a fever. If it is still needed then, see a doctor: something keeps it going.`,
      mix: () => kind === "acet" ? "With or without food, both are fine. A glass of water with it." : "Better with food or a glass of milk. On an empty stomach ibuprofen can hurt it.",
      drink: () => kind === "acet" ? "Better not on the same day: acetaminophen and alcohol both work on the liver. Three or more drinks a day, or liver trouble? Then ask a doctor before you take any of it." : "Better not on the same day: ibuprofen and alcohol are both hard on the stomach and can make it bleed. One small drink with one normal dose mostly does no harm, several do." }[topic];
    return grown && (talk || acet || ibu || topic === "both") ? grown() : null;
  }
  switch (topic) {
    case "again": { const at = nextAt(said, hours); return `${at ? `${at} ` : ""}${drug.often[0].toUpperCase()}${drug.often.slice(1)}. Write down when you gave it, so nobody gives it twice.${at || /again|next|due/.test(said) ? "" : " And only while they feel bad: a fever alone doesn't need it."}`; }
    case "twice": return `Ask them now how much it was, and when. Less than ${hours} hours between the two doses? Then it counts as too much: call ${poison}, before anything shows. They tell you at once if it matters.\n\nOtherwise wait ${hours} hours from the last one. A note on the fridge with time and amount helps from now on.`;
    case "half": return `Leave it at that. Don't top it up by eye, because nobody knows how much went in. Give the next whole dose when it's due, ${hours} hours after this one.`;
    case "infant": return !us ? null : kind === "acet" ? "In the US both have the same strength now, 160 mg in 5 mL, so the amounts are the same. The infants' one comes with a syringe, the children's with a cup. **Read it on the bottle all the same:** an old one can be three times as strong." : "**No, not the same.** Infants' ibuprofen drops are twice as strong, 50 mg in 1.25 mL. The children's liquid has 100 mg in 5 mL, and my amounts are for that one. Which of the two does your bottle say?";
    case "spoon": return "Not a kitchen spoon: one holds 3 mL, the next one 7. A measuring spoon for baking works: 1 teaspoon is 5 mL, ½ teaspoon 2.5 mL. Better is a medicine syringe. The pharmacy often gives you one for nothing.";
    case "still": return `That's how it mostly goes. It takes 1 to 2 hours, and then the fever comes down by 2 or 3 °F, seldom to normal. What counts is whether they feel better, drink and look at you.\n\n**Don't give more before the time is up**, and don't add the other medicine on your own.\n\n**Call the doctor now** under 3 months with any fever, over 104 °F (40 °C), or if they hardly drink or seem very ill. After 3 days of fever call in any case. ${numbersFor("urgent", tag)[0]} if they can't be woken or can't breathe well.\n\nHow are they apart from the fever?`;
    case "work": return "You see it after 1 to 2 hours. It brings a fever down by 2 or 3 °F, seldom to normal, and that's enough: they should feel better, more isn't needed.";
    case "wake": return `Let them sleep. Rest does more than the medicine, and it can wait until they wake up by themselves. Only if their doctor gave you fixed times, keep to those.\n\n**Are they hard to wake at all?** That's something else: call ${numbersFor("urgent", tag)[0]}.`;
    case "back": return /\b(?:refuse[sd]?|wont|will not|doesnt want|hates?)\b/.test(said) ? "Try the syringe: a little at a time into the cheek, not onto the tongue, and a sip of something they like right after. Cold from the fridge it tastes of less. Don't mix it into a whole bottle, and never call it candy.\n\nAnd it isn't a must: if they drink, play and sleep, a fever needs no medicine." : `**Don't give it again right away.** Nobody can see how much stayed in, and a second one on top can be too much. Wait until the next one is due${talk || acet || ibu ? `, ${hours} hours after this one` : ""}.\n\nIf they really need it sooner, ask the doctor or a pharmacist on the phone: they decide by how many minutes it stayed down.\n\nDo they keep throwing up, or hardly drink? Then call the doctor today.`;
    case "both": return BOTH_OF_THEM;
    case "mix": return kind === "ibu" && /\b(?:food|eat\w*|empty|stomach|breakfast|dinner|lunch|snack|meal)\b/.test(said) ? "Ibuprofen better with some food or milk, because it can upset an empty stomach. Not when they throw up a lot or hardly drink." : "Straight from the syringe is best. If that doesn't work, mix it into one spoonful of something soft, applesauce for instance, and see that they eat all of it. Not into a bottle or a full cup: what they leave is medicine they didn't get.";
    case "days": return "**Not longer than 3 days of fever** without the doctor. The same if it goes away for a day and then comes back. Under 2 years, call already after one day of fever.";
    case "unweighed": return "Step on the scale with them in your arms, then once without: the difference is the weight. No scale? What did the doctor write down last time, or how old are they? From 2 years on the label also goes by age.";
    case "adults": return `**Don't cut a grown-ups' tablet for them.** Nobody gets the amount right that way. ${us ? "The children's liquid is at every pharmacy and most gas stations, and a pharmacist tells you on the phone what you can do until then." : "Ask a pharmacist on the phone what you can do until then."}\n\nIf they drink and sleep, the fever can wait until morning: light clothes, and small sips often.`;
  }
  return null;
}
