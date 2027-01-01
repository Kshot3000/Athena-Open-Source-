/**
 * TRACK-WORDS-1: the short ways people say it once they keep something with
 * her: "groceries 85", "lunch was 14 dollars", "I'm 180 pounds today", "I slept
 * 7 hours", "actually lunch was 15", "what do I spend the most on". Pure logic,
 * read after spend-words.mjs and track-words.mjs found nothing.
 *
 * "I weigh 180 pounds" may be somebody talking. It is written down only by an
 * owner who has written down a weight before, so each of these looks into the
 * `book` first. What names a price or a purchase ("bought milk for $4") needs no such habit.
 */
import { kept } from "./kept-pattern.mjs";
import { COUNTS, EXERCISE, FAR, LB, LOG, NUMBER, PAID, REPS, fits, isWeight, moneyOf, moveOf, numberOf, parseTrackRequest as parseEntry, pastDay, periodOf, plain, tidyWhat, withoutDay, withoutPeriod } from "./track-words.mjs";

const rule = source => kept(source, "i"), DAY = 86_400_000;
const W = "(.{1,60}?)", DID = "(?:(?:i|we)(?:'ve| have)? )?(?:just |also |only )*", ABOUT = "(?:only |just |about |around |like |almost |nearly |maybe )*";

// ---- money ----
/** What people name when they say no more than "gas 40". */
const EVERYDAY = /^(?:(?:the|my|our) )?(?:groceries|grocery|grocery store|food|lunch|dinner|breakfast|brunch|takeout|take out|pizza|coffee|snacks|gas|fuel|petrol|parking|rent|haircut|pharmacy|taxi|uber|lyft)$/i;
// What came in, what is only a price, and what is said while looking for something to buy.
const NO_EXPENSE = /\b(?:salary|bonus|refund|budget|paychecks?|wages?|raise|income|price|prices|value|balance|debt|loan|offer|deposit|score|bid|worth|limit|discount|savings?|weight|total|under|over|below|above|around|about|less|more|best|cheap(?:est)?|ideas?|deals?|for|from|to|of|in|off|plus|minus|times|percent|tip|tax|split|convert|remind|timer|alarm|he|she|they|we|you|this|there|cups?|glass(?:es)?|bottles?|oz|ounces?|lbs?|pounds?|kgs?|kilos?|grams?|miles?|km|hours?|minutes?|days?|weeks?|years?|people|steps|calories|servings?|slices?|each)\b/i;
const cents = paid => /\.\d\d(?!\d)/.test(paid);
function money(text, { book, uses, lately }) {
  if (!COUNTS.test(text)) return null;
  const keeps = uses("money"), just = lately?.kind === "money";
  const row = (paid, what) => {
    const got = moneyOf(paid); what = tidyWhat(what); if (!got || what && !fits(what)) return null;
    // "The turkey was 14 pounds", said by somebody who pays in dollars.
    if (/pounds?/i.test(paid) && book.last("money")?.unit !== "£") return null;
    if (!got.unit && got.value >= 1900 && got.value < 2100) return null;
    return [{ kind: "money", ...got, text: what }];
  };
  const named = paid => !!moneyOf(paid)?.unit, many = paid => (moneyOf(paid)?.value ?? 0) > 12;
  let hit = rule(`^${LOG} (.+) (?:to|in|into|under|as) (?:my |our )?(?:spending|expenses|an expense)$`).exec(text);
  if (hit) return rule(`^${PAID}$`).test(hit[1]) ? row(hit[1], "") : parseEntry(`log ${hit[1]}`)?.rows?.filter((each, _, all) => all.every(one => one.kind === "money")) ?? null;
  hit = rule(`^${DID}(?:bought|got|grabbed|picked up|ordered) ${W},? for ${ABOUT}(${PAID})$`).exec(text);
  // "Got tickets for 4" is about people.
  if (hit) return named(hit[2]) || keeps && (cents(hit[2]) || moneyOf(hit[2])?.value >= 30) ? row(hit[2], hit[1]) : null;
  if (!keeps) return null;
  hit = rule(`^${DID}(?:filled|gassed|fueled) (?:up )?(?:(?:the|my|our) (?:car|tank|truck|van) ?)?(?:up ?)?(?:with gas ?)?,? ?(?:for |it was |that was )?(${PAID})$`).exec(text); if (hit) return row(hit[1], "gas");
  hit = rule(`^${DID}(?:spent|paid) ${ABOUT}(${PAID})$`).exec(text); if (hit) return row(hit[1], "");
  hit = rule(`^${DID}paid (?:for )?${W}[,:]? (${PAID})$`).exec(text); if (hit) return NO_EXPENSE.test(hit[1]) ? null : row(hit[2], hit[1]);
  hit = rule(`^${W} (cost(?: me| us)?|was|were|came to|came out to|ran me|set me back) ${ABOUT}(${PAID})$`).exec(text);
  if (hit) {
    const own = /me|us/i.test(hit[2]), known = EVERYDAY.test(hit[1]);
    // "The house was 300,000 dollars" is a story.
    if (NO_EXPENSE.test(hit[1]) || !own && !known && moneyOf(hit[3])?.value > 2000) return null;
    return own || named(hit[3]) || known && (cents(hit[3]) || many(hit[3]) || just) ? row(hit[3], hit[1]) : null;
  }
  const what = "([\\p{L}'’&-]+(?: [\\p{L}'’&-]+){0,2})", first = kept(`^(${PAID}) (?:on |for |at )?${what}$`, "iu").exec(text), last = first ? null : kept(`^${what}[,:]? (${PAID})$`, "iu").exec(text);
  const [paid, name] = first ? [first[1], first[2]] : last ? [last[2], last[1]] : []; if (!paid || NO_EXPENSE.test(name)) return null;
  // A number before a name counts things: "2 coffees". Before "for", it counts people.
  if (first ? !(named(paid) || cents(paid) || just && / (?:on|for|at) /i.test(text)) : !(named(paid) || cents(paid) || EVERYDAY.test(name) && (many(paid) || just))) return null;
  return just || EVERYDAY.test(name) || book.sortOf(name) !== "Other" || book.of("money").some(each => each.text.toLowerCase() === tidyWhat(name).toLowerCase()) ? row(paid, name) : null;
}

