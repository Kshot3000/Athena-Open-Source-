/**
 * THAT-SAID-2: more sentences that lean on the one before, for that-said.mjs: what stands on the calendar a moment ago,
 * a job told and "remind me to change it", the trash and "remind me", a number somebody reads out. Each gives back the
 * whole sentence ({ say }) or the answer ({ reply }), or null. What is only told is not kept: she says how to keep it.
 */
import { RegExp } from "./kept-pattern.mjs";
const DAYS = "(?:mon|tues|wednes|thurs|fri|satur|sun)day", MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const MINE = /^what(?:'s| is|s| was) my ([a-z]+(?: [a-z]+){0,3}?)(?: again)?$/i, ITS = /^(?:oh,? |ok,? |so )?(?:it's|it is|its|it was) ([a-z0-9][\w-]{3,30})$/i;
const BORN = new RegExp(`^(?:my |our )?([a-z]+)(?:'s|s') (?:birthday|b-?day) is (?:on )?(${MONTHS.join("|")}) (\\d{1,2})(?:st|nd|rd|th)?,? ((?:19|20)\\d{2})$`, "i");
const PUT = /(?:on your calendar: |\bdays? until )(.+?), on (?:[a-z]+, )?([a-z]+ \d{1,2})(?:, \d{4})? from (\d{1,2}(?::\d{2})? [ap]m)/i;
const long = date => date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const own = title => title.replace(/^(\p{L}+): (?=(?:appointment|meeting|visit|call|surgery|check)\b)/iu, (all, who) => `${who.toLowerCase()}'s `);

