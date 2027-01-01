/**
 * STATION-PASS-1: "when can I see the space station".
 *
 * She said she couldn't work that out and named a page on the web, though the
 * station's orbit was in the app all along, for the World globe. Here the
 * question is only read, and light enough to be read at the start; the passes
 * are worked out in station-pass.mjs when they are asked for.
 *
 * Pure: no DOM, no network, no model. Facts about the station ("who is on
 * it", "when was it built") are not for this reader and go on to her.
 */
import { WEEKDAYS, takeTime } from "./weather-ask.mjs";

const ISS = "(?:the )?(?:i\\.?s\\.?s\\.?|(?:international )?space ?station)(?:'s)?";
const SEE = "(?:see|spot|watch|catch|view|find|look (?:for|at|out for)|get a (?:look at|glimpse of)|photograph|take a (?:picture|photo) of)";
const GO = "(?:pass(?:es|ing)?|fl(?:y|ies|ying)|com(?:e|es|ing)|go(?:es|ing)?|cross(?:es|ing)?|be|visible|appears?|show(?:s|ing)? up|overhead)";
const WHERE = "(?:(?:right |directly )?(?:over(?:head)?|above|by|past|across|out|up|visible|around|back|through)|(?:me|us|here|(?:my|our) (?:\\w+ )?(?:house|home|place|town|city|area|backyard|yard|street|location|neighbou?rhood|head)|(?:in |across )?(?:the|my|our) (?:night )?sky))";
const WHEN = "(?:when(?:'s|s| is| will| does| can| could| should| do| exactly)?|(?:at )?what (?:time|times|day|night)(?:'s|s| is| will| does| can| could| should| do| are)?|how (?:long|soon|many (?:hours|days|minutes))(?: is it)?(?: until| till| before| can| will| is| does)?)";
const PASS = "(?:visible )?(?:pass(?:es)?(?: overs?)?|pass(?:ing)?(?: |-)?(?:over)?(?: times?)?|fly ?-?(?:over|by|past)s?|flyovers?|sightings?(?: times| opportunit(?:y|ies))?|view(?:ing)?(?: times?)?|transits?|times|schedule|appearances?)";
const NEXT = "(?:next|upcoming|first|best|visible|good|another|any|a|an|the|tonight's)";
const whole = source => new RegExp(`^(?:${source})$`, "i");
const ASKS = [
  // "when can I see it", "how do I find it", "can I see it with the naked eye"
  whole(`(?:${WHEN}|how|where|where in the (?:night )?sky|which (?:way|direction))(?: (?:do|can|could|will|would|should|to|might))?(?: (?:i|we|you|one|people))?(?: (?:be able to|go (?:out(?:side)? )?(?:to|and)|have to|need to|next))*(?: (?:get to|look to))? ?${SEE} ${ISS}(?: next| ${WHERE})*`),
  whole(`(?:can|could|will|would|do|did|is it possible to)(?: (?:i|we|you))?(?: (?:be able to|get to|still|ever|actually|possibly|miss|just))* (?:${SEE}|miss) ${ISS}(?: ${WHERE})*`),
  whole(`did (?:i|we) (?:just )?miss ${ISS}(?: ${WHERE})*`),
  // "when does it fly over", "is it above me"
  whole(`(?:${WHEN}|when|what time)(?: (?:does|will|is))? ${ISS}(?: (?:going to|gonna|next|will|due to|due|supposed to|scheduled to|is|does))* ${GO}(?: (?:visible|next|again|${WHERE}))*`),
  whole(`where(?: in the (?:night )?sky)? (?:is|will) ${ISS} (?:be )?visible`),
  whole(`(?:is|will|does|was) ${ISS}(?: (?:going to|gonna|be|currently|still|ever))*(?: ${GO})?(?: (?:visible|${WHERE}))+`),
  // "the next pass", "ISS flyover times"
  whole(`(?:(?:${WHEN}|what|which|list|give me|tell me|show me|are|is|will there be|get|find)(?: (?:is|are|me))?(?: there)?(?: (?:going to be|the|some|all))*)?(?: ?${NEXT})* ?${ISS} ${PASS}(?: (?:${WHERE}|near me|for me|for my (?:area|location|town|city|place)))*`),
  whole(`(?:(?:${WHEN}|what)(?: (?:is|are|will))?)?(?: ?(?:the|my))* ?(?:next|best|first|next good|next best) (?:time|chance|opportunity|night|day)s?(?: of (?:day|night))?(?: (?:that|when))?(?: (?:(?:i|we|you) (?:can|could|will)|(?:i|we) (?:will )?(?:be able to)|to|for))?(?: (?:${SEE}|seeing|spotting|watching))? ${ISS}(?: (?:will|is|does|going to))*(?: ${GO})?(?: (?:visible|${WHERE}))*`),
  whole(`show me when ${ISS} (?:is |will )?${GO}(?: ${WHERE})*`),
];
/** Nothing more than its name, which needs a night beside it: "space station tonight". */
const BARE = whole(`(?:(?:${WHEN}|what time is|when is) )?${ISS}`);
const REMIND = whole(`(?:(?:(?:can|could|will|would) you )?(?:please )?(?:remind|tell|alert|notify|warn|ping) (?:me|us)|let (?:me|us) know|(?:set|make|give me|create)(?: me)? (?:a|an) (?:reminder|alert|alarm|notification)(?: for me)?)(?: (?:to (?:go (?:out(?:side)?|and) (?:and |to )?)?${SEE}|when|the next time|next time|before|whenever|if|for(?: when)?|about|of|${NEXT}|(?:a few|\\d+|five|ten|fifteen|twenty) min(?:ute)?s before))* ${ISS}(?: (?:is|will|be|going to|${NEXT}))*(?: (?:${GO}|${PASS}))?(?: ${WHERE})*`);
const ALSO = /,? (?:and|then|and then) (?:please )?(?:(?:remind|tell|alert|notify) me|set (?:me )?(?:a|an) (?:reminder|alarm|alert)(?: for (?:me|it|that))?)(?: (?:of|about|for) (?:it|that))?(?: (?:about |around )?(?:(?:a few|\d+|five|ten|fifteen|twenty|thirty)(?: |-)?min(?:ute)?s?|shortly|just|right) (?:before|earlier|ahead)(?: (?:it|that|then))?| (?:before|beforehand|when it comes|then|so i don'?t (?:miss|forget) (?:it|that)))*$/i;
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|also|well)[, ]+)*(?:athena[,:]? )?(?:(?:can|could|would|will) you (?=tell|check|look|find|say|work|figure|show))?(?:please )?(?:(?:tell me|check|look up|find out|work out|figure out|do you know|say|i wonder|i'?(?:d| would) like to know|i want to know)(?: if| whether)? )?/i;
const TAIL = /(?:,? (?:please|for me|do you think|you think|exactly|from (?:here|my (?:house|home|place|backyard|yard|garden|window|location|balcony|porch))|around here|near here|near me|here|where i (?:am|live)|outside|with (?:my|the) (?:own |naked |bare )?eyes?|without (?:a telescope|binoculars)|from (?:earth|the ground)))+$/i;
// "the sky", "my house" and "me" are no towns.
const TOWN = / (?:in|from|over|near|above|at|for|around|outside) ((?!(?:the|my|our|me|us|here|it|this|that|a|an|your)\b)\p{L}[\p{L}.' -]{1,38}(?:, ?\p{L}[\p{L}.' -]{1,30})?)$/iu;
const MINUTES = { "a few": 5, five: 5, ten: 10, fifteen: 15, twenty: 20, thirty: 30 };

/** How many minutes before, where the sentence says so. */
function before(text) { const said = /\b(a few|\d+|five|ten|fifteen|twenty|thirty)(?: |-)?min(?:ute)?s?\b/i.exec(text)?.[1]?.toLowerCase(), n = said && (MINUTES[said] ?? Number(said)); return n && n <= 120 ? { ahead: n } : {}; }
/** Days from today, or a span of them: { days, span }. Null when no such day is near. */
function daysOf(when, now) {
  if (when === "now") return { days: 0 }; if (when === "tomorrow") return { days: 1 };
  if (when === "week") return { days: 0, span: 7 };
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), week = WEEKDAYS.indexOf(when.replace(/^next /, ""));
  if (when === "weekend") { const away = (6 - now.getDay() + 7) % 7; return now.getDay() === 0 ? { days: 0 } : { days: away, span: 2 }; }
  if (week >= 0) { const away = (week - now.getDay() + 7) % 7; return { days: when.startsWith("next ") && away < 3 ? away + 7 : away }; }
  const [, month, day] = /^([a-z]+) (\d+)$/i.exec(when) ?? []; if (!day) return null;
  const at = new Date(`${month} ${day}, ${now.getFullYear()}`); if (at < today) at.setFullYear(at.getFullYear() + 1);
  const days = Math.round((at - today) / 86_400_000); return Number.isFinite(days) ? { days } : null;
}
const plain = content => String(content ?? "").trim().replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(/[\s?.!]+$/, "");