// ---- weight, sleep, exercise ----
function weight(text, { book, uses, lately }, day) {
  if (!uses("weight")) return null;
  const hit = rule(`^(?:i weigh(?: in at)?|my (?:current )?weight(?: is| was|:)?(?: at)?|weight(?: is|:)?|(?:the |my )?scales? (?:says?|said|shows?|showed|reads?)(?: i'm| i am)?)(?: now)? ${ABOUT}(${NUMBER}) ?(${LB})?$`).exec(text);
  const am = !hit && rule(`^(?:(?:i'm|im|i am)(?: now)? ${ABOUT}(?:(?:down|up|back) to |at )?|(?:down|up|back) to )(${NUMBER}) ?(${LB})?$`).exec(text), got = hit || am; if (!got) return null;
  // "I'm 40" is an age.
  if (am && !am[2] && lately?.kind !== "weight") return null;
  const value = numberOf(got[1]), last = book.last("weight"), unit = got[2] ? /^k/i.test(got[2]) ? "kg" : "lb" : last.unit, kg = (many, of) => of === "kg" ? many : many * .45359237;
  // A fifth more or less than last time is something else, or somebody else.
  if (!isWeight(value, unit) || Math.abs(kg(value, unit) / kg(last.value, last.unit) - 1) > .2) return null;
  return [{ kind: "weight", value, unit, text: "" }];
}
const HOUR = "(\\d{1,2})(?::(\\d{2}))? ?([ap])?\\.?(?:m\\.?)?";
function sleep(text, { uses }) {
  if (!uses("sleep")) return "";
  let hit = rule(`^${DID}(?:slept|got|had)(?: for)? ${ABOUT}(.{1,40}?)(?: of sleep| sleep)?$`).exec(text);
  if (hit && /\bsle(?:pt|ep)\b/i.test(text)) { const bare = rule(`^${NUMBER}$`).test(hit[1]); if (!bare || numberOf(hit[1]) >= 2 && numberOf(hit[1]) <= 14) { const said = `log ${hit[1]}${bare ? " hours" : ""} of sleep`; if (parseEntry(said)?.rows) return said; } }
  hit = rule(`^${DID}(?:slept (?:from )?|went to (?:bed|sleep) (?:at )?|fell asleep (?:at )?)${HOUR}(?: (?:to|till|til|until)|,? (?:and )?(?:i )?(?:woke up|got up|woke|was up)(?: at)?) ${HOUR}$`).exec(text); if (!hit) return "";
  const at = (h, m, half) => { const hour = Number(h), minutes = Number(m ?? 0); return hour > (half ? 12 : 23) || minutes > 59 ? NaN : (half ? hour % 12 + (/p/i.test(half) ? 12 : 0) : hour) * 60 + minutes; };
  // Without am and pm a night is less than twelve hours: from 11 to 6:30 is seven and a half.
  const sure = hit[3] && hit[6] || Number(hit[1]) > 12, long = ((at(hit[4], hit[5], hit[6]) - at(hit[1], hit[2], hit[3])) % (sure ? 1440 : 720) + 1440) % (sure ? 1440 : 720);
  return long >= 120 ? `log ${Math.floor(long / 60)} hours ${long % 60 ? `${long % 60} minutes ` : ""}of sleep` : "";
}
function exercise(text, { uses }) {
  if (!uses("exercise")) return "";
  let hit = rule(`^${DID}(?:walked|took|did|got(?: in)?|hit) ${ABOUT}(${NUMBER}) steps$`).exec(text); if (hit) return `log ${hit[1]} steps`;
  hit = rule(`^${DID}(?:did|got(?: in)?|finished|knocked out) ${ABOUT}(${NUMBER}) (?:more )?(${REPS})$`).exec(text); if (hit) return `log ${hit[1]} ${hit[2]}`;
  const far = `(?:${NUMBER}|half an?|an?)[ -]?(?:${FAR})`;
  hit = rule(`^${DID}(${EXERCISE}) (?:for )?${ABOUT}(${far})$`).exec(text); if (hit) return `log ${hit[1]} ${hit[2]}`;
  hit = rule(`^${DID}(?:did|went (?:for|on)|had|finished|got in) (?:an? )?${ABOUT}(${far})(?: of)? (${EXERCISE})$`).exec(text); return hit ? `log ${hit[1]} ${hit[2]}` : "";
}

