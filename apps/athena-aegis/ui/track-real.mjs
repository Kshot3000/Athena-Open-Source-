/**
 * TRACK-REAL-1: keeping track as people really talk about it. "Spent like 30
 * bucks at Target I think", "lunch was 14.50 plus a 3 dollar tip", "I returned
 * the shirt and got 25 back", "ran 3 miles in 28 minutes", "took it again,
 * 124/80", "slept like crap, maybe 5 hours", "what did I write about the job".
 * No rule read these, so they went to her model, which holds no log and said it
 * had kept them, or a wrong line was written down ("i got gas").
 *
 * - Most of it becomes what track.mjs keeps and answers already; she still says
 *   back what she wrote down. Fixed rules, English, nothing new is stored.
 * - What an owner never kept before is not kept by itself: she offers, and "yes"
 *   writes it down. In a free talk she does not even offer.
 * - What has no page of its own (calories, a mood, a headache) goes in the
 *   journal when the owner says so, and is counted from there.
 * - She sees no bank account and says so.
 * @returns {string | object | null} a sentence for the other readers, a request for track.mjs ({do:"told", told} holds its answer), or null
 */
import { readingSaid } from "./body-numbers.mjs";
import { kept } from "./kept-pattern.mjs";
import { home as homeCoin, plainHome } from "./money-abroad.mjs";
import { NAMES, amount, bySort, cash, dayWords, line, listed, parseTrackRequest, readQuick, total } from "./track.mjs";
import { COUNTS, EXERCISE, NUMBER as SPOKEN, PERIOD, capital, dateWords, dayStart, fits, moneyOf, moveOf, numberOf, periodOf, tidyWhat, withoutDay, withoutPeriod } from "./track-words.mjs";

// Numbers said in words are put in figures once (`figures`), so the patterns here stay short: a long one takes a slow phone a while to build.
const NUMBER = "(?:\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?|\\.\\d{1,2})", PAID = `(?:[$€£] ?${NUMBER}|${NUMBER}[ -]?(?:(?:dollars?|bucks?|usd|euros?|eur|pounds?|quid|gbp)\\b|[€£$])|${NUMBER})`;
const figures = text => COUNTS.test(text) && /[a-z]{3}/i.test(text) ? text.replace(kept(`(?<![\\w$€£.,-])(?:${SPOKEN})(?![\\w-])`, "gi"), (said, at) => /^\d/.test(said) || /^(?:an?|one)$/i.test(said) && !/^one (?:pounds?|dollars?|bucks?|glass|cups?|bottle|miles?|hours?|minutes?|cigarettes?|beers?|drinks?|pages?|sodas?|coffees?|kilos?|more)\b/i.test(text.slice(at)) ? said : String(numberOf(said))) : text;
const DAY = 86_400_000, flat = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|also|oh|well|um|uh|alright|athena|ugh|yay|wow|btw|actually|wait|then|just|plus)[,.! ]+)*(?:(?:can|could|would|will) you (?:please )?)?(?:please )?/i, TAIL = /(?:,? (?:please|pls|thanks|thank you|lol|too|as well|again|though))*[.!?\s]*$/i;
const whole = source => kept(`^(?:${source})$`, "i"), money = source => source.replaceAll("PAID", `(${PAID})`).replaceAll("NUM", `(${NUMBER})`);
const WE = "(?:i|we)(?:'ve| have|'m| am)?", YES = whole("(?:yes|yeah|yep|yup|sure|ok|okay|please do|do it|do that|go ahead|go for it|sounds good|yes please|(?:yes,? |sure,? )?(?:please )?(?:write|log|save|keep|put|note|track|record|add) (?:it|that|this|them|those|both)(?: down| in)?)"), NO = whole("(?:no|nope|nah|no thanks|no thank you|not now|don't|no need|leave it|never ?mind)");
const KEEP_IT = whole("(?:yes,? )?(?:write|log|save|keep|note|track|record) (?:it|that|this)(?: down)?(?: for me)?");
const cents = value => Math.round(value * 100) / 100, told = (reply, lately = null) => ({ do: "told", told: { reply, lately } });

/** The same sentence without what only says that somebody is guessing. */
const sure = text => flat(text).replace(/^i (?:think|believe|guess) (?=(?:the|my|it|that) )/i, "").replace(/^((?:i|we) |)(?:just )?(?:blew|dropped|wasted|burned|burnt|threw away|shelled out|forked over|(?:had to|ended up) pay(?:ing)?|ended up spending|had to spend) (?=[$€£]?(?:\d|an? |\w+ (?:dollars|bucks)).* (?:on|at|for) )/i, "$1spent ").replace(/\b(and|plus) another (?=[$€£]?\d)/gi, "$1 ").replace(/\bblown (?=.*\bon\b)/i, "spent ").replace(/ stuff(?=$| (?:this|last|today|yesterday))/i, "").replace(/\b(spent|paid|slept|got|had|drank|walked|ran|did|was|were|cost|only|just) (?:like|about|around|maybe|roughly|almost|nearly|probably|close to|something like|barely|only|a solid|a good)(?: (?:like|about|around|maybe))? (?=[$€£]?(?:\d|an? |half|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty))/gi, "$1 ")
  .replace(/,? (?:i think|i guess|i believe|or so|or something|give or take|probably|roughly|ish|in cash|cash|(?:on|with) my (?:credit |debit |visa |amex )?card)(?=$|[,.!])/gi, "")
  .replace(/(\d(?:\.\d\d)?(?: (?:dollars?|bucks?))?) (?:in )?cash (?=(?:on|at|for) )/gi, "$1 ").replace(/(\d)ish\b/gi, "$1");

