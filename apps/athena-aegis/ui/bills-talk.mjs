/**
 * BILLS-WORDS-1: bills the way people talk about them. "Paid rent", "I paid the
 * phone and the internet yesterday", "what do I owe this month", "what is due by
 * the 15th", "rent went up by 50", "move the phone bill to the 15th", "what's
 * left after my bills". The plain sentences are read in bills-source.mjs first.
 * Almost all of this counts only while there is a bill with the name that was
 * said, so talk stays talk. Fixed rules, no model.
 */
import { RegExp } from "./kept-pattern.mjs";
import { datesHeard, saidFigures } from "./reminder-times.mjs";
import { EVERY, rhythmOf, aMonth, aYear, addUp, dateOf, dayNumber, openOn } from "./bills-logic.mjs";
import { END, KNOWN, NO_BILL, START, WISH, answerBill as answerPlain, centsOf, meant, nameOf, parseBillRequest as parsePlain, readBill, takeDue, takeRhythm, tellers } from "./bills-source.mjs";
import { DAY_SAID, MONTHS } from "./named-days.mjs";
import { PAID } from "./track-words.mjs";

const MINE = "(?:(?:all )?(?:of )?(?:my|our|the|these|those) )?", THINGS = "(?:bills?|subscriptions?|payments?)", KIND = "(?: bill| payment| subscription| membership)?";
const SPOKEN_DAY = `(?:yesterday|last night|last week|earlier(?: today)?|this (?:morning|afternoon|evening|week)|today|tonight|just now|already|(?:(?:a|one|two|three|\\d{1,2}) (?:days?|weeks?) ago)|(?:on |last )?(?:${DAY_SAID})|on the \\d{1,2}(?:st|nd|rd|th)?|(?:on )?(?:${MONTHS.join("|")}) \\d{1,2}(?:st|nd|rd|th)?)`;
const DAY_BEHIND = new RegExp(`,? ${SPOKEN_DAY}$`, "i"), DAY_AHEAD = new RegExp(`^${SPOKEN_DAY},? `, "i");
const first = (forms, text) => { for (const form of forms) { const hit = form.exec(text); if (hit) return hit; } return null; };

