/**
 * SUMS-3: a sum that goes on. After "15% tip on $64" people say "and 20%?",
 * "split it 3 ways" or "plus 5 dollars", after "5 miles in km" they say "and
 * 10?". Each short message either works on with the last result or puts another
 * figure into the last question. The answer always names the figure it went on
 * from. Anything that could mean two things goes on to Athena.
 */
import { inFigures } from "./sum-words.mjs";
import { cashIn } from "./money-read.mjs";

const LEAD = /^(?:(?:hey|hi|ok|okay|athena|great|cool|thanks|thank you|now|then|so|and|but|also|next|please|can you|could you)[, ]+)+/;
const N = "([$€£]?\\d[\\d,]*(?:\\.\\d+)?)", PC = "(\\d{1,4}(?:\\.\\d+)?) ?%", REF = "(?:that|it|this|the (?:result|answer|total|sum|number|amount|price|bill))", TAX = "( (?:sales tax|tax|vat|tip|discount))?";
const whole = words => new RegExp(`^(?:${words})$`);
const TIMES = [[whole(`(?:double|twice) ?${REF}?`), 2], [whole(`triple ?${REF}?`), 3], [whole(`quadruple ?${REF}?`), 4]];
const SHARE = [[whole(`(?:halve|half(?: of)?) ${REF}|halve|(?:cut|divide|split) ${REF} in half`), 2], [whole(`(?:a|1) third of ${REF}|1\\/3 of ${REF}`), 3], [whole(`(?:a|1) (?:quarter|fourth) of ${REF}|1\\/4 of ${REF}`), 4]];
const BY = whole(`(?:multiply(?: ${REF})? by|(?:${REF} )?(?:times|x|\\*|multiplied by)(?: ${REF} by)?) ${N}`), INTO = whole(`(?:divide(?: ${REF})? by|(?:${REF} )?(?:divided by|\\/|÷)) ${N}`);
const MORE = whole(`(?:add|plus|\\+|${REF} plus) ${N}(?: (?:to|on|onto)(?: top of)? ${REF}| more| on top)?`), LESS = whole(`(?:minus|less|subtract|take|take away|take off|-|${REF} minus) ${N}(?: (?:from|off)(?: of)? ${REF}| away| off)?`);
const PLUS = whole(`(?:(?:add|plus|\\+|${REF} (?:plus|with)|with) (?:an? )?${PC}${TAX}(?: (?:to|on)(?: top of)? ${REF}| on top)?|increase ${REF} by ${PC})`), OFF = whole(`(?:(?:minus|less|subtract|take|take off|${REF} minus) (?:an? |another |an extra )?${PC}${TAX}(?: (?:from|off)(?: of)? ${REF}| off)?|(?:another |an extra |an additional )?${PC} off(?: of)?(?: ${REF})?|(?:decrease|reduce) ${REF} by ${PC})`);
const OF = whole(`${PC}(?: (tip|tax|sales tax))? (?:of|on) ${REF}`);
const SPLIT = whole(`(?:split|divide|share) (?:${REF} )?(?:up )?(?:between |among |by |with |into |for )?(?:the )?(\\d{1,3})(?: (ways?|people|persons?|of us|friends|parts?))?|(?:each|per person)(?: (?:for|with|between|if we are))? (\\d{1,3})(?: people| of us)?|(?:for|between|among) (?:the )?(\\d{1,3}) (?:people|of us|friends)`);
const ROUND = whole(`round(?: ${REF})?(?: off)?( up| down)?(?: to (?:the )?(?:nearest )?(whole number|ten|hundred|thousand|cent|dollar|(\\d) (?:decimals?|decimal places?|places)))?`), PLACES = { ten: -1, hundred: -2, thousand: -3, cent: 2 };
const POWER = whole(`(?:square ${REF}|${REF} squared|squared)|(cube ${REF}|${REF} cubed|cubed)`), ROOT = whole(`(?:the )?square root of ${REF}`);
// Another figure in the same question.
const AGAIN = /^((?:what (?:about|if)|how about|and|or|make (?:it|that)|try|with|at|on|of|for|if (?:it|i)(?:'s| is| was)?)(?: (?:it's|it is|it was|we (?:do|tip)|i (?:do|tip)|with|at|on|for|make it|in|of))*) /;
const TO = /^(?:(?:and|or|what about|how about|what(?:'s| is) (?:that|it)|how much is (?:that|it)|that|it|now|convert (?:that|it))[, ]+)*(?:(?:in|to|into) ([a-z/ ]{1,18})|how many ([a-z ]{1,15}?) (?:is|are) (?:that|it))$/;
const FIGURE = /[$€£]?\d[\d,]*(?:\.\d+)?( ?%)?/g;

const plain = value => { const text = String(Number(value.toPrecision(15))); return Number.isFinite(value) && !/e/.test(text) ? text : null; };
const short = value => Number(value.toFixed(4)).toLocaleString("en-US", { maximumFractionDigits: 4 });

/** The question with another figure, percentage, or number of people in it; null when it isn't clear which one is meant. */
function swapped(state, said, lead) {
  const ask = state.ask; if (!ask) return null;
  const all = [...ask.matchAll(FIGURE)], put = (old, words) => ask.slice(0, old.index) + words + ask.slice(old.index + old[0].length);
  const rates = all.filter(each => each[1]), others = all.filter(each => !each[1]);
  // "And 20% off" is taken off what is left; "what about 20% off" is the same question again.
  if (/^(?:what|how|or|make|try)/.test(lead) && /% off\b/.test(ask)) said = said.replace(/ off(?: instead)?$/, "");
  let m = whole(`(?:an? )?${PC}${TAX}`).exec(said);
  if (m) {
    if (!rates.length && /^(?:split|divide|share)/.test(ask) && /tip/.test(m[2] ?? "")) return `${ask} with ${m[1]}% tip`;
    return rates.length === 1 && (lead || /%$/.test(said)) && (!m[2] || ask.includes(m[2].trim())) ? put(rates[0], `${m[1]}%`) : null;
  }
  if (!lead) return null;
  m = /^(\d{1,3}) (?:people|ways|persons|of us|friends)$/.exec(said);
  if (m) { const people = [...ask.matchAll(/(?<=\b(?:between|among|by|with|for|into) )\d{1,3}(?![\d.,]*\d| ?%)|\b\d{1,3}(?= (?:people|ways|persons?|of us|friends)\b)/g)]; return people.length === 1 ? put(people[0], m[1]) : null; }
  m = /^(?:an? )?([$€£]?)(\d[\d,]*(?:\.\d+)?)((?: [a-z]+){0,2})$/.exec(said); if (!m || others.length !== 1) return null;
  // "What about 15", after a tip of 20% on 64, could be either.
  if (rates.length && !m[1] && !/ ?(?:on|for|of)$/.test(lead)) return null;
  const words = new Set(ask.match(/[a-z]+/g)); if (m[3].trim() && !m[3].trim().split(" ").every(word => words.has(word) || /^(?:bill|check|total)$/.test(word))) return null;
  return put(others[0], `${m[1] || /^[$€£]/.exec(others[0][0])?.[0] || ""}${m[2]}`);
}

/** The next state after one short message, or null. `base` works out a whole question. */
function step(state, text, base) {
  const typed = inFigures(text).replace(/[?.!\s]+$/, "").replace(/,? (?:please|athena|now|then|instead|too|as well)$/, ""); if (!typed || typed.length > 70) return null;
  const said = typed.replace(LEAD, ""), work = said.replace(/^(?:what(?:'s| is)|how much(?: is)?)(?: (?:that|it))? (?=(?:each|per person)\b)/, "").replace(/^(?:what(?:'s| is| would be)|how much is|calculate|make (?:it|that)(?= (?:double|triple|plus|minus|times))) /, "");
  // Another unit, or another amount in the same units.
  if (state.turn) {
    const { amount, from, to } = state.turn, into = TO.exec(typed), more = /^(?:an? )?(\d[\d,]*(?:\.\d+)?)(?: ([a-z ]{1,18}))?$/.exec(typed.replace(AGAIN, ""));
    if (into) return base(`${plain(amount)} ${from} to ${into[1] ?? into[2]}`);
    if (more && AGAIN.test(typed) && to) return base(`${more[1]} ${more[2] ?? from} to ${to}`);
  }
  const lead = AGAIN.exec(typed)?.[1] ?? "", other = swapped(state, typed.replace(AGAIN, "").replace(LEAD, ""), lead);
  if (other) return base(other);
  const { value, unit, total } = state; if (!Number.isFinite(value)) return null;
  const digits = plain(value); if (digits === null) return null;
  const sign = state.sign ?? "", at = sign + digits, sum = total ? sign + plain(total) : at, hit = pattern => pattern.exec(work);
  const times = TIMES.find(([pattern]) => pattern.test(work))?.[1] ?? hit(BY)?.[1], share = SHARE.find(([pattern]) => pattern.test(work))?.[1] ?? hit(INTO)?.[1];
  // Twice the tip, or twice the whole bill? She can ask.
  if (times || share) {
    if (total) return null;
    const by = String(times ?? share); if (!unit) return base(`${value < 0 ? `(${digits})` : at} ${times ? "*" : "/"} ${by}`);
    const figure = Number(by.replaceAll(",", "")), out = times ? value * figure : value / figure; if (!Number.isFinite(out) || !out) return null;
    const near = each => (each >= 100 ? Number(each.toFixed(1)) : Number(each.toPrecision(4))), about = Math.abs(near(out) - out) < 1e-9 * Math.abs(out) ? "" : "about ";
    return { ask: "", value: out, unit, turn: { amount: out, from: unit.many, to: null }, answer: `${near(value).toLocaleString("en-US")} ${near(value) === 1 ? unit.one : unit.many} ${times ? "×" : "÷"} ${by} is ${about}${near(out).toLocaleString("en-US")} ${near(out) === 1 ? unit.one : unit.many}.` };
  }
  if (unit) return null;
  let m;
  if ((m = hit(PLUS))) return base(`${sum} plus ${m[1] ?? m[3]}%${m[2] ?? ""}`);
  if ((m = hit(OFF))) return base(`${sum} minus ${m[1] ?? m[3] ?? m[4]}%`);
  if ((m = hit(OF))) return base(`${m[1]}%${m[2] ? ` ${m[2]} on` : " of"} ${sum}`);
  if ((m = hit(MORE))) return base(`${sum} + ${m[1]}`);
  if ((m = hit(LESS))) return base(`${sum} - ${m[1]}`);
  if ((m = hit(SPLIT))) { const people = m[1] ?? m[3] ?? m[4]; return Number(people) < 2 ? null : base(state.money ? `split ${sign ? sum : `$${sum}`} between ${people} people` : `${sum} / ${people}`); }
  if (/^(?:split|share) (?:it|that|this) /.test(work) && state.money) return base(work.replace(/ (?:it|that|this) /, ` ${sign ? sum : `$${sum}`} `));
  if (hit(ROOT)) return base(`square root of ${digits}`);
  if ((m = hit(POWER))) return sign ? null : base(`${value < 0 ? `(${digits})` : digits}^${m[1] ? 3 : 2}`);
  if ((m = hit(ROUND))) {
    const from = total || value, size = 10 ** (m[3] ? Number(m[3]) : PLACES[m[2]] ?? 0), scaled = Number((from * size).toPrecision(14)), out = Number(((/up/.test(m[1]) ? Math.ceil : /down/.test(m[1]) ? Math.floor : Math.round)(scaled) / size).toPrecision(14));
    const show = amount => (sign ? cashIn(sign)(amount) : short(amount));
    return { ask: "", sign, money: state.money, value: out, answer: out === from ? `${show(out)} is already round.` : `${show(from)} rounded${m[1] ?? ""} is ${show(out)}.` };
  }
  return null;
}

const THANKS = /^\W*(?:(?:and )?in words|thanks?|thank you|ok|okay|wow|nice|great|cool|hmm+|got it|perfect)\W*$/i;
/** The answer to a short message after a sum. `asks` are the owner's messages before it, oldest first. */
export function nextSum(text, asks, base) {
  if (!asks.length || String(text ?? "").length > 80 || /[\n\r]/.test(String(text ?? "").trim())) return null;
  const chain = []; let state = null;
  for (const ask of asks.slice(-8).reverse()) { if ((state = base(ask))) break; if (!THANKS.test(ask)) { if (ask.length > 80) return null; chain.unshift(ask); } }
  for (const ask of state ? [...chain, text] : []) if (!(state = step(state, ask, base))) return null;
  return state?.answer ?? null;
}