/** @param {string} said what is said now  @param {string} last the sentence before  @param {string[]} before all of them, oldest first  @param {string} answer hers, right before */
export function moreSaid(said, last, before, answer, now = new Date()) {
  let hit, old; const tidy = text => String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim().replace(/[?.!]+$/, "");
  // "What's my confirmation number", "it's QX7P2L", and later "what was my confirmation number".
  const numbered = lines => { for (let at = lines.length - 1; at > 0; at--) { const asked = MINE.exec(tidy(lines[at - 1])), told = ITS.exec(tidy(lines[at])); if (asked && told && /\d/.test(told[1])) return [asked[1], told[1]]; } return null; };
  if ((hit = ITS.exec(said)) && /\d/.test(hit[1]) && (old = MINE.exec(last))) return { reply: `**${hit[1]}**. I know it as long as we are in this chat. Say “remember that” and I keep it.` };
  if ((hit = MINE.exec(said)) && (old = numbered(before.slice(-10).map(tidy))) && old[0].toLowerCase() === hit[1].toLowerCase()) return { reply: `Your ${old[0]}: **${old[1]}**.` };
  if (/^(?:yes,? )?(?:remember|keep|save|note) (?:that|it|this)$/i.test(said) && ITS.test(last) && (old = numbered(before.slice(-2).map(tidy)))) return { say: `remember that my ${old[0]} is ${old[1]}` };
  // "Mom's birthday is march 3 1944", "how old will she be", "what day of the week is it".
  const born = before.slice(-3).map(tidy).map(each => BORN.exec(each)).findLast(Boolean);
  const HER = /^(?:mom|mother|mum|grandma|grandmother|wife|daughter|sister|aunt|niece|girlfriend|granddaughter)$/i, HIS = /^(?:dad|father|grandpa|grandfather|husband|son|brother|uncle|nephew|boyfriend|grandson)$/i;
  if (born && !(/\b(?:he|him)\b/i.test(said) && HER.test(born[1])) && !(/\b(?:she|her)\b/i.test(said) && HIS.test(born[1]))) {
    const day = new Date(now.getFullYear(), MONTHS.indexOf(born[2].toLowerCase()), +born[3]); if (day < new Date(now.getFullYear(), now.getMonth(), now.getDate())) day.setFullYear(day.getFullYear() + 1);
    if (/^(?:so |and )?(?:how old (?:will|does|is|would) (?:he|she|they|that)(?: be| turn| turning| make (?:him|her|them))?(?: (?:this year|then|this time|now))?|what age (?:will|is) (?:he|she) (?:be|turning))$/i.test(said)) { const age = day.getFullYear() - +born[4]; return { reply: /\bis\b.*\bnow$|^(?:so |and )?how old is (?:he|she)$/i.test(said) ? `**${age - 1}** now, and ${age} on ${long(day)}.` : `**${age}**, on ${long(day)}.` }; }
    if (/^(?:and |so )?(?:what|which) (?:(?:day of the week|weekday) (?:is|does) (?:it|that|her birthday|his birthday)(?: (?:on|fall on|this year))*|day (?:does (?:it|that) fall on|is (?:it|that) (?:on|this year)))$/i.test(said)) return { reply: `**${long(day)}**.` };
  }
  // "I changed the furnace filter today", "remind me to change it every 3 months".
  if ((hit = /^((?:can you |please )*remind me (?:(?:every|in|next) .{2,20} )?to )([a-z]+)( (?:out|up|off))? (?:it|them)( .{2,40}|)$/i.exec(said))) {
    const verb = hit[2].toLowerCase(), stem = verb.replace(/e$/, ""), done = new RegExp(`^(?:i|we)(?:'ve| have)? (?:just |finally |already )*(?:${stem}e?d|${stem}${stem.at(-1)}ed|${stem.replace(/y$/, "i")}ed) ((?:the|my|our) [a-z][a-z' ]{2,40}?)(?: (?:today|yesterday|this morning|last night|again|last (?:week|month)|on ${DAYS}))*$`, "i"), asked = new RegExp(`^when did (?:i|we)(?: last)? ${verb} ((?:the|my|our) [a-z][a-z' ]{2,40}?)(?: last)?$`, "i");
    for (const each of before.slice(-3).reverse().map(tidy)) { const thing = (done.exec(each) ?? asked.exec(each))?.[1]; if (thing) return { say: `${hit[1]}${verb}${hit[3] ?? ""} ${thing}${hit[4]}` }; }
  }
  const only = /^(?:(?:yes|ok|okay|sure|please|can you|could you)[, ]+)*remind me(?: (?:about|of) (?:it|that))?(?: (?:every week|each week|each time|every time))?$/i.test(said);
  if (only && (hit = new RegExp(`^((?:the |my |our )?[a-z][a-z ]{2,30}?) (goes out|go out|gets picked up|is picked up|comes|is) (?:on |every )(${DAYS})s?(?: (morning|night|evening))?$`, "i").exec(last)) && (/every|s$|s /i.test(last.slice(last.toLowerCase().indexOf(hit[3].toLowerCase()) - 7)))) return { say: `remind me every ${hit[3]} at ${/night|evening/i.test(hit[4] ?? "") ? "7 pm" : "8 am"} that ${hit[1]} ${hit[2]}` };
  const dose = only ? before.slice(-2).map(tidy).reverse().find(each => /\bevery (?:4|6|8|12) hours\b|\btwice a day\b/i.test(each)) ?? "" : "";
  if (only && (hit = /\b(?:one|1|two|2|\d+ ?(?:mg|ml)) ?(tablets?|pills?|capsules?|drops?|doses?)?.{0,14}\bevery (4|6|8|12) hours\b/i.exec(dose) ?? /\b(?:one|1|two|2|\d+ ?(?:mg|ml)) ?(tablets?|pills?|capsules?|drops?|doses?)?.{0,14}\b(twice) a day\b/i.exec(dose))) {
    const times = { 4: "8 am, noon, 4 pm and 8 pm", 6: "6 am, noon and 6 pm", 8: "6 am, 2 pm and 10 pm" }[hit[2]] ?? "8 am and 8 pm"; return { reply: `At which hours? Say for example “remind me every day at ${times} to give the ${(hit[1] ?? "medicine").replace(/s$/, "")}”, with the hour of the first one. It rings each time until you say “cancel the routine”.` };
  }
  // "My mom takes her blood pressure pill at 8", "remind her at 8 in the morning": the reminder rings here, not on her phone.
  if ((hit = /^remind (?:her|him|them) (?:every day )?at (\d{1,2}(?::\d{2})?)(?: ?([ap])\.?m\.?| in the (morning|evening|afternoon)| at (night))?$/i.exec(said)) && (old = /^(?:my |our )?([a-z]+) (?:takes?|needs|gets) (?:his|her|their|an?|the) ([a-z ]{3,40}?) (?:at|in|every|before|with)\b/i.exec(last))) return { say: `remind me every day at ${hit[1]} ${hit[2] ? `${hit[2]}m` : hit[3] && hit[3] !== "morning" || hit[4] ? "pm" : "am"} about ${old[1].toLowerCase()}'s ${old[2]}` };
  if ((hit = /^(?:and )?(?:yesterday|last time|last week|this morning|tonight|earlier|now|today)(?: morning| night| evening)? (?:it|his|hers) (?:was|is) (\d{2,3}) ?(?:over|\/) ?(\d{2,3})$/i.exec(said)) && /\bblood pressure\b|\b\d{2,3} (?:over|\/) \d{2,3}\b/i.test(before.slice(-4).join(" "))) return { say: `is a blood pressure of ${hit[1]} over ${hit[2]} normal` };
  if ((hit = /^(?:(?:and|what about|how about) )+(\d{1,2}(?::\d{2})? ?(?:am|pm)|noon|midnight)(?: in)? ([a-z][a-z ]{2,20}?)(?: time)?$/i.exec(said)) && /^(?:convert|what(?:'s| is)) .{2,20} (?:time )?(?:to|in) my time(?:zone)?$/i.test(last)) return { say: `convert ${hit[1]} ${hit[2]} time to my time` };
  // What was put on the calendar a moment ago.
  const put = PUT.exec(String(answer ?? "").replace(/\*/g, "")) ?? null;
  if (put && /^(?:so |and )?(?:when|what time) (?:should|do|must) (?:i|we) (?:(?:need to|have to) )?(?:be at the airport|get to the airport|leave for the airport)$/i.test(said) && /\b(?:flight|fly)/i.test(put[1])) return { say: `my flight is at ${put[3]}, when should i be at the airport` };
  if ((hit = /^(?:so |and )?(?:when|what time) (?:should|do|must) (?:i|we) (?:have to |need to )?(?:get up|wake up|set my alarm)(?: then)?$/i.test(said)) && (old = /Counted back from (\d{1,2}(?::\d{2})? [AP]M)/.exec(answer)) && /at the airport/.test(answer)) return { say: `my flight is at ${old[1].toLowerCase()}, when should i get up` };
  if ((hit = /^(?:(?:and|ok|okay|please) )*remind me the (night|evening|day) before(?: (?:that|it))?$/i.exec(said)) && put && !/,.*,/.test(put[1])) {
    const [name, day] = put[2].split(" "), at = new Date(now.getFullYear(), MONTHS.indexOf(name.toLowerCase()), +day); if (Number.isNaN(at.getTime())) return null; if (at < now) at.setFullYear(at.getFullYear() + 1); at.setDate(at.getDate() - 1);
    return at < new Date(now.getFullYear(), now.getMonth(), now.getDate()) ? null : { say: `remind me on ${MONTHS[at.getMonth()].replace(/^./, c => c.toUpperCase())} ${at.getDate()} at ${/day/i.test(hit[1]) ? "9 am" : "7 pm"} about ${own(put[1])} tomorrow`.replace(/ tomorrow$/, ` the next day at ${put[3]}`) };
  }
  // From one of the notes: "Deadline Feb 10. You told me that today at 10:03 AM."
  if ((hit = /^(?:(?:and|ok|okay|please) )*remind me ((?:an?|one|two|three|\d{1,2}) (?:days?|weeks?)|the day) before(?: (?:that|it))?$/i.exec(said)) && (old = /^(.{3,40}?)(?: is| on|:)? ((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2})\. You told me that /i.exec(answer))) return { say: `remind me ${hit[1].toLowerCase() === "the day" ? "a day" : hit[1]} before ${old[2]} about the ${old[1].toLowerCase().replace(/^(?:the|my|your) /, "")}` };
  if ((hit = /^(?:(?:and|ok|okay|please) )*remind me ((?:an?|one|two|three|\d{1,2}) (?:days?|weeks?)|the day) before(?: (?:that|then|it|we run out|they run out))?$/i.exec(said)) && (old = /^They last \d+ days, until (?:[a-z]+day, )?([a-z]+ \d{1,2})/i.exec(String(answer ?? "").replace(/\*/g, "")))) return { say: `remind me ${hit[1].toLowerCase() === "the day" ? "a day" : hit[1]} before ${old[1]} to get ${/refill/.test(answer) ? "the refill" : "more"}` };
  if (/^(?:turn|switch|leave|skip|make) (?:it|that|the alarm) ?(?:off |out )?(?:on |for )?(?:this |next )?(?:tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)(?: off| only| just)?$/i.test(said) && /\bevery (?:weekday|day|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b.*\balarm\b/i.test(answer)) return { reply: "I can't leave out one single day. Say “cancel the routine” the evening before, and after that day “set an alarm” again with the same hour and days. Until then it stays as it is." };
  return null;
}