/**
 * A question about seeing the space station, or the sentence after one.
 * @param last the request that was answered just before, when it was one, with `at`, the start of the pass she told
 * @returns {{ask:"station", days?:number, span?:number, part?:string, now?:true, town?:string, after?:number, at?:number, about?:string, remind?:true, ahead?:number}|null}
 *   without `days` the next passes are meant, whenever they are
 */
export function parseStationAsk(content, { now = new Date(), last = null } = {}) {
  const raw = plain(content); if (!raw || raw.length > 160 || /[\n\r]/.test(String(content).trim())) return null;
  const before_ = last?.ask === "station" ? last : null; if (!before_ && !/\b(?:i\.?s\.?s|space ?station)/i.test(raw)) return null;
  let text = raw.replace(LEAD, ""), remind = false, ahead = {};
  if (ALSO.test(text) && /\b(?:i\.?s\.?s|space ?station)/i.test(text.replace(ALSO, ""))) { ahead = before(ALSO.exec(text)[0]); text = text.replace(ALSO, ""); remind = true; }
  text = text.replace(TAIL, "");
  const read = words => {
    const took = takeTime(words, now), named = took.said || took.out, rest = `${took.rest}`.replace(/ (?:at )?(?:night|this evening)$/i, "").replace(TAIL, "").replace(/\s+/g, " ").trim(), when = daysOf(took.when, now); if (!when) return null;
    const right = /\b(?:right now|now|currently|at the moment)\b/i.test(words), day = took.when !== "now" || /\b(?:tonight|this evening|overnight|today|this morning)\b/i.test(words);
    return { rest, named, time: { ...(day || when.span ? when : {}), ...(/^(?:morning|evening)$/.test(took.part) ? { part: took.part } : {}), ...(right && !day ? { now: true } : {}) } };
  };
  const known = ({ rest, named, time }) => {
    if (REMIND.test(rest)) return { ask: "station", ...time, remind: true, ...before(rest) };
    if (ASKS.some(form => form.test(rest)) || BARE.test(rest) && named) return { ask: "station", ...time, ...(/^(?:is|was) .*(?:above|over|overhead|up|visible)/i.test(rest) && !("days" in time) ? { now: true } : {}), ...(remind ? { remind: true, ...ahead } : {}) };
    return null;
  };
  const first = read(text), hit = first && known(first); if (hit) return hit;
  // A town may stand before the day or after it.
  for (const words of [first?.rest, text]) {
    const town = words && TOWN.exec(words); if (!town) continue;
    // "Pass over Fresno" is "pass over" without it, "in Denver" is nothing.
    for (const way of ["", / over $/.test(words.slice(0, town.index) + town[0].slice(0, 6)) ? " over" : " above"]) {
      const other = read(words.slice(0, town.index) + way), found = other && known({ rest: other.rest, named: other.named || first.named, time: { ...first.time, ...other.time } });
      if (found) return { ...found, town: town[1].trim() };
    }
  }
  return before_ ? follow(raw, before_, now, read) : null;
}

