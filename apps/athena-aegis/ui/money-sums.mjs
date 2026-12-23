/**
 * MONEY-1: the sums people do about money, worked out exactly: a tip, how long
 * a card takes to pay off, the monthly payment of a loan, how long to save for
 * something, what an hourly wage is a year. Only the arithmetic, no advice.
 * As with a bill, every figure in the message must have found its place.
 */
const N = "(?:about |around |roughly )?[$€£]? ?(\\d[\\d,]*(?:\\.\\d+)?)( ?k)?(?: ?(?:dollars?|bucks|euros?|pounds?|quid))?", RATE = "(\\d{1,2}(?:\\.\\d+)?) ?(?:%|percent)(?: (?:interest|apr|apy))?(?: rate)?";
const PER = { day: 365.25, week: 52, fortnight: 26, month: 12, year: 1 }, UNIT = "(day|week|fortnight|month|year)";
const value = (digits, k) => Number(digits.replaceAll(",", "")) * (k ? 1000 : 1);
const cents = amount => Math.round(Number((amount * 100).toFixed(4))) / 100;

/** Finds each figure once; what is left over must hold no other. */
function reader(text) {
  let rest = text;
  return { take: (...patterns) => { for (const pattern of patterns) { const m = pattern.exec(rest); if (m) { rest = `${rest.slice(0, m.index)} ~ ${rest.slice(m.index + m[0].length)}`; return m; } } return null; }, clean: () => !/\d/.test(rest), rest: () => rest };
}
const span = months => { const years = Math.floor(months / 12), left = months % 12; return [years && `${years} year${years === 1 ? "" : "s"}`, left && `${left} month${left === 1 ? "" : "s"}`].filter(Boolean).join(" and "); };

export function moneySum(text) {
  const said = String(text ?? "").toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, " ").trim();
  if (said.length > 240 || !/\d/.test(said)) return null;
  const sign = /[$€£]/.exec(said)?.[0] ?? "$", cash = (amount, whole = false) => sign + amount.toLocaleString("en-US", whole ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return tip(said, cash) ?? payoff(said, cash) ?? payment(said, cash) ?? saving(said, cash) ?? wage(said, cash) ?? null;
}

function tip(said, cash) {
  const m = new RegExp(`^(?:so |ok |hey )?(?:(?:how much|what)(?:'?s| is| should| do| would| to)?(?: i| we| you)?(?: a good| a normal| a fair| the)? (?:tip|leave (?:as|for) a tip)(?: be)?|tip)(?: (?:on|for))?(?: an?| the| my)?(?: bill| check| dinner| meal| tab)?(?: of| for| that was)? ${N}(?: bill| check| tab| meal| dinner)?\\??$`).exec(said);
  if (!m) return null;
  const bill = value(m[1], m[2]); if (!(bill > 0)) return null;
  const line = percent => `- ${percent}% is ${cash(cents(bill * percent / 100))}, ${cash(cents(bill * (1 + percent / 100)))} in all`;
  return `For a bill of ${cash(bill)}:\n\n${[15, 18, 20].map(line).join("\n")}`;
}

function payoff(said, cash) {
  if (!/\b(?:how long|how many months|when (?:will|would|do)|pay(?:ing)? (?:it |this |that )?off)\b/.test(said) || !/\b(?:owe|debt|credit card|card|loan|balance)\b/.test(said)) return null;
  const read = reader(said), rate = read.take(new RegExp(`(?:at |with |an? )?${RATE}`)), pay = read.take(new RegExp(`${N} (?:a|per|each|every|\\/) ?(month|week)\\b`), new RegExp(`${N} monthly\\b`)), debt = read.take(new RegExp(N));
  if (!rate || !pay || !debt || !read.clean() || /\bminimum\b/.test(said)) return null;
  const balance = value(debt[1], debt[2]), monthly = value(pay[1], pay[2]) * (pay[3] === "week" ? 52 / 12 : 1), r = Number(rate[1]) / 1200, first = balance * r;
  if (!(balance > 0 && monthly > 0) || balance <= monthly) return null;
  if (monthly <= first) return `It would never be paid off that way. At ${rate[1]}% a year, the interest on ${cash(balance)} is about ${cash(cents(first))} a month, and you pay ${cash(cents(monthly))}.`;
  // Month by month, as the bank does it: interest first, then the payment.
  let left = balance, months = 0, interest = 0;
  while (left > 0.005 && months < 1200) { const cost = left * r; interest += cost; left = left + cost - Math.min(monthly, left + cost); months++; }
  const more = Math.ceil(monthly * 1.5 / 10) * 10; let quick = balance, fast = 0, less = 0;
  while (quick > 0.005 && fast < 1200) { const cost = quick * r; less += cost; quick = quick + cost - Math.min(more, quick + cost); fast++; }
  return `About ${months > 12 ? `${months} months, that is ${span(months)}` : `${months} month${months === 1 ? "" : "s"}`}. You would pay about ${cash(interest, true)} in interest on top of the ${cash(balance, true)}. With ${cash(more, true)} a month it would take ${fast} months and cost about ${cash(less, true)} in interest. This counts ${rate[1]}% a year, no new spending and no fees.`;
}

