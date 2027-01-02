/**
 * TIMER-WORDS-1: the short ways people ask for a timer. "Timer 10", "egg timer
 * 6 min", "countdown 5 minutes", "timer until 5:30", "two timers, 5 and 10
 * minutes". Her model has no timer, so each one no rule read was only a promise.
 *
 * Pure logic, no DOM and no model. Everything becomes the plain order that
 * athena-reminders.mjs carries out, and she says the time back, so a misreading
 * shows at once.
 */
import { RegExp } from "./kept-pattern.mjs";
import { CLOCK_WORDS, SPAN, parseClock, spanMs } from "./reminder-times.mjs";

const flat = text => String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const whole = source => new RegExp(`^(?:${source})$`, "i");
const many = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"}`;

const TENS = "twenty|thirty|forty|fifty", ONES = "one|two|three|four|five|six|seven|eight|nine";
const NUMBER = `(?:\\d{1,3}|(?:${TENS})(?:[ -](?:${ONES}))?|${ONES}|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen)`;
const HALF = "(?:an? )?half[ -](?:an[ -])?hour|(?:an? )?(?:three[ -])?quarters?(?: of)?(?: an)?[ -]hour|(?:an? )?couple(?: of)? minutes|(?:one|two|three|four|five) and a half (?:minutes|hours)";
const SHORT = "\\d{1,2} ?h(?:(?:ou)?rs?)?(?: ?(?:and )?\\d{1,2} ?(?:m(?:in(?:ute)?s?)?)?)?|\\d{1,3} ?m(?: ?\\d{1,2} ?s?)?|\\d{1,3} ?s|\\d{1,2}(?::\\d{2}){1,2}|(?:an|one) hour(?: and)? \\d{1,2}";
/** A length of time with its unit, in any of the ways it is written. */
const LENGTH = `(?:${HALF}|${SPAN}|${SHORT})`;

/** "1h 20m", "90s", "1:30", "half hour" and, for a timer, a bare "10" as the plain "10 minutes". Null for anything else. */
export function lengthOf(said, unit = "minutes") {
  const text = flat(said).toLowerCase().replace(/^(?:about|around|roughly|like|maybe|exactly) /, "");
  if (whole(NUMBER).test(text)) { const length = `${text} ${unit}`; return spanMs(length) ? length : null; }
  if (/^(?:an? )?half[ -](?:an[ -])?hour$/.test(text)) return "30 minutes";
  if (/^(?:an? )?quarter(?: of)?(?: an)?[ -]hour$/.test(text)) return "15 minutes";
  if (/^three[ -]quarters?(?: of)?(?: an)?[ -]hour$/.test(text)) return "45 minutes";
  if (/^(?:an? )?couple(?: of)? minutes$/.test(text)) return "2 minutes";
  if (whole(SPAN).test(text)) return text;
  // "1:30" on a timer is what a kitchen timer shows: a minute and a half.
  let m = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})$/.exec(text);
  if (m) return +m[3] > 59 || m[1] && +m[2] > 59 ? null : put(+(m[1] ?? 0) * 3600 + m[2] * 60 + +m[3]);
  m = /^(?:(\d{1,2}|an|one) ?h(?:(?:ou)?rs?)?)(?: ?(?:and )?(\d{1,2}) ?(?:m(?:in(?:ute)?s?)?)?)?$/.exec(text);
  if (m) return put((/\d/.test(m[1]) ? +m[1] : 1) * 3600 + (m[2] ?? 0) * 60);
  m = /^(\d{1,3}) ?m(?: ?(\d{1,2}) ?s?)?$/.exec(text) ?? /^()(\d{1,3}) ?s$/.exec(text);
  return m ? put(m[1] * 60 + +(m[2] ?? 0)) : null;
}
/** Seconds as two units at the most, which is what the time rules read. */
function put(seconds) {
  if (!seconds) return null;
  const hours = Math.floor(seconds / 3600), minutes = Math.floor(seconds % 3600 / 60), rest = seconds % 60;
  const parts = rest ? [[hours * 60 + minutes, "minute"], [rest, "second"]] : [[hours, "hour"], [minutes, "minute"]];
  return parts.filter(([n]) => n).map(([n, unit]) => many(n, unit)).join(" and ");
}

