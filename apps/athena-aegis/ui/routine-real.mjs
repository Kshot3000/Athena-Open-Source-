/**
 * ROUTINE-REAL-1: what she does by herself, the way people talk about it.
 *
 *   "set up a morning routine", then "weather and news", then "at 7"
 *   "later, like 8", "also at 8 pm", "on saturdays too", "news first"
 *   "when is the next one", "did it run today", "what runs on fridays"
 *   "stop the one on sunday", "pause all my routines until monday"
 *   "every night at 9 back up my photos": she can't, says so, and offers to remind
 *
 * Pure logic, no DOM and no model. Her model holds no routines, so all it could
 * do with these was promise. What the older readers know (ui/routines.mjs,
 * ui/briefing-talk.mjs, ui/reminder-mend.mjs) is handed to them as a command.
 */
import { RegExp, kept } from "./kept-pattern.mjs";
import { parseBriefingAsk } from "./briefing-talk.mjs";
import { offDays, parseMendAsk } from "./reminder-mend.mjs";
import { digitClocks } from "./reminder-times.mjs";
import { ROUTINE_LIMITS, afterRoutine, asksIn, dayWords, findRoutines, knownPart, nextTimes, offWords, parseRoutineCommand, routineLine, whatWords, whenWords } from "./routines.mjs";
import { dayKey, fallsOn } from "./routine-rules.mjs";

const flat = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/[“”"]/g, "").replace(/\s+/g, " ").trim();
const cap = text => text[0].toUpperCase() + text.slice(1), list = items => items.map(item => `- ${item}`).join("\n"), inWords = items => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);
const clock = minutes => `${Math.floor(minutes / 60) % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${minutes < 720 ? "am" : "pm"}`;
const whole = pattern => new RegExp(`^(?:${pattern})$`, "i");
const WEEK = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"], DAY = "(?:sun|mon|tues|wednes|thurs|fri|satur)day";
const TIME = "(?:noon|midday|midnight|(?:(?:[01]?\\d|2[0-3])[:.][0-5]\\d|(?:0?[1-9]|1[0-2])(?![\\d:.]\\d|\\d))(?: ?[ap]\\.?m\\b\\.?)?(?: o'?clock)?)", PART = "(?:morning|evening|afternoon|night|noon|bedtime|nightly|wake-?up)", OFTEN = "(?:daily|weekly|weekday|weekend|hourly)";
const SHORT = [[/\bwhats\b/g, "what's"], [/\bthats\b/g, "that's"], [/\bwhens\b/g, "when's"], [/\bdidnt\b/g, "didn't"], [/\bdont\b/g, "don't"], [/\bdoesnt\b/g, "doesn't"], [/\bcant\b/g, "can't"], [/\bim\b/g, "i'm"], [/\bwont\b/g, "won't"], [/\btomorrows\b/g, "tomorrow's"], [/\btodays\b/g, "today's"], [/\b(?:school|work) ?days?\b/g, "weekdays"], [/^(make it say .+) instead$/g, "$1"]];
/** Without the words around it: "ok, can you pause it please" is "pause it". */
function plain(content) {
  let text = digitClocks(flat(content)).replace(/[.?!\s]+$/, ""); for (const [form, word] of SHORT) text = text.replace(new RegExp(form.source, "gi"), word);
  return text.replace(/^(?:(?:hey |hi )?athena|ok|okay|alright|all right|hey|hmm+|oh|um|so|well|please|yeah|yes|no|nah|actually|wait|sorry)(?:[, ]+|$)(?=\S)/i, "").replace(/^(?:(?:hey |hi )?athena|ok|okay|please|actually|no|yes|and|but)[, ]+(?=\S)/i, "").replace(/^(?:can|could|would|will) you (?:please |maybe |also |just )?(?=\S)/i, "").replace(/,? (?:please|pls|thanks|thank you|for me please|athena)$/i, "").trim();
}

