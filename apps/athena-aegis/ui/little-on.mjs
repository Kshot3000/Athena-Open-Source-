/**
 * LITTLE-ON-1: the small words that lean on the answer before them. "Remind me
 * a week before" after "we're moving on the 1st"; "set that up for her" after
 * "mom takes 3 pills in the morning and 2 at night"; "and weeks", "in words",
 * "what about Easter". Read last, after carry-on.mjs. Fixed rules, no model, no DOM.
 */
import { kept } from "./kept-pattern.mjs";

const LEAD = /^(?:(?:ok|okay|so|well|athena|hey|now|alright|great|thanks|cool|right|hm+|um|uh|oh|then|yes|yeah|please|can you|could you)[, ]+)+/i;
const flat = text => String(text ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "").replace(LEAD, "").replace(/ (?:please|for me|thanks|thank you)$/i, "");
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"], WEEK = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const COUNT = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };

/** The day an event of the owner's own words falls on: "on the 1st", "on june 3", "next friday". */
function dayIn(text, now) {
  const today = new Date(now); today.setHours(0, 0, 0, 0); let m;
  const ahead = at => at <= today ? null : at;
  if ((m = kept(`\\b(?:on |for )?(${MONTHS.join("|")}) (?:the )?(\\d{1,2})(?:st|nd|rd|th)?\\b`, "i").exec(text))) { const at = new Date(today.getFullYear(), MONTHS.indexOf(m[1].toLowerCase()), Number(m[2])); if (at <= today) at.setFullYear(at.getFullYear() + 1); return at.getDate() === Number(m[2]) ? { at, words: m[0] } : null; }
  if ((m = /\bon the (\d{1,2})(?:st|nd|rd|th)\b(?! (?:floor|street|avenue))/i.exec(text))) { const at = new Date(today.getFullYear(), today.getMonth(), Number(m[1])); if (at <= today) at.setMonth(at.getMonth() + 1); return at.getDate() === Number(m[1]) ? { at, words: m[0] } : null; }
  if ((m = kept(`\\b(?:on |this |(?<=\\b(?:is|are|leaves|starts|begins) ))(${WEEK.join("|")})\\b`, "i").exec(text))) { const at = new Date(today); at.setDate(at.getDate() + ((WEEK.indexOf(m[1].toLowerCase()) - at.getDay() + 7) % 7 || 7)); return ahead(at) && { at, words: m[0] }; }
  return null;
}
const EVENT = /^(?:hey |so |well )?(?:(?:we're|we are|were|i'm|im|i am|he's|she's|they're|(?:my|our|the|his|her|their) [a-z' ]{2,40}? (?:is|are|starts?|begins?|leaves?)) )/i;

/** "630" and "6 30" as 6:30. */
const clockOf = text => text.replace(/^(\d{1,2}):?([0-5]\d)$/, "$1:$2");

const YEARS = { __proto__: null, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const BIG = /\b(?:big|large|huge|lab|labrador|retriever|shepherd|great dane|mastiff|rottweiler|husky|doberman|boxer|bernard|newfoundland)\b/i, LITTLE = /\b(?:small|little|tiny|chihuahua|yorkie|dachshund|pomeranian|shih tzu|maltese|poodle|terrier|pug)\b/i;

const SMALL = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" "), TENS = "  twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
/** 168 as "one hundred sixty-eight". Whole numbers under a billion. */
export function numberSaid(value) {
  if (value < 20) return SMALL[value]; if (value < 100) return `${TENS[Math.floor(value / 10)]}${value % 10 ? `-${SMALL[value % 10]}` : ""}`;
  for (const [size, name] of [[1e6, "million"], [1e3, "thousand"], [100, "hundred"]]) if (value >= size) return `${numberSaid(Math.floor(value / size))} ${name}${value % size ? ` ${numberSaid(value % size)}` : ""}`;
  return "";
}
const wordsFor = text => { const [whole, part] = text.replace(/,/g, "").split("."); if (whole.length > 9) return ""; return numberSaid(Number(whole)) + (part ? ` point ${[...part].map(each => SMALL[Number(each)]).join(" ")}` : ""); };
const cap = text => text.replace(/^./, letter => letter.toUpperCase());
/** "in the morning" and its hour, as pills are taken. */
const HOURS = { morning: "8 am", noon: "12 pm", lunch: "12 pm", afternoon: "2 pm", dinner: "6 pm", evening: "6 pm", night: "9 pm", bedtime: "9 pm" };
const DOSE = "(\\d|one|two|three|four|half)(?: (?:pills?|tablets?|of (?:them|those|her pills|his pills)))? (?:in the|at|with|before) (morning|noon|lunch|afternoon|dinner|evening|night|bedtime)";