// ---- what is asked ----
const TRACKED_DAY = ["journal", "exercise", "money", "sleep", "water", "weight", "pressure", "sugar", "medicine"];
const MINE = "(?:my|our)", WE = "(?:i|we)";
function question(text, now, { uses, book }) {
  const { rest, period, said } = withoutPeriod(text, now); if (said && !period) return null;
  const ask = more => ({ do: "ask", period, ...more }); let hit;
  if (rule(`^(?:what|where) (?:do|did|am|are|have) ${WE}(?: been)? (?:spend|spent|spending)(?: the)? most(?: of ${MINE} money)?(?: money)?(?: on)?$`).test(rest) || rule(`^where (?:does|is|has) (?:all )?(?:of )?${MINE} money (?:go|going|gone)(?: to)?$`).test(rest)
    || rule(`^(?:what(?:'s| is| was| are) ${MINE} )?(?:biggest|top|largest|main) (?:spending|expense) categor(?:y|ies)$`).test(rest) || rule(`^(?:(?:show|give)(?: me)? )?(?:a |the |my )?(?:spending breakdown|breakdown of ${MINE} spending)$`).test(rest) || rule(`^break ?down ${MINE} spending$`).test(rest)) return { do: "top", period };
  hit = rule(`^(?:what(?:'s| is) )?${MINE} (?:average|usual|normal) spending(?: (?:a|per|each) (day|week|month))?$`).exec(text); if (hit) return { do: "usual", what: "", per: hit[1]?.toLowerCase() ?? "week" };
  if (rule(`^what (?:did|do) i weigh$`).test(rest)) return ask({ kind: "weight" });
  // "I weigh 184 today", "what was it last time": the one before that.
  if ((hit = /^what (?:was|were) my (weight|blood pressure|bp|blood sugar|glucose)(?: (?:the )?last time| before(?: that)?| the time before)$|^what did i (weigh) (?:the )?(?:last time|time before)$/i.exec(text))) { const kind = /bp|pressure/i.test(hit[1] ?? "") ? "pressure" : /sugar|glucose/i.test(hit[1] ?? "") ? "sugar" : "weight"; if (uses(kind)) return { do: "ask", period: null, kind, pick: "before" }; }
  if (rule("^(?:(?:what(?:'s| is)|show(?: me)?) )?(?:my )?weight (?:trend|progress|loss|change)$|^how(?:'s| is| has) my weight(?: been)?(?: doing| going| looking| trending)?$").test(rest)) return ask({ kind: "weight", change: true });
  { const how = /^how(?:'s| is| has| are| have) my (blood pressure|bp|pressure|blood sugars?|sugar|glucose)(?: levels?| readings?| numbers?)?(?: been)?(?: doing| going| looking| trending| lately)*$/i.exec(rest), kind = how && (/sugar|glucose/i.test(how[1]) ? "sugar" : "pressure"); if (kind && uses(kind)) return ask({ kind, pick: "mean" }); }
  if (uses("weight") && /^how much (?:have|did) i (?:lost|lose|gained|gain)$/i.test(rest)) return ask({ kind: "weight", change: true });
  if (uses("sleep") && /^how (?:did|do|have|am|was) (?:i|my) (?:sleep|slept|sleeping|been sleeping)(?: lately| recently)?$/i.test(rest)) return ask({ kind: "sleep", period: /\blast night\b/i.test(text) ? { ...periodOf("today", now), words: "last night" } : period ?? (/^how did/i.test(rest) ? periodOf("today", now) : periodOf("last 7 days", now)) });
  if (uses("sleep") && /^(?:what(?:'s| is| was) )?my average (?:sleep|night's sleep|hours of sleep)$/i.test(rest)) return ask({ kind: "sleep" });
  if (uses("water") && /^how much water (?:do|did|have|am) i(?: usually| normally| typically)? (?:drink|have|drunk|been drinking|drinking)(?: (?:(?:a|per|each|every) day|daily|on average))?$/i.test(rest) && (/ (?:do|am) i | been /i.test(rest) || /(?:day|daily|average)$/i.test(rest)) || uses("water") && /^(?:what(?:'s| is| was) )?my average (?:daily )?water(?: intake)?$/i.test(rest)) return ask({ kind: "water", pick: "mean" });
  if (uses("water") && /^(?:(?:did|have|am|do) i|i) (?:drink|drunk|drank|had|have|drinking|getting)(?: had)? enough water$/i.test(rest)) return ask({ kind: "water", period: period ?? periodOf("today", now), enough: true });
  // "Did I walk yesterday", "did I work out today".
  if (uses("exercise") && (hit = rule(`^(?:did|have) i (?:already )?(?:go (?:for|on) (?:a|my) |gone for a |do (?:any |my |some )?|done (?:any |my )?)?(${EXERCISE}|exercised?|work(?:ed)? out)$`).exec(rest))) { const move = moveOf(hit[1]); return ask({ kind: "exercise", what: !move || move === "workout" || /^(?:exercise|work)/i.test(hit[1]) ? "" : move, did: true, period: period ?? periodOf("today", now) }); }
  if (uses("exercise") && (hit = rule(`^when (?:did i last|was (?:the|my) last (?:time i )?) ?(${EXERCISE})$`).exec(rest))) return ask({ kind: "exercise", move: hit[1], last: true });
  // "What was my best run": the longest one, for by distance is how runs are told.
  if (uses("exercise") && (hit = rule(`^(?:(?:what|which|when|how (?:long|far)) (?:is|was|'s)|what's) ${MINE} (?:best|longest|farthest|furthest|biggest) (${EXERCISE})(?: ever)?$`).exec(rest)) && moveOf(hit[1])) return ask({ kind: "exercise", what: moveOf(hit[1]) === "workout" ? "" : moveOf(hit[1]), best: true });
  if (book.last("journal") && rule(`^(?:what(?:'s| is| was) )?(?:the |${MINE} )?(?:last|latest|newest|most recent) (?:(?:thing|entry|page)(?: (?:that )?${WE} (?:wrote|put|said))?(?: in ${MINE} (?:journal|diary))|(?:journal|diary) entry)$`).test(rest) || book.last("journal") && rule(`^what did ${WE} (?:last write|write last) in ${MINE} (?:journal|diary)$`).test(rest)) return { do: "ask", kind: "journal", what: "", period: null };
  if (uses("weight") && /^when did i last (?:weigh myself|weigh in|get on the scales?|step on the scales?)$/i.test(rest)) return ask({ kind: "weight" });
  // What the log and the journal hold of one day. Nothing there: her model may know it from the talk.
  if (rule(`^what(?: all)? (?:did|have) ${WE} (?:do|done|get done|write down|written down)$`).test(rest) && period && period.to - period.from <= 26 * 3_600_000 && TRACKED_DAY.some(kind => book.of(kind, period.from, period.to).length)) return { do: "day", period };
  hit = rule(`^when (?:did|was the last time) ${WE}(?: last)? (?:go|went|visit|visited|see|saw|meet|met|do|did|watch|watched|eat|ate|play|played|have|had|talk|talked)(?: to| for| with)?(?: an?| the| my| some)? ${W}$`).exec(rest);
  if (hit && fits(tidyWhat(hit[1])) && book.wroteOf(tidyWhat(hit[1])).length) return ask({ kind: "journal", what: tidyWhat(hit[1]) });
  if (book.last("pressure") && /^(?:is|was|are) my (?:last |latest )?(?:blood pressure|bp)(?: readings?)? (?:ok|okay|all right|alright|good|fine|normal|healthy|bad|(?:too )?(?:high|low))$/i.test(rest)) return ask({ kind: "pressure", fine: true });
  if (!uses("money")) return null;
  if (rule(`^(?:what(?:'s| is| was) |show me )?(?:${MINE} |the )?(?:last|latest|most recent) (?:expense|purchase|thing (?:that )?${WE} (?:bought|paid for|spent money on))$`).test(rest) || rule(`^what did ${WE} (?:last buy|buy last)$`).test(rest)) return ask({ kind: "money", last: true });
  hit = rule(`^(?:did|have) ${WE} (?:already )?(?:buy|bought|order|ordered|pay for|paid for|spend (?:any |some )?(?:money )?on|spent (?:any |some )?(?:money )?on|spend anything on)(?: (?:some|any|a|an|the|my))? ${W}$`).exec(rest) ?? rule(`^how (?:many times|often) (?:did|have) ${WE} (?:buy|bought|order|ordered|get|got|pay for|paid for|spend money on)(?: (?:some|any|a|an|the|my))? ${W}$`).exec(rest);
  if (hit) { const what = tidyWhat(hit[1]); return fits(what) && book.spentOn(what).length ? ask({ kind: "money", what, ...(/^how/i.test(rest) ? { times: true } : { did: true }) }) : null; }
  // Only about what is really in the log: `soft`. "How much was the moon landing" is for her model.
  hit = rule(`^how much (?:was|were) ${W}$`).exec(rest) ?? rule(`^(?:how much|what) did ${W} cost(?: me| us)?$`).exec(rest) ?? rule(`^what was ${MINE} ${W} bill$`).exec(rest);
  if (hit) { const what = tidyWhat(hit[1]); return fits(what) && book.spentOn(what, period).length ? ask({ kind: "money", what, called: true }) : null; }
  hit = rule(`^when (?:did ${WE} last|was the last time ${WE}) (?:buy|bought|get|got|pay|paid|pay for|paid for|spend money on|spent money on|order|ordered|go to|went to|go for|went for)(?: (?:some|any|a|an|the|my))? ${W}$`).exec(rest) ?? rule(`^when did ${WE} (?:buy|get|pay|pay for|order)(?: (?:some|any|a|an|the|my))? ${W}$`).exec(rest);
  if (hit) { const what = tidyWhat(hit[1]); return fits(what) && book.spentOn(what, period).length ? ask({ kind: "money", what, last: true }) : null; }
  return null;
}

// ---- what was wrong ----
function mend(text, now, { book, lately }) {
  // "It was 125 over 82": both numbers of the blood pressure just written down.
  if (lately?.id && lately.kind === "pressure") { const hit = /^(?:(?:no|sorry|oops|wait|actually)[,.]? )*(?:(?:it|that) (?:was|is|should be)|i mean|i meant|make it|change it to) (\d{2,3}) ?(?:over|\/) ?(\d{2,3})$/i.exec(text), [value, low] = hit ? [Number(hit[1]), Number(hit[2])] : []; if (hit && value > low && value <= 300 && low >= 30) return { do: "fix", value, low }; }
  if (lately?.id) {
    // "No, that was yesterday."
    const hit = rule("^(?:(?:no|sorry|oops|wait|actually)[,.]? )*(?:(?:(?:that|it|this) (?:was|happened|should be|should have been)|(?:make|change|move|put) (?:that|it|this)(?: to| on)?|i mean|i meant)(?: actually| for| from)? )(.+)$").exec(text), day = hit && withoutDay(`x ${hit[1]}`, now);
    if (day?.rest === "x" && day.day && day.at) return { do: "fix", at: day.at };
  }
  // "It was dinner, not lunch", "that was for gas": another name for what was just written down.
  if (lately?.id && lately.kind === "money") { const named = /^(?:(?:no|sorry|oops|wait|actually)[,.]? )*(?:it|that|this) (?:was|is) (?:for )?([\p{L}][\p{L}' &-]{1,40}?)(?:,? not (.{2,40}))?$/iu.exec(text); if (named && (named[2] || /\bfor \p{L}/iu.test(text)) && !/^(?:me|us|him|her|them|you|not|all|too|a lot|that|this|it|nothing|free)\b/i.test(named[1])) return { do: "fix", text: tidyWhat(named[1]) }; }
  // "It was a walk, not a run".
  if (lately?.id && lately.kind === "exercise") { const hit = rule(`^(?:(?:no|sorry|oops|wait|actually)[,.]? )*(?:it|that|this) was (?:a |an )?(${EXERCISE})(?:,? not (?:a |an )?(?:${EXERCISE}))?$`).exec(text) ?? rule(`^i meant (?:a |an )?(${EXERCISE})$`).exec(text), move = hit && moveOf(hit[1]); if (move) return { do: "fix", text: move }; }
  if (!COUNTS.test(text)) return null;
  const by = rule(`^(?:change|update|correct|fix|set|make) (?:the |my |that )?${W}( expense| purchase| payment)?(?: from (?:${PAID}))?(?: to| =|:)? (${PAID})$`).exec(text), was = !by && (rule(`^actually,? (?:the |my )?${W}()(?: was| were| cost(?: me| us)?) (${PAID})$`).exec(text) ?? rule(`^(?:the |my )?${W}()(?: was| were| cost(?: me| us)?)(?: actually)? (${PAID}),? (?:and )?not (${PAID})$`).exec(text) ?? (lately?.kind === "money" || / (?:actually|really)$/i.test(text) ? rule(`^(?:(?:no|sorry|oops|wait|and)[,.]? )*(?:the |my )${W}()(?: was| were| cost(?: me| us)?| came to)(?: actually| really)? (${PAID})(?:,? (?:actually|really))?$`).exec(text) : null)), hit = by || was; if (!hit) return null;
  // "Change lunch to 1" is about the calendar, and "actually lunch was 15" about the lunch just talked of.
  const wrong = !by && hit[4] ? moneyOf(hit[4])?.value : null, just = lately?.kind === "money";
  if (!just && wrong === null && (was || !moneyOf(hit[3])?.unit && !cents(hit[3]) && !hit[2])) return null;
  const held = book.spentOn(tidyWhat(hit[1]), null, true).filter(row => now.getTime() - row.at < 60 * DAY && (wrong === null || just || row.value === wrong)).at(-1), got = moneyOf(hit[3]);
  return held && got ? { do: "fix", id: held.id, value: got.value, ...(got.unit && { unit: got.unit }) } : null;
}

/** What is asked of her log in few words, or null. `book` is the log itself (track.mjs). */
export function parseTrackTalk(said, now = new Date(), { lately = null, book = null } = {}) {
  if (typeof said !== "string" || !book || said.length > 160 || /[\n\r]/.test(said)) return null;
  const with_ = { book, lately, uses: kind => { const last = book.last(kind); return !!last && now.getTime() - last.at < 120 * DAY; } }, asked = /\?\s*$/.test(said);
  // "Yesterday's lunch was 14 dollars", "my weight today is 180".
  const text = plain(said).replace(/^(today|yesterday)'s (.+)$/i, "$2 $1").replace(/^((?:my |the )?[\w ]{2,30}?) (today|yesterday|last night|this morning|this afternoon|this evening) (is|was|were|cost|came to) (.+)$/i, "$1 $3 $4 $2"); if (!text) return null;
  if (asked || /^(?:how|what|where|when|did (?:i|we)|do|have (?:i|we)|am|(?:is|are|was) my (?:last |latest )?(?:blood pressure|bp)|show|give|break|spending|my average|biggest|top|weight (?:trend|progress|loss|change))\b/i.test(text)) return question(text, now, with_);
  const better = mend(text, now, with_); if (better) return better;
  const { rest, at, day, stretch } = withoutDay(text.replace(/^actually,? /i, ""), now); if (stretch && rest && with_.uses("money") && (money(rest, with_)?.length || parseEntry(rest, now)?.rows?.every(row => row.kind === "money"))) return { do: "when", casual: true };
  if (stretch || at === null || !rest) return null;
  const rows = money(rest, with_) ?? weight(rest, with_); if (rows?.length) return { do: "keep", rows: rows.map(row => ({ ...row, at })), casual: true };
  const log = sleep(rest, with_) || exercise(rest, with_), got = log && parseEntry(day ? `${log} ${day}` : log, now); return got?.do === "keep" ? { ...got, casual: true } : null;
}
