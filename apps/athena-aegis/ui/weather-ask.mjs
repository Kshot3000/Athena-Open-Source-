/**
 * WEATHER-ASK-1: the ordinary ways people ask about the weather.
 *
 * Pure module. The day, the part of the day, the hour and the place are taken
 * out of the sentence first; what is left has to be a known question, or the
 * answer is null and the words go on to the next reader. "Is it clear?" is
 * not about the sky until a day or a place says so.
 */
import { kept as keptForm, RegExp } from "./kept-pattern.mjs";
import { OUTING, degreesSaid, weatherAround, weatherOn, weatherPlain } from "./weather-real.mjs";

export const WEEKDAYS = Object.freeze(["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]);
export const PRONOUN = /^(?:it|this|that|them|me|us|you|him|her|life|here|there|everything|things|stuff)$|\b(?:my|our|your|you|i|we|me)\b/i;
export const NOT_A_PLACE = /\b(?:space|solar|bad|severe|extreme|cold|hot|warm|nice|good|crazy|rainy|winter|summer|spring|fall|sales|revenue|budget|earnings|financial|weather|my|your|about|under|over|aurora|the)\b/i;

const LEAD = /^(?:(?:hey |hi |ok |okay )?athena[, ]+)?(?:(?:and|so|also|well|ok|okay)[, ]+)?(?:please )?(?:(?:can|could|would|will) you )?(?:please )?(?:(?:show|tell|give|get|check|look up|pull up)(?: me| us)?(?: up)? )?(?:do you (?:know|think) )?(?:if |whether )?/i;
const TAIL = /(?:,? (?:please|though|do you think|you think|or not|at all|then))+$/i;
const tidy = text => String(text ?? "").trim().replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(/[\s?.!]+$/, "").replace(TAIL, "");
const end = "(?= |,|$)", PART = "(?: (morning|afternoon|evening|night))?";
const DAY = new RegExp(`(?:^| )(?:(?:on|for|this|by|come) )?(next )?(${WEEKDAYS.join("|")})(?:'s)?${PART}${end}`, "i");
const partOf = word => word?.toLowerCase() ?? "";

// WEATHER-ASK-2: a day by its date. "Weather for New Year's Eve" looked for a town of that name.
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const MONTH = MONTHS.map(name => (name === "may" ? name : `${name}|${name.slice(0, 3)}\\.?${name === "september" ? "|sept\\.?" : ""}`)).join("|"), COUNT = { two: 2, three: 3, four: 4, five: 5, six: 6, "a week": 7 };
const HOLIDAYS = [["new year'?s? eve", 12, 31], ["new year'?s?(?: day)?", 1, 1], ["christmas eve", 12, 24], ["christmas(?: day)?", 12, 25], ["halloween", 10, 31], ["(?:the )?(?:4th|fourth) of july|independence day", 7, 4], ["valentine'?s?(?: day)?", 2, 14], ["st\\.? patrick'?s?(?: day)?", 3, 17]]
  .map(([name, month, day]) => [new RegExp(`(?:^| )(?:(?:on|for|this|by|come) )?(?:${name})${PART}${end}`, "i"), month, day]);
const DATE = new RegExp(`(?:^| )(?:(?:on|for|by|this) )?(?:(?:the )?(\\d{1,2})(?:st|nd|rd|th)? of (${MONTH})|(${MONTH}) (?:the )?(\\d{1,2})(?:st|nd|rd|th)?)(?:,? 20\\d\\d)?${PART}${end}`, "i");
const NTH = new RegExp(`(?:^| )(?:on|for) the (\\d{1,2})(?:st|nd|rd|th)${PART}${end}`, "i"), LATER = new RegExp(`(?:^| )(?:(?:on|for) )?(?:(?:the )?(day after tomorrow)|in (two|three|four|five|six|a week|[2-9])(?: days?)?(?: time)?)${end}`, "i");
/** A date as the forecast counts: tomorrow, a weekday, or "january 15" when it lies past the 7 days. */
function dayOf(month, day, now) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), at = year => new Date(year, month - 1, day); let date = at(now.getFullYear()); if (date < today) date = at(now.getFullYear() + 1);
  if (date.getMonth() !== month - 1) return "";
  const away = Math.round((date - today) / 86_400_000); return away === 0 ? "now" : away === 1 ? "tomorrow" : away < 7 ? WEEKDAYS[date.getDay()] : `${MONTHS[month - 1]} ${day}`;
}
/** What a sentence says about time, and the sentence without it. */
export function takeTime(text, now = new Date()) {
  let rest = text, when = "", part = "", hour = null, said = false, out = false, wrong = false;
  const take = (pattern, act) => { rest = rest.replace(pattern, (...hit) => { said = true; act?.(hit); return " "; }).replace(/\s+/g, " ").trim(); };
  const dated = (month, day, word) => { when = dayOf(month, day, now); part = partOf(word); wrong ||= !when; };
  take(DATE, hit => dated(MONTHS.findIndex(name => name.startsWith((hit[2] ?? hit[3]).toLowerCase().slice(0, 3))) + 1, Number(hit[1] ?? hit[4]), hit[5]));
  for (const [pattern, month, day] of HOLIDAYS) if (!when) take(pattern, hit => dated(month, day, hit[1]));
  // "The 2nd" is the next one to come.
  if (!when) take(NTH, hit => { const day = Number(hit[1]); dated((now.getMonth() + (day < now.getDate() ? 1 : 0)) % 12 + 1, day, hit[2]); });
  if (!when) take(LATER, hit => { const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (hit[1] ? 2 : COUNT[hit[2].toLowerCase()] ?? Number(hit[2]))); dated(date.getMonth() + 1, date.getDate()); });
  if (!when) take(DAY, hit => { when = `${hit[1] ? "next " : ""}${hit[2].toLowerCase()}`; part = partOf(hit[3]); });
  if (!when) take(keptForm(`(?:^| )(?:for |by )?tomorrow(?:'s)?${PART}${end}`, "i"), hit => { when = "tomorrow"; part = partOf(hit[1]); });
  if (!when) take(keptForm(`(?:^| )(?:(?:for|over|on|this|the|all|coming|rest of the) )*(?<!next )weekend(?:'s)?${end}`, "i"), () => { when = "weekend"; });
  if (!when) take(keptForm(`(?:^| )(?:(?:for|over|in|of|this|next|the|all|whole|coming|rest of the) )*(?:week(?:'s)?|(?:next|coming) (?:\\d+|few|couple(?: of)?|three|five|seven|ten) days)${end}`, "i"), () => { when = "week"; });
  take(/(?:^| )(?:(?:at|around|by|about|for) )?(?:noon|midday)(?= |,|$)/i, () => { hour = 12; });
  take(/ (?:at|around|by|about) (\d{1,2})(?::(\d{2}))? ?([ap])?\.?(?:m\b\.?)?(?: ?o'clock)?(?= |,|$)/i, hit => {
    const h = Number(hit[1]), m = Number(hit[2] ?? 0), half = hit[3]?.toLowerCase(); if (h < 1 || h > 12 || m > 59) { wrong = true; return; }
    // "At 5" is the afternoon; "at 9" is the next one to come.
    const late = half ? half === "p" : h <= 7 || h === 12 || (!when && now.getHours() >= h);
    hour = h % 12 + (late ? 12 : 0) + m / 60;
  });
  take(/(?:^| )(?:(?:for|later|during|over) )?(?:tonight(?:'s)?|this evening|overnight|the night)(?= |,|$)/i, hit => { part = "night"; if (/evening/i.test(hit[0])) part = "evening"; if (hour !== null && hour < 12 && hour >= 5) hour += 12; });
  take(/(?:^| )(?:in )?(this|the) (morning|afternoon|evening)(?= |,|$)/i, hit => {
    part = hit[2].toLowerCase(); if (part === "morning" && hour >= 12) hour -= 12;
    if (hit[1].toLowerCase() === "the" && !when && now.getHours() >= { morning: 11, afternoon: 17, evening: 22 }[part]) when = "tomorrow";
  });
  take(/(?:^| )in the next hour(?= |,|$)/i, () => { part = "hour"; });
  take(/(?:^| )(?:in (?:the next|an?|\d) (?:few |couple(?: of)? )?(?:hours?)|(?:any ?time )?soon)(?= |,|$)/i, () => { part = "soon"; });
  take(/(?:^| )(?:for |later |all )?(?:today(?:'s)?|right now|now|currently|at the moment|later(?: on)?)(?= |,|$)/ig);
  if (!/(?:be|play|eat|work)(?:ing)? outside/i.test(rest)) take(/(?:^| )outside(?= |,|$)/i, () => { out = true; });
  take(/ out(?: there)?$/i, () => { out = true; });
  // "At 5", said in the evening, is tomorrow's.
  if (hour !== null && !when && !part && Math.floor(hour) < now.getHours()) when = "tomorrow";
  // No such day or hour: "February 30".
  if (wrong) return { rest: "?", when: "now", part: "", hour: null, said: false, out: false };
  return { rest: rest.replace(/^,|,$/g, "").trim(), when: when || "now", part, hour, said, out };
}

const FALL = "(rain(?:ing|y|s)?|drizzl(?:e|ing)|showers?|pour(?:ing)?|wet|snow(?:ing|y|s)?|sleet(?:ing)?|flurries|blizzards?|(?:thunder ?)?storm(?:s|ing|y)?|thunder|lightning|hail(?:ing)?)";
const LIKELY = "(?:going to|gonna|supposed to|expected to|meant to|likely to)";
const IT = `(?:will it|it will|it'll|is it ${LIKELY}|it(?:'s| is) ${LIKELY}|does it look like (?:it(?:'s ${LIKELY}|'ll| will| might)|)|could it|might it)`;
const THERE = `(?:is there(?: ${LIKELY} be)?|are there(?: ${LIKELY} be)?|will there be|there(?:'s| is| will be|'ll be)|are we (?:${LIKELY} (?:get|have)|getting|expecting)|will we (?:get|have|see)|any)`;
const ACTIVITY = "(?:walk(?:ing)?(?: (?:the |my |our )?dogs?)?|run(?:ning)?|jog(?:ging)?|hik(?:e|ing)|bik(?:e|ing)(?: ride| riding)?|cycl(?:e|ing)|bbq|barbecue|cookout|grill(?:ing)?|picnic|beach|pool|swim(?:ming)?|fish(?:ing)?|golf(?:ing)?|tennis|garden(?:ing)?|yard ?work|mow(?:ing)?(?: (?:the |my )?(?:lawn|grass|yard))?|wash(?:ing)? (?:the |my )?car|paint(?:ing)? (?:the |my )?(?:house|fence|deck)|(?:dry|hang)(?:ing)? (?:out )?(?:the |my )?(?:laundry|washing|clothes)(?: out)?|(?:be|play|eat|work)(?:ing)? (?:outside|outdoors)|park|zoo|camp(?:ing)?|(?:a )?(?:camp|bon)fire|(?:star|sky)[- ]?(?:gaz|watch)ing|boat(?:ing)?|sail(?:ing)?)";
const FOR = `(?:to|for) (?:(?:a|an|the|my|our|go|going|to|for|have|do|some|take|play) )*(${ACTIVITY})`;
// AIR-POLLEN-1: the air itself, smoke in it, and pollen.
const AIR = "(?:air quality|air pollution|pollution|aqi|air)(?: index)?", PLANT = "(?:(?:grass|trees?|birch|ragweed|weeds?|olive|alder|mugwort) )?", BE = "(?:be |get |going to |gonna |supposed to |really |very |too |so |that |still |(?:un)?usually )*";
const QUITE = "(?:good|safe|ok|okay|fine|clean|healthy|breathable|bad|poor|unhealthy|unsafe|dangerous|polluted|dirty|hazardous|smoky|smokey|high)", SMOKE = "(?:wild ?fire |forest fire |bush ?fire |fire )?smoke";
/** "What is pollen" asks what the word means; "what's the pollen count" asks for a figure. */
const MEANING = /^what(?!.*\b(?:the|current|local|like|counts?|levels?|forecast|report)\b)/i;
// WEATHER-ASK-2: which day, the next day of a kind, warmer or colder, above and below a number.
const MOST = "(?:hottest|warmest|coldest|coolest|chilliest|wettest|rainiest|snowiest|driest|windiest|sunniest|clearest|brightest)", KIND = "(?:sunny|clear|dry|rainy|wet|snowy)", MORE = "(?:warmer|hotter|colder|cooler|chillier|windier)";
const CHORE = "(?:mow (?:the |my |our )?(?:lawn|grass|yard)|wash (?:the |my |our )?(?:car|truck|windows)|paint (?:the |my |our )?(?:house|fence|deck)|(?:hang|dry) (?:out )?(?:the |my |our )?(?:laundry|washing|clothes)(?: out)?)";
const OUTDO = `(?:${CHORE}|(?:eat|sit|be|play|work)(?: out)? (?:outside|outdoors|on the (?:patio|porch|deck))|(?:have|do|make) (?:a |the )?(?:bbq|barbecue|cookout|picnic|campfire|bonfire|fire)|(?:bbq|barbecue|grill)|go to the (?:beach|pool)|sleep (?:outside|outdoors))`;
const RISE = "(?:warm(?:ing)? up|cool(?:ing)? (?:down|off)|(?:get(?:ting)? |be |turn )?(?:any )?(?:warmer|hotter|colder|cooler))", LIMIT = "(?:-?\\d{1,3}|zero|freezing|minus \\d{1,2})(?: ?(?:degrees|°))?(?: ?(?:fahrenheit|celsius|f|c))?";
const OFFICIAL = "(?:severe |winter )?(?:weather|tornado|hurricane|flood|flash flood|storm|thunderstorm|blizzard|heat|wind|tropical storm)";
const ITEM = "(?:shorts|flip[- ]?flops|sandals|gloves|mittens|a scarf|a (?:warm |winter )?hat|a beanie|(?:rain|snow|winter )?boots|(?:a )?rain ?coat|a rain jacket|(?:sun ?glasses|shades))";
const whole = source => new RegExp(`^(?:${source})$`, "i");
/** [the question, what it is about, does it need a day, hour or place beside it]. */
const CORES = [
  // WEATHER-ASK-2
  [`(?:are there |is there |do we have |will there be |what(?:'s| are) (?=the )|any (?!snow )|show me )?(?:the |any |a |an |active |current )*${OFFICIAL} (?:alerts?|warnings?|watch(?:es)?|advisor(?:y|ies))(?: (?:out|active|in effect|issued|for (?:my|this) area))*`, "alert"],
  [`(?:is there |are there |is |any )(?:a |an |any )*(?:hurricanes?|tornado(?:e?s)?|tropical storms?|cyclones?|typhoons?) (?:coming|on the way|headed (?:this|our|my) way|expected|heading (?:this|our|my) way)`, "alert"],
  [`(?:(?:what|which|when|show me)(?:(?:'s| is| will be| would be)| day(?:'s| is| will be))? )?(?:the )?${MOST} (?:day|night)(?: (?:${LIKELY}|be))*`, "pick", true],
  [`(?:on )?(?:which|what) (?:day|night)(?:'s| is| will| will be| looks?| gets?)(?: ${LIKELY})?(?: be| get)? (?:the )?${MOST}`, "pick"],
  [`(?:(?:what|which|when)(?:'s| is| will be| would be)? |what day(?:'s| is) )?(?:the )?(?:nicest|best|prettiest) day`, "bestday", true],
  [`(?:(?:which|what) day(?:'s| is| looks| would be| will be) |when(?:'s| is| would be) )?(?:the |a )?(?:best|good|nicest|better) day ${FOR}|(?:which|what) day(?:'s| is| looks| would be| will be) (?:the )?(?:best|good|nicest|better) ${FOR}|what(?:'s| is| would be) (?:the |a )(?:best|good) day ${FOR}`, "bestday", new RegExp(`^(?!.*(?:mow|wash|paint|laundry|clothes|picnic|beach|bbq|barbecue|cookout))`, "i")],
  [`(?:when|what day|which day) (?:should|can|could) (?:i|we) ${CHORE}`, "bestday"],
  [`(?:(?:when|what)(?:'s| is| will be)?(?: the| our)? )?next ${KIND} day(?: (?:${LIKELY}|be))*`, "next"],
  [`(?:when|what day|which day|how soon) (?:will|is|does) (?:it|the weather) (?:(?:${LIKELY}|be|get|finally|next) )*${KIND}(?: again)?`, "next"],
  [`(?:when|what day|how soon) (?:will|is|does) the sun (?:(?:${LIKELY}|be|finally) )*(?:com(?:e|ing)(?: back)?(?: out)?|back(?: out)?|shine|shining|out)(?: again)?`, "next"],
  [`(?:when|what day|how soon) (?:will|is|does) (?:it|the weather) (?:(?:${LIKELY}|finally|start to) )*${RISE}(?: again)?`, "turn"],
  [`(?:${IT}|does it|is it) ${RISE}(?: any| at all)?`, "turn", true],
  [`(?:${IT}|is it|is|will|it's)(?: (?:${LIKELY}|be|get|feel|any|much|a lot|even))* ${MORE}(?: than)?`, "than", true],
  [`(?:${IT}|is it|does it|will|is|when (?:will|is|does) it(?: next)?|(?:will|is) the (?:temperature|temp))(?: (?:${LIKELY}|be|get|gets|go|goes|drop|drops|fall|falls|stay|stays|rise|climb|finally|even|up|down|to))* (?:above|over|past|higher than|more than|below|under|lower than|less than) ${LIMIT}`, "limit", /^(?!when|.*(?:degrees|°|freezing|zero|\btemp))/i],
  [`(?:${IT}|does it|when (?:will|is|does) it)(?: (?:${LIKELY}|finally|even|get|up|to))* (?:hit|reach|to) ${LIMIT}`, "limit", /^(?!when|.*(?:degrees|°|freezing|zero))/i],
  [`(?:which|what|how many|on which|on what) days? (?:(?:will|is|does|are|do)(?: it| we| there)?(?: (?:${LIKELY}|be|get|have|getting|any))* )?${FALL}(?: (?:expected|forecast|likely))?`, "days"],
  [`(?:how many|which|what|any) ${KIND} days(?: (?:are|will|do|there|we|be|have|get|coming|expected|${LIKELY}))*`, "days"],
  [`(?:which|what|how many) days (?:will|is|does) it (?:(?:${LIKELY}|be|stay) )*${KIND}`, "days"],
  [`is it dry|(?:is it|${IT}|will the weather)(?: (?:be|stay))+ dry`, "dry", true],
  [`(?:what(?:'s| is) it like|how(?:'s| is) it(?: looking| going to be| look)?|what does it look like|is the sun)`, "", "out"],
  [`(?:what temperature|how many degrees) (?:is it|will it be|is it ${LIKELY} be)|what(?:'s| is) the temp(?:erature)?`, ""], [`(?:the )?temp`, "", "time"],
  [`(rain|snow|storms|showers|thunderstorms)`, "rain", "time"],
  [`(?:hot|cold|warm|chilly)`, "", "time"], [`(?:sunny|cloudy|foggy|overcast)`, "sky", "time"], [`(?:windy|breezy)`, "wind", "time"], [`umbrella`, "umbrella", "time"],
  [`how (?:cloudy|foggy|sunny|overcast|clear) is it`, ""],
  [`how (?:cloudy|foggy|sunny|overcast|clear) (?:is it|will it)(?: ${LIKELY})?(?: be| get)?`, "sky"],
  [`(?:will|is) the (?:sky|skies)(?: ${LIKELY})? (?:be )?(?:clear|cloudy|overcast)|(?:will|is) the sun (?:${LIKELY} )?(?:com(?:e|ing)(?: out)?|be(?: out)?|out|shin(?:e|ing))`, "sky", true],
  [`how (?:long|soon) (?:until|till|'til|before) (?:(?:it|the) )?(?:(?:starts?(?: to)?|begins to|is going to) )*${FALL}(?: (?:starts?|begins?|gets here|arrives|comes))?`, "start"],
  [`(?:gonna|going to|supposed to) ${FALL}`, "rain"],
  [`can (?:i|we|the kids) ${OUTDO}`, "nice", true],
  [`(?:do (?:i|we) (?:need|have) to|should (?:i|we)) water (?:the |my |our )?(?:lawn|garden|yard|grass|flower ?beds?|vegetables|tomatoes|(?:plants|flowers)(?: outside| outdoors)?)`, "water", /\b(?:plants|flowers)$/i],
  [`(?:can|should|do|will|would) (?:i|we|the kids|they) (?:(?:need|wear|bring|take|to|want|have) )*(?:some |my |any )?${ITEM}|is it (?:(?:warm|hot|cold) enough|too (?:cold|hot|warm)) (?:for|to wear) ${ITEM}`, "clothes", /^(?!is it|.*(?:rain ?coat|sun ?glasses))/i],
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
  [`(?:do i need|should i (?:wear|bring|take)|will i need) (?:an? |my )?(?:coat|jacket|sweater|hoodie)`, "clothes", true], [`what should (?:i|we|the kids) wear`, "wear", true],
  [`(?:what(?:'s| is|'ll| will)|how(?:'s| is|'ll| will)) (?:the )?(?:current |local )?(?:weather|forecast|temperature|temp)(?: forecast)?(?: (?:going to|gonna|supposed to|be|look|looking|like|doing))*`, ""],
  [`what will it be like`, "", true],
  [`(?:the )?(?:current |local )?(?:weather|forecast|temperature)(?: forecast| report| update)?`, ""],
  [`(?:what(?:'s| is) )?(?:the |a |an )?(?:(?:\\d{1,2}|three|five|seven|ten|fourteen)[- ]day|daily|weekly|extended|long[- ]range) (?:weather )?(?:forecast|weather)(?: report)?`, "week"],
].map(([source, about, needs = false]) => [whole(source), about, needs]);
const PLACE = / (?:in|for|at|near|around) (?:the )?([\p{L}][\p{L}'., -]{1,38})$/iu, FIRST = /^([\p{L}][\p{L}'., -]{1,38}?) (?:weather|forecast)$/iu;
/** Not under the open sky. */
export const INDOORS = /\b(?:freezer|fridge|oven|house|room|car|tires?|tyres?|garage|basement|kitchen|bedroom|bathroom|attic|office|(?:stock )?market|movie|book|song|bible)\b/i;
const NEVER = new RegExp(`${NOT_A_PLACE.source}|^(?:this|that|these|those) |\\b(?:an?|hours?|minutes?|days?|season|week|month|year|morning|afternoon|evening|night|event|party|trip|game|wedding|forecast)\\b|${INDOORS.source}|^(?:${ACTIVITY})$`, "i");
const HERE = /^(?:here|there|my area|this area|town|me|us)$/i;
const kindOf = word => (/snow|sleet|flurr|blizz/i.test(word) ? "snow" : /storm|thunder|lightning|hail/i.test(word) ? "storm" : "rain");

/** Which pollen, and whether a yes or a no was asked for. */
function airSaid(about, rest) {
  if (!["air", "smoke", "pollen"].includes(about)) return {};
  const plant = about === "pollen" && /\b(grass|tree|birch|ragweed|weed|olive|alder|mugwort)s? (?=pollen)/i.exec(rest)?.[1].toLowerCase(), asks = /^(?:is|are|will)\b/i.test(rest);
  const way = about === "smoke" || !asks ? "" : /\b(?:good|safe|ok|okay|fine|clean|healthy|breathable)\b/i.test(rest) ? "safe" : /\blow\b/i.test(rest) ? "" : "bad";
  return { ...(way ? { way } : {}), ...(plant ? { plant } : {}) };
}
const GLAD = /hot|warm/i, COLD = /cold|cool|chill/i, WANTS = [["warm", GLAD], ["cold", COLD], ["snow", /snow/i], ["wind", /wind/i], ["rain", /rain|wet/i], ["dry", /\b(?:dry|driest)/i], ["sun", /sun|clear|bright/i]];
const wantOf = text => WANTS.find(([, word]) => word.test(text))?.[0] ?? "";
/** WEATHER-ASK-2: the kind of day, the number or the piece of clothing in the question. */
function askedOf(about, rest) {
  if (["pick", "next", "turn", "than", "days"].includes(about)) { const want = about === "days" && kindOf(rest) === "storm" && /storm|thunder|lightning|hail/i.test(rest) ? "storm" : wantOf(rest) || (about === "days" ? "rain" : "sun"); return { want, ...(about === "pick" && /\bnight\b/i.test(rest) ? { night: true } : {}) }; }
  if (about === "dry") return { about: "days", want: "dry", yes: true };
  if (about === "clothes") return { item: /short|flop|sandal/i.test(rest) ? "light" : /glasses|shades/i.test(rest) ? "sun" : /rain/i.test(rest) ? "rain" : /boots/i.test(rest) ? "boots" : /jacket|coat|sweater|hoodie/i.test(rest) ? "jacket" : "warm" };
  if (about !== "limit") return {};
  const hit = /(freezing|zero|(minus )?-?\d{1,3})(?: ?(?:degrees|°))?(?: ?(fahrenheit|celsius|f|c))?$/i.exec(rest), low = /\b(?:below|under|lower|less|drops?|falls?|down)\b/i.test(rest), word = hit[1].toLowerCase();
  const limit = word === "freezing" || word === "zero" ? 0 : Number(hit[1].replace(/^minus /i, "-"));
  return { way: low ? "under" : "over", limit, ...(/\b(?:hit|reach|to) (?=[-\dzfm])/i.test(rest) ? { even: true } : {}), ...(word === "freezing" ? { unit: "c" } : hit[3] ? { unit: hit[3][0].toLowerCase() } : {}), ...(/^is it(?! (?:going|gonna|supposed|expected|meant|likely))/i.test(rest) ? { still: true } : {}), ...(/^when/i.test(rest) ? { first: true } : {}) };
}
function coreOf(rest) {
  for (let [pattern, about, needs] of CORES) {
    const hit = pattern.exec(rest); if (!hit) continue;
    const word = hit[1];
    if (needs instanceof RegExp) needs = needs.test(rest);
    if (about === "bestday") return { about: "best", needs, day: true };
    return { about, ...askedOf(about, rest), needs, ...airSaid(about, rest), open: /^(?:is there |are there )?any |\b(?:coming|on the way|in the forecast)$/i.test(rest), ...(["rain", "falling", "start", "stop", "amount"].includes(about) ? { fall: kindOf(word ?? "") } : {}), ...(about === "best" ? { day: word?.toLowerCase() === "day" } : {}) };
  }
  return null;
}
/** One weather question, or null. The same shape as every other lookup. */
export function parseWeatherAsk(text, now = new Date()) {
  const [ask, degrees] = degreesSaid(tidy(text)), got = readAsk(ask, now) ?? readReal(ask, now);
  return got && degrees ? { ...got, degrees } : got;
}
/** Hot, cold, dry and nice are also said of soup and paint. */
const EITHER = /^(?:will|is) it (?:(?:be|get|stay|going to|gonna) )*(?:hot|cold|warm|cool|chilly|dry|nice|good|clear|ok|okay|freez\w*|too \w+)(?: enough)?\b/i;
/** WEATHER-REAL-1: the same question as it is put in real life. `near` is true right after a weather answer. */
function readReal(ask, now, near = false) {
  const said = ask.replace(LEAD, ""), plain = weatherPlain(said, near || takeTime(said, now).said);
  if (plain) { const got = readAsk(plain, now) ?? (takeTime(plain, now).said ? null : readAsk(`${plain} today`, now)); if (got) return got; }
  const split = weatherAround(ask); if (!split) return null;
  const words = weatherPlain(split.ask, near || OUTING.test(split.around)) || split.ask, told = takeTime(split.around, now), own = takeTime(words, now).said;
  if (EITHER.test(split.ask) && !OUTING.test(split.around)) return null;
  const got = readAsk(words, now) ?? (told.said || split.place ? readAsk(`${words} today`, now) : null); if (!got) return null;
  return { ...got, ...(!own && told.said ? timeOf(told) : {}), ...(own && told.hour !== null && got.hour === undefined && !got.part && !["week", "weekend"].includes(got.when) ? { hour: told.hour } : {}), ...(!got.place && !got.other && split.place ? { place: split.place } : {}) };
}
const timeOf = ({ when, part, hour }) => ({ when, ...(part ? { part } : {}), ...(hour !== null && hour !== undefined ? { hour } : {}) });
function readAsk(ask, now) {
  if (!ask || ask.length > 140) return null;
  const said = ask.replace(LEAD, ""), two = betweenDays(said);
  if (two) return two;
  const time = takeTime(said, now), pair = twoPlaces(time);
  if (pair) return pair;
  if (!time.part && /^(?:(?:is it|will it be|would it be) )?(?:a )?(?:good|nice|great|decent|perfect) night (?:to|for) /i.test(time.rest)) time.part = "night";
  let core = coreOf(time.rest), place = "", named = false;
  if (!core) {
    const at = PLACE.exec(time.rest);
    if (at) { place = at[1].trim(); named = true; if (HERE.test(place)) place = ""; else if (PRONOUN.test(place) || NEVER.test(place)) return null; core = coreOf(time.rest.slice(0, at.index).trim()); }
    else if (time.said) { const first = FIRST.exec(time.rest); if (first && !NEVER.test(first[1]) && !PRONOUN.test(first[1])) { place = first[1].trim(); named = true; core = { about: "" }; } }
  }
  if (!core || (core.needs === "out" ? !time.out : core.needs === "time" ? !time.said : core.needs && !time.said && !named)) return null;
  // "Weather in Boston and New York": two towns, unless the name itself has an "and".
  const [, one, other] = / and /i.test(place) && !JOINED.test(place) ? /^(.{2,}?),? and (?:in )?(.{2,})$/i.exec(place) ?? [] : [];
  if (other) return [one, other].every(isPlace) && !["air", "smoke", "pollen", "alert"].includes(core.about) ? { ...shaped(core, one, time), other } : null;
  return shaped(core, place, time);
}
const JOINED = /\b(?:trinidad|bosnia|antigua|kitts|vincent|turks|tom[eé]|newfoundland|tyne|brighton|wallis|heard|jan mayen) and /i;
/** "Denver and the news" is two questions, not a town. */
export const NOT_A_TOWN = /\b(?:news|scores?|traffic|stocks?|market|time|games?|music|email|calendar|today|tomorrow|now|cats?|dogs?|men|women)\b/i;
const isPlace = name => /^[\p{L}][\p{L}'., -]{1,38}$/u.test(name) && !PRONOUN.test(name) && !NEVER.test(name) && !NOT_A_TOWN.test(name) && !HERE.test(name);
const PAIRS = [
  /^(?:compare|(?:what(?:'s| is) )?the difference (?:in|between)) (?:the )?(?:weather|forecast|temperatures?)(?: (?:in|for|of|between))? (?<a>.+?),? (?:and|to|with|vs\.?|versus|or) (?:in )?(?<b>.+)$/iu,
  new RegExp(`^(?:is it|${IT}|which (?:city |town |one )?(?:is|will be)|where (?:is it|will it be)|where's it)(?: (?:be|get|going to be|${LIKELY}))* (?<want>${MORE})(?: today)?,? (?:in )?(?<a>.+?),? (?:or|than) (?:in )?(?:it is in )?(?<b>.+)$`, "iu"),
];
/** "Is it warmer in Dallas or Phoenix?" */
function twoPlaces(time) {
  for (const pattern of PAIRS) {
    const { a, b, want = "" } = pattern.exec(time.rest)?.groups ?? {}; if (!a || !isPlace(a) || !isPlace(b)) continue;
    return { kind: "weather", place: a, other: b, when: time.when, ...(want ? { want: wantOf(want) } : {}), ...(time.part ? { part: time.part } : {}), ...(time.hour !== null ? { hour: time.hour } : {}) };
  }
  return null;
}
const TWO = `(?:on )?(${WEEKDAYS.join("|")}|today|tomorrow) or (?:on )?(${WEEKDAYS.join("|")}|today|tomorrow)`, BETTER = `(?:be )?(?:the )?(?:better|best|nicer|nicest|${MORE}|drier|sunnier)(?: day)?(?: (?:weather|${FOR}))?(?: in (.{2,40}))?`;
/** "Which day is better, Saturday or Sunday?" */
const BETWEEN = [whole(`(?:which(?: day)?|what day|when) (?:is|will|looks|would) ${BETTER}[,:]? ${TWO}`), whole(`(?:is|will) ${TWO} (?:(?:${LIKELY}) )?${BETTER}`)];
function betweenDays(text) {
  for (const [i, pattern] of BETWEEN.entries()) {
    const hit = pattern.exec(text); if (!hit) continue;
    const [days, place = ""] = i ? [[hit[1], hit[2]], hit[4]] : [[hit[3], hit[4]], hit[2]]; if (place && !isPlace(place)) return null;
    const want = /drier/i.test(text) ? "dry" : /sunnier/i.test(text) ? "sun" : /(?:warm|hott|cold|cool|chilli|windi)er/i.test(text) ? wantOf(text) : "";
    return { kind: "weather", place, when: "week", about: "between", days: days.map(day => day.toLowerCase().replace("today", "now")), ...(want ? { want } : {}) };
  }
  return null;
}
/** What a question holds besides the day, the hour and the place. */
const MORE_SAID = ["wear", "about", "fall", "way", "plant", "want", "night", "yes", "item", "limit", "unit", "even", "degrees"];
function shaped({ about, fall, day, open, way, plant, ...more }, place, { when, part, hour }) {
  // "Will it warm up on Friday" is Friday beside today; "cool down tonight" is tonight's low.
  if (about === "turn" && when !== "now" && when !== "week") about = "than";
  else if (about === "turn" && part) { about = more.want === "warm" ? "high" : "low"; delete more.want; }
  if (about === "than" && when === "week") about = "turn";
  // Frost has an answer of its own, with the ground in it.
  if (about === "limit" && way === "under" && more.unit === "c" && more.limit === 0 && !more.still) { about = "freeze"; way = undefined; for (const key of ["limit", "unit", "even", "first"]) delete more[key]; }
  // Yesterday is not in the forecast, so "is it colder" has nothing beside it.
  if (about === "than" && when === "now") return null;
  if ((about === "pick" || about === "days" && !more.yes) && when === "now" || about === "next" || about === "turn" || more.first && when === "now") when = "week";
  // "Any storms coming?" looks as far as the forecast goes.
  if (about === "rain" && open && when === "now" && !part && hour === null) when = "week";
  if (about === "week" || (about === "best" && day && when === "now")) when = "week";
  const wear = about === "umbrella" ? "umbrella" : about === "wear";
  return { kind: "weather", place, when, ...(wear ? { wear } : about && about !== "week" ? { about } : {}), ...(fall ? { fall } : {}), ...(way ? { way } : {}), ...(plant ? { plant } : {}), ...Object.fromEntries(MORE_SAID.filter(key => more[key] !== undefined).map(key => [key, more[key]])), ...(more.still && when === "now" && !part && hour === null ? { still: true } : {}), ...(part ? { part } : {}), ...(hour !== null && hour !== undefined ? { hour } : {}) };
}

/** The question before this one, for "which day is better". */
const before = new WeakMap(), ONE_DAY = /^(?:now|tomorrow|[a-z]+day)$/;
/** These are about now, or about all the days, whatever was asked before. */
const OWN_TIME = ["stop", "falling", "next", "turn", "pick", "alert", "best", "feels", "than", "between", "limit"];
/** "In the evening", right after an answer about Saturday, is Saturday's. */
const sameDay = (text, time, last) => ["now", "tomorrow"].includes(time.when) && (["morning", "afternoon", "evening", "night"].includes(time.part) || !time.part && time.hour !== null) && ONE_DAY.test(last.when) && last.when !== "now" && !/\b(?:to(?:day|night|morrow)|this|now|later)\b/i.test(text);
/** WEATHER-REAL-1: "do I need a jacket" after "weather in Boston tomorrow" is about Boston, tomorrow. */
export function weatherStays(text, asked, last, now = new Date()) {
  if (asked?.kind !== "weather" || last?.kind !== "weather" || asked === last || before.has(asked)) return asked;
  const got = { ...asked }, about = asked.about || asked.wear, time = takeTime(tidy(text), now), whole = Boolean(asked.place || asked.other), isNow = /\bis it\b(?! (?:going|gonna|supposed|likely|expected))/i.test(text);
  if (about && !got.place && !got.other && !/\b(?:here|home)\b/i.test(text)) got.place = last.place;
  if (about && !whole && !isNow && !time.said && !time.out && !got.sun && !last.sun && got.when === "now" && !OWN_TIME.includes(got.about) && !(last.when === "week" && got.about === "clothes")) Object.assign(got, timeOf(last));
  if (about && !whole && !got.sun && sameDay(text, time, last)) got.when = last.when;
  if (last.degrees && !got.degrees) got.degrees = last.degrees;
  before.set(got, last); return got;
}
/** "What time?", "how much?", "which day is better?": the question before, with what changed. */
function goesOn(on, last) {
  const got = { ...last, ...on };
  for (const key of Object.keys(got)) if (got[key] === undefined) delete got[key];
  if (on.about) for (const key of ["wear", "item", "want", "yes", "way"]) delete got[key];
  if (on.most) { for (const key of ["most", "yes", "part", "hour"]) delete got[key]; return { ...got, about: "pick", want: wantOf(on.most), when: "week" }; }
  if (on.here) return { kind: "weather", place: "", other: last.place, when: last.when, want: on.want };
  if (on.towns) { let first = before.get(last); while (first && first.place === last.place) first = before.get(first); return first ? { kind: "weather", place: first.place, other: last.place, when: last.when, want: on.want, ...(last.degrees ? { degrees: last.degrees } : {}) } : null; }
  if (on.better === undefined) return got;
  let first = before.get(last); while (first && first.when === last.when) first = before.get(first);
  const days = [first?.when ?? "", last.when]; if (!days.every(day => ONE_DAY.test(day)) || days[0] === days[1]) return null;
  return { kind: "weather", place: last.place, when: "week", about: "between", days, ...(on.better ? { want: on.better } : {}), ...(last.degrees ? { degrees: last.degrees } : {}) };
}
/** "What about tomorrow?", "and in Boston?" right after a weather question. */
export function followWeather(text, last, now = new Date()) {
  if (last?.kind !== "weather" || last.sun) return null;
  const said = tidy(text).replace(/^(?:hey )?athena[, ]+/i, "").replace(/^(?:(?:and|ok|okay|so|then|but)[, ]+)+/i, ""), ask = said.replace(/^(?:what|how) about /i, ""), on = said.length <= 60 ? weatherOn(ask, last) : null;
  let got = on ? goesOn(on, last) : followDay(text, last, now);
  if (!got && !on) {
    const plain = weatherPlain(ask, true); got = plain ? followDay(plain, last, now) : null;
    if (!got && ask.length <= 90) { const near = readAsk(plain || ask, now) ?? (/^what is [a-z ]+$/i.test(ask) ? null : readAsk(`${plain || ask} today`, now)) ?? readReal(ask, now, true); got = near && (near.about || near.wear) ? weatherStays(ask, near, last, now) : null; }
  }
  if (got) before.set(got, last); return got;
}
/** "And london", in small letters: a town that a time zone is called after. */
let towns; const wellKnown = name => (towns ??= new Set(Intl.supportedValuesOf("timeZone").map(zone => zone.split("/").at(-1).replaceAll("_", " ").toLowerCase()).concat("boston", "miami", "seattle", "houston", "dallas", "atlanta", "austin", "san francisco", "las vegas", "orlando", "philadelphia", "washington", "barcelona", "munich", "milan", "venice", "florence", "nice", "osaka", "kyoto", "delhi", "mumbai"))).has(name.toLowerCase());
function followDay(text, last, now) {
  const said = tidy(text).replace(/^(?:hey )?athena[, ]+/i, ""), ask = said.replace(/^(?:(?:and|ok|okay|so|then)[, ]+)+/i, "").replace(/^(?:what|how) about /i, "").replace(/^and /i, "");
  if (!ask || ask.length > 60) return null;
  const time = takeTime(ask, now), { when, part, hour } = last;
  const kept = { kind: "weather", place: last.place, when, ...Object.fromEntries(MORE_SAID.filter(key => last[key] !== undefined).map(key => [key, last[key]])), ...(last.other ? { other: last.other } : {}), ...(last.days ? { days: last.days } : {}), ...(part ? { part } : {}), ...(hour !== undefined ? { hour } : {}) };
  if (time.said) {
    // "Which day" has had its answer: another day is asked about for itself.
    if (["between", "pick", "next", "turn", "days"].includes(kept.about) && !kept.yes && !["week", "weekend"].includes(time.when) || kept.about === "between") for (const key of ["about", "want", "night", "yes", "days"]) delete kept[key];
    if (kept.about === "than" && time.when === "now") return null;
    kept.when = sameDay(text, time, last) ? last.when : time.when; delete kept.part; delete kept.hour; if (time.part) kept.part = time.part; if (time.hour !== null) kept.hour = time.hour; }
  if (!time.rest) return time.said ? kept : null;
  const at = /^(?:in|for|at|near|around) (?:the )?(.{2,40})$/i.exec(time.rest), place = (at?.[1] ?? time.rest).trim();
  // Without "in", only a name written as one, and only after "what about" or "and".
  if (!/^[\p{L}][\p{L}'., -]+$/u.test(place) || PRONOUN.test(place) || NEVER.test(place) || (!at && (!/^\p{Lu}/u.test(place) && !wellKnown(place) || said === ask))) return null;
  delete kept.other; if (last.other) delete kept.want;
  return { ...kept, place };
}
