/**
 * MONEY-2: loans, mortgages and money that grows, in the words people use:
 * "mortgage on 300000 at 6.5% for 30 years", "car payment on 25000 at 7 percent
 * for 60 months", "15 vs 30 years", "how much can I borrow for 1500 a month",
 * "compound interest on 10000 at 4% for 20 years". A short question after an
 * answer ("and over 15 years?", "what if I pay 200 more a month") changes that
 * one figure and works it out again. Only the arithmetic, no advice.
 */
import { RegExp } from "./kept-pattern.mjs";
import { N, RATE, cashIn, cents, plainMoney, plural, reader, signOf, span, value } from "./money-read.mjs";

const PER = { week: 52, month: 12, year: 1 };
const HOUSE = /\b(?:mortgage|house|home|condo|flat|apartment)\b/, CAR = /\b(?:car|auto|truck|vehicle|suv|van|motorcycle|motorbike)\b/;
const LOAN = /\b(?:loans?|mortgages?|financ(?:e|ed|ing)|borrow(?:ed|ing)?|(?:car|auto|truck|house|home|boat|monthly) (?:payments?|note)|payments?(?: would| will)?(?: be| is)? (?:on|for|of))\b/;
// A question for advice or about a loan that is already running, and things that belong elsewhere.
const NOT_LOAN = /\b(?:refinanc\w*|good|bad|fair|normal|worth|afford|qualify|approved?|ago|since|owe|balance|left|remaining|so far|already|insurance|escrow|pmi|points?|fees?|closing|taxe?s?|deduct\w*|credit (?:card|score)|graphs?|charts?|plot|draw|explain|file|document|spreadsheet|sheet|remind\w*|save|saving|savings|invest\w*|rent(?:ing)?|minimum|balloon|variable|adjustable|biweekly|after \d+ (?:years?|months?))\b/;
const YEARS = /(?<![\d,.$€£])((?:\d{1,3}[ -]?(?:years?|yrs?|months?|mos?)?(?: ?(?:,|vs\.?|versus|or|and|to|compared (?:to|with)) ?(?:(?:or|and|an?|over|for) )*)){0,3}\d{1,3})[ -]?(years?|yrs?|months?|mos?)\b(?! old)/;

/** What a sentence says of a loan. Only what it names is in the answer; `null` when a figure has no place. */
function figures(said) {
  const read = reader(said.replace(/(?<![\d.,])(\d{1,2}(?:\.\d+)?) (or|vs\.?|versus|and) (?=\d{1,2}(?:\.\d+)? ?(?:%|percent))/g, "$1% $2 ")), found = {};
  const share = read.take(/(\d{1,2}(?:\.\d+)?) ?(?:%|percent) (?:as (?:a )?)?down\b(?: ?payment)?/, /\bdown ?payment (?:of |is |: ?)?(\d{1,2}(?:\.\d+)?) ?(?:%|percent)/, /\b(?:put|putting|pay|paying) down (\d{1,2}(?:\.\d+)?) ?(?:%|percent)/);
  const down = share ? null : read.take(new RegExp(`${N} (?:as (?:a )?)?down\\b(?: ?payment)?`), new RegExp(`\\bdown ?payment (?:of |is |: ?)?${N}`), new RegExp(`\\b(?:put|putting|pay|paying) down ${N}`));
  const trade = read.take(new RegExp(`${N} trade[ -]?in\\b`), new RegExp(`\\btrade[ -]?in (?:of |worth |is )?${N}`));
  if (share) found.share = Number(share[1]);
  if (down) found.down = value(down[1], down[2]);
  if (trade) found.trade = value(trade[1], trade[2]);
  const extra = read.take(new RegExp(`${N} (?:extra|more|on top) (?:(?:a|per|each|every) month|monthly)\\b`), new RegExp(`(?:an )?extra ${N} ?(?:(?:a|per|each|every|\\/) ?month|monthly)\\b`), new RegExp(`${N} ?(?:a|per|each|every|\\/) ?month (?:extra|more|on top)\\b`));
  if (extra) found.extra = value(extra[1], extra[2]);
  const each = read.take(new RegExp(`${N} ?(?:(?:a|per|each|every|\\/) ?month|monthly)\\b(?! payment)`));
  if (each) found.each = value(each[1], each[2]);
  const rates = []; for (let rate; rates.length < 4 && (rate = read.take(new RegExp(`(?:at |with |an? )?${RATE}`)));) rates.push(Number(rate[1]));
  const terms = read.take(YEARS);
  if (terms) { let unit = terms[2]; found.months = [...terms[1].matchAll(/(\d{1,3})[ -]?([ym][a-z]*)?/g)].reverse().map(([, many, own]) => Number(many) * (/^y/.test(unit = own ?? unit) ? 12 : 1)).reverse(); }
  if (!rates.length) { const bare = read.take(/\b(?:at|rate(?: of| is)?|interest(?: of| at)?) (\d{1,2}(?:\.\d+)?)(?![\d,.]*\d| ?(?:k\b|dollars?|euros?|pounds?|a\b|per\b|each\b|\/))/); if (bare) rates.push(Number(bare[1])); }
  if (rates.length) found.rates = rates;
  const sum = read.take(new RegExp(N)); if (sum) found.sum = value(sum[1], sum[2]);
  if (!read.clean() || found.months?.some(months => !(months > 0 && months <= 600))) return null;
  return { ...found, rest: read.rest() };
}

