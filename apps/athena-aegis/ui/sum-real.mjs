/**
 * SUM-REAL-1: the next sentence after a sum, as people really say it.
 *
 * "My bill is 64.50, how much should I tip", "make it 25 percent", "how much
 * does each person pay". "How long is it from 8:45 to 5:15", "minus a half hour
 * lunch", "times 5", "at 18 dollars an hour". Each of these went to the small
 * model, which works figures out in its head and gets them wrong.
 *
 * The messages before are read again from the oldest on, each one adding to what
 * is known (`state`). Nothing is kept anywhere. Where the app knows the answer
 * under another wording, that wording is asked (`base`), so one reader answers
 * for both. Pure words, no DOM.
 */
import { kept } from "./kept-pattern.mjs";
import { tidySum as tidied } from "./daily-sums.mjs";
import { cashIn, cents, signOf } from "./money-read.mjs";
import { tableSum } from "./sum-tables.mjs";

const D = "(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?|\\.\\d+)", N = `[$€£]?${D}`, PC = "(\\d{1,2}(?:\\.\\d+)?)%", num = text => Number(String(text).replaceAll(",", ""));
const whole = words => kept(`^(?:${words})$`), neat = (value, places = 2) => value.toLocaleString("en-US", { maximumFractionDigits: places }), many = (n, word) => `${neat(n)} ${word}${n === 1 ? "" : "s"}`;
/** As the other sums tidy it, and "whats", "im" and "an hour" in one shape. */
const tidySum = text => tidied(String(text ?? "").replace(/\b(what|that|how|there|it|who|when)s\b/gi, "$1's").replace(/\bim\b/gi, "I'm").replace(/\bive\b/gi, "I've"));
const money = (state, value, plain = false) => cashIn(state.sign)(value, plain), even = value => Number.isInteger(value);
const lasting = all => { const h = Math.floor(all / 60), m = Math.round(all % 60); return [h && many(h, "hour"), m && many(m, "minute")].filter(Boolean).join(" ") || "no time"; };
const AGAIN = "(?:(?:what about|how about|what if|and if|and|or|if|but|make (?:it|that)|try|with|at|say|for|i|we|it's|it is|do|tip|change it to|let's (?:do|say)) )*", THAT = "(?:that|it|this)", IS = "(?:(?:'s| is| would be| will be| comes? to| was)? ?)";
const PER = { day: 365, week: 52, month: 12, year: 1, "two weeks": 26, "other week": 26 };