const IT = "(?:it|that|this|the next one|that one|this one|the pass)", SO = "(?:(?:and|so|but|ok|okay|cool|great|nice|well|thanks|thank you)[, ]+)*";
const after = source => new RegExp(`^${SO}(?:${source})$`, "i");
const MORE = after(`(?:(?:what|how) about |when(?:'s| is) )?(?:the )?(?:next one|one after(?: (?:that|this|it))?|(?:one |time )?after (?:that|this)(?: one)?|next (?:time|pass)(?: after that)?|following one)|(?:are there |is there )?(?:any )?(?:others|more|another one|other (?:times|ones|passes))(?: after that)?|(?:and )?(?:then|after that)|when (?:does|will|is) it (?:come|pass|fly|be)(?: over| by| back| visible)? (?:again|next|after that)`);
const LOOK = after(`where (?:do|should|can|will) (?:i|we) (?:look|see ${IT}|find ${IT}|spot ${IT})(?: (?:for|at) ${IT})?|(?:which|what) (?:way|direction|part of the sky)(?: (?:do|should) (?:i|we) (?:look|face)| (?:is|will) (?:it|that)(?: be| come from)?)?|where(?: (?:will|is|does) ${IT}(?: (?:be|come from|start|go|appear))?| exactly| in the sky)?|(?:where|how) (?:does|will) it (?:come from|go|move|start)|how (?:do|can|will|would) (?:i|we) (?:see|find|spot|recogni[sz]e|know(?: (?:it's|it is|that's|which one is))?)(?: (?:${IT}|${ISS}))?|what (?:does|will) ${IT} look like|what (?:do|should) (?:i|we) look for`);
const LONG = after(`(?:for )?how long(?: (?:(?:will|does|can|is) (?:${IT}|i|we)(?: be)?(?: (?:visible|last|take|see ${IT}|up|there|watch ${IT}))?(?: for)?))?|until when|when (?:does|will) it (?:disappear|end|be gone|set|go (?:down|away))`);
const BRIGHT = after(`how bright (?:is|will) ${IT}(?: be)?|(?:is|will) ${IT} (?:be )?(?:very |really )?(?:bright|easy to (?:see|spot))|(?:do|will|would) (?:i|we) need (?:a telescope|binoculars)(?: (?:for (?:it|that)|to see ${IT}))?|(?:can|could) (?:i|we) see ${IT} (?:with (?:my |the )?(?:own |naked |bare )?eyes?|without (?:a telescope|binoculars))`);
const AT = after(`(?:at )?(?:what time|when)(?: (?:is|was|will|does|should|do|can) (?:${IT}|i|we)(?: (?:be|again|come|start|go (?:out|outside)|look|see ${IT}|pass|pass over))*)?`);
const TELL = after(`(?:(?:can|could|will|would) you )?(?:please )?(?:(?:remind|tell|alert|notify|warn) me|let me know|set (?:me )?(?:a|an) (?:reminder|alarm|alert))(?: (?:of|about|for|to (?:see|watch|look for|look at|catch|go out(?:side)?(?: (?:for|and see))?)) ${IT})?(?: (?:when it(?:'s| is)? (?:comes?|passes|there|time|up|visible|here|flies over|passes over|overhead)|then|so i don'?t (?:miss|forget) (?:it|that)|before(?:hand)?|(?:about |around )?(?:(?:a few|\\d+|five|ten|fifteen|twenty|thirty)(?: |-)?min(?:ute)?s?|shortly|just|right) (?:before|earlier|ahead)(?: (?:it|that|then))?))*(?: please)?`);
const PLACE = new RegExp(`^${SO}(?:(?:what|how) about|i(?:'m| am| live)(?: now| actually)? (?:in|near|at)|(?:try|use|do|make it|for|from|in|near|over))(?: (?:in|from|over|near|for))? ((?!(?:the|my|our|me|us|here|it|this|that|a|an|your|not|so|sorry|tired|ready|happy|excited|going|next|more)\\b)\\p{L}[\\p{L}.' -]{1,38}(?:, ?\\p{L}[\\p{L}.' -]{1,30})?)$`, "iu");
/** What is said right after she told when it comes. */
function follow(raw, last, now, read) {
  const { about: _, remind: __, ahead: ___, after: ____, ...same } = last, text = raw.replace(/^athena[,:]? /i, "");
  if (text.length > 90) return null;
  if (TELL.test(text)) return { ...same, remind: true, ...before(text) };
  if (MORE.test(text)) return { ask: "station", ...(same.town ? { town: same.town } : {}), ...(last.at ? { after: last.at } : {}) };
  for (const [form, about] of [[LOOK, "where"], [LONG, "long"], [BRIGHT, "bright"], [AT, "when"]]) if (form.test(text)) return { ...same, about };
  const took = read(text.replace(/^(?:(?:and|so|but|ok|okay)[, ]+)*(?:(?:what|how) about )?/i, ""));
  if (took?.named && /^(?:(?:for|on|in|at)\b)?$/i.test(took.rest)) return { ask: "station", ...(same.town ? { town: same.town } : {}), ...took.time };
  const town = PLACE.exec(text)?.[1]; if (!town || took?.named && /^(?:for|on|in|at)?$/i.test(took.rest)) return null;
  const { at: _____, ...day } = same, cut = read(` ${town}`); return { ...day, ...(cut?.named ? cut.time : {}), town: (cut?.named ? cut.rest : town).trim() };
}
