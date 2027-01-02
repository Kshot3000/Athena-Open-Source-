/**
 * MONEY-1: the sums people do about money, worked out exactly: a tip, how long
 * a card takes to pay off, the monthly payment of a loan, how long to save for
 * something, what an hourly wage is a year, what is left of a day's pay after tax or
 * of a month's after the bills. Only the arithmetic, no advice.
 * As with a bill, every figure in the message must have found its place.
 */
import { RegExp } from "./kept-pattern.mjs";
import { nextDate } from "./named-days.mjs";
import { N, cashIn, cents, plainMoney, plural, reader, signOf, span, value } from "./money-read.mjs";
import { loanSum } from "./loan-sums.mjs";
import { priceSum } from "./price-sums.mjs";

const PER = { day: 365.25, week: 52, fortnight: 26, month: 12, year: 1 }, UNIT = "(day|week|fortnight|month|year)";

export function moneySum(text, now = new Date()) {
  const said = plainMoney(text);
  if (said.length > 240 || !/\d/.test(said)) return null;
  const cash = cashIn(signOf(said));
  return tip(said, cash) ?? loanSum(said) ?? saving(said, cash, now) ?? priceSum(said) ?? wage(said, cash) ?? keeps(said, cash) ?? leftOver(said, cash);
}

function tip(said, cash) {
  const m = new RegExp(`^(?:so |ok |hey )?(?:(?:how much|what)(?:'?s| is| should| do| would| to)?(?: i| we| you)?(?: a good| a normal| a fair| the)? (?:tip|leave (?:as|for) a tip)(?: be)?|tip)(?: (?:on|for))?(?: an?| the| my)?(?: bill| check| dinner| meal| tab)?(?: of| for| that was)? ${N}(?: bill| check| tab| meal| dinner)?\\??$`).exec(said);
  if (!m) return null;
  const bill = value(m[1], m[2]); if (!(bill > 0)) return null;
  const line = percent => `- ${percent}% is ${cash(cents(bill * percent / 100))}, ${cash(cents(bill * (1 + percent / 100)))} in all`;
  return `For a bill of ${cash(bill)}:\n\n${[15, 18, 20].map(line).join("\n")}`;
}

