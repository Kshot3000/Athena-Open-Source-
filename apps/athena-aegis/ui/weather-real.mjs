/**
 * WEATHER-REAL-1: weather questions as they are really put. "I'm having a bbq
 * Saturday afternoon, will it be dry" holds the day in the part before, and
 * "what time" after "will it rain Sunday" means the rain.
 *
 * Pure module, words to words: it turns such a sentence into one that
 * weather-ask.mjs reads. It answers nothing itself.
 */
import { RegExp } from "./kept-pattern.mjs";
const SELF = "(?:i(?:'?m|'?ve|'?ll)?|we(?:'?re|'?ve|'?ll)?|my|our|the|there(?:'?s)?|it'?s|this|he(?:'?s)?|she(?:'?s)?|they(?:'?re)?|(?:sun|mon|tues|wednes|thurs|fri|satur)day|today|tomorrow|tonight|planning|thinking|got|having|going|headed|heading|flying|driving|if)";
const ASKS = "(?:(?:will|would|could|might) (?:it|there be)|is it (?:going to|gonna|supposed to|likely to|expected to)|is (?:there )?(?:any )?rain|(?:what(?:'?s| is| will)|how(?:'?s| is| will)) (?:the )?(?:weather|forecast|temperature|temp)|what(?:'?s| is) it (?:going to|gonna) be like|do (?:i|we|they|you think i|the kids) need|should (?:i|we) (?:bring|take|wear|pack)|what should (?:i|we|the kids) wear|how (?:hot|cold|warm|windy) (?:will|is)|any (?:rain|snow|chance)|what are the chances)";
/** A statement, then the question about the sky. */
const BEFORE = new RegExp(`^(${SELF} .{4,90}?)(?:\\s*[,.;:!]+|)\\s+(?:(?:so|and|but|do you think|you think|tell me|athena)[, ]+)*(${ASKS}\\b.*)$`, "i");
/** The question, then why it is asked. */
const AFTER = new RegExp(`^(${ASKS}\\b.{4,80}?)(?:\\s*[,.;:!]+|)\\s+(?:because |cause |cuz |since |as |for when )?((?:i(?:'?m|'?ve)|i (?:have|want|need|got|was|am|plan)|we(?:'?re|'?ve)|we (?:have|want|are|were|plan)|(?:my|our|the) [a-z]+(?:'?s| is| has| have| are| wants?| gets?| hates?| needs?| starts?| leaves?)|planning|thinking of|going|having) .*)$`, "i");
const GOES = /\b(?:fly|flying|flight|driv(?:e|ing)|travel(?:ing|ling)?|trip|going|headed|heading|visit(?:ing)?|moving|road ?trip|vacation|staying|be|am|are|i'?m|we'?re|wedding|meeting|game|party|conference)\b(?: (?:back|over|down|up|out|off|away))* (?:to|in|near) ([\p{L}][\p{L}'.-]+(?: (?!on\b|for\b|this\b|next\b|in\b|at\b|with\b|and\b|tomorrow\b|today\b|tonight\b|(?:sun|mon|tues|wednes|thurs|fri|satur)day\b)[\p{L}][\p{L}'.-]+){0,2})/iu;
/** "To work", "to the park": nowhere a forecast is kept for. */
const NO_TOWN = /^(?:the|a|an|my|our|his|her|their|your|this|that|some|work|school|church|bed|town|class|court|practice|college|camp|daycare|it|them|him|me|us|see|go|get|have|do|be|eat|play|watch|meet|pick|walk|run|cook|visit|take|bring|make|grill|paint|mow|wash|dinner|lunch|breakfast|brunch|downtown|home|outside|charge|love|trouble|bad|pain|an? hour|(?:one|two|three|four|five|six|few|\d+)|(?:january|february|march|april|may|june|july|august|september|october|november|december|morning|afternoon|evening|summer|winter|spring|fall))\b/i;
const placeIn = text => { const name = GOES.exec(text)?.[1].replace(/[.,]+$/, ""); return name && !NO_TOWN.test(name) ? name : ""; };