const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|now|then|alright)[, ]+)*(?:athena[,:]? )?(?:(?:can|could|would|will) you )?(?:please )?/i;
const TAIL = /(?:,? (?:please|pls|for me|now|thanks|thank you))+$/i;
const VERB = "(?:(?:set|start|create|make|give me|run|begin|put on|do|get me|i need|i want|i'd like|i would like|need)(?: me)?(?: up)? )";
const THE = "(?:(?:an?|the|my|another|one more|one) )?";
const PLAIN = "(?:(?:new|quick|short|little|simple|visual) )*";
// A name is up to three words, none of which turns the sentence into something else.
const NAME = "((?:(?!(?:an?|the|my|for|to|on|of|is|was|are|and|or|how|what|when|why|who|where|which|does|do|did|cancel|stop|delete|remove|clear|end|kill|pause|resume|continue|unpause|restart|reset|add|extend|change|make|move|check|show|turn|snooze|shorten|minutes?|hours?|seconds?|from|with|app|page|code|script|program|widget|button|bomb)\\b)[a-z][\\w'-]* ){1,3}?)";
const TIMER = "(?:count ?down timer|count ?down|timer)";
const WHAT = "(?:,? (?:for|called|named|labell?ed) (.{2,40}))";
const SIZE = `(${LENGTH}|${NUMBER})`, MEASURED = `(${LENGTH})`;

const NOUN_FIRST = whole(`${VERB}?${THE}${PLAIN}${NAME}?(${TIMER})(?:,? please)?[:,]?(?: (?:for|of|to|from|at|on))? ${SIZE}(?: long)?${WHAT}?`);
const SIZE_FIRST = whole(`${VERB}?${THE}${PLAIN}${MEASURED}[ -]${PLAIN}${NAME}?(${TIMER})${WHAT}?`);
const THING_FIRST = whole(`${VERB}?${THE}${PLAIN}timer for (?:the |my |some |an? )?([a-z][a-z' -]{1,38}?),?(?: (?:for|to|at|of|in))? ${MEASURED}`);
const COUNT = whole(`(?:do an? |give me an? )?count(?:ing)? ?down (?:from |for )?${MEASURED}`);
const TIME_IT = whole(`time (?:(?:me|us) (?:for )?)?${MEASURED}${WHAT}?`);
const ON_CLOCK = whole(`(?:put|set|start) ${MEASURED} on (?:the|a|my) (?:clock|timer)`);
const RING = whole(`(?:beep|ring|ding|buzz|chime|go off|make a (?:sound|noise)|ring a bell|sound an alarm)(?: (?:at )?me)? in ${SIZE}`);
const NUDGE = whole(`(?:(?:buzz|ping|nudge|poke|alert|notify|hit) me(?: up)?|let me know|give me a (?:shout|nudge|ping|buzz|holler|heads[ -]?up)) in (${NUMBER})`);
const HIT_UP = whole(`hit me up in ${MEASURED}`);
const POMODORO = whole(`${VERB}?${THE}${PLAIN}(?:(?:pomodoro|pomo)(?: (?:timer|session|sprint|round))?)(?: (?:for|of))?(?: ${SIZE})?`);
const POMODORO_SIZED = whole(`${VERB}?${THE}${MEASURED}[ -](?:pomodoro|pomo)(?: (?:timer|session))?`);
const UNTIL = whole(`${VERB}?${THE}${PLAIN}${NAME}?(${TIMER})(?: (until|till|til|to|for|that ends at|ending at))? (?:at )?(${CLOCK_WORDS})${WHAT}?`);

/** What it is for, without its little words. Null when the words can't be a name. */
function called(...said) {
  const name = said.map(each => flat(each).replace(/^(?:the|my|your|some|an?) /i, "")).find(Boolean) ?? "";
  return /^(?:me|us|it|that|this|now|later|today|tonight|tomorrow|when|if|after|before|every|each)\b/i.test(name) ? null : name;
}
const order = (length, name) => (length && name !== null ? `set a timer for ${length}${name ? ` for the ${name}` : ""}` : null);