// ---- A bill and its tip -----------------------------------------------------------------
const BILL = "(?:my |the |our )?(?:bill|check|tab|total|dinner|lunch|breakfast|brunch|meal|food|haircut|cab|taxi|uber|ride|pizza|order)";
const an = rate => (/^(?:8|11(?!\d)|18(?!\d))/.test(neat(rate)) ? "An" : "A");
function tipped(state) {
  const tip = cents(state.bill * state.rate / 100), all = cents(state.bill + tip), cash = value => money(state, value);
  const each = state.people > 1 ? ` Split between ${state.people}, that is **${cash(Math.ceil(Number((all / state.people * 100).toFixed(4))) / 100)} each**.` : "";
  return { tip, all, words: `${an(state.rate)} ${neat(state.rate)}% tip on ${cash(state.bill)} is **${cash(tip)}**, so ${cash(all)} in all.${each}` };
}
const bill = {
  start(said) {
    let m = whole(`(?:so |if )?${BILL}(?:'s| is| was| came to| comes to| came out to) ${N}(?:,? (?:and |so )?(?:(?:how much|what)(?:'s| is| should| do| would| can)?(?: (?:i|we|the|an? (?:good|fair|decent|normal|nice|proper|usual|right)))?(?: (?:tip|to tip|leave|give|right tip))(?: for a tip| as a tip| them| her| him)?))?`).exec(said)
      ?? whole(`(?:how much|what)(?: should| do| would| can)? (?:i|we) (?:tip|leave|give)(?: (?:for a tip|as a tip|them|her|him))?(?: (?:on|for))?(?: an?)? ${N}(?: ${BILL}| meal| order)?`).exec(said);
    if (m) { const state = { bill: num(m[1]), rate: 20, people: 0 }; if (!(state.bill >= 2 && state.bill < 20000)) return null; const low = cents(state.bill * .15); state.sign = signOf(said); return { ...state, answer: /tip|leave|give/.test(said) ? `${tipped(state).words} 15% would be ${money(state, low)}. In the US 18 to 20% is usual in a restaurant.` : "" }; }
    const six = /\b(\d{1,2}) (?:of us|people|friends|ways)\b/.exec(said), cost = new RegExp(`\\b(?:bill|check|tab|total|dinner|lunch|meal) (?:is|was|came to|comes to|of) ${N}\\b`).exec(said), pct = /(\d{1,2}(?:\.\d+)?)%(?: tip)?/.exec(said); if (six && cost && said.length < 110) return { sign: signOf(said), bill: num(cost[1]), rate: pct ? num(pct[1]) : 20, people: num(six[1]) };
    m = whole(`(?:so |if )?(?:i'm|we're|i am|we are) (?:splitting|sharing|paying) (?:an? |the )?${N}(?: (?:dinner|lunch|breakfast|bill|check|tab|meal|cab|ride))?(?: (?:with|between|among) (?:my |me and )?(\\d{1,2}) ?(friends|others|people|of us|buddies|coworkers)?)?(?:,? how much(?: is (?:that|it))?(?: (?:each|a person|per person))?(?: (?:with|including) (?:a |the )?(?:${PC} )?tip)?)?`).exec(said);
    if (m && m[2]) { const tip = m[4] || /tip/.test(said), people = num(m[2]) + (/people|of us/.test(m[3] ?? "") && !/me and/.test(said) ? 0 : 1), state = { sign: signOf(said), bill: num(m[1]), rate: m[4] ? num(m[4]) : tip ? 20 : 0, people }; return people > 30 ? null : { ...state, answer: tip ? `${tipped(state).words} I count you in, so ${people} people.` : `**${money(state, Math.ceil(state.bill / people * 100 - 1e-6) / 100)} each** for ${people} people, you included. With a 20% tip it is ${money(state, Math.ceil(state.bill * 1.2 / people * 100 - 1e-6) / 100)} each.` }; }
    m = whole(`(?:how much|what)(?:'s| is| should| do)?(?: (?:i|we|the|a good))?(?: tip)?(?: (?:for|on))+ (?:an? )?${N} (?:pizza |food |grocery |doordash |uber eats )?(delivery|haircut|cab|taxi|uber|ride|massage|dinner|lunch|meal|order|pizza)s?(?: delivery)?`).exec(said);
    if (m && /tip/.test(said)) { const state = { sign: signOf(said), bill: num(m[1]), rate: 20, people: 0 }, door = /deliver/.test(said); if (!(state.bill >= 2 && state.bill < 5000)) return null; return { ...state, answer: `${tipped(state).words} 15% would be ${money(state, cents(state.bill * .15))}.${door && state.bill < 34 ? " On a small order many people give the driver at least $5." : ""}` }; }
    m = whole(`(?:what(?:'s| is)? |how much is )?(?:an? )?${PC}(?: tip)? (?:of|on|for) (?:an? )?${N}(?: bill| check| tab)?`).exec(said); if (m) return { sign: signOf(said), bare: !/tip|bill|check|tab|\$/.test(said), bill: num(m[2]), rate: num(m[1]), people: 0 };
    return null;
  },
  next(said, state) {
    let m; const cash = value => money(state, value), again = state => ({ ...state, answer: tipped(state).words });
    if ((m = whole(`${AGAIN}${PC}(?: tip)?(?: instead)?`).exec(said))) return again({ ...state, rate: num(m[1]) });
    // "And 20", after 15% of 80: the app answers 15% of 20. After a tip, 25 can only be the percent.
    if ((m = /^(?:(?:and|what about|make (?:it|that)|what if it's) )*for (\d{1,2})$/.exec(said)) && num(m[1]) > 1) return again({ ...state, people: num(m[1]) });
    if ((m = whole(`${AGAIN}(\\d{1,2}(?:\\.5)?)`).exec(said) ?? (state.bare && whole(`${AGAIN}(\\d{1,6}(?:\\.\\d+)?)`).exec(said)))) return state.bare ? { ...state, bill: num(m[1]) } : num(m[1]) >= 8 && num(m[1]) <= 40 && num(m[1]) !== state.rate ? again({ ...state, rate: num(m[1]) }) : null;
    if ((m = whole(`(?:(?:and |now |then |can (?:we|you) )*(?:split|divide|share)(?: (?:that|it|this|the bill|the total))?(?: up)?(?: (?:between|among|by|with|for))?(?: the)?|(?:just |only |and )*between(?: the)?(?= \\d+ of us)|${AGAIN}(?:there (?:are|were) |we (?:are|were) |there's |we're )?) ?(\\d{1,2})(?: ?(?:ways?|people|persons?|of us|friends|guys))?(?:,? how much(?: is (?:that|it))?(?: each| per person)?)?`).exec(said)) && /split|divide|share|ways?$|people|person|of us|friends|guys/.test(said) && num(m[1]) > 1) return again({ ...state, people: num(m[1]) });
    if (/^(?:so )?(?:what(?:'s| is| would be)|how much (?:is|would))?(?: ?(?:the|my))? ?(?:total|whole thing|grand total|all together|altogether|in all|total (?:bill|then|with (?:the )?tip))(?: be| come to)?$|^(?:so )?(?:how much|what) (?:do|should) (?:i|we) (?:pay|owe)(?: in all| altogether| in total)?$/.test(said)) return { ...state, answer: state.bare ? `${cash(state.bill)} and ${neat(state.rate)}% more is **${cash(tipped(state).all)}**. The ${neat(state.rate)}% is ${cash(tipped(state).tip)}.` : tipped(state).words };
    if (/^(?:so |and )?(?:how much|what)(?:'s| is| does| do| would| will| should)? ?(?:that |it )?(?:does )?(?:each|every(?:one|body)?|per|a|one|we each|we all)? ?(?:person|of us|one|head)?(?: (?:each|pay|owe|put in|chip in|have to pay))*$/.test(said) && /each|every|per|person|head/.test(said)) return state.people > 1 ? again(state) : { ...state, answer: `How many of you are there? The whole bill with a ${neat(state.rate)}% tip is ${cash(tipped(state).all)}.` };
    if (/^(?:so |and )?(?:how much|what)(?:'s| is| was| should be)? (?:just )?(?:the|my) tip(?: alone| then)?$/.test(said)) return again(state);
    if ((m = /^(?:can you |just |ok |and |then )*round(?: (?:it|that|the total|them))?(?: (up|down))?(?: to (?:the )?(?:nearest |next |even )?(?:dollar|\$?\d+))?$/.exec(said))) {
      const { all } = tipped(state), share = state.people > 1 ? all / state.people : all, flat = m[1] === "down" ? Math.floor(share) : m[1] ? Math.ceil(share - 1e-9) : Math.round(share), sum = state.people > 1 ? flat * state.people : flat, tip = cents(sum - state.bill);
      if (tip < 0) return null; return { ...state, answer: `**${cash(flat)}${state.people > 1 ? " each" : ""}**${state.people > 1 ? `, ${cash(sum)} together` : ""}. That makes ${state.bare ? "it" : "the tip"} ${cash(tip)}, which is ${neat(tip / state.bill * 100, 1)}%.` };
    }
    return null;
  },
};

// ---- Money that runs out --------------------------------------------------------------------
const TERM = "(day|week|month)";
function runsOut({ sign, have, each, unit }) {
  const cash = value => cashIn(sign)(value, even(value)), times = have / each, full = Math.floor(times + 1e-9), rest = cents(have - full * each);
  return `**${full >= 1 ? many(full, unit) : `Less than a ${unit}`}**${rest && full ? `, with ${cash(rest)} left over` : ""}. That is ${cash(have)} at ${cash(each)} a ${unit}${unit === "day" && full > 13 ? `, so about ${many(Math.round(full / 7), "week")}` : unit === "month" && full > 23 ? `, so about ${neat(full / 12, 1)} years` : ""}.`;
}
const purse = {
  start(said) {
    const m = whole(`(?:if )?(?:i|we)(?: only|'ve| have got)?(?: have| got)? ${N}(?: left| saved| in the bank| to last me)?,? (?:and |if |but )*(?:i |we )?(?:spend|use|pay|need|take out|withdraw|go through)(?: about)? ${N} (?:a|per|each|every) ${TERM},? (?:how (?:many (?:days|weeks|months)|long)(?: will| can| does| would)?(?: (?:that|it|the money|this))?(?: last| go)?(?: me| us)?(?: for)?|when (?:will|do) (?:i|we) run out)`).exec(said)
      ?? whole(`how (?:long|many (?:days|weeks|months)) (?:will|would|can|does|do) ${N} last(?: me| us)?(?: if (?:i|we) (?:spend|use|take out|need)| at) ${N} (?:a|per|each|every) ${TERM}`).exec(said);
    if (!m || !num(m[2])) return null; const state = { sign: signOf(said), have: num(m[1]), each: num(m[2]), unit: m[3] }; return { ...state, answer: runsOut(state) };
  },
  next(said, state) {
    let m; const cash = value => cashIn(state.sign)(value, even(value));
    if ((m = whole(`${AGAIN}(?:only |just )?(?:spend |spent |use )?(?:only |just )?${N}(?: (?:a|per|each|every) ${TERM})?(?: instead)?`).exec(said)) && num(m[1]) && num(m[1]) < state.have) { const next = { ...state, each: num(m[1]), unit: m[2] ?? state.unit }; return { ...next, answer: runsOut(next) }; }
    if ((m = whole(`(?:and |so )?how much (?:will|would|do|does|is)?(?: ?(?:i|we|that|there))?(?: will| would)?(?: (?:have|be|leave(?: me)?|got))?(?: left)?(?: over)? after (?:an? )?(\\d{1,3}) ?${TERM}s?`).exec(said)) && m[2] === state.unit) { const left = cents(state.have - num(m[1]) * state.each); return { ...state, answer: left < 0 ? `Nothing. It is gone ${state.have / state.each >= 1 ? `after ${many(Math.floor(state.have / state.each), state.unit)}` : "before that"}.` : `**${cash(left)}**. ${many(num(m[1]), state.unit)} at ${cash(state.each)} is ${cash(num(m[1]) * state.each)}, out of ${cash(state.have)}.` }; }
    return null;
  },
};

// ---- What somebody earns ----------------------------------------------------------------------
// One person, no children, the plain deduction. IRS, "tax inflation adjustments for tax year 2027", and SSA, wage base 2027: read 2027-01-02.
const PLAIN = 16600, STEPS = [[0, .1], [12800, .12], [52025, .22], [109125, .24], [208325, .32], [264550, .35], [661375, .37]], BASE = 192300;
/** Federal income tax, and Social Security with Medicare, on a year's pay. */
export function federal(year) {
  const taxed = Math.max(0, year - PLAIN), income = STEPS.reduce((sum, [from, rate], i) => sum + Math.max(0, Math.min(taxed, STEPS[i + 1]?.[0] ?? Infinity) - from) * rate, 0);
  return { income, pay: Math.min(year, BASE) * .062 + year * .0145 + Math.max(0, year - 200000) * .009 };
}
const ten = value => Math.round(value / 10) * 10;
function afterTax(state) {
  const { income, pay } = federal(state.year), left = state.year - income - pay, cash = value => `$${Math.round(value).toLocaleString("en-US")}`;
  return `About **${cash(ten(left))} a year**, or ${cash(ten(left / 12))} a month. From ${cash(state.year)} that takes off about ${cash(ten(income))} federal income tax and ${cash(ten(pay))} for Social Security and Medicare, for one person with no children in 2027.\n\nMost states take some too, and health insurance or a 401(k) comes off your paycheck as well.`;
}
const wage = {
  start(said) {
    const TAIL = "(?:,? (?:how much|what)(?:'s| is| do i| does| would)?(?: (?:that|it))?(?: (?:that|it|i))?(?: (?:make|be|come to|take home|bring home))?(?: (?:a|per|in a) (?:year|month|week))?)?", TAX = "(,? (?:before|after) tax(?:es)?|,? what(?:'s| is| do i)(?: my)? take ?home(?: pay)?|,? how much (?:do i|will i|would i) (?:take|bring) home(?: after tax(?:es)?)?)?", LEAD = "(?:(?:what about|how about|what if|if|and) )*(?:(?:i|we) (?:make|made|earn|get paid|got|get|am making)|how much is|what(?:'s| is)|(?:my )?(?:pay|salary|wage) is)?";
    let m = whole(`${LEAD} ?(?:about )?${N} (?:an|per|1) hour(?:,? (?:at |for )?(\\d{1,2}(?:\\.\\d+)?) hours a week)?${TAX}${TAIL}${TAX}(?: (?:each|a|per) (?:month|week|year|paycheck))?`).exec(said), year = 0, hour = 0, week = 40;
    const part = whole(`(?:if )?(?:i )?(?:make|earn|get|get paid) ${N} (?:an|per|1) hour,? (?:and |but )?(?:i )?(?:work|working|for)(?: about)? (\\d{1,2}(?:\\.\\d+)?) hours (?:a|per|each) week(?:,? (?:so )?(?:how much|what)(?:'s| is| will| would| do| does)?(?: (?:my|i|that|the|it))?(?: (?:paycheck|pay|check|make|get|weekly pay|be|is|come to|look like|earn|bring home))*)?`).exec(said);
    if (part && num(part[2]) <= 40) { const pay = num(part[1]), all = num(part[2]), sum = pay * all; return { sign: "$", hour: pay, week: all, year: sum * 52, answer: `**${money({ sign: "$" }, cents(sum))} a week** before tax, from ${neat(all)} hours at ${money({ sign: "$" }, pay)}. Paid every two weeks that is ${money({ sign: "$" }, cents(sum * 2))}, and about ${money({ sign: "$" }, Math.round(sum * 52 / 12), true)} a month.` }; }
    const over = whole(`(?:if )?(?:i )?(?:work|worked|working) (\\d{2}(?:\\.\\d+)?) hours(?: a week| this week)?,? (?:at|for|and (?:make|get|earn)) ${N} (?:an|per|1) hour(?:,? (?:how much|what)(?:'s| is| do i| will i| would i)?(?: (?:that|it))?(?: (?:make|get|be|earn|get paid))?)?,? (?:with|including|plus|and)(?: the)? (?:overtime|time and a half)(?: (?:pay|how much(?: is that)?))?`).exec(said);
    if (over && num(over[1]) <= 100) { const all = num(over[1]), pay = num(over[2]), more = Math.max(0, all - 40), sum = Math.min(all, 40) * pay + more * pay * 1.5, cash = value => money({ sign: signOf(said) }, value); return { sign: "$", hour: pay, week: all, year: sum * 52, answer: more ? `**${cash(sum)}** for the week, before tax. ${cash(40 * pay)} for the first 40 hours and ${cash(more * pay * 1.5)} for ${many(more, "hour")} of overtime at ${cash(pay * 1.5)}.` : `**${cash(sum)}** before tax. Overtime starts after 40 hours in a week, so there is none in ${neat(all)}.` }; }
    if (m) { hour = num(m[1]); week = m[2] ? num(m[2]) : 40; year = hour * week * 52; if (hour < 5 || hour > 400) return null; }
    else {
      m = whole(`${LEAD} ?(?:about )?${N} (?:a|per) (year|month|week)${TAX}${TAIL}${TAX}(?: (?:each|a|per) (?:month|week|year|paycheck))?`).exec(said) ?? whole(`(?:what(?:'s| is)(?: my| the)? take ?home(?: pay)?|how much (?:do|will|would) i (?:take|bring) home)(?: on| of| from| if i make) ${N}(?: a (year|month|week))?`).exec(said);
      if (!m && (m = whole(`${LEAD} ?${N}(?: (?:salary|income))?${TAX}(?: (?:each|a|per) (?:month|week|year|paycheck))?`).exec(said)) && !/tax|home/.test(m[2] ?? "")) return null; if (!m) return null;
      const unit = /^(?:year|month|week)$/.test(m[2] ?? "") ? m[2] : "year"; year = num(m[1]) * PER[unit];
    }
    // "I earn 50k a year after tax, how much a month" has the tax off already.
    if (/after tax\w*,? (?:how much|what).* (?:a|per) \w+$/.test(said)) return null;
    if (signOf(said) !== "$" || !(year >= 5000 && year < 5e6)) return null; const state = { sign: "$", hour, week, year };
    return { ...state, answer: /after tax|take ?home|bring home/.test(said) ? afterTax(state) : !hour && /week|month/.test(m[2] ?? "") && /a year$/.test(said) ? `**$${Math.round(year).toLocaleString("en-US")} a year** before tax, from ${m[2] === "week" ? "52 weeks" : "12 months"}. That is about ${money(state, cents(year / 2080))} an hour for 40 hours a week.` : "" };
  },
  next(said, state) {
    let m; const cash = value => `$${Math.round(value).toLocaleString("en-US")}`, LEFT = "(?:(?:(?:and|so|but) )*(?:how much|what)(?:'s| is| would| will| do| does| about)?(?: (?:that|it|i))?(?: (?:be|left|take home|bring home|come to))* )?";
    if (/^(?:(?:is|was) (?:that|it) )?before or after (?:tax|taxes)$|^(?:is|was) (?:that|it) (?:before|after) tax(?:es)?$/.test(said)) return { ...state, answer: `That is before tax. ${afterTax(state).replace(/^About/, "After tax it is about")}` };
    if (/^(?:(?:and|so|but|how much|what|is|'s|that|it|what about|would|be|do i|will i|have|left) ?)*(?:after|with|minus|less) (?:the )?tax(?:es)?(?: (?:are )?taken out)?$|^(?:so )?(?:what(?:'s| is)(?: my)?|how much (?:do|will|would) i) (?:take ?home|bring home)(?: pay)?(?: (?:after tax(?:es)?|then))?$/.test(said)) return { ...state, answer: afterTax(state) };
    if (!/^what an? /.test(said) && (m = whole(`${LEFT}(?:a|per|each|every|in a|by the) (day|week|month|year|hour|two weeks|2 weeks|other week|paycheck)(?: is (?:that|it))?`).exec(said))) { m[1] = m[1].replace(/^2 weeks|paycheck/, "two weeks"); const out = m[1] === "hour" ? state.year / 52 / state.week : m[1] === "day" ? state.year / 260 : state.year / PER[m[1]]; return { ...state, answer: `About **${m[1] === "hour" || m[1] === "day" ? money(state, cents(out)) : cash(out)} ${m[1] === "hour" ? "an" : /two|other/.test(m[1]) ? "every" : "a"} ${m[1]}** before tax. That is ${cash(state.year)} a year${m[1] === "day" ? ", with five days a week" : m[1] === "hour" ? `, with ${neat(state.week)} hours a week` : ""}.` }; }
    // "8 hours" is a day's pay, "30 hours" or "20 hours a week" another week.
    if (state.hour && (m = whole(`${AGAIN}(?:only |just )?(?:work |working |at |for )?(\\d{1,2}(?:\\.\\d+)?) hours`).exec(said)) && num(m[1]) <= 16) return { ...state, answer: `**${money(state, cents(state.hour * num(m[1])))}** before tax, for ${many(num(m[1]), "hour")} at ${money(state, state.hour)}.` };
    if (state.hour && (m = whole(`${AGAIN}(?:only |just )?(?:work |working |at )?(\\d{1,2}(?:\\.\\d+)?) hours(?: a week)?(?: instead)?`).exec(said)) && num(m[1]) > 4 && num(m[1]) <= 80) { const week = num(m[1]), paid = week > 40 ? 40 + (week - 40) * 1.5 : week, year = state.hour * paid * 52; return { ...state, week, year, answer: `About **${cash(year)} a year**, ${cash(year / 12)} a month or ${cash(year / 52)} a week, before tax. That is ${neat(week)} hours at ${money(state, state.hour)}${week > 40 ? ", with time and a half for what goes over 40" : ""}.` }; }
    if (!state.hour && state.year >= 12000 && (m = whole(`${AGAIN}(?:make |made |making |earn )?${N}`).exec(said)) && num(m[1]) >= 12000 && num(m[1]) < 5e6) { const year = num(m[1]), next = { ...state, year }; return { ...next, answer: afterTax(next) }; }
    if (/^(?:so |and )?(?:(?:how much|what) (?:can i afford|should i (?:spend|pay)|(?:rent|apartment) can i afford)|what should my)(?: (?:for|on|in|to spend on|be))*(?: (?:my |a )?(?:rent|housing|an apartment|apartment|place))?(?: be)?(?: a month)?$/.test(said) && /rent|housing|apartment|place/.test(said)) return { ...state, answer: `At most about **${cash(ten(state.year / 12 * .3))} a month**. The old rule of thumb is 30% of what you make before tax, and you make ${cash(state.year / 12)} a month. Less leaves you more room for debts and savings.` };
    return null;
  },
};
/** Rent and pay named together: "rent is 1450 and I make 4200 a month". */
const renting = { start(said) { const m = whole(`(?:if )?(?:my |the |our )?(?:rent|mortgage|housing)(?:'s| is| costs)? ${N}(?: a month)?,? (?:and |but |if )*(?:i|we) (?:make|earn|bring home|get) ${N} a month.*`).exec(said); return m && num(m[2]) > 300 ? { sign: signOf(said), hour: 0, week: 40, year: num(m[2]) * 12 } : null; }, next: wage.next };

// ---- From one time to another, lunch off, times the days, times the pay --------------------------
const CLOCK = "(\\d{1,2}(?::\\d\\d)?(?: ?[ap]\\.?m\\.?)?)";
/** "Started at 7:15, got off at 4, how long did I work". */
const workday = said => { const m = whole(`(?:i |we )?(?:started|start|worked from|clocked in|got there|began)(?: work| working)? (?:at )?${CLOCK},? (?:and |to |i )*(?:got off|finished|finish|left|stopped|ended|end|clocked out|until|till|done)?(?: work)? ?(?:at )?${CLOCK},? how (?:long|many hours)(?: did i work| is that| was that| do i work)?`).exec(said); return m && `how long is it from ${m[1]} to ${m[2]}`; };
const shift = {
  start(said, { base }) {
    said = workday(said) ?? said; if (!/\b(?:from|between) .*\d.* (?:to|till|until|and) .*\d|\d.* to .*\d/.test(said) || said.length > 80 || !/\b(?:how long|hours?|how many|time|work)\b/.test(said)) return null;
    const m = /^\*{0,2}(?:(\d{1,2}) hours?)?(?: and)? ?(?:(\d{1,2}) minutes?)?\*{0,2}[,.]/.exec(base(said) ?? ""); return m && (m[1] || m[2]) ? { mins: num(m[1] ?? 0) * 60 + num(m[2] ?? 0), days: 1 } : null;
  },
  next(said, state) {
    let m; const total = state.mins * state.days, tell = mins => `**${lasting(mins)}**${mins % 60 ? `, or ${neat(mins / 60)} hours` : ""}`;
    if ((m = whole("(?:(?:and|but|then) )*(?:minus|less|without|take (?:off|out|away)|subtract|not counting|with|i (?:get|take|have)|there's) (?:an? |the |my )?(?:(\\d{1,2}(?:\\.\\d+)?) ?-?(hours?|minutes?|mins?))(?: (?:for )?(?:an? |my )?(?:unpaid )?(?:lunch|break|dinner|lunch break|off|out))*").exec(said))) { const off = num(m[1]) * (/^h/.test(m[2]) ? 60 : 1); if (off >= state.mins) return null; const next = { ...state, mins: state.mins - off }; return { ...next, answer: `${tell(next.mins)}. That is ${lasting(state.mins)} with ${lasting(off)} taken off.` }; }
    if ((m = whole(`${AGAIN}(?:did that |do that |work that |times |x |by )?(?:for )?(\\d{1,2})(?: (?:days?|times|shifts))?(?: (?:a|per|this) week)?`).exec(said)) && /^(?:times|x) |days?|times|shifts/.test(said) && num(m[1]) > 1 && num(m[1]) < 32) { const next = { ...state, days: num(m[1]) }; return { ...next, answer: `${tell(state.mins * next.days)} in ${next.days} ${/shift/.test(said) ? "shifts" : "days"} of ${lasting(state.mins)}.` }; }
    if ((m = whole(`(?:(?:and|so|if|what about|how much is that|what's that|that's|i (?:get|make|earn)|times|at|for) )*(?:about )?${N} (?:an|per|a|1) hour(?:,? how much(?: is (?:that|it))?)?`).exec(said))) { const pay = cents(total / 60 * num(m[1])), sign = signOf(said); return { ...state, sign, pay, answer: `**${cashIn(sign)(pay)}** before tax. That is ${neat(total / 60)} hours at ${cashIn(sign)(num(m[1]))}${state.days > 1 ? `, for all ${state.days} days` : ""}.${total / 60 > 40 && state.days <= 7 ? " Hours over 40 in a week often pay time and a half, which isn't counted here." : ""}` }; }
    return null;
  },
};

// ---- Trips by car ------------------------------------------------------------------------------------
const hours = all => lasting(Math.round(all * 60 / 5) * 5);
const trip = {
  start(said) { const quick = whole(`(?:how long (?:is|does it take|will it take|to drive|for) )?${D} miles (?:at|going|doing|with) (\\d{2,3}) ?(mph|miles (?:an|per|1) hour|mpg|miles (?:a|per|1) gallon)(?:,? (?:how (?:long|much gas|many gallons).*))?`).exec(said); if (quick) return { miles: num(quick[1]), mpg: /g/.test(quick[3]) ? num(quick[2]) : 0, mph: /g/.test(quick[3]) ? undefined : num(quick[2]), price: 0 }; const m = whole(`(?:how (?:long|many hours)(?: does it take| will it take| would it take| is it)?(?: me| us)? to drive|how long is(?: an?)?|how long(?: an?)?|i(?:'m| am) driving|it's|a|the) ${D}[ -] ?(?:miles?|mi)(?: (?:drive|trip|road trip))?(?: long)?`).exec(said); return m && /driv|trip/.test(said) && num(m[1]) >= 5 && num(m[1]) < 10000 ? { miles: num(m[1]), mpg: 0, price: 0 } : null; },
  next(said, state) {
    let m; const gas = next => { const gallons = next.miles / (next.mpg || 25); return { ...next, answer: next.price ? `About **$${(gallons * next.price).toFixed(2)}** for gas. ${neat(next.miles)} miles at ${next.mpg || 25} mpg take ${neat(gallons, 1)} gallons, at $${next.price.toFixed(2)} each.${next.mpg ? "" : " 25 mpg is a usual car. Tell me yours and I work it out again."}` : `About **${neat(gallons, 1)} gallons**, for ${neat(next.miles)} miles at ${next.mpg || 25} mpg.${next.mpg ? "" : " That is a usual car. Tell me what yours gets and what gas costs, and I work it out."}` }; };
    if ((m = whole(`${AGAIN}(?:i (?:drive|go|do) |drive |driving |going |go )?(?:at |about )*(\\d{2,3})(?: ?(?:mph|miles (?:an|per|1) hour))?(?: instead)?(?:,? how long(?: is that)?)?`).exec(said)) && (/mph|hour/.test(said) ? num(m[1]) >= 15 && num(m[1]) <= 130 : /^(?:.* )?(?:at|drive|go|going|driving) (?:at )?\d+/.test(said) && num(m[1]) >= 35 && num(m[1]) <= 90)) return { ...state, mph: num(m[1]), answer: `About **${hours(state.miles / num(m[1]))}** without a stop, for ${neat(state.miles)} miles at a steady ${m[1]} mph. Towns and traffic bring the average down.` };
    if ((m = whole(`(?:${AGAIN}|(?:(?:and|but) )?(?:my |the |our )?(?:car|truck|van|suv|it) (?:gets|does|averages|is) |i get )(?:about |around )?(\\d{1,3}(?:\\.\\d+)?) ?(?:mpg|miles (?:a|per|to the|1) gallon)`).exec(said) ?? /^(?:how (?:many gallons|much gas)|with|in) .*\b(?:at|with) (\d{1,3}(?:\.\d+)?) ?mpg(?:,? (?:how much gas|how many gallons).*)?$/.exec(said)) && num(m[1]) >= 5 && !/\d+ miles? /.test(said.replace(/miles (?:a|per|to the|1) gallon/, ""))) return gas({ ...state, mpg: num(m[1]) });
    if ((m = whole(`(?:${AGAIN}|(?:(?:and|but|if) )*(?:gas(?: here)?|it|a gallon)(?:'s| is| costs)? (?:about |around |at )*)${N}(?: (?:a|per) gallon)?(?:,? how much(?: is (?:that|it)| will (?:that|it) cost)?)?`).exec(said)) && num(m[1]) > 1 && num(m[1]) < 12 && (/gas|gallon|^\$/.test(said) || state.mpg && /^at /.test(said))) return gas({ ...state, price: num(m[1]) });
    if (/^(?:and |so )?how (?:much|many gallons of)(?: gas| fuel)(?: (?:will|would|does|do|is))?(?: (?:that|it|i|we))?(?: (?:take|use|need|burn|be))?(?: for (?:that|it))?$|^(?:and |so )?how many gallons(?: is that)?$/.test(said)) return gas(state);
    if (/^(?:and |so |what about |how about |what if |it's )*(?:(?:there and back|round trip|both ways|and back)(?: (?:is|then))?)$/.test(said)) { const next = { ...state, miles: state.miles * 2 }; return next.mpg || next.price ? gas(next) : { ...next, answer: `**${neat(next.miles)} miles** there and back, about ${hours(next.miles / (state.mph ?? 60))} of driving at ${state.mph ?? 60} mph${state.mph ? "" : " on average"}.` }; }
    return null;
  },
};

// ---- A length said for walking, a unit said once ---------------------------------------------------------
const ASK = { walk: "walk", run: "run", jog: "run", drive: "drive" };
const far = {
  start(said, { base }) { const steps = whole(`how many steps (?:are |is )?(?:there )?in (?:an? )?${D} miles?`).exec(said); if (steps) return { miles: num(steps[1]) }; said = said.replace(/^(how far is (?:an? )?\d{1,3})000(?= |$)/, "$1 k"); const m = whole(`(?:how (?:far|long|many miles) is|what(?:'s| is))? ?(?:an? )?${D} ?(k|km|kilometers?|kilometres?|miles?)(?: run| race| walk)?(?: (?:in|to) (miles|kilometers|km))?`).exec(said); if (!m || !/^how|miles|k\b|km/.test(said) || num(m[1]) > 500) return null; const km = /^k/.test(m[2]), miles = km ? num(m[1]) / 1.609344 : num(m[1]); return { miles: Number(miles.toFixed(2)), answer: !m[3] && !(km && /^(?:how|what)/.test(said)) ? "" : base(km ? `${m[1]} km in miles` : `${m[1]} miles in km`) ?? "" }; },
  next(said, state, { base }) { const m = /^(?:and |so )?how long (?:does|would|will|do) (?:it|that|i) ?(?:take|need)?(?: (?:me|you|us))?(?: to)? ?(walk|run|jog|drive)(?: (?:that|it|this|there))?(?: far)?$|^(?:and )?how long to (walk|run|jog|drive)(?: (?:that|it))?$/.exec(said); const out = m && base(`how long does it take to ${ASK[m[1] ?? m[2]]} ${state.miles} miles`); return out ? { ...state, answer: out } : null; },
};
const unit = {
  start(said) { const m = /^how many ([a-z]+(?: [a-z]+)?) (?:are |is )?(?:there )?(?:in|make) (?:an?|1|one) ([a-z]+(?: [a-z]+)?)$/.exec(said); return m ? { small: m[1], big: m[2] } : null; },
  next(said, state, { base }) {
    let m; const big = state.big.replace(/s$/, "");
    if ((m = whole(`(?:and |so |what about |how about )*(?:how many )?(?:are )?(?:in )?(half an?|an?|${D})(?: of an?)? ${big}s?`).exec(said))) { const n = /^half/.test(m[1]) ? .5 : m[2] ? num(m[2]) : 1, out = base(`how many ${state.small} in ${n} ${big}${n === 1 ? "" : "s"}`) ?? base(`${n} ${big}s in ${state.small}`); return out ? { ...state, answer: out } : null; }
    return null;
  },
};
const glasses = {
  start: said => { const m = /^(how many \d{1,2}(?:\.\d+)? ?(?:oz|ounce) [a-z]+ (?:are )?(?:in|fill)) (?:an?|1|\d+) (gallon|quart|liter)s?$/.exec(said); return m ? { size: num(/\d+(?:\.\d+)?/.exec(m[1])[0]), name: /(?:oz|ounce) ([a-z]+)/.exec(m[1])[1], big: m[2] } : null; },
  next(said, state) { const m = whole(`(?:(?:and|what about|how about) )*(?:in )?(half an?|an?|${D}) ?(gallon|quart|liter|litre)?s?`).exec(said); if (!m || !m[3] && !/^half|^\d/.test(m[1])) return null; const count = /^half/.test(m[1]) ? .5 : m[2] ? num(m[2]) : 1, big = m[3] ?? state.big, out = count * { gallon: 128, quart: 32, liter: 33.814, litre: 33.814 }[big] / state.size; return { ...state, big, answer: `${even(out) ? "" : "About "}**${neat(out, 1)} ${state.name}** of ${neat(state.size)} ounces.` }; },
};
const mean = {
  start(said) { const m = /^(?:what(?:'s| is) )?(?:the )?(?:average|mean) (?:of )?(\d[\d., and]*)$/.exec(said); return m ? { all: m[1].match(/\d+(?:\.\d+)?/g).map(Number) } : null; },
  next(said, state, { base }) {
    const more = whole(`(?:(?:and|what|so|but) )*(?:if )?(?:i )?(?:get|got|add|score|with|and)(?: another| an?)* ${D}(?: (?:on|in|for) (?:the|my) (?:next|last|final)(?: (?:one|1|test|quiz|exam))?| too| more)?`).exec(said);
    if (more && state.all.length > 1 && (/ (?:next|last|final)(?: |$)/.test(said) || /^(?:(?:and|what|so|but) )*(?:if|add) /.test(said) && !/ 1 more$/.test(said))) { const all = [...state.all, num(more[1])], sum = all.reduce((a, b) => a + b, 0); return { all, answer: `Then the average is **${neat(sum / all.length)}**. ${all.length} of them add up to ${neat(sum)}.` }; }
    const m = /^(?:(?:and|what about|how about|now|try) )+(?:of )?(\d[\d., ]*(?:(?:,| and|, and) ?\d[\d., ]*)*)$/.exec(said), list = m && m[1].match(/\d+(?:\.\d+)?/g), out = list?.length > 1 && base(`average of ${list.join(", ").replace(/, ([^,]+)$/, " and $1")}`); return out ? { all: list.map(Number), answer: out } : null;
  },
};
const roman = { start: said => /\broman\b/.test(said) ? { roman: 1 } : null, next(said, state, { base }) { const m = /^(?:(?:and|what about|how about) |(?:what(?:'s| is) |how much is )(?!\d))*([mdclxvi]{1,12}|\d{1,4})$/.exec(said), out = m && base(/^\d/.test(m[1]) ? `${m[1]} in roman numerals` : `${m[1]} in numbers`); return out ? { ...state, answer: out } : null; } };

// ---- How much of a cup -----------------------------------------------------------------------------------------
const PARTS = { half: "1/2", third: "1/3", quarter: "1/4", fourth: "1/4", double: "2", twice: "2", triple: "3", "two thirds": "2/3", "2/3": "2/3", "1/3": "1/3", "1/4": "1/4", "3/4": "3/4" }, CUP = "(?:\\d{1,2} )?(?:\\d{1,2}/\\d{1,2}|\\d{1,2}(?:\\.\\d+)?) (?:cups?|tablespoons?|tbsp|teaspoons?|tsp)", CUP_IN = "(tablespoons?|tbsp|teaspoons?|tsp|ml|milliliters?|ounces?|oz|cups?|grams)";
/** "3/8 cup" in "Half of 3/4 cup is **3/8 cup**", or at the start. */
const cupsIn = answer => { const SIZE = "((?:\\d{1,2} )?\\d{1,2}(?:/\\d{1,2})? (?:cups?|tablespoons?|teaspoons?))\\b"; return (kept(` is \\*{0,2}${SIZE}`).exec(answer ?? "") ?? kept(`^\\*{0,2}${SIZE}`).exec(answer ?? "") ?? [])[1] ?? ""; };
const cup = {
  start(said, { base }) { const times = whole(`(?:what(?:'s| is)? |how much is )?(?:\\d{1,2} times|double|triple) (${CUP})|(?:how many [a-z]+ (?:are |is )?in|what(?:'s| is)) (${CUP})`).exec(said); if (times) return { of: times[1] ?? times[2], now: cupsIn(times[1] && base(said)) || (times[2] ?? ""), ask: times[2] ? said : "" }; const m = whole(`(?:what(?:'s| is)? |how much is )?(?:half|a? ?third|a? ?quarter|1/2|1/3|1/4|2/3|3/4)(?: of)?(?: an?)? (${CUP})`).exec(said); return m ? { of: m[1], now: cupsIn(base(said)) } : null; },
  next(said, state, { base }) {
    let m = /^(?:(?:and|what about|how about|or|now|what's|what is) )*(?:an? )?(half|third|quarter|fourth|double|twice|triple|two thirds|2\/3|1\/3|1\/4|3\/4)(?: (?:of )?(?:that|it|this|the (?:original|recipe)))?$/.exec(said);
    // "And 2/3", after how many tablespoons are in 1/3 cup, is another cup.
    if (state.ask && !/\b(?:that|it|this|double|twice|triple)\b/.test(said)) { const size = /^(?:(?:and|what about|how about|or) )*((?:\d{1,2} )?\d\/\d)$/.exec(said), ask = size && state.ask.replace(/(?:\d{1,2} )?[\d/.]+ (?=cups?|t)/, `${size[1]} `), out = ask && base(ask); if (out) return { ...state, ask, of: state.of.replace(/^[\d/. ]+(?= )/, size[1]), now: state.now.replace(/^[\d/. ]+(?= )/, size[1]), answer: out }; }
    if (m) { const part = PARTS[m[1]], out = base(/\//.test(part) ? `${part} of ${state.of}` : `${state.of} times ${part}`); if (!out) return null; return { of: state.of, now: cupsIn(out) || state.now, answer: out }; }
    m = whole(`(?:(?:and|what(?:'s| is) (?:that|it)|how much is (?:that|it)|so) )*(?:in|into|how many) ${CUP_IN}(?: is (?:that|it))?`).exec(said); const out = m && state.now && base(`${state.now} in ${m[1]}`); return out ? { ...state, answer: out } : null;
  },
};

// ---- Height and weight, a room's sides ---------------------------------------------------------------------------
const TALL = "([4-7] (?:1[01]|\\d)(?![\\d.])|\\d ?(?:'|ft|foot|feet) ?(?:and )?\\d{0,2}(?: ?(?:\"|''|in|inch(?:es)?))?|\\d{3} ?(?:cm|centimeters)|[12]\\.\\d{1,2} ?(?:m|meters))", HEAVY = "(\\d{2,3}(?:\\.\\d)?) ?(lbs?|pounds?|kg|kgs|kilos?|kilograms?)";
const upright = text => text.replace(/^(\d) (\d{1,2})$/, "$1 foot $2");
const body = {
  start(said, { base }) {
    const light = whole(`(?:i weigh|my weight is|i'm) (?:about )?${HEAVY}(?:,? (?:and )?(?:(?:what(?:'s| is)|how much is) (?:that|it)))?(?: in (kilos|kg|kilograms|pounds|lbs))?`).exec(said); if (light) return { tall: "", heavy: `${light[1]} ${light[2]}`, answer: light[3] ? base(`${light[1]} ${/^k/.test(light[2]) ? "kg in pounds" : "pounds in kilograms"}`) ?? "" : "" };
    const m = whole(`(?:so )?(?:i'm|im|i am|my height is) (?:about )?${TALL}(?: tall)?(?:,? (?:and |i weigh |weigh )*${HEAVY})?(?:,? (?:what(?:'s| is) (?:that|it)|how (?:tall|much) is that|that's what)?(?: in (centimeters|cm|meters|inches|feet))?)?(,? what(?:'s| is) my bmi)?`).exec(said); if (!m) return null;
    m[1] = upright(m[1]); const state = { tall: m[1], heavy: m[2] ? `${m[2]} ${m[3]}` : "" }; return { ...state, units: !!m[4], answer: (m[5] && state.heavy ? base(`bmi ${state.tall}, ${state.heavy}`) : m[4] ? base(`${m[1]} in ${m[4]}`) ?? base(`${m[1].replace(/\D+/g, " foot ").replace(/ foot $/, "")} in ${m[4]}`) : "") ?? "" };
  },
  next(said, state, { base }) {
    const grown = !state.tall && whole(`(?:(?:and|i|my|about|height|is|i'm|am|i am) )*${TALL}(?: tall)?(?:,? (?:so )?(?:what(?:'s| is)(?: my)? bmi))?`).exec(said); if (grown) { const next = { ...state, tall: upright(grown[1]) }; return { ...next, answer: base(`bmi ${next.tall}, ${next.heavy}`) ?? "" }; }
    if (!state.tall) return null;
    let m = whole(`(?:(?:and|i|my|about|weigh|weight|is|i'm|what about) )*${HEAVY}(?:,? (?:what(?:'s| is)(?: my)? (?:that|it|bmi))(?: in (?:kilos|kg|kilograms|pounds))?)?`).exec(said);
    if (m) { const next = { ...state, heavy: `${m[1]} ${m[2]}` }; return { ...next, answer: (/bmi/.test(said) ? base(`bmi ${next.tall}, ${next.heavy}`) : !state.units && !/what| in /.test(said) ? "" : base(`${m[1]} ${/^k/.test(m[2]) ? "kg in pounds" : "pounds in kilograms"}`)) ?? "" }; }
    if (/\b(?:bmi|body mass index)\b/.test(said) && said.length < 50 && !/\d/.test(said) && state.heavy && /^(?:so |and |ok )*(?:what(?:'s| is| would be)|calculate|work out|tell me|how (?:high|bad) is)? ?(?:my )?(?:bmi|body mass index)(?: then)?$/.test(said)) return { ...state, answer: base(`bmi ${state.tall}, ${state.heavy}`) ?? "" };
    if (/^(?:so |and )?(?:(?:how much|what) should i weigh|what(?:'s| is) (?:my|a|the) (?:healthy|ideal|normal|good|right) weight(?: for me)?|(?:am i|is that) (?:over ?weight|under ?weight|fat|too heavy))$/.test(said)) { const out = state.heavy && /am i|is that/.test(said) ? base(`bmi ${state.tall}, ${state.heavy}`) : base(`healthy weight for ${state.tall}`); return out ? { ...state, answer: out } : null; }
    return null;
  },
};
const room = {
  start(said) { const m = /\b(\d{1,4}(?:\.\d+)?) ?(?:ft|feet|foot|')? ?(?:by|x) ?(\d{1,4}(?:\.\d+)?)\b/.exec(said); return m && /\b(?:room|area|square|bed|garden|yard|deck|fence|lawn|patio|wall|floor|lot|slab|foot|feet|ft)\b/.test(said) ? { a: num(m[1]), b: num(m[2]), unit: /\b(?:inch|inches|cm|meters?)\b/.exec(said.replace(/\d+ ?inch(?:es)? deep/, ""))?.[0].replace(/^inch$/, "inches").replace(/^meter$/, "meters") ?? "feet" } : null; },
  next(said, state) {
    if (/^(?:so |and )?(?:what(?:'s| is) )?(?:the )?(?:perimeter|distance around(?: it)?)(?: of (?:that|it))?$|^(?:and |so )?how (?:far|long) is it (?:all the way )?around(?: it)?$|^(?:and |so )?how much (?:fence|fencing|edging|border|baseboard|trim|molding)(?: do i need| for (?:that|it)| is that)*$/.test(said)) return { ...state, answer: `**${neat(2 * (state.a + state.b))} ${state.unit}** all the way around: ${neat(state.a)} + ${neat(state.b)}, twice.${/fenc|edg|base|trim|mold/.test(said) ? " Take off the doors or gates, and buy about 10% more for the cuts." : ""}` };
    if (/^(?:so |and )?(?:what(?:'s| is) )?(?:the )?diagonal$|^(?:and |so )?corner to corner$/.test(said)) return { ...state, answer: `About **${neat(Math.hypot(state.a, state.b), 1)} ${state.unit}** from corner to corner.` };
    return null;
  },
};

// ---- A price, money put aside, a loan --------------------------------------------------------------------------------
const price = {
  start(said) {
    let m = whole(`(?:how much is |what(?:'s| is) )?(?:an? )?(?:${PC}|${N}) off(?: of)?(?: an?)? ${N}`).exec(said), full, now; if (m) { full = num(m[3]); now = m[1] ? cents(full * (1 - num(m[1]) / 100)) : cents(full - num(m[2])); } else return null;
    return now > 0 ? { sign: signOf(said), full, now } : null;
  },
  next(said, state) {
    let m; const cash = value => money(state, value);
    if ((m = whole(`${AGAIN}${PC}(?: off)?(?: instead)?`).exec(said)) && (/off/.test(said) || !state.tax)) { const now = cents(state.full * (1 - num(m[1]) / 100)); return { ...state, now, answer: `**${cash(now)}**. ${m[1]}% off ${cash(state.full)} saves you ${cash(cents(state.full - now))}.` }; }
    if ((m = whole(`(?:${AGAIN}|plus |add )(?:the )?(?:sales )?(?:${PC} )?(?:sales )?tax(?: (?:is |at |of )?${PC})?`).exec(said) ?? (state.tax && whole(`(?:${AGAIN}|(?:tax|mine|ours|here) (?:is |it's )*)${PC}(?: here| tax)?`).exec(said)))) { const rate = m[1] ?? m[2], all = rate && cents(state.now * (1 + num(rate) / 100)); return { ...state, tax: true, answer: rate ? `**${cash(all)}** with ${rate}% tax. The tax is ${cash(cents(all - state.now))}.` : `That depends on where you live. At 8% it is **${cash(cents(state.now * 1.08))}**. Tell me your rate, like "8.25 percent", and I work it out.` }; }
    return null;
  },
};
const aside = {
  start(said) { const m = whole(`(?:if )?(?:i |we )?(?:can )?(?:save|put away|put aside|set aside) ${N} (?:a|per|each|every) ${TERM}.*`).exec(said); return m && !/%/.test(said) ? { each: num(m[1]), unit: m[2] } : null; },
  next(said, state, { base }) {
    let m = whole(`${AGAIN}(?:save )?${N}(?: (?:a|per|each|every) ${TERM})?(?: instead)?`).exec(said); if (m) return { ...state, each: num(m[1]), unit: m[2] ?? state.unit };
    m = whole(`(?:and |so )?(?:how (?:long|many (?:weeks|months))|when)(?: (?:until|till|before|will|would|do|does|it take|to))*(?: i| we)?(?: (?:have|get|reach|save|hit|get to|be at|take to (?:save|get)))*(?: to)? ${N}`).exec(said);
    const out = m && base(`save ${state.each} a ${state.unit} how long until ${m[1]}`); return out ? { ...state, answer: out } : null;
  },
};
/** The loan in a question, whatever order it is told in: the amount, the rate, the years, and what is paid down. */
function owing(said, state = {}) {
  if (said.length > 110) return null; const rate = /(\d{1,2}(?:\.\d+)?)%(?! down)/.exec(said), months = /(\d{2,3})[ -]months?/.exec(said), years = months ? [0, num(months[1]) / 12] : /(\d{1,2})[ -]years?/.exec(said), down = /(\d{1,2})% down/.exec(said), paid = /\$?(\d[\d,]*) down/.exec(said), rest = said.replace(/\d{1,2}(?:\.\d+)?%|\d{1,3}[ -](?:years?|months?)|\$?\d[\d,]* down/g, " "), owed = [...rest.matchAll(/\$?(\d[\d,]*(?:\.\d+)?)/g)].map(each => num(each[1])); if (owed.length > 1) return null;
  const next = { sign: signOf(said), price: owed[0] ?? state.price, rate: rate ? num(rate[1]) : state.rate, years: years ? num(years[1]) : state.years, down: down ? num(down[1]) : state.down ?? 0, paid: paid ? num(paid[1]) : state.paid ?? 0 }; return next.price >= 500 && next.rate && next.years ? { ...next, owed: next.price * (1 - next.down / 100) - next.paid } : null;
}
const loan = {
  start(said, { base }) {
    if (!/\b(?:mortgage|loan|borrow|financ\w+|car|truck|house|down)\b/.test(said) || !/%/.test(said) || !/\b(?:years?|months?)\b/.test(said)) return null; const state = owing(said);
    // "How much do I owe after 10 years" and "should I refinance" ask for more than the payment.
    return state && { ...state, answer: /\b(?:vs|versus|refinanc\w*|should|owe|owed|after|left|better|or|early|extra|afford)\b/.test(said) ? "" : base(`loan ${state.owed} at ${state.rate}% for ${state.years * 12} months`)?.replace(/\.$/, state.paid ? `. That is for ${money(state, state.owed, true)}, after ${money(state, state.paid, true)} down.` : ".") ?? "" };
  },
  next(said, state, { base }) {
    if (whole(`${AGAIN}(?:borrow )?(?:(?:\\d{1,2}|${N}) years?|${PC}(?: (?:interest|down))?|\\d{2,3} months?|${N}(?: down)?)(?: instead)?`).test(said) && (!/^\D*\$?\d[\d,]*$/.test(said) || num(/[\d,.]+/.exec(said)[0]) >= 1000)) { const next = owing(said, state); return next && { ...next, answer: base(`loan ${next.owed} at ${next.rate}% for ${next.years * 12} months`) ?? "" }; }
    if (!/^(?:and |so )?(?:how much|what)(?:'s| is)?(?: (?:of )?(?:that|it)(?: is)?)?(?: the)?(?: total| all the)? interest(?: (?:is (?:that|it)|do i pay|will i pay|would i pay|in all|in total|altogether|over (?:that|all that) time))*$/.test(said) || !state.rate) return null;
    const r = state.rate / 1200, n = state.years * 12, each = state.owed * r / (1 - (1 + r) ** -n), cost = each * n - state.owed, cash = value => money(state, value, true); return { ...state, answer: `About **${cash(cost)}** in interest over ${even(state.years) ? many(state.years, "year") : many(Math.round(state.years * 12), "month")}, on top of the ${cash(state.owed)} itself. That is ${neat(cost / state.owed * 100, 0)}% of what you borrow.` };
  },
};
const grows = {
  start(said) {
    if (!/\b(?:savings?|interest|invest\w*|cd|apy|put)\b/.test(said) || /\b(?:loan|mortgage|owe|debt|card|borrow|save|pay)\b/.test(said) || said.length > 110) return null; const rate = /(\d{1,2}(?:\.\d+)?)%/.exec(said), years = /(\d{1,2})[ -]years?/.exec(said), sums = [...said.replace(/\d{1,2}(?:\.\d+)?%|\d{1,2}[ -]years?/g, " ").matchAll(/\$?(\d[\d,]*(?:\.\d+)?)/g)];
    return rate && sums.length === 1 && num(sums[0][1]) >= 100 ? { start: num(sums[0][1]), rate: num(rate[1]), years: years ? num(years[1]) : 1, each: 0 } : null;
  },
  next(said, state, { base }) {
    const told = next => { const out = base(next.each ? `start with ${next.start} and save ${next.each} a month at ${next.rate}% for ${next.years} years how much` : `put ${next.start} in savings at ${next.rate}% for ${next.years} years`); return out ? { ...next, answer: out } : null; };
    let m = whole(`${AGAIN}(?:after |in |for )?(\\d{1,2}) years?`).exec(said); if (m) return told({ ...state, years: num(m[1]) });
    m = whole(`${AGAIN}(?:add(?:ing)? |put(?:ting)? in |with |save )*(?:another |an extra |an additional )?${N}(?: more| extra)? (?:a|per|each|every) month(?: more| on top| extra)?`).exec(said); if (m) return told({ ...state, each: num(m[1]) });
    m = whole(`${AGAIN}${PC}(?: interest)?`).exec(said); return m ? told({ ...state, rate: num(m[1]) }) : null;
  },
};

const MONTHS = "(?:january|february|march|april|may|june|july|august|september|october|november|december)";
// ---- So many for so much, up from one to another, a part of it, a full tank --------------------------------------------
const WORTH = "(?:how much|what)(?:'s| is| are| does| would)?";
const goods = {
  start(said) {
    const by = whole(`(?:${WORTH} ?)?${D} (square feet|sq ft|square yards|days?|nights|hours|miles|yards|feet|pounds|lbs?|gallons|tickets|people|bags|boxes) (?:at|for|x|times) ${N} (?:an?|per|each|1)(?: (?:square foot|sq ft|square yard|days?|nights?|hour|mile|yard|foot|pound|lb|gallon|ticket|person|bag|box))?`).exec(said); if (by) { const total = cents(num(by[1]) * num(by[3])), sign = signOf(said); return { sign, total, name: by[2], answer: `**${money({ sign }, total)}**. That is ${neat(num(by[1]))} ${by[2]} at ${money({ sign }, num(by[3]))}.` }; }
    const pound = whole(`(?:if )?(?:an? |1 )(pound|lb|gallon|yard|foot|kilo|bag|box|dozen)(?: of)?(?: ([a-z ]{2,24}?))? (?:is|costs?|for|at) ${N},? (?:and )?(?:(?:how much|what)(?:'s| is| are| would| does| do)?(?: for)?(?: the price of)? ${D} (?:\\1|lbs?)s?(?: (?:be|cost))?|(?:how much|what)(?:'s| is| does)?(?: (?:that|it))? (?:per|for (?:one|1|each)|each|an?|one)(?: ([a-z]+))?)`).exec(said);
    if (pound && (pound[4] || pound[1] === "dozen")) { const sign = signOf(said), one = num(pound[3]), name = /^lb/.test(pound[1]) ? "pound" : pound[1]; if (pound[4]) return { sign, each: one, name, answer: `**${money({ sign }, cents(one * num(pound[4])))}** for ${neat(num(pound[4]))} ${name}s at ${money({ sign }, one)}.` }; return { sign, each: one / 12, name: pound[5] ?? "one", answer: `**${one < 12 ? `${neat(one / 12 * 100, 1)} cents` : money({ sign }, cents(one / 12))} each**. That is ${money({ sign }, one)} for 12.` }; }
    const m = whole(`(?:if )?(?:i |we )?(?:bought|got|buy|get|paid for)? ?(\\d{1,4}) ([a-z][a-z ]{1,20}?)(?: (?:for|cost|were|are|cost me))+ ${N}(?: total)?(?:,? (?:so )?${WORTH}(?: (?:is |are )?(?:that|it|they|one))?(?: (?:each|apiece|per \\w+|a piece|one|cost))+)`).exec(said); if (!m || !num(m[1])) return null;
    const state = { sign: signOf(said), each: num(m[3]) / num(m[1]), name: m[2] }; return { ...state, answer: `**${money(state, cents(state.each))}** each. That is ${money(state, num(m[3]))} for ${m[1]}.` };
  },
  next(said, state) {
    if (state.total) { const more = whole(`(?:(?:and|then) )*(?:(?:plus|add|with)(?: another)? ${PC}(?: (?:for|of|in|extra|waste|more|on top|tax|tip)(?: [a-z ]{2,24})?)?|plus(?: another)? ${N}(?: for (?:the )?[a-z ]{2,24})?)`).exec(said); if (!more) return null; const add = more[1] ? cents(state.total * num(more[1]) / 100) : num(more[2]), total = cents(state.total + add), cash = value => money(state, value); return { ...state, total, answer: `**${cash(total)}**. That is ${cash(state.total)} and ${cash(add)}${more[1] ? `, which is ${more[1]}% of it` : " more"}.` }; }
    const own = state.name.split(" ").at(-1).replace(/s$/, ""), m = whole(`(?:(?:and|so|then) )*(?:how much (?:is|are|for|would|do)|what (?:would|do|are)|how about|what about|what if i (?:buy|get|want)|(?=\\d+ of)|and) ?(\\d{1,4})(?: (of (?:them|those)|more|[a-z]+))?(?: (?:cost|be|come to|then))*`).exec(said); return m && (!m[2] || /^of |^more$|^cost$|^be$/.test(m[2]) || m[2].replace(/s$/, "") === own) ? { ...state, answer: `**${money(state, cents(state.each * num(m[1])))}** for ${m[1]}, at ${money(state, cents(state.each))} each.` } : null; },
};
const change = {
  start(said) { const m = whole(`(?:(?:my|the|our) )?(.{0,24}?) ?(?:went|go|goes|going|gone|rose|jumped|dropped|fell) (?:up |down )?from ${N} to ${N}.*`).exec(said); return m && num(m[2]) !== num(m[3]) ? { sign: signOf(said), name: m[1], up: num(m[3]) - num(m[2]), monthly: /rent|mortgage|bill|payment|insurance|cable|internet|phone/.test(m[1]) } : null; },
  next(said, state) { const m = /^(?:and |so )?(?:how much|what)(?:'s| is)?(?: (?:that|it))?(?: (?:more|less|extra))? (?:is (?:that|it) )?(?:a|per|over a|in a) (year|month|week)(?: (?:more )?(?:is (?:that|it)|more|extra))?$/.exec(said); if (!m || !state.monthly) return null; const more = Math.abs(state.up) * { year: 12, month: 1, week: 12 / 52 }[m[1]]; return { ...state, answer: `**${cashIn(state.sign)(cents(more), even(more))} ${state.up > 0 ? "more" : "less"} a ${m[1]}**. That is ${cashIn(state.sign)(Math.abs(state.up), even(state.up))} a month${m[1] === "year" ? ", twelve times" : ""}.` }; },
};
const raise = {
  start(said, { base }) { const m = whole(`(?:if )?(?:i |we )?(?:got|get|have|am getting|'m getting|was given)? ?(?:an? )?${PC} (?:raise|increase)(?: (?:on|from|at))? (?:an? )?${N}(?: (?:a year|salary))?.*`).exec(said); if (!m) return null; const pay = num(m[2]), up = pay * num(m[1]) / 100; return { sign: signOf(said), up, answer: pay < 1000 ? "" : `**${cashIn(signOf(said))(cents(pay + up), even(pay + up))} a year**, ${cashIn(signOf(said))(cents(up), even(up))} more. That is about ${cashIn(signOf(said))(cents(up / 12))} more a month before tax.` }; },
  next(said, state) { const m = /^(?:and |so )?(?:how much|what)(?:'s| is)?(?: (?:that|it))?(?: (?:more|extra))? (?:is (?:that|it) )?(?:a|per|each|every) (month|week|year|paycheck|two weeks|2 weeks)(?: (?:is (?:that|it)|more|extra))?$/.exec(said); if (!m) return null; const unit = /pay|2|two/.test(m[1]) ? "two weeks" : m[1]; return { ...state, answer: `About **${cashIn(state.sign)(cents(state.up / PER[unit]))} more ${unit === "two weeks" ? "every" : "a"} ${unit}**, before tax.` }; },
};
const ratio = {
  start(said) { const m = whole(`what percent(?:age)?(?: is)? ${N} (?:out of|of) ${N}|${N} (?:out of|of) ${N} (?:is what|what) percent(?:age)?|${N} is what percent of ${N}`).exec(said); return m ? { of: num(m[2] ?? m[4] ?? m[6]) } : null; },
  next(said, state) { const m = whole(`${AGAIN}${N}(?: (?:out of (?:that|it)))?`).exec(said); return m && state.of && num(m[1]) <= state.of * 10 ? { ...state, answer: `**${neat(num(m[1]) / state.of * 100)}%**. That is ${neat(num(m[1]))} out of ${neat(state.of)}.` } : null; },
};
const SHARE = { half: [1, 2], third: [1, 3], quarter: [1, 4], fourth: [1, 4], fifth: [1, 5], tenth: [1, 10], "two thirds": [2, 3], "2 thirds": [2, 3], "2/3": [2, 3], "1/3": [1, 3], "1/2": [1, 2], "1/4": [1, 4], "3/4": [3, 4], "three quarters": [3, 4], "3 quarters": [3, 4], "3 fourths": [3, 4], "1/5": [1, 5], "2/5": [2, 5], "3/5": [3, 5] }, SHARES = Object.keys(SHARE).sort((a, b) => b.length - a.length).join("|");
const share = {
  start(said) { const m = whole(`(?:what(?:'s| is)? |how much is )?(?:an? )?(?:${SHARES})(?: of)? (?:an? )?${N}`).exec(said); return m ? { sign: /[$€£]/.exec(said)?.[0] ?? "", of: num(m[1]) } : null; },
  next(said, state) { const m = whole(`(?:(?:and|what about|how about|or|now|what's) )*(?:an? )?(${SHARES})(?: of (?:that|it))?`).exec(said); if (!m) return null; const [top, low] = SHARE[m[1]], out = state.of * top / low; return { ...state, answer: `${Math.abs(out - cents(out)) < 1e-9 ? "" : "About "}**${state.sign ? money(state, cents(out)) : neat(out)}**. That is ${top}/${low} of ${state.sign ? money(state, state.of) : neat(state.of)}.` }; },
};
const tank = {
  start(said) { const m = whole(`(?:if )?gas(?:'s| is| costs)? (?:about |at )?${N}(?: a gallon)?,? (?:and )?(?:how much|what)(?: (?:will|would|does|is) (?:it|that)?(?: cost)?| does it cost)?(?: to)? fill(?: up)? (?:an? |my )?${D}[ -]gallon tank`).exec(said); if (!m) return null; const state = { price: num(m[1]), size: num(m[2]) }; return { ...state, answer: full(state) }; },
  next(said, state) { const m = whole(`${AGAIN}(?:an? )?${D}(?:[ -]gallons?(?: tank)?)?`).exec(said), g = whole(`(?:(?:and|what|if|but) )*gas (?:is|was|goes to|at) ${N}`).exec(said); if (g) { const next = { ...state, price: num(g[1]) }; return { ...next, answer: full(next) }; } if (!m || num(m[1]) < 5 || num(m[1]) > 60) return null; const next = { ...state, size: num(m[1]) }; return { ...next, answer: full(next) }; },
};
const full = ({ price, size }) => `**$${(price * size).toFixed(2)}** from empty. That is ${neat(size)} gallons at $${price.toFixed(2)}.`;
const monthly = { start: said => /^how much (?:do|should|would) (?:i|we) (?:need to |have to )?(?:save|put away).* by [a-z]+(?: \d{1,2})?$/.test(said) ? { ask: said } : null, next(said, state, { base }) { const m = kept(`^(?:(?:and|what about|how about|or) )*by (${MONTHS}(?: \\d{1,2})?)$`).exec(said), ask = m && state.ask.replace(/ by [a-z]+(?: \d{1,2})?$/, ` by ${m[1]}`), out = ask && base(ask); return out ? { ask, answer: out } : null; } };

// ---- Days and clock times ------------------------------------------------------------------------------------------------
const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)", DATE = `(${MONTH} \\d{1,2}(?:st|nd|rd|th)?,? (?:19|20)\\d\\d|\\d{1,2}[/-]\\d{1,2}[/-](?:19|20)\\d\\d)`;
const written = date => { const day = /^\d/.test(date) && new Date(date.replace(/-/g, "/")); return day && !isNaN(day) ? day.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : date; };
const born = {
  start(said, { base }) {
    const ON = `(?:on )?${DATE}`, kin = whole(`(?:my |our )?([a-z]+(?: [a-z]+)?) (?:was|is|were) born ${ON}(?:,? (?:and |so )?(?:how old (?:is|are|does that make) (?:he|she|they|him|her|them)|(what day(?: of the week)? was (?:that|it))))?`).exec(said); if (kin && kin[1] !== "i") { const date = written(kin[2]); return { date, kin: true, answer: /how old/.test(said) ? base(`how old am i if i was born ${date}`) ?? "" : kin[3] ? base(`what day of the week was ${date}`) ?? "" : "" }; }
    const m = whole(`(?:what day(?: of the week)? was i born(?: on)?,? (?:if )?i was born ${ON}|i was born ${ON}(?:,? (?:and |so )?(what day(?: of the week)? (?:was (?:that|it)|is that|was i born(?: on)?)|how old am i|how (?:many days old|old in days) am i))?|(?:my birthday is|born) ${ON}(?:,? (?:and |so )?(how old am i|how (?:many days old|old in days) am i))?)`).exec(said); if (!m) return null;
    const state = { date: written(m[1] ?? m[2] ?? m[4]) }, ask = m[3] ?? m[5] ?? (m[1] ? "what day" : ""); return { ...state, answer: ask ? base(/^what/.test(ask) ? `what day of the week was ${state.date}` : /days/.test(ask) ? `how many days old am i if i was born ${state.date}` : `how old am i if i was born ${state.date}`) ?? "" : "" };
  },
  next(said, state, { base, now }) {
    let m; const give = ask => { const out = base(ask); return out ? { ...state, answer: out } : null; };
    if (/^(?:and |so )?how old(?: am i| does that make (?:me|him|her)| would i be| (?:is|are) (?:he|she|they|that))?(?: (?:then|now|today))?$/.test(said)) return give(`how old am i if i was born ${state.date}`);
    if (/^(?:and |so |ok )*(?:how (?:old|many days(?: old)?)(?: (?:am i|is that|have i been alive))?(?: in days)?|(?:what about )?in days)$/.test(said) && /days/.test(said)) return give(`how many days old am i if i was born ${state.date}`);
    if (/^(?:and |so )?(?:(?:how old|what about|how many)(?: (?:is|are|am) (?:he|she|i|that|they))? )?(?:in |how many )?months(?: (?:old )?(?:is|are|am) (?:he|she|they|that|i)(?: old)?)?$/.test(said)) return give(`how many months old am i if i was born ${state.date}`);
    if (/^(?:and |so )?what day(?: of the week)? was (?:that|it|i born)(?: on)?$/.test(said)) return give(`what day of the week was ${state.date}`);
    if ((m = /^(?:and |so )?when (?:do|will|did) i (?:turn|be|get) (\d{1,3})$/.exec(said))) { const day = new Date(state.date); if (isNaN(day) || num(m[1]) > 120) return null; day.setFullYear(day.getFullYear() + num(m[1])); return { ...state, answer: `${day > now ? "On" : "That was on"} **${day.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}**.` }; }
    return null;
  },
};
const leaving = { start: said => /\b(?:flight|plane|train|bus|appointment|class|work|shift|meeting|interview)\b.*\bat \d/.test(said) && /when (?:should|do) i (?:leave|get up|need to leave)/.test(said) ? { ask: said } : null, next(said, state, { base }) { const m = whole(`${AGAIN}(?:it's )?(?:at )?(\\d{1,2}(?::\\d\\d)?)( ?[ap]\\.?m)?(?: instead)?`).exec(said); if (!m) return null; const ask = state.ask.replace(/(\bat )(\d{1,2}(?::\d\d)?)( ?[ap]\.?m)?/, (all, at, old, half) => `${at}${m[1]}${m[2] ?? half ?? ""}`), out = base(ask); return out ? { ask, answer: out } : null; } };
const there = { start: said => { const m = /^what(?:'s| is) the time difference between (.{2,20}?) and (.{2,20})$/.exec(said); return m ? { place: m[2] } : null; }, next: (said, state, { base }) => /^(?:and |so )?what time is it (?:there|over there)(?: now| right now)?$/.test(said) ? { ...state, answer: base(`what time is it in ${state.place}`) ?? "" } : null };
const until = {
  start(said) { const feast = /^when(?:'s| is| does) ((?:memorial|labor|mother's|father's|veterans|columbus|presidents|independence|valentine's|christmas|new year's) ?(?:day|eve)?|easter|thanksgiving|halloween|christmas)(?: this year| \d{4})?$/.exec(said); if (feast) return { event: feast[1] }; const m = /^how (?:many (?:days|weeks|months)|long)(?: (?:is it|are there|left|do we have))?(?: (?:until|till|til|to|before)) (?:it's )?([a-z' ]{3,30}?)(?: this year)?$/.exec(said); return m ? { event: m[1] } : null; },
  next(said, state, { base }) {
    const m = /^(?:and |what about |how about )+([a-z' ]{3,24})$/.exec(said); if (m && !/\b(?:weeks|months|hours|days)\b/.test(m[1])) return { event: m[1] };
    if (/^(?:what day(?: of the week)?|when) is it$/.test(said)) return null;
    const named = /^(?:and |so )?is (?:that|it) (?:on )?(?:an? )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekend)$/.exec(said); if (named) { const full = (/([A-Z][a-z]+day), [A-Z][a-z]+ \d{1,2}, \d{4}/.exec(base(`when is ${state.event}`) ?? "") ?? []), yes = named[1] === "weekend" ? /^S/.test(full[1] ?? "") : full[1]?.toLowerCase() === named[1]; return full[1] ? { ...state, answer: `${yes ? "Yes" : "No"}, it is ${yes && named[1] !== "weekend" ? "on " : "a "}${full[0]}.` } : null; }
    if (!/^(?:and |so )?(?:what|which) (?:day|date)(?: of the week)? (?:is|does|will) (?:it|that)(?: (?:on|fall on|be(?: on)?|this year))*$|^(?:and |so )?when is (?:it|that)(?: exactly)?$/.test(said)) return null;
    const out = base(`when is ${state.event}`) ?? (/It falls on ([^.]+)/.exec(base(`how many days until ${state.event}`) ?? "") ?? [])[1]; return out ? { ...state, answer: out.replace(/^([A-Z][a-z]+day, [A-Z][a-z]+ \d{1,2}, \d{4})$/, "**$1**.") } : null;
  },
};
const later = { start: said => /^what time (?:will it be|is it|would it be) (?:in|after) .*(?:hours?|minutes?)/.test(said) ? { later: 1 } : null, next(said, state, { base }) { const m = /^(?:(?:and|what about|how about|or) )*(?:in |after |what about )(\d{1,2}(?:\.\d+)? (?:hours?|minutes?)(?: (?:and )?\d{1,2} minutes?)?)$/.exec(said), out = m && base(`what time will it be in ${m[1]}`); return out ? { ...state, answer: out } : null; } };
const sleep = {
  start(said) { const m = /\b(?:wake|get|be|alarm|woke)(?: is)?(?: set)?(?: up)?(?: (?:at|by|for))+ (\d{1,2}(?::\d\d)?(?: ?[ap]\.?m\.?)?)/.exec(said); return m && /\b(?:sleep|bed|up|alarm)\b/.test(said) ? { up: m[1] } : null; },
  next(said, state, { base }) { const m = /^(?:and |so |then )?(?:what time|when) (?:should|do|would|must) i (?:need to |have to )?(?:go to (?:bed|sleep)|be (?:asleep|in bed)|sleep)(?: (?:to get|for|if i want|to have))? ?(\d{1,2}(?:\.\d+)? hours)?(?: of sleep| sleep)?$/.exec(said), out = m && base(`when should i go to bed to get ${m[1] ?? "8 hours"}${m[1] ? "" : " of sleep"} if i wake up at ${state.up}`); return out ? { ...state, answer: out } : null; },
};

const KINDS = { bill, purse, renting, wage, shift, trip, far, unit, glasses, mean, roman, cup, body, room, price, aside, loan, grows, goods, change, raise, ratio, share, tank, monthly, born, leaving, there, until, later, sleep };
const THANKS = /^(?:(?:ok|okay|thanks|thank you|cool|great|got it|good|nice|wow|perfect|awesome|hm+|huh|yes|yeah|oh|really|that's (?:good|a lot|great|cool))[ ,!.]*)+$/;
/** "The 15th": the next one. */
const monthDay = (text, now) => { const m = /^the (\d{1,2})(?:st|nd|rd|th)?$/.exec(text); if (!m) return null; const day = new Date(now.getFullYear(), now.getMonth(), num(m[1])); if (day <= now) day.setMonth(day.getMonth() + 1); return day.getDate() === num(m[1]) ? day : null; };
/** What is asked with nothing before it, by a name the app knows. */
function alone(said, { base, now }) {
  let m; const day = workday(said); if (day) return base(day) ?? "";
  if ((m = whole(`how long (?:until|till|til|before) (?:my |our |the )?[a-z ]{3,30} (?:starts?|begins?|ends?|is|opens?|closes?|is over) (?:at )?${CLOCK}`).exec(said))) return base(`how long until ${m[1]}`) ?? "";
  if ((m = whole(`hal(?:ve|f) (${CUP})`).exec(said.replace(/(\d) and (?=\d\/\d)/, "$1 ")))) return base(`half of ${m[1]}`) ?? "";
  if ((m = whole(`how tall is ([4-7]) (\\d{1,2}) in (cm|centimeters|meters|inches)`).exec(said))) return base(`${m[1]} foot ${m[2]} in ${m[3]}`) ?? "";
  if (/^how many (?:more )?days (?:(?:are )?left |remain(?:ing)? |more )?(?:in|of|until the end of) (?:the|this) year$/.test(said)) return base("how many days left in the year") ?? "";
  if ((m = /^how old (?:will|would) i be in (20\d\d) if i (?:was|am) born (?:in )?((?:19|20)\d\d)$|^(?:i was|if i was|i'm|born) (?:born )?in ((?:19|20)\d\d),? how old will i be in (20\d\d)$/.exec(said))) { const then = num(m[1] ?? m[4]), year = num(m[2] ?? m[3]); return then > year ? `**${then - year}**, or ${then - year - 1} before your birthday that year.` : ""; }
  if ((m = whole(`how many ${D}[ -](pound|lb|gallon|foot|ounce|oz|liter|quart) ([a-z]+?)(?:s)?(?: (?:do i need|are|is that))* (?:for|in|to make|make|to get|equals?) ${D} (?:\\2)s?(?: of [a-z ]+)?`).exec(said)) && num(m[1])) { const out = num(m[4]) / num(m[1]); return `**${neat(Math.ceil(out - 1e-9), 0)} ${m[3]}s**${even(Number(out.toFixed(6))) ? "" : `. It comes to ${neat(out)}, so the last one stays partly full`}. That is ${neat(num(m[4]))} ÷ ${neat(num(m[1]))}.`; }
  if ((m = whole(`(?:i have |i've got |with )?${N} (?:left )?(?:to last me )?(?:until|till|til) (.{3,30}?),? (?:so )?how much (?:can|could|should|do) i (?:spend|have|use)(?: (?:a|per|each|every) day)?(?: a day)?`).exec(said)) && !/^\d{1,2}$/.test(m[2])) { const day = m[2].replace(/^(?:mon|tues|wednes|thurs|fri|satur|sun)day the (\d{1,2})(?:st|nd|rd|th)?$/, "the $1"), ends = monthDay(day, now), days = ends ? Math.round((ends - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5) : num(/([\d,]+) days?\b/.exec(base(`how many days until ${m[2]}`) ?? "")?.[1] ?? 0), cash = value => cashIn(signOf(said))(value); return days > 1 ? `About **${cash(Math.floor(num(m[1]) / days * 100) / 100)} a day**. That is ${cash(num(m[1]))} over ${many(days, "day")}, counting today.` : ""; }
  if (/^(?:when (?:is|does|do we)|what day is)(?: the)? (?:daylight savings?(?: time)?|the time change|time change|dst|daylight time)(?: (?:start|begin|end|this year|over))*$|^when do (?:we|i) (?:change|set|turn|move) (?:the|our|my) clocks?(?: (?:back|forward|ahead))?$|^when does the time change$/.test(said)) return base("when do the clocks change") ?? "";
  if ((m = whole(`(?:what(?:'s| is)? |how much is )?${PC} of ${PC}`).exec(said))) return `**${neat(num(m[1]) * num(m[2]) / 100, 4)}%**. ${m[1]}% of ${m[2]}% is ${neat(num(m[1]) / 100, 4)} × ${m[2]}%.`;
  if ((m = whole("(?:what(?:'s| is)? |how (?:big|long|much) is )?(?:(\\d{1,2}) )?(\\d{1,2})/(\\d{1,3})(?: of an)?(?: ?(?:inch|inches|in|\"))? (?:in|to|into) (mm|millimeters|millimetres|cm|centimeters)").exec(said)) && num(m[3]) && [2, 4, 8, 16, 32, 64].includes(num(m[3]))) { const inches = num(m[1] ?? 0) + num(m[2]) / num(m[3]), cm = /^c/.test(m[4]), out = inches * (cm ? 2.54 : 25.4); return `${m[1] ? `${m[1]} ` : ""}${m[2]}/${m[3]} inch is ${Math.abs(out - Number(out.toFixed(2))) < 1e-9 ? "" : "about "}**${neat(out)} ${cm ? "cm" : "mm"}**.`; }
  if ((m = whole(`(?:what(?:'s| is)? |how fast is )?${D} ?(?:kilometers?|kilometres?|km) ?(?:per|an|a|/) ?(?:hour|h)(?: (?:in|to) (?:miles(?: per hour)?|mph))?`).exec(said)) && /in |to |fast/.test(said)) return base(`${m[1]} km/h in mph`) ?? "";
  if ((m = whole("what(?:'s| is) ((?:xc|xl|l?x{0,3})(?:ix|iv|v?i{0,3}))(?: (?:in|as)(?: a)? numbers?| mean)?").exec(said)) && (m[1].length > 2 && m[1] !== "xxx" && m[1] !== "xxl")) return base(`${m[1]} in numbers`) ?? "";
  // "Is 12 for 8.99 better than 20 for 13.99": the price of one.
  if ((m = whole(`(?:which is (?:better|cheaper)|what's (?:better|cheaper|the better deal)|is)?,? ?${D}(?: [a-z]+)? for ${N},? (?:or|better than|cheaper than|a better deal than|vs\\.?|better or) ${D}(?: [a-z]+)? for ${N}(?: (?:better|cheaper|a better deal|which is (?:better|cheaper)))?`).exec(said)) && num(m[1]) && num(m[3])) { const a = num(m[2]) / num(m[1]), b = num(m[4]) / num(m[3]), cash = cashIn(signOf(said)), each = value => (value < 1 ? `${neat(value * 100, 1)} cents` : cash(cents(value))); return Math.abs(a - b) < 1e-6 ? `They cost the same, ${each(a)} each.` : `**${a < b ? `${m[1]} for ${cash(num(m[2]))}` : `${m[3]} for ${cash(num(m[4]))}`}** is the better deal: ${each(Math.min(a, b))} each, against ${each(Math.max(a, b))}.${a > b === num(m[3]) > num(m[1]) ? " Only if you use them all." : ""}`; }
  if ((m = whole(`(?:i (?:want|need) (?:an? )?${D}%?(?: in (?:the|my|this) class)?,? (?:and )?)?i have (?:an? )?${D}%?(?: (?:now|right now|in the class))?,? (?:and )?the final (?:is|counts(?: for)?|is worth) ${D}%(?: of (?:the|my) grade)?`).exec(said)) && m[1]) return base(`i have an ${m[2]}, the final is worth ${m[3]}%, what do i need to get a ${m[1]}`) ?? "";
  if ((m = whole(`(?:what(?:'s| is)? |how much is |how many is )?${N} in (quarters|dimes|nickels|pennies|twenties|tens|fives|half dollars)`).exec(said))) { const each = { quarters: 25, dimes: 10, nickels: 5, pennies: 1, twenties: 2000, tens: 1000, fives: 500, "half dollars": 50 }[m[2]], count = Math.round(num(m[1]) * 100) / each; return `**${neat(Math.floor(count), 0)} ${m[2]}**${even(count) ? "" : `, and ${money({ sign: "$" }, cents(num(m[1]) - Math.floor(count) * each / 100))} left over`}.`; }
  if ((m = whole("what year was it (\\d{1,4}) years ago").exec(said)) && num(m[1]) < now.getFullYear()) return `**${now.getFullYear() - num(m[1])}**.`;
  if ((m = whole("how many days old is (?:an? |my )?(\\d{1,3})[ -]year[ -]old").exec(said))) return `About **${neat(Math.round(num(m[1]) * 365.2425), 0)} days** on the birthday, and up to 365 more before the next one.`;
  return "";
}

function step(said, state, tools) {
  const next = state ? KINDS[state.kind].next(said, state, tools) : null; if (next) return { answer: "", ...next, kind: state.kind };
  for (const [kind, reader] of Object.entries(KINDS)) { const first = reader.start(said, tools); if (first) return { ...first, kind }; }
  return null;
}
/**
 * @param {string} text what was just said
 * @param {string[]} asks the owner's messages before it, oldest first
 * @param {(ask: string) => string|null|undefined} base what the app answers to a whole question
 * @returns {string} the answer, or ""
 */
export function sumReal(text, asks, base, now = new Date()) {
  const said = tidySum(text); if (!said || said.length > 120 || /[\n\r]/.test(String(text).trim())) return "";
  const tools = { base, now }, table = tableSum(said, asks.map(tidySum), base) || alone(said, tools); if (table) return table;
  let state = null, gap = 0;
  for (const ask of asks.slice(-8).map(tidySum)) { const next = ask && ask.length <= 120 ? step(ask, state, tools) : null; if (next) { state = { ...next, answer: "" }; gap = 0; } else if (!THANKS.test(ask) && ++gap > 1) state = null; }
  return step(said, state, tools)?.answer ?? "";
}
/** "What's my BMI" has an answer of its own, which asks for what was said two lines before. */
export const SOONER = /\b(?:bmi|body mass index)\b/i;