// ---- what was paid ----
const HAS_PAID = /^(?:(?:i|we)(?:'ve| have)? )?(?:just |already |finally )*(?:paid|payed) (?:off |for )?(.+)$/i, IS_PAID = /^(.+?)(?: is| are|'s| was| were| got| has been| have been)?(?: now| already| all| both)* paid(?: off)?$/i;
const SETTLED = /^(?:(?:i|we)(?:'ve| have)? )?(?:just |already |finally )*(?:took care of|taken care of|settled|sent off|covered) (.+? (?:bill|payment))$/i, MARKED = /^(?:mark|check|tick)(?: off)? (.+?)(?: off)?(?: as)? paid$/i, THROUGH = /^(.+?) (?:payment |bill )?(?:just )?(?:went through|has gone through|cleared)$/i;
const EVERY_ONE = new RegExp(`^(?:all|every(?:thing| one)|(?:all (?:of )?)?(?:my|our|the|this month's) (?:monthly )?bills|all (?:of )?(?:my |our |the |this month's )?bills|every (?:single )?bill)(?: (?:for )?this month)?$`, "i"), THAT = /^(?:it|this|that|that one|this one)$/i, THOSE = /^(?:them|those|these|both|both of them|all of (?:them|those|these)|them all|those all)$/i;
/** "The phone and the electric bill" as bills, each one sure, or []. */
function several(text, list) {
  const parts = text.split(/,? and |, | & | plus /i).map(part => part.trim()).filter(Boolean); if (parts.length < 2) return [];
  const each = parts.map(part => meant(part.replace(/^(?:both )?(?:my |the |our )?/i, ""), list)); return each.every(found => found.length === 1) ? [...new Set(each.map(([{ id }]) => id))] : [];
}
function readPaid(plain, list, lately) {
  const bare = plain.replace(DAY_BEHIND, "").replace(DAY_AHEAD, ""), hit = first([HAS_PAID, SETTLED, MARKED, IS_PAID, THROUGH], bare); if (!hit) return null;
  const said = hit[1].replace(new RegExp(`^${MINE}`, "i"), "").trim() || hit[1], whole = hit[1].trim();
  // "I paid it" is about the one she just spoke of.
  if (THAT.test(whole)) return lately?.ids?.length === 1 ? { do: "paid", ids: lately.ids } : null;
  if (THOSE.test(whole)) return lately?.ids?.length > 1 ? { do: "paidall", ids: lately.ids } : null;
  if (EVERY_ONE.test(whole)) return /bill/i.test(whole) || lately ? { do: "paidall" } : null;
  if (/\b(?:not|never|half|part|by|with|too much|unpaid)\b|\d/i.test(said) || /^(?:who|what|when|how|is|are|did|has|have)\b/i.test(whole)) return null;
  const one = meant(said, list); if (one.length) return { do: "paid", ids: one.map(({ id }) => id) };
  const ids = several(whole, list); return ids.length ? { do: "paidall", ids } : null;
}

// ---- what is still to pay ----
const NOW_SPAN = "(?:this|next) (?:week|month)|today|tomorrow|right now|now|still|yet", OWE = new RegExp(`^(?:(?:what|how much)(?: money)?(?: bills)? (?:do|must) (?:i|we)(?: still)? (?:owe|have (?:left )?to pay|need to pay|have left to pay|pay)|how much(?: money)?(?: is| are)?(?: my bills)?(?: still)? (?:due|to pay|left to pay|open)|what(?:'s| is|s)?(?: still)? (?:left|open|due)? ?(?:to pay|to be paid|unpaid)|what have (?:i|we)(?: still)? (?:got )?(?:left )?to pay|how much (?:do|will) my bills? (?:come to|cost(?: me)?|be)|how much (?:are|is) (?:all )?my bills?)(?: (?:in total|altogether|for bills|in bills|on bills|on my bills))?(?: (?:for |in )?(${NOW_SPAN}))?(?: (?:in total|altogether|for bills|in bills))?$`, "i");
const LATE = [new RegExp(`^(?:am i|are we) (?:behind|late|overdue)(?: (?:on|with) (?:any(?:thing)?|some|paying|a)?(?: of)?(?: ?my| ?our| ?the)? ?${THINGS})?$`, "i"), new RegExp(`^(?:did|have) (?:i|we) (?:miss(?:ed)?|forg[eo]t(?:ten)?(?: to pay)?|not paid) (?:any|some|a)(?: of (?:my|our|the))? ${THINGS}(?: this month)?$`, "i"),
  new RegExp(`^(?:(?:what|which|how many|are|is|do i have|have i got|show me|list|tell me)(?: there)?(?: are| is)? ?)?(?:any |some )?(?:of )?${MINE}(?:(?:late|overdue|missed) ${THINGS}|${THINGS} (?:that )?(?:(?:are|is|i have|do i have) )?(?:late|overdue|past due|i missed|did i miss|have i missed))$`, "i"), /^(?:is|are) any(?:thing|(?: of my)? (?:bills?|payments?)) (?:late|overdue|past due)$/i];
const ALL_PAID = [/^(?:have|did) (?:i|we) (?:paid|pay|payed) (?:everything|all(?: of)? (?:my|the|our) bills|all bills)(?: (?:for )?(?:this month|yet|already))*$/i, /^(?:are|is) (?:all (?:of )?(?:my |the |our )?bills|my bills|everything) (?:all )?paid(?: (?:off|yet|already|for|for this month|this month))*$/i];
const WHICH_PAID = /^(?:which|what|show me (?:the )?)(?: of my)? ?bills? (?:have i(?: already)? paid|did i(?: already)? pay|are(?: already)? paid|i(?:'ve| have)?(?: already)? paid)(?: (?:this month|already|so far))*$/i;
const UNTIL = new RegExp(`^(?:(?:what|which|how many) (?:bills|payments|subscriptions)(?: do i(?: still)? have(?: to pay)?| (?:are|is)(?: still)?| have i got| i have)?(?: due| coming(?: up)?| to pay| left)*|bills due|(?:what|how much)(?: money)? (?:do i (?:still )?(?:owe|have to pay|need to pay)|is due)|(?:do i have |are there |have i got )?any (?:bills|payments)(?: due| coming up| to pay)*) (?:before|by|until|till|up to) (.+)$`, "i");
const MONTH_NAMED = new RegExp(`^(?:(?:what|which|how many) (?:bills|payments|subscriptions)(?: do i have(?: to pay)?| (?:are|is)| have i got| i have)?(?: due| coming(?: up)?| to pay)*|bills(?: due)?|(?:what|how much)(?: money)? (?:do i (?:owe|have to pay|need to pay)|is due)|how much (?:are|is|will) my bills(?: be| come to)?|what (?:are|do) my bills(?: come to)?|(?:do i have |are there )?any (?:bills|payments)(?: due)?|show me (?:my |the )?bills) (?:in|for) (${MONTHS.join("|")})$`, "i");

// ---- one bill among them ----
const TOP = /^(?:what|which)(?:'s| is| are| one is| of my (?:bills|subscriptions) is| (?:bill|subscription) (?:is|costs?(?: me)?))?(?: (?:my|our|the))?(?: single)? (biggest|largest|highest|most expensive|priciest|dearest|most|smallest|lowest|cheapest|least expensive|least)(?: (?:monthly |recurring )?(bill|subscription|payment|one))?(?: (?:do )?i (?:have|pay))?$/i;
const COUNT = /^how many (bills|subscriptions|bills and subscriptions)(?: (?:do|have) (?:i|we)(?: have| got| pay(?: for)?)?| am i paying(?: for)?)?$/i;
const SAVE = [/^(?:how much|what)(?: money)? (?:would|will|do|could|can) (?:i|we) save(?: (?:a|per|each|every) (?:month|year))? (?:if (?:i|we) (?:got rid of|get rid of|cancell?(?:ed)?|dropp?(?:ed)?|stopp?(?:ed)?(?: paying(?: for)?)?|quit|ended)|by (?:cancell?ing|dropping|quitting|stopping)|without) (.+)$/i, /^(?:what if|and if|what happens if) (?:i|we) (?:got rid of|get rid of|cancell?(?:ed)?|dropp?(?:ed)?|stopp?(?:ed)? paying(?: for)?|quit) (.+)$/i, /^if (?:i|we) (?:got rid of|get rid of|cancell?(?:ed)?|dropp?(?:ed)?|quit) (.+?),? how much (?:would|will|do|could) (?:i|we) save(?: (?:a|per) (?:month|year))?$/i];
const WHEN_PAID = /^when (?:did (?:i|we) (?:last )?pay|was the last time (?:i|we) paid|have (?:i|we) last paid) (?:for )?(?:my |the |our )?(.+?)(?: last)?$/i;
const FIXED = /^(?:(?:what(?:'s| is| are| do)|how much (?:is|are)|show me|total|tell me) )?(?:my|our) (?:total |monthly |yearly )*(?:fixed|recurring|regular) (?:monthly )?(?:costs?|expenses|payments|bills)(?: come to| (?:a|per|each) (?:month|year)| in total| altogether)*$/i;
const LEFT = /\b(?:left|leftover|left over|remain(?:s|ing)?|spare)\b/i, AFTER = /\bafter (?:i(?:'ve)? (?:pay|paid) |paying )?(?:all )?(?:of )?(?:my |the |our )?(?:monthly )?bills\b/i, EARN = new RegExp(`(?<![\\w.])(${PAID})( ?(?:k|thousand|grand))?(?![\\w%])`, "i");

// ---- what changes ----
const PRICE_NOW = new RegExp(`^(?:my |the |our )?(.+?)${KIND} (?:(?:is|was|costs?|comes? to|came to|came out (?:at|to)|came in at|will be) |(?:just )?(?:came|arrived|is here)(?: in)?,? (?:and )?(?:it's|it is|it was|at|for) )(?:about |around )?(${PAID})(?:,? (?:this (?:month|time|week|year)|now|again|from now on))*$`, "i");
const BY = new RegExp(`^(?:they |netflix )?(?:my |the |our )?(.+?)${KIND}(?: price)? (?:just |has |have )*(went|gone|going|is going|goes|increased|rose|risen|raised|dropped|fell|decreased) ?(up|down)? (?:by )?(?:another )?(?:(${PAID})|(\\d{1,3}(?:\\.\\d+)?) ?(?:%|percent))(?: (?:more|less))?(?: (?:a|per) (?:month|year|week))?$`, "i");
const RAISED = new RegExp(`^(?:they|my landlord|the landlord|the bank) (?:just |have |has )*(raised|increased|lowered|dropped|cut) (?:my |the |our )?(.+?)${KIND} (?:by )?(?:(${PAID})|(\\d{1,3}(?:\\.\\d+)?) ?(?:%|percent))$`, "i");
const MOVE = [new RegExp(`^(?:change|move|set|switch|push|make|update) (?:the )?(?:due )?(?:date|day) (?:of|for|on) (?:my |the |our )?(.+?)${KIND} (?:to|as|on) (.+)$`, "i"), new RegExp(`^(?:change|move|set|switch|push|make|update) (?:my |the |our )?(.+?)${KIND}(?:'s)?(?: due (?:date|day))? (?:to|on|due(?: on)?) (.+)$`, "i"),
  new RegExp(`^(?:my |the |our )?(.+?)${KIND} (?:is|comes|will be) (?:now )?(?:due )?((?:now )?(?:on )?the .+?)(?: (?:now|from now on|instead|not the .+))?$`, "i")];
const RENAME = [/^rename (?:my |the |our )?(.+?)(?: bill| subscription)? (?:to|into|as) (.+)$/i, /^change the name of (?:my |the |our )?(.+?)(?: bill| subscription)? to (.+)$/i];
const AUTOPAY = "(?:auto ?-?pay|automatic payments?|direct debit)", AUTO = [[true, new RegExp(`^(?:put|set|switch|move) (?:my |the |our )?(.+?)${KIND} (?:on|to|up (?:on|for)) ${AUTOPAY}$`, "i")], [true, new RegExp(`^(?:i |we )?(?:just )?(?:set up|turned on|turn on|enabled|have) ${AUTOPAY} (?:for|on) (?:my |the |our )?(.+?)${KIND}$`, "i")], [true, new RegExp(`^(?:my |the |our )?(.+?)${KIND} (?:(?:is|goes) (?:now )?(?:on|by) ${AUTOPAY}(?: now)?|(?:now )?pays itself(?: now)?|is (?:now )?paid automatically(?: now)?)$`, "i")],
  [false, new RegExp(`^(?:take|get) (?:my |the |our )?(.+?)${KIND} off (?:of )?${AUTOPAY}$`, "i")], [false, new RegExp(`^(?:i |we )?(?:just )?(?:turned off|turn off|stopped|cancell?ed) ${AUTOPAY} (?:for|on) (?:my |the |our )?(.+?)${KIND}$`, "i")], [false, new RegExp(`^(?:my |the |our )?(.+?)${KIND} (?:is not|isn't|is no longer) on ${AUTOPAY}(?: any ?more)?$`, "i")]];
const IS_AUTO = new RegExp(`^(?:is|are) (?:my |the |our )?(.+?)${KIND} (?:on ${AUTOPAY}|paid automatically)$`, "i"), WHICH_AUTO = new RegExp(`^(?:which|what)(?: of my)? (?:bills|subscriptions|ones)(?: do i have)? (?:are )?(?:on ${AUTOPAY}|paid automatically|pay themselves)$`, "i");
const JOINED = new RegExp(`^(?:i|we)(?:'ve| have)? (?:just |now )*(?:(?:signed up (?:for|to|with)|subscribed to|joined|started paying(?: for)?) |(?:got|have|bought|started) (?:an? |another |my )?(?:new )?(?=.*\\b(?:subscription|membership)\\b))(?:an? |my |the )?(?:new )?(?:(?:subscription|membership)(?: (?:to|for|with|at|called))?[,:]? )?(.+)$`, "i"), PUT_IN = /^(?:add|track|put in|write down|note|include|enter) (.+)$/i;

// ---- a reminder ----
const RING = [new RegExp(`^remind me(,? (?:the|a|one) day before| on the day| in advance| ahead of time|,? (?:two|three|2|3|a few|a couple of) days before|,? a week before)?(?: (?:when|whenever|before|that|each time|every time))? (.+?)(?: (?:bill|payment|subscription|bills))? (?:is|are|comes?|gets?|is coming)(?: up)? ?(?:due|out|up)?( tomorrow)?$`, "i"), new RegExp(`^remind me(?: about| of) (?:my |the |our |all my )?((?:.+? )?bills?)( (?:the|a|one) day before| in advance| ahead of time| before (?:they are|they're|it is|it's) due| when (?:they are|they're|it is|it's) due)?$`, "i"), /^(?:turn on|set up|give me|i want|add) (?:the )?reminders? (?:for|on|about) (?:my |the |our |all my )?((?:.+? )?bills?)$/i];
const HUSH = /^(?:stop reminding me|don't remind me|do not remind me|no more reminders?|turn off (?:the )?reminders?) (?:about|of|for|when) (?:my |the |our )?(.+?)(?: (?:bill|payment|subscription))?(?: (?:is|are) due)?(?: any ?more)?$/i;

const months = MONTHS.map(name => name.toLowerCase());
/** The day of the turn it is about now, moved to another day of its month, never one that is over. */
function movedTo(bill, spoken, bills, now) {
  const due = takeDue(spoken, now); if (due.first === null || due.rest.replace(/\b(?:now|on|the|due|every|each|month|of|instead)\b|[\s,]/gi, "")) return null;
  const weekly = !rhythmOf(bill.every).months; if (weekly || due.kind === "date") return due.kind === "last" ? null : due.first;
  if (!["day", "last"].includes(due.kind)) return null;
  const want = due.kind === "last" ? 31 : Number(/\d{1,2}/.exec(spoken)?.[0]) || dateOf(due.first).getDate(), at = dateOf(bills.current(bill));
  for (let add = 0; add < 4; add++) { const size = new Date(at.getFullYear(), at.getMonth() + add + 1, 0).getDate(); if (want > size && want !== 31) continue; const day = dayNumber(new Date(at.getFullYear(), at.getMonth() + add, Math.min(want, size), 12)); if (day >= bills.today()) return day; }
  return null;
}
/** The day "by the 15th" or "before Friday" ends on. */
function endOf(said, before, now, bills) {
  const text = said.trim(); if (/^(?:the )?end of (?:the|this) month$/i.test(text)) return bills.month().to; if (/^(?:the )?end of (?:the|this) week$|^the weekend$/i.test(text)) return bills.today() + (7 - now.getDay()) % 7;
  const due = takeDue(/^\d{1,2}$/.test(text) ? `${text}th` : text, now); return due.first === null || due.rest ? null : due.first - (before ? 1 : 0);
}
/** The bills as they stand, without their reminders: "undo" is only for what nobody has changed since. */
const stateOf = ({ list }) => JSON.stringify(list, (key, value) => key === "bell" ? undefined : value);
/** What fits an answer she is waiting for: the day or the price of a new bill, or which one was meant. */
function readFollow(text, plain, lately, bills, now) {
  if (/^(?:undo|undo (?:that|it|this)|take (?:that|it) back|never mind,? undo(?: that)?|that was wrong|bring it back)$/i.test(plain)) return lately.undo && bills.canUndo && lately.state === stateOf(bills) ? { do: "undo" } : null;
  if (lately.wish && plain.length < 50) {
    const among = lately.wish.ids.map(id => bills.find(id)).filter(Boolean), found = meant(plain.replace(/^(?:i mean(?:t)? |it's |just )?(?:the |my )?/i, "").replace(/ one$/i, ""), among);
    if (found.length === 1) return { ...lately.wish, ids: [found[0].id] }; if (lately.wish.do === "paid" && (THOSE.test(plain) || /^all$/i.test(plain))) return { do: "paidall", ids: lately.wish.ids };
  }
  if (lately.form?.name && plain.length < 60) {
    // Everything that was said has to be a day, a price or how often, or it is about something else.
    const rhythm = takeRhythm(plain), due = takeDue(/^\d{1,2}$/.test(plain) && lately.form.cents ? `the ${plain}th` : rhythm.rest, now), price = lately.form.cents ? null : EARN.exec(due.rest), sum = price && centsOf(price[1], bills.home);
    const rest = (price ? due.rest.replace(price[0], " ") : due.rest).replace(/\b(?:it's|it|its|is|due|on|the|and|next|costs?|for|at|about|then)\b|[\s,.]/gi, "");
    if (!rest && !rhythm.odd && (due.first !== null || sum || rhythm.every)) return { do: "add", ...lately.form, ...(due.first !== null && { first: due.first }), ...(sum && { cents: sum.cents, money: sum.money }), ...(rhythm.every && { every: rhythm.every }), follow: true };
  }
  // "Change it to 16", "move it to the 9th", "call it movies": the bill she just spoke of stands in for "it".
  const it = lately.ids?.length === 1 && bills.find(lately.ids[0]), said = it && /^(?:(?:no|actually|sorry|wait),? )*(change|move|set|switch|make|update|rename|call|push) (?:it|that)(?: to| on)? (.{1,60})$/i.exec(plain);
  if (said) {
    const [, verb, rest] = said, rhythm = takeRhythm(rest); if (rhythm.every && !rhythm.odd && !rhythm.rest.replace(/\b(?:instead|now|to)\b|\s/gi, "")) return { do: "every", ids: [it.id], every: rhythm.every };
    if (/^(?:rename|call)$/i.test(verb)) { const name = nameOf(rest.replace(/^(?:to|into|as) /i, "")); return name ? { do: "rename", ids: [it.id], name } : null; }
    const day = movedTo(it, rest, bills, now); if (day !== null) return { do: "move", ids: [it.id], day };
    const sum = new RegExp(`^(?:${PAID})$`, "i").test(rest.replace(/ instead$/i, "")) && centsOf(rest.replace(/ instead$/i, ""), bills.home); if (sum) return { do: "price", ids: [it.id], cents: sum.cents, money: sum.money };
  }
  if (lately.ids?.length === 1 && /^i(?:'ve| have)? (?:just |now )*cancell?ed (?:it|that|that one)$/i.test(plain)) return { do: "remove", ids: lately.ids };
  return null;
}
const PRICED = /[$€£]|\d\.\d\d\b|\d ?(?:dollars?|bucks?|euros?|pounds?|quid|usd|eur|gbp)\b/i, BEFORE_RHYTHM = /(\d[\d,]*) ?(?:\/|(?:an?|per|each|every|twice|once|monthly|weekly|yearly|annually|quarterly|biweekly|fortnightly)\b)/i;
/** What is as likely an appointment as a bill. */
const MEETS = /\b(?:gym|class|lessons?|yoga|course|clean(?:er|ing)|dentist|doctor|therapy|club|school|daycare)\b/i, SAYS_BILL = /\b(?:bill|payment|subscription|membership|due|price)\b/i;
/** BILLS-HOUSE-1: "car insurance 600 every 6 months": what a household pays, noted down without a verb. "My rent is 1200 a month", in passing, is only talk. */
const HOUSE = /^(?:(?:the )?(?:(?:car|auto|home|house|health|life|renters?'?|pet|dental|travel) insurance|rent|mortgage|electric(?:ity)?|water|gas|internet|wi-?fi|phone|cell ?phone|cable|heating|sewer|trash|car|student loan|loan|hoa|storage(?: unit)?|daycare|child ?care|parking)(?: (?:bill|payment|fees?|dues))?),? (?:\$|€|£)?\d/i;
/** A price with how often it comes is a bill also when nobody says "bill": "add Hulu 7.99 a month". */
function readNew(plain, now, home) {
  const put = PUT_IN.exec(plain), joined = put ? null : JOINED.exec(plain), house = !put && !joined && HOUSE.test(plain), body = (put ?? joined)?.[1] ?? (house || KNOWN.test(plain) && !/^(?:i|we|my|our|they|you)\b/i.test(plain) ? plain : ""); if (!body) return null;
  const wish = readBill(joined ? body.replace(/^(?:subscription|membership),? (?:to|for|with|at)? ?/i, "") : body, { now, home, auto: !!joined });
  // "Rent 1200 on the 5th": what a household pays on a day of the month comes every month.
  const monthly = house && wish.every === null && ["day", "last"].includes(wish.kind) && /^[^\d$€£]+[$€£]?\d[\d.,]*(?: ?(?:dollars?|bucks?|euros?|pounds?))?,? (?:due )?(?:on |by |every |each )?(?:the )?(?:\d{1,2}(?:st|nd|rd|th)|last|first|second|third|fifteenth)\b/i.test(body); if (monthly) wish.every = "month";
  if (!wish.name || wish.cents === null || wish.odd || NO_BILL.test(wish.name) || /\b(?:list|calendar|reminder|note|event)\b/i.test(plain)) return null;
  // "Running 5 miles a week" and "stand-up every week at 10" hold no price.
  if (!PRICED.test(body) && !monthly && !(Number(BEFORE_RHYTHM.exec(body)?.[1].replace(/,/g, "")) >= 5 && (put || joined || house))) return null;
  if (!put && !joined && /^(?:max|gym|times|magazine)\b/i.test(wish.name) && !PRICED.test(body)) return null;
  if (wish.every === null && !(joined && /\b(?:subscription|membership)\b/i.test(plain))) return null;
  return wish.name.split(" ").length > (put || joined ? 4 : 3) ? null : { do: "add", ...wish };
}
/** What stands after a bill just spoken of: the next bill, or the right price for one of them. */
function readNext(raw, plain, list, now, home) {
  const body = plain.replace(/^(?:(?:also|another|then|plus|no|nope|sorry|wait|actually|oops)[,.]? )+/i, ""), mended = /^(?:no|nope|sorry|wait|actually|oops)\b/i.test(plain);
  const costs = new RegExp(`^(?:my |the |our )?(.+?)${KIND} (?:is|was|costs?|should be) (?:only |really |actually )?(${PAID})(?: now)?$`, "i").exec(body), [bill, two] = costs ? meant(costs[1], list) : [], sum = bill && !two && centsOf(costs[2], home);
  if (sum && (mended || /\b(?:is|costs?|should be) /i.test(body))) return { do: "price", ids: [bill.id], cents: sum.cents, money: bill.money };
  if (!/^(?:and|also|another|then|plus|add|put in|note|track)\b/i.test(raw) && !HOUSE.test(body) || body.split(" ").length > 12) return null;
  const wish = readBill(body.replace(/^(?:add|put in|note|track) /i, ""), { now, home });
  return wish.name && wish.cents !== null && wish.first !== null && !wish.odd && wish.name.split(" ").length < 4 && !NO_BILL.test(wish.name) && !MEETS.test(wish.name) ? { do: "add", ...wish } : null;
}
/** "I make 4000 a month, what's left after my bills": what comes in, by the year. */
function readLeft(plain, home) {
  if (!LEFT.test(plain) || !AFTER.test(plain)) return null;
  const twice = /\btwice (?:a|per) month\b/i.test(plain), rhythm = takeRhythm(plain.replace(/\bwhat(?:'s| is| do i have)? .*$|\bhow much .*?\bafter .*?bills\b/i, " ")), hit = EARN.exec(plain); if (!hit) return { do: "left", year: null };
  const sum = centsOf(hit[1], home); if (!sum || rhythm.odd) return null; const cents = sum.cents * (hit[2] ? 1000 : 1), every = twice ? 24 : EVERY[rhythm.every ?? (hit[2] && cents >= 1_200_000 ? "year" : "month")].year;
  return { do: "left", year: cents * every, money: sum.money };
}

/** @param bills from createBills(), or null where none are known  @param lately what her last answer was about, if that was one about bills: {ids, form, wish, undo} */
export function parseBillRequest(content, bills = null, now = new Date(), lately = null) {
  const raw = saidFigures(datesHeard(String(content ?? "").trim())); if (!raw || raw.length > 200 || /\n/.test(raw)) return null; content = raw;
  const text = raw.replace(/[‘’]/g, "'").replace(/\s+/g, " ").replace(START, "").replace(END, ""), plain = text.replace(WISH, ""), list = bills?.list ?? [], home = bills?.home ?? "USD", asks = /\?\s*$/.test(raw);
  const follow = lately && bills ? readFollow(text, plain, lately, bills, now) : null; if (follow) return follow;
  // "And internet 60 on the 15th", right after a bill: a name, a price and a day are the next one.
  const next = lately && bills && !asks ? readNext(raw, plain, list, now, home) : null; if (next) return next;
  // These would be half understood by the plain reader.
  if (list.length && first(LATE, plain)) return { do: "late" };
  const known = parsePlain(content, bills, now); if (known) return known;
  const left = readLeft(plain, home); if (left) return left;
  const fresh = asks ? null : readNew(plain, now, home); if (fresh) return fresh;
  if (!list.length) return null;

  const owe = OWE.exec(plain); if (owe) { const said = (owe[1] ?? "").toLowerCase(); return /my bills/i.test(plain) && !/due|pay|open/i.test(plain) && !/week|month|today|tomorrow/.test(said) ? { do: "sum" } : { do: "due", span: said.includes("today") ? "today" : said.includes("tomorrow") ? "tomorrow" : said === "next week" ? "nextweek" : said === "next month" ? "nextmonth" : said === "this week" ? "week" : "month" }; }
  if (first(ALL_PAID, plain) && (asks || /^(?:have|did|are|is)\b/i.test(plain)) && /bill|everything/i.test(plain)) return { do: "allpaid" };
  if (WHICH_PAID.test(plain)) return { do: "whichpaid" };
  const until = UNTIL.exec(plain); if (until) { const to = endOf(until[1], /\bbefore\b/i.test(plain), now, bills); return to !== null && to >= bills.today() ? { do: "until", to } : null; }
  const named = MONTH_NAMED.exec(plain); if (named) { const ahead = (months.indexOf(named[1].toLowerCase()) - now.getMonth() + 12) % 12; return ahead ? { do: "inmonth", ahead } : { do: "due", span: "month" }; }
  const count = COUNT.exec(plain); if (count) return { do: "count", subs: /^subs/i.test(count[1]) };
  const top = TOP.exec(plain), which = top && (/^(?:what|which) (bill|subscription)\b/i.exec(plain)?.[1] ?? top[2]); if (top && (which && !/^one$/i.test(which) || lately)) { const from = /^subs/i.test(which ?? "") ? list.filter(({ auto }) => auto) : list, sorted = [...from].sort((a, b) => aYear(b) - aYear(a)), low = /^(?:small|low|cheap|least)/i.test(top[1]); return sorted.length ? { do: "cost", ids: [(low ? sorted.at(-1) : sorted[0]).id] } : { do: "sum", subs: true }; }
  if (FIXED.test(plain)) return { do: "sum" };
  if (WHICH_AUTO.test(plain)) return { do: "sum", subs: true, list: true };

  const about = (said, act, more) => { const found = meant(said, list); return found.length ? { do: act, ids: found.map(({ id }) => id), ...more } : null; };
  const save = first(SAVE, plain); if (save) { if (/^(?:all )?(?:of )?(?:my |the )?subscriptions$/i.test(save[1])) { const ids = list.filter(({ auto }) => auto).map(({ id }) => id); return ids.length ? { do: "save", ids } : null; } const ids = several(save[1], list), [one, two] = meant(save[1].replace(/^(?:my |the )/i, ""), list); return ids.length ? { do: "save", ids } : one && !two ? { do: "save", ids: [one.id] } : null; }
  const when = WHEN_PAID.exec(plain); if (when) return about(when[1], "whenpaid");
  const is = IS_AUTO.exec(plain); if (is) return about(is[1], "isauto");
  if (asks) return null;

  for (const [on, form] of AUTO) { const hit = form.exec(plain); if (hit) return about(hit[1], "auto", { on }); }
  const hush = HUSH.exec(plain); if (hush) { const wish = /^bills?$/i.test(hush[1]) ? { do: "hush", ids: list.map(({ id }) => id) } : about(hush[1], "hush"), ids = wish?.ids.filter(id => bills.find(id).bell) ?? []; return ids.length ? { ...wish, ids } : null; }
  const ring = first(RING, plain); if (ring && !/\bat \d|\bo'clock\b|\d ?(?:am|pm)\b/i.test(plain)) {
    const say = ring[0], what = (ring.length > 3 ? ring[2] : ring[1]).replace(/^(?:(?:all (?:of )?)?(?:my|the|our)|all)(?: |$)/i, "") || "bills", far = /\b(?:two|three|2|3|few|couple of) days before|a week before/i.test(say), early = far || /before|advance|ahead|tomorrow/i.test(say) ? 1 : 0;
    if (/^bills?$/i.test(what)) return { do: "ring", ids: list.filter(({ auto }) => !auto).map(({ id }) => id), early, far, every: true }; if (/\b(?:due|bill)/i.test(say)) return about(what, "ring", { early, far });
  }
  const paid = readPaid(plain, list, lately); if (paid) return paid;
  // "Netflix is yearly now", "I pay the gym every month now": how often, and nothing else.
  const often = !asks && takeRhythm(plain); if (often?.every && !often.odd && !/\d/.test(often.rest)) { const hit = /^(?:change |make |set |switch )?(?:(?:i|we) pay (?:for )?)?(?:my |the |our )?(.+?)(?: bill| subscription| payment)?(?: (?:is|are|gets?|goes|comes|to|'s))?(?: (?:now|billed|paid|charged|due|to))*(?: now| instead)?$/i.exec(often.rest), found = hit ? meant(hit[1].replace(/'s$/, ""), list) : []; if (found.length === 1) return { do: "every", ids: [found[0].id], every: often.every }; }
  const rename = first(RENAME, plain); if (rename) { const found = meant(rename[1], list), name = nameOf(rename[2]); return found.length === 1 && name ? { do: "rename", ids: [found[0].id], name } : null; }
  const by = BY.exec(plain), raised = by ? null : RAISED.exec(plain); if (by || raised) {
    const [name, sum, part, down] = by ? [by[1], by[4], by[5], /down|dropped|fell|decreased/i.test(`${by[2]} ${by[3] ?? ""}`)] : [raised[2], raised[3], raised[4], /lowered|dropped|cut/i.test(raised[1])], [bill, two] = meant(name, list); if (!bill || two || part && !SAYS_BILL.test(plain) && !/\b(?:rent|insurance|mortgage)\b/i.test(bill.name)) return null;
    const step = part ? Math.round(bill.cents * Number(part) / 100) : centsOf(sum, home)?.cents ?? 0, cents = bill.cents + (down ? -step : step); return step > 0 && cents > 0 ? { do: "price", ids: [bill.id], cents, money: bill.money } : null;
  }
  for (const form of MOVE) { const hit = form.exec(plain), [bill, two] = hit ? meant(hit[1].replace(/ due$/i, ""), list) : []; if (!bill || two || MEETS.test(bill.name) && !SAYS_BILL.test(plain)) continue; const day = movedTo(bill, hit[2], bills, now); if (day !== null) return { do: "move", ids: [bill.id], day }; }
  const price = PRICE_NOW.exec(plain); if (price) { const [bill, two] = meant(price[1], list), sum = centsOf(price[2], home); if (bill && !two && sum && (SAYS_BILL.test(plain) || /\b(?:now|again|this (?:month|time|week|year)|from now on)$/i.test(plain) || KNOWN.test(bill.name) || !/\bwas\b/i.test(plain) && /\b(?:rent|mortgage|electricity|water|gas|insurance)\b/i.test(bill.name))) return { do: "price", ids: [bill.id], cents: sum.cents, money: sum.money }; }
  // Nothing here pays or cancels, and she says so instead of leaving it to her model.
  const pay = /^(?:go ahead and )?pay (?:off )?(?:my |the |our )?(.+?)(?: (?:for me|now|today))*$/i.exec(plain); if (pay) return about(pay[1], "cantpay");
  const cancel = /^cancel (?:my |the |our )?(.+?)(?: for me)?$/i.exec(plain); const wish = cancel && !/subscription|membership/i.test(plain) ? about(cancel[1], "cantcancel") : null; return wish?.ids.every(id => bills.find(id).auto && !MEETS.test(bills.find(id).name)) ? wish : null;
}

/**
 * Does what was said. @param ring(bill, early) sets or takes away its reminder and tells what went wrong, or null
 * @param real answerRealBill() of bills-real.mjs, asked first
 * @returns {{text, open, form, id, lately}} `lately` is what the next sentence may be about
 */
export function answerBill(wish, bills, { words, listed = names => names.join(", "), locale, ring = () => null, real = null } = {}) {
  const ways = { words, listed, locale }, before = stateOf(bills), told = real?.(wish, bills, ways) ?? answerMore(wish, bills, { ...ways, ring }) ?? answerPlain(wish, bills, ways);
  const many = wish.ids?.length > 1, asked = many && told.open && !["paidall", "ring", "hush", "save"].includes(wish.do);
  const ids = told.ids ?? (asked ? [] : (wish.ids ?? (told.id ? [told.id] : [])).filter(id => bills.find(id)));
  return { ...told, lately: { ids, ...(told.howmany && { howmany: told.howmany }), ...(told.payday && { payday: true }), ...(told.part && { part: told.part }), ...(asked && { wish }), ...(told.form?.name && !bills.list.some(({ name }) => name === told.form.name) && { form: told.form }), undo: wish.do !== "undo" && before !== stateOf(bills), state: stateOf(bills) } };
}
function answerMore(wish, bills, { words = text => text, listed, locale, ring }) {
  const { often, some, price, sum, cost, costAt, date, which } = tellers(bills, { words, listed, locale }), today = bills.today(), plain = more => answerPlain({ ...wish, ...more }, bills, { words, listed, locale });
  const names = ids => listed(ids.map(id => bills.find(id).name)), rowText = rows => some(rows.map(({ bill, day, late }) => `${bill.name}, ${costAt(bill, day)}, ${late ? words("late") : date(day)}`)), ids = rows => [...new Set(rows.map(({ bill }) => bill.id))];
  if (wish.do === "undo") { bills.undo(); return { open: false, text: "I took that back. Your bills are as they were before." }; }
  // Its rows are what "I paid them all" is about.
  if (wish.do === "due" && bills.list.length && wish.span !== "next") { const said = plain(), week = today - (dateOf(today).getDay() + 6) % 7, month = bills.month(wish.span === "nextmonth" ? 1 : 0), [from, to] = { today: [today, today], tomorrow: [today + 1, today + 1], week: [today, week + 6], nextweek: [week + 7, week + 13], month: [today, month.to], nextmonth: [month.from, month.to], soon: [today, today + 30] }[wish.span]; return { ...said, ids: ids(bills.between(from, to, { late: from === today }).filter(({ paid, bill }) => !paid && !bill.auto)) }; }
  if (!bills.list.length) return null;
  if (wish.do === "due" || wish.do === "add" && !wish.follow) return null;
  if (wish.do === "add") { const { follow, ...rest } = wish; return answerPlain({ do: "add", ...rest }, bills, { words, listed, locale }); }
  const late = () => bills.list.filter(bill => !bill.auto && bills.current(bill) < today).map(bill => ({ bill, day: bills.current(bill), money: bill.money, cents: openOn(bill, bills.current(bill)) }));
  if (wish.do === "late") { const rows = late(); return { open: false, ids: ids(rows), text: rows.length ? `Late, ${sum(addUp(rows))}: ${rowText(rows)}.` : "None of your bills is late." }; }
  if (wish.do === "allpaid") { const rows = bills.between(today, bills.month().to, { late: true }).filter(({ paid, bill }) => !paid && !bill.auto); return { open: false, ids: ids(rows), text: rows.length ? `Still to pay this month, ${sum(addUp(rows))}: ${rowText(rows)}.` : "Yes, everything for this month is paid." }; }
  if (wish.do === "whichpaid") { const { rows } = bills.month(), done = rows.filter(({ paid }) => paid); return { open: false, text: done.length ? `Paid this month, ${sum(addUp(done))}: ${rowText(done)}.` : "No bill is marked as paid this month." }; }
  if (wish.do === "until") { const rows = bills.between(today, wish.to, { late: true }).filter(({ paid }) => !paid); return { open: false, ids: ids(rows.filter(({ bill }) => !bill.auto)), text: rows.length ? `Due until ${date(wish.to)}, ${sum(addUp(rows))}: ${rowText(rows)}.` : `Nothing is due until ${date(wish.to)}.` }; }
  if (wish.do === "inmonth") { const { from, rows } = bills.month(wish.ahead), name = dateOf(from).toLocaleDateString(locale, { month: "long" }), open = rows.filter(({ paid }) => !paid); return { open: false, text: open.length ? `Due in ${name}, ${sum(addUp(open))}: ${rowText(open)}.` : `Nothing is due in ${name}.` }; }
  if (wish.do === "count") { const list = wish.subs ? bills.list.filter(({ auto }) => auto) : bills.list, n = list.length; if (!n) return plain({ do: "sum" }); return { ...plain({ do: "sum" }), text: `${wish.subs ? n === 1 ? "You have 1 subscription." : `You have ${n} subscriptions.` : n === 1 ? "You have 1 bill." : `You have ${n} bills.`} ${plain({ do: "sum" }).text}` }; }
  if (wish.do === "left") {
    if (wish.year === null) return { open: false, text: `${plain({ do: "sum" }).text} Tell me what you make a month, and I work out what is left.` };
    const all = addUp(bills.list.map(bill => ({ money: bill.money, cents: aYear(bill) }))), [{ money, cents }] = all; if (all.length > 1) return plain({ do: "sum" });
    const year = wish.year - cents, month = Math.round(year / 12); return { open: false, text: year >= 0 ? `After your bills ${price(month, money)} a month is left, ${price(year, money)} a year.` : `Your bills are ${price(-month, money)} a month more than that, ${price(-year, money)} a year.` };
  }
  if (wish.do === "save") { const list = wish.ids.map(bills.find); return { open: false, text: `Without ${names(wish.ids)} you pay ${sum(addUp(list.map(bill => ({ money: bill.money, cents: aMonth(bill) }))))} less a month, ${sum(addUp(list.map(bill => ({ money: bill.money, cents: aYear(bill) }))))} less a year.` }; }
  if (wish.do === "paidall") {
    const end = bills.month().to, chosen = (wish.ids ?? bills.list.filter(bill => bills.current(bill) <= end).map(({ id }) => id)).filter(id => { const bill = bills.find(id); return bill && !bill.auto && (!wish.ids || bills.current(bill) <= today + 240 / rhythmOf(bill.every).year); });
    if (!chosen.length) return { open: false, text: "All of that is marked as paid already." }; const rows = chosen.map(bills.find); bills.markAll(chosen); return { open: false, ids: chosen, text: `Marked as paid, ${sum(addUp(rows))}: ${names(chosen)}. Say “undo that” if one is wrong.` };
  }
  if (wish.do === "ring") {
    if (!wish.ids.length) return { open: false, text: "Your bills pay themselves, so there is nothing to remind you of." }; if (wish.ids.length > 1 && !wish.every) return which(wish.ids);
    for (const id of wish.ids) { const wrong = ring(bills.find(id), wish.early); if (wrong) return { open: false, text: wrong }; }
    return { open: false, text: `${wish.far ? "The day before is the earliest I can do. " : ""}${wish.early ? "I remind you at 9 in the morning, the day before it is due" : "I remind you at 9 in the morning on the day it is due"}: ${names(wish.ids)}.` };
  }
  if (wish.do === "hush") { for (const id of wish.ids) ring(bills.find(id), null); return { open: false, text: `No reminder any more: ${names(wish.ids)}.` }; }
  if (!["rename", "move", "every", "auto", "isauto", "whenpaid", "cantpay", "cantcancel"].includes(wish.do)) return null;
  if (wish.ids.length > 1) return which(wish.ids);
  const bill = bills.find(wish.ids[0]), { name } = bill, next = () => date(bills.current(bills.find(bill.id)));
  if (wish.do === "rename") return { open: false, text: bills.change(bill.id, { name: wish.name }) ? `${name} is called ${wish.name} now.` : "You have a bill with this name already." };
  if (wish.do === "every") { if (bill.every === wish.every) return { open: false, text: `${name} is written down that way already: ${cost(bill)}, ${often(bill)}.` }; bills.change(bill.id, { every: wish.every }); const now = bills.find(bill.id); return { open: false, text: `Changed: ${name}, ${cost(now)}, ${often(now)}. Next on ${next()}. If the price is another one now, tell me.` }; }
  if (wish.do === "move") { bills.change(bill.id, { first: wish.day }); return { open: false, text: `Changed: ${name}, ${cost(bill)}. Next on ${next()}.` }; }
  if (wish.do === "auto" && bill.auto !== wish.on) bills.change(bill.id, { auto: wish.on });
  if (wish.do === "auto" || wish.do === "isauto") return { open: false, text: bills.find(bill.id).auto ? `${name} pays itself, next on ${next()}.` : `You pay this one yourself: ${name}. Next on ${next()}.` };
  if (wish.do === "whenpaid") { const last = bill.paid.at(-1); return bill.auto || last === undefined ? plain({ do: "did" }) : { open: false, text: `The last one marked as paid was due on ${date(last)}: ${name}, ${cost(bill)}.` }; }
  if (wish.do === "cantpay") return { open: false, text: bill.auto ? `${name} pays itself, next on ${next()}.` : `I can't pay anything for you. Say “I paid it” when it is done: ${name}, ${cost(bill)}, due on ${next()}.` };
  return { open: false, text: `I can't cancel this for you: ${name}. Say “I cancelled it” when it is done, and it leaves your bills.` };
}