/**
 * A short ask for one timer as the plain order, "set a timer for 6 minutes for
 * the egg", or null. A clock, "timer until 5:30", gives "remind me about your
 * timer at 5:30".
 */
export function timerOrder(said) {
  const text = flat(said).replace(/[?.!\s]+$/, "").replace(LEAD, "").replace(TAIL, "");
  if (!text || text.length > 120) return null;
  let m = POMODORO.exec(text) ?? POMODORO_SIZED.exec(text);
  if (m) return order(m[1] ? lengthOf(m[1]) : "25 minutes", "pomodoro");
  // Before the lengths: "timer for 5pm" is a clock, "timer for 5" and "timer for 5:30" are not.
  m = UNTIL.exec(text);
  if (m && (m[3] && !/^(?:to|for)$/i.test(m[3]) || parseClock(m[4])?.explicit && /[a-z]/i.test(m[4]))) {
    const name = called(m[1], m[5]);
    return name === null ? null : `remind me about your ${name ? `${name} ` : ""}timer at ${m[4]}`;
  }
  // "Countdown 10" may be asked of her voice, so a countdown wants its unit.
  m = NOUN_FIRST.exec(text);
  if (m && !(/^count ?down$/i.test(m[2]) && whole(NUMBER).test(m[3]))) return order(lengthOf(m[3]), called(m[4], m[1]));
  m = SIZE_FIRST.exec(text);
  if (m) return order(lengthOf(m[1]), called(m[4], m[2]));
  m = THING_FIRST.exec(text);
  if (m) return order(lengthOf(m[2]), called(m[1]));
  m = TIME_IT.exec(text);
  if (m) return order(lengthOf(m[1]), called(m[2]));
  m = COUNT.exec(text) ?? ON_CLOCK.exec(text) ?? RING.exec(text) ?? NUDGE.exec(text) ?? HIT_UP.exec(text);
  if (m) return order(lengthOf(m[1]), "");
  return null;
}