/** "By June", "before Christmas", "by the end of the year" as a day, or null. */
function dayNamed(said, now) {
  const m = /\b(?:by|before|until|till|for|til) (?:the )?((?:end of |start of |beginning of )?(?:the |this |next )?[a-z][a-z' ]*?(?: \d{1,2}(?:st|nd|rd|th)?)?(?:,? 20\d\d)?|\d{1,2}(?:st|nd|rd|th)? (?:of )?[a-z]+)(?=$|[,?.!;]| ~| (?:how|i|what|if|and|to)\b)/.exec(said); if (!m) return null;
  const last = /^end of /.test(m[1]), name = m[1].replace(/^(?:end|start|beginning) of (?:the )?/, ""), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (last && /^(?:this )?year$/.test(name) || name === "year end") return { day: new Date(now.getFullYear(), 11, 31), words: m[0] };
  if (/^next year$/.test(name)) return { day: new Date(now.getFullYear() + 1, last ? 11 : 0, last ? 31 : 1), words: m[0] };
  const month = /^(?:next |this )?([a-z]+)( 20\d\d)?$/.exec(name), first = month && nextDate(`${month[1]} 1${month[2] ? `,${month[2]}` : ""}`, now);
  if (first) return { day: last ? new Date(first.getFullYear(), first.getMonth() + 1, 0) : first, words: m[0] };
  let day = nextDate(name, now) ?? nextDate(name.replace(/^next /, ""), now);
  // In the week before Christmas, "next Christmas" is the one after.
  if (day && /^next /.test(name) && day - today < 30 * 864e5) day = nextDate(name.replace(/^next /, ""), new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1));
  return day && day > today ? { day, words: m[0] } : null;
}

function saving(said, cash, now) {
  if (!/\b(?:sav(?:e|ing)|put(?:ting)? (?:away|aside|by))\b/.test(said) || !/\b(?:how long|how many (?:weeks|months|days|years)|when (?:will|would|do)|how much (?:do|should|would|must) i|how much (?:a|per|each|every) (?:day|week|month))\b|^(?:i(?:'m| am)? (?:want|need|have|would like|trying|hope|plan)|i'd like|help me) (?:to )?save (?:up )?[$€£]?\d.* (?:by|before|until|in|within) /.test(said) || /%|percent|\binterest\b/.test(said)) return null;
  const by = dayNamed(said, now), read = reader(by ? said.replace(by.words, "~") : said), each = read.take(new RegExp(`${N} (?:a|per|each|every|\\/) ?${UNIT}\\b`)), have = read.take(new RegExp(`(?<!\\b(?:till|until|til|before|when|to)(?: i)?) (?:i )?(?:already )?have ${N}(?: already| saved)*`), new RegExp(`${N} (?:already|saved)`));
  const term = each ? null : read.take(/\b(?:in|within|over|by) (\d{1,3}) (days?|weeks?|months?|years?)\b/), goal = read.take(new RegExp(N));
  if (!goal || !read.clean()) return null;
  const left = value(goal[1], goal[2]) - (have ? value(have[1], have[2]) : 0); if (!(left > 0)) return null;
  // "A month for 5000 in 2 years": the answer is a month's share, not a year's.
  const asked = /\b(?:a|per|each|every) (day|week|month)\b/.exec(read.rest())?.[1];
  if (term) { const own = term[2].replace(/s$/, ""), unit = asked ?? own, many = Math.round(Number(term[1]) * PER[unit] / PER[own]); return many ? `${cash(Math.ceil(left / many * 100 - 1e-6) / 100)} a ${unit} for ${many} ${unit}${many === 1 ? "" : "s"} makes ${cash(left)}.` : null; }
  if (!each && by) {
    const days = Math.round((by.day - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5), unit = asked ?? (days < 60 ? "week" : "month"), many = Math.max(1, unit === "month" ? Math.round(days / (365.25 / 12)) : Math.floor(days / (365.25 / PER[unit]) + .05)); if (!(days > 0)) return null;
    return `${cash(Math.ceil(left / many * 100 - 1e-6) / 100)} a ${unit} for ${plural(many, unit)} makes ${cash(left)} by ${by.day.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.`;
  }
  if (!each) return null;
  const amount = value(each[1], each[2]), unit = each[3], many = Math.ceil(left / amount - 1e-9); if (!(amount > 0) || many > 5000) return null;
  const months = Math.round(many / PER[unit] * 12);
  return `${many} ${unit}${many === 1 ? "" : "s"}${unit !== "month" && unit !== "year" && months >= 2 ? `, so about ${span(months)}` : unit === "month" && many > 12 ? `, that is ${span(many)}` : ""}. That makes ${cash(amount * many + (have ? value(have[1], have[2]) : 0))}.`;
}

function wage(said, cash) {
  if (!/\bhow much is\b|\b(?:make|making|earn|earning|get paid|paid|salary|wage|pays|an hour|per hour|hourly)\b/.test(said) || /\b(?:tax\w*|take home|after|%|percent|overtime|rent|should)\b|%/.test(said)) return null;
  const read = reader(said), hours = read.take(/\b(?:for |at |working |i work )?(\d{1,2}(?:\.\d)?) (?:hours?|hrs?) (?:a|per|each) week\b/), hourly = read.take(new RegExp(`${N} ?(?:an|per|\\/|each) ?(?:hour|hr)\\b`), new RegExp(`${N} hourly\\b`)), yearly = hourly ? null : read.take(new RegExp(`${N} (?:a|per) (?:year|yr)\\b`), new RegExp(`${N} yearly\\b`));
  const asked = /\b(?:a|per|each) (year|month|week|hour)\b|\b(yearly|annually|annual|monthly|weekly|hourly)\b|\ban (hour)\b/.exec(read.rest()), week = Number(hours?.[1] ?? 40);
  if (!(hourly || yearly) || !read.clean() || !asked || !/\b(?:how much|what(?:'?s)?)\b/.test(said)) return null;
  const year = hourly ? value(hourly[1], hourly[2]) * week * 52 : value(yearly[1], yearly[2]), by = `${week} hours a week, all 52 weeks, before tax`;
  return hourly ? `About ${cash(year, true)} a year, ${cash(year / 12, true)} a month or ${cash(year / 52, true)} a week. That counts ${by}.` : `About ${cash(cents(year / 52 / week))} an hour, ${cash(year / 12, true)} a month or ${cash(year / 52, true)} a week. That counts ${by}.`;
}

/** "I work 7.5 hours a day at 23.50 and they take 18%, how much is left per day". */
function keeps(said, cash) {
  if (!/\b(?:how much|what)\b/.test(said) || /\b(?:overtime|time and a half|loan|save|interest|tip)\b/.test(said)) return null;
  const read = reader(said), off = read.take(/\b(\d{1,2}(?:\.\d{1,2})?) ?(?:%|percent)/), hours = read.take(/\b(\d{1,2}(?:\.\d{1,2})?) ?(?:hours?|hrs?) (?:a|per|each|every) (day|week)\b/), days = read.take(/\b(\d) days? (?:a|per|each) week\b/);
  const rate = read.take(new RegExp(`${N} ?(?:an|per|\\/|each) ?(?:hour|hr)\\b`), new RegExp(`\\b(?:at|for|get|make|earn|paid) ${N}`));
  if (!off || !hours || !rate || !read.clean() || !/\b(?:tax\w*|takes?|taken|deduct\w*|withh\w+|goes|off|out|keep|left|after)\b/.test(said)) return null;
  const each = Number(hours[1]), pay = value(rate[1], rate[2]), left = 1 - Number(off[1]) / 100, unit = /\b(?:a|per|each|every) (day|week|month|year)\b/.exec(read.rest())?.[1] ?? (/\bweekly\b/.test(said) ? "week" : /\bmonthly\b/.test(said) ? "month" : hours[2]);
  if (!(each > 0 && each <= (hours[2] === "day" ? 24 : 100) && pay > 0)) return null;
  const week = hours[2] === "week" ? each : days ? each * Number(days[1]) : unit === "day" ? null : each * 5, long = unit === "day" ? hours[2] === "day" ? each : null : week * { week: 1, month: 52 / 12, year: 52 }[unit];
  if (!long) return null;
  const gross = long * pay, guess = hours[2] === "day" && !days && unit !== "day" ? ", with five working days a week" : "";
  return `**${cash(cents(gross * left))}** a ${unit}${guess}. ${unit === hours[2] ? `${each} hours at ${cash(pay)} is` : "Before that it is"} ${cash(cents(gross))}, and ${off[1]}% of it is ${cash(cents(gross) - cents(gross * left))}.`;
}

/** "I make 3200 a month, rent 1300, car 280, food 600, how much can I save". */
function leftOver(said, cash) {
  if (!/\bhow much (?:can|could|will|would|do|should|is|am|money)\b.{0,24}\b(?:save|left|spend|over|have)\b|\bwhat(?:'?s| is) left\b|\bhow much(?: is|'?s)? left\b/.test(said) || /%|percent|\bhow long\b|\bgoal\b/.test(said)) return null;
  const read = reader(said), income = read.take(new RegExp(`\\b(?:i|we)(?: only)? (?:make|earn|get|bring (?:home|in)|take home|have) ${N} ?(?:(?:a|per|each|every) )?(month|week|monthly|weekly)\\b`), new RegExp(`\\b(?:my |our )?(?:income|salary|pay|paycheck)(?: is|:)? ${N} ?(?:(?:a|per|each|every) )?(month|week|monthly|weekly)\\b`));
  if (!income) return null;
  const unit = income[3].replace("ly", ""), rest = read.rest(); if (new RegExp(`\\b(?:a|per|each|every) (?!${unit})(?:day|week|month|year)\\b|\\bdaily\\b|\\byearly\\b`).test(rest)) return null;
  const items = [], figure = new RegExp(`(?:^|[,.;~]|\\band\\b|\\bbut\\b) ?(?:my |the |our |i pay |we pay |i spend |a |an )*([a-z][a-z' -]{1,24}?)(?: is| are| costs?| for| of| payments?| bill| about| around|:)* ${N}(?: (?:a|per|each|every) ${unit})?(?= |,|\\.|;|$)`, "g");
  const after = rest.replace(figure, (all, name, digits, k) => { items.push([name.trim(), value(digits, k)]); return " ~ "; }).replace(figure, (all, name, digits, k) => { items.push([name.trim(), value(digits, k)]); return " ~ "; });
  if (!items.length || /\d/.test(after) || items.some(([name]) => /\b(?:save|left|goal|how|debt|owe)\b/.test(name))) return null;
  const all = items.reduce((sum, [, amount]) => sum + amount, 0), have = value(income[1], income[2]), left = have - all, short = amount => cash(amount, Number.isInteger(amount));
  const listed = items.map(([name, amount]) => `${name} ${short(amount)}`), named = listed.length > 1 ? `${listed.slice(0, -1).join(", ")} and ${listed.at(-1)} come to ${short(all)}` : `${listed[0]} goes`;
  return `${left >= 0 ? `**${short(left)}** a ${unit} is left.` : `You are **${short(-left)}** a ${unit} short.`} ${named[0].toUpperCase()}${named.slice(1)}${listed.length > 1 ? `, out of ${short(have)}` : ` off ${short(have)}`}.`;
}