/**
 * @param {string} content the owner's sentence
 * @param {{source?: string, answer?: string, asks?: string[]}} on what stands before it
 * @returns {string | {as: string} | {say: string, source: string} | {parts: string[], one: boolean, both: boolean} | null}
 */
export function littleOn(content, { source = "", answer = "", asks = [], entry = null, entryNear = null, turns = [] } = {}, now = new Date()) {
  const text = flat(content), hers = String(answer).replace(/\*\*/g, ""), own = asks.map(flat), last = own.at(-1) ?? ""; if (!text || text.length > 90) return null;
  const is = pattern => kept(`^(?:${pattern})$`, "i").exec(text); let m;

  // ── A day told in passing, and a reminder before it ──
  if ((m = is("(?:and )?remind me (an?|one|two|three|four|five|six|\\d{1,2}) (days?|weeks?) (?:before|ahead|earlier|in advance)(?: that| then| it)?(?: to (.{3,50}))?"))) {
    const told = own.slice(-3).reverse().find(each => EVENT.test(`${each} `) && !/^(?:what|when|how|remind)/i.test(each) && dayIn(each, now)), when = told && dayIn(told, now);
    if (when) {
      const back = (COUNT[m[1].toLowerCase()] ?? Number(m[1])) * (/^w/i.test(m[2]) ? 7 : 1), at = new Date(when.at); at.setDate(at.getDate() - back);
      const named = day => day.toLocaleDateString("en-US", { month: "long", day: "numeric" }), what = told.replace(/^(?:hey|so|well) /i, "").replace(/^(?:we're|we are|were|i'm|im|i am) /i, "").replace(when.words, "").replace(/\b(?:is|are|starts?|begins?)\s*$/i, "").replace(/\s+/g, " ").trim(), today = new Date(now); today.setHours(0, 0, 0, 0);
      if (at <= today) return { say: `${m[1]} ${m[2]} before ${named(when.at)} is already past. Tell me another time, such as “remind me tomorrow at 9”.`.replace(/^./, letter => letter.toUpperCase()), source: "reminder" };
      return { as: `remind me on ${named(at).toLowerCase()} at 9 am to ${m[3] ?? `get ready: ${what} on ${named(when.at)}`}` };
    }
  }
  // "Dentist Tuesday at 2", "remind me to leave at 1:30": that is Tuesday too, and not today.
  const meant = entry ?? entryNear;
  if (meant?.start && (m = is("(?:and )?remind me (?:to (.{3,50}?) at|at) (\\d{1,2})(?::?([0-5]\\d))?(?: ?([ap])\\.?m\\.?)?(?: to (.{3,50}))?")) && (m[1] ?? m[5]) && /^(?:leave|go|head (?:out|over)|get (?:ready|going|dressed|there|in the car)|pack|start driving|be ready|drive|call (?:a cab|an uber|a taxi)|pick (?:him|her|them) up)\b/i.test(m[1] ?? m[5])) {
    const from = new Date(meant.start), at = new Date(from); at.setHours(Number(m[2]) % 12 + (m[4]?.toLowerCase() === "p" ? 12 : 0), Number(m[3] ?? 0), 0, 0); if (!m[4] && !meant.allDay && from.getHours() >= 12 && at.getTime() + 432e5 <= from.getTime()) at.setHours(at.getHours() + 12);
    const day = new Date(now); day.setHours(0, 0, 0, 0); if (at > now && from - day >= 864e5 && (meant.allDay || at <= from)) return { as: `remind me on ${MONTHS[at.getMonth()]} ${at.getDate()} at ${at.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase()} to ${m[1] ?? m[5]}` };
  }
  // ── Two clocks ──
  const places = own.map(each => /^(?:and |what about |how about |so )*(?:what(?:'?s| is)? (?:the )?time is it (?:now )?in |what(?:'?s| is) the time in |in )?([a-z][a-z .]{2,24})$/i.exec(each)?.[1]), asked = own.map(each => /\btime\b.* in /i.test(each));
  if (source === "exact" && /\d:\d\d [AP]M\b/i.test(hers) && / in [A-Z]/.test(hers)) {
    const first = asked.lastIndexOf(true), all = first < 0 ? [] : places.slice(first).filter(each => each && !/\b(?:difference|time|it|there|that|apart|you|thanks)\b/i.test(each)), here = all.at(-1);
    if (all.length > 1 && is("(?:and |so )?what(?:'?s| is) the (?:time )?difference(?: between (?:them|the two|those|those two))?(?: in time)?|how far apart are (?:they|those)")) return { as: `what is the time difference between ${all.at(-2)} and ${here}` };
    if (here && (m = is("(?:and |so )?(?:if|when) (?:it's|its|it is) (\\d{1,2}(?::?[0-5]\\d)?)(?: ?([ap])\\.?m\\.?| o'?clock)? here,? what(?: time)? (?:is it|time is it|will it be)(?: over)? there"))) return { as: `what time is it in ${here} when it is ${clockOf(m[1])} ${m[2] ? `${m[2].toLowerCase()}m` : /^(?:[7-9]|1[01])\b/.test(clockOf(m[1])) ? "am" : "pm"} here` };
  }
  // "Start it at 5:30 so it's ready at 6:30": she can't cook, she can ring.
  if ((m = is("(?:i(?:'ll| will| should| need to| have to)? )?(?:start|put|begin) (?:it|that|cooking|dinner|the oven|them)(?: on| in)? at (\\d{1,2})(?::?([0-5]\\d))? ?([ap]\\.?m\\.?)?,? (?:so (?:that )?(?:it's|its|it is|it'll be|they're|dinner is|dinner's) (?:ready|done)|to (?:be ready|eat)) (?:at|by) \\d{1,2}(?::?[0-5]\\d)?(?: ?[ap]\\.?m\\.?)?"))) return { as: `remind me at ${m[1]}:${m[2] ?? "00"}${m[3] ? ` ${m[3]}` : ""} to start ${/\b(?:dinner|supper)\b/i.test(own.join(" ")) ? "dinner" : "cooking"}` };

  // ── Somebody's pills, twice a day ──
  if (is("(?:set|write|put) (?:that|it|this|them|those) up(?: for (?:her|him|them|mom|dad|my (?:mom|dad|mother|father)))?|(?:can you )?remind (?:me|us)(?: (?:about|of) (?:that|it|them|those|both))?|remind (?:her|him)(?: (?:about|of) (?:that|it|them))?|set (?:the )?reminders?(?: for (?:that|it|them|those|her|him|both))?|make (?:reminders|a reminder) (?:for|of|out of) (?:that|it|them|those)")) {
    const told = own.slice(-2).reverse().find(each => kept(`\\b(?:takes?|gets?|needs?) ${DOSE}`, "i").test(each.replace(/\b(\d|one|two|three|four|half) (?!pills?|tablets?|in |at |with |before |of )[a-z]+ (?=in |at |with |before )/i, "$1 ")));
    const who = told && /^(?:(?:so|and) )?(my [a-z]+|mom|dad|grandma|grandpa|[a-z]+) (?:takes|gets|needs)\b|^(i) (?:take|get|need)\b/i.exec(told);
    if (who) {
      const person = (who[1] ?? "").toLowerCase(), named = /^(?:she|he|they)$/.test(person) ? { she: "her", he: "him", they: "them" }[person] : person, thing = /\b(?:\d|one|two|three|four|half) ((?!in |at |with |before |of )[a-z]+) (?:in|at|with|before)\b/i.exec(told)?.[1] ?? "pills";
      const doses = [...told.matchAll(new RegExp(`(\\d|one|two|three|four|half)(?: [a-z]+)?? (?:in the|at|with|before) (morning|noon|lunch|afternoon|dinner|evening|night|bedtime)`, "gi"))].slice(0, 4);
      if (doses.length) { const row = ([, many, time]) => { const noun = /^(?:1|one|half)$/i.test(many) ? thing.replace(/s$/, "") : thing; return `remind me every day at ${HOURS[time.toLowerCase()]} to ${named ? `give ${named}` : "take"} ${many.toLowerCase()} ${noun}`; }; return doses.length === 1 ? { as: row(doses[0]) } : { parts: doses.map(row), one: true, both: true }; }
    }
  }

  // ── Figures ──
  const figure = source === "exact" ? /\*\*(\d[\d,]*(?:\.\d{1,4})?)\*\*(?! ?(?:%|°|:))/.exec(String(answer))?.[1] ?? /\d.* (?:is|=) (?:about )?(\d[\d,]*(?:\.\d{1,4})?)\.?$/.exec(hers)?.[1] : "";
  if (figure && is("(?:and )?(?:in words|how do (?:you|i) (?:write|say|spell) (?:that|it)(?: in words| out)?|(?:write|spell|say) (?:that|it) (?:in words|out))")) { const words = wordsFor(figure); if (words) return { say: `${cap(words)}.`, source: "exact" }; }
  if ((m = /^(\d[\d,]*) days?\b.*falls on/s.exec(hers)) && is("(?:and |what about )?(?:in )?(?:how many )?weeks(?: is that)?")) { const days = Number(m[1].replace(/,/g, "")), weeks = Math.floor(days / 7), rest = days % 7; return { say: weeks ? `**${weeks} week${weeks === 1 ? "" : "s"}**${rest ? ` and ${rest} day${rest === 1 ? "" : "s"}` : " exactly"}.` : `Less than a week: ${days} day${days === 1 ? "" : "s"}.`, source: "exact" }; }
  const until = own.slice(-4).reverse().map(each => /^(?:and )?(?:how many (days|weeks) (?:until|till|to|before|left until)|how long (?:until|till)) /i.exec(each)).find(Boolean);
  if (until && /\bdays?\b|\bweeks?\b/.test(hers) && (m = is("(?:and |what about |how about |and what about )(?:till |until )?((?:easter|christmas|halloween|thanksgiving|new year'?s(?: day| eve)?|valentine'?s(?: day)?|mother'?s day|father'?s day|labor day|memorial day|the (?:4th|fourth) of july|independence day|st\\.? patrick'?s day|spring|summer|fall|winter))"))) return { as: `how many ${(until[1] ?? "days").toLowerCase()} until ${m[1]}` };

  // ── Lists and what is written down ──
  if (source === "list" && (m = /^I put (.{2,60}?) on your (.{3,40}?) list\b/.exec(hers)) && is("(?:yes )?(?:add|put) (?:it|that)(?: on(?: (?:it|there|the list))?| to (?:it|the list|my list))?")) return `add ${m[1]} to my ${m[2]} list`;
  if (source === "list" && (m = /\byour ([a-z' -]{3,40}?) list\b/i.exec(hers)) && is("what (?:was|is|else (?:was|is)|all (?:was|is)) (?:on|in) (?:there|it)(?: again| now| so far)?|what(?:'s|s) (?:on|in) (?:there|it)(?: again| now| so far)?")) return `what is on my ${m[1]} list`;
  if (source === "track" && /^(?:Taken out|Changed|Corrected)\b.*\$/.test(hers) && is("(?:and |so )?(?:how much (?:is|does) (?:that|it)(?: make| come to)?(?: now| then| left)?|what(?:'?s| is) the total(?: now| then)?|what(?:'?s| is) (?:that|it) now|what does (?:that|it) (?:make|come to)(?: now)?)")) return "how much did i spend this month";

  // ── The day just asked about ── "What's on tomorrow", "add gym at 7": tomorrow, and not tonight.
  const DAYS = `tomorrow|tonight|(?:this |next )?(?:${WEEK.join("|")})|(?:${MONTHS.join("|")}) \\d{1,2}`, timed = source === "calendar" && !kept(`\\b(?:today|${DAYS})\\b`, "i").test(text) && /\b(?:at|from) (?:\d{1,2}|noon)\b/i.test(text);
  if (timed) {
    const looked = /^(?:what|whats|anything|am i|do i|is there|how does|show|read|tell|check|schedule|my (?:schedule|calendar|day))\b/i.test(last) && kept(`\\b(${DAYS})\\b`, "i").exec(last)?.[1];
    const fresh = looked && (is("(?:add|schedule|put)(?: in)?(?! (?:the|on|it|that|to|a reminder|\\d)\\b) (?:an? )?([a-z][a-z' ]{2,30}?)(?: (?:on|to|in) (?:my |the )?calendar)? (at|from) (\\d{1,2}(?::?[0-5]\\d)?(?: ?[ap]\\.?m\\.?)?|noon)(?: (?:on|to|in) (?:my |the )?calendar)?") ?? is("(?:i have|i've got) (?:an? |my )?((?:[a-z]+ )?(?:meeting|appointment|class|practice|lunch|dinner|dentist|interview|haircut|game|lesson)) (at|from) (\\d{1,2}(?::?[0-5]\\d)?(?: ?[ap]\\.?m\\.?)?|noon)"));
    if (fresh && !/\b(?:every|each|daily|weekly|alarm|timer|reminder|remind|music|list|note|calendar|question|feed|about)\b/i.test(fresh[1])) return { as: `put ${fresh[1]} on my calendar ${fresh[2]} ${fresh[3]} ${/^(?:tom|ton|this|next)/i.test(looked) ? "" : "on "}${looked}` };
    const before = kept(`^(?:It is on your calendar|I put it on your calendar|Changed\\. It is on your calendar): [^,]{2,60}, (?:on )?(tomorrow|\\w+day(?:, (?:${MONTHS.join("|")}) \\d{1,2})?)(?: from|,)`, "i").exec(hers)?.[1];
    if (before && !/^today$/i.test(before) && (m = is("(?:and|plus|also)(?: then)?(?: add| put)? (?:an? |the )?([a-z][a-z' ]{2,40}?) (at|from) (\\d{1,2}(?::?[0-5]\\d)?(?: ?[ap]\\.?m\\.?)?|noon)")) && !/^(?:if|when|remind|wake|call|text|set|turn|play|stop|start|tell|make|ring|i|we|he|she|milk|eggs|bread)\b/i.test(m[1])) return { as: `put ${m[1]} on my calendar ${/^tom/i.test(before) ? "" : "on "}${before.replace(/^\w+day, /i, "")} ${m[2]} ${m[3]}` };
  }
  // "In an hour", "make it two": two hours, and not two o'clock.
  const within = source === "reminder" && /^(?:remind me .{0,60}\b)?in (?:an?|one|half an|\d{1,2}|two|three) (hours?|minutes?|mins?)\b/i.exec(last);
  if (within && (m = is("(?:no,? |actually,? )?(?:make|do) (?:it|that) (an?|one|two|three|\\d{1,2})")) && (/^m/i.test(within[1]) ? !/^[1-4]$/.test(m[1]) : !/^(?:[4-9]|\d\d)$/.test(m[1]))) return { as: `make it in ${m[1]} ${/^h/i.test(within[1]) ? "hours" : "minutes"}` };

  // ── "My trash goes out Tuesday night", "remind me" ──
  const habit = own.slice(-3).map(one => kept(`^(?:my |the |our )?(trash|garbage|recycling|bins?|cans?|yard waste)(?: cans?| bins?)? (?:goes?|has to go|have to go|needs? to go|gets? picked up|is picked up|comes|is)(?: out)?(?: (?:on|every))? (${WEEK.join("|")})s?(?: (morning|night|evening))?$`, "i").exec(one)).findLast(Boolean);
  if (habit && is("(?:can you |could you )?remind me(?: (?:of|about) (?:that|it))?(?: (?:every|each) week)?|set (?:that|it) up|(?:every|each) week")) return { as: `remind me every ${habit[2].toLowerCase()} at ${/^m/i.test(habit[3] ?? "") ? "6 am" : "7 pm"} to take out the ${habit[1].toLowerCase()}` };

  // ── Lists ──
  if ((m = is("(?:add|put) (?:the rest|everything else|all the rest|the other things|the others|what(?:'s| is)? missing|what i(?:'m| am) missing|what i (?:still )?(?:need|don't have))(?: of (?:it|them|that))?(?: (?:to|on) (?:my |the )?(?:(shopping|grocery) )?list)?"))) {
    const from = turns.slice(-10).findLast(each => each.who !== "user" && (String(each.text).match(/^(?:[-*•]|\d+\.) \S/gm) ?? []).length > 2), have = own.slice(-5).map(one => /^(?:i|we) (?:already |still )?(?:have|got|'ve got) (?!to\b)(.{3,60})$/i.exec(one)?.[1]).filter(Boolean).join(" ").toLowerCase();
    const things = from ? String(from.text).match(/^(?:[-*•]|\d+\.) .+$/gm).map(line => line.replace(/^(?:[-*•]|\d+\.) /, "").replace(/\*\*/g, "").replace(/ ?[(:,].*$/, "").trim()).filter(line => line && line.length < 40 && !line.toLowerCase().split(" ").some(word => word.length > 3 && have.includes(word.replace(/s$/, "")))) : [];
    return things.length > 1 ? `add ${things.slice(0, 20).join(", ").replace(/, ([^,]+)$/, " and $1")} to my shopping list` : { say: "I don't see a list here to take the rest from. Tell me the things, such as “add beans and onions”.", source: "list" };
  }

  // ── Steps, sleep, a lap ──
  const way = /\b(\d+(?:\.\d+)?) miles?\b/i.exec(hers)?.[1]; if (way && /^(?:exact|track|)$/.test(source) && is("(?:and |so )?how many steps (?:is|are|would|does) (?:that|it)(?: be| make)?")) return { as: `how many steps is ${way} miles` };
  const slept = source === "track" && /\b(\d+(?:\.\d+)?) hours?(?: of)? sleep|slept (\d+(?:\.\d+)?) hours/i.exec(hers); if (slept && is("(?:is|was) (?:that|it) (?:enough|ok|okay|good|too little|bad)(?: sleep)?")) return { as: `is ${slept[1] ?? slept[2]} hours of sleep enough` };
  if (source === "clock" && /\bLap \d/.test(hers) && is("what (?:was|were|is|are) (?:my |the )?(?:laps?|lap times?|times?)")) return { say: hers.match(/Lap \d+: [^\n]+?(?=\s*(?:Lap|$|\n))/g)?.join("\n") || hers, source: "clock" };

  // ── A pet's years ── "How old is yours?" is her own question.
  const pet = own.slice(-4).reverse().map(each => /\b(?:dog|cat|puppy|kitten)\b.*\b(?:human|people|person|dog|cat) years\b|\b(?:dog|cat) years\b/i.test(each) ? /\b(dog|cat|puppy|kitten)/i.exec(each)[1].toLowerCase().replace("puppy", "dog").replace("kitten", "cat") : "").find(Boolean);
  if (pet && /\bcounts? for 15\b|big dog|small dog/i.test(hers)) {
    if ((m = is("(?:and |well |what about |how about )*(?:(?:he|she|it|mine|(?:my|our)(?: other)? (dog|cat)|(?!bus|that|what|i)[a-z]{3,12}(?= is ))(?:'?s| is|'?ll be) )?(?:about |almost |only |turning )?([1-9]|1\\d|2\\d|one|two|three|four|five|six|seven|eight|nine|ten)(?: years?(?: old)?)?"))) return { as: `how old is a ${YEARS[m[2].toLowerCase()] ?? m[2]} year old ${m[1]?.toLowerCase() ?? pet} in human years` };
    if (pet === "dog" && is("(?:and |but )?(?:he|she|it|mine)(?:'?s| is) (?:an? )?.{3,30}") && (BIG.test(text) || LITTLE.test(text))) return { say: BIG.test(text) ? "A big dog ages faster, so count a few more: at 7 about 50 to 56 in human years instead of 49, at 10 about 66 to 79. The heavier the dog, the more." : "A small dog ages slower once it is grown, so count a few less: at 7 about 44 in human years instead of 49, at 10 about 56.", source: "exact" };
  }

  // ── A bill split, and only a salad ──
  const each = source === "exact" && /Each of the (\d+) pays \$([\d,.]+\d)/.exec(hers), money = value => `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, figureOf = said => Number(String(said).replace(/,/g, ""));
  if (each) {
    if (is("(?:so )?(?:what|how much) (?:do|would|will) i (?:owe|pay)|(?:so )?(?:what|how much)(?:'?s| is) (?:mine|my (?:part|share))")) return { say: `Your part is **$${each[2]}**.`, source: "exact" };
    const tip = /With an? (\d{1,2})% tip it comes to \$([\d,.]+\d)/.exec(hers), all = tip ? figureOf(tip[2]) : Math.round(figureOf(each[2]) * Number(each[1]) * 100) / 100;
    if ((m = is("(?:but )?(?:i|mine|my (?:part|food|meal)) (?:just |only )*(?:had|got|ate|ordered|was)(?: just| only)?(?: an?| the)?(?: ([a-z ]{2,24}?))?(?: (?:for|at|that was|it was|which was))? \\$?(\\d{1,3}(?:\\.\\d\\d)?)(?: dollars| bucks)?"))) {
      const mine = figureOf(m[2]) * (1 + (tip ? Number(tip[1]) : 0) / 100), rest = all - mine, others = Number(each[1]) - 1;
      if (rest > 0 && others > 0) return { say: `Then you pay **${money(mine)}**${tip ? `, your ${money(figureOf(m[2]))} and ${tip[1]}% tip on it` : ""}. ${others === 1 ? `The other one pays the rest, **${money(rest)}**` : `The other ${others} share the rest, ${money(rest)}, so **${money(rest / others)}** each`}.`, source: "exact" };
    }
  }

  // ── Paint ──
  const paint = own.slice(-5).findLast(one => /\bhow much paint\b.*\d+ (?:by|x) \d+/i.test(one)), cans = /^About (\d+) gallons? for (?:one coat|two coats|three coats)/.exec(hers)?.[1];
  if (paint && /\bgallons?\b/.test(hers)) {
    const room = /(\d+(?:\.\d+)?) (?:by|x) (\d+(?:\.\d+)?)/i.exec(paint), said = own.slice(own.indexOf(paint)).concat(text).join(" , ").toLowerCase();
    if (is("(?:and |with |but |only |just )*(?:a|one|two|three|[123]) coats?|(?:and |with |it has |but )*(?:the )?(?:walls are )?(?:[7-9]|1\\d)[ -]?(?:foot|feet|ft)(?: (?:high )?(?:walls|ceilings?)| high| tall)?(?: walls)?")) {
      const coats = [...said.matchAll(/\b(a|one|two|three|[123]) coats?\b/g)].at(-1)?.[1] ?? "two", high = [...said.matchAll(/\b(\d{1,2})[ -]?(?:foot|feet|ft)\b/g)].at(-1)?.[1];
      return { as: `how much paint for a ${room[1]} by ${room[2]} room${high ? ` ${high} feet high` : ""} with ${{ a: "one coat", 1: "one coat", one: "one coat", three: "three coats", 3: "three coats" }[coats] ?? "two coats"}` };
    }
    const dollars = value => `$${value.toLocaleString("en-US")}`;
    if (cans && is("(?:and |so )?(?:how much|what(?! is (?:it|that)$)) (?:does|do|will|would|is) (?:that|it|the paint)(?: (?:cost|be|run(?: me)?|come to))?|how much(?:'s| is) (?:that|it)(?: in (?:money|dollars))?")) return { say: `A gallon of good wall paint is usually $30 to $60, so count on **${dollars(30 * cans)} to ${dollars(60 * cans)}** for ${cans === "1" ? "the gallon" : `the ${cans} gallons`}. A roller, tape and a drop cloth come on top.`, source: "exact" };
    const need = cans ?? /for the (\d+) gallons/.exec(hers)?.[1] ?? "1"; if (is("(?:add|put) (?:it|that|them|the paint) (?:to|on) (?:my |the )?(?:shopping )?list")) return `add ${need} gallon${need === "1" ? "" : "s"} of paint to my shopping list`;
  }

  // ── A day just looked up, and the calendar ──
  const DATE = `((?:${MONTHS.join("|")}) \\d{1,2})`, shown = source === "exact" && kept(`^(?:\\w+day, )?${DATE}, \\d{4}\\b`, "i").exec(hers)?.[1], feast = own.slice(-3).reverse().map(one => /^(?:what|when|which)(?: day)?(?:'?s| is| does)(?: the)? (.{3,40}?)(?: (?:this|next) year| fall on)?$/i.exec(one)?.[1]).find(Boolean);
  if (shown && feast && is("(?:put|add) (?:it|that) (?:on|to|in) (?:my |the )?calendar")) return { as: `put ${feast} on my calendar on ${shown}` };
  const day = source === "calendar" && /^(?:It is on your calendar|I put it on your calendar)/.test(hers) && kept(`\\b${DATE}\\b`, "i").exec(hers.replace(/^.*?: [^,]*,/, ""))?.[1];
  if (day && (m = is("(?:and |with )*(?:an? |the )?(bbq|barbecue|cookout|party|dinner|lunch|brunch|breakfast|picnic|fireworks|parade) (?:is |starts )?at (\\d{1,2}(?::?[0-5]\\d)?)(?: ?([ap])\\.?m\\.?)?"))) return { as: `put ${m[1]} on my calendar on ${day} at ${clockOf(m[2])}${m[3] ? ` ${m[3]}m` : /^breakfast$/i.test(m[1]) ? " am" : /^[1-9]\b/.test(m[2]) ? " pm" : ""}` };

  // ── The timer, the news, bills, a card ──
  if (source === "reminder" && /^Your .{0,20}\btimer\b.*(?:left|goes off|is set|goes on|is paused)/.test(hers) && is("stop it|stop the timer|end it")) return "cancel the timer";
  // "Stop" alone can also mean her voice, and a pan on the stove must not lose its timer by it.
  if (source === "reminder" && /^Your .{0,20}\btimer\b.*(?:left|goes off|is set|goes on)/.test(hers) && is("stop")) return { say: "Your timer is still running. Say “cancel the timer” to end it.", source: "reminder" };
  if (source === "now" && (m = is("(?:and |now )?(?:just|only)(?: the)? (sports|world|business|tech|technology|science|health|local|entertainment)(?: news)?")) && /\b(?:news|headlines)\b/i.test(own.slice(-3).join(" "))) return { as: `read me the ${m[1].toLowerCase()} news` };
  if (source === "bills" && (m = /^(?:Added to your bills|Changed): ([^,]{2,40}),/.exec(hers)) && is("(?:did|have) (?:i|we) (?:already )?(?:pay|paid) (?:it|that)(?: (?:yet|already|this month))?|is (?:it|that) paid(?: yet)?")) return { as: `did i pay the ${m[1].toLowerCase()}` };
  const who = source === "cards" && own.slice(-4).map(one => /^(?:make|write|create|i need|design)\b(?!.*\b(?:anniversary|birthday|christmas|wedding|get well|thank)\b).*\bcard for (.{2,30})$/i.exec(one)?.[1]).findLast(Boolean);
  if (who && (m = is("(?:make (?:it|that) (?:an? )?|(?:it'?s|it is|that'?s|this is) (?:for )?(?:our|her|his|their|an?|the) )((?:\\d{1,2}(?:st|nd|rd|th) )?(?:wedding )?anniversary|thank you|get well|christmas|wedding)(?: card)?"))) return { as: /^(?:thank|get|christ|wedding$)/i.test(m[1]) ? `make a ${m[1].toLowerCase()} card for ${who}` : `make a card for ${who} for our ${m[1].toLowerCase()}` };
  // "Invoice for Bob, 3 hours at 50", with no "make".
  if (is("invoice for [a-z][a-z .&']{1,40}?,? (?:for )?\\d.{3,60}")) return { as: `make an ${text}` };

  // ── A poster ──
  if (source === "poster" && is("how many (?:of (?:them|these|those) |copies |posters |flyers )?(?:should|do) (?:i|we) (?:print|need|make)")) return { say: "Print one first and look at it from six feet away. If the day and the place are easy to read, make the rest: about 10 for store windows and notice boards, 20 to 30 if you also hand them out. For mailboxes, count the houses on your street.", source: "poster" };
  return null;
}