// ── Money ───────────────────────────────────────────────────────
const NO_PRICE = /[|=:%+]|^(?:i|you|the other|me|he|she|we|they|make|write|create|spent|paid|cost|bought|got)\b|\b(?:at|on|to|by|of|from|for|is|are)$|\breceipt\b|\b(?:invoice|split|call|pay|pays|gets?|loses?|height|radius|base|ends|starts?|back|off|left|owe|owes|budget|salary|paycheck|paid|refund|discount|raise|bonus|loan|tip|tax|each|per|a (?:day|week|month|year)|every|timer|minutes?|hours?|people|guests|percent)\b/i;
const spentOn = (got, text) => ({ kind: "money", ...got, text });
/** "Shoes for 89.99 and socks for 12", "gas 40, groceries 85 and lunch 12", "15 at McDonald's, 60 on gas and 12 on beer". */
function several(text, ctx) {
  if (/^(?:make|create|draw|put|add|set|remind|solve|rank|start|show|plot|graph|chart|convert|invoice|bill|compare|sort|what|how|if|is|are|the total)\b/i.test(text)) return null;
  const bare = text.replace(kept(`^(?:${WE} )?(?:just |also )*(?:spent|paid|bought|got|ordered|picked up|grabbed)(?: for)? `, "i"), ""), verb = bare !== text;
  const parts = bare.split(/\s*[,;]\s*(?:and |plus )?|\s+(?:and|plus)\s+(?=.*\d)/i).filter(Boolean); if (parts.length < 2 || parts.length > 8) return null;
  const rows = parts.map(part => {
    const m = whole(money("(.{2,40}?)(?: (?:for|was|cost))? PAID")).exec(part), n = m ? null : whole(money("PAID (?:on|for|at) (.{2,40})")).exec(part), [what, paid] = m ? [m[1], m[2]] : n ? [n[2], n[1]] : []; if (!what) return null;
    const name = tidyWhat(what.replace(/^(?:bought|got|paid|spent)(?: for)? /i, "")), got = moneyOf(paid); return got && fits(name) && !NO_PRICE.test(name) && !/\d/.test(name) && name.split(" ").length < 5 && !(!got.unit && got.value >= 1900 && got.value < 2100) ? { row: spentOn(got, name), sure: !!got.unit || /\.\d\d/.test(paid), heads: !!m && / for \S+$/i.test(part) } : null;
  });
  // "Rent 900, food 450" is money for who talked of money just now. "Anna 12, Ben 5" is a game.
  const everyday = () => ctx.just("money") && rows.every(each => each.row.value >= 3) && !rows.some(each => each.heads) && rows.some(each => ctx.book.sortOf(each.row.text) !== "Other");
  if (!rows.every(Boolean) || !(verb || ctx.uses("money") || ctx.just("money")) || !(rows.some(each => each.sure) || verb && /\b(?:spent|paid)\b/i.test(text) || everyday())) return null;
  // "Tickets for 4 and socks for $12": four people.
  if (!/\b(?:spent|paid)\b/i.test(text) && rows.some(each => each.heads && !each.sure && each.row.value < 10) && !ctx.just("money")) return null;
  return rows.map(each => each.row);
}
const HEADS = { two: 2, three: 3, four: 4, five: 5, six: 6 };
/** How many pay, in "split with my roommate", "split it 3 ways", "with Sarah and Mike". */
function heads(words) {
  const n = /\b(\d|two|three|four|five|six) ways\b|\b(?:between|among) (?:the )?(\d|two|three|four|five|six)(?: of us)?\b/i.exec(words); if (n) return Number(HEADS[(n[1] ?? n[2]).toLowerCase()] ?? (n[1] ?? n[2]));
  const more = /\bwith (?:my |our )?(\d|two|three|four|five|six) /i.exec(words); if (more) return Number(HEADS[more[1].toLowerCase()] ?? more[1]) + 1;
  const who = /\bwith (.+)$/i.exec(words)?.[1]; return who ? 1 + who.split(/,| and /i).filter(part => part.trim()).length : 2;
}
function paid(text, ctx) {
  const { book, now, lately } = ctx, keep = (rows, at, more = {}) => ({ do: "keep", rows: rows.map(row => ({ ...row, at })), ...more });
  const { rest, at, stretch } = withoutDay(text, now); if (stretch || at === null || !COUNTS.test(rest) && !/\b(?:spend|spent|nothing)\b/i.test(rest)) return null; let m;
  if (/^(?:i |we )?(?:did not|didn't|have not|haven't)(?: spend| spent)? (?:anything|any money|a (?:dime|cent|penny))$|^(?:i |we )?(?:spent|spend) (?:nothing|zero|no money)$|^(?:it was a |had a )?no[- ]spend day$/i.test(rest)) {
    const from = dayStart(at).getTime(), rows = book.of("money", from, dayStart(at, 1).getTime()), day = dayWords(at, now); if (!ctx.uses("money")) return null;
    return told(rows.length ? `I have ${total(rows)} written down ${day}: ${listed(rows.slice(-5).map(line))}. If one of them is wrong, say “delete the ${rows.at(-1).text || "last expense"}”.` : `All right, then nothing is written down ${day === "today" ? "for today" : day}.`);
  }
  // "Lunch was 14.50 plus a 3 dollar tip", "spent 40 on dinner plus 20% tip".
  m = whole(money(`(?:${WE} )?(?:(?:spent|paid) PAID (?:on|for|at) (.{2,40}?)|(.{2,40}?) (?:was|cost(?: me| us)?|came to) PAID),? (?:plus|and|with|\\+)(?: (?:an?|the|left an?|gave an?))? (?:PAID(?: tip)?|(\\d{1,2})(?:%| percent) tip)(?: tip| on top)?`)).exec(rest);
  if (m && /\btip\b/i.test(rest)) { const base = moneyOf(m[1] ?? m[4]), tip = m[6] ? { value: (base?.value ?? 0) * Number(m[6]) / 100 } : moneyOf(m[5]), what = tidyWhat(m[2] ?? m[3]); if (base && tip && fits(what) && (base.unit || ctx.uses("money") || /\.\d\d/.test(m[1] ?? m[4]))) return keep([spentOn({ value: cents(base.value + tip.value), unit: base.unit || tip.unit || "" }, what)], at, { note: `The tip of ${cash(cents(tip.value), base.unit || tip.unit || book.unitFor("money", "", 1))} is in it.` }); }
  m = whole(money(`(?:${WE} )?(?:just )?(?:tipped (.{2,30}?) PAID|(?:gave|left) (.{2,30}?) (?:an? )?PAID tip|(?:gave|left) (?:an? )?PAID tip (?:for|to|at) (.{2,30}))`)).exec(rest);
  if (m) { const got = moneyOf(m[2] ?? m[4] ?? m[5]), who = flat(m[1] ?? m[3] ?? m[6]); if (got && fits(who) && (got.unit || ctx.uses("money"))) return keep([spentOn(got, `${who.replace(/^(?:my|the|our|an?) /i, "")} tip`)], at); }
  // "I paid 120 for groceries, split with my roommate".
  m = /^(.*\d.*?),? (?:and |but |which )?((?:we |i |going to |gonna )?(?:split|sharing|shared)(?: it| that| the bill)?(?: (?:with|between|among) .{2,40}| \w+ ways)?)$/i.exec(rest);
  if (m) { const got = parseTrackRequest(m[1], now, { book, lately }); if (got?.do === "keep" && got.rows.length === 1 && got.rows[0].kind === "money") { const many = heads(m[2]), one = got.rows[0], share = cents(one.value / many); if (many > 1 && many < 20) return { ...got, rows: [{ ...one, at }], note: `Split ${many === 2 ? "in two" : `${many} ways`}, your share is ${cash(share, one.unit || book.unitFor("money", "", 1))}. Say “only my share” and I write that instead.`, also: { share } }; } }
  m = whole(money(`(?:${WE} )?split (.{2,40}?)(?: with .{2,40}?)?,? (?:and )?my (?:half|share|part) (?:was|is|came to) PAID`)).exec(rest); if (m) { const got = moneyOf(m[2]), what = tidyWhat(m[1]); if (got && fits(what) && !/\d|\bways\b/.test(what)) return keep([spentOn(got, what)], at); }
  // "I paid 25 for a haircut, not 30": the haircut that is there, or a new one without the "not".
  m = whole(money(`(?:${WE} )?(?:only )?(?:spent|paid) PAID (?:on|for|at) (.{2,40}?),? (?:and )?not PAID`)).exec(rest);
  if (m) { const got = moneyOf(m[1]), what = tidyWhat(m[2]), held = got && fits(what) && book.spentOn(what, null, true).filter(row => row.value === moneyOf(m[3])?.value).at(-1); if (held) return { do: "fix", id: held.id, value: got.value }; if (got && fits(what)) return keep([spentOn(got, what)], at); }
  // "Put 20 for parking".
  m = ctx.uses("money") && whole(money("(?:put|add|log|mark|write|stick)(?: down| in)? PAID (?:for|on) (?:the |my )?(.{2,30})")).exec(rest);
  if (m) { const got = moneyOf(m[1]), what = tidyWhat(m[2]); if (got && fits(what) && (got.unit || got.value >= 5 && book.sortOf(what) !== "Other") && !/\b(?:list|timer|calendar|reminder|budget|bill)\b/i.test(what)) return keep([spentOn(got, what)], at); }
  // "I bought my kid a 15 dollar toy", "we went out to eat, 64 with tip", "12 dollars for lunch" when she asked for it.
  m = whole(money(`(?:${WE} )?(?:just )?(?:bought|got|grabbed|had)(?: (?:my [a-z]+|her|him|them|myself|us))? an? PAID ([a-z][a-z' -]{1,30})`)).exec(rest);
  if (m) { const got = moneyOf(m[1]), what = tidyWhat(m[2]); if (got?.unit && (got.unit !== "£" || book.last("money")?.unit === "£") && fits(what) && !NO_PRICE.test(what) && !/\b(?:bill|card|coupon|voucher|off|note)\b/i.test(what)) return keep([spentOn(got, what)], at); }
  m = whole(money(`(?:${WE} )?(?:just )?(went out to eat|ate out|went out for (.{2,30}?)|ate at (.{2,30}?)|went to (.{2,30}?)|had (?:dinner|lunch|breakfast|brunch|drinks)(?: (?:at|with) .{2,30}?)?)(?:,| and| -)+ (?:it was |it came to |it cost(?: us| me)? |we paid |i paid |we spent |i spent |paid |spent )?PAID(?: with (?:the )?tip| (?:in )?total| altogether| all in| for (?:the two of us|both of us|all of us|everyone))?`)).exec(rest);
  if (m) { const got = moneyOf(m[5]), what = tidyWhat(m[2] ?? m[3] ?? m[4] ?? (/^had /i.test(m[1]) ? m[1].slice(4) : "eating out")); if (got && fits(what) && (got.unit || ctx.uses("money"))) return keep([spentOn(got, what)], at); }
  m = ctx.uses("money") && (whole(money("(?:that |it )?(?:cost|ran|set) (?:me|us) (?:back )?PAID (?:to|for) (.{2,40})")).exec(rest) ?? whole(money("another PAID (?:on|for|at) (.{2,40})")).exec(rest)); if (m) { const got = moneyOf(m[1]), what = tidyWhat(m[2]); if (got && (got.unit || got.value >= 5) && fits(what)) return keep([spentOn(got, what)], at); }
  m = ctx.uses("money") && whole(money("(?:the |my |our )?(vet|dentist|doctor|haircut|hotel|flight|plumber|mechanic|babysitter|prescription|oil change|parking|uber|lyft|taxi|gas|groceries|dinner|lunch|breakfast|brunch|takeout) (?:was|were|came to|ran)(?: (?:me|us))? PAID")).exec(rest); if (m) { const got = moneyOf(m[2]); if (got && got.value >= 13) return keep([spentOn(got, m[1].toLowerCase())], at); }
  m = ctx.uses("money") && whole(money("([a-z][a-z' -]{1,30}?),? PAID (?:at|from) ([a-z][a-z' -]{1,30})")).exec(rest);
  if (m) { const got = moneyOf(m[2]), what = tidyWhat(`${m[1]} at ${m[3]}`); if (got && (got.unit || /\.\d\d/.test(m[2])) && fits(what) && !NO_PRICE.test(m[1])) return keep([spentOn(got, what)], at); }
  m = ctx.uses("money") && whole(money("(?:log|add|record|track|write down) PAID ([a-z][a-z' -]{1,30})")).exec(rest); if (m) { const got = moneyOf(m[1]), what = tidyWhat(m[2]); if (got?.unit && fits(what) && !/^(?:to|off|from|on|for|in)\b/i.test(what) && !NO_PRICE.test(what)) return keep([spentOn(got, what)], at); }
  m = ctx.wants && whole(money("PAID (?:on|for|at) (.{2,40})")).exec(rest); if (m) { const got = moneyOf(m[1]), what = tidyWhat(m[2]); if (got && fits(what)) return keep([spentOn(got, what)], at); }
  // "I got gas, 38 bucks".
  m = whole(money(`(?:${WE} )?(?:just |also )*(?:got|bought|grabbed|picked up|had|ordered|did|went for|stopped for|paid for) (.{2,40}?)(,|:| -| and it was| and that was| it was| that was| which was)? (?:for |it was |that was |was |cost me )?PAID`)).exec(rest);
  if (m && !NO_PRICE.test(m[1]) && !/\d/.test(m[1])) { const got = moneyOf(m[3]), what = tidyWhat(m[1]); if (got && fits(what) && !/\bfor$/i.test(what) && (got.unit && (m[2] || !/\b(?:for|at|on)\b/i.test(what)) || !m[2] && /\.\d\d/.test(m[3]) && /^[\p{L}'’&-]+(?: [\p{L}'’&-]+){0,2}$/u.test(what) && !/\b(?:for|at|on|text|email|message|saying|bill|charged)\b/i.test(what) || m[2] && (ctx.uses("money") || /\.\d\d/.test(m[3])))) return keep([spentOn(got, what)], at); }
  const rows = ctx.known()?.rows?.length > 1 && !ctx.known().rows.some(row => /[,\d]/.test(row.text)) ? null : several(rest, ctx); if (rows) return keep(rows, at);
  return null;
}
/** What came back: a return, a refund, somebody's half. */
function back(text, ctx) {
  if (!/\d|\b(?:half|share|part|split)\b/i.test(text) || !/\b(?:split|add|put|returned|took|brought|sent|got|refund\w*|back|take|knock|subtract|deduct|minus|me)\b/i.test(text)) return null;
  const { book, now, lately } = ctx, sign = book.unitFor("money", "", 1), find = what => book.spentOn(what, null, true).filter(row => now - row.at < 120 * DAY).at(-1);
  const lower = (row, off) => off.value >= row.value ? { do: "drop", kind: "money", what: row.text, value: row.value, soft: false } : { do: "fix", id: row.id, value: cents(row.value - off.value), note: `That is ${cash(row.value, row.unit)} less the ${cash(off.value, row.unit)} you got back.` };
  let m = whole(money(`(?:${WE} )?(?:returned|took back|brought back|sent back) (?:the |my |a |some )?(.{2,40}?)(?: to .{2,20}?)?,? (?:and |for |they )*(?:got |gave me |refunded me )?(?:an? |my )?PAID(?: back| refund| refunded)?(?: for (?:it|them))?`)).exec(text) ?? whole(money(`(?:${WE} )?got (?:an? )?PAID (?:back|refund|refunded) (?:for|on|from) (?:the |my )?(.{2,40})`)).exec(text)?.map((part, at, all) => at === 1 ? all[2] : at === 2 ? all[1] : part) ?? whole(money("(.{2,40}?) (?:refunded me|gave me back) PAID")).exec(text) ?? whole(money("(?:an? )?refund (?:of )?PAID (?:for|on|from) (?:the |my )?(.{2,40})")).exec(text)?.map((part, at, all) => at === 1 ? all[2] : at === 2 ? all[1] : part);
  if (m && ctx.uses("money")) {
    const what = tidyWhat(m[1]), off = moneyOf(m[2]), row = off && fits(what) && find(what); if (!off || !fits(what)) return null;
    if (row) return lower(row, off);
    return told(`No expense for ${what} is written down, so there is nothing to lower. If it stands under another name, say “take ${cash(off.value, off.unit || sign)} off” and that name.`);
  }
  m = whole(money("(?:take|knock|subtract|deduct|minus) PAID (?:off of|off|from) (?:the |my )?(.{2,40}?)(?: one| expense| purchase)?")).exec(text);
  if (m && ctx.uses("money")) { const off = moneyOf(m[1]), it = /^(?:that|it|this)$/i.test(m[2]), row = it ? lately?.id && book.find(lately.id) : find(tidyWhat(m[2])); if (off && row?.kind === "money") { const less = lower(row, off); return less.do === "fix" ? { ...less, note: `That is ${cash(off.value, row.unit)} less than before.` } : less; } }
  m = whole(money("(?:add|put) PAID (?:more )?(?:to|onto|on) (?:the |my )?(.{2,40}?)(?: one| expense| purchase)?")).exec(text);
  if (m && ctx.uses("money")) { const on = moneyOf(m[1]), it = /^(?:that|it|this)$/i.test(m[2]), row = it ? lately?.id && book.find(lately.id) : find(tidyWhat(m[2])); if (on && row?.kind === "money" && (on.unit || ctx.just("money")) && now - row.at < 14 * DAY) return { do: "fix", id: row.id, value: cents(row.value + on.value), note: `That is ${cash(on.value, row.unit)} more than before.` }; }
  // "Split the jacket with my sister".
  m = /^(?:i |we )?split (?:the |my )?(.{2,30}?)(?: bill| cost)? ((?:with|between|among) .{2,40}|\w+ ways)$/i.exec(text);
  if (m && ctx.uses("money")) { const row = /^(?:that|it|this)$/i.test(m[1]) ? lately?.id && book.find(lately.id) : find(tidyWhat(m[1])), many = heads(m[2]); if (row?.kind === "money" && many > 1 && many < 20) { const share = cents(row.value / many); return told(`Split ${many === 2 ? "in two" : `${many} ways`}, your share of the ${line(row)} is ${cash(share, row.unit)}. Shall I write that instead?`, { kind: "money", id: row.id, offer: { do: "fix", id: row.id, value: share } }); } }
  m = whole(money("(?:my |our )?([a-z][a-z'-]*(?: [a-z][a-z'-]*)?) (?:just )?(?:paid|gave|sent|venmo'?d|zelled|cash ?app(?:ed|'d)) me (?:back )?(?:(?:his|her|their) (?:half|share|part)|PAID)(?: back)?(?: for (?:the |my )?(.{2,40}))?")).exec(text);
  if (m && ctx.uses("money") && (/\bback\b|half|share|part/i.test(text) || m[3])) {
    const row = m[3] ? find(tidyWhat(m[3])) : lately?.kind === "money" && lately.id ? book.find(lately.id) : book.of("money", now - 2 * DAY).findLast(each => /split|shar/i.test(each.text)), off = m[2] ? moneyOf(m[2]) : row ? { value: cents(row.value / 2) } : null, owed = !m[3] && debts(ctx).find(each => each.who.toLowerCase() === m[1].toLowerCase());
    if (owed || [...ctx.notes, ...ctx.asks.slice(-8)].some(each => /\b(?:lent|loaned|owes?|borrowed)\b/i.test(each) && each.toLowerCase().includes(m[1].toLowerCase()))) return null;
    if (row && off && off.value < row.value) return told(`Should I take ${cash(off.value, row.unit)} off the ${line(row)}? That leaves ${cash(cents(row.value - off.value), row.unit)}.`, { kind: "money", id: row.id, offer: lower(row, off) });
    if (off && ctx.just("money")) return told(`Which expense was that for? Say “take ${cash(off.value, off.unit || sign)} off” and its name, and I lower it.`, { kind: "money" });
  }
  return null;
}
const inJournal = (text, at) => ({ do: "keep", rows: [{ kind: "journal", value: 0, unit: "", text: capital(text).replace(/(?<![\p{L}'’.-])i(?=[ '’])/gu, "I"), at }] });
/** What is not hers to count: an account, savings, what comes in. */
function purse(text, ctx) {
  if (!/\b(?:money|cash|balance|savings?|checking|bank|paid|paycheck|made|earned|received)\b/i.test(text)) return null;
  const { book, now } = ctx, month = { ...periodOf("this month", now) }, spent = book.of("money", month.from, month.to), sum = spent.length ? ` This month you told me about ${total(spent)} that went out.` : ""; let m;
  if (book.limitFor("") && /^how much money (?:do|did) (?:i|we) (?:still )?have(?: still)? left(?: (?:this month|this week|to spend))*$/i.test(text)) return { do: "left", what: "", named: true };
  if (/^how much (?:money|cash) (?:do|did) (?:i|we) (?:still )?have(?: (?:left|now|right now|in (?:the|my|our) (?:bank|account|checking(?: account)?|savings(?: account)?)))*$|^(?:what(?:'s| is) )?my (?:bank |account |checking )+balance$/i.test(text) || ctx.uses("money") && /^what(?:'s| is) my balance$/i.test(text)) return told(`I can't see your bank account, and I don't count what comes in.${sum} With a budget I can tell you what is left of it: say “set a budget of 2000 a month”.`);
  if (/^(?:put|move|transfer|add|send) .{0,4}\d[\d,.]*(?: dollars?| bucks)? (?:in|into|to|in to) (?:my |our )?(?:savings?(?: account)?|checking(?: account)?|bank(?: account)?)$/i.test(text)) return told("I can't move money, your bank has to do that. Once you did, say “log that I put 100 in savings”, and it stands in your journal.");
  if ((m = whole(money(`(?:${WE} )?(?:just )?(got paid|got my paycheck,?(?: it was)?|made|earned|received) PAID(?: (?:today|from work|in tips|at work))?`)).exec(text)) && moneyOf(m[2]) && (ctx.lately?.kind === "money" || spent.some(row => now - row.made < 300_000))) return told("I only count what goes out, not what comes in, so your spending stays as it is. Shall I put it in your journal?", { kind: "money", offer: inJournal(text.replace(/^(?:just )?(?=got|made|earned|received)/i, "I "), now.getTime()) });
  return null;
}

// ── Who owes what, as it stands in the journal ──────────────────
const WHO = "((?:my |our )?[a-z][a-z'-]*(?: (?!paid|owes|me\\b|back)[a-z][a-z'-]*)?)";
function debts({ book }) {
  const owed = new Map();
  for (const row of book.of("journal")) for (const part of row.text.split(/[.;\n]+/)) {
    const said = flat(part), out = kept(money(`\\b(?:lent|loaned) ${WHO} PAID`), "i").exec(said) ?? kept(money(`\\b${WHO} owes me PAID`), "i").exec(said), home = out ? null : kept(money(`\\b${WHO} paid me back(?: PAID)?`), "i").exec(said), hit = out ?? home; if (!hit) continue;
    const who = hit[1].replace(/^(?:i|that) /i, ""), key = who.toLowerCase(), held = owed.get(key) ?? { who, sum: 0, sign: homeCoin.sign, at: row.at }, got = hit[2] && moneyOf(hit[2]);
    if (out) owed.set(key, { who, sum: cents(held.sum + got.value), sign: got.unit || held.sign, at: row.at }); else if (owed.has(key)) owed.set(key, { ...held, sum: got ? Math.max(0, cents(held.sum - got.value)) : 0 });
  }
  return [...owed.values()].filter(each => each.sum > 0);
}
function lent(text, ctx) {
  if (!/\b(?:lent|loaned|owes?|owed|paid me)\b/i.test(text)) return null;
  const { now } = ctx; let m = whole(money(`(?:${WE} )?(?:just )?(?:lent|loaned) ${WHO} PAID(?: (?:for|until|till) .{2,40})?`)).exec(text);
  if (m && moneyOf(m[2])?.unit) return ctx.offer(inJournal(`I ${text.replace(kept(`^${WE} `, "i"), "").replace(/^just /i, "")}`, now.getTime()), `That is no expense, so I did not count it. Shall I put in your journal that you lent ${name(m[1])} ${cash(moneyOf(m[2]).value, moneyOf(m[2]).unit)}? Then you can ask me who owes you.`);
  const all = debts(ctx); if (!all.length) return null;
  if (/^who (?:all )?(?:still )?owes me(?: (?:money|anything|any money|cash))?$|^how much (?:money )?(?:am i|do people|does everyone|does everybody) owe(?:d| me)?$|^does (?:anyone|anybody) (?:still )?owe me(?: (?:money|anything|any money))?$/i.test(text)) return told(`From your journal: ${listed(all.map(each => `${name(each.who)} owes you ${cash(each.sum, each.sign)}, since ${dayWords(each.at, now).replace(/^on /, "")}`))}.`);
  m = whole(`(?:how much|what) does ${WHO} (?:still )?owe me`).exec(text) ?? whole(`${WHO} still owes me(?: money)?`).exec(text); let one = m && all.find(each => each.who.toLowerCase() === m[1].toLowerCase());
  if (one) return told(`${capital(name(one.who))} owes you ${cash(one.sum, one.sign)}, written in your journal ${dayWords(one.at, now)}.`);
  m = whole(money(`${WHO} (?:just |finally )?paid me back(?: PAID)?`)).exec(text); one = m && all.find(each => each.who.toLowerCase() === m[1].toLowerCase());
  if (one) { const got = m[2] && moneyOf(m[2]), rest = got ? Math.max(0, cents(one.sum - got.value)) : 0; return { ...inJournal(`${name(one.who)} paid me back${got ? ` ${cash(got.value, got.unit || one.sign)}` : ""}`, now.getTime()), note: rest ? `${capital(name(one.who))} still owes you ${cash(rest, one.sign)}.` : `So ${name(one.who)} owes you nothing more.` }; }
  return null;
}
const name = who => /^(?:my|our) /i.test(who) ? who.replace(/^(?:my|our)/i, "your") : who.replace(/(?<![\p{L}'])\p{L}/gu, letter => letter.toUpperCase());

// ── A budget her last answer named ──────────────────────────────
function budget(text, { answer, source, book }) {
  if (source !== "track" || !book.limits.length) return null;
  const named = /\bbudget for (.{2,40}?) (?:is|was)\b|\b(?:left|over|within|nothing left) for (.{2,40}?) (?:this|last) (?:week|month)|\bfor (.{2,40}?) this (?:week|month)\.$/i.exec(answer), all = named ? null : /^Your budget is\b|budget for everything/i.test(answer), what = flat(named?.[1] ?? named?.[2] ?? named?.[3] ?? ""); if (!named && !all) return null;
  const held = book.limitFor(what); if (!held) return null; let m;
  if ((m = whole(money("(?:(?:raise|lower|change|increase|decrease|bump|cut|drop|make|set|move)(?: (?:it|that|this))?(?: up| down)?(?: to)?|make (?:it|that)) PAID(?: (?:a|per) (week|month))?")).exec(text)) && !/\bby\b/i.test(text)) { const got = moneyOf(m[1]); return got && { do: "limit", what, ...got, per: m[2]?.toLowerCase() ?? held.per }; }
  if ((m = whole(money("(raise|increase|bump|add|lower|cut|decrease|drop|reduce)(?: (?:it|that|this))?(?: up| down)? (?:by )?PAID(?: more| less)?")).exec(text))) { const got = moneyOf(m[2]), value = got && cents(held.value + (/^(?:raise|incr|bump|add)/i.test(m[1]) ? 1 : -1) * got.value); return value > 0 ? { do: "limit", what, value, unit: held.unit, per: held.per } : null; }
  if (/^(?:how am i doing(?: (?:on|with) (?:it|that))?|what(?:'s| is) left(?: of (?:it|that))?|how much is left(?: of (?:it|that))?|how(?:'s| is) (?:it|that) (?:going|looking)|where am i at(?: (?:with|on) (?:it|that))?)$/i.test(text)) return { do: "left", what, named: true };
  if (/^am i (?:still )?(?:over|under|within|on track)(?: (?:it|budget|with it))?$/i.test(text)) return { do: "left", what, named: true, over: true };
  return null;
}

// ── The body ────────────────────────────────────────────────────
const LB = "(pounds?|lbs?|kilos?|kilograms?|kgs?)", unitOf = word => word ? /^k/i.test(word) ? "kg" : "lb" : "";
const pounds = unit => unit === "kg" ? "kilograms" : "pounds";
/** The weight somebody wants to reach, as it was told in this chat or in a note. */
function goalOf(texts) {
  const SAID = kept(money(`(?:\\b(?:want|like|trying|need|hope|hoping|wanna|plan|planning)(?: to)? (?:get (?:back )?(?:down |up )?to|be|weigh|reach|hit|go (?:down )?to|drop to|lose down to)|\\bgoal(?: weight)?(?: is|:| of| to)?(?: to (?:weigh|be|reach|get to))?|\\bgonna get to) NUM(?: ?${LB})?(?! ?(?:more|dollars|bucks|minutes|hours|miles|steps|days|weeks|books|percent|%|years|a\\b|glass|per))(?=$|[ .,!])`), "i");
  for (const text of [...texts].reverse()) { const m = SAID.exec(figures(flat(text))); if (m) return { value: numberOf(m[1]), unit: unitOf(m[2]) }; }
  return null;
}
function weighed(text, ctx) {
  if (!COUNTS.test(text) && !/\b(?:pound|kilo|goal|target|lose|gain)/i.test(text)) return null;
  const { book, now, lately, asks, notes } = ctx, last = book.last("weight"), near = (value, unit) => { const kg = (many, of) => of === "kg" ? many : many * .45359237; return !last || Math.abs(kg(value, unit || last.unit) / kg(last.value, last.unit) - 1) < .25; };
  const keep = (value, unit, at) => value >= 4 && value <= 1400 && near(value, unit) ? { do: "keep", rows: [{ kind: "weight", value, unit, text: "", at }] } : null; let m;
  m = whole(money(`(?:${WE} )?(?:just )?(?:weighed (?:myself|in)|got on the scales?|stepped on the scales?)(?: (this morning|today|tonight|yesterday|this evening|on \\w+day|last \\w+day))?[,:;]?(?: (?:and|it was|it said|it says|i was|i'm|i am|i'm at|in at|at|came in at|got))* NUM ?${LB}?(?: even| flat)?`)).exec(text);
  if (m) { const day = withoutDay(`x ${m[1] ?? "today"}`, now); return keep(numberOf(m[2]), unitOf(m[3]), day.at ?? now.getTime()); }
  // WEIGHT-SAID-1: told as plainly as it can be, also the first time.
  m = whole(money(`my (?:current )?weight(?: today| this morning| right now)?(?: is|'s|:|,)?(?: (?:at|now|currently|exactly|about))? NUM ?${LB}?(?: (?:today|this morning|now|right now))?`)).exec(text); if (m) return keep(numberOf(m[1]), unitOf(m[2]) || last?.unit || "", now.getTime());
  // "Change my weight to 179", "log 179 for today instead": what was written down today is set right, not written twice.
  m = last && +dayStart(last.at) === +dayStart(now) && (whole(money(`(?:change|correct|fix|update|edit|set|make) (?:my |the |today's |my last |the last )?weight(?: for today| from today| today)? to NUM(?: ?${LB})?(?: instead)?`)).exec(text) ?? whole(money(`(?:log|write(?: down)?|put(?: down)?|make (?:it|that)|change (?:it|that) to|use) NUM(?: ?${LB})?(?: (?:for|as) (?:today|my weight))? instead`)).exec(text));
  if (m && Math.abs(numberOf(m[1]) / last.value - 1) < .25) return { do: "fix", id: last.id, value: numberOf(m[1]) };
  const just = lately?.kind === "weight";
  // "I'm 181 today", for an owner who was 184 last week. An age is far from it.
  m = last && whole(money(`(?:i'm|i am|was|i was|i weigh(?: in at)?|my weight(?: is|'s)?)(?: (?:at|down to|up to|back to))? NUM(?: ?${LB})?(?: (?:today|this morning|now|even))?`)).exec(text);
  if (m && (just || ctx.uses("weight") && /(?:today|this morning|now|even)$/i.test(text)) && Math.abs(numberOf(m[1]) / last.value - 1) < .08) return keep(numberOf(m[1]), last.unit, now.getTime());
  if (just || ctx.uses("weight")) {
    // "Was 184 last Monday", after today's weight.
    const { rest, day, at } = withoutDay(text, now); m = just && day && whole(money(`(?:(?:it|i) )?(?:was|weighed|used to be)(?: at)? NUM ?${LB}?`)).exec(rest); if (m && at) return keep(numberOf(m[1]), unitOf(m[2]), at);
    m = last && whole(money(`(?:i'm |im |i am |that's |that is |i've |i have |i )?(down|up|lost|gained|dropped|put on)(?: another)? (?:NUM|an?(?= )) ?${LB}?(?: more)?(?: (?:since (?:then|last time)|from (?:last time|before)|this week|today))?`)).exec(text);
    if (m && (just || m[3])) {
      const by = (m[2] ? numberOf(m[2]) : 1) * (/^(?:down|lost|dropped)/i.test(m[1]) ? -1 : 1), same = Math.abs(now - last.at) < 12 * 3_600_000, value = Math.round((same ? last.value - by : last.value + by) * 10) / 10; if (Math.abs(by) > 40) return null;
      if (same) { const was = book.of("weight").filter(row => dayStart(row.at) < dayStart(last.at)).at(-1); return told(was ? `Before today it was ${amount(was)}, ${dayWords(was.at, now)}.` : `So you were at ${value} ${pounds(last.unit)} before. Tell me the day, such as “it was ${value} last Monday”, and I write that down too.`, { kind: "weight", id: last.id, unit: last.unit }); }
      return told(`${Math.abs(by)} ${by < 0 ? "less" : "more"} than the ${amount(last)} ${dayWords(last.at, now)} makes ${value} ${pounds(last.unit)}. Shall I write that down for today?`, { kind: "weight", offer: { do: "keep", rows: [{ kind: "weight", value, unit: last.unit, text: "", at: now.getTime() }] } });
    }
    const goal = goalOf([...notes, ...asks, text]), asked = /^(?:what(?:'s| is| was) my (?:goal(?: weight)?|weight goal|target(?: weight)?)|how (?:far|close|near)(?: away)? am i (?:from|to) (?:my )?(?:goal|target)(?: weight)?|how (?:much|many (?:more )?(?:pounds|kilos))(?: more| weight)*(?: do i (?:still )?(?:have|need))? to (?:lose|go|gain)(?: to (?:reach|hit) my goal)?|am i (?:close|near) to my goal(?: weight)?)$/i.test(text);
    if (asked && (just || /weight|lose|gain|pounds|kilos/i.test(text) || goal)) {
      if (!goal) return told("I don't know your goal weight yet. Say “my goal weight is 170”, and I count how far it is.", { kind: "weight" });
      return told(toGoal(goal, last, now), { kind: "weight", id: null, unit: last?.unit });
    }
    const here = goalOf([text]); if (here && last && near(here.value, here.unit) && /^(?:i|my|we|goal)\b/i.test(text) && !/\bget to .* by\b.*\?/.test(text)) return told(toGoal(here, last, now), { kind: "weight", unit: last.unit });
  }
  return null;
}
function toGoal(goal, last, now) {
  const unit = last.unit, want = goal.unit && goal.unit !== unit ? goal.unit === "kg" ? goal.value / .45359237 : goal.value * .45359237 : goal.value, gap = Math.round((last.value - want) * 10) / 10;
  const from = `Your last weight, ${dayWords(last.at, now)}, was ${amount(last)}`; return gap ? `${from}, so it is ${Math.abs(gap)} ${Math.abs(gap) === 1 ? pounds(unit).slice(0, -1) : pounds(unit)} ${gap > 0 ? "down" : "up"} to ${Math.round(want * 10) / 10}.` : `${from}. That is your goal.`;
}
function readings(text, ctx) {
  const { book, now, lately, asks } = ctx, before = asks.slice(-3).join(". "), since = /\b(?:blood pressure|bp)\b/i.test(before) || lately?.kind === "pressure", sweet = /\b(?:sugar|glucose)\b/i.test(before) || lately?.kind === "sugar";
  if (!/\d\d|\b(?:that|it|those|this|they|readings|numbers|measurements)\b/i.test(text)) return null;
  const { rest, at } = withoutDay(text.replace(/,? (?:this time|after (?:resting|sitting|a (?:few|couple) minutes)|a minute later)$/i, ""), now), when = at ?? now.getTime();
  let m = /^(?:my |the )?(?:blood pressure|bp)(?: reading)?(?:(?: is| was|:|,| at| of| came (?:in|out) at| read)* )(\d{2,3}) ?(?:over|\/) ?(\d{2,3})$/i.exec(rest), again = !m && since && /^(?:(?:i )?(?:took|checked|measured|did|tried) (?:it|my blood pressure|another one|another)(?: again)?(?: and)?[,:;]? ?(?:(?:it|now it) (?:was|is|'s|said) |got |it's )?|(?:now |now it's |it's |it is |it was |this time(?: it was)? |second (?:one|time|reading)(?: was)? )+|then )?(\d{2,3}) ?(?:over|\/) ?(\d{2,3})(?: now| again)?$/i.exec(rest);
  if (m || again) {
    const [value, low] = (m ?? again).slice(1).map(Number); if (!(value > low && value <= 300 && low >= 25)) return null;
    if (ctx.uses("pressure")) return { do: "keep", rows: [{ kind: "pressure", value, low, unit: "", text: "", at: when }], ...((value >= 160 || low >= 100) && value <= 180 && low <= 120 && now - when < DAY / 2 && { note: `\n\n${readingSaid(`my blood pressure is ${value} over ${low}`) ?? ""}` }) };
    return again && !m ? `my blood pressure is ${value} over ${low}` : null;
  }
  m = whole(money("(?:my |the )?(?:blood )?(?:sugar|glucose)(?: level)?(?: is| was|:| came (?:in|out) at| read)* NUM(?: ?(?:mg/?dl|mmol(?:/l)?))?(?: (?:before|after) (?:breakfast|lunch|dinner|eating|meals|bed))?")).exec(rest); again = !m && sweet && whole(money("(?:then |now |it was |it's |it is )*NUM(?: (?:before|after) (?:breakfast|lunch|dinner|eating|bed)| now)?")).exec(rest);
  if (m || again) { const value = numberOf((m ?? again)[1]); if (ctx.uses("sugar") && value >= 1 && value <= 900) return { do: "keep", rows: [{ kind: "sugar", value, unit: value < 34 ? "mmol/L" : "mg/dL", text: "", at: when }] }; return again && !m && value >= 20 && value < 600 ? `my blood sugar is ${value}${/ (?:after|before) /i.test(rest) ? rest.slice(rest.search(/ (?:after|before) /i)) : ""}` : null; }
  m = /^(?:is|was|are) (?:that|it|those|this|they) (?:ok|okay|all right|alright|good|fine|normal|healthy|bad|(?:too )?(?:high|low))$/i.test(text) && lately?.kind === "pressure" && book.last("pressure"); if (m) return { do: "ask", kind: "pressure", fine: true, period: null };
  if (/^(?:show|open|see)(?: me)? (?:all )?(?:my |the )?(?:readings|numbers|measurements)$/i.test(text)) { const kind = sweet ? "sugar" : since ? "pressure" : ["pressure", "sugar"].find(each => ctx.uses(each)); if (kind) return { do: "open", kind, period: null }; }
  return null;
}
const PILL = "(?:vitamins?(?: [a-e]\\d{0,2})?|multivitamin|fish oil|probiotic|melatonin|magnesium|iron|zinc|calcium|creatine|metformin|insulin|lisinopril|levothyroxine|synthroid|atorvastatin|lipitor|amlodipine|losartan|omeprazole|sertraline|zoloft|lexapro|prozac|birth control|inhaler|allergy (?:pill|meds)|claritin|zyrtec|antibiotics?|(?:\\w+ )?(?:pills?|meds|medicines?|medications?|supplements?))";
function pill(text, ctx) {
  const m = whole(`(?:${WE} )?(?:just |already )*(?:took|had) my (?:morning |evening |night |daily )?(${PILL})(?: (?:at|around) (\\d{1,2})(?::(\\d\\d))? ?([ap])?\\.?(?:m\\.?)?)?( this morning| tonight| today| last night| yesterday)?`).exec(text); if (!m) return null;
  let at = ctx.now.getTime(); if (m[5]) at = withoutDay(`x${m[5]}`, ctx.now).at ?? at;
  // "At 8" is the last eight o'clock that went by.
  if (m[2]) { const d = new Date(at), h = Number(m[2]), minutes = Number(m[3] ?? 0); if (h > 12 || minutes > 59) return null; const tries = m[4] ? [h % 12 + (/p/i.test(m[4]) ? 12 : 0)] : [h % 12 + 12, h % 12]; let best = null; for (const hour of tries) { d.setHours(hour, minutes, 0, 0); if (+d <= +ctx.now && (!best || d > best)) best = new Date(d); } if (!best) { best = new Date(at); best.setDate(best.getDate() - 1); best.setHours(tries[0], minutes, 0, 0); } at = +best; }
  return { do: "keep", rows: [{ kind: "medicine", value: 1, unit: "", text: m[1].toLowerCase().replace(/\bvitamin ([a-e])\b/, (_, letter) => `vitamin ${letter.toUpperCase()}`), at }] };
}
function drunk(text, ctx) {
  const { book, now, lately } = ctx, today = book.of("water", dayStart(now).getTime()), just = lately?.kind === "water"; if (!just && !ctx.uses("water") && !/\bwater\b/i.test(text)) return null;
  const MUCH = money("(NUM|an?|another|one more|half an?)(?: (?:more|big|small|full|large|whole|tall))* ?(glass(?:es)?|cups?|bottles?|ounces?|oz|liters?|litres?)").replace("((", "((?:"); let m;
  const unit = word => /^gl/i.test(word) ? "glass" : /^cu/i.test(word) ? "cup" : /^bo/i.test(word) ? "bottle" : /^o/i.test(word) ? "oz" : "liter", many = word => /^half/i.test(word) ? .5 : /^(?:an?|another|one more)$/i.test(word) ? 1 : numberOf(word);
  // "I've had 5 glasses so far today": that many in all.
  m = kept(`^(?:${WE} )?(?:had|drank|drunk|am at|at|only had)?(?: only)? ?${MUCH}(?: of water)? (?:so far|in total|altogether)(?: today)?$`, "i").exec(text);
  if (m && (just || /water/i.test(text))) { const value = numberOf(m[1].match(/\d+|\w+/)[0]), u = unit(m[3] ?? m[2]), held = today.filter(row => row.unit === u).reduce((sum, row) => sum + row.value, 0), more = value - held; if (today.every(row => row.unit === u) && value > 0) return more > 0 ? { do: "keep", rows: [{ kind: "water", value: more, unit: u, text: "", at: now.getTime() }] } : told(`I have ${held} written down for today already.`, { kind: "water" }); }
  m = kept(`^(?:(?:${WE} )?(?:just |also )*(?:had|drank|finished|got|downed|chugged) |(?:add|log|plus|and) )${just ? "?" : ""}${MUCH}(?: of (?:it|water))?$`, "i").exec(text);
  if (m && (/water/i.test(text) || just && !/ of /i.test(text))) { const word = m[1], u = m.at(-1), value = many(flat(word)); if (value > 0 && value < 200) return { do: "keep", rows: [{ kind: "water", value, unit: unit(u), text: "", at: now.getTime() }] }; }
  m = just && /^(?:(?:no|nope|sorry|oops|wait)[, ]+)*(?:that(?:'s| was| is) (?:wrong|not right)[,.]? )?(?:it was |i (?:only |just )?(?:had|drank) |that should be )?(?:only |just )(\d{1,2}|one|two|three|four|five|six)(?: (?:glass(?:es)?|cups?|bottles?))?$/i.exec(text);
  if (m && today.length) { const last = today.at(-1), rest = today.slice(0, -1).reduce((sum, row) => sum + row.value, 0), want = numberOf(m[1]); if (today.every(row => row.unit === last.unit)) { if (want > rest) return { do: "fix", id: last.id, value: want - rest, note: `That makes ${amount({ ...last, value: want })} today.` }; } }
  if (/\bmore\b/i.test(text) && /^how much (?:more )?(?:water )?(?:more )?(?:should|do) i (?:still )?(?:need to |have to )?drink(?: today)?$/i.test(text) && (just || ctx.uses("water"))) return { do: "ask", kind: "water", enough: true, period: periodOf("today", now) };
  return null;
}
/** How far it was, and "2 more miles" right after. */
function far(text, { book, now, lately }) {
  // "How many miles did I run this month": the miles, without the minutes of a run that was timed.
  const miles = kept(`^how many (miles|kilometers|km) (?:did i|have i) (${EXERCISE})$`, "i"), asks_ = withoutPeriod(text, now), far_ = miles.exec(asks_.rest), name_ = far_ && moveOf(far_[2]);
  if (name_ && (!asks_.said || asks_.period)) { const unit = /^mi/i.test(far_[1]) ? "mi" : "km", rows = book.of("exercise", asks_.period?.from, asks_.period?.to).filter(row => row.text === name_), own = rows.filter(row => row.unit === unit); if (own.length && rows.some(row => row.unit === "min")) return told(`${amount({ ...own[0], value: cents(own.reduce((sum, row) => sum + row.value, 0)) }).replace(/^\w/, c => c.toUpperCase())} of ${DOING[name_] ?? name_}${asks_.period ? ` ${asks_.period.words}` : ` since ${dateWords(own[0].at)}`}${own.length > 1 ? `, ${own.length} times` : ""}.`, { kind: "exercise" }); }
  const more = lately?.kind === "exercise" && lately.id && whole(money("(?:(?:did|ran|walked|biked|then|now|i|another) )*(?:NUM more|another NUM) (miles?|mi|km|kilometers?|minutes?|mins?|steps|reps)(?: just now| after that| later| today)?")).exec(text), last = more && book.find(lately.id);
  if (last) { const value = numberOf(more[1] ?? more[2]), unit = /^mi(?!n)/i.test(more[3]) ? "mi" : /^k/i.test(more[3]) ? "km" : /^min/i.test(more[3]) ? "min" : /^r/i.test(more[3]) ? "reps" : "steps"; if (value > 0 && value < 2e5 && (unit === "steps") === (last.unit === "steps") && (unit === "reps") === (last.unit === "reps")) return { do: "keep", rows: [{ kind: "exercise", value, unit, text: last.text, at: now.getTime() }] }; }
  return null;
}
const DOING = { run: "running", walk: "walking", "bike ride": "biking", swim: "swimming", hike: "hiking", workout: "exercise" };
const HOURS = money("(NUM|half an?|an?)(?: and a half)? ?(?:hours?|hrs?)").replace("((", "((?:");
/** Sleep and sport: what is kept at once for those who keep it, and offered to the others. */
function moved(text, ctx) {
  if (!/\b(?:sle(?:ep|pt)|nap|napp|ran|run|jog|walk|bik|cycl|rode|ride|swam|swim|hik|gym|work|exerc|yoga|push|press|sit|pull|chin|squat|crunch|lung|burp|jump|star|curl|bicep|steps?|bed|asleep|pace|speed|fast|lift|train|weights|night|longest|shortest|hours?)/i.test(text)) return null;
  const { book, now, lately } = ctx, anyone = new Proxy(book, { get: (own, key) => key === "last" ? kind => own.last(kind) ?? (["sleep", "exercise"].includes(kind) ? { kind, at: now.getTime() } : undefined) : typeof own[key] === "function" ? own[key].bind(own) : own[key] });
  // "Slept like crap, maybe 5 hours", "only got 4 hours of sleep".
  let plain = text.replace(/^((?:i |we )?(?:just )?(?:ran|did|walked|finished)) (?:an? )?(5|10) ?k(?= |$)/i, "$1 $2 km").replace(/^((?:i |we )?\w+ .*?)( this morning| today| yesterday| last night)((?: in| for) .+)$/i, "$1$3$2").replace(/^((?:i |we )?(?:just )?(?:walked|ran|jogged|biked|rode|hiked|swam|cycled)) (?:the |my |our )?(?:dogs?|puppy|bike)(?= )/i, "$1").replace(/(\d(?:.*\d)? ?(?:minutes?|mins?|hours?|miles?|mi|km|k|steps)) (?:with (?:my |the )?[a-z]+(?: [a-z]+)?|to (?:work|school|the (?:store|gym|park))|home|around (?:the |my )?\w+|on the (?:treadmill|trail|track|beach)|outside|in the park)(?= |$)/i, "$1").replace(/^((?:i )?slept) (?:like (?:crap|shit|a (?:baby|log|rock))|badly|terribly|horribly|well|great|good|so well|really (?:well|badly)|okay|ok|poorly|awful|terrible)[,.;]? (?:and |but )?(?:only |maybe |like |about |i got |got |just |for )*(?=\d|half|an? |\w+ hours)/i, "$1 ").replace(/^(?:i )?(?:barely|hardly) (?:slept|got)[,.]? (?:like |maybe |about |only )*/i, "slept ").replace(/^(?:i )?(?:only |just )+(?:slept|got) (?:like |maybe |about )*(?=.*(?:sleep|hours))/i, "slept ");
  let m = kept(`^(?:${WE} )?(?:took|had) an? (?:${HOURS}|${money("NUM[ -]?(?:minutes?|mins?)")}|(?:\\d+)[ -]?(?:minute|hour|min)) nap$`, "i").exec(plain) ?? whole(`(?:${WE} )?(?:napped|took a nap)(?: for)? (?:${HOURS}|${money("NUM ?(?:minutes?|mins?)")})`).exec(plain);
  if (m) { const size = kept(`(${NUMBER}|half an?|an?)[ -]?(hour|hr|min)`, "i").exec(plain.replace(/^(?:i )?(?:took|had) an? /i, "")), value = size && (/^half/i.test(size[1]) ? .5 : /^an?$/i.test(size[1]) ? 1 : numberOf(size[1])) * (/^min/i.test(size[2]) ? 1 / 60 : 1); if (!(value > 0 && value < 6)) return null; const nap = { do: "keep", rows: [{ kind: "sleep", value: cents(value), unit: "h", text: "", at: now.getTime() }] }; return ctx.uses("sleep") ? nap : ctx.offer(nap, `Shall I write down ${amount(nap.rows[0])} of sleep? Then you can ask me later how you slept.`); }
  // "I ran 3 miles in 28 minutes" is a distance and a time.
  const fast = kept(money("^(?:i |we )?(?:just )?(ran|jogged|walked|biked|cycled|rode|swam|hiked|did)(?: today| this morning)? NUM ?(miles?|mi|km|k|kilometers?)(?: (run|walk|ride|hike|swim))? (?:in|for) NUM(?::(\\d\\d))? ?(minutes?|mins?|min|hours?|hrs?)?( today| this morning| yesterday)?$"), "i").exec(plain);
  let got = null, tail = ""; const past = ctx.uses("sleep") || ctx.uses("exercise") || /^(?:i|we|just|did|ran|walked|jogged|biked|swam|hiked|slept|went|got|worked|took|only|cycled|rode|lifted|exercised|finished|had|barely|hardly)\b/i.test(plain);
  if (fast && (fast[6] !== undefined || fast[7]) && (fast[1].toLowerCase() !== "did" || fast[4])) {
    const at = fast[8] ? withoutDay(`x${fast[8]}`, now).at : now.getTime(), text_ = moveOf(fast[4] && !/ride/i.test(fast[4]) ? fast[4] : /^rode/i.test(fast[1]) || fast[4] ? "biked" : fast[1]), minutes = cents(numberOf(fast[5]) * (/^h/i.test(fast[7] ?? "") ? 60 : 1) + Number(fast[6] ?? 0) / 60), far = numberOf(fast[2]), unit = /^mi/i.test(fast[3]) ? "mi" : "km";
    if (text_ && far > 0 && minutes > 0 && minutes <= 1440) { got = { do: "keep", rows: [{ kind: "exercise", value: far, unit, text: text_, at }, { kind: "exercise", value: minutes, unit: "min", text: text_, at }] }; if (!/bike/.test(text_)) tail = pace(far, minutes, unit); }
  }
  if (!got && past) { const tries = [...new Set([plain, sure(plain)])].map(each => each.replace(/^(?=(?:slept|ran|walked|jogged|biked|swam|hiked|did|got|took|went) )/i, "I ").replace(/\bwent to the gym for (.+)$/i, "did $1 of gym").replace(/^I (?:worked out|exercised|lifted(?: weights)?) (?:for )?(?=.*(?:hour|min))/i, "I did ").replace(/^(I did (?:an?|half an|\d[\d.]*) (?:hours?|minutes?|mins?|hrs?))$/i, "$1 of workout")); for (const each of tries) { const found = parseTrackRequest(each, now, { book: anyone, lately }); if (found?.do === "keep" && ["sleep", "exercise"].includes(found.rows[0].kind)) { got = found; break; } } }
  // "Did 20 pushups and 30 situps".
  if (!got && / and /i.test(plain)) { const parts = plain.split(/,? and /i), lead = /^(?:i )?(?:just )?(?:did|ran|walked)/i.exec(plain)?.[0] ?? "", all = parts.map((part, i) => parseTrackRequest(i && /^\d/.test(part) ? `I ${lead.replace(/^i /i, "")} ${part}` : part.replace(/^(?=(?:did|ran|walked|biked|swam))/i, "I "), now, { book: anyone })); if (lead && parts.length < 5 && all.every(each => each?.do === "keep" && each.rows[0].kind === "exercise")) got = { do: "keep", rows: all.flatMap(each => each.rows) }; }
  if (got) {
    const kind = got.rows[0].kind; if (kind === "sleep" && ctx.uses(kind)) { const twice = sameNight(got, ctx); if (twice) return twice; } if (ctx.uses(kind)) return { ...got, ...(tail && { note: `That is ${tail}.` }) };
    const what = kind === "sleep" ? `${amount(got.rows[0])} of sleep` : got.rows.length === 2 && got.rows[0].text === got.rows[1].text ? `${amount(got.rows[0])} of ${DOING[got.rows[0].text] ?? got.rows[0].text} in ${amount(got.rows[1])}` : listed(got.rows.map(row => ["steps", "reps"].includes(row.unit) ? line(row) : `${amount(row)} of ${DOING[row.text] ?? row.text}`));
    return ctx.offer(got, `${tail ? `That is ${tail}. ` : ""}Shall I write down ${what}? ${kind === "sleep" ? "Then you can ask me how your nights went." : "Then I can add up your week when you ask."}`);
  }
  // "I did yoga this morning", "went to the gym": how long?
  m = kept(`^(?:i |we )?(?:just |already )?(?:(?:did|went for|went on|had|finished)(?: an?| some| my)?(?: \\w+)?|went) (${EXERCISE})(?: again)?$|^(?:i |we )?(?:just )?(${EXERCISE})(?: (?:to|from|home from) (?:work|school|the store|the gym))?(?: again)?$|^(?:i |we )?(?:just )?(swam) (?:\\d+|some) laps$|^(?:i |we )?(?:just )?(?:went to|hit|was at|got back from|finished at) the (gym)(?: again)?$`, "i").exec(withoutDay(plain, now).rest);
  const verb = m && moveOf((m[1] ?? m[2] ?? m[3] ?? m[4] ?? "").replace(/^went /i, "")); if (verb && /(?:ed|an|am|ode|id|ent|hit|as|got)\b/i.test(plain.split(" ").slice(0, 3).join(" ")) && (lately?.kind === "exercise" || ctx.uses("exercise"))) return { do: "far", what: verb };
  if (ctx.uses("sleep")) { m = /^(?:what(?:'s| is| was) |when (?:did i|have i) )?(?:the )?(longest|most|shortest|least)(?: sleep| hours)?(?: (?:i|i've|i have))?(?: ever)? (?:slept|sleep|got|had|gotten)(?: of sleep)?$/i.exec(text); if (m) return `what was my ${/longest|most/i.test(m[1]) ? "best" : "worst"} night of sleep`; }
  if (/^(?:and )?(?:what(?:'s| is| was)|how (?:was|fast was)|tell me) (?:my|the|our) (?:average )?(?:pace|speed|time per mile)(?: (?:for that|on that(?: run)?|there|today))?$|^how fast (?:was (?:that|it)|did i (?:run|go|walk)(?: (?:that|it|today))?)$|^(?:is|was) that (?:a )?(?:good|fast|slow)(?: pace)?$/i.test(text)) {
    const rows = lately?.offer?.rows ?? book.of("exercise").slice(-6), far = rows.findLast(row => ["mi", "km"].includes(row.unit)), time = far && rows.findLast(row => row.unit === "min" && row.text === far.text && Math.abs(row.at - far.at) < 60_000); if (!/^(?:is|was) that/i.test(text) && far && time) return told(`${capital(pace(far.value, time.value, far.unit))}: ${amount(far)} in ${amount(time)}.`, lately);
    if (far && /pace|speed|fast/i.test(text) && ctx.just("exercise")) return told(`I only know how far it was, ${amount(far)}. Tell me the time too, such as “I ran 3 miles in 28 minutes”.`, lately);
  }
  return null;
}
/** One night is slept once: "slept 8 hours" after "7 hours" puts that night right, and adds no second one. A nap is added. */
function sameNight(got, { book }) {
  const row = got.rows[0], held = got.rows.length === 1 && row.value >= 3 && book.of("sleep", dayStart(row.at).getTime(), dayStart(row.at, 1).getTime()).filter(each => each.value >= 3).at(-1); if (!held) return null;
  return held.value === row.value ? told(`${capital(amount(row))} of sleep ${held.value === 1 ? "is" : "are"} written down for that night already.`, { kind: "sleep", id: held.id }) : { do: "fix", id: held.id, value: row.value, note: `That night said ${amount(held)} before.` };
}
const pace = (far, minutes, unit) => { const each = Math.round(minutes * 60 / far); return `${Math.floor(each / 60)}:${String(each % 60).padStart(2, "0")} a ${unit === "mi" ? "mile" : "kilometer"}`; };

// ── The journal, and what is counted from it ────────────────────
const THINGS = [["calories", "calories|calorie|kcals?|cals?", "I had 600 calories"], ["cigarettes", "cigarettes?|smokes", "I smoked 2 cigarettes"], ["beers", "beers?", "I had 2 beers"], ["drinks", "drinks?|glass(?:es)? of wine", "I had 2 drinks"], ["cups of coffee", "coffees?|cups? of coffee", "I had 3 coffees"], ["sodas", "sodas?|cokes?|energy drinks?", "I had a soda"], ["pages", "pages?", "I read 20 pages"], ["work miles", "work miles?|miles? (?:for|to) work|business miles?", "I drove 48 miles for work"], ["headaches", "headaches?", "I had a headache"], ["migraines", "migraines?", "I had a migraine"], ["panic attacks", "panic attacks?|anxiety attacks?", "I had a panic attack"], ["seizures", "seizures?", "I had a seizure"], ["nosebleeds", "nosebleeds?", "I had a nosebleed"], ["cramps", "cramps?", "I had cramps"], ["bad days", "bad days?", "I had a bad day"]];
const NUMBERED = /^(?:calories|pages|work miles)$/, thingOf = word => THINGS.find(([, words]) => whole(words).test(word)), ANY = THINGS.map(([, words]) => words).join("|");
const rowsOf = (book, [, words], period = null) => book.of("journal", period?.from, period?.to).filter(row => kept(`\\b(?:${words})\\b`, "i").test(row.text));
/** How many one entry tells of: "oatmeal, 300 calories and a 90 calorie apple" is 390, "I had a headache" one. */
function sumIn(row, [name, words]) { const all = [...figures(row.text).matchAll(kept(`(?:(?:another )?(${NUMBER}|an?|another)[ -])?(?:\\w+ )?(?:${words})\\b`, "gi"))].map(hit => hit[1] ? /^an/i.test(hit[1]) || /^a$/i.test(hit[1]) ? 1 : numberOf(hit[1]) : NUMBERED.test(name) ? 0 : 1); return all.reduce((sum, each) => sum + each, 0); }
const quote = text => `“${text.length > 90 ? `${text.slice(0, 90).trimEnd()}…` : text}”`;
function counted(text, ctx) {
  const { book, now, raw, asks } = ctx; let m;
  const { rest, period, said } = withoutPeriod(text.replace(/ so far(?: today)?$/i, " today"), now);
  // "600 for lunch", after a breakfast told in calories.
  if (ctx.just("journal") && /\bcalories\b/i.test(asks.slice(-3).join(" ")) && (m = whole(money("(?:and |then |about )*NUM (?:for|at) (breakfast|lunch|dinner|supper|brunch|an? snack|dessert)")).exec(text)) && numberOf(m[1]) >= 20) return counted(`had ${numberOf(m[1])} calories for ${m[2]}`, { ...ctx, raw: `Had ${numberOf(m[1])} calories for ${m[2]}` });
  m = whole(`(?:how many|what number of) (${ANY})(?: (?:did|do|have) (?:i|we)(?: already)?(?: (?:eat|eaten|have|had|drink|drunk|drive|driven|smoke|smoked|read|get|gotten|got|take|taken))?| (?:was|were) (?:that|it)| so far| in total| that)*`).exec(rest) ?? (said || /^(?:how often|how many times)/i.test(rest) ? whole(`(?:how many times|how often) (?:did|have|do) i (?:have|had|get|gotten|got)(?: an?)? (${ANY})`).exec(rest) : null);
  if (m && (!said || period)) {
    const thing = thingOf(m[1]), mine = /\b(?:i|we)\b/i.test(rest), all = rowsOf(book, thing); if (!all.length && !mine && !period) return null;
    if (!all.length) return said || /have i|did i/i.test(rest) ? told(`Nothing about ${thing[0]} is in your journal yet. Say “log that ${thing[2]}”, and I count them when you ask.`) : null;
    const span = period ?? (/\btoday\b/.test(text) ? periodOf("today", now) : null), rows = span ? rowsOf(book, thing, span) : all, where = span ? ` ${span.words}` : ` since ${dateWords(all[0].at)}`; if (!rows.length) return told(`Your journal has no ${thing[0]}${where}. The last was ${dayWords(all.at(-1).at, now)}: ${quote(all.at(-1).text)}.`);
    const sum = cents(rows.reduce((n, row) => n + sumIn(row, thing), 0)), one = sum === 1 ? thing[0].replace(/^cups /, "cup ").replace(/s$/, "") : thing[0];
    return told(`${sum.toLocaleString("en-US")} ${one}${where}, from your journal${rows.length === 1 ? `: ${quote(rows[0].text)}` : `:\n\n${rows.slice(-6).map(row => `- ${capital(dayWords(row.at, now).replace(/^on /, ""))}: ${row.text.replace(/\s+/g, " ").slice(0, 120)}`).join("\n")}`}${rows.length === 1 ? "." : ""}`);
  }
  m = whole(`when (?:did i last have|was (?:my|the) last(?: time i had)?|did i have my last)(?: an?)? (${ANY})`).exec(text);
  if (m) { const thing = thingOf(m[1]), end = rowsOf(book, thing).at(-1); return told(end ? `${capital(dayWords(end.at, now))}: ${quote(end.text)}.` : `Nothing about ${thing[0]} is in your journal yet. Say “log that ${thing[2]}”, and I can tell you the next time.`); }
  if (!/\d|\bmood\b|\b(?:an?|another|one|two|three|four|five|six|seven|eight|nine|ten|ty)\b/i.test(text)) return null;
  // A mood out of ten.
  const moods = book.of("journal").filter(row => /\bmood\b/i.test(row.text));
  m = withoutDay(text, now); const mood = whole(money("(?:my )?mood(?: (?:today|right now|now))?(?: is| was|:|,)?(?: an?)?(?: (?:about|around|like))? NUM(?: ?(?:out of|/|of) ?(?:10|ten))?")).exec(m.rest);
  if (mood && numberOf(mood[1]) <= 10 && m.at) { const row = inJournal(`My mood: ${numberOf(mood[1])} out of 10`, m.at); return moods.length || ctx.asked("mood") ? row : ctx.offer(row, `Shall I put that in your journal? Then you can ask me later how your mood has been.`); }
  if (/^how(?:'s| is| has| was)? my mood(?: been)?(?: (?:lately|recently|doing|this week|this month))*$|^what(?:'s| is| was) my average mood(?: (?:this week|this month|lately))?$/i.test(text)) {
    const from = / month/i.test(text) ? periodOf("this month", now).from : / week/i.test(text) ? periodOf("this week", now).from : now - 14 * DAY, rows = moods.filter(row => row.at >= from), all = rows.map(row => Number(/\bmood\b\D{0,12}?(\d{1,2}(?:\.\d)?)/i.exec(row.text)?.[1] ?? NaN)).filter(n => n <= 10);
    return rows.length ? told(`${all.length > 1 ? `${Math.round(all.reduce((a, b) => a + b, 0) / all.length * 10) / 10} out of 10 on average, over ${all.length} entries in your journal:` : "From your journal:"}\n\n${rows.slice(-7).map(row => `- ${capital(dayWords(row.at, now).replace(/^on /, ""))}: ${row.text.slice(0, 120)}`).join("\n")}`) : told("Your journal says nothing about your mood yet. Say “log that my mood is 7 out of 10” now and then, and I can tell you how it goes.");
  }
  const more = (row, what) => { const from = dayStart(row.rows[0].at), sum = rowsOf(book, what, { from: +from, to: +dayStart(from, 1) }).reduce((n, each) => n + sumIn(each, what), 0) + sumIn(row.rows[0], what); return { ...row, note: `That makes ${sum.toLocaleString("en-US")} ${what[0]} ${dayWords(row.rows[0].at, now)}.` }; };
  // "Smoked another one".
  if (ctx.lately?.id && ctx.just("journal") && (m = /^(?:i )?(?:just )?(had|smoked|drank|ate|read)?(?: yet)? ?another(?: one)?$/i.exec(text))) { const last = book.find(ctx.lately.id), same = last && THINGS.find(each => !NUMBERED.test(each[0]) && kept(`\\b(?:${each[1]})\\b`, "i").test(last.text)); if (same) return more(inJournal(`${m[1] ?? "Had"} another ${same[0].replace(/^cups/, "cup").replace(/s$/, "")}`, now.getTime()), same); }
  // "Oatmeal for breakfast, 300 calories", "I read 20 pages", "smoked 2 cigarettes": into the journal, for those who want it.
  const day = withoutDay(text, now), thing = kept(`\\b(${NUMBER}|an?|another) (?:more |\\w+ )?(${ANY})\\b`, "i").exec(day.rest), what = thing && thingOf(thing[2]);
  if (what && day.at && !/\b(?:few|couple|lots?|bunch|habit|am i|is it|can i|ok|okay|safe|driv\w+|xanax|pregnant|baby|with my|page[s]? (?:is|are|that))\b|[.:!?;|] \S| for [$€£]?\d/i.test(day.rest) && !(what[0] === "pages" && !whole(money("(?:(?:i|we)(?: have|'ve)? )?(?:just |also |only |about )*(?:read|finished|got through) (?:about |another )?NUM (?:more )?pages?(?: (?:of|in|from) .{2,40})?")).test(day.rest)) && !ctx.known() && !/[$€£]|\b(?:for|at|on) (?:an? )?(?:coffees?|drinks?|beers?|sodas?)\b/i.test(day.rest) && text.length < 120 && !/^(?:how|what|when|why|where|who|is|are|can|could|should|do|does|did|add|put|set|remind|make|find|show|give|tell|write|if|buy|get|need|read me|bring|log|order)\b/i.test(day.rest) && /\b(?:had|ate|eaten|drank|drove|smoked|read|was|were|breakfast|lunch|dinner|snack|about|got|another|only|just|that's|finished)\b/i.test(what[0] === "calories" && ctx.lately?.kind === "journal" ? "had" : day.rest) && !/\b(?:he|she|they|his|her|if|because|but|never|used to|a day|per day|every|each|want|need|should|left|old|years?)\b/i.test(day.rest)) {
    const row = inJournal(raw.replace(LEAD, "").replace(TAIL, ""), day.at); if (rowsOf(book, what, { from: now - 60 * DAY, to: Infinity }).length) { return more(row, what); }
    if (NUMBERED.test(what[0]) || what[0] === "cigarettes" || ctx.just("journal")) return ctx.offer(row, `Shall I put that in your journal? Then I can add up your ${what[0]} when you ask.`);
  }
  return null;
}
const PERIOD_ = /\bperiod (?:started|came|began)\b|\b(?:started|got) my period\b/i;
function cycle(text, ctx) {
  const { book, now } = ctx, day = withoutDay(text, now), rows = book.of("journal").filter(row => PERIOD_.test(row.text));
  if (day.at && whole("(?:i )?(?:just |finally )?(?:started|got) my period|my period (?:just |finally )?(?:started|came|began)").test(day.rest)) { const row = inJournal("My period started", day.at); return rows.length ? row : ctx.offer(row, "Shall I put that in your journal? Then I can tell you later how many days have gone by."); }
  if (!/^when (?:is|was|did|should|will|'s) my (?:next |last )?period(?: (?:due|coming|start|starting|supposed to (?:start|come)|come|begin))?$|^how many days since my (?:last )?period$|^how (?:late|long) is my (?:period|cycle)(?: late)?$|^is my period late$/i.test(text.replace(/^when's/i, "when 's"))) return null;
  if (!rows.length) return told("Your journal holds no period yet. Say “log that my period started”, and I can count the days from there.");
  const starts = rows.map(row => dayStart(row.at).getTime()).filter((at, i, all) => !i || at - all[i - 1] > 10 * DAY), last = starts.at(-1), ago = Math.round((dayStart(now) - last) / DAY), said = `The last one in your journal started ${dayWords(last, now)}${ago > 1 ? `, ${ago} days ago` : ""}.`;
  if (starts.length < 2) return told(`${said} With a second one I can tell you how many days lie between them.`);
  const between = Math.round((last - starts[0]) / DAY / (starts.length - 1)); return told(`${said} Yours came ${between} days apart${starts.length > 2 ? " on average" : ""}, so by the calendar the next may start around ${dateWords(last + between * DAY)}. It is only counted from your journal, and it can be days off.`);
}
const FELT = /^(?:i(?:'m| am| feel| felt| was)|today was|today i(?:'m| am| feel| felt| was)?|feeling)\b.*\b(?:grateful|thankful|blessed|happy|proud|sad|anxious|stressed|lonely|excited|angry|tired|good|great|bad|rough|hard|amazing|awful|love|loved)\b/i;
function diary(text, ctx) {
  const { book, now, raw, lately } = ctx, last = book.last("journal"), just = lately?.kind === "journal", bare = flat(raw).replace(LEAD, "").replace(/[.!\s]+$/, ""); let m;
  if (/^(?:i(?:'d| would)? (?:want|like|need|wanna)(?: to)? |let's |let me |time to |help me )(?:journal|write (?:in )?(?:my )?(?:journal|diary)|do my journal(?:ing)?|(?:make|do|write) (?:a|my|today's) (?:journal|diary) entry)(?: today| now)?$/i.test(text)) return { do: "open", kind: "journal" };
  m = /^(.{3,500}?)[,.;:]? (?:and |so |please |can you |could you )*(?:write|put|save|keep|add|note|log) (?:that|this|it) (?:down )?(?:in|to|into) my (?:journal|diary)(?: please)?$/i.exec(bare) ?? /^(.{3,500}?)[,.;:] ?(?:and |so |please |can you |could you )*(?:write|note|jot|log) (?:that|this|it)(?: down)?(?: please)?$/i.exec(bare);
  if (m && (/journal|diary/i.test(bare.slice(m[1].length)) || FELT.test(m[1]))) return inJournal(m[1], now.getTime());
  if (just && lately.id && last?.id === lately.id) { m = /^(?:add|also (?:write|add|put)|and (?:also )?(?:write|add|put)|put|and add)(?: in)?(?: that|:)? (?:that )?(.{3,400})$/i.exec(bare); if (m && !/\b(?:to|on|onto|from) (?:my|the|our) [\w -]{2,30}$|\b(?:reminder|timer|alarm|list|calendar)\b/i.test(m[1]) && /\b(?:i|we|he|she|it|they|my|our|was|were|is|are|that)\b/i.test(bare.slice(3))) return { do: "fix", id: last.id, text: `${last.text.replace(/[.!?]*$/, end => end || ".")} ${capital(m[1])}` }; }
  if (!last) return null;
  const { rest, period, said } = withoutPeriod(text, now), mine = just || /journal|diary|entry|entries/i.test(text);
  if (/^what did (?:i|we) (?:write|put|say)(?: down)?$/i.test(rest) && period && (just || book.of("journal", period.from, period.to).length)) return { do: "ask", kind: "journal", what: "", period };
  m = /^(?:what did i (?:write|say|put)(?: down)?|what have i written|(?:show|read) me what i wrote|read what i wrote|did i write(?: anything)?) about (?:the |my |our )?(.{2,40})$/i.exec(rest); if (m && (just || book.wroteOf(tidyWhat(m[1])).length)) return { do: "ask", kind: "journal", what: tidyWhat(m[1]), period };
  if (/^(?:read|show|tell|give)(?: me)? (?:my |the )?(?:last|latest|newest|most recent) (?:(?:journal|diary) )?(?:entry|page)$|^what was (?:my|the) (?:last|latest) (?:(?:journal|diary) )?entry$|^read (?:it|that)(?: back)?(?: to me)?$/i.test(text) && mine) return { do: "ask", kind: "journal", what: "", period: null };
  if (/^(?:show|read|tell|give)(?: me)? (?:everything|all|what) (?:i|we)(?:'ve| have)? (?:wrote|written|journaled)(?: down)?$/i.test(rest) && (mine || !said)) return { do: "ask", kind: "journal", what: "", period: period ?? periodOf("this month", now) };
  if (/^how many (?:journal|diary) entries (?:do i have|have i (?:written|made)|are there|did i (?:write|make))$/i.test(rest)) { const rows = book.of("journal", period?.from, period?.to); return told(`${rows.length} ${rows.length === 1 ? "entry" : "entries"} in your journal${period ? ` ${period.words}` : `, the first ${dayWords(rows[0].at, now)}`}.`, { kind: "journal" }); }
  m = /^(?:delete|remove|erase|take out) (?:my |the |that )?(?:journal |diary )?(?:entry|entries|one|page) (?:about|with|on|where i (?:wrote|talked) about) (?:the |my )?(.{2,40})$/i.exec(text); if (m && mine) { const rows = book.wroteOf(tidyWhat(m[1])); return rows.length === 1 ? { do: "drop", kind: "journal", id: rows[0].id } : told(rows.length ? `Your journal has ${rows.length} entries about ${tidyWhat(m[1])}. Say “open my journal” and take out the one you mean.` : `Your journal has nothing about ${tidyWhat(m[1])}.`, { kind: "journal" }); }
  m = /^(?:change|edit|update|fix|make) (?:my |the )?(?:(?:last|latest) (?:(?:journal|diary) )?(?:entry|one)|(?:journal|diary) entry|it|that)(?: to)?(?: (?:say|read|be))?(?: that|:)? (.{3,1000})$/i.exec(bare); if (m && mine) return { do: "fix", id: just && lately.id || last.id, text: capital(m[1]) };
  return null;
}
/** Right after "Weight is open": a number is a weight. And what an owner wants her to keep track of. */
function opened(text, { lately, answer, source, now, book, asks, raw, offer, uses }) {
  let m = /^(?:help me )?(?:start |begin )?(?:to )?(?:track(?:ing)?|keep(?:ing)? track of|count(?:ing)?|keep(?:ing)? (?:a )?(?:log|record) of) (?:my |the )?(?:daily )?([a-z ]{3,25}?)(?: intake)?(?: for me)?$/i.exec(text);
  if (m) {
    if (/^water$/i.test(m[1])) return { do: "open", kind: "water", period: null };
    const thing = thingOf(m[1]), say = thing ? thing[2] : /^moods?$/i.test(m[1]) ? "my mood is 7 out of 10" : /^(?:periods?|cycles?|menstrual cycle)$/i.test(m[1]) ? "my period started" : /^symptoms$/i.test(m[1]) ? "I had a headache" : ""; if (say) return told(`Yes, in your journal. Say “log that ${say}”, and ask me later ${thing ? `“how many ${thing[0]} this week”` : /mood/.test(say) ? "“how has my mood been”" : /period/.test(say) ? "“when is my next period”" : "“when was my last headache”"}.`);
  }
  if (/^(?:log|add|record|track|enter|write down|note) (?:an?|my|another|some) (?:new )?(?:expenses?|purchases?|spending)$/i.test(text)) return told("What was it? Say it like “12 dollars for lunch”.", { kind: "money", wants: "price" });
  const name = source === "track" && /^(Spending|Water|Weight|Blood pressure|Blood sugar|Medicine|Sleep|Exercise|Your journal) is open\./.exec(answer)?.[1]; if (!name) return null;
  const kind = name === "Your journal" ? "journal" : Object.keys(NAMES).find(each => NAMES[each] === name);
  if (kind === "journal") return /^(?:today|yesterday|i |i'|we |my |it was|had )/i.test(text) && text.length > 11 && !/^i (?:want|need|don't know|would)\b/i.test(text) ? offer(inJournal(flat(raw), now.getTime()), "Shall I write that in your journal?") : null;
  if (!/\d|^(?:one|two|three|four|five|six|seven|eight|nine|ten|half)\b/i.test(text) || text.length > 60) return null;
  const rows = readQuick(kind, text, now); return rows?.every(row => row.kind === kind && (kind !== "medicine")) ? { do: "keep", rows } : null;
}
/** "Delete my last entry" is the newest line of all. */
function newest(text, { book }) {
  if (!whole("(?:delete|remove|erase|undo|take out|scratch)(?: my| the)? (?:last|latest|newest) (?:entry|one i (?:wrote|logged)|thing i (?:logged|wrote down|tracked))").test(text)) return null;
  const end = ["money", "water", "weight", "pressure", "sugar", "medicine", "sleep", "exercise", "journal"].map(kind => book.last(kind)).filter(Boolean).sort((a, b) => b.made - a.made)[0]; return end ? { do: "drop", kind: end.kind } : null;
}
function inARow(text, { book, now }) {
  const m = /^how many days in a row (?:have i|did i|am i) (.{3,40})$/i.exec(text) ?? /^(?:what(?:'s| is) my|how long is my) (.{3,20}?) streak$/i.exec(text); if (!m) return null;
  const word = m[1].toLowerCase(), move = moveOf(word.replace(/^(?:go|gone) (?:for a |to the )?/, "")), kind = /journal|diary|^writ/.test(word) ? "journal" : /weigh/.test(word) ? "weight" : /sle(?:ep|pt)/.test(word) ? "sleep" : /water/.test(word) ? "water" : /spen|expense/.test(word) ? "money" : /pressure/.test(word) ? "pressure" : /(?:med|pill|vitamin)/.test(word) ? "medicine" : move || /gym|exercis|work/.test(word) ? "exercise" : null; if (!kind) return null;
  const rows = book.of(kind).filter(row => kind !== "exercise" || !move || move === "workout" || row.text === move); if (!rows.length) return null;
  const days = new Set(rows.map(row => dayStart(row.at).getTime())); let n = 0, day = days.has(dayStart(now).getTime()) ? 0 : -1; const open = day; while (days.has(dayStart(now, day).getTime())) { n++; day--; }
  const of = { journal: "in your journal", weight: "with a weight", sleep: "with your sleep", water: "with water", money: "with something spent", pressure: "with a blood pressure", medicine: "with medicine", exercise: move && move !== "workout" ? `with a ${move}` : "with exercise" }[kind];
  return told(n ? `${n} day${n === 1 ? "" : "s in a row"} ${of}${open ? ", up to yesterday. Nothing for today yet" : ", with today"}.` : `None just now: the last day ${of} was ${dayWords(rows.at(-1).at, now).replace(/^on /, "")}.`);
}

// ── What is asked about the spending ────────────────────────────
function asking(text, ctx) {
  const { book, now, lately } = ctx, { rest, period, said } = withoutPeriod(text, now); if (said && !period) return null; let m;
  const ask = more => ({ do: "ask", kind: "money", what: "", period, ...more }), had = lately?.asked?.kind === "money" ? lately.asked : null;
  if ((m = /^how(?:'s| is| has| are) my (water|sleep|exercise|workouts?)(?: intake)?(?: been)?(?: (?:looking|doing|going|lately))?$/i.exec(rest))) { const kind = { workout: "exercise", workouts: "exercise" }[m[1].toLowerCase()] ?? m[1].toLowerCase(); if (ctx.uses(kind)) return { do: "ask", kind, what: "", period: period ?? periodOf(kind === "water" ? "today" : "last 7 days", now) }; }
  // "Move the vet to last Friday": a day gone by, so it is no appointment.
  if ((m = /^(?:move|change|put|switch) (?:the |my )?(.{2,40}?)(?: expense| purchase)? (?:to |on )?((?:last |on |the day before |yesterday|today).*)$/i.exec(text))) { const day = withoutDay(`x ${m[2]}`, now), row = day.rest === "x" && day.day && day.at && fits(tidyWhat(m[1])) && book.spentOn(tidyWhat(m[1]), null, true).filter(each => now - each.at < 60 * DAY).at(-1); if (row && (/last|before|yesterday/i.test(m[2]) || ctx.just("money"))) return { do: "fix", id: row.id, at: day.at }; }
  if (/^(?:show|tell|give)(?: me)? (?:what|everything) (?:i|we)(?:'ve| have)? spent(?: money on)?$/i.test(rest)) return ask({ shown: true });
  if ((m = /^(?:export|download|save|print|email|send me) (?:all )?(?:my|our|the) (spending|expenses|purchases|weight|sleep|water|exercise|workouts|blood pressure|blood sugar|journal)(?: (?:log|history|list|data))?(?: (?:to|as|in|into) .{2,30})?$/i.exec(text)) && !/\b(?:list|note)s?$/i.test(text)) { const kind = { spending: "money", expenses: "money", purchases: "money", workouts: "exercise", "blood pressure": "pressure", "blood sugar": "sugar" }[m[1].toLowerCase()] ?? m[1].toLowerCase(); return { do: "open", kind, period: null, ...(book.last(kind) && { note: "“Save as a table” there gives you the whole list as a file." }) }; }
  // "And the night before", after a night.
  if ((m = /^(?:and |what about |how about |and what about )?the (?:night|day) before(?: that| last)?$/i.exec(text)) && lately && ["sleep", "money", "exercise", "water"].includes(lately.kind)) { const from = lately.asked?.period && lately.asked.period.to - lately.asked.period.from < 26 * 3_600_000 ? lately.asked.period.from : dayStart(now).getTime(), day = dayStart(from, -1).getTime(); return { do: "ask", kind: lately.kind, what: lately.asked?.what ?? "", period: { from: day, to: dayStart(day, 1).getTime(), words: dayWords(day, now) } }; }
  if (!ctx.uses("money") && !had) return null;
  if (/^what(?:'s| is| was) the (?:total|damage|sum)(?: for)?$/i.test(rest) && (said || ctx.just("money"))) return ask({ period: period ?? had?.period ?? periodOf("today", now) });
  if (/^(?:give me |show me |can i get |i want )?(?:a |the )?(?:rundown|summary|overview|recap|report|list) of (?:my|our) (?:spending|expenses|purchases)$|^(?:how|what)(?:'s| is| has) (?:my|our) spending(?: been)?(?: (?:looking(?: like)?|doing|going|like))?$|^how(?:'m| am) i doing (?:with|on) (?:my )?(?:money|spending)$/i.test(rest)) return ask({ shown: true, period: period ?? periodOf("this month", now) });
  m = whole(money("what was (?:that |the )?PAID (?:for|on|about)")).exec(text); if (m) { const row = book.of("money").findLast(each => each.value === moneyOf(m[1])?.value); if (row) return told(`${capital(line(row))}, ${dayWords(row.at, now)}.`, { kind: "money", id: row.id }); }
  m = /^(?:do|am|did) (?:i|we) (?:spend|spending|spent) (?:too much|a lot)(?: money)?(?: (?:on|at) (.{2,30}))?$/i.exec(rest); if (m) { const what = m[1] ? tidyWhat(m[1]) : "", got = fits(what || "x") && versus(periodOf("this month", now), periodOf("last month", now), what, ctx); if (got) return got; }
  if (ctx.just("money") && said && /^how much(?: (?:is it|was it|is that|have i got))?$/i.test(rest)) return ask({});
  m = /^compare /i.test(text) && kept(`^compare (?:my )?(?:spending (?:in |from |for )?)?(${PERIOD}|[a-z]+) (?:to|with|and|vs\\.?|against) (${PERIOD}|[a-z]+)$`, "i").exec(text); if (m) { const one = periodOf(m[1], now) ?? periodOf(`in ${m[1]}`, now), two = periodOf(m[2], now) ?? periodOf(`in ${m[2]}`, now); if (one && two && one.from !== two.from) return versus(one, two, "", ctx); }
  if (/^(?:what|where) (?:do|did|am|are|have) (?:i|we)(?: been)? (?:spend|spent|spending)(?: the)? least(?: (?:money )?on)?$/i.test(rest)) { const rows = period ? book.of("money", period.from, period.to) : book.of("money"), sorts = new Set(rows.map(row => row.unit)).size === 1 ? bySort(rows).filter(([sort]) => sort !== "Other") : []; if (sorts.length > 1) return told(`${sorts.at(-1)[0]}: ${cash(sorts.at(-1)[1], rows[0].unit)} of the ${total(rows)} you wrote down${period ? ` ${period.words}` : ` since ${dateWords(rows[0].at)}`}.`, { kind: "money" }); }
  if (!had && ctx.just("money") && /^(?:what did (?:i|we) spend (?:it|that)(?: all)? on|where did (?:it|that) (?:all )?go|list (?:them|it))$/i.test(text)) return ask({ shown: true, period: periodOf("today", now) });
  if (had && /^(?:and )?(?:(?:what|where) did (?:i|we) spend (?:it|that)(?: all)? on|on what|what (?:was (?:it|that) (?:for|on)|for)|where did (?:it|that) (?:all )?go|what did (?:i|we) buy|show me|list (?:them|it))$/i.test(text)) return { ...had, shown: true };
  if (/^what (?:all )?(?:did|have) (?:i|we) (?:buy|bought|purchase|purchased|pay for|paid for|spend money on)$/i.test(rest) && period) return ask({ shown: true });
  if ((m = /^how much (?:at|on|for) (.{2,40})$/i.exec(rest) ?? /^how much did (?:i|we) (?:drop|blow|waste|burn) (?:at|on) (.{2,40})$/i.exec(rest)) && fits(tidyWhat(m[1])) && book.spentOn(tidyWhat(m[1])).length) return ask({ what: tidyWhat(m[1]), period: period ?? had?.period ?? null });
  if (/^(?:any|were there any|did i (?:make|have) any|what were my) (?:big|large|expensive|major) (?:purchases?|expenses?|ones)$/i.test(rest)) return { do: "biggest", period };
  if ((m = /^(?:did i|have i) (?:write down|written down|log|logged|track|tracked|record|recorded) (?:my |the )?(.{2,40})$/i.exec(rest)) && fits(tidyWhat(m[1])) && book.spentOn(tidyWhat(m[1]), period).length) return ask({ what: tidyWhat(m[1]), did: true });
  if (had?.period && /\b(?:compared?|vs|versus|than)\b/i.test(text) && (m = kept(`^(?:(?:and )?(?:compare(?: (?:that|it))?|compared|how does (?:that|it) compare|versus|vs) (?:to|with)?|is that more than|is that less than) ?(?:in |for )?(${PERIOD}|[a-z]+)$`, "i").exec(text))) {
    const other = periodOf(m[1], now) ?? periodOf(`in ${m[1]}`, now); return other ? versus(had.period, other, had.what, ctx, had) : null;
  }
  return null;
}
/** What was spent in one stretch of time and in another. */
function versus(first, other, what, { book }, asked = null) {
  const pick = span => what ? book.spentOn(what, span) : book.of("money", span.from, span.to), one = pick(first), two = pick(other), signs = new Set([...one, ...two].map(row => row.unit)); if (!one.length && !two.length) return null;
  const sum = rows => cents(rows.reduce((n, row) => n + row.value, 0)), by = cents(sum(one) - sum(two)), on = what ? ` on ${what}` : "";
  return told(`${one.length ? total(one) : "Nothing"}${on} ${first.words}, and ${two.length ? total(two) : "nothing"} ${other.words}.${signs.size === 1 && by ? ` That is ${cash(Math.abs(by), [...signs][0])} ${by > 0 ? "more" : "less"} ${first.words}.` : ""}`, { kind: "money", asked: asked ?? { do: "ask", kind: "money", what, period: first } });
}
/** "My 5 dollar coffee every day, what does that cost me a year". */
function habit(text) {
  const m = kept(money("^(?:my |an? |if i (?:buy|get) an? )PAID (?:\\w+ ){1,3}(?:every|a|each|per) (day|week|month|weekday|workday),? (?:what|how much) (?:does|is|would|will) (?:that|it)(?: cost(?: me)?| come to| add up to| be)?(?: (?:in|a|per|over|for))? (?:a |an |one )?(year|month)$"), "i").exec(text), got = m && moneyOf(m[1]);
  return got ? `how much is ${got.value} dollars a ${m[2]} for a ${m[3]}` : null;
}

/**
 * @param {string} said the owner's sentence, put right
 * @param {{book: object, lately?: object|null, asks?: string[], answer?: string, source?: string, talk?: boolean, notes?: string[], raw?: string, now?: Date}} more
 *   asks: what the owner said before in this chat. talk: her last answer was free talk.
 */
export function trackReal(said, { book, lately = null, asks = [], answer = "", source = "", talk = false, notes = [], raw = said, now = new Date() } = {}) {
  if (!book || typeof said !== "string" || said.length > 600 || /\n/.test(said)) return null;
  said = plainHome(said); const spoken = flat(said).replace(/[.!?\s]+$/, ""); let text = flat(said).replace(LEAD, "").replace(TAIL, "").replace(/\b(what|how|where|when|that|who)s (?=[a-z])/gi, "$1's ").replace(/\b(i)m (?=[a-z\d])/gi, "$1'm ").replace(/\bdidnt\b/gi, "didn't").replace(/\b(i|we)ve (?=[a-z])/gi, "$1've "); text = figures(text); if (!text) return null;
  const uses = kind => { const last = book.last(kind); return !!last && now.getTime() - last.at < 120 * DAY; }, just = kind => lately?.kind === kind;
  const offer = (request, words) => talk ? null : told(words, { kind: request.rows[0].kind, offer: request });
  let knew; const known = () => knew === undefined ? knew = parseTrackRequest(said, now, { book, lately, raw }) : knew;
  const ctx = { known, wants: lately?.wants === "price", book, lately, asks, answer, source, notes, raw, now, uses, just, offer, asked: word => asks.slice(-2).some(each => kept(word, "i").test(each)) };
  if (lately?.offer) { if (YES.test(text) || YES.test(spoken)) return lately.offer; if (NO.test(spoken) || NO.test(text)) return told("All right, I left it out."); }
  if (lately?.share && lately.id && whole("(?:yes,? |ok,? )?(?:only|just|make it|write(?: down)?|log|put)?(?: only| just)? ?my (?:own )?(?:share|half|part)(?: please| only)?|yes|yes please").test(text)) return { do: "fix", value: lately.share };
  const short = text.length <= 200;
  const diaryTold = diary(text, ctx); if (diaryTold) return diaryTold; if (!short) return null;
  // What was said a moment ago and not written down: "log that".
  if (KEEP_IT.test(text) && !lately?.id && asks.length) { const before = asks.at(-1), got = trackReal(before, { book, now, asks: asks.slice(0, -1), notes, talk: false }) ?? null, plain = got?.do === "keep" ? got : got?.told?.lately?.offer ?? loosely(before, ctx); if (plain?.do === "keep") return plain; }
  const first = opened(text, ctx) ?? far(text, ctx) ?? budget(text, ctx) ?? back(text, ctx) ?? lent(text, ctx) ?? purse(text, ctx) ?? newest(text, ctx) ?? inARow(text, ctx) ?? cycle(text, ctx) ?? counted(text, ctx) ?? pill(text, ctx) ?? readings(text, ctx) ?? drunk(text, ctx) ?? weighed(text, ctx); if (first) return first;
  if (known()?.do === "fix") return null;
  const spent = paid(text, ctx) ?? (sure(text) !== text ? paid(sure(text), ctx) : null);
  // "I slept 8 hours and ran 2 miles": two orders, each in its own page of the log.
  if (!spent && / and /i.test(text) && / \d/.test(text)) { const parts = text.split(/,? and (?:then )?(?:i )?(?=(?:ran|slept|walked|biked|swam|drank|spent|paid|weighed|did|had|took)\b)/i).map(part => /^i /i.test(part) ? part : `i ${part}`), got = parts.length > 1 && parts.length < 5 && parts.map(part => trackReal(part, { book, now, notes, raw: part }) ?? parseTrackRequest(part, now, { book })); if (got && got.every(each => ["keep", "fix"].includes(each?.do)) && new Set(got.map(each => each.rows?.[0].kind ?? "sleep")).size > 1) return { parts }; }
  // The older reader has it the same way, and its own place among the other tools.
  if (spent) return spent.rows && !spent.note && !spent.also && JSON.stringify(spent.rows) === JSON.stringify(known()?.rows) ? null : spent;
  const asked = asking(text, ctx) ?? habit(text); if (asked) return asked;
  // What the older readers know as it stands stays theirs.
  const body = /^what(?:'s| is| was) my average (sleep|blood pressure|blood sugar|weight)$/i.exec(text) ?? /^how (?:did|have) i (sleep|slept)(?: been)? (?:this week|last week|this month|lately)$/i.exec(text);
  if (body) { const kind = /sle/i.test(body[1]) ? "sleep" : /pressure/i.test(body[1]) ? "pressure" : /sugar/i.test(body[1]) ? "sugar" : "weight"; if (!book.last(kind)) return { do: "ask", kind, period: periodOf("this month", now), ...(kind !== "sleep" && { pick: "mean" }) }; }
  const plainer = sure(text); if (plainer !== text && /\band another\b|\bblown\b| stuff\b|^i (?:think|believe|guess)\b/i.test(text)) { const got = parseTrackRequest(plainer, now, { book, lately }); if (got) return got; }
  if (ctx.known()) return known().do === "keep" && known().rows[0].kind === "sleep" ? sameNight(known(), ctx) : null;
  const clear = sure(text); if (clear !== text) { const got = parseTrackRequest(clear, now, { book, lately }); if (got?.do === "keep" && got.rows[0].kind === "money") return got; }
  const move = moved(text, ctx); if (move) return move;
  // "My weight is 200 pounds", from somebody who never kept one.
  const heavy = !uses("weight") && whole(money(`(?:i weigh|my (?:current )?weight is|i'm weighing)(?: about| around)? NUM ?${LB}(?: now| today| right now)?`)).exec(text); if (heavy) { const value = numberOf(heavy[1]), unit = unitOf(heavy[2]), got = value > 30 && value < 900 && offer({ do: "keep", rows: [{ kind: "weight", value, unit, text: "", at: now.getTime() }] }, `Shall I write down ${value} ${pounds(unit)}? Then I can tell you later how it changes.`); if (got) return got; }
  // "Whats my average blood pressure": the same question as it is written.
  if (text !== spoken) { const got = parseTrackRequest(text, now, { book, lately }); if (got?.do === "ask" || got?.do === "usual") return got; }
  return null;
}
/** A line typed on the page of one kind: "i got gas, 38 bucks", "lunch 14.50 plus 3 tip", "3 miles in 28 min", "145 after lunch". Rows, or null for the page's own reader. */
export function trackTyped(kind, typed, book, now = new Date()) {
  if (kind === "journal" || kind === "medicine" || kind === "weight" || /\n/.test(typed) || typed.length > 160) return null;
  let text = flat(typed).replace(/[.!\s]+$/, ""); const eager = new Proxy(book, { get: (own, key) => key === "last" ? which => own.last(which) ?? (which === kind ? { kind, at: now.getTime(), text: "", unit: "" } : undefined) : key === "of" && kind === "sleep" ? () => [] : typeof own[key] === "function" ? own[key].bind(own) : own[key] });
  if (kind === "pressure" || kind === "sugar") { const bare = text.replace(/,? (?:(?:right |just )?(?:after|before) (?:resting|sitting|breakfast|lunch|dinner|eating|meals?|bed|a walk|exercise|coffee)|fasting|sitting|lying down)\b/i, ""); return bare === text ? null : readQuick(kind, bare, now); }
  if (kind === "money") text = text.replace(/^([a-z][a-z' -]{1,30}) (?=[$€£]?\d[\d.,]* (?:plus|and|with|\+) (?:an? )?[$€£]?\d[\d.%]*(?: percent)? tip$)/i, "$1 was ").replace(/^(?=\d{1,3} [a-z][a-z' -]{1,30} (?:at|for|@) [$€£]?\d[\d.,]* (?:each|apiece)$)/i, "bought ").replace(/^([$€£]?\d[\d.,]*(?: (?:dollars|bucks))?) cash /i, "$1 ");
  if (kind === "sleep") text = /\bnap\b/i.test(text) ? `took a ${text.replace(/^(?:i )?(?:took |had )?(?:an? )?/i, "")}` : /\bsle(?:pt|ep)|\bbed\b/i.test(text) ? text : `slept ${text.replace(/^(?:(?:maybe|about|around|like|only|just) )+/i, "")}`;
  if (kind === "exercise" && /^[\d.]+ ?(?:miles?|mi|km|k)\b.* in /i.test(text)) { const move = book.of("exercise").findLast(row => ["mi", "km"].includes(row.unit))?.text, verb = { run: "ran", walk: "walked", "bike ride": "biked", swim: "swam", hike: "hiked" }[move]; if (!verb) return null; text = `${verb} ${text}`; }
  if (kind === "exercise" && /^\d/.test(text) && / and |,/.test(text)) text = `did ${text.replace(/,(?! and)/g, " and")}`;
  const got = trackReal(text, { book: eager, lately: { kind }, source: "track", now }) ?? (text === flat(typed).replace(/[.!\s]+$/, "") ? null : parseTrackRequest(text, now, { book: eager }) ?? { do: "keep", rows: readQuick(kind, text, now) }), rows = got?.do === "keep" ? got.rows : null; return rows?.length && rows.every(row => row.kind === kind) ? rows : null;
}
/** "My blood pressure is 128 over 82", and then "write it down". */
function loosely(text, { book, now }) {
  const said = flat(text).replace(LEAD, "").replace(TAIL, ""), log = said.replace(/^(?:i|my) (?:weigh|weight is) /i, "my weight ").replace(/^my /i, "");
  for (const each of [`log my ${log.replace(/\b(?:is|was) /i, "")}`, `log ${log}`, `log that ${said}`]) { const got = parseTrackRequest(each, now, { book }); if (got?.do === "keep" && got.rows[0].kind !== "journal") return got; }
  return null;
}
