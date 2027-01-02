/**
 * CARRY-ON-1: what an answer leads to. Gas for the way just asked about, there
 * and back and for three; one more fraction to practice; an alarm that should
 * ring on weekdays; a reminder on three days said without commas. Read after
 * errand-talk.mjs. Every figure is worked out from what stands in the chat, and
 * one that is missing is asked for. Fixed rules, no model, no DOM.
 */
import { kept } from "./kept-pattern.mjs";
import { CHORE } from "./list-talk.mjs";
import { inWords } from "./list-words.mjs";

const LEAD = /^(?:(?:ok|okay|so|well|athena|hey|now|alright|great|thanks|cool|right|hm+|um|uh|oh|then|yes|yeah|no|please|can you|could you)[, ]+)+/i;
const flat = text => String(text ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "").replace(LEAD, "").replace(/ (?:please|for me|thanks|thank you)$/i, "");
const plainOf = text => String(text ?? "").replace(/\*\*/g, ""), number = text => Number(String(text).replace(/,/g, ""));
const coins = value => `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, show = value => value.toLocaleString("en-US", { maximumFractionDigits: 1 });
const DAY = "(?:mon|tues|wednes|thurs|fri|satur|sun)days?", AT = "at (?:\\d{1,2}(?::?[0-5]\\d)?(?: ?[ap]\\.?m\\.?)?|noon)";
const big = day => day.replace(/s$/, "").replace(/^./, letter => letter.toUpperCase());

/** "Every Monday, Wednesday and Friday at 6", when two days or more stand in one reminder without an "every". */
function onDays(text) {
  const run = kept(`(?: on)? (${DAY}(?:(?:,? and |, | )(?:on )?${DAY})+)(?= |$)`, "i").exec(text); if (!run || !/^(?:remind me|wake me|set an alarm)\b/i.test(text) || /\b(?:every|each|next|this|or|from|between|until|not|except)\b/i.test(text)) return "";
  const days = [...new Set(run[1].toLowerCase().match(kept(DAY, "gi")).map(big))], rest = text.replace(run[0], "").trim(), at = kept(`(?:^| )(${AT})(?= |$)`, "i").exec(rest); if (days.length < 2 || kept(DAY, "i").test(rest)) return "";
  const task = at ? rest.replace(at[0], "").replace(/\s+/g, " ").trim() : rest; return `${task} every ${inWords(days)}${at ? ` ${at[1]}` : ""}`;
}

// ── A way, and its gas ──
const RANGE = /\b(?:roughly|about|is) ([\d,]+) to ([\d,]+) miles\b/, MPG = /\b(\d{1,2}(?:\.\d)?) ?(?:mpg|miles? (?:a|per|to (?:the|a)|on a) gallon)\b/, PRICE = /^(?:and |if |but )?(?:the )?(?:gas|fuel|a gallon)(?:'s| is| costs?| was)?(?: about| around| at)? \$?(\d(?:\.\d{1,2})?)(?: ?(?:dollars|bucks))?(?: (?:a|per) gallon)?(?: here| now| right now)?$|\$?(\d\.\d{2}) (?:a|per) gallon\b/;
function wayOf(turns) {
  const s = { low: 0, high: 0, mpg: 0, price: 0, times: 1, people: 1, asked: false };
  for (const { who, text } of turns) {
    const said = who === "user" ? flat(text).toLowerCase() : plainOf(text); let m;
    if (who !== "user") { if ((m = RANGE.exec(said))) Object.assign(s, { low: number(m[1]), high: number(m[2]), times: 1, people: 1 }); else if ((m = /^([\d,]+) miles at ([\d.]+) mpg .*At \$([\d.]+) a gallon/.exec(said))) Object.assign(s, { low: number(m[1]), high: number(m[1]), mpg: number(m[2]), price: number(m[3]), times: 1, people: 1, asked: true }); continue; }
    if (/\b(?:gas|fuel)\b/.test(said)) s.asked = true; if ((m = MPG.exec(said))) s.mpg = number(m[1]); if (s.low && (m = PRICE.exec(said))) s.price = number(m[1] ?? m[2]);
    if (/^(?:and )?(?:back|there and back|round trip|both ways)$/.test(said) && s.low) s.times = 2; if ((m = /^(?:and )?(?:split|divide) (?:it|that|this)? ?(?:between|by|among|with)? ?(?:the )?(\d{1,2})(?: of us| people| ways| friends)?$/.exec(said)) && s.low) s.people = number(m[1]);
  }
  return s;
}
function gasFor(s) {
  const way = s.low === s.high ? `${show(s.low * s.times)} miles` : `${show(s.low * s.times)} to ${show(s.high * s.times)} miles`, span = f => s.low === s.high ? f(s.low) : `${f(s.low)} to ${f(s.high)}`;
  if (!s.mpg) return `That depends on the car. It is ${way}. How many miles does yours go on a gallon, and what does gas cost there? Say “28 miles a gallon”, then “gas is 3.10”.`;
  const gallons = miles => miles * s.times / s.mpg;
  if (!s.price) return `**${span(miles => show(gallons(miles)))} gallons** for ${way}. What does a gallon cost there? Say “gas is 3.10”.`;
  const cost = span(miles => coins(gallons(miles) * s.price / s.people)); return `**${cost}**${s.people > 1 ? ` each, for ${s.people} people` : ""}${s.times > 1 ? " there and back" : ""}: ${way} at ${show(s.mpg)} miles a gallon and ${coins(s.price)} a gallon.`;
}

// ── One more to practice ──
const EASY = [["1/5", "+", "2/5"], ["3/8", "+", "2/8"], ["5/6", "-", "1/6"], ["2/7", "+", "4/7"]], FAIR = [["1/4", "+", "1/3"], ["1/2", "+", "1/5"], ["3/4", "-", "1/2"], ["2/3", "+", "1/6"], ["5/6", "-", "1/4"]];
const gcd = (a, b) => b ? gcd(b, a % b) : a, parts = text => text.split("/").map(Number);
function worked([a, sign, b]) { const [p, q] = parts(a), [r, s] = parts(b), top = p * s + (sign === "+" ? 1 : -1) * r * q, low = q * s, by = gcd(top, low); return [top / by, low / by]; }
const task = ([a, sign, b]) => `${a} ${sign === "-" ? "−" : sign} ${b}`, TASK = /Here (?:is|'s) (?:one|an easier one|another one)(?: like it)?: (\d\/\d) ([+−]) (\d\/\d)/;

/**
 * @param {string} content
 * @param {{source?: string, answer?: string, asks?: string[], open?: any[], lately?: any, turns?: {who: string, text: string}[], homeLinked?: boolean}} on
 * @returns {string | {as: string} | {say: string, source: string} | {parts: string[], one: boolean, both?: boolean} | null}
 */
export function carryOn(content, { source = "", answer = "", asks = [], open = [], lately = null, turns = [], homeLinked = true } = {}, now = new Date()) {
  const text = flat(content); if (!text || text.length > 160) return null;
  const is = form => kept(`^(?:${form})$`, "i").exec(text), hers = plainOf(answer), before = asks.map(flat), say = (words, from = "exact") => ({ say: words, source: from }); let m;

  // ── Days ──
  const days = onDays(text); if (days) return { as: days };
  // "Remind me to call mom Monday and dad Tuesday": two people, two days, two reminders.
  if ((m = is(`remind me to (\\w+) (.{2,40}?) (?:on |this |next )?(${DAY})(?: (${AT}))? and (?:to )?(.{2,40}?) (?:on |this |next )?(${DAY})(?: (${AT}))?`)) && !kept(DAY, "i").test(m[2] + m[5])) { const hour = m[4], second = CHORE.test(m[5]) ? m[5] : `${m[1]} ${m[5]}`; return { parts: [`remind me on ${m[3]}${hour ? ` ${hour}` : ""} to ${m[1]} ${m[2]}`, `remind me on ${m[6]}${m[7] ? ` ${m[7]}` : ""} to ${second}`], one: true, both: true }; }
  const ran = /\b(\d+(?:\.\d+)?) miles?(?: of (?:running|walking|biking|jogging))? in (\d+) minutes\b/.exec(hers), each = ran && Number(ran[1]) ? Math.round(Number(ran[2]) * 60 / Number(ran[1])) : 0;
  if (source === "track" && each && (m = [0, `${Math.floor(each / 60)}:${String(each % 60).padStart(2, "0")}`]) && is("what(?:'s|s| is| was) (?:my |the )?pace(?: is that| was that)?|what pace (?:is|was) (?:that|it)|how fast (?:is|was) that")) return say(`**${m[1]}** a mile, or about ${show(60 / (Number(m[1].split(":")[0]) + Number(m[1].split(":")[1]) / 60))} miles an hour.`);
  const just = (lately?.ids ?? []).length === 1 ? open.find(each => each.id === lately.ids[0]) : null;
  if (just && source === "reminder" && (m = is(`(?:but |make (?:it|that) |do (?:it|that) )?(?:only |just )?(?:on |for )?(?:the )?(weekdays|weekends|every ?day|daily|weeknights|${DAY}(?:(?:,? and |, | )${DAY})*)(?: only)?`))) {
    const at = new Date(just.due), when = /week ?end/i.test(m[1]) ? "weekend" : /week(?:day|night)/i.test(m[1]) ? "weekday" : /every|daily/i.test(m[1]) ? "day" : inWords([...new Set(m[1].toLowerCase().match(kept(DAY, "gi")).map(big))]);
    const many = /^(?:weekend|weekday|day)$/.test(when) || /s$/i.test(m[1]) || / and /.test(when); if (many && !Number.isNaN(at.getTime())) return { parts: ["cancel that", `remind me every ${when} at ${at.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase()} to ${just.text.replace(/^[A-Z](?![A-Z])/, letter => letter.toLowerCase())}`], one: true };
  }
  // "Remind me then", after "every 4 to 6 hours" and "I took 2 at noon".
  if (is("(?:and )?remind me (?:then|when i can|when it's time|when its time)(?: again)?")) {
    const given = /\bAt (\d{1,2}(?::\d\d)?) ?([AP]M) at the earliest\b/.exec(turns.filter(each => each.who !== "user").slice(-3).map(each => plainOf(each.text)).join("\n")), what = before.slice(-6).reverse().map(each => /\b(ibuprofen|tylenol|acetaminophen|advil|motrin|aleve|naproxen|aspirin)\b/i.exec(each)?.[1]).find(Boolean);
    if (given) return { as: `remind me at ${given[1]} ${given[2].toLowerCase()} that I can take ${what ? what.toLowerCase() : "the next dose"} again if I still need it` };
  }

  // "And the toast for 3", beside the eggs timer, and "for 30 minutes" under the rain sounds.
  if (source === "reminder" && /\btimer\b/i.test(hers) && (m = is("(?:and |also |plus )+(?:one for |a timer for |a )?(?:the |my )?([a-z]{3,16}(?: [a-z]{3,16})?)(?: timer)? (?:for|at|in) (\\d{1,3}) ?(minutes?|mins?|hours?|seconds?)?"))) return { as: `set a ${m[1].toLowerCase()} timer for ${m[2]} ${m[3] ?? "minutes"}` };
  if (source === "music" && (m = is("(?:just |only )?for (?:about )?(\\d{1,3}|an?|half an) (minutes?|mins?|hours?)"))) return { as: /half/i.test(m[1]) ? "stop the music in 30 minutes" : `stop the music in ${/^an?$/i.test(m[1]) ? 1 : m[1]} ${m[2]}` };
  if ((m = is("(?:and )?remind me (an?|half an|\\d{1,3}) ?(hours?|minutes?|mins?) before (?:that|then|it)(?: to (.{3,50}))?")) && before.slice(-2).some(each => /\bsun(?:set|rise)|\bsun\b.*\b(?:set|rise|go down|come up)/i.test(each))) {
    const clock = /\b(\d{1,2}):(\d\d) ?([ap])\.?m/i.exec(hers); if (clock) { const at = new Date(now); at.setHours(Number(clock[1]) % 12 + (/p/i.test(clock[3]) ? 12 : 0), Number(clock[2]) - (/^half/i.test(m[1]) ? .5 : /^an?$/i.test(m[1]) ? 1 : Number(m[1])) * (/^h/i.test(m[2]) ? 60 : 1), 0, 0); return { as: `remind me ${at <= now ? "tomorrow " : ""}at ${at.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase()} ${m[3] ? `to ${m[3]}` : `that the sun ${/rise|come up/i.test(before.slice(-2).join(" ")) ? "rises" : "sets"} at ${clock[1]}:${clock[2]}`}` }; }
  }

  // ── The way and its gas ──
  const to = before.slice(-4).reverse().map(each => /\b(?:get|go|going|drive|driving|trip|travel|fly)(?: \w+)? to ([a-z][a-z .]{2,24})$/i.exec(each)?.[1]).find(Boolean);
  if (to && (m = is("how far (?:is (?:it|that)|away is it) from ([a-z][a-z .]{2,24})")) && !/^(?:here|there|home|me|us|my|the)\b/i.test(m[1])) return { as: `how far is ${to} from ${m[1]}` };
  const gasAsk = /^(?:and |so )?(?:how much (?:is|will|would|does|for)(?: the)?(?: it cost in)? (?:gas|fuel)(?: be| cost)?(?: for (?:that|it|the (?:trip|drive|way)))?|what(?:'s|s| is| will| would) (?:the )?(?:gas|fuel)(?: be| cost)? (?:for (?:that|it)|cost)|how much (?:gas|fuel) (?:do i need|is that|will (?:that|it) (?:take|use)))$/i.test(text), car = MPG.test(text.toLowerCase()) && !/\bfor \d/i.test(text) && text.split(" ").length < 11, cost = PRICE.test(text.toLowerCase()) && text.split(" ").length < 9, more = is("(?:and )?(?:back|there and back|round trip|both ways)") || is("(?:and )?(?:split|divide) (?:it|that|this)? ?(?:between|by|among|with)? ?(?:the )?\\d{1,2}(?: of us| people| ways| friends)?");
  if (gasAsk || car || cost || more) { const s = wayOf([...turns, { who: "user", text: content }]), old = wayOf(turns); if (s.low && (gasAsk || old.asked) && (!more || old.mpg && old.price) && turns.slice(-6).some(each => RANGE.test(plainOf(each.text)) || /\b(?:gallons?|mpg)\b/.test(each.text))) return say(gasFor(s)); }

  // ── A fraction more ──
  const hard = turns.filter(each => each.who !== "user" && TASK.test(plainOf(each.text))), last = hard.at(-1) && TASK.exec(plainOf(hard.at(-1).text)), since = last ? turns.slice(turns.lastIndexOf(hard.at(-1)) + 1).length : 99, now1 = last && since < 7 ? [last[1], last[2] === "−" ? "-" : "+", last[3]] : null;
  const fractions = now1 || /\b\d\/\d\b.*=.*same bottom number/is.test(turns.filter(each => each.who !== "user").slice(-2).map(each => plainOf(each.text)).join("\n"));
  if (fractions) {
    const next = (from, word) => say(`Here is ${word}: **${task(from[hard.length % from.length])}**. Say the answer when you have it, or “show me how”.`), easy = now1 && EASY.some(each => task(each) === task(now1));
    if (is("(?:can you )?(?:give|make|write|do|show) (?:him|her|me|us|them) (?:a|another|one more|some)(?: more)? ?(?:practice |similar |new )?(?:problems?|one|questions?|fractions?)(?: to (?:try|solve|do|practice))?(?: like (?:it|that|this))?|(?:another|one more|next)(?: one| problem)?|(?:quiz|test) (?:him|her|me|them)")) return next(easy ? EASY : FAIR, now1 ? "another one" : "one like it");
    if (now1 && is("(?:that's |thats |that is |it's |its |this is |that was )?(?:way |much |a bit |a little )?too (?:hard|difficult)(?: for (?:him|her|me))?|(?:an? |something )?easier(?: one)?|(?:give|make) (?:him|her|me|it) (?:an )?easier(?: one)?")) return next(EASY, "an easier one");
    if (now1 && is("(?:that's |thats |it's |its )?too easy|(?:a )?harder(?: one)?|(?:give|make) (?:him|her|me|it) (?:a )?harder(?: one)?")) return next(FAIR, "another one");
    if (now1 && is("(?:show (?:him|her|me|us) (?:how|the (?:answer|steps))|(?:i|he|she) (?:don'?t|doesn'?t) know|how|what(?:'s| is) the answer|help (?:him|her|me))")) return { as: `what is ${now1.join(" ")}` };
    if (now1 && (m = is("(?:(?:he|she) (?:says|said|got|thinks)(?: it's| its| it is)?|is it|it's|its|it is|i (?:got|think|say)(?: it's| its)?|the answer is|that's|maybe)? ?(\\d{1,2}) ?(?:/|over) ?(\\d{1,2})"))) {
      const [top, low] = worked(now1), [a, b] = [Number(m[1]), Number(m[2])]; if (!b) return null;
      if (a * low === b * top) return say(`**Right!** ${task(now1)} is ${top}/${low}.${a !== top ? ` ${a}/${b} is the same, and ${top}/${low} is its simplest form.` : ""} Say “another one” for more.`);
      const [, q] = parts(now1[0]), [, s] = parts(now1[2]); return say(q === s ? `Not yet. The bottoms are already the same, so the ${q} stays. Only the tops are ${now1[1] === "+" ? "added" : "taken away"}. Try once more.` : `Not yet. First give both the same bottom number: ${q * s / gcd(q, s)} works for ${now1[0]} and ${now1[2]}. Then ${now1[1] === "+" ? "add" : "subtract"} the tops. Try once more.`);
    }
  }

  // ── Does it fit ──
  if (before.slice(-3).some(each => /\bfit\b/i.test(each)) && (m = is("(?:it'?s |its |it is |the \\w+ is )?(?:about )?(\\d{1,3}(?:\\.\\d+)?) ?(inch(?:es)?|in|feet|foot|ft)(?: (?:long|wide))? and (?:the |my )?(\\w+(?: \\w+)?) is (?:about )?(\\d{1,3}(?:\\.\\d+)?) ?(inch(?:es)?|in|feet|foot|ft)(?: (?:long|wide))?"))) {
    const inches = (n, unit) => Number(n) * (/^f/i.test(unit) ? 12 : 1), a = inches(m[1], m[2]), b = inches(m[4], m[5]), rest = Math.round(Math.abs(b - a) * 10) / 10;
    return say(b >= a ? `**It fits**, with ${show(rest)} inches to spare: the ${m[3].toLowerCase()} is ${show(b)} inches and it is ${show(a)}. Measure the doors on the way in too.` : `**It doesn't fit**, by ${show(rest)} inches: the ${m[3].toLowerCase()} is ${show(b)} inches and it is ${show(a)}.`);
  }

  // ── A chore, and a home that is not linked ──
  if ((m = is("add (.{6,60})")) && CHORE.test(m[1]) && !/[,;]|\d|\b(?:urgent|important|priority|first)\b|\b(?:to|on|from|list|calendar|contacts?|today|tomorrow|tonight|\w+day)\b(?! the )/i.test(m[1]) && /^(?:|list|exact|reminder|calendar|track)$/.test(source)) return `add ${m[1]} to my to do list`;
  if (!homeLinked && is("(?:good ?night[, ]+)?(?:turn|switch|shut) (?:everything|it all|all of it) off|(?:good ?night[, ]+)?(?:turn|switch|shut) off everything|(?:set|make|turn|put) the lights (?:to )?(?:low|down low|dim|really low|warm|bright)|dim the lights|lights (?:low|off|out)")) return { as: "turn off the lights" };
  return null;
}
