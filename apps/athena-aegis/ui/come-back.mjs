/**
 * COME-BACK-1: a sentence that leans on something a few turns back.
 *
 * In one long chat people set a timer, ask for a sum, add milk to a list, and then say "and bread", "actually it's at 11"
 * or "back to the alarms, delete them all". What stood between was no answer to that, and the sentence went to her model.
 * Here it is given the thing it speaks of, as a whole order ({ say }) or an answer ({ reply }). A free talk with her model
 * in between ends the search: then "and New Zealand" belongs to that.
 */
import { kept as keptForm, RegExp } from "./kept-pattern.mjs";
import { isGrocery } from "./list-aisles.mjs";

const flat = text => String(text ?? "").replace(/[’]/g, "'").replace(/\*/g, "").replace(/\s+/g, " ").trim(), bare = text => flat(text).replace(/[?.!]+$/, "");
const TIME = "(?:\\d{1,2}(?::\\d{2})?(?: ?[ap]\\.?m\\.?)?|noon|midnight)", WEEKDAY = "(?:mon|tues|wednes|thurs|fri|satur|sun)day", MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*";
const DAY = new RegExp(`\\b(?:(?:this |next |on )?${WEEKDAY}|tomorrow|tonight|today|(?:on )?${MONTH} \\d{1,2}(?:st|nd|rd|th)?|(?:on )?the \\d{1,2}(?:st|nd|rd|th))\\b`, "i"), HOUR = new RegExp(`\\bat ${TIME}\\b|\\b\\d{1,2}(?::\\d{2})? ?[ap]m\\b`, "i");
const EVENT = "(?:birthday |dinner |pool |christmas |halloween |engagement |going away |retirement |house ?warming |baby |bridal |surprise )?(?:dinner|lunch|brunch|party|bbq|barbecue|cookout|shower|picnic|game night|movie night|wedding|get together|potluck|reunion|sleepover|playdate)";
const TOLD = new RegExp(`\\b(?:for (?:an? |our |my )?|having (?:an? |our |my )?|throwing (?:an? |our |my )?|hosting (?:an? |our |my )?|(?:our|my|the) |[a-z]+'s )(${EVENT})\\b`, "i");
const UNIT = "(?:pounds?|lbs?|ounces?|oz|bottles?|bags?|gallons?|quarts?|cups?|cans?|boxes|box|rolls?|pizzas?|pieces?|loaves|dozen|cubic yards?|tiles?|kilos?|kg|packs?|eggs?|burgers?|hot dogs?|cookies|cupcakes)";

/** "Dinner saturday at 6", from "we have 12 people coming for dinner saturday at 6", or null. */
function eventIn(asks, word = "", trail = []) {
  // What stands in the calendar by now: it may have moved since.
  for (const each of [...trail].reverse()) { const put = each.source === "calendar" && /on your calendar: (.+?), (?:on )?([A-Z]?[\w ,]+?) from (\d{1,2}(?::\d{2})? [ap]m)/.exec(flat(each.answer)); if (put && new RegExp(`\\b${EVENT}\\b`, "i").test(put[1]) && put[1].toLowerCase().includes(word.toLowerCase())) return { what: put[1].toLowerCase(), day: put[2].replace(/^(?=[A-Z])/, "on "), hour: `at ${put[3]}` }; }
  for (const each of [...asks].reverse()) { const said = bare(each), what = TOLD.exec(said)?.[1]; if (!what || /^(?:what|when|where|who|how|is|are|do|does|did|can|could|should|remind|add|put|make|move)\b/i.test(said) || word && !what.toLowerCase().includes(word.toLowerCase())) continue; const day = DAY.exec(said)?.[0]; if (day) return { what: what.toLowerCase(), day, hour: HOUR.exec(said)?.[0] ?? "" }; }
  return null;
}
/** "6 pounds of boneless chicken", from the question and her answer. */
function amountIn({ ask, answer }) {
  const thing = /\bhow (?:much|many) ((?!more\b|time\b|money\b|days\b|is\b|does\b|do\b|longer\b|people\b)[a-z][a-z ]{1,28}?)(?: (?:do|should|would|will|for|to|i|we)\b.*)?$/i.exec(bare(ask).replace(/ i need$/i, ""))?.[1]; if (!thing) return "";
  const whole = new RegExp(`\\b(\\d{1,3} ${thing.trim().replace(/s$/, "")}s)\\b`, "i").exec(flat(answer)); if (whole && /s$/i.test(thing)) return whole[1].toLowerCase();
  const got = new RegExp(`\\b(\\d[\\d,.]*) ((?:(?:large|medium|small) )?${UNIT})\\b(?: of ((?!\\d)[a-z]+(?: [a-z]+)?))?`, "i").exec(flat(answer)); if (!got) return "";
  const what = thing.toLowerCase().replace(/^(?:gallons|bags|boxes|bottles|pounds|cups|rolls) of /, ""), unit = got[2].toLowerCase(); if (/^(?:cubic|cups?$)/.test(unit)) { const bags = /\b(\d+ bags)\b/.exec(flat(answer)); return bags ? `${bags[1]} of ${what}` : ""; }
  return what.replace(/s$/, "") === unit.replace(/^(?:large|medium|small) /, "").replace(/s$/, "") ? `${got[1]} ${unit}` : `${got[1]} ${unit} of ${got[3] && got[3].toLowerCase().includes(what) ? got[3].toLowerCase() : what}`;
}

