/**
 * WEATHER-ASK-1: the ordinary ways people ask about the weather.
 *
 * Pure module. The day, the part of the day, the hour and the place are taken
 * out of the sentence first; what is left has to be a known question, or the
 * answer is null and the words go on to the next reader. "Is it clear?" is
 * not about the sky until a day or a place says so.
 */
export const WEEKDAYS = Object.freeze(["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]);
export const PRONOUN = /^(?:it|this|that|them|me|us|you|him|her|life|here|there|everything|things|stuff)$|\b(?:my|our|your|you|i|we|me)\b/i;
export const NOT_A_PLACE = /\b(?:space|solar|bad|severe|extreme|cold|hot|warm|nice|good|crazy|rainy|winter|summer|spring|fall|sales|revenue|budget|earnings|financial|weather|my|your|about|under|over|aurora|the)\b/i;

const LEAD = /^(?:(?:hey |hi |ok |okay )?athena[, ]+)?(?:(?:and|so|also|well|ok|okay)[, ]+)?(?:please )?(?:(?:can|could|would|will) you )?(?:please )?(?:(?:show|tell|give|get|check|look up|pull up)(?: me| us)?(?: up)? )?(?:do you (?:know|think) )?(?:if |whether )?/i;
const TAIL = /(?:,? (?:please|though|do you think|you think|or not|at all|then))+$/i;
const tidy = text => String(text ?? "").trim().replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(/[\s?.!]+$/, "").replace(TAIL, "");
const end = "(?= |,|$)", PART = "(?: (morning|afternoon|evening|night))?";
const DAY = new RegExp(`(?:^| )(?:(?:on|for|this|by|come) )?(next )?(${WEEKDAYS.join("|")})(?:'s)?${PART}${end}`, "i");
const partOf = word => word?.toLowerCase() ?? "";

/** What a sentence says about time, and the sentence without it. */
export function takeTime(text, now = new Date()) {
  let rest = text, when = "", part = "", hour = null, said = false;
  const take = (pattern, act) => { rest = rest.replace(pattern, (...hit) => { said = true; act?.(hit); return " "; }).replace(/\s+/g, " ").trim(); };
  take(DAY, hit => { when = `${hit[1] ? "next " : ""}${hit[2].toLowerCase()}`; part = partOf(hit[3]); });
  if (!when) take(new RegExp(`(?:^| )(?:for |by )?tomorrow(?:'s)?${PART}${end}`, "i"), hit => { when = "tomorrow"; part = partOf(hit[1]); });
  if (!when) take(new RegExp(`(?:^| )(?:(?:for|over|on|this|the|coming|rest of the) )*(?<!next )weekend(?:'s)?${end}`, "i"), () => { when = "weekend"; });
  if (!when) take(new RegExp(`(?:^| )(?:(?:for|over|in|this|next|the|coming|rest of the) )*(?:week(?:'s)?|(?:next|coming) (?:\\d+|few|couple(?: of)?|three|five|seven|ten) days)${end}`, "i"), () => { when = "week"; });
  take(/(?:^| )(?:(?:at|around|by|about|for) )?(?:noon|midday)(?= |,|$)/i, () => { hour = 12; });
  take(/ (?:at|around|by|about) (\d{1,2})(?::(\d{2}))? ?([ap])?\.?(?:m\b\.?)?(?: ?o'clock)?(?= |,|$)/i, hit => {
    const h = Number(hit[1]), m = Number(hit[2] ?? 0), half = hit[3]?.toLowerCase(); if (h < 1 || h > 12 || m > 59) { said = false; rest = "?"; return; }
    // "At 5" is the afternoon; "at 9" is the next one to come.
    const late = half ? half === "p" : h <= 7 || h === 12 || (!when && now.getHours() >= h);
    hour = h % 12 + (late ? 12 : 0) + m / 60;
  });
  take(/(?:^| )(?:(?:for|later|during|over) )?(?:tonight(?:'s)?|this evening|overnight|the night)(?= |,|$)/i, hit => { part = "night"; if (/evening/i.test(hit[0])) part = "evening"; if (hour !== null && hour < 12 && hour >= 5) hour += 12; });
  take(/(?:^| )(?:in )?(this|the) (morning|afternoon|evening)(?= |,|$)/i, hit => {
    part = hit[2].toLowerCase(); if (part === "morning" && hour >= 12) hour -= 12;
    if (hit[1].toLowerCase() === "the" && !when && now.getHours() >= { morning: 11, afternoon: 17, evening: 22 }[part]) when = "tomorrow";
  });
  take(/(?:^| )(?:in (?:the next|an?|\d) (?:few |couple(?: of)? )?(?:hours?)|(?:any ?time )?soon)(?= |,|$)/i, () => { part = "soon"; });
  take(/(?:^| )(?:for |later )?(?:today(?:'s)?|right now|now|currently|at the moment|later(?: on)?)(?= |,|$)/ig);
  if (!/(?:be|play|eat|work)(?:ing)? outside/i.test(rest)) take(/(?:^| )outside(?= |,|$)/i);
  take(/ out$/i);
  // "At 5", said in the evening, is tomorrow's.
  if (hour !== null && !when && !part && Math.floor(hour) < now.getHours()) when = "tomorrow";
  return { rest: rest.replace(/^,|,$/g, "").trim(), when: when || "now", part, hour, said };
}

const FALL = "(rain(?:ing|y|s)?|drizzl(?:e|ing)|showers?|pour(?:ing)?|wet|snow(?:ing|y|s)?|sleet(?:ing)?|flurries|blizzards?|(?:thunder ?)?storm(?:s|ing|y)?|thunder|lightning|hail(?:ing)?)";
const LIKELY = "(?:going to|gonna|supposed to|expected to|meant to|likely to)";
const IT = `(?:will it|it will|it'll|is it ${LIKELY}|it(?:'s| is) ${LIKELY}|does it look like (?:it(?:'s ${LIKELY}|'ll| will| might)|)|could it|might it)`;
const THERE = `(?:is there(?: ${LIKELY} be)?|are there(?: ${LIKELY} be)?|will there be|there(?:'s| is| will be|'ll be)|are we (?:${LIKELY} (?:get|have)|getting|expecting)|will we (?:get|have|see)|any)`;
const ACTIVITY = "(?:walk(?:ing)?(?: (?:the |my |our )?dogs?)?|run(?:ning)?|jog(?:ging)?|hik(?:e|ing)|bik(?:e|ing)(?: ride| riding)?|cycl(?:e|ing)|bbq|barbecue|cookout|grill(?:ing)?|picnic|beach|pool|swim(?:ming)?|fish(?:ing)?|golf(?:ing)?|tennis|garden(?:ing)?|yard ?work|mow(?:ing)?(?: (?:the |my )?(?:lawn|grass|yard))?|wash(?:ing)? (?:the |my )?car|paint(?:ing)? (?:the |my )?(?:house|fence|deck)|(?:dry|hang)(?:ing)? (?:out )?(?:the |my )?(?:laundry|washing|clothes)(?: out)?|(?:be|play|eat|work)(?:ing)? (?:outside|outdoors)|park|zoo|camp(?:ing)?|boat(?:ing)?|sail(?:ing)?)";
const FOR = `(?:to|for) (?:(?:a|an|the|my|our|go|going|to|for|have|do|some|take|play) )*(${ACTIVITY})`;
// AIR-POLLEN-1: the air itself, smoke in it, and pollen.
const AIR = "(?:air quality|air pollution|pollution|aqi|air)(?: index)?", PLANT = "(?:(?:grass|trees?|birch|ragweed|weeds?|olive|alder|mugwort) )?", BE = "(?:be |get |going to |gonna |supposed to |really |very |too |so |that |still |(?:un)?usually )*";
const QUITE = "(?:good|safe|ok|okay|fine|clean|healthy|breathable|bad|poor|unhealthy|unsafe|dangerous|polluted|dirty|hazardous|smoky|smokey|high)", SMOKE = "(?:wild ?fire |forest fire |bush ?fire |fire )?smoke";
/** "What is pollen" asks what the word means; "what's the pollen count" asks for a figure. */
const MEANING = /^what(?!.*\b(?:the|current|local|like|counts?|levels?|forecast|report)\b)/i;
const whole = source => new RegExp(`^(?:${source})$`, "i");
/** [the question, what it is about, does it need a day, hour or place beside it]. */
const CORES = [
  // How much, when it starts, when it stops
  [`how (?:much|many inches of) ${FALL} (?:are we|will we|do we|is it|will it|is there|will there|is|will|can we)(?: (?:going|gonna|supposed|expected|to|get|getting|have|be|expect|fall|we|see))*`, "amount"],
  [`(?:when|what time|how soon) (?:will|is|does|should|'s) (?:it|the) (?:(?:going to|supposed to|gonna|finally) )*(?:stop|quit|finish|done|be done) ${FALL}`, "stop"],
  [`(?:when|what time|how soon) (?:will|is|does|should) (?:the|this) ${FALL} (?:(?:going to|supposed to|gonna|finally|be) )*(?:stop|end|over|let up|pass|clear(?: up)?|gone|ease(?: off| up)?|done)(?:ping|ing)?`, "stop"],
  [`(?:when|what time) (?:will|is) it (?:(?:going to|supposed to|gonna|finally) )*(?:clear up|let up|dry up)`, "stop"],
  [`how (?:long|much longer) (?:will|is) (?:it|the|this) (?:(?:going to|supposed to|gonna|keep) )*${FALL}(?: (?:going to |supposed to )?(?:last|go on|for|keep going|continue))?`, "stop"],
  [`(?:will|is) (?:it|the|this) (?:(?:going to|supposed to|gonna|rain|ever) )*stop(?: ${FALL})?`, "stop", true],
  [`(?:when|what time|how soon)(?:'s| is| will| does| should| are) (?:it|the|there|we) (?:(?:going to|gonna|supposed to|expected to|next|be|get|getting|start|starting|begin|any) )*${FALL}(?: (?:going to|supposed to|next|start|starting|begin|come|coming|arrive|get here|hit|due|expected|again|be))*`, "start"],
  // Will it
  [`(?:is it|it(?:'s| is)) (?:still |already |currently )?${FALL}`, "falling"],
  [`${IT} (?:(?:be|start|begin|to|get|still|really|actually) )*${FALL}(?: (?:much|a lot|again|hard))?`, "rain"],
  [`${THERE} (?:(?:be|any|a|some|more|much|heavy|chance of|bad|big) )*${FALL}(?: (?:coming|expected|forecast|in the forecast|due|on the way|in|around|warnings?))*`, "rain"],
  [`(?:what(?:'s| is| are) )?(?:the |any )?(?:chances?|odds|probability|likelihood) (?:of|for|that|it'll|it will) ?(?:it |it'll |it will |a |any )?${FALL}`, "rain"],
  [`how likely is (?:it (?:to |that it(?:'ll| will)? |it(?:'ll| will) )?)?${FALL}`, "rain"],
  // Warm, cold, frost
  [`how (?:hot|warm) (?:will it|is it|it will|does it|it'll|is it (?:${LIKELY})) ?(?:${LIKELY} )?(?:get|be)`, "high"],
  [`how (?:cold|cool|chilly) (?:will it|is it|it will|does it|it'll|is it (?:${LIKELY})) ?(?:${LIKELY} )?(?:get|be)`, "low"],
  [`(?:what(?:'s| is| will) )?(?:the )?high(?:est)?(?: temp(?:erature)?)?(?: ${LIKELY} be| be)?`, "high", true],
  [`(?:what(?:'s| is| will) )?(?:the )?low(?:est)?(?: temp(?:erature)?)?(?: ${LIKELY} be| be)?`, "low", true],
  [`(?:${IT} (?:(?:be|get|drop|go) )*(?:below )?(?:freez(?:e|ing)|frost|icy)(?: over)?|is it (?:below )?freezing|${THERE} (?:a |any |be )*(?:frost|ice)|(?:should|do) i (?:need to |have to )?(?:cover|bring in) (?:the |my )?plants)`, "freeze"],
  // Wind, damp air, sun
  [`(?:is it|${IT}(?: be| get)?) (?:very |really |too |that )?(?:windy|breezy|gusty)`, "wind"],
  [`(?:how (?:windy|breezy) (?:is it|will it)(?: ${LIKELY})?(?: be| get)?|how (?:strong|fast|bad) (?:is|are|will) the winds?(?: ${LIKELY})?(?: be| get)?|(?:what(?:'s| is| are)|how(?:'s| is| are)) the winds?(?: speed)?(?: like| doing| looking)?|(?:the )?wind (?:speed|forecast|report))`, "wind"],
  [`(?:(?:what(?:'s| is)|how(?:'s| is)) the humidity(?: level| like)?|(?:the )?humidity(?: level)?|how (?:humid|muggy) (?:is it|will it)(?: ${LIKELY})?(?: be| get)?|(?:is it|${IT}(?: be| get)?) (?:very |really |too )?(?:humid|muggy))`, "humidity"],
  [`(?:(?:what(?:'s| is|'ll be| will)|how(?:'s| is|'s)) (?:the |high is the )?(?:uv|u\\.v\\.)(?: index| level| rating| rays)?(?: be| like)?|(?:the )?(?:uv|u\\.v\\.) (?:index|level|forecast)|how (?:strong|high) (?:is|will) the (?:sun|uv)(?: index)?(?: be)?)`, "uv"],
  [`(?:do|should|will) (?:i|we|the kids) (?:need|wear|use|put on|bring|need to wear|need to put on|have to wear) (?:any |some )?(?:sun ?screen|sun ?block|sun ?cream|suncream)(?: on)?`, "sunscreen"],
  // The air: "what is air quality" asks for the meaning, so that needs a day or a place
  [`(?:what(?:'?s| is| are| will)|how(?:'?s| is| are| will)) (?:the )?(?:current |local |outdoor )?(?:air quality|air pollution|aqi)(?: (?:index|level|levels|forecast|report|number|score|like|looking|doing|${LIKELY}|be|get))*`, "air", MEANING],
  [`how(?:'?s| is) the (?:air|pollution)(?: looking| like| doing)?`, "air"],
  [`(?:the )?(?:current |local |outdoor )?(?:air quality|aqi)(?: index| level| levels| forecast| report| number)*`, "air"],
  [`(?:is|will) (?:the ${AIR}|(?:today's )?(?:air quality|aqi)) ${BE}${QUITE}(?: enough)?(?: to breathe)?(?: ${FOR}| (?:to|for) (?:go |going |do )?(?:exercis(?:e|ing)|work(?:ing)? out|sports|kids|the kids))?`, "air"],
  [`is it (?:safe|ok|okay|healthy|bad) to breathe(?: the air)?`, "air", true],
  [`how (?:good|bad|clean|polluted|dirty|unhealthy|safe) (?:is|will) (?:the ${AIR}|air quality)(?: ${LIKELY})?(?: be| get)?`, "air"],
  [`(?:is it|${IT}(?: be| get)?) ${BE}(?:smoky|smokey)`, "smoke", true],
  [`(?:is there|will there be|any) (?:any |a lot of |much |still )*${SMOKE}(?: in the air| around| nearby| coming| expected)*`, "smoke", /^(?!.*(?:fire smoke|in the air))/i],
  [`how(?:'?s| bad is| is| thick is) the ${SMOKE}(?: ${LIKELY})?(?: be| get| looking)?`, "smoke", /^(?!.*fire smoke)/i],
  [`(?:what(?:'?s| is| are| will)|how(?:'?s| is| are| will)) (?:the )?(?:current |local )?${PLANT}(?:pollen|allergy(?= (?:forecast|report|level|index)))(?: (?:count|counts|level|levels|forecast|report|index|like|looking|doing|${LIKELY}|be|get))*`, "pollen", MEANING],
  [`(?:the )?(?:current |local )?${PLANT}(?:pollen|allergy) (?:count|counts|level|levels|forecast|report|index)`, "pollen"],
  [`how (?:high|bad|heavy) (?:is|are|will) (?:the )?${PLANT}pollen(?: counts?| levels?)?(?: ${LIKELY})?(?: be| get)?`, "pollen"],
  [`(?:is|are|will) (?:the |today's )?${PLANT}pollen(?: counts?| levels?)? ${BE}(?:high|bad|heavy|low|up)`, "pollen"],
  [`(?:is|are|will) there (?:be )?(?:a lot of |lots of |much |any |high )*${PLANT}pollen(?: in the air| around| about)?`, "pollen"],
  [`any ${PLANT}pollen(?: in the air| around| about)?`, "pollen", true],
  [`(?:is it|${IT}(?: be)?) (?:a )?(?:bad|high|heavy) (?:pollen|allergy)(?: day)?`, "pollen"],
  [`how bad (?:are|will) (?:the |my )?allergies(?: ${LIKELY})?(?: be| get)?|how are (?:the )?allergies|(?:are|will) (?:the |my )?allergies ${BE}(?:bad|worse|high|acting up)`, "pollen", true],
  // The whole picture
  [`(?:what does it feel like|(?:what(?:'s| is) )?(?:the )?(?:feels[- ]like temperature|wind ?chill|heat index))`, "feels"],
  [`(?:(?:what(?:'s| is) )?(?:the |an )?(?:hourly|hour[- ]by[- ]hour) (?:weather|forecast|temperatures?)|(?:what(?:'s| is) )?(?:the )?(?:weather|forecast) (?:hour[- ]by[- ]hour|by the hour|every hour|hourly))`, "hours"],
  [`(?:when(?:'s| is| would be| will be)|what(?:'s| is| would be| time is)) (?:the |a |it )?(?:best|good|nicest)(?: (time|day|part of the day))? ${FOR}`, "best", true],
  [`(?:(?:is|will|would|it'll|it's) )?(?:(?:it|that|this|today|be|going to|a|the weather) )*(?:(?:good|nice|great|ok|okay|fine|decent) (?:(?:day|weather|night|evening|morning|afternoon)|weather day)|(?:warm|dry|cool) enough|too (?:hot|cold|windy|wet)) ${FOR}`, "nice"],
  [`(?:(?:is|will|would|it'll|it's) )?(?:(?:it|that|this|today|be|a|the weather) )*(?:good|nice|great|ok|okay|fine)(?: time)? ${FOR}`, "nice", true],
  [`(?:is it|${IT}(?: be)?|is the weather(?: ${LIKELY} be)?|will the weather be) (?:a )?(?:nice|good|beautiful|pleasant|lovely|bad|dry|gorgeous|decent)(?: day| weather)?`, "nice", true],
  [`(?:is it|${IT}(?: be)?|will there be) (?:a )?(?:sunny|sun|clear|cloudy|overcast|foggy|fog|gr[ea]y)(?: day| skies)?`, "sky", true],
  [`(?:is it|${IT}(?: be| get)?) (?:very |really |too |that )?(?:hot|warm|cold|cool|chilly)`, "", true],
  [`(?:do i need|should i (?:bring|take|carry|pack)|will i need) (?:an |my )?umbrella`, "umbrella"],
  [`(?:do i need|should i (?:wear|bring|take)|will i need) (?:an? |my )?(?:coat|jacket|sweater|hoodie)|what should (?:i|we|the kids) wear`, "wear", true],
  [`(?:what(?:'s| is|'ll| will)|how(?:'s| is|'ll| will)) (?:the )?(?:current |local )?(?:weather|forecast|temperature|temp)(?: forecast)?(?: (?:going to|gonna|supposed to|be|look|looking|like|doing))*`, ""],
  [`what will it be like`, "", true],
  [`(?:the )?(?:current |local )?(?:weather|forecast|temperature)(?: forecast| report| update)?`, ""],
  [`(?:what(?:'s| is) )?(?:the |a |an )?(?:(?:\\d{1,2}|three|five|seven|ten|fourteen)[- ]day|daily|weekly|extended|long[- ]range) (?:weather )?(?:forecast|weather)(?: report)?`, "week"],
].map(([source, about, needs = false]) => [whole(source), about, needs]);
const PLACE = / (?:in|for|at|near|around) (?:the )?([\p{L}][\p{L}'., -]{1,38})$/iu, FIRST = /^([\p{L}][\p{L}'., -]{1,38}?) (?:weather|forecast)$/iu;
/** Not under the open sky. */
export const INDOORS = /\b(?:freezer|fridge|oven|house|room|car|tires?|tyres?|garage|basement|kitchen|bedroom|bathroom|attic|office|(?:stock )?market|movie|book|song|bible)\b/i;
const NEVER = new RegExp(`${NOT_A_PLACE.source}|\\b(?:an?|hours?|minutes?|days?|season|week|month|year|morning|afternoon|evening|night|event|party|trip|game|wedding|forecast)\\b|${INDOORS.source}|^(?:${ACTIVITY})$`, "i");
const HERE = /^(?:here|there|my area|this area|town|me|us)$/i;
const kindOf = word => (/snow|sleet|flurr|blizz/i.test(word) ? "snow" : /storm|thunder|lightning|hail/i.test(word) ? "storm" : "rain");

/** Which pollen, and whether a yes or a no was asked for. */
function airSaid(about, rest) {
  if (!["air", "smoke", "pollen"].includes(about)) return {};
  const plant = about === "pollen" && /\b(grass|tree|birch|ragweed|weed|olive|alder|mugwort)s? (?=pollen)/i.exec(rest)?.[1].toLowerCase(), asks = /^(?:is|are|will)\b/i.test(rest);
  const way = about === "smoke" || !asks ? "" : /\b(?:good|safe|ok|okay|fine|clean|healthy|breathable)\b/i.test(rest) ? "safe" : /\blow\b/i.test(rest) ? "" : "bad";
  return { ...(way ? { way } : {}), ...(plant ? { plant } : {}) };
}
function coreOf(rest) {
  for (let [pattern, about, needs] of CORES) {
    const hit = pattern.exec(rest); if (!hit) continue;
    const word = hit[1];
    if (needs instanceof RegExp) needs = needs.test(rest);
    return { about, needs, ...airSaid(about, rest), open: /^(?:is there |are there )?any |\b(?:coming|on the way|in the forecast)$/i.test(rest), ...(["rain", "falling", "start", "stop", "amount"].includes(about) ? { fall: kindOf(word ?? "") } : {}), ...(about === "best" ? { day: word?.toLowerCase() === "day" } : {}) };
  }
  return null;
}
/** One weather question, or null. The same shape as every other lookup. */
export function parseWeatherAsk(text, now = new Date()) {
  const ask = tidy(text); if (!ask || ask.length > 140) return null;
  const time = takeTime(ask.replace(LEAD, ""), now);
  let core = coreOf(time.rest), place = "", named = false;
  if (!core) {
    const at = PLACE.exec(time.rest);
    if (at) { place = at[1].trim(); named = true; if (HERE.test(place)) place = ""; else if (PRONOUN.test(place) || NEVER.test(place)) return null; core = coreOf(time.rest.slice(0, at.index).trim()); }
    else if (time.said) { const first = FIRST.exec(time.rest); if (first && !NEVER.test(first[1]) && !PRONOUN.test(first[1])) { place = first[1].trim(); named = true; core = { about: "" }; } }
  }
  if (!core || (core.needs && !time.said && !named)) return null;
  return shaped(core, place, time);
}
function shaped({ about, fall, day, open, way, plant }, place, { when, part, hour }) {
  // "Any storms coming?" looks as far as the forecast goes.
  if (about === "rain" && open && when === "now" && !part && hour === null) when = "week";
  if (about === "week" || (about === "best" && day && when === "now")) when = "week";
  const wear = about === "umbrella" ? "umbrella" : about === "wear";
  return { kind: "weather", place, when, ...(wear ? { wear } : about && about !== "week" ? { about } : {}), ...(fall ? { fall } : {}), ...(way ? { way } : {}), ...(plant ? { plant } : {}), ...(part ? { part } : {}), ...(hour !== null && hour !== undefined ? { hour } : {}) };
}

/** "What about tomorrow?", "and in Boston?" right after a weather question. */
export function followWeather(text, last, now = new Date()) {
  if (last?.kind !== "weather" || last.sun) return null;
  const said = tidy(text).replace(/^(?:hey )?athena[, ]+/i, ""), ask = said.replace(/^(?:(?:and|ok|okay|so|then)[, ]+)+/i, "").replace(/^(?:what|how) about /i, "").replace(/^and /i, "");
  if (!ask || ask.length > 60) return null;
  const time = takeTime(ask, now), { when, part, hour, wear, about, fall, way, plant } = last;
  const kept = { kind: "weather", place: last.place, when, ...(wear ? { wear } : {}), ...(about ? { about } : {}), ...(fall ? { fall } : {}), ...(way ? { way } : {}), ...(plant ? { plant } : {}), ...(part ? { part } : {}), ...(hour !== undefined ? { hour } : {}) };
  if (time.said) { kept.when = time.when; delete kept.part; delete kept.hour; if (time.part) kept.part = time.part; if (time.hour !== null) kept.hour = time.hour; }
  if (!time.rest) return time.said ? kept : null;
  const at = /^(?:in|for|at|near|around) (?:the )?(.{2,40})$/i.exec(time.rest), place = (at?.[1] ?? time.rest).trim();
  // Without "in", only a name written as one, and only after "what about" or "and".
  if (!/^[\p{L}][\p{L}'., -]+$/u.test(place) || PRONOUN.test(place) || NEVER.test(place) || (!at && (!/^\p{Lu}/u.test(place) || said === ask))) return null;
  return { ...kept, place };
}