function payment(said, cash) {
  if (!/\b(?:loan|mortgage|financ\w+|borrow)\b/.test(said) || !/\b(?:payments?|pay|monthly|a month|per month)\b/.test(said) || /\b(?:how long|pay (?:it )?off|refinanc\w+)\b/.test(said)) return null;
  const read = reader(said), rate = read.take(new RegExp(`(?:at |with |an? )?${RATE}`)), term = read.take(/(?:for|over|in|on)? ?(?:an? )?(\d{1,3})[ -]?(years?|yrs?|months?|mos?)\b/), down = read.take(new RegExp(`(?:with |and )?${N} down\\b`)), loan = read.take(new RegExp(N));
  if (!rate || !term || !loan || !read.clean()) return null;
  const sum = value(loan[1], loan[2]) - (down ? value(down[1], down[2]) : 0), months = Number(term[1]) * (/^y/.test(term[2]) ? 12 : 1), r = Number(rate[1]) / 1200;
  if (!(sum > 0 && months > 0 && months <= 600)) return null;
  const monthly = r ? sum * r / (1 - (1 + r) ** -months) : sum / months;
  return `About ${cash(cents(monthly))} a month for ${span(months)}. Over that time you pay about ${cash(monthly * months, true)}, of which ${cash(monthly * months - sum, true)} is interest.${/mortgage|house|home/.test(said) ? " Taxes and insurance come on top." : ""}`;
}

function saving(said, cash) {
  if (!/\b(?:sav(?:e|ing)|put(?:ting)? (?:away|aside|by))\b/.test(said) || !/\b(?:how long|how many (?:weeks|months|days|years)|when (?:will|would|do)|how much (?:do|should|would|must) i)\b/.test(said) || /%|percent|\binterest\b/.test(said)) return null;
  const read = reader(said), each = read.take(new RegExp(`${N} (?:a|per|each|every|\\/) ?${UNIT}\\b`)), have = read.take(new RegExp(`(?<!\\b(?:till|until|til|before|when)(?: i)?) (?:i )?(?:already )?have ${N}(?: already| saved)*`), new RegExp(`${N} (?:already|saved)`));
  const term = each ? null : read.take(/\b(?:in|within|over|by) (\d{1,3}) (days?|weeks?|months?|years?)\b/), goal = read.take(new RegExp(N));
  if (!goal || !read.clean()) return null;
  const left = value(goal[1], goal[2]) - (have ? value(have[1], have[2]) : 0); if (!(left > 0)) return null;
  if (term) { const unit = term[2].replace(/s$/, ""), many = Number(term[1]); return many ? `${cash(Math.ceil(left / many * 100 - 1e-6) / 100)} a ${unit} for ${many} ${unit}${many === 1 ? "" : "s"} makes ${cash(left)}.` : null; }
  if (!each) return null;
  const amount = value(each[1], each[2]), unit = each[3], many = Math.ceil(left / amount - 1e-9); if (!(amount > 0) || many > 5000) return null;
  const months = Math.round(many / PER[unit] * 12);
  return `${many} ${unit}${many === 1 ? "" : "s"}${unit !== "month" && unit !== "year" && months >= 2 ? `, so about ${span(months)}` : unit === "month" && many > 12 ? `, that is ${span(many)}` : ""}. That makes ${cash(amount * many + (have ? value(have[1], have[2]) : 0))}.`;
}

function wage(said, cash) {
  if (!/\bhow much is\b|\b(?:make|making|earn|earning|get paid|paid|salary|wage|pays|an hour|per hour|hourly)\b/.test(said) || /\b(?:tax\w*|take home|after|%|percent|overtime|rent|should)\b|%/.test(said)) return null;
  const read = reader(said), hours = read.take(/\b(?:for |at |working |i work )?(\d{1,2}(?:\.\d)?) (?:hours?|hrs?) (?:a|per|each) week\b/), hourly = read.take(new RegExp(`${N} ?(?:an|per|\\/|each) ?(?:hour|hr)\\b`), new RegExp(`${N} hourly\\b`)), yearly = hourly ? null : read.take(new RegExp(`${N} (?:a|per) (?:year|yr)\\b`), new RegExp(`${N} yearly\\b`));
  const asked = /\b(?:a|per|each) (year|month|week|hour)\b|\b(yearly|annually|annual|monthly|weekly|hourly)\b|\ban (hour)\b/.exec(read.rest()), week = Number(hours?.[1] ?? 40);
  if (!(hourly || yearly) || !read.clean() || !asked || !/\b(?:how much|what)\b/.test(said)) return null;
  const year = hourly ? value(hourly[1], hourly[2]) * week * 52 : value(yearly[1], yearly[2]), by = `${week} hours a week, all 52 weeks, before tax`;
  return hourly ? `About ${cash(year, true)} a year, ${cash(year / 12, true)} a month or ${cash(year / 52, true)} a week. That counts ${by}.` : `About ${cash(cents(year / 52 / week))} an hour, ${cash(year / 12, true)} a month or ${cash(year / 52, true)} a week. That counts ${by}.`;
}