const monthly = (sum, rate, months) => { const r = rate / 1200; return r ? sum * r / (1 - (1 + r) ** -months) : sum / months; };
/** What a payment of so much a month pays back in that time. */
const pays = (each, rate, months) => { const r = rate / 1200; return r ? each * (1 - (1 + r) ** -months) / r : each * months; };
/** Month by month, as the bank does it: interest first, then the payment. Null when it never ends. */
function runDown(balance, rate, each) {
  const r = rate / 1200; if (each <= balance * r) return null;
  let left = balance, months = 0, interest = 0;
  while (left > 0.005 && months < 1200) { const cost = left * r; interest += cost; left = left + cost - Math.min(each, left + cost); months++; }
  return { months, interest };
}

/** "Mortgage on 300000 at 6.5% for 30 years" as a plan, or null. */
function loanPlan(said) {
  if (!LOAN.test(said) || NOT_LOAN.test(said) || /\bhow much (?:interest )?(?:a|per) year\b/.test(said)) return null;
  // "I took out a loan of 20000 for 4 years" is news, not a question.
  if (!/\?|\b(?:how|what|whats|calculate|work out|figure|tell me|compare|vs|versus|if|payments?|cost|should|which|better)\b|^(?:an? |my |the )?(?:[$€£]|\d|mortgage|loan|car|auto|home|house|boat|financ)/.test(said)) return null;
  const found = figures(said); if (!found?.sum || found.each) return null;
  const { sum, share = 0, trade = 0, extra = 0, rest } = found, house = HOUSE.test(said), car = CAR.test(said), down = share ? sum * share / 100 : found.down ?? 0;
  const several = (found.months?.length ?? 0) > 1 || (found.rates?.length ?? 0) > 1;
  if (/\b(?:should|better|best|cheaper|which)\b/.test(rest) && !several || /\b(?:how long|pay (?:it )?off)\b/.test(rest) && !extra) return null;
  const months = found.months ?? (house ? [180, 360] : car ? [48, 60, 72] : null), rates = found.rates ?? (house ? [5, 6, 7] : car ? [5, 7, 10] : [0, 10, 20]);
  if (!months || !found.rates && !found.months || down + trade >= sum) return null;
  return { kind: "loan", sign: signOf(said), sum, share, down, trade, extra, months, rates, asked: !!found.rates, house };
}
function sayLoan(plan) {
  const cash = cashIn(plan.sign), { sum, months, rates, extra } = plan, less = (plan.share ? sum * plan.share / 100 : plan.down) + plan.trade, owed = sum - less; if (!(owed > 0)) return null;
  const tail = plan.house ? " Taxes and insurance come on top." : "", took = less ? ` That is for a loan of ${cash(owed, true)}, after ${[plan.share ? `${plan.share}% (${cash(sum * plan.share / 100, true)}) down` : plan.down ? `${cash(plan.down, true)} down` : "", plan.trade ? `${cash(plan.trade, true)} for the trade-in` : ""].filter(Boolean).join(" and ")}.` : "";
  if (months.length * rates.length > 1) {
    const rows = months.flatMap(time => rates.map(rate => ({ time, rate, each: monthly(owed, rate, time) }))); if (rows.length > 6) return null;
    const quicker = ({ time, rate, each }) => { const fast = runDown(owed, rate, each + extra); return `. With ${cash(extra, Number.isInteger(extra))} more a month: ${span(fast.months)}, ${cash(fast.interest, true)} interest`; };
    const line = row => `- ${rates.length > 1 && months.length === 1 ? `${row.rate}%` : `${span(row.time)}${rates.length > 1 ? ` at ${row.rate}%` : ""}`}: **${cash(cents(row.each))} a month**, ${cash(row.each * row.time - owed, true)} interest in all${extra ? quicker(row) : ""}`;
    const head = !plan.asked ? `You did not name a rate, so here are three, for ${cash(owed, true)} over ${span(months[0])}:` : `For a loan of ${cash(owed, true)}${rates.length === 1 ? ` at ${rates[0]}%` : months.length === 1 ? ` over ${span(months[0])}` : ""}:`;
    const [a, b] = rows, gap = rows.length === 2 && plan.asked ? months.length > 1 ? (a.time < b.time ? [a, b] : [b, a]) : null : null;
    const words = gap ? `\n\nOver ${span(gap[0].time)} you pay ${cash(cents(cents(gap[0].each) - cents(gap[1].each)))} more each month and ${cash(gap[1].each * gap[1].time - gap[0].each * gap[0].time, true)} less in all.` : "";
    return `${head}\n\n${rows.map(line).join("\n")}${words}${plan.asked ? "" : "\n\nTell me your rate and I'll work it out exactly."}${tail && (words || !plan.asked ? tail : `\n\n${tail.trim()}`)}`;
  }
  const [time] = months, [rate] = rates, each = monthly(owed, rate, time), cost = each * time - owed;
  let more = "";
  if (extra) { const fast = runDown(owed, rate, each + extra), sooner = time - fast.months; more = ` With ${cash(extra, Number.isInteger(extra))} more a month it is paid off after ${span(fast.months)}${sooner > 0 ? `, ${span(sooner)} sooner` : ""}${cost - fast.interest >= 1 ? `, and costs about ${cash(cost - fast.interest, true)} less in interest` : ""}.`; }
  return `About ${cash(cents(each))} a month for ${span(time)}. Over that time you pay about ${cash(each * time, true)}, of which ${cash(Math.max(0, cost), true)} is interest.${took}${more}${tail}`;
}