const ITEM = `(?:an? |one |another )?(?:one )?(?:for |of )?${SIZE}(?: (?:for|called) (?:the |my |some )?([a-z][a-z' -]{1,30}?))?`;
const LISTED = whole(`${VERB}?(?:the |my |some )?(?:(two|three|four|five|2|3|4|5|a couple of|a few|several) )?(?:separate |different )?timers[:,]?(?: (?:for|of|at|to))? (.+)`);
const SIZED_LIST = whole(`${VERB}?(.+?)[ -](?:minute )?timers?`);
const AND_ANOTHER = whole(`(${VERB}?.*?\\btimer\\b.*?),? and (?:then )?(?:also )?(?:another|one|a second|a second one)(?: (?:timer|one))? (?:for |of )${SIZE}(?: for (?:the |my )?([a-z][\\w' -]{1,30}))?`);
const COUNTS = { two: 2, "a couple of": 2, three: 3, four: 4, five: 5 };
/** TIMERS-NAMED-1: "eggs 7 minutes", "the sauce for 20", where what it is for stands before its length. */
const NAMED = whole(`(?:an? |one |another )?(?:one )?(?:for )?(?:the |my |some )?([a-z][\\w'-]*(?: [a-z][\\w'-]*){0,2}?)(?::| -| for| at| is|,)? ${SIZE}`);
const NO_NAME = /^(?:are|is|was|were|have|had|need|take|took|ran|run|rang|said|last|for|of|about|around|and|one|two|another|until|till|at|in|my|the|an?|half|quarter|couple)$|\b(?:timers?|minutes?|hours?|seconds?)\b/i;
const pieceOf = text => { const plain = whole(ITEM).exec(text); if (plain) return plain; const named = NAMED.exec(text); return named && !NO_NAME.test(named[1]) ? [named[0], named[2], named[1]] : null; };
/** "5 and 10 minutes", "10 minutes for the rice and 6 for the eggs". A bare number has the unit of a neighbour. */
function sizes(list) {
  const pieces = flat(list).split(/,? and (?!a half\b)|[,;] ?/i).flatMap(piece => /^\d{1,3}(?: \d{1,3})+(?: [a-z]+)?$/i.test(piece) ? piece.split(/ (?=\d)/) : [piece]).map(pieceOf);
  if (pieces.length < 2 || pieces.length > 5 || pieces.includes(null)) return null;
  const unitOf = piece => /\b(second|minute|hour)s?$/i.exec(piece[1])?.[1], known = pieces.map(unitOf).filter(Boolean);
  // Nothing says minutes or hours, and "timers for 5 and 10" are minutes. Mixed units belong to their own numbers.
  const unit = `${(known.at(-1) ?? "minute").toLowerCase()}s`;
  const out = pieces.map(piece => order(lengthOf(piece[1], unit), called(piece[2])));
  return out.includes(null) ? null : out;
}
/** Several timers asked for in one breath, each as its own order, or null. */
export function timersApart(said) {
  const text = flat(said).replace(/[?.!\s]+$/, "").replace(LEAD, "").replace(TAIL, "");
  if (!text || text.length > 200 || !/\btimers?\b/i.test(text) || !/ then /i.test(text) && timerOrder(text)) return null;
  // "A timer for 25 minutes, then a 5 minute break": the second one rings when the break is over.
  const then = /^(?:(?:set|start|give me|i need|make)(?: me)? )?(?:an? |the )?(?:timer for (\d{1,3}) ?min(?:ute)?s?|(\d{1,3})[ -]min(?:ute)? timer)(?: (?:of|for) (?:the )?([a-z]{3,20}))?,? (?:and )?then (?:an? |another |one )?(?:for )?(\d{1,3})[ -]?min(?:ute)?s?(?: (?:for (?:a |the )?|of )?(break|rest|pause))?$/i.exec(text);
  if (then) { const first = Number(then[1] ?? then[2]), second = Number(then[4]); return first && second && first + second < 1440 ? [order(`${first} minutes`, then[3] ? called(then[3]) : ""), order(`${first + second} minutes`, then[5] ? `end of the ${then[5].toLowerCase()}` : "second part")] : null; }
  let m = LISTED.exec(text);
  if (m) { const out = sizes(m[2]), said = m[1]?.toLowerCase(), count = COUNTS[said] ?? (Number(said) || 0); return out && (!count || count === out.length) ? out : null; }
  // "A 10 minute timer and a 20 minute timer", "a timer for the eggs 7 minutes and one for the rice 18 minutes".
  const both = /^(.*?\btimer\b.*?),? and (?:then )?(?:also )?(.+)$/i.exec(text);
  if (both) {
    const one = timerOrder(both[1]), next = both[2].replace(/^(?:an?|another) (?=\d|for\b)/i, "one "), named = /^(?:one|another) /i.test(next) && !whole(`one (?:for |of )?${SIZE}`).test(next) ? pieceOf(next) : null;
    const two = /\btimer\b/i.test(both[2]) ? timerOrder(both[2]) : named && order(lengthOf(named[1]), called(named[2]));
    if (one && two) return [one, two];
  }
  m = AND_ANOTHER.exec(text);
  if (m) {
    const first = timerOrder(m[1]) ?? (/^(?:set|start) a timer for /i.test(m[1]) ? m[1] : null), second = order(lengthOf(m[2]), called(m[3]));
    return first && second ? [first, second] : null;
  }
  // "A 5 and a 10 minute timer": the unit stands once, at the end.
  m = /^(.+?)[ -](second|minute|hour)s? timers?$/i.exec(text.replace(whole(`(${VERB})(.+)`), "$2"));
  return m && SIZED_LIST.test(text) && / and |,/.test(m[1]) ? sizes(`${m[1].replace(new RegExp(`\\b(\\d+)[ -]${m[2]}s?\\b`, "gi"), "$1").replace(/(\d)-(?=second|minute|hour)/gi, "$1 ")} ${m[2]}s`) : null;
}