// ---- things to tell ----
const SPAN = "(?: (?:for )?(?:today|tomorrow|tonight|this week|next week|this month|the week|the day|the next day|the weekend|this weekend))?";
/** Asks people put in other words than the page that answers them: [what was said, its name in her answer, the ask]. */
const ASKS = [
  [`what(?:'s| is)(?: there)? (?:coming up|planned|ahead|in store|going on|happening|on(?: for)?|up)(?: for me)?(?<s>${SPAN})`, m => `what is on your calendar${span(m.s)}`, m => `What's on my calendar${span(m.s) || " today"}?`],
  [`(?:what(?:'s| is) (?:on )?|what i have on |about )?my (?:calendar|schedule|agenda|plans?|day|week|appointments)(?: (?:is|are|looks like))?(?<s>${SPAN})`, m => `what is on your calendar${span(m.s)}`, m => `What's on my calendar${span(m.s) || (/\bweek\b/i.test(m[0]) ? " this week" : " today")}?`],
  [`what i have (?:to do|going on|planned)(?<s>${SPAN})`, m => `what is on your calendar${span(m.s)}`, m => `What's on my calendar${span(m.s) || " today"}?`],
  ["(?:if|whether) (?:it|there)(?:'s| is|'ll| will)(?: be)?(?: going to)? (?<w>rain|snow|storm|be (?:cold|hot|windy|sunny|icy)|freeze)(?<s>(?: (?:today|tomorrow|tonight))?)", m => `if it will ${m.w}${m.s}`, m => `Will it ${m.w}${m.s || " today"}?`],
  ["(?:(?:if|whether) i need|do i need) (?:an? )?(?<w>umbrella|jacket|coat|sunscreen)", m => `if you need ${/screen/i.test(m.w) ? "" : /^u/i.test(m.w) ? "an " : "a "}${m.w}`, m => `Do I need ${/screen/i.test(m.w) ? "" : /^u/i.test(m.w) ? "an " : "a "}${m.w} today?`],
  ["(?:the )?weather (?:for )?tomorrow|tomorrow's (?:weather|forecast)|what the weather will be tomorrow", () => "tomorrow's weather", () => "What's the weather tomorrow?"],
  ["(?:how|what) (?:the )?weather (?:is|looks|will be)(?: like)?(?: today)?|what it(?:'s| is) like outside", () => "the weather", () => "What's the weather today?"],
  ["how (?:much|many \\w+) (?:money )?(?:i(?:'ve| have)? spen[dt]|i(?:'ve| have) been spending)(?<s>(?: (?:today|yesterday|this week|last week|this month|last month))?)", m => `how much you spent${m.s || " this week"}`, m => `How much did I spend${m.s || " this week"}?`],
  ["(?:what|which) bills (?:are|i have)(?: to pay)?(?: (?:due|coming up|open))?(?<s>(?: this (?:week|month)| soon)?)", m => `the bills that are due${/soon/.test(m.s) ? "" : m.s}`, m => `What bills are due${/week|month/.test(m.s) ? m.s : " this month"}?`],
  ["(?:how|if|whether) (?!(?:much|many|long|often|far|old|is|are|do|does|did|can|have|has|i|you|we|it|they|to)\\b)(?:the )?(?<w>[a-z0-9' ]{3,30}?) (?:did|played|won|lost|are doing|is doing)", m => `how the ${teamOf(m.w)} did`, m => `How did the ${teamOf(m.w)} do?`],
  ["(?:a|another|some) (?:short |new |bedtime |little |good ?night )*stor(?:y|ies)(?<s>(?: about [a-z' ]{2,40})?)", m => `a story${m.s}`, m => `Tell me a short bedtime story${m.s}`],
  ["(?:what|which) (?:reminders|tasks|things) (?:i have|are (?:due|left|open))(?: (?:to do))?(?: today)?|what i (?:have|need) to do today", () => "what you have to do today", () => "What do I have to do today?"],
  ["(?:(?:say|wish me) )?(?:a )?good (?<w>morning|evening|night)(?: to me)?", m => `a good ${m.w}`, m => `Good ${m.w}`],
  ["my shopping list|what(?:'s| is) on my shopping list", () => "your shopping list", () => "What's on my shopping list?"],
].map(([form, label, ask]) => [whole(form), label, ask]);
const span = words => (words ? words.replace(/^ for/i, "").replace(/ the day/i, " today").replace(/ the next day/i, " tomorrow").replace(/ the week(?!end)/i, " this week").toLowerCase() : ""), teamOf = words => words.trim().replace(/^the /i, "").replace(/\b[a-z]/g, letter => letter.toUpperCase());
const TELL = /^(?:please )?(?:(?:tell|show|give|read|send|let) me(?: know)?(?: about)?|read(?: out)?|i want(?: to (?:hear|see|know|get))?|i'd like(?: to (?:hear|see|know|get))?|with|for|it should (?:tell me|have|be)|just|maybe|say|do|include|and) /i;
/** The things named in one breath, as steps, or null when one of them is nothing to ask her. */
function stepsIn(words) {
  let said = flat(words).replace(/[.?!]+$/, ""); for (let m; (m = TELL.exec(said)) && said.length > m[0].length; ) said = said.slice(m[0].length);
  const known = asksIn(said); if (known && !known.never && known.steps.every(step => step.label !== step.ask)) return known.steps;
  const steps = []; for (const piece of said.split(/, and |, | and then | and | & | plus | then /i).map(flat).filter(Boolean)) {
    const bare = piece.replace(TELL, "").replace(/ to me$/i, ""), part = knownPart(bare); if (part) { steps.push(part); continue; }
    const hit = ASKS.map(([form, label, ask]) => { const m = form.exec(bare); return m && { label: label(Object.assign(Object.create({ s: "", w: "" }), { 0: m[0] }, m.groups)), ask: ask(Object.assign(Object.create({ s: "", w: "" }), { 0: m[0] }, m.groups)) }; }).find(Boolean); if (!hit) return null;
    steps.push(hit);
  }
  return steps.length ? steps : null;
}
const USUAL = /^(?:(?:just )?(?:the )?(?:usual|normal|standard|default|basics?)(?: (?:stuff|things|ones))?|you (?:decide|choose|pick)|surprise me|whatever(?: you (?:want|think|like))?|anything|everything|all of (?:it|them|that)|i don't (?:know|care)|(?:the )?(?:important|main) (?:stuff|things)|what (?:do|would) you (?:suggest|recommend)|(?:those|that|these|the)(?: three)?(?: sounds?| is| are|'s) (?:good|fine|great|perfect)|(?:sounds? |that's )(?:good|fine|great|perfect)|your (?:choice|pick|call))$/i;
const BRIEFING = ["weather", "calendar", "news"].map(knownPart);

// ---- when ----
const DAYWORDS = `(?:(?:every|each|on|only|just|for|during) )*(?:(?:the )?(?:week ?days|week ?ends|mornings|evenings|nights|afternoons)|week ?day|week ?end|(?:single )?(?:day|morning|evening|night|afternoon)s?|${DAY}s?(?:(?:,| and|, and) (?:every |each |on )?${DAY}s?)*|daily|all (?:week|days)|monday (?:to|through|thru) friday)(?: only)?`;
/** What of days, part of the day and clock those words hold: { days, part, at, rest }, each "" when not said. */
function whenIn(words) {
  let rest = ` ${flat(words).replace(new RegExp(`\\b((?:every|each|on) )?(week ?day|week ?end|${DAY})s? (morning|evening|afternoon|night)s?\\b`, "i"), (all, every, day, half) => `every ${day} in the ${half}`)} `, at = "", days = "", part = "";
  const not = /,? ?\b(?:but )?(?:not|except)(?: on)?(?: the)? (week ?ends?|weekdays|(?:sun|mon|tues|wednes|thurs|fri|satur)days?) /i.exec(rest); if (not) { rest = rest.replace(not[0], " "); days = /week ?end/i.test(not[1]) ? "every weekday" : `every day except ${not[1].replace(/s$/i, "").toLowerCase()}`; }
  rest = rest.replace(new RegExp(`(?: (?:at|around|about|by|for|say|like|maybe))* (${TIME})(?: (?:or so|sharp|ish))?(?= (?!(?:second|minute|min|hour|day|week|month|year|time|percent|dollar|degree|people|thing)s?\\b))`, "i"), (all, time) => { if (/^\d{1,2}$/.test(time) && !/\b(?:at|around|about|by|for|say|like|maybe)\b/i.test(all) && all.trim() !== rest.trim() && !/^ ?\d+(?: |$)/.test(rest)) return all; at = time.toLowerCase().replace(/ ?o'?clock/, "").replace(/midday/, "noon"); return ""; });
  rest = rest.replace(/ (?:in the|at|this|before) (morning|evening|afternoon|night|bedtime|noon|lunch(?:time)?)s?(?= )/i, (all, word) => { part = word.toLowerCase(); return ""; });
  rest = rest.replace(new RegExp(` (${DAYWORDS})(?= |,)`, "i"), (all, said) => { if (!days) days = said.toLowerCase(); return ""; });
  const own = /\b(morning|evening|afternoon|night)\b/.exec(days)?.[1]; if (own) { part ||= own; days = days.replace(new RegExp(`(?:single )?\\b${own}s?\\b`), "day"); }
  return { days: tidyDays(days), part, at, rest: flat(rest.replace(/(?:^|\s)(?:,|and|at)(?=\s*$)/gi, " ")).replace(/^[, ]+|[, ]+$/g, "") };
}
function tidyDays(days) {
  if (!days) return ""; const said = days.replace(/\b(?:only|just|for|during|on|the|single|all)\b/g, " ").replace(/\b(?:each|every)\b/g, " ").replace(/week ?day/g, "weekday").replace(/week ?end/g, "weekend").replace(/\s+/g, " ").trim();
  if (/^(?:days?|daily|weeks?|)$/.test(said)) return "every day"; if (/^monday (?:to|through|thru) friday$/.test(said)) return "every weekday"; return `every ${said.replace(/s\b/g, "")}`.replace(new RegExp(`\\b${DAY}\\b`, "gi"), cap);
}
/** The days, times and rule those words stand for, as a routine keeps them, or null. */
function timing({ days, part, at }, now) {
  const day = days || "every day", half = /night|bed/.test(part) ? "night" : /morning|evening|afternoon/.exec(part)?.[0], hour = at || (/noon|lunch/.test(part) ? "noon" : "");
  const order = half && /^every (?:day|weekday|weekend)$/.test(day) ? (day === "every day" ? `every ${half}` : `${day} ${half}`) : day, made = parseRoutineCommand(`${order}${hour ? ` at ${hour}` : half && order === day ? ` in the ${half}` : ""} brief me`, now) ?? parseRoutineCommand(`${day}${hour ? ` at ${hour}` : ""} brief me`, now);
  if (made?.action !== "add" || made.reason) return null; const { days: on, times, every, from } = made; return { days: on, times, ...(every ? { every, from } : {}) };
}

// ---- a new one, in steps ----
const MAKE = new RegExp(`^(?:help me (?:to )?(?:set up|make|create|build|start)|let's (?:set up|make|create|do|have|start)|i(?:'d| would) (?:like|love)(?: you)?(?: to (?:set up|make|create|have))?|i (?:want|need)(?: you)?(?: to (?:set up|make|create|have))?|set (?:me )?up|create|make(?: me)?|build(?: me)?|start|add|schedule|give me|do|(?:can|could|shall|should) (?:we|i) (?:do|have|make|set up|create)|how (?:do|can) i (?:set up|make|create|add|start)|is it possible to (?:set up|make|have)) (?:me )?(?:(?:an?|another|one more|my(?: own)?|some|new|the) )*((?:${PART}|${OFTEN}) )*routines?(?: for me| with you)?(?:,? (?:called|named) (?:[\\p{L}' ]{2,24}?))?(?<rest>(?:,? (?:at|around|for|every|each|on|with|that|to|in|where|which|only|and|daily) .{2,120})?)$`, "iu");
const SOMETHING = new RegExp("^(?:(?:i (?:want|need|would like|'d like)|i'd like)(?: you)? to |can i (?:get|have) you to |is there a way (?:for you )?to )?(?:(?:do|tell me|show me|say|give me) (?:something|things|stuff)(?: for me)?|talk to me) (?<when>(?:every|each|daily|at|on|in) .{2,40}?)(?: by yourself| on your own| automatically)?$", "i");
const ANOTHER = new RegExp(`^(?:also |and )?(?:do|make|have|add|i want|i need|i'd like|give me|set up|can i (?:have|get)|what about|how about)(?: me)? (?:also )?(?:another(?: one)?|one(?: more)?|the same(?: thing)?)(?<rest>(?: (?:at|for|in|on|every|before|with) .{2,80})?)(?: (?:too|also|as well))?$`, "i");
// "A morning routine for my kids", "a skincare routine": that is about somebody's life.
const LIFE = /\b(?:kids?|son|daughter|baby|toddler|dog|cat|skin|hair|face|workout|exercise|gym|cleaning|study|sleep|better|healthy|productive|habits?|lose|weight|stretch\w*|yoga|meditat\w+|brush|shower|dance|comedy|stand-?up|gymnastics|skating|floor|beam|adhd|myself|school|team|class)\b/i;
const WAKE = new RegExp(`^wake me(?: up)? (?<when>.{2,60}?) (?:with|and (?:tell|read|give) me) (?<what>.{3,100})$`, "i");
const ASK_WHAT = "the weather, your calendar, the news, your to-do list, the scores or a joke";
/** What is known of a new one so far, what is still missing asked for, or the routine when all is there. */
function making(have, now) {
  const time = have.at || have.clocked, name = have.part ? `every ${have.part === "bedtime" ? "night" : have.part}` : have.days || "every day", about = more => ({ kind: "routine_new", have: { ...have, ...more } });
  if (!have.steps) return { say: `${have.again ? "" : "Gladly. "}What should I tell you ${time || have.days || have.part ? `${have.days && have.days !== "every day" || !have.part ? have.days || "every day" : name}${have.at ? ` at ${spoken(have)}` : ""}` : "then"}? For example ${ASK_WHAT}.${time ? "" : " And at what time?"}`, about: about({ want: "what" }) };
  if (!time) return { say: `${cap(inWords(have.steps.map(step => step.label)))}, ${have.days && have.days !== "every day" ? have.days : name}. At what time?`, about: about({ want: "when" }) };
  const when = timing(have, now); if (!when) return { say: "I could not read that time. Say it like “at 7” or “every weekday at 7:30”.", about: about({ at: "", want: "when" }) };
  return { command: { action: "add", kind: "ask", text: "", steps: have.steps.slice(0, 99), ...when } };
}
const spoken = have => { const when = timing(have, new Date()); return when ? clock(when.times[0]) : have.at; };
const merged = (have, when) => ({ ...have, ...(when.days ? { days: when.days } : {}), ...(when.part ? { part: when.part } : {}), ...(when.at ? { at: when.at } : {}) });

function goingOn(text, { have }, ctx) {
  if (/^(?:never ?mind|forget (?:it|about it|that)|cancel(?: (?:it|that))?|stop|no|nope|nothing|drop it|don't|leave it|not now|maybe later|later)$/i.test(text)) return { say: "All right, I leave it. Say “set up a routine” when you want one." };
  if (/^(?:what (?:can|could|do) (?:you|i) (?:tell me|have|choose|pick|get|do|offer)|what are (?:my|the) (?:options|choices)|like what|what else|such as|for example|what do you have)$/i.test(text)) return { say: `I can tell you ${ASK_WHAT.replace(" or ", " and ")}, and also your bills, your habits, your shopping list, your new email, the markets, the sky tonight or a fun fact. Up to ${ROUTINE_LIMITS.steps} of them in one routine.`, about: { kind: "routine_new", have } };
  const when = whenIn(text), got = merged(have, when), rest = when.rest.replace(/^(?:and|please|,|make it|let's (?:say|do)|i (?:want|like|get up|wake up)(?: it)?|say|maybe|how about|do it|it)\s*/i, "");
  const some = !!(when.at || when.days || when.part); let steps = rest ? USUAL.test(rest) ? have.steps ?? BRIEFING : stepsIn(rest) : null;
  if (!steps && !have.steps && some && rest) steps = stepsIn(text);
  // "What's on my calendar saturday?" is a question of its own, no answer to hers.
  if (new RegExp(`^(?:what|how|when|is|are|do|does|will|did)\\b.*\\b${DAY}$`, "i").test(text)) return null;
  if (/^good (?:morning|night|evening)$/i.test(text)) return null;
  if (rest && !steps) {
    // Only what people really want done then: an order for another tool goes on to that tool.
    const ruled = /\b(?:every|each|daily)\b/i.test(text), never = !ruled && rest.length < 50 && MACHINE.test(rest.replace(/^(?:also|and|to) /i, "")), remind = /^(?:remind me|to remind me|tell me) to (.{3,120})$/i.exec(rest);
    if (remind && (when.at || when.days || when.part || /\b(?:today|tonight|tomorrow|next week|\d)\b/i.test(remind[1])) && !ruled) return null;
    if (remind) { const at = timing(got, ctx.now); return got.at && at ? { command: { action: "add", kind: "say", text: remind[1], steps: [], ...at } } : { say: `At what time should I remind you ${got.days || "every day"} to ${toYou(remind[1])}?`, about: { kind: "open", open: { kind: "reminder", what: `to ${remind[1]}`, when: got.days || "every day" } } }; }
    return never ? { say: `That I can't do by myself: a routine only tells you things, such as ${ASK_WHAT}. Which of these do you want?`, about: { kind: "routine_new", have: got } } : null;
  }
  if (!some && !steps) return null;
  const before = have.steps && steps && !USUAL.test(rest) ? [...have.steps, ...steps.filter(step => !have.steps.some(({ ask }) => ask === step.ask))] : steps ?? have.steps; return making({ ...got, steps: before, again: true }, ctx.now);
}

// ---- every ..., in words the older readers don't know ----
const NEVER = /^(?:back ?up|open|launch|start|close|buy|order|send|e-?mail|text|message|call|phone|pay|transfer|book|post|publish|delete|remove|erase|clear|move|rename|install|download|turn|switch|lock|unlock|set|add|write|create|save|copy|print|feed|water|clean|restart|shut|sync|update|upload|run (?:a |the )?(?:backup|scan|update)|mute|dim)\b/i, LOOKS = /^(?:check|watch|monitor|keep an eye on|see|find out|look) (?:if|whether|when|for|on|at|that|the|my)?\b/i;
const MACHINE = /^(?:back ?up (?:the|my|all|everything|our)\b|(?:turn|switch|dim) (?:(?:on|off|up|down) )?(?:the |my |all )*(?:[a-z]+ )?(?:lights?|lamps?|tv|heat(?:er|ing)?|ac|air|coffee ?(?:maker|machine|pot)?|thermostat|fans?)\b|(?:start|make|brew) (?:the |my )?(?:coffee|dishwasher|washer|vacuum|robot)\b|start (?:the|my) car$|(?:un)?lock (?:the |my |all )*(?:[a-z]+ )?(?:doors?|house|car)$|open (?:the |my )?(?:blinds|curtains|garage|shades|gate)\b|order (?:me )?(?:breakfast|lunch|dinner|coffee|pizza)\b)/i;
const CHORE = /^(?:call|phone|pay|buy|order|book|feed|water|clean|move|clear|wash|take|vacuum|mow|walk|pick up|drop off|visit|study|practi[cs]e|exercise|drink|eat|do (?:the|my|some)|change (?:the|my)|charge|renew|stretch|go (?:to|for)|meditate|read (?:a|the|my) (?:book|bible|chapter)|read$|walk$|run$|write in)\b/i;
const ORDER = "(?:please )?(?:say|wish|take|wash|vacuum|mow|walk|feed|water|pick up|drop off|visit|phone|book|practi[cs]e|drink|charge|stretch|do (?:the|my|some)|change (?:the|my)|go (?:to|for)|tell|show|give|read|let|ask|check|watch|monitor|keep|see if|find out|look|open|launch|start|close|turn|switch|back ?up|send|e-?mail|text|message|call|order|buy|pay|play|lock|unlock|clean|save|copy|print|delete|remove|update|sync|restart|shut|run|dim|mute|i want|i'd like|wake)\\b";
/** "every night at 9" and "back up my photos", or null. */
function everyIn(said, now) {
  if (/\bhabits?\b/i.test(said) || /[!?;]|[a-z]{3}\. \S/i.test(said)) return null;
  const text = said.replace(/ (?:while|when) i(?:'m| am)? .{3,40}$/i, "");
  let m = new RegExp(`^((?:every|each|daily|on (?:the|week|${DAY}s)|(?:at ${TIME} )?every|nightly) ?.{0,60}?),? (?=${ORDER})(.+)$`, "i").exec(text), when = m?.[1], rest = m?.[2];
  if (!m) { m = new RegExp(`^(?=${ORDER})(.{4,140}?),? ((?:(?:at|around) ${TIME} )?(?:every|each|daily|nightly|once an? (?:day|week|month)) ?.{0,50})$`, "i").exec(text); when = m?.[2]; rest = m?.[1]; const at = new RegExp(`^(.{4,}?) (?:at |around )?(${TIME})$`, "i").exec(rest ?? ""); if (at && /[ap]\.?m|:\d|o'?clock|noon|midnight|\b(?:at|around) \S+$/i.test(rest) && !new RegExp(TIME, "i").test(when)) { rest = at[1]; when = `${when} at ${at[2]}`; } }
  if (!m || /\bevery ?(?:one|body|thing|where)\b/i.test(when)) return null;
  const made = parseRoutineCommand(`${when.replace(/^daily/i, "every day").replace(/^nightly/i, "every night")} brief me`, now); if (made?.action !== "add" || made.reason && made.reason !== "which_day") return null;
  const { days, times, every, from, until, lasts, assumed, gap } = made; rest = rest.replace(/^please /i, "").replace(/ reminders?$/i, ""); if (/ (?:to|from|for|by|with|the|a)$/i.test(rest)) return null; return { when, rest, made: { days, times, ...(every ? { every, from } : {}), ...(until ? { until } : {}), ...(lasts ? { lasts } : {}) }, assumed, gap, open: made.reason };
}
/** What she can't do by herself, said as it is, with the next best thing offered. */
function everyReal(text, ctx) {
  const got = everyIn(text, ctx.now); if (!got) return null; const own = /^i (?:want|need|have|would like|should|must|ought) to (.{3,})$|^(?:i'd like|i gotta) to (.{3,})$/i.exec(got.rest), rest = own && CHORE.test(own[1] ?? own[2]) ? own[1] ?? own[2] : got.rest, { made } = got, offer = (why, thing) => ({ say: `${why} Should I remind you instead, ${whenWords(made)}: ${thing}? Say “yes”.`, about: { kind: "routine_offer", command: { action: "add", kind: "say", text: thing, steps: [], ...made } } });
  if (got.open) return null;
  let m = /^ask me (?:about )?(.{3,80})$/i.exec(rest); if (m) return { command: { action: "add", kind: "say", text: `tell me ${m[1].replace(/\bmy\b/gi, "your").replace(/\bi(?: am|'m)\b/gi, "you are").replace(/\bi\b/gi, "you")}`, steps: [], ...made } };
  m = /^(?:tell|nudge|warn) me to (.{3,110})$/i.exec(rest); if (m) { const order = parseRoutineCommand(`remind me ${got.when} to ${m[1]}`, ctx.now); return order?.action === "add" ? { command: order } : null; }
  m = /^(?:send|text|e-?mail|message|whatsapp) me (.{3,80})$/i.exec(rest); const there = m && stepsIn(m[1]);
  if (there && !/^send/i.test(rest)) return { say: `I send no messages by myself. Should I tell you here instead, ${whenWords(made)}: ${inWords(there.map(step => step.label))}? Say “yes”.`, about: { kind: "routine_offer", command: { action: "add", kind: "ask", text: "", steps: there, ...made } } };
  const steps = there ?? stepsIn(rest); if (steps) return { command: { action: "add", kind: "ask", text: "", steps, ...made } };
  if (/\btraffic\b/i.test(rest)) return { say: "I have no live traffic, so I can't tell you that by myself. I can tell you the weather, your calendar and the news then." };
  // "And every Sunday call mom", right after another reminder, is one more of them.
  if (CHORE.test(rest) || ctx.near?.kind === "say" && ctx.more) { const command = { action: "add", kind: "say", text: rest, steps: [], ...made }; return ctx.near?.kind === "say" && ctx.more ? { command } : { say: `Should I remind you, ${whenWords(made)}: ${rest}? Say “yes”.`, about: { kind: "routine_offer", command } }; }
  const known = asksIn(rest); if (known && !known.never && (known.steps.every(step => step.label !== step.ask) || /^(?:tell|show|give|read|look up|play)\b/i.test(rest)) && !/^(?:open|launch|start|run|check)\b/i.test(rest)) return { command: { action: "add", kind: "ask", text: "", steps: known.steps, ...made } };
  if ((LOOKS.test(rest) || /^(?:let me know|tell me|notify me|alert me) (?:if|when|whether)\b/i.test(rest)) && !known?.never) { if (got.gap || made.times.length > 1) return { say: "A routine can't look something up again and again and speak up when it changes. Page watch looks at a website now and then and tells you when something is new: say “open page watch”. Or ask me for it when you need to know." }; const what = rest.replace(/^(?:check|see|find out|look|let me know|tell me|notify me|alert me|monitor|watch|keep an eye on) ?(?:for |on |at )?/i, ""); if (!/^(?:if|whether|when)\b/i.test(what)) return null; return offer("Whether something has happened I can't watch for by myself.", `check ${what}`); }
  if (NEVER.test(rest) || known?.never) return offer(/^(?:turn|switch|dim|lock|unlock)\b/i.test(rest) ? "By myself I only tell you things, and I switch nothing." : /^(?:send|e-?mail|text|message|call|post)\b/i.test(rest) ? "By myself I only tell you things, and I send nothing without you." : "By myself I only tell you things. For the rest I need you there.", rest);
  return null;
}
const WHENEVER = [
  [whole("(?:if|when|whenever) (?:it(?:'s| is)?|it will|it'll|there(?:'s| is))(?: going to)?(?: be)? (?<w>rain|snow|storm|freeze)(?:ing|s)?(?: (?:that day|today))?,? (?:tell|warn|remind|let) me(?: know)?(?: (?:in the morning|every morning|before i leave|first thing))?"), m => ["I don't watch the weather by myself.", { groups: { t: `tell me if it will ${m.w}` } }]],
  [whole("(?:when|whenever|if|as soon as|every time) (?:my|the) (?:phone|battery|pc|computer|laptop|tablet|package|mail|dog|cat|door|washer|dryer|oven)(?:'s)? ?[a-z' ]{2,30}?,? (?<t>(?:tell|remind|warn|alert|let) me .{3,110})"), () => ["I can't see that by myself."]],
  [whole("(?:let me know|notify me|alert me|warn me|ping me|tell me (?=as|every|whenever|once)) ?(?:when(?:ever)?|if|as soon as|once|every time|each time) (?!i\\b|(?:more|again)\\b|.*\\b(?:you|your|timer|rain\\w*|snow\\w*|weather|page|website|site|game|kickoff|athena|reminders?|download\\w*|stock|iss|space station|noon|midnight|o'?clock|time|(?:\\d+|an?|half an) ?(?:seconds?|secs?|minutes?|mins?|hours?))\\b|it(?:'s| is| gets| turns) \\d|.*[a-z0-9]\\.[a-z]{2,}(?:\\/|\\b))(?<t>.{4,110})"), () => ["I can't watch for that by myself and speak up when it happens. Ask me when you want to know, or give me a time, such as “every day at 9 tell me the news”."]],
  [whole("(?:when|whenever|every time|each time|as soon as|once) (?:i(?:'m| am)? ?(?:get|come|arrive|reach|am|leave|go)(?: back)?|i(?:'m| am)) (?<p>home|to work|at work|at home|to the office|to the store|at the store|work|school|there|the house),? (?<t>.{4,120})"), m => [`I can't tell where you are.`, m]],
  [whole("(?:when|whenever|if|every time|as soon as) (?:it(?:'s| is)? ?(?:rains?|raining|snows?|snowing|gets? (?:cold|hot|dark|windy)|freez\\w+|(?:cold|hot|windy|icy)(?: outside| out)?)|the sun (?:sets|comes up|rises))(?: (?:today|tomorrow|tonight|later|on \\w+day))?(?:,? then)?,? (?<t>.{4,120})"), m => ["I don't watch the weather by myself.", m]],
  [whole("(?:at|before|after) (?:sunset|sunrise|sundown|dusk|dawn),? (?<t>(?:tell|remind) me .{4,110})"), m => ["I go by the clock, not by the sun.", m]],
  [whole("(?:when|whenever|every time|each time|as soon as) (?:i (?:open|start|launch|talk to|see) (?:you|athena|the app)|you (?:open|start)),? (?<t>.{4,120})"), m => ["I can't do that each time I am opened, only by the clock.", m]],
  [whole("(?:when|whenever|if|every time) i say (?<w>[a-z' ]{2,30}?),? (?<t>(?:turn|switch|set|play|tell|open|stop|start|lock|remind|do|run|read|show|close|put) .{3,120})"), m => ["", m]],
];
function wheneverReal(text) {
  for (const [form, told] of WHENEVER) {
    const hit = form.exec(text); if (!hit) continue; const [why, other] = told(hit.groups), thing = other?.groups?.t ?? hit.groups.t; if (!/^(?:let me|notify|alert|warn|ping|tell me)/i.test(text) && !new RegExp(`^(?:${ORDER})`, "i").test(thing) && !/^(?:warn|alert|remind|notify|set)\b/i.test(thing)) return null;
    // "If it rains tomorrow, remind me at 8 to take an umbrella": the clock is in it, so that much she can do.
    const day = /\b(?:tomorrow|tonight|today|(?:on |next )?(?:sun|mon|tues|wednes|thurs|fri|satur)day)\b/i.exec(text.slice(0, text.length - thing.length))?.[0], timed = new RegExp(`^remind me (?:(?:at|around) )(?:${TIME})\\b`, "i").test(thing);
    if (why && timed) return { say: `${why} By the clock I can: say “${day && !/tomorrow|today|tonight|day\b/i.test(thing) ? thing.replace(/^remind me/i, `remind me ${day}`) : thing}”, and I do it either way.` };
    const remind = /^(?:remind|tell) me (?:to|about|that i (?:have|need) to) (.{3,110})$/i.exec(thing);
    if (!why) return { say: `I have no words of your own that start several things. Say them in one breath when you need them: “${thing}”.` };
    if (remind) return { say: `${why} At what time should I remind you to ${toYou(remind[1])}?`, about: { kind: "open", open: { kind: "reminder", what: `to ${remind[1]}`, when: "" } } };
    if (/^(?:let me know|notify|alert|warn|ping|tell me)/i.test(text)) return { say: why }; const steps = stepsIn(thing); return steps ? { say: `${why} I can tell you every day, by the clock: ${inWords(steps.map(step => step.label))}. At what time?`, about: { kind: "routine_new", have: { steps, want: "when" } } } : { say: `${why} Give me a time for it, or ask me then.` };
  }
  return null;
}
const toYou = words => words.replace(/\bmy\b/gi, "your").replace(/\bi'm\b/gi, "you're").replace(/\bi\b/gi, "you").replace(/\bme\b/gi, "you").replace(/\bmyself\b/gi, "yourself");

// ---- questions about what routines are ----
const HOW = [whole("how (?:do|does|would) (?:(?:my|the|your|a|these|those) )?routines? (?:work|function)|what(?:'s| is) a routine(?: (?:for|good for|exactly|in (?:this app|athena)))?|what are (?:your )?routines(?: (?:for|good for|exactly|in (?:this app|athena)))?|what are (?:the|my) routines (?:for|good for)|what (?:can|do|does) (?:a |the |my )?routines? (?:do|help with)|(?:explain|tell me about|what about) (?:your |the )?routines|how do i (?:make|set up|create|add|use|start) (?:a )?routines?|what can i (?:do|use) (?:with )?(?:a )?routines?(?: for)?"),
  whole("(?:(?:can|could|do|will|would) you |are you able to |is there a way (?:for you )?to )?(?:do|run|handle|automate) (?:something|anything|things|stuff|tasks)(?: for me)?(?: (?:every (?:day|morning|week)|regularly|daily))? (?:by yourself|on your own|automatically|without me(?: asking)?|on a schedule)|what (?:can|could|do) you do (?:automatically|by yourself|on your own|without me(?: asking)?|on a schedule)|can (?:you|i) (?:automate|schedule) (?:things|stuff|something|anything|tasks)(?: for me)?|can you do something (?:every day|regularly|every morning)")];
const IDEAS = [whole("(?:give me |do you have |got )?(?:an? |any |some )?(?:ideas?|suggestions?|examples?) (?:for|of) (?:an? |my |some )?(?:(?:good|new|useful) )?(?:(?:morning|evening|daily) )?(?:routines?|briefing)|what routines? (?:should|could|can) i (?:have|make|set up|use|create|get|add)|what (?:should|could|can) i (?:put|have|include|add|get) (?:in|to|into|on) (?:my |a |the )?(?:(?:morning|evening|daily) )?briefing|(?:suggest|recommend) (?:me )?(?:a|some) routines?(?: for you)?")];
const ABOUT = `A routine is something I do by myself at a time you name. I can tell you ${ASK_WHAT.replace(" or ", " and ")}, or remind you of something again and again.\n\n- “Every weekday at 7 tell me the weather and my calendar”\n- “Remind me every Friday at 5 to take out the trash”\n- “Every Sunday evening tell me what's coming up this week”\n\nI only tell you things: I send, buy, change and delete nothing by myself. For a look-up I have to be open.`;

// ---- which one ----
const ORDINAL = { first: 0, second: 1, third: 2, fourth: 3, fifth: 4, last: -1, "1st": 0, "2nd": 1, "3rd": 2, top: 0, bottom: -1 };
/** "the one on sunday", "the trash one", "the second one" among them. */
function whichOf(words, rows) {
  let said = flat(words).toLowerCase().replace(/^(?:the|my|that|this) /, "").replace(/\b(?:routine|reminder|briefing|one)s?\b/g, " ").replace(/\b(?:about|with|on|at|for|every|to|that|says?|tells? me|is|runs?|comes?|the|my|in|of|where)\b/g, " ").replace(/\s+/g, " ").trim(); if (!said) return null;
  if (said in ORDINAL) { const one = rows.at(ORDINAL[said]); return one ? [one] : []; }
  const day = WEEK.findIndex(name => said === name || said === `${name}s`), at = /^(\d{1,2})(?::(\d{2}))? ?([ap]m)?$/.exec(said);
  if (day >= 0) { const on = rows.filter(r => r.days.includes(day) && !(r.every && r.every.unit !== "week")), own = on.filter(r => r.days.length < 5); return own.length ? own : on; }
  if (at) return rows.filter(r => r.times.some(time => Math.floor(time / 60) % 12 === Number(at[1]) % 12 && time % 60 === Number(at[2] ?? 0) && (!at[3] || (time < 720) === (at[3] === "am"))));
  said = said.replace(/nightly|bedtime/, "night"); const hits = findRoutines(rows, said); return hits.length || !/\b(?:night|evening)\b/.test(said) ? hits : rows.filter(r => r.times.some(time => time >= 1020 || time < 240));
}
const ONE = "(?!(?:the |my )?(?:was|were|did|do|is|are|does|will|it|an?|another|new|other|if|same|next)\\b|(?:the |my )?(?:is|does) )(?:the |my |that |this )?(?<w>(?:first|second|third|fourth|fifth|last|1st|2nd|3rd) (?:one|routine|reminder)|[\\p{L}\\d:' ]{2,40}? (?:one|routine)|one (?:on|at|about|with|for|in|that|to) [\\p{L}\\d:' ]{2,40}?)";
const DO_ONE = [
  ["stop", new RegExp(`^(?:stop|cancel|delete|remove|end|get rid of|drop|kill|scrap|i don't (?:need|want)|turn off|switch off|lose|forget) ${ONE}(?: any ?more)?$`, "iu")], ["stop", new RegExp(`^(?:turn|switch) ${ONE} off$`, "iu")],
  ["off", new RegExp(`^(?:pause|skip|suspend|mute|hold) ${ONE}(?<t>(?: (?:today|tonight|tomorrow|until|till|for|this|next) ?.{0,30})?)$`, "iu")], ["on", new RegExp(`^(?:resume|unpause|restart|turn (?:back )?on|switch on|start) ${ONE}(?: again| back on)?$`, "iu")], ["on", new RegExp(`^turn ${ONE} (?:back )?on$`, "iu")],
  ["edit", new RegExp(`^(?:edit|change|modify|adjust|update|fix) ${ONE}$`, "iu")], ["to", new RegExp(`^(?:move|change|set|make|switch|push) ${ONE} (?:to|at|be at|for) (?<t>.{1,40})$`, "iu")], ["run", new RegExp(`^(?:run|do|play|start|show me|read me|give me) ${ONE} (?:now|right now|again)$`, "iu")],
  ["what", new RegExp(`^(?:what(?:'s| is| does)?(?: in)?|when(?:'s| is| does)?|tell me about|what about|how about|and) ${ONE}(?: (?:do|say|tell me|have|run|come|set for|on))?$`, "iu")],
];

// ---- answers ----
const stands = (one, now) => { const at = nextTimes(one, now, 1)[0], away = offWords(one, now); return `${cap(whenWords(one))}: ${whatWords(one)}.${away ? ` ${cap(away)}.` : ""}${at ? ` The next time is ${dayWords(at, now)}.` : ""}`; };
const rowsOf = (rows, now) => list(rows.map(one => routineLine(one, now)));
/** The last time it should have come up to now, from its own days and hours. */
function dueLast(one, now, from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)) {
  for (let day = new Date(now.getFullYear(), now.getMonth(), now.getDate()); day >= from; day.setDate(day.getDate() - 1)) { if (!fallsOn(one, day) || (one.off ?? []).some(([first, last]) => dayKey(day) >= first && dayKey(day) <= last)) continue; for (const minutes of one.times.toReversed()) { const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(minutes / 60), minutes % 60); if (at <= now) return at; } } return null;
}
/** Did it come? Read off the time it last did, which she notes. */
function ranSay(one, now, yesterday = false) {
  const ran = one.ran ? new Date(one.ran) : null, due = dueLast(one, now), today = ran && dayKey(ran) === dayKey(now), made = new Date(one.made), kind = one.kind === "say" ? "I reminded you" : "I did it", next = nextTimes(one, now, 1)[0], then = next ? ` The next time is ${dayWords(next, now)}.` : "";
  if (ran && (today || yesterday || !due || ran >= due)) return `Yes. ${kind} ${pastWords(ran, now)}: ${whatWords(one)}.${then}`;
  if (yesterday && !ran && made > new Date(now.getFullYear(), now.getMonth(), now.getDate())) return `No, you asked me for it only ${pastWords(made, now)}.${then}`;
  if (!due || made >= due || due < new Date(now.getFullYear(), now.getMonth(), now.getDate()) && !yesterday) return `Not yet today: it comes ${whenWords(one)}.${ran ? ` The last time was ${pastWords(ran, now)}.` : ""}${then}`;
  return `No. It was due ${pastWords(due, now)}, and I find no sign that it came. ${one.kind === "ask" ? "I have to be open for it, and I wait while you type, talk or use a screen. Say “run it now” to hear it." : "I may have been closed, or the notice was missed."}${then}`;
}
function pastWords(at, now) { const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(at.getFullYear(), at.getMonth(), at.getDate())) / 864e5); return `${days === 0 ? "today" : days === 1 ? "yesterday" : days < 7 ? `on ${cap(WEEK[at.getDay()])}` : `on ${new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric" }).format(at)}`} at ${clock(at.getHours() * 60 + at.getMinutes())}`; }

const NEXT = whole("(?:and )?(?:when(?:'s| is| does| will| do)?|what time(?:'s| is| does| will| do)?|what day is) (?:(?:the|my) next (?:one|time|run)|(?:it|that|this|they) (?:(?:next )?(?:run|come|ring|go off|happen|start|play|be|remind me)s?(?: (?:next|again|up|on|for|at))*|(?:set|scheduled|due)(?: (?:for|to|at))?|next|at|on|again)|(?:it|that|this)(?: (?:again|now))?|you (?:tell|remind|brief) me(?: (?:next|again))?)(?: then)?|next (?:time|one)|what(?:'s| is) (?:it|that) set (?:to|for|at)");
const AFTER = /^(?:(?:and|what about|when(?:'s| is)) )?(?:the )?(?:one|time|next)? ?after (?:that|this)(?: one)?$/i, WHAT = whole("what (?:does|will|is|'s|do) (?:it|this|that|you|(?:the|my) routine) (?:do|say|tell me|read(?: me)?|in(?: it)?|about|show me|going to (?:tell me|do|say)|have in it|have|include)|what(?:'s| is) in (?:it|that|there)|what do i (?:get|hear)(?: then)?|what will i (?:get|hear)|tell me (?:what(?:'s| is) in it|about it)|remind me what (?:it does|that is)");
const TIMES = whole("(?:what|which) times?(?: is| are| does)?(?: (?:it|that|this|they))?(?: (?:now|come|run|then))?");
const ORDERED = /^(?:in )?(?:what|which) order(?: (?:is (?:it|that|this) in|are they in|do (?:they|you) .{2,20}))?$|^what (?:comes|do you (?:say|tell me|read)|is|'s) first$/i, COUNT = /^(?:and )?how (?:often|many times)(?: a day| a week| per day)?(?: (?:is|does|will) (?:it|that|this)(?: (?:run|come|ring|be|then|in total))?)?$|^how many times is that(?: a day)?$/i;
const PAUSED = whole("(?:is|are) (?:it|that|this|they|these|those|all of them|the routines|my routines) (?:still |now |all )?(?:on|off|paused|active|running|set|working|scheduled|gone|cancell?ed|stopped)(?: (?:now|again|today))?|(?:for )?how long(?: is| are)? (?:it|they|that)(?: (?:off|paused))?(?: for)?|(?:until|till|since) when(?: is (?:it|that) (?:off|paused))?|when (?:does|do|will|is|are) (?:it|they)(?: be)? (?:com(?:e|ing)|start(?:ing)?|resum(?:e|ing)|turn(?:ing)?)(?: (?:back|again))+(?: on)?|(?:is|did) it (?:come|coming) back");
const RAN = whole("(?:did|has|have) (?:it|that|this|you|my routine|the routine|my briefing|i|the (?:reminder|briefing)) (?:already |ever |even |actually )?(?:run|ran|work|worked|come|go off|ring|happen|happened|play|remind(?:ed)? me|brief(?:ed)? me|do it|done it|done that|do that|tell me|told me|get (?:it|reminded|that|my (?:reminder|briefing))|got (?:it|reminded))(?: (?:today|this morning|this evening|tonight|already|yet|yesterday|last night))*|when did (?:it|you|that) last (?:run|come|remind me|brief me|ring|do it|go off)|(?:when was|what was) the last time(?: it (?:ran|came))?|was i reminded(?: today)?"), NOT_RUN = whole("(?:why|how come) (?:didn't|did not|hasn't|haven't|don't|doesn't)? ?(?:it|you|that|my routine|the routine|my reminder|my briefing) ?(?:didn't |did not )?(?:run|come|work|ring|go off|happen|play|brief me|remind me|tell me(?: anything)?|do it|say anything|start)(?: (?:today|this morning|this evening|tonight|yesterday|last night))*|(?:it|you|that) (?:didn't|did not|never) (?:run|come|work|ring|go off|happen|remind me|brief me|tell me|do it|start)(?: (?:today|this morning|this evening|yesterday|last night))*|you forgot(?: (?:it|about it|to (?:remind|brief) me|me))?(?: (?:today|this morning))?|nothing happened(?: (?:today|this morning))?");
const CLOSED = whole("(?:(?:will|does|do|would|can|did) (?:it|you|that|they|this|my routines?|routines|my reminders?|the reminder) (?:still |also |even )?(?:run|work|come|ring|go off|happen|remind me|brief me|tell me|do (?:it|that))|what(?: happens| will happen)?|and)(?: (?:if|when|while|with|even if|even when))+ (?:the |my |your )?(?<d>app|athena|you|phone|pc|computer|laptop|screen|i|it|device|tablet)(?:'re|'s|'m)? ?(?:is|are|am|close|have|turn|shut|lock)?(?: (?:you|it|the app|athena|my phone|the phone|my pc|my computer|the computer))?(?: (?:closed|locked|off|asleep|sleeping|not open|isn't open|aren't open|not running|down|shut|in (?:sleep|standby)|minimized|in the background))*(?: (?:at night|then))?|do (?:i|you) (?:have|need) to (?:be|stay|keep|leave) (?:the app |you |it |athena |my (?:pc|phone|computer) )?(?:open|on|running)(?: for (?:it|that|this))?|does (?:the app|athena|my (?:pc|phone|computer)) (?:have|need) to be (?:open|on|running)(?: for (?:it|that|this))?");
const SHIFT = /^(?:(?:make|do|move|set|push|bring|have) (?:it|that|this) |maybe |a (?:bit|little) |can (?:it|that) be )*(?<h>half an hour|an hour|one hour|two hours|\d{1,3} (?:minutes?|mins?|hours?)|)? ?(?<d>earlier|later|sooner)(?: (?:than that|in the (?:day|morning|evening)|then|instead))?$|^(?:(?:that(?:'s| is)|it(?:'s| is)|this is) )?(?:a (?:bit|little) |way |much |far )?(?:too )(?<e>early|late|soon)(?: for me)?$|^(?:not (?:so|that)) (?<f>early|late)$/i;
const SET_AT = new RegExp(`^(?:(?:and|then|maybe|better|rather|later|earlier|sooner|like|say|let's (?:say|do|make it)|make (?:it|that)|do (?:it|that)|set (?:it|that)|move (?:it|that)|change (?:it|that)|put (?:it|that)|have (?:it|that)|i (?:meant|said|want(?: it)?|need it)|it should be|how about|what about|around|about|to|for|at|be)[, ]+)*(${TIME})(?: (?:in the (morning|evening|afternoon)|at (night)))?(?: (?:instead|then|is (?:better|fine|good|ok)|would be (?:better|good)|works(?: better)?|would work|every (?:day|time)|from now on|or so))*$`, "i");
const ALSO_AT = new RegExp(`^(?:(?:and|also|then|again|once more|(?:make|do|have) (?:it|that)|(?:remind|tell) me|run it|a second time)[, ]+)*(?:also |again |and )?(?:at|around) (${TIME})(?: (?:in the (morning|evening|afternoon)|at (night)))?(?<too>(?: (?:too|also|as well|again))*)$`, "i");
const DAY_LIST = `(${DAY}s?(?:(?:,| and|, and) (?:on )?${DAY}s?)*|weekends?|weekdays?)`, ALSO_ON = new RegExp(`^(?:(?:and|also|(?:make|do|have|run) (?:it|that|this)|(?:remind|tell) me|add)[, ]+)*(?:on |every )?(?:the )?${DAY_LIST}(?<too>(?: (?:too|also|as well))*)$`, "i"), DAY_FOR = new RegExp(`^(?:(?:change|switch|swap|move|make) )?(?:(?:the|it from|from|it) )*(${DAY})s? (?:to|for|with|into) (?:every |on )?(${DAY})s?(?: instead)?$|^(${DAY})s? (?:instead of|not|rather than) (${DAY})s?$`, "i"), DAY_TO = new RegExp(`^(?:(?:move|change|switch|make|do|put|set) (?:it|that) (?:to |on |for |be )?|better |rather |on )?(?:every )?(${DAY})s?(?: (?:instead|then|is better|works better))*$`, "i");
const TOO_OFTEN = /^(?:that(?:'s| is)|it(?:'s| is)) (?:way |far |much |a (?:bit|little) )?(?:too (?:often|much|many)|not often enough|too (?:rare|seldom))(?: times)?$|^(?:(?:make|do) (?:it|that) )?(?:less|more) often$|^not (?:so|that) often$/i, EVERY_N = /^(?:(?:make|do|set|change|have) (?:it|that)(?: to)? |only |just |better |maybe |then |rather |let's (?:say|do) )*((?:every|each) (?:other )?(?:\d+|two|three|four|five|six)? ?(?:hours?|minutes?|days?|weeks?|months?)|once an? (?:day|week|month)|twice a day|three times a day)(?: (?:then|instead|is (?:enough|better)|would be (?:enough|better)))*$/i;
const TODAY_AT = new RegExp(`^(?:(?:start|begin|do|make|run|move|set|have|wake me|tell me|remind me)(?: it| that| me)?(?: up)? )?(?:(?:just |only )?(?:for )?(tomorrow|today|tonight|this (?:time|once)|${DAY}))?,? ?(?:at|for|to|be at)? ?(${TIME})(?: (?:just |only )?(?:for )?(tomorrow|today|tonight|this (?:time|once)|once))?(?: (?:only|just|instead))*$`, "i");
const ALL = "(?:(?:all|every|each)(?: (?:one )?of)? )?(?:(?:my|the|your|these|those) )?(?:repeating )?(?:routines|them(?: all)?|these|those|everything|all of it|all)", LATER = "(?<t>(?: (?:today|tonight|tomorrow|until|till|for|this|next|over|while|when) ?.{0,40})?)";
const ALL_OFF = new RegExp(`^(?:(?:i'm|i am|we're|we are) .{2,40}?,? (?:so )?)?(?:pause|suspend|mute|silence|hold|skip|stop|turn off|switch off|disable) ${ALL}${LATER}$`, "i"), ALL_OFF_IT = new RegExp(`^(?:turn|switch) ${ALL} off${LATER}$`, "i"), ALL_ON = new RegExp(`^(?:resume|unpause|restart|start|turn (?:back )?on|switch (?:back )?on|enable) ${ALL}(?: (?:again|now|back up))*$|^(?:turn|switch|put|bring) ${ALL} (?:back )?(?:on|back)(?: again)?$`, "i"), ALL_GONE = new RegExp(`^(?:cancel|delete|remove|clear|end|get rid of|drop|kill|erase|wipe) ${ALL}$`, "i");
const LISTED = whole("(?:what|which)(?: (?:ones?|routines?|repeating reminders))?(?: (?:do i (?:still )?have|are (?:left|still on|there|on|active|set)|have i got|runs?|is (?:left|on)|remain))(?: (?:now|left|set(?: up)?|going|on|then|still))*|what(?:'s| is) left|how many(?: routines| of them| repeating reminders| are (?:there|left))?(?: do i have| are (?:there|left|on|active)| have i(?: got)?)?(?: (?:now|set up|left))*|(?:show|list|see|read|tell)(?: me)? (?:all )?(?:(?:my|the|your) )?(?:routines|repeating reminders|them(?: all)?)(?: (?:again|now|please))*|(?:what|which)(?: of my)?(?: reminders| routines)? (?:repeat|run|happen|come)s?(?: (?:by (?:itself|themselves)|automatically|regularly|every (?:day|week)|again and again))*|what(?: things)? do you do (?:by yourself|automatically|on your own|for me (?:every day|automatically|by yourself))|do i (?:still )?have (?:any )?(?:routines|repeating reminders)(?: set up| left)?|are there any(?: routines)?(?: left)?|what (?:have i|did i) (?:set up|automated?)");
const EARLIEST = /^(?:which|what)(?: (?:one|routine))?(?:'s| is| comes| runs) (?:the )?(first|earliest|next|last|latest)(?: one)?(?: (?:in the (?:day|morning)|to (?:run|come)))?$/i;
const ON_DAY = new RegExp(`^(?:what|which(?: ones?| routines)?)(?: (?:do i have|do you (?:do|tell me)|will you (?:do|tell me)|(?:happens|runs|comes(?: up)?|goes off|is (?:set|scheduled|on)|have i (?:got|set up))))(?: (?:by (?:itself|yourself)|automatically))?(?: (?<e>on|every|each|for))? (?<d>${DAY}s?|weekends?|weekdays?|today|tomorrow|tonight|mornings?|evenings?|(?:in )?the (?:morning|evening))$`, "i");
const PARTS_LAST = /^(?:put |move |have |do |start with |begin with )?(?:the |my )?(.{3,40}?) (first|last|at the (?:start|end|beginning)|up front)(?: (?:please|then|instead))*$/i, START_WITH = /^(?:start|begin|open) with (?:the |my )?(.{3,40})$/i, JUST = /^(?:(?:just|only)(?: (?:tell me|give me|read me|do|the))?|(?:make it|i) (?:just|only)(?: want)?) (?:the |my )?(.{3,60})$|^(?:the |my )?(.{3,40}?) (?:is enough|only|alone)$/i;
const HATE = /^i (?:hate|can't stand|don't (?:like|care (?:for|about)|need|want)|am (?:tired|sick) of)(?: hearing)?(?: about)? (?:the |my )?(.{3,30}?)(?: any ?more)?$/i, BACK_ALL = /^(?:add|put|bring) (?:everything|it all|all of it|them all|the rest|all(?: the others)?) back(?: in)?$/i, TOO_LONG = /^(?:that(?:'s| is)|it(?:'s| is)) (?:way |a (?:bit|little) |much )?too (?:long|short|much|slow)$|^(?:make|keep) it (?:a (?:bit|little) )?(?:shorter|short|longer|quick(?:er)?|brief(?:er)?)$/i;
const ALOUD = /^(?:(?:have|make|let|get) it )?(?:read|speak|say|tell)(?: it)?(?: to me)? (?:out loud|aloud|to me)$|^(?:will|can|do|does) (?:you|it) (?:read|say|speak|tell me)(?: it| that| this)?(?: to me)? (?:out loud|aloud)$|^(?:with|in) your voice$/i, TONGUE = /^(?:(?:do|say|read|make) it )?in (spanish|french|german|italian|portuguese|japanese|chinese)$/i, STYLE = /^(?:make it (?:funnier|funny|nicer|cuter|more fun|happier|friendlier)|(?:with|in) .{3,20} voice)$/i, NAMED = /^(?:(?:re)?name|call) (?:it|that|this(?: one| routine)?|the routine) (?:to )?.{2,40}$/i, SLEEP_IN = /\blet me sleep(?: in)?(?: (?:tomorrow|today))?$/i;
const SEE = /^(?:where (?:do|can) i (?:see|find|change|edit) (?:my |the )?routines|where are (?:my |the )?routines)$/i;
const YES = /^(?:yes|yeah|yep|yup|sure|ok|okay|do (?:it|that)|please(?: do)?|go ahead|sounds good|good idea|why not|of course|that works|yes please|ja)(?:[, ].{0,20})?$/i, NO = /^(?:no|nope|nah|never ?mind|don't|not now|leave it|no thanks|no thank you|forget it)$/i;
const hoursOf = text => { const made = parseRoutineCommand(`every day at ${text} brief me`, new Date()); return made?.action === "add" && !made.reason ? made.times[0] : null; };
const daysIn = words => (/weekend/i.test(words) ? [0, 6] : /weekday/i.test(words) ? [1, 2, 3, 4, 5] : WEEK.flatMap((name, at) => (new RegExp(`\\b${name}`, "i").test(words) ? [at] : [])));
/** That hour on the side of the day it stands on now: "make it 9" of a morning one is nine in the morning. */
function sideOf(said, part, one) { const at = hoursOf(`${said}${part && !/[ap]\.?m/i.test(said) ? /morning/i.test(part) ? " am" : " pm" : ""}`); if (at == null || /^(?:1[3-9]|2\d|0\d)[:.]|[ap]\.?m|noon|midnight|:\d\d.*[ap]/i.test(said) || part || one.times.length > 1) return at; const near = [at % 720, at % 720 + 720].sort((a, b) => Math.abs(a - one.times[0]) - Math.abs(b - one.times[0])); return near[0]; }

/**
 * @param {{ routines: object[], one?: object|null, back?: boolean, told?: boolean, lately?: object|null, listed?: string[]|null, now?: Date, was?: object|null, reach?: string, android?: boolean }} ctx
 *   her routines, the one her last answer was about (`back`: some answers ago), what that answer asked or listed, and what she says about reminders while she is closed
 * @returns {{ say: string, about?: object, one?: object } | { command: object } | { mend: object } | { brief: object } | { said: string } | null}
 */
export function routineReal(content, ctx) {
  const now = ctx.now ?? new Date(), here = { ...ctx, now }, { routines, lately = null } = ctx, text = plain(content); if (!text || text.length > 260 || /[\n\r]/.test(String(content))) return null;
  const one = ctx.one ?? null, near = one && !ctx.back ? one : null, several = ctx.listed?.length > (lately?.kind === "dropped" ? 0 : 1) ? routines.filter(r => ctx.listed.includes(r.id)) : null, say = (words, more = {}) => ({ say: words, ...more }), about = (r, words, more = {}) => say(words, { one: r, ...more });
  const raw = flat(content).replace(/[.?!\s]+$/, "");
  // "Turn it back on", when she just ended it.
  if (lately?.kind === "dropped" && lately.routines?.length && /^(?:(?:turn|switch|put|bring|get|give) (?:it|them|that|me (?:it|that))(?: all)? (?:back )?(?:on|back)(?: on)?(?: again)?|(?:restore|bring back|put back|turn back on) (?:it|them|that)|i (?:didn't|did not) mean (?:that|it|to)(?: .{0,20})?|i changed my mind|start (?:it|them) again)$/i.test(text)) return { undo: true };
  if (lately?.kind === "routine_new") { const hit = goingOn(text, lately, here); if (hit) return hit; }
  if (lately?.kind === "routine_offer") { if (YES.test(raw)) return lately.command ? { command: lately.command } : lately.brief ? { brief: lately.brief } : { mend: lately.mend }; if (NO.test(raw)) return say("All right, I leave it as it is.", one ? { one } : {}); const at = SET_AT.exec(text), time = at && lately.command?.kind === "say" && hoursOf(at[1]); if (time != null && time !== false) return { command: { ...lately.command, times: [time] } }; }

  // ---- with no routine spoken of ----
  if (HOW.some(form => form.test(text))) return say(ABOUT);
  if (IDEAS.some(form => form.test(text))) return say(`In the morning most people want the weather, their calendar and the news. Other ideas:\n\n- “Every Sunday evening tell me what's coming up this week”\n- “Every Friday at 5 tell me how much I spent this week”\n- “Every 1st of the month at 9 tell me what bills are due”\n- “Every night at 9 tell me a story”\n- “Remind me every day at 8 to take my vitamins”\n\nSay one of them, or “set up a routine”, and we make it together.`);
  if (SEE.test(text)) return say("Say “what are my routines”, and I list them. They also stand under Reminders in My day.");
  let m = MAKE.exec(text);
  if (m && !LIFE.test(text)) { const when = whenIn(m.groups.rest.replace(/^,? ?(?:with|that (?:tells|gives|reads|shows) me|to tell me|to) /i, " ")), lead = whenIn(`every ${(/\b(?:morning|evening|afternoon|night|weekday|weekend)\b/i.exec(m[1] ?? "") ?? [""])[0] || (/bedtime|nightly/i.test(m[1] ?? "") ? "night" : "day")}`), rest = when.rest.replace(/^(?:with|that|to|and) /i, ""), steps = rest ? stepsIn(rest) : null; if (!rest || steps) return making({ days: when.days || lead.days, part: when.part || lead.part, at: when.at, steps }, now); }
  m = SOMETHING.exec(text); if (m) { const when = whenIn(m.groups.when); if (!when.rest && (when.days || when.part)) return making({ ...when, steps: null }, now); }
  m = WAKE.exec(text); if (m && !/\b(?:hug|kiss|coffee|breakfast|song|music|smile)\b/i.test(m.groups.what)) { const when = whenIn(m.groups.when), steps = stepsIn(m.groups.what); if (steps && !when.rest && when.days) { const made = making({ ...when, steps, part: when.part || "morning" }, now); return made.say ? { ...made, say: `${made.say} It does not ring: for that, say “wake me up every day at 6:30” as well.` } : made; } }
  const whenever = wheneverReal(text); if (whenever) return whenever;
  const command = /\b(?:every|each|daily|nightly|once an?|on (?:the \d|week|\w+days))\b/i.test(text) ? parseRoutineCommand(raw, now) : null;
  const loose = command?.kind === "ask" && !command.reason && command.steps.some(step => step.label === step.ask) && (/\btell me to\b/i.test(text) || everyReal(text, here)?.command?.steps?.every(step => step.label !== step.ask));
  if ((!command || loose || command.reason === "never" || command.reason === "unsupported") && /\b(?:every|each|daily|nightly|once an?)\b/i.test(text)) { const hit = everyReal(text, { ...here, near, more: /^(?:and|also)\b/i.test(raw) }); if (hit) return hit; }
  if (!routines.length) return one || several ? null : /\broutines\b/i.test(text) && (LISTED.test(text) || ALL_OFF.test(text) || ALL_ON.test(text)) ? { command: { action: "list" } } : null;

  // ---- all of them, and one of them by what it is ----
  const named = /\b(?:routines|repeating reminders)\b/i.test(text), many = several || lately?.kind === "routines_all" || lately?.kind === "routine_new" && /\b(?:do i have|have i got)\b/i.test(text) || named || near && /\b(?:all|them|everything|routines)\b/i.test(text) || one && /\beverything (?:until|till|for|tomorrow|today|this|next)\b/i.test(text), group = named || !several ? routines : several;
  if (many) {
    m = ALL_OFF.exec(text) ?? ALL_OFF_IT.exec(text);
    if (m) { const words = flat(m.groups.t).replace(/^over /i, "this ").replace(/^this the /i, "this "), off = words ? offDays(words, now) : null; if (!words || off) return { mend: { action: "off", ids: group.map(r => r.id), ...(off ? { off } : {}) }, all: group.length > 1 }; }
    if (ALL_ON.test(text)) return { mend: { action: "on", ids: group.map(r => r.id) }, all: group.length > 1 };
    if (ALL_GONE.test(text)) return group.length === routines.length ? { command: { action: "cancel_all" } } : { drop: group.map(r => r.id) };
    if (PAUSED.test(text) && /\b(?:they|them|these|those|routines)\b/i.test(text)) { const away = group.filter(r => offWords(r, now)); return say(!away.length ? `No, none of them is paused.\n\n${rowsOf(group, now)}` : `${away.length === group.length ? "Yes" : "Some of them"}:\n\n${rowsOf(away, now)}`, { listed: group.map(r => r.id) }); }
  }
  if (LISTED.test(text) && (many || near || /\bby (?:itself|yourself|themselves)|automatically|on your own|repeat/i.test(text))) { const rows = /reminders?\b/i.test(text) ? routines.filter(r => r.kind === "say") : routines; return rows.length ? say(rows === routines ? `You have ${rows.length} routine${rows.length > 1 ? "s" : ""}:\n\n${rowsOf(rows, now)}` : `${rows.length === 1 ? "This one repeats" : `These ${rows.length} repeat`}:\n\n${rowsOf(rows, now)}`, { listed: rows.map(r => r.id), ...(rows.length === 1 ? { one: rows[0] } : {}) }) : say("None of your reminders repeats."); }
  m = EARLIEST.exec(text); if (m && (several || near && routines.length > 1)) { const rows = group.map(r => [r, /first|earliest|last|latest/i.test(m[1]) ? r.times[0] : +(nextTimes(r, now, 1)[0] ?? 9e15)]).sort((a, b) => a[1] - b[1]), [hit] = /last|latest/i.test(m[1]) ? rows.at(-1) : rows[0]; return about(hit, stands(hit, now)); }
  m = /^what do i have (?:today|tomorrow|tonight)$/i.test(text) ? null : ON_DAY.exec(text);
  if (m) {
    const said = m.groups.d.toLowerCase(), own = several || near || /\bby (?:itself|yourself)|automatically|routines|\bruns?\b|\bgoes off\b/i.test(text), again = /s$/.test(said) || /^(?:every|each)$/i.test(m.groups.e ?? "");
    const date = /^(?:today|tonight)$/.test(said) ? now : said === "tomorrow" ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) : null, days = date ? null : daysIn(said), half = /morning|evening/.exec(said)?.[0];
    if (own || again) { const rows = routines.filter(r => (date ? fallsOn(r, date) && !(r.off ?? []).some(([first, last]) => dayKey(date) >= first && dayKey(date) <= last) : half ? r.times.some(at => (at < 720) === (half === "morning")) : r.days.some(day => days.includes(day)) && !(r.every && r.every.unit !== "week"))); if (rows.length) return say(`${date ? cap(said) : half ? `In the ${half}` : `On ${/^week/.test(said) ? said.replace(/s?$/, "s") : cap(said.replace(/s?$/, "s"))}`}:\n\n${list(rows.map(r => `${inWords(r.times.length > 4 ? [whenWords(r)] : r.times.map(clock))}: ${whatWords(r)}`))}`, { listed: rows.map(r => r.id), ...(rows.length === 1 ? { one: rows[0] } : {}) }); if (several || near) return say(`Nothing of mine comes ${date ? said : half ? `in the ${half}` : `on ${cap(said.replace(/s?$/, "s"))}`}.`, { ...(near ? { one: near } : {}), ...(several ? { listed: several.map(r => r.id) } : {}) }); }
  }
  for (const [act, form] of DO_ONE) {
    m = form.exec(text); if (!m || !(several || near || /\broutine\b/i.test(text)) || /^(?:next|other|same|new|wrong|right|whole) (?:one|routine)$/i.test(m.groups.w)) continue; if (/\broutine\b/i.test(m.groups.w) && !several && !near) break; const among = several ?? routines, hits = whichOf(m.groups.w, among); if (!hits) continue;
    if (!hits.length) { if (!several && !near) return null; return say(`I have none like that. These I have:\n\n${rowsOf(among, now)}`, { listed: among.map(r => r.id) }); } if (hits.length > 1) return say(`Which one do you mean?\n\n${rowsOf(hits, now)}`, { listed: hits.map(r => r.id) });
    const [hit] = hits; if (act === "stop") return { drop: [hit.id] }; if (act === "what") return about(hit, stands(hit, now)); if (act === "run") return { command: { action: "run", id: hit.id } }; if (act === "on") return { mend: { action: "on", ids: [hit.id] } };
    if (act === "off") { const off = m.groups.t ? offDays(flat(m.groups.t), now) : null; return { mend: { action: "off", ids: [hit.id], ...(off ? { off } : /^skip/i.test(text) ? { next: true } : {}) } }; }
    if (act === "edit") return about(hit, editWords(hit, now)); const moved = older(`make it ${m.groups.t}`, hit, here); if (moved || !/\d|noon|midnight|day|week|month|morning|evening|night/i.test(m.groups.t)) return moved; return about(hit, `I did not get what to change. ${editWords(hit, now)}`);
  }

  // ---- the one she just spoke of ----
  const it = one ?? (routines.length === 1 && lately?.kind === "routines_all" ? routines[0] : null); if (!it) { if (several && /^(?:(?:the )?(?:first|second|third|fourth|fifth|last)(?: one)?|(?:the )?[\p{L}\d: ]{2,30} one)$/iu.test(text)) { const hits = whichOf(text, several); if (hits?.length === 1) return about(hits[0], stands(hits[0], now)); } return farReal(text, routines, here); }
  // Another tool has answered since: "turn it off" and "make it 5pm" may be for that one.
  if (ctx.busy && !/^(?:pause|stop|skip) (?:all|everything|my routines?|the routine)\b|^(?:when(?:'s| is) the next (?:one|time)|when does it (?:run|come back)|(?:cancel|pause|resume) the routine|stop (?:reminding|telling|briefing) me|make it say .{3,} every day)$/i.test(text) && !CLOSED.test(text) && !RAN.test(text) && !NOT_RUN.test(text)) return farReal(text, routines, here);
  // Some answers ago: only what can hardly be about anything else.
  if (ctx.back && !/^(?:(?:pause|unpause|resume|skip|suspend) (?:it|that)\b|turn (?:it|that) (?:back )?(?:on|off)\b|turn (?:back )?(?:on|off) (?:it|that)\b|did it (?:run|come)|when(?:'s| is) the next (?:one|time)|when does it (?:run|come)|run it\b|(?:make|move|change|set) it (?:to )?(?:\d{1,2}(?::\d\d| ?[ap]\.?m)|(?:an|half an|one|two|\d{1,2}) (?:hour|minute)s? (?:earlier|later))|cancel (?:it|the routine)$|make it say .|stop (?:reminding|telling|briefing) me$)/i.test(text) && !CLOSED.test(text) && !RAN.test(text) && !NOT_RUN.test(text)) return farReal(text, routines, here);
  // Two orders in one breath are done one after the other, by the reader that splits them.
  if (/^.{4,},? (?:and|then|but) (?:then |also )?(?:add|put|include|take|leave|remove|drop|move|make|change|skip|pause|replace|swap) /i.test(text)) return null;
  const next = nextTimes(it, now, 1)[0], lastN = lately?.kind === "routine_next" ? lately.count : 1;
  if (/^what (?:time|day|date) is it(?: (?:now|today))?$|^when (?:do|does|will|are) they\b/i.test(text)) return null;
  if (NEXT.test(text)) return about(it, offWords(it, now) || !next ? stands(it, now) : `${cap(dayWords(next, now))}: ${whatWords(it)}. It comes ${whenWords(it)}.`, { about: { kind: "routine_next", count: 1 } });
  if (AFTER.test(text)) { const at = nextTimes(it, now, lastN + 1)[lastN]; return about(it, at ? `After that ${dayWords(at, now)}.` : "After that it does not come again.", { about: { kind: "routine_next", count: lastN + 1 } }); }
  if (WHAT.test(text)) return about(it, stands(it, now));
  if (/^did i miss (?:anything|something|one|any)(?: (?:today|while i was (?:away|gone|out)))?$/i.test(text)) { const gone = routines.filter(r => { const due = dueLast(r, now); return due && new Date(r.made) < due && !(r.ran && new Date(r.ran) >= due); }); return about(it, gone.length ? `These were due, and I find no sign that they came:\n\n${rowsOf(gone, now)}` : "Nothing that I do by myself was left out."); }
  if (ORDERED.test(text) && it.kind === "ask") return about(it, it.steps.length > 1 ? `In this order: ${inWords(it.steps.map(step => step.label))}. Say “the news first” to change it.` : `There is only one thing in it: ${whatWords(it)}.`);
  if (/^(?:run|do|play|start|try|test|show me|read|say) (?:it|that|this)(?: for me)?(?: once)? (?:now|right now|right away|once)$|^(?:let me hear (?:it|that)|(?:try|test) it(?: out)?|show me what it (?:does|says|sounds like))(?: now)?$/i.test(text)) return it.kind === "say" ? about(it, `Then you read and hear: “${cap(it.text)}”. ${stands(it, now)}`) : { command: { action: "run", id: it.id } };
  if (TIMES.test(text)) return about(it, `It comes ${whenWords(it)}.`);
  if (COUNT.test(text)) return about(it, it.times.length > 1 ? `${it.times.length} times a day: at ${inWords(it.times.map(clock))}. It comes ${whenWords(it).replace(/, every .+/, "")}.` : `It comes ${whenWords(it)}.`);
  if (RAN.test(text)) return about(it, ranSay(it, now, /yesterday|last/i.test(text)));
  if (NOT_RUN.test(text)) return about(it, ranSay(it, now, /yesterday|last/i.test(text)));
  if (PAUSED.test(text)) { const away = offWords(it, now); return about(it, away ? `${cap(away)}.${next ? ` ${/^not/.test(away) ? "The next time is" : "It comes again"} ${dayWords(next, now)}.` : ""}` : `It is on. ${stands(it, now)}`); }
  if (CLOSED.test(text)) return about(it, closedSay(it, ctx));
  m = /^(?:(?:turn|switch) (?:it|that) (?:back )?on|(?:start|resume|continue)(?: it| that)?)(?: again)? (?:on |from )?(tomorrow|next week|(?:next )?\w+day)$/i.exec(text);
  if (m) { const off = offDays(`until ${m[1]}`, now); if (off) return { mend: { action: "off", ids: [it.id], off } }; }
  if (it.kind === "say" && /^(?:pause|suspend|mute) (?:it|that|this) (?:while|when|during) /i.test(text)) return { mend: { action: "off", ids: [it.id] } };
  m = /^(?:turn|switch|shut) (?:it|that) off (.{3,40})$/i.exec(text); if (m) { const off = offDays(m[1], now); if (off) return { mend: { action: "off", ids: [it.id], off } }; }
  if (/^(?:and )?(?:then )?(?:back to normal|as (?:usual|before|normal|always)|normal again|like before)(?: (?:after|from) (?:that|this|then|there))?(?: on)?$/i.test(text)) return about(it, offWords(it, now) ? `Yes, by itself. ${stands(it, now)}` : stands(it, now));
  if (/^how long (?:does|will|is) (?:it|that|this)(?: (?:take|last|be|run))?$/i.test(text) && it.kind === "ask") return about(it, `It is ${it.steps.length === 1 ? "one thing" : `${it.steps.length} things, one after the other`}: ${whatWords(it)}.${it.steps.length > 1 ? " Leave one out, and it is shorter." : ""}`);
  if (/^(?:do|does|will) (?:i|you|it|they) (?:have|need) (?:to be )?(?:online|(?:the )?(?:internet|wi-?fi))(?: (?:for (?:it|that|this)|connection))?$|^does (?:it|that) work (?:offline|without (?:the )?(?:internet|wi-?fi))$/i.test(text)) return about(it, it.kind === "say" ? "No, a reminder needs no internet." : "The weather, the news, the scores and the markets come from the internet. Your calendar, your lists and your reminders are on this device.");
  m = /^(?:only|just|keep) (?:the )?(?:(morning|evening|night|afternoon|first|second|last) (?:one|time)|(?:one )?at (.{1,10})|(\d.{0,8}) one)$/i.exec(text);
  if (m && it.times.length > 1) { const word = m[1]?.toLowerCase(), hour = m[2] ?? m[3], keep = word ? (word === "morning" ? it.times.filter(at => at < 720) : word === "first" ? it.times.slice(0, 1) : word === "second" ? it.times.slice(1, 2) : word === "last" ? it.times.slice(-1) : it.times.filter(at => at >= 720)) : it.times.filter(at => at % 720 === (hoursOf(hour) ?? -1) % 720); if (keep.length && keep.length < it.times.length) return { command: { action: "change", id: it.id, times: keep } }; }
  if (SLEEP_IN.test(text)) return { mend: { action: "off", ids: [it.id], off: offDays(/today/i.test(text) ? "today" : "tomorrow", now) } };
  m = TODAY_AT.exec(text); const once = m && (m[1] || m[3]); if (once && !/^(?:at )?\d/.test(text) || once && /tomorrow|today|once/i.test(once)) return about(it, `It has one time for all its days, ${inWords(it.times.map(clock))}. Say “skip it ${/today|tonight|this/i.test(once) ? "today" : "tomorrow"}”, or “make it ${m[2]}” for every day.${it.kind === "say" ? ` For that one day, say “remind me ${/today|tonight|this/i.test(once) ? "today" : "tomorrow"} at ${m[2]} to …”.` : ""}`);
  m = SET_AT.exec(text); if (m && !(/^\d{1,2}$/.test(text) && lately?.kind !== "briefing_time" && ctx.back)) { const at = sideOf(m[1], m[2] ?? m[3] ?? "", it); if (at != null) return it.times.length > 1 ? about(it, `It comes ${inWords(it.times.map(clock))}. Say “only at ${clock(at)}”, or “also at ${clock(at)}”.`) : { command: { action: "change", id: it.id, times: [at] } }; }
  m = new RegExp(`^(?:make|do|set|change|move|have) (?:it|that) (?:to |at )?(${TIME}),?(?: and| but)? (?:only|just) (on |every )?(.{3,40})$`, "i").exec(text); if (m) { const at = sideOf(m[1], "", it), hit = at != null && older(`only ${m[2] ?? "on "}${m[3]} at ${clock(at)}`, it, here); if (hit) return hit; }
  // "On weekends at 9", of one that comes every day at 6: those days get an hour of their own.
  const apart = !it.every && it.times.length === 1 && !/\b(?:only|just)\b/i.test(text) ? whenIn(text.replace(/^(?:make|do|have|set|put|move) (?:it|that)(?: to)? |^(?:and|but) /i, "")) : null, apartDays = apart?.at && apart.days && !apart.rest ? daysIn(apart.days) : [];
  if (apartDays.length && apartDays.length < it.days.length && apartDays.every(day => it.days.includes(day))) { const at = sideOf(apart.at, apart.part, it); if (at != null && at !== it.times[0]) return { split: { id: it.id, days: apartDays, times: [at] } }; }
  m = ALSO_AT.exec(text); if (m && (m.groups.too || /\b(?:and|also|again|second)\b/i.test(flat(content)))) { const at = hoursOf(`${m[1]}${m[2] === "morning" ? " am" : m[2] || m[3] ? " pm" : ""}`), times = [...new Set([...it.times, at])].sort((a, b) => a - b); if (at != null) return times.length === it.times.length ? about(it, `It comes then already. ${stands(it, now)}`) : times.length > ROUTINE_LIMITS.times ? about(it, `One routine can have ${ROUTINE_LIMITS.times} times a day.`) : { command: { action: "change", id: it.id, times } }; }
  m = SHIFT.exec(text); if (m) { const late = /later/i.test(m.groups.d ?? "") || /early|soon/i.test(m.groups.e ?? m.groups.f ?? ""), much = minutesIn(m.groups.h ?? ""); if (!much) return about(it, `It comes ${whenWords(it)}. At what time do you want it?`, { about: { kind: "briefing_time" } }); const times = it.times.map(at => at + (late ? much : -much)); return times.every(at => at >= 0 && at < 1440) ? { command: { action: "change", id: it.id, times } } : about(it, `That would fall on another day. It stays ${whenWords(it)}.`); }
  const weekly = !it.every || it.every.unit === "week", newDays = days => ({ command: { action: "change", id: it.id, days: [...new Set(days)].sort(), ...(it.every ? { every: { ...it.every, days: [...new Set(days)].sort() } } : {}) } });
  m = ALSO_ON.exec(text); if (m && weekly && (m.groups.too || /\b(?:and|also|add)\b/i.test(flat(content)))) { const days = [...it.days, ...daysIn(m[1])]; return new Set(days).size === it.days.length ? about(it, `It comes then already. ${stands(it, now)}`) : newDays(days); }
  m = DAY_FOR.exec(text); if (m && weekly) { const [from, to] = (m[1] ? [m[1], m[2]] : [m[4], m[3]]).map(name => daysIn(name)[0]); return it.days.includes(from) ? newDays([...it.days.filter(day => day !== from), to]) : about(it, `It does not come on ${cap(WEEK[from])}. ${stands(it, now)}`); }
  m = DAY_TO.exec(text); if (m && weekly && it.days.length === 1 && /\b(?:move|change|switch|make|instead|better|then|put|set)\b/i.test(text)) return newDays(daysIn(m[1]));
  if (TOO_OFTEN.test(text)) return about(it, `It comes ${whenWords(it)}. How often do you want it? Say it like “every 3 hours”, “twice a day” or “only on weekdays”.`);
  m = EVERY_N.exec(text); if (m) { const hit = older(m[1], it, here); if (hit) return hit; }
  m = /^(?:start|begin)(?: (?:it|that))? ((?:next|this) (?:week|month)|(?:next |on )?\w+day|tomorrow|(?:on )?(?:the )?[a-z]+ \d{1,2}(?:st|nd|rd|th)?)(?: instead)?$/i.exec(text); if (m) { const from = /^next week$/i.test(m[1]) ? "monday" : /^next month$/i.test(m[1]) ? "the 1st" : m[1].replace(/^on /i, ""), hit = afterRoutine(`starting ${from}`, it, now) ?? afterRoutine(`starting ${m[1]}`, it, now); if (hit) return { command: hit }; }
  if (it.kind === "ask") {
    if (ALOUD.test(text)) return about(it, "When my voice is on, I read it aloud by myself. Say “turn your voice on” if it is off."); if (TONGUE.test(text)) return about(it, "I tell it in the language of the app. That is set under Settings, Language."); if (STYLE.test(text)) return about(it, "What I tell you then are plain facts, in my own voice. You can add a joke: say “add a joke”."); if (TOO_LONG.test(text)) return about(it, `It tells you ${whatWords(it)}. Say “leave out” or “just” and the part, and I change it.`);
    if (BACK_ALL.test(text)) { const gone = BRIEFING.filter(part => !it.steps.some(step => step.ask === part.ask)); return gone.length ? { brief: { do: "add", in: inWords(gone.map(part => part.label.replace(/^your /, "my "))), id: it.id } } : about(it, `Everything is in it: ${whatWords(it)}.`); }
    m = PARTS_LAST.exec(text); if (m && knownPart(m[1])) return { brief: { do: "add", in: m[1], at: /last|end/i.test(m[2]) ? "last" : "first", id: it.id } }; m = START_WITH.exec(text); if (m && knownPart(m[1])) return { brief: { do: "add", in: m[1], at: "first", id: it.id } };
    m = JUST.exec(text); const only = m && flat(m[1] ?? m[2]); if (only && only.split(/,| and /).every(piece => knownPart(piece))) return { brief: { do: "just", in: only, id: it.id } };
    m = HATE.exec(text); const gone = m && knownPart(m[1]); if (gone && it.steps.some(step => step.ask === gone.ask)) return it.steps.length > 1 ? about(it, `Should I leave ${gone.label} out of it?`, { about: { kind: "routine_offer", brief: { do: "drop", out: m[1], id: it.id } } }) : about(it, `That is all it tells you. Say “cancel it” to end it, or “add” and something else.`);
    const more = /^(?:and |also |add |with |plus |include |put in |throw in )+(.{3,90}?)(?: (?:too|also|as well|to it))?$|^(.{3,60}?) (?:too|also|as well)$/i.exec(flat(content).replace(/[.?!]+$/, "")), steps = more && !/^(?:good (?:night|morning|evening|afternoon)|thank)/i.test(more[1] ?? more[2]) && stepsIn(more[1] ?? more[2]); if (steps && !older(text, it, here)) return { put: steps, id: it.id };
  } else if (TONGUE.test(text) || STYLE.test(text)) return null;
  if (NAMED.test(text) && !/^call (?:it|that) (?:a|off|quits|even)\b/i.test(text)) return it.kind === "say" ? null : about(it, `A routine has no name of its own. I know it by its time and by what it tells you: say “the ${clock(it.times[0]).replace(":00", "")} one” or “the one with ${it.steps[0].label}”.`);
  if (/^(?:edit|change|modify|adjust) (?:it|that|this)$/i.test(text)) return about(it, editWords(it, now));
  if (/^(?:turn|switch|shut) (?:it|that|this) off$|^(?:turn|switch) off (?:it|that)$/i.test(text)) return it.kind === "say" ? { mend: { action: "off", ids: [it.id] } } : { drop: [it.id] };
  if (/^stop (?:reminding|telling|briefing) me$/i.test(text)) return { drop: [it.id] };
  m = ANOTHER.exec(text); if (m && it.kind === "ask") { const when = whenIn(m.groups.rest), rest = when.rest.replace(/^(?:with|for) /i, ""), steps = rest ? stepsIn(rest) : null; if ((when.part || when.at || when.days) && (!rest || steps)) return making({ ...when, steps: steps ?? null }, now); }
  return older(text, it, here);
}
const editWords = (one, now) => `${stands(one, now)} What should I change? ${one.kind === "say" ? "Say “make it 5pm”, “only on weekdays” or “make it say …”." : "Say “make it 7:30”, “not on weekends”, “add the scores” or “leave out the news”."} “Cancel it” ends it.`;
const minutesIn = words => { const said = flat(words).toLowerCase(); if (!said) return 0; if (said === "half an hour") return 30; const count = /^(?:an|one)/.test(said) ? 1 : /^two/.test(said) ? 2 : Number.parseInt(said, 10); return /hour/.test(said) ? count * 60 : count; };
const closedSay = (one, { reach = "", android = false }) => (one.kind === "say" ? reach || "Reminders appear while Athena is open." : `For this one I have to be open. If I am closed then, I do it when you open me later that day, and a day that has passed is left out.${android ? " With the phone locked it waits until you open me." : " Minimized is enough, but the PC has to be awake."}`);
/** What the older readers make of a sentence, said of that one. */
function older(text, one, { now, routines, was = null }) {
  const after = afterRoutine(text, one, now, { was }); if (after?.action === "drop") return { drop: [one.id] }; if (after) return { command: after };
  const wish = one.kind === "ask" ? parseBriefingAsk(text, now, { routines, routine: one }) : null; if (wish && wish.do !== "make" && wish.do !== "now" && (wish.id === one.id || wish.do !== "what")) return { brief: { ...wish, id: one.id } };
  const mend = parseMendAsk(text, now, { open: [], repeats: routines.filter(r => r.kind === "say"), routine: one, lately: null }); return mend?.ids?.includes(one.id) || mend?.id === one.id ? { mend } : null;
}
/** Asked in a new chat: whether it came, and why not. Only what names it. */
function farReal(text, routines, ctx) {
  const { now } = ctx, half = /\bmorning\b/i.test(text) ? "morning" : /\b(?:evening|tonight|last night)\b/i.test(text) ? "evening" : "";
  if (CLOSED.test(text) && /\b(?:routines?|reminders?)\b/i.test(text)) { const one = routines.find(r => r.kind === (/reminder/i.test(text) ? "say" : "ask")); return one ? { say: closedSay(one, ctx) } : null; }
  const briefs = routines.filter(r => r.kind === "ask"), sure = /\b(?:brief(?:ed|ing)?|routine)\b/i; if (!sure.test(text) || !briefs.length || !(RAN.test(text) || NOT_RUN.test(text))) return null;
  const fit = half ? briefs.filter(r => r.times.some(at => (at < 720) === (half === "morning"))) : briefs; if (!fit.length) return { say: `Nothing that I do by myself comes in the ${half}. These I do:\n\n${rowsOf(briefs, now)}`, listed: briefs.map(r => r.id) };
  const one = [...fit].sort((a, b) => b.steps.length - a.steps.length)[0]; return { say: ranSay(one, now, /yesterday|last/i.test(text)), one };
}