/** "How much can I borrow for 1500 a month at 6.5% for 30 years". */
function borrowPlan(said) {
  if (!/\bhow (?:much|big|large)\b.{0,24}\b(?:borrow|finance|loan|mortgage)\b|\b(?:what|how much) (?:size )?(?:of )?(?:an? )?(?:loan|mortgage|house|car) (?:can|could|would|will|does|do)\b/.test(said) || /\b(?:refinanc\w*|qualify|salary|income|make|earn|a year|per year|owe|left|taxe?s?|insurance)\b/.test(said)) return null;
  const found = figures(said); if (!found?.each || found.sum || found.extra || found.share) return null;
  const house = HOUSE.test(said), months = found.months ?? (house ? [360] : null), rates = found.rates ?? (house ? [5, 6, 7] : null);
  if (found.months && !rates || found.rates && !months || months && months.length * rates.length > 6) return null;
  return { kind: "borrow", sign: signOf(said), each: found.each, down: (found.down ?? 0) + (found.trade ?? 0), months, rates, house };
}
function sayBorrow(plan) {
  const cash = cashIn(plan.sign), { months, rates, each, down } = plan, sum = (rate, time) => Math.floor(pays(each, rate, time) / 100) * 100, price = loan => down ? `, so a price of ${cash(loan + down, true)} with your ${cash(down, true)} down` : "";
  const tail = `${plan.house ? " Taxes and insurance come on top of that payment." : ""} What a lender agrees to also depends on your income and other debts.`;
  const paid = cash(each, Number.isInteger(each)), line = (rate, time, what = "") => `- ${what}at ${rate}% over ${span(time)}: **${cash(sum(rate, time), true)}**${price(sum(rate, time))}`;
  // Neither the rate nor the time was named: what it would be for the two loans people mean.
  if (!months) return `That depends on the rate and the time. ${paid} a month pays back, for example:\n\n${line(7, 60, "a car loan ")}\n${line(6, 360, "a mortgage ")}\n\nTell me your rate and how many years, and I'll work it out exactly.${tail}`;
  if (months.length * rates.length === 1) return `About **${cash(sum(rates[0], months[0]), true)}**${price(sum(rates[0], months[0]))}. Paid back at ${rates[0]}% over ${span(months[0])}, that is ${paid} a month.${tail}`;
  return `What ${paid} a month pays back:\n\n${months.flatMap(time => rates.map(rate => line(rate, time))).join("\n")}\n\n${tail.trim()}`;
}