/**
 * @param {string} text what is said now
 * @param {{ask: string, answer: string, source?: string}[]} trail the exchanges of this chat, oldest first
 * @param {{alarms?: {due: string|Date}[]}} held the alarms that are set
 */
export function comeBack(text, trail, { alarms = [], reminders = [] } = {}) {
  // "Did I call the vet", and the reminder for it is still to come: that says when.
  const did = /^did i (?:already |remember to )?([a-z]{3,12} .{3,40}?)(?: yet| already)?$/i.exec(bare(text)); if (did && reminders.filter(each => bare(each.text).toLowerCase().replace(/\b(?:the|my|a) /g, "") === did[1].toLowerCase().replace(/\b(?:the|my|a) /g, "")).length === 1) return { say: `when do i need to ${did[1]}` };
  // "Move the stain one to Saturday", with one reminder that speaks of stain.
  const other = /^(?:please )?(?:move|push|change|cancel|delete|switch) the ([a-z][a-z ]{2,24}?) one(?: (?:to|until|back|at|for) .{1,30})?$/i.exec(bare(text)); if (other && !/^(?:first|second|third|last|next|other|same|new|old|[\d: ]+(?:am|pm)?)$/i.test(other[1]) && reminders.filter(each => new RegExp(`\\b${other[1]}`, "i").test(each.text)).length === 1) return { say: bare(text).replace(/ one(?= |$)/i, " reminder") };
  const said = bare(text).replace(/^(?:(?:ok|okay|so|oh|thanks|great|and now|now)[, ]+)+(?=\S)/i, ""), last = trail.at(-1); if (!said || !last || said.length > 110) return null;
  // As far back as the app itself answered.
  let from = trail.length; while (from > 0 && trail[from - 1].source && trail.length - from < 6) from--;
  const near = trail.slice(from), back = find => near.findLast(find), asks = trail.slice(-18).map(each => flat(each.ask)); let m, hit;
  // "And bread", after a reminder and a sum. Right under the list the list hears it itself.
  if (last.source !== "list" && (m = /^(?:and |also |plus |oh and |add )+(?:some |more |an? |the )?((?!(?:what|how|buy|get|who|when|where|is|are)\b)[a-z][a-z ]{2,24}?)(?: to it| on it)?(?: too| as well| also)?$/i.exec(said)) && !/ (?:for|to|in|with|about) /i.test(m[1]) && (/^add /i.test(said) || m[1].split(" ").length < 4) && isGrocery(m[1]) && back(each => each.source === "list" && /\bshopping list\b/.test(each.answer))) return { say: `add ${m[1]} to my shopping list` };
  if (last.source !== "list" && (m = keptForm(`^(?:and |also |plus |add )+((?:\\d{1,3}|an?|two|three|four|five|six) ${UNIT} of ([a-z][a-z ]{2,24}?))(?: too| as well| also)?$`, "i").exec(said)) && isGrocery(m[2]) && back(each => each.source === "list" && /\bshopping list\b/.test(each.answer))) return { say: `add ${m[1]} to my shopping list` };
  // "Take the carrots off again", and "add invite Grandma" for the list of things to do that was made a while ago.
  if (last.source !== "list" && (m = /^(?:take|cross|get) (?:the |that |those )?([a-z][a-z ]{2,24}?) (?:back )?off(?: again| the list| my list| it)*$|^(?:delete|remove|drop|scratch) (?:the |that |those )?([a-z][a-z ]{2,24}?)(?: again)?$/i.exec(said)) && !/\b(?:lists?|notes?|alarms?|timers?|reminders?|one|all|last|first|shopping|put|your)\b/i.test(m[1] ?? m[2]) && (hit = trail.slice(-18).findLast(each => each.source === "list" && /\bshopping list\b/.test(each.answer) && flat(each.answer).toLowerCase().includes((m[1] ?? m[2]).toLowerCase())))) return { say: `remove ${m[1] ?? m[2]} from my shopping list` };
  if (last.source !== "list" && (m = /^(?:and |also )*add ((?:call|invite|buy|get|order|pick up|clean|send|book|pay|wash|pack|bring|email|text|mail|return|fix|schedule|rent|ask|print) .{2,60}?)(?: to (?:it|that|the list|that list))?$/i.exec(said)) && (hit = back(each => each.source === "list" && /I started a list called .{2,40}? and put /.test(each.answer)))) return { say: `add ${m[1]} to my ${/called (.{2,40}?) and put /.exec(flat(hit.answer))[1]} list` };
  if ((m = /^((?:make|start|create|begin|write)(?: me| us)? an? (?:to[- ]?do|check|packing|shopping|guest)[ -]?list) for (?:it|that|this)\b(.*)$/i.exec(bare(text))) && (hit = eventIn(asks))) return { say: `${m[1]} for the ${hit.what}${m[2]}` };
  // "And what about for 15 people", when the first number was told before the question.
  if ((m = /^(?:(?:and|so|but|or) )?(?:what|how) (?:about|if)(?: (?:it's|there are|we(?:'re| are)|we have))?(?: for)? (\d{1,3}|ten|twelve|fifteen|twenty|thirty|forty|fifty)(?: (people|guests|kids|adults|of us))?$/i.exec(said)) && (hit = /^(how (?:much|many) [a-z][a-z ]{1,28}?) (?:do|should|would|will) (?:i|we) (?:need|get|buy|make|order)$/i.exec(bare(last.ask))) && last.source && /^For \d+ (?:people|children|guests)/.test(flat(last.answer))) return { say: `${hit[1]} for ${m[1]} ${m[2] && !/^of/i.test(m[2]) ? m[2] : "people"}` };
  // "How do you spell necessary", "make the reminder 4:30", "what does it mean".
  if (/^(?:what does (?:it|that|that word|the word) mean|what(?:'s| is) the meaning(?: of (?:it|that(?: word)?))?)$/i.test(said) && !/^(?:words|exact|sayin|app)$/.test(last.source ?? "") && (hit = back(each => /\b(?:spell|pronounce|define|rhymes? with|synonyms? (?:for|of)|opposite of)\b/i.test(each.ask)))) { const word = /([\p{L}'-]{3,})$/u.exec(bare(hit.ask))?.[1]; if (word && !/^(?:it|that|this|word)$/i.test(word)) return { say: `what does ${word} mean` }; }
  // "I have a dentist appointment friday at 10", a sum, "actually it's at 11".
  const moved = (each, to) => {
    const answer = flat(each.answer), put = /on your calendar: (.+?), (?:on |today|tomorrow).*?\bfrom \d{1,2}(?::\d{2})? ([ap]m)/.exec(answer), ring = !put && /I will remind you (?:.+?) at \d{1,2}(?::\d{2})? ?([ap]m): (.+?)\./i.exec(answer), on = /^\d/.test(to) && !/[ap]\.?m/i.test(to) ? `${to} ${put?.[2] ?? ring?.[1]}` : to;
    return put ? { say: `move ${put[1].toLowerCase().replace(/^\w+: /, "")} to ${on} on my calendar` } : ring && !/alarm/.test(ring[2]) ? { say: `move the ${ring[2].split(" ").at(-1)} reminder to ${on}` } : null;
  };
  // "Make the Jake one 3:30", "make the meeting 2".
  if ((m = keptForm(`^(?:make|change|set) (?:the |my )?([\\p{L}']{3,20}(?: [\\p{L}']{3,20})?)(?: one)? (?:to |at |for |be )?(${TIME}|${WEEKDAY}|tomorrow)(?: instead)?$`, "iu").exec(said)) && !/^(?:timer|alarm|font|price|reminder|volume|it|that)\b/i.test(m[1]) && (hit = back(each => /^(?:calendar|reminder)$/.test(each.source) && moved(each, m[2]) && keptForm(`\\b${m[1].replace(/ (?:one|reminder|meeting|appointment)$/i, "")}\\b`, "i").test(flat(each.answer))))) { const got = moved(hit, m[2]); if (got) return got; }
  if (last.source === "calendar" && /^(?:and |so )?how (?:long|far|many hours) (?:is (?:that|it)(?: from now| away)|(?:until|till) (?:then|that|it))$/i.test(said) && (hit = /on your calendar: (.+?), (?:on |today|tomorrow)/.exec(flat(last.answer)))) return { say: `how long until my ${hit[1]}` };
  // "Lunch friday at 12", "a meeting friday at 2", "how much time between them".
  if (/^(?:so |and )?how (?:much time|long|many hours)(?: (?:do|will|would) i have| is(?: there)?| are(?: there)?)?(?: in)? between (?:them|the two|those|both|the two of them|those two)$/i.test(said)) {
    const held = new Map(); for (const each of trail) { const put = /on your calendar: (.+?), ((?:on )?[A-Z]?[\w ,]+?) from (\d{1,2}(?::\d{2})? [ap]m) to (\d{1,2}(?::\d{2})? [ap]m)\./.exec(flat(each.answer)); if (each.source === "calendar" && put) { held.delete(put[1]); held.set(put[1], put); } else if (each.source === "calendar") for (const name of held.keys()) if (flat(each.answer).includes(name) && /^(?:Taken|Gone|Deleted|Removed|Cancel)/.test(flat(each.answer))) held.delete(name); }
    const two = [...held.values()].slice(-2), at = text => { const [, h, mm, half] = /^(\d+)(?::(\d+))? ([ap])m$/.exec(text); return h % 12 * 60 + +(mm ?? 0) + (half === "p" ? 720 : 0); }; if (two.length < 2 || two[0][2] !== two[1][2]) return null;
    const [a, b] = two.sort((x, y) => at(x[3]) - at(y[3])), gap = at(b[3]) - at(a[4]), words = [gap >= 60 && `${Math.floor(gap / 60)} ${gap < 120 ? "hour" : "hours"}`, gap % 60 && `${gap % 60} minutes`].filter(Boolean).join(" and ");
    return { reply: gap < 0 ? `**None, they overlap**: ${a[1]} goes until ${a[4]}, and ${b[1]} begins at ${b[3]}.` : gap ? `**${words}**: ${a[1]} ends at ${a[4]}, and ${b[1]} begins at ${b[3]}.` : `**None**: ${a[1]} ends at ${a[4]}, and ${b[1]} begins then.` };
  }
  // "Who's coming", from the guest list of this talk.
  if (/^who(?:'s| is| all is)(?: all)? (?:coming|invited|on the (?:guest )?list)$/i.test(said) && (hit = trail.slice(-18).findLast(each => each.source === "list" && /\bGuests?\b/.test(each.answer)))) { const name = /\b(?:called|your) (Guests?(?: [^.:]{2,40}?)?)(?: and put| list\b|\.| is)/.exec(flat(hit.answer))?.[1]; if (name) return { say: `what's on my ${name} list` }; }
  // "I have to be at work at 9", "it takes 35 minutes to get there", "when should I leave".
  if (/^(?:so |and )?(?:when|what time) (?:should|do|must|would) (?:i|we) (?:have to |need to )?(?:leave|go|head out)(?: by| at| then| the house)?$/i.test(said)) { const there = asks.slice(-5).findLast(each => /\b(?:be|get|start|begins?|starts?|appointment|meeting|flight|class)\b.{0,40}\bat \d{1,2}(?::\d{2})?\b/i.test(each)), way = asks.slice(-5).findLast(each => /\b(?:takes?|drive|commute|ride|trip|walk|away)\b/i.test(each) && /\b\d{1,3} ?(?:min|hour)/i.test(each)), at = there && /\bat (\d{1,2}(?::\d{2})?(?: ?[ap]\.?m\.?)?)/i.exec(there)?.[1], long = way && /\b\d{1,3} ?(?:minutes?|mins?|hours?)(?: and \d{1,2} minutes?)?/i.exec(way)?.[0]; if (at && long && there !== way) return { say: `what time should i leave to be there at ${at} if it takes ${long}` }; }
  // "Leave by 8:25", "set an alarm for that".
  if (/^(?:set|make|put) (?:an? |my )?alarm (?:for|at) (?:that|then|that time)$/i.test(said)) { const times = [...new Set(flat(last.answer).match(/\b\d{1,2}:\d{2}(?: ?[ap]m)?|\b\d{1,2} ?[ap]m\b/gi) ?? [])]; if (times.length === 1 || /^Leave by /.test(flat(last.answer)) && times.length) return { say: `set an alarm for ${times[0]}` }; }
  // "Set a timer for 8 minutes for the eggs", "another for 12 for the bread".
  if ((m = /^(?:and )?(?:another|one more|a second|a third)(?: one| timer)? for (\d{1,3})(?: ?(minutes?|mins?|seconds?|hours?))?(?: (?:for|called) (?:the )?([a-z ]{3,20}))?$/i.exec(said)) && last.source === "reminder" && /\btimer is set\b/.test(last.answer)) return { say: `set a ${m[3] ? `${m[3]} ` : ""}timer for ${m[1]} ${m[2] ?? "minutes"}` };
  // "Netflix, 15.49 a month", "how much is that a year".
  if (/^(?:so |and )?(?:how much|what)(?:'s| is| does) (?:that|it)(?: (?:come to|cost|make))?(?: (?:a|per|each|every|in a) year| yearly)$/i.test(said)) { const added = /^Added to your bills: (.{1,60}?), [$€£]/.exec(flat(last.answer))?.[1]; if (added) return { say: `how much does ${added} cost` }; const each = /\$?(\d[\d,]*(?:\.\d{1,2})?)(?: dollars| bucks)?,? (?:a month|per month|monthly|every month|each month)\b/i.exec(bare(last.ask)); if (each) { const one = Number(each[1].replace(/,/g, "")); return { reply: `**$${(one * 12).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}** a year: 12 times $${one.toFixed(2)}.` }; } }
  if (/^(?:i(?:'ve| have)? )?(?:just |already )?paid (?:it|that)(?: already| today| just now)?$/i.test(said)) { const bill = trail.slice(-5).map(each => /^(?:(.{1,40}?) is one of your bills|Added to your bills: (.{1,40}?), [$€£]|(.{1,40}?), [$€£][\d.,]+,? is due )/.exec(flat(each.answer))).findLast(Boolean); if (bill) return { say: `i paid my ${bill[1] ?? bill[2] ?? bill[3]} bill` }; }
  if ((m = /^remind me ((?:an?|one|two|three|four|five|\d{1,2}) (?:days?|weeks?)|the day) before(?: (?:that|it|it's due|then))?$/i.exec(said)) && (hit = /^Added to your bills: (.{1,60}?), [$€£].* on ([A-Z][a-z]+ \d{1,2})\.$/.exec(flat(last.answer)))) return { say: `remind me ${/^the/i.test(m[1]) ? "a day" : m[1]} before ${hit[2]} to pay ${hit[1]}` };
  // "Coffee 8", a look at the day, "make it 9 for the coffee".
  if ((m = /^(?:make|change) (?:it|that) (?:to )?\$?(\d[\d,]*(?:\.\d{1,2})?) for (?:the )?([a-z][a-z ]{2,24})$/i.exec(said)) && back(each => new RegExp(`^(?:Written down|Changed to)\\b.*\\b${m[2]}\\b`, "i").test(flat(each.answer)))) return { say: `change the ${m[2]} to ${m[1]}` };
  // "How many days until april 15", "add that to my calendar as tax day".
  if ((m = /^(?:add|put|save|write) (?:that|it|this)(?: day| date)? (?:to|on|in) (?:my |the )?calendar (?:as|called|named) (.{2,50})$/i.exec(said)) && (hit = new RegExp(`\\b(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day, ([A-Z][a-z]+ \\d{1,2})\\b`).exec(flat(last.answer)) ?? new RegExp(`\\b(${MONTH} \\d{1,2})\\b`, "i").exec(last.ask))) return { say: `add ${m[1]} to my calendar on ${hit[1]}` };
  // "What's the plumber's number", "call him tomorrow at 10".
  if ((m = /^(?:remind me to )?call (?:him|her|them) ((?:at|on|tomorrow|tonight|today|this|next)\b.{0,30})$/i.exec(said))) { const who = asks.slice(-3).reverse().map(each => /\b((?:the|my) [a-z]+)'s (?:phone |cell )?number\b/i.exec(each)?.[1]).find(Boolean); return { say: `remind me to call ${who ? who.toLowerCase() : /\b(him|her|them)\b/i.exec(said)[1].toLowerCase()} ${m[1]}` }; }
  // The stopwatch, with a question about something else in between.
  if (last.source !== "clock" && /^(?:exact|app)$/.test(last.source ?? "") && back(each => each.source === "clock" && /stopwatch/i.test(each.answer))) { if (/^(?:stop|pause|halt) (?:it|that|timing)$/i.test(said)) return { say: "stop the stopwatch" }; if (/^how long (?:was|is) (?:it|that)(?: now| so far)?$/i.test(said)) return { say: "how long did the stopwatch run" }; }
  // "What's 19 times 23", "write that down".
  if (/^(?:write|note|jot|save|keep) (?:that|it|this)(?: down)?$/i.test(said) && last.source === "exact" && !/\n/.test(String(last.answer).trim()) && /\d/.test(last.answer) && (m = flat(last.answer).split(/(?<=[a-z\d]\.) /)[0].replace(/\.$/, "")).length < 110) return { say: `remember that ${m}` };
  const kept = /^(?:(?:delete|forget|remove|erase) (?:that|the|my last|the last) note|what did (?:you|i) (?:just )?(?:write|note|put) down)$/i.test(said) && last.source !== "memory" && trail.slice(-8).findLast(each => /^I will remember that: “/.test(flat(each.answer))); if (kept) { const note = /“(.+)”/.exec(flat(kept.answer))?.[1]; if (note) return /^what/i.test(said) ? { reply: `I wrote down: “${note}”.` } : { say: `forget that ${note}` }; }
  // "The cake is 60 dollars", "split it with my brother".
  if ((m = /^(?:split|share|divide) (?:it|that|the cost|the price) (?:with (?:my |our )?([a-z]+(?:,? and (?:my )?[a-z]+)?)|(?:between |by )?(\d{1,2})(?: ways| of us| people)?)$/i.exec(said)) && (hit = /^Written down: \$(\d[\d,]*(?:\.\d{1,2})?)()(?: for [^.$]+)?\./.exec(flat(last.answer)) ?? /\b(?:is|was|costs?|came to|comes to|for) (?:about )?(?:\$(\d[\d,]*(?:\.\d{1,2})?)|(\d[\d,]*(?:\.\d{1,2})?) (?:dollars|bucks))$/i.exec(bare(last.ask)))) { const all = Number((hit[1] || hit[2]).replace(/,/g, "")), n = m[2] ? +m[2] : / and /i.test(m[1]) ? 3 : 2; if (n > 1) return { reply: `**$${(all / n).toFixed(2)} each**, $${all.toFixed(2)} split ${n} ways.` }; }
  if ((m = keptForm(`^(?:(?:actually|no|wait|sorry|oops|oh|hmm)[, ]+)+(?:(?:it's|it is|that's|its|make (?:it|that)|i mean) )?(?:at |on |for )?(${TIME}|${WEEKDAY}|tomorrow)$`, "i").exec(said)) && !/^(?:calendar|reminder)$/.test(last.source ?? "") && (hit = back(each => /^(?:calendar|reminder)$/.test(each.source)))) {
    const got = moved(hit, m[1]); if (got) return got;
  }
  if ((m = keptForm(`^(?:the )?reminder (?:should|has to|needs to|must) be (?:at |for |on )?(${TIME}|${WEEKDAY}|tomorrow)(?: now| instead| then)?$`, "i").exec(said))) return { say: `move the reminder to ${m[1]}` };
  // "Back to the alarms, delete them all".
  if ((m = /^(?:let's go |going |go )?back to (?:the |my )?([a-z ]{3,24}?)(?: again)?(?:,|:| -) ?(.{5,80})$/i.exec(said)) && /\b(?:it|them|that|those|these)\b/i.test(m[2])) return { say: m[2].replace(/\b(?:them|those|these) all\b|\ball of them\b/i, `all my ${m[1]}`).replace(/\b(?:it|them|that|those|these)\b/i, `the ${m[1]}`) };
  // "I weigh 184 today", "what was it last time", "log it".
  if (/^(?:log|write|save|record|keep) (?:it|that)(?: down)?$/i.test(said) && (hit = back(each => /^Written down: /.test(flat(each.answer)))) && near.indexOf(hit) >= near.length - 3) return { reply: `That is written down already: ${/^Written down: (.+?)\.?(?: That makes .*)?$/.exec(flat(hit.answer))[1]}.` };
  const alarm = back(each => /\balarm\b/i.test(each.answer) && each.source === "reminder");
  if (alarm && (m = new RegExp(`^(?:(?:and|also|plus) )+(?:set )?(?:one|another|another one|one more)(?: alarm)?(?: at| for)? (${TIME})$`, "i").exec(said))) return { say: `set an alarm for ${m[1]}` };
  if (alarm && alarms.length > 1 && (m = /^(?:turn|switch|shut|take) (?:the )?(first|second|last|earlier|earliest|later|latest)(?: one| alarm)? off$|^(?:turn off|switch off|cancel|delete|remove|stop) (?:the )?(first|second|last|earlier|earliest|later|latest)(?: one| alarm)?$/i.exec(said))) {
    const rows = [...alarms].sort((a, b) => new Date(a.due) - new Date(b.due)), one = rows.at({ first: 0, earlier: 0, earliest: 0, second: 1 }[(m[1] ?? m[2]).toLowerCase()] ?? -1), at = new Date(one.due); return { say: `cancel the ${at.getHours() % 12 || 12}:${String(at.getMinutes()).padStart(2, "0")} ${at.getHours() < 12 ? "am" : "pm"} alarm` };
  }
  // "Start a second timer for 45 minutes called potatoes".
  if (/^(?:start|set|make|begin) a (?:second|2nd|third|new) timer\b/i.test(said)) return { say: said.replace(/\ba (?:second|2nd|third|new) timer/i, "another timer") };
  if (/^(?:so )?how (?:much (?:more )?time|long)(?: is| do i have)?(?: left)? (?:on|for|with) (?:both|all|the two|all three)(?: of (?:them|the timers)| timers| the timers)?$/i.test(said)) return { say: "what timers are running" };
  // "How much chicken do I need", "add that to my shopping list".
  if ((m = /^(?:add|put|write) (?:that|it|this|those|them|all that)(?: much| many| amount)?(?: down)? (?:to|on) (?:my |the |our )?((?:shopping|grocery) )?list$/i.exec(said)) && !/^\s*(?:[-•]|\d+[.)]) /m.test(String(last.answer))) for (const each of [...near].reverse().slice(0, 3)) { const much = amountIn(each); if (much) return { say: `add ${much} to my shopping list` }; }
  // "We have 12 people coming for dinner saturday at 6", and later "put the dinner on my calendar", "make an invitation for it".
  if ((m = /^(?:add|put|write|save) (?:the |our |my )?([a-z ]{3,24}|it|that) (?:on|in|to) (?:my |the |our )?calendar(?: too| as well| also)?$/i.exec(said)) && (hit = eventIn(asks, /^(?:it|that)$/i.test(m[1]) ? "" : m[1].split(" ").at(-1)))) return { say: `add ${hit.what} to my calendar ${hit.day}${hit.hour ? ` ${hit.hour}` : ""}` };
  if ((m = /^(?:can you |please )?((?:make|create|design|write)(?: me| us)? (?:an? |the |some )?(?:invitations?|invites?|flyers?|posters?)) for (?:it|that|this|the ([a-z ]{3,20}))$/i.exec(said)) && (hit = eventIn(asks, m[2]?.split(" ").at(-1), trail))) return { say: `${m[1].replace(/\binvites?\b/i, "invitation").replace(/invitations$/i, "invitation").replace(/\bsome\b/i, "an")} for ${hit.what} ${hit.day}${hit.hour ? ` ${hit.hour}` : ""}` };
  if (keptForm(`^(?:move|push|change) .{3,40} to (?:${TIME}|${WEEKDAY}|tomorrow) (?:on|in) (?:my|the|our) calendar(?: too| as well| also)$`, "i").test(said)) return { say: said.replace(/ (?:too|as well|also)$/i, "") };
  // "Who's coming: Ana, Ben, Carla" is a list of guests.
  if ((m = /^(?:who(?:'s| is) (?:coming|invited)|guests?|guest list|(?:the )?people coming)(?: are| is)?: ?(\p{L}[\p{L}' ]+(?:, ?(?:and )?[\p{L}' ]+)+(?: and [\p{L}' ]+)?)$/iu.exec(said))) return { say: `make a guest list: ${m[1]}` };
  if ((m = /^(?:make|write|take|add) an? ([a-z]+(?: [a-z]+)?) note: (.{3,300})$/i.exec(bare(text))) && !/^(?:quick|new|short|little|small|voice|thank you|sick)$/i.test(m[1])) return { say: `take a note: ${m[1]}: ${m[2]}` };
  if (/^(?:make it |do )?best (?:of|out of) (?:three|3|five|5)$/i.test(said) && back(each => /\bflip\b.*\bcoin\b|\bheads or tails\b/i.test(each.ask))) return { say: `flip a coin ${/five|5/.test(said) ? 5 : 3} times` };
  // "What day is march 15", "how many weeks is that", "remind me two weeks before", "about the taxes".
  if ((m = /^remind me ((?:an?|one|two|three|four|\d{1,2}) (?:days?|weeks?)|the day) before(?: (?:that|then|it))?(?: (?:about|to) (.{3,60}))?$/i.exec(said)) && /^(?:exact|app)$/.test(last.source)) for (const each of [...near].reverse().slice(0, 3)) { const days = flat(each.answer).match(new RegExp(`\\b${WEEKDAY}, [A-Z][a-z]+ \\d{1,2}(?:, \\d{4})?`, "g")) ?? [], asked = new RegExp(`\\b(${MONTH} \\d{1,2})\\b`, "i").exec(each.ask); if (days.length > 1) return null; if (days.length || asked) return { say: `remind me ${/^the/i.test(m[1]) ? "a day" : m[1]} before ${(days[0] ?? asked[1]).replace(/^\w+day, /, "")}${m[2] ? `${/ about /i.test(said) ? " about" : " to"} ${m[2]}` : ""}` }; }
  if ((m = /^(?:it's |that's |it is )?(?:about|for) ((?:the |my |our )?[a-z][a-z ]{2,40})$/i.exec(said)) && last.source === "reminder" && /^I will remind you .{5,60}: (?:the |my )?(?:\w+ \d{1,2}|that)\b/i.test(flat(last.answer))) return { say: `make it say ${m[1]}` };
  // "I spent 42 on groceries", "split the groceries with Sam".
  if ((m = /^(?:split|share|divide) (?:the )?([a-z ]{3,24}?) (?:with (?:my )?([a-z]+(?: and [a-z]+)?)|(\d{1,2}) ways)$/i.exec(said))) for (const each of [...asks].reverse()) { const cost = new RegExp(`\\$?(\\d[\\d,]*(?:\\.\\d{1,2})?)(?: dollars| bucks)? (?:on|for) (?:the |my )?${m[1].replace(/[^a-z ]/gi, "")}\\b`, "i").exec(each); if (!cost) continue; const n = m[3] ? +m[3] : / and /.test(m[2]) ? 3 : 2, all = Number(cost[1].replace(/,/g, "")); if (n < 2) return null; return { reply: `**$${(all / n).toFixed(2)} each**, $${all.toFixed(2)} for ${m[1]} split ${n} ways.` }; }
  return null;
}

/** Older questions of the app's own, for "and in a kilo" with something else between: the newest first, without the last one. */
export function olderQuestions(text, trail) {
  const said = bare(text); if (!/^(?:and|what about|how about|in|what if)\b/i.test(said) || !/[a-z]{2}/i.test(said.replace(/^(?:(?:and|what about|how about|what if|for|in|at|on)\b ?)+/i, "")) || / on [a-z]+$/i.test(said)) return [];
  const own = ["exact", "words", "sayin", "app"]; if (!trail.length || !own.includes(trail.at(-1).source) && !/^(?:and |so )*(?:in|what about|how about|what if)\b/i.test(said)) return [];
  let from = trail.length; while (from > 0 && trail[from - 1].source && trail.length - from < 5) from--;
  return trail.slice(from, -1).filter(each => own.includes(each.source)).reverse();
}
