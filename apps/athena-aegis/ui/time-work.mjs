/**
 * EXACT-ANSWERS-1: sums with hours and minutes, which a language model adds
 * up as if an hour had a hundred of them. Lengths of time put together, the
 * hours of a shift or a whole week with the lunch taken out, and running: pace,
 * finish time and speed. As with the other sums, a message with a word that has
 * no place goes on to Athena. Pure words, no DOM.
 */
import { RegExp } from "./kept-pattern.mjs";
import { cashIn, cents } from "./money-read.mjs";
import { inFigures } from "./sum-words.mjs";

const neat = (value, places = 2) => value.toLocaleString("en-US", { maximumFractionDigits: places });
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|well|now|athena|please)[,.! ]+)*(?:(?:can|could|would|will) you (?:please )?)?(?:(?:tell me|help me|calculate|compute|work out|figure out|find) )?/;
function tidy(text) {
  const said = String(text ?? "").toLowerCase().replace(/[’‘`]/g, "'").replace(/[–—]/g, "-").replace(/\s+/g, " ").trim();
  if (!said || said.length > 300 || !/\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|half|hour|marathon)\b/.test(said)) return "";
  const lengths = said.replace(/\b(?:a )?half(?: an?)?[- ]hour\b/g, "30 minutes").replace(/\b(?:three )?quarters? of an hour\b/g, all => (/^t/.test(all) ? "45 minutes" : "15 minutes")).replace(/\b(?:an|one|1) hour and a half\b/g, "1.5 hours").replace(/\b(\w+) hours and a half\b/g, "$1 and a half hours").replace(/\b(?:an|a) (?=(?:hour|minute|second)\b)/g, (all, at, whole) => (/(?:per|times|[$€£]\d[\d.,]*|dollars|bucks) $/.test(whole.slice(0, at)) ? all : "1 "));
  // "5k" is a race here, not five thousand.
  return inFigures(lengths.replace(/(\d) ?k\b/g, "$1 km")).replace(/(\d),(?=\d{3}\b)/g, "$1").replace(/(?:,? (?:please|thanks|thank you|athena|for me))+$/, "").replace(/[?!.= ]+$/, "").replace(LEAD, "").trim();
}

// ---- Lengths of time -------------------------------------------------------------
const H = "(\\d+(?:\\.\\d+)?) ?(?:hours?|hrs?|h)\\b", M = "(\\d+(?:\\.\\d+)?) ?(?:minutes?|mins?|m)\\b", S = "(\\d+(?:\\.\\d+)?) ?(?:seconds?|secs?|s)\\b", AND = "(?:,? and |, ?| )?";
const LENGTH = `(?:${H}(?:${AND}${M})?(?:${AND}${S})?|${M}(?:${AND}${S})?|${S})`;
const secondsOf = m => { const [h = 0, hm = 0, hs = 0, om = 0, os = 0, s = 0] = m.map(each => Number(each ?? 0)); return h * 3600 + (hm + om) * 60 + hs + os + s; };
/** 8100 as "2 hours 15 minutes". */
export function lengthWords(seconds) {
  const all = Math.round(seconds), h = Math.floor(all / 3600), m = Math.floor(all % 3600 / 60), s = all % 60, say = (n, one) => n && `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;
  return [say(h, "hour"), say(m, "minute"), say(s, "second")].filter(Boolean).join(" ") || "0 minutes";
}
const hours = seconds => `${Number.isInteger(Number((seconds / 36).toFixed(6))) ? "" : "about "}${neat(seconds / 3600)} hours`;
const also = seconds => (seconds <= 3600 ? "" : seconds % 3600 ? ` That is ${hours(seconds)}, or ${neat(seconds / 60)} minutes.` : ` That is ${neat(seconds / 60)} minutes.`);
function adding(said) {
  let ask = said.replace(/^(?:(?:what(?:'s| is|s)|how (?:much|long) is|the total of|total|sum of) )+/, "").replace(/ (?:altogether|in total|in all|total)$/, ""), verb = /^(add(?: up| together)?|subtract|take(?: away)?) /.exec(ask)?.[1] ?? "";
  const from = /^(?:subtract|take)/.test(verb); ask = ask.slice(verb ? verb.length + 1 : 0);
  const first = new RegExp(`^${LENGTH}`), found = []; let sign = 1, joined = !!verb;
  for (;;) {
    const hit = first.exec(ask); if (!hit) return null;
    found.push({ seconds: secondsOf(hit.slice(1)), sign, words: hit[0].trim() }); ask = ask.slice(hit[0].length); if (!ask) break;
    const link = found.length === 1 && /^ ?(times|x|\*|×|multiplied by|divided by|\/|÷) ?(\d{1,4}(?:\.\d+)?)$/.exec(ask);
    if (link) { const by = Number(link[2]), split = /^[d/÷]/.test(link[1]); if (!by || verb) return null; const all = split ? found[0].seconds / by : found[0].seconds * by; return `**${lengthWords(all)}**.${also(Math.round(all))}`; }
    const next = (from ? /^ (from) / : /^(?: ?(\+|-) ?| (plus|minus|less|and|to|take away) |,? and |, ?)/).exec(ask); if (!next) return null;
    const how = next[1] ?? next[2] ?? ","; if (!/^(?:,|and|to)$/.test(how)) joined = true; if (how === "-" && !/^ - /.test(ask)) return null;
    sign = /^(?:-|minus|less|take away)$/.test(how) ? -1 : 1; ask = ask.slice(next[0].length); if (found.length > 60) return null;
  }
  if (!joined || found.length < 2) return null;
  // "Subtract 20 minutes from 2 hours".
  if (from) { if (found.length !== 2) return null; found[0].sign = -1; }
  const all = found.reduce((sum, each) => sum + each.sign * each.seconds, 0); if (all < 0) return null;
  return `**${lengthWords(all)}**.${also(all)}`;
}
function inBoth(said) {
  const m = new RegExp(`^(?:convert |turn |change |what(?:'s| is|s) )?(\\d+(?:\\.\\d+)?) ?(hours|minutes|mins|seconds|secs) (?:in|into|to|as) (hours|minutes|mins),? (?:and )?(minutes|mins|seconds|secs)(?:,? and seconds)?$`).exec(said) ?? (() => { const back = /^how many (hours|minutes|mins),? and (minutes|mins|seconds|secs) (?:is|are(?: there)? in|in) (\d+(?:\.\d+)?) ?(hours|minutes|mins|seconds|secs)$/.exec(said); return back && [back[0], back[3], back[4], back[1], back[2]]; })();
  if (!m || m[3][0] === m[4][0] || m[2][0] === m[3][0]) return null;
  return `${neat(Number(m[1]))} ${m[2]} is **${lengthWords(Number(m[1]) * { h: 3600, m: 60, s: 1 }[m[2][0]])}**.`;
}

// ---- Hours worked ------------------------------------------------------------------
const AT = "(noon|midday|midnight|\\d{1,2}(?:[:.]\\d{2})?(?: ?(?:am|pm|a\\.m\\.?|p\\.m\\.?|a|p)\\b)?)", DAY = "(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?s?";
const WEEK = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
function clockOf(text) {
  if (/^noon|^mid/.test(text)) return { at: text === "midnight" ? 0 : 720, sure: true };
  const m = /^(\d{1,2})(?:[:.](\d{2}))? ?([ap])?/.exec(text), h = Number(m[1]), min = Number(m[2] ?? 0); if (h > 24 || min > 59 || m[3] && (h > 12 || !h)) return null;
  return m[3] ? { at: h % 12 * 60 + min + (m[3] === "p" ? 720 : 0), sure: true, half: true } : { at: h % 24 * 60 + min, sure: h > 12 || !h };
}
/** Minutes from one clock time to the next. Without am or pm it is the first time the clock shows it again: 9 to 5 is 8 hours. */
function shift(a, b) {
  const from = clockOf(a), to = clockOf(b); if (!from || !to) return null;
  const whole = from.sure && to.sure || !from.half && !to.half && (from.sure || to.sure), turn = whole ? 1440 : 720;
  const long = ((to.at - from.at) % turn + turn) % turn || turn;
  // "9 to 11pm" may be 2 hours or 14.
  return from.half !== to.half && !whole && long <= 120 ? null : long;
}
const RANGE = new RegExp(`(?:\\bfrom |(\\bbetween ))?${AT} ?(?:-|to|until|till|til|(?<=\\bbetween .{1,10})and) ?${AT}(?![\\d:%])`, "g");
function worked(said) {
  const ranges = [...said.matchAll(RANGE)].map(hit => [hit[0], hit[2], hit[3], new RegExp(`\\b(${DAY})[ ,:]*$`).exec(said.slice(0, hit.index))?.[1] ?? ""]); if (!ranges.length || ranges.length > 40 || /[$€£]\d[\d.]* ?(?:-|to) /.test(said)) return null;
  const asks = /\b(?:hours?|how long|how much time|time between|worked|working|shifts?|time ?(?:sheet|card))\b/.test(said), clear = ranges.every(each => /[:apnm]/.test(each[1]) && /[:apnm]/.test(each[2]));
  if (!asks && !(clear && /\b(?:lunch|break)\b/.test(said)) && !(clear && /^(?:what(?:'s| is|s) )?(?:from )?[\d:. apm]+ ?(?:-|to) ?[\d:. apm]+$/.test(said))) return null;
  let rest = said.replace(RANGE, " # "), pay = null, off = 0;
  rest = rest.replace(/,? ?(?:(?:at|for|making|earning|and i (?:make|earn|get)|i (?:make|earn|get)) )?([$€£])(\d+(?:\.\d+)?) ?(?:an?|per|\/|each) ?(?:hour|hr|h)\b/, (all, sign, rate) => { pay = { sign, rate: Number(rate) }; return " "; });
  const LUNCH = "(?:(?:unpaid|lunch|dinner|meal|coffee) )*(?:breaks?|lunch(?:es)?|dinner|unpaid|off)";
  rest = rest.replace(new RegExp(`(?:,? (?:with|minus|less|and|but|without|not counting|taking|i (?:had|took|take|get)))*(?: 1| an?)? ?${LENGTH}(?:-| )?${LUNCH}`), (...m) => { off = secondsOf(m.slice(1, 7)) / 60; return " "; });
  const span = new RegExp(`\\b(${DAY}) ?(?:-|to|through|thru) ?(${DAY})\\b`).exec(rest); let days = 1;
  if (span) { const a = WEEK.indexOf(span[1].slice(0, 3)), b = WEEK.indexOf(span[2].slice(0, 3)); days = (b - a + 7) % 7 + 1; rest = rest.replace(span[0], " "); }
  else { const many = /\b(\d) (?:days|shifts)(?: (?:a|per|this|last) week)?\b/.exec(rest); if (many) { days = Number(many[1]); rest = rest.replace(many[0], " "); } }
  if (days < 1 || days > 1 && ranges.length > 1) return null;
  const left = rest.replace(new RegExp(`\\b${DAY}\\b`, "g"), " ").replace(/\b(?:if|i|we|she|he|they|work(?:ed|ing|s)?|sle(?:ep|pt)|awake|open|my|the|a|an|is|are|was|did|do|does|have|how|many|much|long|hours?|total|time|between|and|what'?s?|that|it|this|in|of|for|to|on|from|at|week(?:ly)?|today|yesterday|shifts?|sheet|card|timesheet|timecard|add|up|each|every|per|day|daily|then|there|altogether|all|will|would|be|make|get|paid|pay|earn|with|count|so)\b/g, " ").replace(/[#,:;.()+&?' -]/g, "");
  if (left) return null;
  const spans = ranges.map(each => shift(each[1], each[2])); if (spans.some(each => !each)) return null;
  const times = Math.max(days, spans.length), gross = spans.reduce((sum, each) => sum + each, 0) * days, net = gross - off * times; if (net <= 0) return null;
  const say = minutes => lengthWords(minutes * 60), figure = net % 60 ? `, or ${hours(net * 60)}` : "";
  const first = spans.length === 1 && days === 1, how = first ? off ? ` ${say(gross)} less ${say(off)}.` : "" : `\n\n${(spans.length > 1 ? spans.map((each, i) => `- ${ranges[i][3] && `${ranges[i][3][0].toUpperCase()}${ranges[i][3].slice(1)}, `}${ranges[i][1]} to ${ranges[i][2]}: ${say(each)}`) : [`- ${days} days of ${say(spans[0])}`]).concat(off ? [`- Less ${say(off)} each day`] : []).join("\n")}`;
  // Hours are paid in tenths and hundredths, so both ways of writing them are there.
  return `**${say(net)}**${figure}.${pay ? ` At ${cashIn(pay.sign)(pay.rate)} an hour that is **${cashIn(pay.sign)(cents(net / 60 * pay.rate))}** before tax.` : ""}${how}`;
}

// ---- Running ------------------------------------------------------------------------
const MILE = 1.609344, HALF = 21.0975, FULL = 42.195;
const FAR = "(half[ -]?marathon|(?:full )?marathon|\\d+(?:\\.\\d+)? ?(?:miles?|mi|kilomet(?:er|re)s?|kms?|met(?:er|re)s?|m)\\b)(?: (?:run|race))?";
const kmOf = text => (/^half/.test(text) ? HALF : /marathon/.test(text) ? FULL : Number.parseFloat(text) * (/mi/.test(text) ? MILE : /k/.test(text) ? 1 : .001));
const PER = "(?:(?: ?min(?:ute)?s?)?(?: (?:a|per|each|every)|/| ?/ ?)? ?(miles?|mi|kilomet(?:er|re)s?|kms?)\\b)(?: pace)?", PACE = `(?:(\\d{1,2})(?::(\\d{2}))?|(\\d{1,2}\\.\\d+))(?=[ /-]?min|:| (?:a|per) |/|(?<=:\\d\\d) )[ -]?${PER}`;
// In words, because aloud "5:00 a kilometer" would be five o'clock.
const paceWords = secondsPerKm => [lengthWords(secondsPerKm * MILE), lengthWords(secondsPerKm)];
function running(said) {
  if (!/\b(?:pace|miles?|mi|km|kms|kilomet\w+|marathon|meters?|metres?)\b/.test(said) || /\b(?:driv\w*|drove|car|gallon|mpg|flight|fly|train|calories|burn|remind|away|from .+ to )\b/.test(said)) return null;
  let rest = said.replace(/\b(?:a|1) (?=(?:mile|km|kilomet(?:er|re)) (?:in|run)\b)/, "1 "), pace = null, km = 0, time = 0, m, ofMile = true;
  if ((m = new RegExp(PACE).exec(rest))) { pace = (m[3] ? Number(m[3]) * 60 : Number(m[1]) * 60 + Number(m[2] ?? 0)); ofMile = /^mi/.test(m[4]); if (ofMile) pace /= MILE; if (!(pace > 0)) return null; rest = rest.replace(m[0], " # "); }
  else if ((m = /\b(\d{1,2}(?:\.\d+)?) ?(mph|miles (?:an|per) hour|km\/h|kph|kmh|kilomet(?:er|re)s (?:an|per) hour)/.exec(rest)) && /\b(?:pace|treadmill|run|jog|walk|marathon|minutes? (?:a|per) (?:mile|km))\b/.test(rest)) { const speed = Number(m[1]) * (/^m/.test(m[2]) ? MILE : 1); if (!speed) return null; pace = 3600 / speed; ofMile = /^m/.test(m[2]); rest = rest.replace(m[0], " # "); }
  // "5 miles at 8:30 pace": a mile, as the distance is in miles.
  else if (/\bmiles?\b/.test(rest) && (m = /\b(\d{1,2}):(\d{2})(?= pace\b)/.exec(rest))) { pace = (Number(m[1]) * 60 + Number(m[2])) / MILE; rest = rest.replace(m[0], " # "); }
  const given = pace;
  const to = pace && /(?:in(?:to)?|to|as|what is that in|=)(?: a)? (?:min(?:ute)?s?)?(?: ?(?:per|a|\/) ?)?(miles?|mi|kilomet(?:er|re)s?|kms?)(?: pace)?$/.exec(rest); if (to) rest = rest.replace(to[0], " ");
  if ((m = new RegExp(`\\b${FAR}`).exec(rest))) { km = kmOf(m[1]); rest = rest.replace(m[0], " # "); }
  if ((m = new RegExp(`\\b(?:sub[ -]?)?${LENGTH}`).exec(rest))) { time = secondsOf(m.slice(1)); rest = rest.replace(m[0], " # "); }
  else if ((m = /\b(\d{1,2}):(\d{2})(?::(\d{2}))?\b/.exec(rest))) {
    time = m[3] ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : Number(m[1]) * 60 + Number(m[2]);
    // 1:45 for a half marathon is an hour and 45 minutes: nobody runs a kilometer in under 2:20.
    if (!m[3] && km && time / km < 140) time *= 60;
    rest = rest.replace(m[0], " # ");
  } else if (km >= FULL && (m = /\bsub[ -]?(\d)\b/.exec(rest))) { time = Number(m[1]) * 3600; rest = rest.replace(m[0], " # "); }
  const wants = /\b(?:pace|fast|speed|time|long|far|distance|finish|per|mph|splits?|km\/h)\b/.test(rest) || /\bmin(?:ute)?s? (?:a|per)\b/.test(rest);
  const left = rest.replace(/\b(?:if|i|we|i'm|im|you|my|me|a|an|the|is|are|was|do|does|did|can|could|run(?:ning|s)?|ran|jog(?:ged|ging)?|walk(?:ed|ing)?|bik(?:ed?|ing)|cycl(?:ed?|ing)|row(?:ed|ing)?|swam|swim|race|finish(?:ed|ing)?|complete|go(?:ing)?|went|cover(?:ed)?|what(?:'?s| is)?|how|fast|long|far|much|many|pace|speed|time|times|distance|will|would|should|need|needs|have|must|to|in|at|for|of|on|with|it|its|that|this|take|takes|took|be|get|per|mile|miles|km|minutes?|mins?|minute|hour|and|mph|km\/h|average|avg|splits?|goal|under|treadmill|then|break|by)\b/g, " ").replace(/[#,:;.()?'/=+ -]/g, "");
  if (left || !wants && !to) return null;
  const both = perKm => { const [mile, each] = paceWords(perKm), speed = 3600 / perKm; return { mile, each, speed: `${neat(speed / MILE, 1)} miles an hour, or ${neat(speed, 1)} km an hour` }; };
  if (km && time && !given) {
    const perKm = time / km; if (perKm < 20 || perKm > 3600) return null;
    const { mile, each, speed } = both(perKm);
    // On a bike it is the speed that counts.
    if (/\b(?:bik|cycl)/.test(said)) return `**${speed.replace(" miles an hour, or", " miles an hour**, or")}.`;
    return `**${mile} a mile**, or ${each} a kilometer. That is ${speed}.`;
  }
  if (km && given && !time) { const all = km * given; return `**${lengthWords(all)}**, at ${both(given)[ofMile ? "mile" : "each"]} a ${ofMile ? "mile" : "kilometer"} all the way.`; }
  if (time && given && !km) { const far = time / given; return ofMile ? `About **${neat(far / MILE)} miles**, or ${neat(far)} km.` : `About **${neat(far)} km**, or ${neat(far / MILE)} miles.`; }
  if (given && !km && !time) { const { mile, each, speed } = both(given); return `**${mile} a mile**, or ${each} a kilometer. That is ${speed}.`; }
  return null;
}

/** The exact answer in words, or null when Athena should answer. */
export function timeWork(text) {
  const said = tidy(text); if (!said) return null;
  return inBoth(said) ?? adding(said) ?? worked(said) ?? running(said);
}