/** How long a debt takes at so much a month. */
function payoffPlan(said) {
  if (!/\b(?:how long|how many months|when (?:will|would|do)|pay(?:ing)? (?:it |this |that )?off)\b/.test(said) || !/\b(?:owe|debt|credit card|card|loan|balance|mortgage|pay(?:ing)? (?:it )?off)\b/.test(said)) return null;
  const read = reader(said), rate = read.take(new RegExp(`(?:at |with |an? )?${RATE}`)), pay = read.take(new RegExp(`${N} (?:a|per|each|every|\\/) ?(month|week)\\b`), new RegExp(`${N} monthly\\b`)), debt = read.take(new RegExp(N));
  if (!rate || !pay || !debt || !read.clean() || /\bminimum\b/.test(said)) return null;
  return { kind: "payoff", sign: signOf(said), balance: value(debt[1], debt[2]), each: value(pay[1], pay[2]) * (pay[3] === "week" ? 52 / 12 : 1), rate: Number(rate[1]) };
}
function sayPayoff({ sign, balance, each, rate }) {
  const cash = cashIn(sign), first = balance * rate / 1200; if (!(balance > 0 && each > 0) || balance <= each) return null;
  if (each <= first) return `It would never be paid off that way. At ${rate}% a year, the interest on ${cash(balance)} is about ${cash(cents(first))} a month, and you pay ${cash(cents(each))}.`;
  const { months, interest } = runDown(balance, rate, each), more = Math.ceil(each * 1.5 / 10) * 10, fast = runDown(balance, rate, more);
  return `About ${months > 12 ? `${months} months, that is ${span(months)}` : plural(months, "month")}. You would pay about ${cash(interest, true)} in interest on top of the ${cash(balance, true)}. With ${cash(more, true)} a month it would take ${plural(fast.months, "month")} and cost about ${cash(fast.interest, true)} in interest. This counts ${rate}% a year, no new spending and no fees.`;
}