const WEARS = "(jacket|coat|sweater|hoodie|sweatshirt|cardigan|raincoat|rain coat|umbrella|gloves|mittens|boots|hat|scarf|shorts|sandals|sunscreen|sunglasses)s?";
const WHO = "(?:i|we|you|he|she|they|(?:the|my|our) (?:kids?|children|boys?|girls?|sons?|daughters?|baby|toddler|family|wife|husband|guests))";
/** Something one does under the sky: then "will it be cold" is not about the soup. */
export const OUTING = /\b(?:games?|match|party|parties|bbqs?|barbecue|cook ?out|wedding|hik\w+|trip|picnic|run|race|marathon|walk\w*|beach|camp\w*|going|go|headed|heading|driv\w+|fly\w*|flight|travel\w*|visit\w*|outside|outdoors?|event|parade|concert|fish\w*|golf\w*|yard|lawn|mow\w*|practice|festival|fair|zoo|park|lake|pool|rid(?:e|ing)|bik\w+|soccer|football|baseball|softball|tennis|garden\w*|boat\w*|sail\w*|ski\w*|tailgate|graduation|weather|weekend|school|recess|appointment)\b/i;
/** [what is said, the words weather-ask.mjs knows, only where the weather is already meant]; the day stays where it is. */
const DAY = "(?:sun|mon|tues|wednes|thurs|fri|satur)day|today|tomorrow";
const SAYS = [
  [/\bitll\b/i, "it'll"], [/^(?:when(?:'?s| is) )(?:the )?next (?:time it(?:'ll| will| is going to)|chance of) /i, "when will it "],
  [new RegExp(`^(?:should|could|can) (?:i|we|they) (?:go|have|do|plan|make|take|play|hike|fish|golf|camp|grill|mow|paint|wash)\\b.*? (?:on )?(${DAY}) or (?:on )?(${DAY})$`, "i"), "which day is better, $1 or $2"],
  [/^(?:do|will) (?:i|we) (?:need|have) to (?:shovel|plow)(?: (?:snow|the (?:snow|driveway|sidewalk|walk)))?/i, "will it snow"], [/^(?:will (?:there|it|we) (?:be|have|get)|is it going to be|are we getting) a white christmas/i, "will it snow on christmas"],
  [/^(?:is|will|when (?:is|will|does)) (?:the|this) (?:heat(?: ?wave)?|hot weather) (?:(?:going to|gonna|ever|finally) )*(?:break|end|let up|stop|be over)/i, "when will it cool down"], [/^(?:is|will|when (?:is|will|does)) (?:the|this) (?:cold(?: ?snap| ?spell| weather)?) (?:(?:going to|gonna|ever|finally) )*(?:break|end|let up|stop|be over)/i, "when will it warm up"],
  [/^should (?:i|we) (?:cancel|postpone|move|reschedule|call off) (?:the|my|our) (picnic|bbq|barbecue|cookout|hike)/i, (_, what) => (what.toLowerCase() === "hike" ? "is it a good day for a hike" : `can we have a ${what}`)],
  // The hour or the half of the day, by what one does then.
  [/\b(?:right )?after (?:work|dinner|supper|sunset|dark)\b/i, "in the evening"], [/\b(?:right )?after (?:school|lunch)\b/i, "in the afternoon"], [/\b(?:at|around|over|during) lunch(?: ?time| break)?\b/i, "at noon"], [/\bbefore (?:work|school|lunch)\b|\bfirst thing(?: in the morning)?\b/i, "in the morning"],
  [/\b(tomorrow|(?:sun|mon|tues|wednes|thurs|fri|satur)day) this (afternoon|evening)\b/i, "$1 $2"], [/\b(tomorrow|(?:sun|mon|tues|wednes|thurs|fri|satur)day) in the morning\b/i, "$1 morning"],
  // Why or for what, behind a whole question.
  [/ (?:for|during|on|at) (?:my|our|the) (?:(?:morning|evening|daily|long|big|bike|dog|kids'?) )?(?:wedding|parade|festival|birthday(?: party)?|run|walk|ride|hike|jog|drive|commute|game|match|party|picnic|bbq|cookout|practice|appointment|walk to (?:work|school)|way (?:home|to (?:work|school)))(?= |$)/i, ""],
  [/^(.*\b(?:need|wear|take|bring)\b.*) (?:for|to) (?:school|work|church|the (?:game|park|walk|bus(?: stop)?))(?= |$)/i, "$1"],
  [/^(?:what(?:'?s| does| is)|how does) it feel(?:s|ing)? like/i, "what does it feel like"], [/^what(?:'?s| does| is) it look(?:s|ing)? like (?=out)/i, "what's the weather "],
  [/^(?:is|will) (it|today|tomorrow|(?:sun|mon|tues|wednes|thurs|fri|satur)day|this weekend)(?: (?:be|going to be|gonna be|look|looking))? (?:like )?(?:a )?(?:good|nice|great|ok|okay|decent|perfect) (beach|pool|golf|bbq|picnic|fishing|hiking|walking|running|tennis|swimming) (?:day|weather)/i, (_, day, what) => `is it a good day for ${/^(?:beach|pool)$/i.test(what) ? "the " : ""}${what}${/^it$/i.test(day) ? "" : ` ${day}`}`],
  [/^(?:is|will) it (?:(?:be|going to be|gonna be) )?(?:nice|warm|dry|good|cool) enough (?:to|for us to) (?=(?:eat|sit|be|play|work|sleep|have|do|make|barbecue|bbq|grill|go) )/i, "can we "],
  [/^(?:can|could|should) (?:i|we|the kids) (?:go )?(?:out )?(?:for|on|have) (?:a |an |my )?(run|walk|jog|hike|bike ride|swim|picnic|bbq)(?: outside| outdoors)?/i, "is it a good day for a $1", true],
  [/^(?:when(?:'?s| is)|what(?:'?s| is)) (?:the |a )?(best|good) time to (?:go (?:out(?:side)?|for a walk)|be out(?:side)?|head out|walk|take a walk|get out(?:side)?)/i, "when is the best time for a walk", true],
  [new RegExp(`^(do|does|should|will|would|can) ${WHO} (?:(?:really|need|have|to|want|be|ok|okay|wear|bring|take|pack|put on|carry|wearing|with|without|all) )*(?:a |an |the |any |some |his |her |their |my |our |your )?(?:(?:warm|winter|heavy|light|thick|rain) )?${WEARS}`, "i"), (_, word, thing) => wears(thing), true],
  [new RegExp(`^(?:is it|will it be) (?:cold|cool|chilly) enough (?:for|to (?:wear|need)) (?:a |an |my )?${WEARS}|^(?:is|will) (?:a |an |my )?${WEARS} (?:be )?(?:enough|ok|okay|needed|necessary)|^(?:a |my )?${WEARS} (?:weather|needed|or no|or not)`, "i"), (_, a, b, c) => wears(a ?? b ?? c), true],
  // What frost does.
  [/^(?:will|are|is) (?:the )?(?:roads?|streets?|sidewalks?|driveway|bridges?|highway|steps) (?:(?:be|get|going to be|gonna be) )*(?:icy|slick|slippery|frozen|freeze)(?: over)?/i, "will it freeze", true],
  [/^(?:do (?:i|we) (?:need|have) to|should (?:i|we)) (?:bring|let|take) (?:the |my |our )?(?:dogs?|cats?|pets|chickens|puppy|potted plants|plants) (?:in(?:side|doors)?)|^(?:do (?:i|we) (?:need|have) to|should (?:i|we)) (?:cover|wrap|drip|let|leave|run) (?:the |my |our )?(?:outdoor |outside )?(?:pipes|faucets?|hoses?|taps?|plants|flowers|tomatoes|garden)(?: (?:dripping|drip|running|run|on|up))?|^(?:will|could) (?:the |my |our )?(?:pipes|plants|tomatoes|flowers) (?:freeze|get frost)|^(?:do (?:i|we) (?:need|have) to|will (?:i|we) (?:need|have) to|should (?:i|we)) (?:scrape|warm up) (?:the |my )?(?:car|windshield|ice)/i, "will it freeze", true],
  [/^(?:can|should|could) (?:i|we) (?:sleep with|leave|keep|open) (?:the |my |our )?windows?(?: open| down)?/i, "what's the weather", true],
  [/^(?:any |is there (?:any |a )?)?(?:chance|possibility) (?:of|for) (?:a )?(rain|snow|storms?|thunderstorms?)/i, "will it $1"],
  [/^(?:will|is) (?:it|the weather|this)(?: going to| gonna)? (?:get better|improve|clear(?:ing)? up|let up|pass|blow over|ease up)|^will it clear(?= |$)/i, "when will it clear up", true],
  [/^(?:will|is) (?:it|there)(?: going to| gonna)? (?:still )?be (?:any )?(?:light|daylight)(?: out(?:side)?)?|^(?:will|is) it(?: going to| gonna)?(?: be| get)?(?: already| still)? dark(?! in here)(?: out(?:side)?)?|^(?:when|what time|how (?:early|late|soon)) (?:does|will|is) it(?: going to| gonna)?(?: start to| start)? (?:get(?:ting)?|be) dark(?: out(?:side)?)?/i, "what time does it get dark"],
  [/^how (?:long|much (?:time|longer)|many (?:hours|minutes))(?: is it| are there| do (?:i|we) have)?(?: left)? (?:until|till|'til|to|before) (?:the )?(sunset|sundown|sunrise|dark)/i, (_, what) => (/^dark$/i.test(what) ? "what time does it get dark" : `what time is ${what}`)],
  [/\bin(?:side)? (?:the next|an|about an|half an|the next half|(?:\d+|ten|twenty|thirty) min(?:ute)?s?) ?(?:hour|half hour)?(?= |$)/i, "in the next hour"],
  [/^(is it safe to (?:drive|go out|walk)) in (?:this|the) weather/i, "what's the weather"],
  [/ (?:at all|by any chance|you reckon|instead|by then|for me|for us|around here|where i (?:live|am))$/i, ""],
];
function wears(thing) {
  const one = thing.toLowerCase(); if (one === "umbrella") return "do i need an umbrella"; if (one === "sunscreen") return "do i need sunscreen";
  return /rain/.test(one) ? "do i need a raincoat" : /^(?:jacket|coat|sweater|hoodie|sweatshirt|cardigan)$/.test(one) ? `do i need a ${/sweat|hood|card/.test(one) ? "sweater" : one}` : `should i wear ${{ hat: "a warm hat", scarf: "a scarf", sunglasse: "sunglasses", sunglasses: "sunglasses", sandal: "sandals", glove: "gloves", mitten: "mittens", boot: "boots", short: "shorts" }[one.replace(/s$/, "")] ?? one}`;
}
/** The sentence in words that are known, or "" when there is nothing to put right. */
export function weatherPlain(ask, near = false) {
  let text = ask; for (const [from, to, only] of SAYS) if (near || !only) text = text.replace(from, to);
  text = text.replace(/\s+/g, " ").trim(); return text === ask ? "" : text;
}
/** { ask, around, place }: the question, the words the day may stand in, and a town named there; null for a plain question. */
export function weatherAround(ask) {
  let hit = BEFORE.exec(ask); if (hit) return { ask: hit[2], around: hit[1], place: placeIn(hit[1]) };
  hit = AFTER.exec(ask); return hit ? { ask: hit[1], around: hit[2], place: placeIn(hit[2]) } : null;
}
const DEGREES = / (?:in|as|using) (?:degrees )?(celsius|centigrade|c|fahrenheit|f)(?: (?:please|degrees|instead))?$/i;
/** ["what's the weather", "c"] for "what's the weather in celsius". */
export const degreesSaid = ask => { const hit = DEGREES.exec(ask); return hit ? [ask.slice(0, hit.index).trim(), /^f/i.test(hit[1]) ? "f" : "c"] : [ask, ""]; };

const WET = ["rain", "falling", "start", "days", "dry"], MOST = /^(?:the )?((?:hott|warm|cold|cool|chilli|wett|raini|snowi|dri|windi|sunni)est)(?: (?:one|day))?$/i;
/** What a few words right after a weather answer ask for, as changes to the question before; null when they stand for themselves. */
export function weatherOn(ask, last) {
  const said = ask.toLowerCase(), wet = WET.includes(last.about) || last.wear === "umbrella" || last.about === "clothes" && last.item === "rain", far = last.when !== "now" || last.part;
  const unit = /^(?:(?:what(?:'?s| is) )?(?:that|it)(?: in)?|in|and in|say it in|give (?:it|that) to me in|convert (?:it|that) to) (?:degrees )?(celsius|centigrade|fahrenheit)$/.exec(said);
  if (unit) return { degrees: unit[1][0] === "f" ? "f" : "c" };
  if (wet && !/^what (?:time|hour) is it$/.test(said) && /^(?:(?:at |around |about )?what (?:time|hour)|when(?: exactly)?|when does it start|what part of the day|(?:in the )?morning or afternoon)(?: (?:will|does|is) (?:it|that)(?: (?:start|begin|come|be|going to start))?)?$/.test(said)) return { about: "start", fall: last.fall ?? "rain" };
  if (["rain", "falling", "start", "amount", "stop"].includes(last.about) && /^(?:(?:and )?how long|for how long|until when|how long will (?:it|that) last|when (?:does|will) it (?:stop|end)|all day)$/.test(said)) return far ? { about: "hours" } : { about: "stop", fall: last.fall ?? "rain" };
  if (["rain", "falling", "start", "stop"].includes(last.about) && /^(?:how much|how many inches|how hard|(?:is it |will it be )?a lot|how much (?:of it|will (?:we get|there be|it be)))$/.test(said)) return { about: "amount", fall: last.fall ?? "rain", ...(last.about === "start" && !far ? { when: "week" } : {}), ...(last.part ? { part: undefined } : {}) };
  if (/^(?:(?:will|does|is) it (?:(?:go|get|be|drop|stay|going to|gonna) )*)?(?:below |under )?freez(?:ing|e)$/.test(said)) return { about: "freeze" };
  const which = /^(?:so )?which (?:one|city|town|place|of (?:them|the two))(?:'s| is)? (?:the )?(warm|hott|cold|cool)(?:er|est)(?: one)?(?: right now)?$/.exec(said); if (which) return { towns: true, want: /warm|hot/.test(which[1]) ? "warm" : "cold" };
  const most = MOST.exec(said); if (most && ["pick", "days", "next", "turn", ""].includes(last.about ?? "") && last.when === "week") return { most: most[1] };
  if (/^(?:so |and |ok )?(?:which|what) (?:day|one|of (?:them|those|the two))(?:'s| is| looks| would be| will be) (?:the )?(?:better|best|nicer|nicest|drier)$|^which is (?:the )?(?:better|best|nicer|drier)$/.test(said)) return { better: /drier/.test(said) ? "dry" : "" };
  const than = /^(?:is it|will it be|is that|that's|it's) (?:much |a lot |any )?(warmer|hotter|colder|cooler|windier)(?: there)? than (?:it is )?(?:here|at home|home)(?: right now)?$/.exec(said);
  return than && last.place ? { here: true, want: /warm|hot/.test(than[1]) ? "warm" : /wind/.test(than[1]) ? "wind" : "cold" } : null;
}