const TERM = /\b(?:in|after|for|over|within) (\d{1,3}|a|one) ?(months?|years?|yrs?|weeks?)\b/, OFTEN = { yearly: 1, annually: 1, quarterly: 4, monthly: 12, weekly: 52, daily: 365 };
const NOT_GROW = /\b(?:how long|need to|do i need|should i|must i|goal|left|ago|since|inflation|loans?|mortgages?|borrow\w*|owe|debt|credit cards?|best|good|safe\w*|where|which|ways?|tips|worth it|graphs?|charts?|plot|draw|explain)\b/;
/** Money put aside once or every month: "if I save 100 a month, how much in 10 years", "10000 at 4% for 20 years". */
function growPlan(said) {
  const often = /\bcompound(?:ed|ing)? (?:interest )?(yearly|annually|quarterly|monthly|weekly|daily)\b/.exec(said), text = often ? said.replace(often[0], "compound") : said;
  if (!/\b(?:sav(?:e|es|ing|ings)|put(?:ting)? (?:away|aside|by|in)|invest\w*|set(?:ting)? aside|deposit\w*|compound\w*|interest|grow\w*|earn|worth|retire\w*)\b/.test(text) || NOT_GROW.test(text)) return null;
  const read = reader(text), rate = read.take(new RegExp(`(?:at |with |an? )?${RATE}`)), each = read.take(new RegExp(`${N} ?(?:a|per|each|every|\\/) ?(week|month|year)\\b`)), term = read.take(TERM, /()\b(?:per|a|each) (year)\b/);
  const have = each ? read.take(new RegExp(`(?:already )?have ${N}(?: already| saved| now)*`), new RegExp(`start(?:ing)? with ${N}`), new RegExp(`${N} (?:to start|now|already|up front)\\b`)) : read.take(new RegExp(N));
  if (!read.clean() || !(each && term?.[1] !== "" || have && rate) || !each && !have || each && !term) return null;
  if (!rate && !/\bhow much\b|\bwhat\b/.test(said) || !rate && often) return null;
  const many = Number(term?.[1]) || 1, word = term?.[2] ?? "year";
  return { kind: "grow", sign: signOf(said), first: have ? value(have[1], have[2]) : 0, each: each ? value(each[1], each[2]) : 0, unit: each?.[3] ?? "", rate: rate ? Number(rate[1]) : null, many, word, often: often ? OFTEN[often[1]] : 1, simple: /\bsimple\b/.test(said), gain: /\bhow much (?:interest|will i earn|do i earn|does it earn)\b|^(?:what(?:'s| is| would be)? (?:the )?)interest\b/.test(said) };
}
function sayGrow({ sign, first, each, unit, rate, many, word, often, simple, gain }) {
  const cash = cashIn(sign), years = /^y/.test(word) ? many : /^m/.test(word) ? many / 12 : many / 52, when = `${many} ${word}`; if (!(years > 0 && years <= 100)) return null;
  if (!each) {
    if (rate === null || !(first > 0)) return null;
    const end = simple ? first * (1 + rate * years / 100) : first * (1 + rate / 100 / often) ** (often * years), fine = end - first < 1000;
    const how = simple ? "simple interest, so only on what you put in" : `interest added ${{ 1: "once a year", 4: "every three months", 12: "every month", 52: "every week", 365: "every day" }[often]}`;
    if (gain) return `**${cash(cents(end - first), !fine)}** in interest after ${when} at ${rate}% a year, so ${cash(cents(end), !fine)} in all. This counts ${how}, and no tax.`;
    return `**${cash(cents(end), !fine)}** after ${when} at ${rate}% a year. ${cash(cents(end - first), !fine)} of it is interest. This counts ${how}, and no tax.`;
  }
  const times = Math.round(years * PER[unit]), put = first + each * times; if (!(each > 0 && times > 0 && times <= 5200)) return null;
  const grown = percent => { const r = percent / 100 / PER[unit]; return first * (1 + r) ** times + (r ? each * ((1 + r) ** times - 1) / r : each * times); };
  if (rate !== null) return `About **${cash(grown(rate), true)}** after ${when} at ${rate}% a year. You put in ${cash(put, true)} of it, and ${cash(grown(rate) - put, true)} is growth. A real return goes up and down.`;
  return `**${cash(put, true)}** after ${when}, without interest.${years >= 1 ? ` In a savings account with 4% a year it would be about ${cash(grown(4), true)}.` : ""}`;
}

/** "How long to double my money at 6%". */
function doubling(said) {
  if (!/\bdoubl(?:e|es|ing)\b/.test(said) || !/\b(?:money|savings?|investments?|how long|when)\b/.test(said) || /\b(?:should|safe\w*|best|fast(?:est)?)\b/.test(said)) return null;
  const read = reader(said), rate = read.take(new RegExp(RATE)); read.take(new RegExp(N)); if (!rate || !read.clean() || !(Number(rate[1]) > 0)) return null;
  const years = Math.log(2) / Math.log(1 + Number(rate[1]) / 100);
  return `About **${plural(Math.round(years * 10) / 10, "year")}** at ${rate[1]}% a year, when the interest stays in and earns interest too.`;
}

/** Asks to do something with the words, not to work them out. */
export const NOT_A_SUM = /^(?:(?:please|can you|could you|hey) )*(?:translate|write|email|text|send|add|remind|search|look up|google|read|spell|say)\b/;

const PLANS = [payoffPlan, borrowPlan, loanPlan, growPlan], SAY = { payoff: sayPayoff, borrow: sayBorrow, loan: sayLoan, grow: sayGrow };
function planOf(said) { if (said.length > 240 || !/\d/.test(said) || NOT_A_SUM.test(said)) return null; for (const plan of PLANS) { const found = plan(said); if (found) return found; } return null; }
/** The answer to a whole question about a loan or savings, or null. */
export function loanSum(text) { const said = plainMoney(text), plan = planOf(said); return plan ? SAY[plan.kind](plan) : /\d/.test(said) && said.length <= 240 && !NOT_A_SUM.test(said) ? doubling(said) : null; }

// ---- "And over 15 years?" ---------------------------------------------------
const SMALL = /^(?:and|ok|okay|so|now|but|hmm|then|well|what|whats|what's|is|it|about|if|how|same|thing|try|make|with|at|over|for|in|i|we|a|an|the|my|put|puts|paid|pay|paying|only|just|did|do|does|would|will|be|that|then|month|monthly|each|every|per|year|years|interest|rate|loan|mortgage|instead|of|rather|than|to|down|payment|please|much|could|can|had|got|get|were|was|borrow|borrowed|save|saved|saving|invest|invested|or|extra|more|add|added|~|start|started|starting)$/;
function changed(plan, text) {
  const said = plainMoney(text).replace(/[?!.]+$/, ""), start = /^(?:(?:and|ok|okay|so|now|but|hmm|then|well)[, ]+)*(?:what (?:about|if|is it|would it be)|whats it|what's it|how about|how much|same|try|make it|if|with|at|over|for|and|in)\b/.test(said);
  if (said.length > 90 || !/\d/.test(said) || !start && !/^(?:and|ok|so|but|now)\b/.test(said)) return null;
  const { rest, ...found } = figures(said) ?? {}; if (!rest || rest.replace(/[,;:?]/g, " ").split(" ").some(word => word && !SMALL.test(word))) return null;
  if (found.sum >= 1900 && found.sum < 2100 && !/[$€£]|dollars?|euros?|\bk\b/.test(said)) return null;
  const { sum, each, extra, months, rates, down, share, trade } = found, next = { ...plan, ...(/[$€£]/.test(said) ? { sign: signOf(said) } : {}) };
  if (plan.kind === "loan") {
    if (sum !== undefined) next.sum = sum;
    if (months) next.months = months; if (rates) Object.assign(next, { rates, asked: true });
    if (down !== undefined) Object.assign(next, { down, share: 0 }); if (share !== undefined) Object.assign(next, { share, down: 0 }); if (trade !== undefined) next.trade = trade;
    if (extra !== undefined) next.extra = extra;
    // "What if I pay 2500 a month": what goes over the payment is the extra.
    if (each !== undefined) { const owed = next.sum - (next.share ? next.sum * next.share / 100 : next.down) - next.trade; next.extra = cents(each - cents(monthly(owed, next.rates[0], next.months[0]))); if (!(next.extra > 0) || next.months.length * next.rates.length > 1) return PASS; }
    return next;
  }
  if (down !== undefined && plan.kind !== "borrow" || share !== undefined || trade !== undefined) return PASS;
  if (plan.kind === "borrow") return sum !== undefined || extra !== undefined ? PASS : { ...next, ...(months && { months }), ...(rates && { rates }), ...(down !== undefined && { down }), ...(each !== undefined && { each }) };
  if (rates?.length > 1 || months?.length > 1) return PASS;
  if (plan.kind === "payoff") return months ? PASS : { ...next, ...(sum !== undefined && { balance: sum }), ...(rates && { rate: rates[0] }), each: each ?? plan.each + (extra ?? 0) };
  if (extra !== undefined && plan.unit !== "month" || each !== undefined && plan.unit === "week") return PASS;
  if (sum !== undefined && plan.each && !/\bstart/.test(said)) return PASS;
  return { ...next, ...(sum !== undefined && { first: sum }), ...(rates && { rate: rates[0] }), ...(months && (months[0] % 12 ? { many: months[0], word: "months" } : { many: months[0] / 12, word: months[0] === 12 ? "year" : "years" })), ...(each !== undefined && { each, unit: "month" }), ...(extra !== undefined && { each: plan.each + extra }) };
}
/** A step she could not work out is passed over; words about something else end the chain. */
const PASS = Symbol("pass");
/** A short question after a sum: `asks` are the owner's messages before it, oldest first. */
export function nextLoanSum(text, asks = []) {
  const chain = []; let plan = null;
  for (const ask of asks.slice(-12).reverse()) {
    if ((plan = planOf(plainMoney(ask)))) break;
    if (!/^\W*(?:thanks?|thank you|ok|okay|wow|nice|great|cool|hmm+|got it)\W*$/i.test(ask)) chain.unshift(ask);
  }
  if (!plan) return null;
  for (const [at, ask] of [...chain, text].entries()) {
    const next = changed(plan, ask); if (!next || next === PASS && at === chain.length) return null;
    if (next !== PASS) plan = next;
  }
  return SAY[plan.kind](plan);
}
