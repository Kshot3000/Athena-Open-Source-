/**
 * MAP-REAL-1: Maps, talked to the way people talk about places: "the second
 * one", "how long is the walk", "is it open", "and coffee near there", "by
 * car", "from Union Station". Also the answers to her own questions ("which
 * town are you in", "where do you start"), and plain first sentences such as
 * "where can I get my car washed". Only reads; map-does.mjs does it.
 */
import { kept } from "./kept-pattern.mjs";
import { MY_PLACE, parseMapRequest, placeWord } from "./map-source.mjs";
import { citiesCalled, townInState } from "./world-cities.mjs";

const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|um|uh|well|please|athena|now|then|no|yes|yeah|great|cool|nice|thanks|perfect|alright|all right|just|but|or|oh|hmm|actually|wait|maybe|also)[, ]+)+/, ASK = /^(?:(?:can|could|would|will) you (?:please |just |maybe )?|(?:i want you to|i'd like you to) |do you know |tell me (?=(?:when|what|where|how|if|which)\b))/;
const TAIL = /(?:[, ]+(?:please|athena|for me|then|instead|thanks|thank you|real quick|again|exactly|actually))+$/;
/** Small letters, whole words, no courtesy around it. */
export const plain = content => { const text = String(content ?? "").replace(/[’‘]/g, "'").replace(/[“”"]/g, "").replace(/\s+/g, " ").trim().toLowerCase().replace(/[?.!\s]+$/, "").replace(/\b(what|where|who|how|that|there|when)s\b(?= )/g, "$1's").replace(/^i(m|ll|ve)\b/, "i'$1").replace(/\bcant\b/g, "can't"); return text.replace(LEAD, "").replace(ASK, "").replace(TAIL, "").trim() || text; };
const is = (form, text) => kept(`^(?:${form})$`).test(text), cut = (form, text) => kept(`^(?:${form})$`).exec(text);

const NTH = { first: 0, "1st": 0, one: 0, 1: 0, second: 1, "2nd": 1, two: 1, 2: 1, third: 2, "3rd": 2, three: 2, 3: 2, fourth: 3, "4th": 3, four: 3, 4: 3, fifth: 4, "5th": 4, five: 4, 5: 4, sixth: 5, "6th": 5, six: 5, 6: 5 };
const fold = text => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’]/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, " ").replace(/\s+/g, " ").trim();
// A word that says only what a place is names none of them.
const COMMON = /^(?:the|a|an|and|of|at|in|on|la|le|el|los|las|il|new|old|north|south|east|west|big|little|best|first|second|third|last|open|main|city|town|central|street|park|house|home|point|grand|shop|store|market|place|center|centre|restaurant|cafe|coffee|bar|pub|grill|kitchen|pharmacy|hospital|hotel|bank|station|gas|church|school|library|museum|food|pizza|pizzeria|sushi|burger|burgers|thai|chinese|mexican|italian|indian|american|family|health|care|clinic|medical|dental|parking|garage|lot|express|super|good|great|quick|fresh|university|college|saint|st)$/;
/** The short names people use for a place: all of it, and its first words when they say more than what it is. */
function namesOf(place) { const full = fold(place.name), words = full.split(" "), out = [full]; for (let n = Math.min(3, words.length - 1); n > 0; n--) if (!COMMON.test(words[n - 1]) && !(n === 1 && words[0].length < 3)) out.push(words.slice(0, n).join(" ")); return out.filter(name => name && !COMMON.test(name)); }
/** Which of the places is meant, and the sentence with "it" in its place: { at, text }. `at` is -1 when none was named. */
function aimed(text, held) {
  const many = held.places?.length ?? 0, kind = String(held.about ?? "").replace(/[^a-z ]/g, ""), word = `(?:one|place|option|result|choice|spot|store|shop|restaurant|location|station|name${kind ? `|${kind}|${kind.split(" ").at(-1)}` : ""})`;
  const count = kept("(?:^| )(?:the )?(first|second|third|fourth|fifth|sixth|1st|2nd|3rd|4th|5th|6th|last|nearest|closest)(?: " + word + ")?(?= |$)").exec(text) ?? /(?:^| )(?:number|option|no\.?) ?([1-6]|one|two|three|four|five|six)(?= |$)/.exec(text);
  if (count && many && !(count[1] === "last" && !/\blast [a-z]/.test(count[0]) && text !== "the last") && !(/^(?:nearest|closest)$/.test(count[1]) && !/^(?:the )?(?:nearest|closest) one$/.test(count[0].trim()))) return { at: count[1] === "last" ? many - 1 : NTH[count[1]] ?? 0, text: text.replace(count[0], `${count[0].startsWith(" ") ? " " : ""}it`).trim(), said: true };
  if (many === 2 && /\bthe other (?:one|place)\b/.test(text)) return { at: held.at ? 0 : 1, text: text.replace(/\bthe other (?:one|place)\b/, "it"), said: true };
  const clean = ` ${fold(text)} `; let best = null;
  (held.places ?? []).forEach((place, at) => { if (!place.unnamed) for (const name of namesOf(place)) for (const form of [name, name.replace(/'s$/, ""), name.replace(/'/g, "")]) if (form && clean.includes(` ${form} `) && !(best?.name.length >= form.length)) best = { at, name: form }; });
  return best ? { at: best.at, text: clean.replace(` ${best.name} `, " it ").replace(/\bthe it\b/, "it").trim(), said: true } : { at: -1, text };
}

const IT = "(?:it|there|that|this|that one|this one|that place|this place|them|they)", MODE = "(?: (?:on foot|walking|by foot|by bike|by bicycle|biking|cycling|by car|driving))?";
const modeIn = text => /\b(?:walk(?:ing|able)?|(?:on|by) foot|stroll)\b/.test(text) ? "walk" : /\b(?:bik(?:e|ing)|bicycle|cycl(?:e|ing)|ride)\b/.test(text) ? "bike" : /\b(?:driv(?:e|ing)|car|uber|taxi|cab)\b/.test(text) ? "drive" : "";
const YES = "(?:yes|yeah|yep|yup|sure|ok|okay|please|please do|do it|do that|go ahead|go for it|sounds good|of course|why not|let's do it|yes please|yes do it|sure go ahead|(?:yes |sure )?(?:look|search)(?: (?:it|that|them))? ?(?:up|on the web|online)?|(?:yes )?look on the web|find out|check)", NO = "(?:no|nope|nah|not now|no thanks|no thank you|never ?mind|maybe later|later|don't|leave it|forget it|cancel|stop)";

const WHEN = "(?: (?:right now|now|today|tonight|tomorrow|late|this late|yet|already|24 hours|24/7|all (?:night|day)|(?:on|this|until|till|at|past|after|before|by) [\\w: ]{1,24}))*";
// ---- what a map can't tell, and what to look for on the web instead ----
const FACTS = [
  ["hours", "opening hours", `(?:is|are|will) ${IT} (?:still |even |already |be )*(?:open|closed)${WHEN}|(?:when|what time|how late|until when|till when)(?: (?:do|does|is|are|will))? ${IT} (?:stay |be )?(?:open|close|closed|closing|opening|shut)(?: up)?${WHEN}|(?:(?:what(?:'s| is| are) |when are )?(?:the|their|its) )?(?:opening |business |store )?(?:hours|opening times)(?: (?:of|for|at) ${IT})?|(?:what|which)(?: (?:one|ones|of them))? (?:is|are) (?:still )?open${WHEN}|(?:is|are) (?:any|one)(?: of (?:them|these|those))? (?:still )?open${WHEN}`],
  ["phone", "phone number", `(?:(?:what(?:'s| is) |give me |do you have |find |get )?(?:the|their|its|a) )?(?:phone |telephone )?number(?: (?:of|for|to) ${IT})?|call ${IT}|(?:can (?:you|i) )?call (?:them|it)|how (?:do|can) i (?:call|reach|contact) ${IT}|(?:can (?:i|you) |do i need to |should i |do i need )?(?:(?:book|reserve|make|get) )?(?:a|an) (?:table|reservation|appointment|room)(?: (?:there|(?:at|in|with) ${IT}))?|do ${IT} take (?:reservations|walk[- ]ins|appointments)`],
  ["rated", "reviews", `(?:is|are) ${IT} (?:any )?(?:good|nice|decent|worth it|clean|safe|popular|busy|crowded|kid[- ]friendly|family[- ]friendly)(?: (?:there|at night|at all|enough|right now|now|today|for (?:the )?(?:kids?|children|families|dinner|lunch|breakfast|a date|groups)))?|(?:what(?:'s| is| are) |show me |any )?(?:the |their |its )?(?:reviews?|ratings?)(?: like)?(?: (?:of|for) ${IT})?|how many stars(?: (?:does|do) ${IT} have)?|(?:what do people|what does everyone) (?:say|think)(?: (?:about|of) ${IT})?|(?:which|what)(?: one| of (?:them|these|those))?(?:'s| is| are) (?:the )?(?:best|better|nicest|highest rated|most popular)(?: (?:one|of them|of these))?|which(?: one)? (?:do|would|should) (?:you|i) (?:recommend|suggest|pick|choose|go to)|how good is ${IT}`],
  ["prices", "prices", `(?:is|are) ${IT} (?:expensive|cheap|pricey|affordable|free)(?: (?:there|for (?:the )?kids))?|how (?:much|expensive)(?: (?:is|are|does|do|would))? ${IT}(?: (?:cost|charge|be))?(?: (?:there|to get in|to go in|to enter|to park|a night|per night|per person|for (?:two|kids|adults)))?|(?:(?:what(?:'s| is| are) )?(?:the|their|its) )?prices?(?: (?:like|there|at it))*|which(?: one)?(?:'s| is) (?:the )?(?:cheapest|cheaper)(?: one)?|how much do they charge`],
  ["menu", "menu", `(?:(?:what(?:'s| is)|show me|do they have|see|let me see|find)(?: (?:on|the|their|its|a))* )?menu(?: (?:of|at|for) ${IT})?|what (?:do|can)(?: (?:they|i|we))+ (?:serve|have|eat|order|get)(?: (?:there|at it))?|what(?:'s| is) good (?:there|at it)`],
  ["web", "website", `(?:(?:what(?:'s| is)|do they have|show me|find|open)(?: (?:the|their|its|a))* )?(?:website|web ?site|web page|homepage)(?: (?:of|for) ${IT})?`],
];
const KNOWS_NOT = { hours: "no opening hours", phone: "no phone numbers", rated: "no ratings", prices: "no prices", menu: "no menus", web: "no websites" };
/** What she can't read from a map, in words, and the words for the web. */
export const factWords = kind => ({ lacks: KNOWS_NOT[kind] ?? "nothing about that", look: FACTS.find(([id]) => id === kind)?.[1] ?? kind });

const TIME_WORDS = `(?:is|are|does|do|would|will|can|could|it|that|this|there|take|takes|the|a|walk|walking|walkable|drive|driving|ride|bike|biking|cycle|cycling|trip|way|to|get|go|i|we|me|us|by|on|foot|car|away|from|here|distance|be|too|and|if|in|within|really|very|that's|journey)`;
/** "How long is the walk", "is it far", "can I walk there". */
const wantsTime = text => is(`how (?:long|far|close|many (?:miles|minutes|kilometers|km|blocks))(?: ${TIME_WORDS})*|(?:is|are) ${IT} (?:(?:really |very |that |too )?(?:far|close|near)(?: away)?(?: from here)?|walkable|(?:with)?in walking distance|too far to walk|close enough to walk)|(?:can|could|should) (?:i|we) (?:walk|drive|bike|cycle)(?: (?:to )?${IT})?|what(?:'s| is) the (?:distance|drive|walk)(?: to ${IT})?|(?:walking|driving) (?:time|distance)(?: to ${IT})?|(?:and |what about |how about )?(?:if (?:i|we) )(?:walk|drive|bike|cycle)|(?:walking|driving|biking|by (?:car|bike|foot)|on foot)`, text);

/** A clock time in words, as minutes of the day after `now`: "5", "5:30 pm", "noon". */
function clock(text, now) {
  if (/^(?:right )?now$/.test(text)) return now.getHours() * 60 + now.getMinutes(); if (text === "noon") return 720; if (text === "midnight") return 1440;
  const soon = /^in (?:(\d{1,3}) min(?:ute)?s?|(an|one|\d{1,2}) hours?|(half an hour))$/.exec(text); if (soon) return now.getHours() * 60 + now.getMinutes() + (soon[3] ? 30 : soon[1] ? Number(soon[1]) : (Number(soon[2]) || 1) * 60);
  const hit = /^(\d{1,2})(?::([0-5]\d))? ?(?:o'clock)? ?([ap])?\.?m?\.?$/.exec(text); if (!hit || Number(hit[1]) > 23) return null;
  const minute = Number(hit[2] ?? 0), hour = Number(hit[1]); if (hit[3]) return (hour % 12 + (hit[3] === "p" ? 12 : 0)) * 60 + minute; if (hour > 12 || hour === 0) return hour * 60 + minute;
  // "At 5" with no half of the day is the next 5 there is.
  const at = now.getHours() * 60 + now.getMinutes(), first = hour % 12 * 60 + minute; return first >= at ? first : first + 720 >= at ? first + 720 : first + 1440;
}
const AT = "((?:right )?now|noon|midnight|in (?:half an hour|an hour|\\d{1,3} (?:minutes?|mins?|hours?))|\\d{1,2}(?::[0-5]\\d)? ?(?:o'clock)? ?(?:[ap]\\.?m\\.?)?)";

/** "Within a mile", "in walking distance", "5 minutes on foot": kilometers in a straight line, or 0. */
export function reachOf(text) {
  const hit = kept("\\b(?:(?:with)?in|under|less than|closer than|no (?:more|farther|further) than|up to)? ?(half a|a quarter|an?|one|two|three|four|five|ten|\\d{1,3}(?:\\.\\d)?)[- ](mile|km|kilometer|kilometre|block|minute|min)s?(?:'s?)?(?: (walk|walking|on foot|drive|driving|by car))?\\b").exec(text);
  if (/\b(?:(?:with)?in|at) (?:easy |short )?walking distance\b|\bi can walk to\b|\bwalkable\b/.test(text)) return 1.2; if (!hit) return 0;
  const n = { "half a": .5, "a quarter": .25, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, ten: 10 }[hit[1]] ?? Number(hit[1]), by = { mile: 1.609, block: .12, minute: /driv|car/.test(hit[3] ?? "") ? .6 : .075, min: /driv|car/.test(hit[3] ?? "") ? .6 : .075 }[hit[2]] ?? 1; return n * by;
}
/** The same, only where something says that it is a limit. */
const withinOf = text => /\b(?:within|less than|closer than|under|no (?:more|farther|further) than|away|walking distance|walkable|in (?:an?|one|two|five|ten|\d+) (?:miles?|minutes?|blocks?)|i can walk)\b/.test(text) ? reachOf(text) : 0;
const REACH = /,? ?(?:(?:that(?:'s| is| are)|which (?:is|are)|not more than|no more than|less than|under|up to|and|only|is|are) )*(?:(?:with)?in |at )?(?:(?:easy |short )?walking distance|(?:half a|a quarter|an?|one|two|three|four|five|ten|\d{1,3}(?:\.\d)?)[- ](?:miles?|km|kilomet(?:er|re)s?|blocks?|minutes?|mins?)(?:'s?)?(?: (?:walk|walking|on foot|drive|driving|by car))?)(?: (?:away|from here|of here|(?:of|from) me|radius|or less))*(?= |$)/;

// What is asked after a place: the kind of place that does it.
const DOING = [
  ["(?:get |have )?(?:my|the|our) (?:car|truck|van) (?:washed|cleaned)|wash (?:my|the|our) (?:car|truck)|(?:get )?a car wash", "car wash"], ["(?:get |have )?(?:an |my )?oil changed?|(?:get |have )?(?:my|the|our) (?:car|truck|tires?|brakes) (?:fixed|repaired|inspected|changed|serviced|rotated|looked at|checked)|(?:fix|repair) (?:my|the|a) (?:car|flat(?: tire)?|tire)|(?:get )?(?:new )?tires|(?:get )?a (?:car inspection|smog check)", "mechanic"],
  ["(?:get |have )?(?:my|his|her|the kids'?) hair (?:cut|done|colored|dyed)|get (?:a|my) (?:haircut|trim|shave)|(?:cut|do) (?:my )?hair", "hairdresser"], ["(?:get |have )?(?:my )?nails (?:done|cut|painted)|get a (?:manicure|pedicure)", "nail salon"],
  ["(?:get |have )?(?:a |my |some )?keys? (?:made|copied|cut|duplicated)|(?:get|buy) (?:some |a )?(?:paint|screws|nails and screws|tools|lumber|light ?bulbs?|a hammer|a drill|duct tape)", "hardware store"],
  ["(?:buy|get) (?:some |a )?(?:postage )?stamps?|(?:mail|send|ship|post|drop off)(?: off)? (?:a |my |this |an |some )?(?:package|parcel|letter|postcard|box|mail)", "post office"],
  ["(?:buy|get|pick up) (?:some |a |any |my )?(?:milk|bread|eggs|butter|cheese|groceries|food for the week|fruit|vegetables|veggies|meat|bananas|sugar|flour|diapers|toilet paper|snacks)", "grocery"], ["(?:buy|get|pick up|fill) (?:some |a |any |my )?(?:medicine|medication|aspirin|tylenol|ibuprofen|advil|cough (?:syrup|medicine|drops)|cold medicine|band-?aids|bandages|prescriptions?|allergy pills)(?: filled)?", "pharmacy"],
  ["fill(?: it| her)? up(?: (?:my|the) (?:car|tank))?|(?:get|buy) (?:some )?(?:gas|petrol|diesel)|(?:fill|gas up) (?:my|the) (?:car|tank)", "gas station"], ["charge (?:my|the|our|an?) (?:car|ev|electric car|tesla|electric vehicle)|plug in (?:my|the) car", "charging station"],
  ["(?:do|wash) (?:my |the |our |some )?(?:laundry|clothes)", "laundromat"], ["(?:get|withdraw|take out) (?:some )?cash(?: out)?|(?:get|take) (?:some )?money out|withdraw (?:some )?money", "atm"], ["(?:get|have) my eyes (?:checked|tested|examined)|(?:get|buy) (?:new |some )?glasses|an eye exam", "optician"],
  ["(?:take|walk|bring) (?:my|the|our) dogs?(?: (?:for a walk|off leash))?|let (?:my|the|our) dogs? (?:run|off (?:the |its )?leash)", "dog park"], ["(?:take|bring) (?:the|my|our) (?:kids?|children|toddlers?)(?: to play)?|(?:the )?(?:kids|children) (?:can |could |to )?play", "playground"],
  ["(?:go )?(?:swim|swimming)", "swimming pool"], ["(?:go )?(?:bowling|bowl)", "bowling alley"], ["(?:work out|lift weights|exercise|go to the gym)", "gym"], ["(?:get|have|go for|grab) (?:a |some )?(?:drinks?|beers?|cocktails?)", "bar"], ["(?:buy|get) (?:some |a )?(?:wine|beer|liquor|vodka|whiskey|alcohol|booze)", "liquor store"],
  ["(?:buy|get) (?:some |a bouquet of |a bunch of )?(?:flowers|roses)", "florist"], ["(?:buy|get) (?:some |a )?(?:dog|cat|pet|fish) (?:food|treats|litter|toys)", "pet store"], ["(?:get|have) my (?:phone|screen|cell phone) (?:fixed|repaired|replaced)|fix my (?:phone|phone screen)", "phone store"], ["rent a (?:car|van|truck)", "car rental"],
  ["(?:go )?for a (?:walk|run|jog|picnic|hike)|(?:go )?(?:jogging|running|hiking|hike)|have a picnic|(?:good )?(?:hikes?|hiking(?: trails?)?|trails?|walks)", "park"], ["pee|go to the (?:bathroom|toilet|restroom)|use (?:the|a) (?:bathroom|toilet|restroom)|change (?:a|the|my baby's) diaper", "toilet"],
];
const doing = text => DOING.find(([form]) => is(form, text))?.[1] ?? "";
/** Said alone, these are mostly about something else. */
const ALONE_NO = /^(?:the )?(?:target|shell|bp|schools?|daycare|spanish|french|greek|italian|chinese|japanese|korean|indian|fish|chicken|chargers?|garage|emergency|er|movies?|flowers|eat|diner|drinks|laundry|things to do|breakfast|dinner|lunch|supper|church|mechanics?)$/;
const kindOf = said => placeOf(said) || doing(smaller(said));
const smaller = said => said.replace(/^(?:(?:a|an|the|some|any|another|other|more|good|nice|cheap|decent|local|open|great|really|best|different|closest|nearest) )+/, "").replace(/ (?:for the kids|for kids|for (?:my|the) (?:kids?|children|dog|family)|for (?:me|us)|ones?|too|as well|also|around|nearby|close(?: by)?|here|today|tonight|right now|now)$/g, "").replace(/^places? (?:for|with|that (?:sells?|has|serves?)) /, "");
const placeOf = said => { const text = smaller(said); return placeWord(text) || placeWord(text.replace(/ (?:for the kids|ones?|too|nearby|around)$/, "")); };

/**
 * The next sentence after an answer from Maps, or null when it is about something else.
 * @param {string} content what was said
 * @param {{ places?: object[], at?: number, about?: string, from?: object, way?: object|null, ask?: string, request?: object|null, kind?: string }} held what that answer was about
 */
export function mapNext(content, held, now = new Date()) {
  const text = plain(content), raw = String(content ?? "").replace(/\s+/g, " ").trim(); if (!held || !text || raw.length > 160 || /^no (?!the |i |i'm |that|it |not |thanks|thank |way)[a-z]/i.test(raw)) return null; const no = is(NO, text) || is(NO, raw.toLowerCase().replace(/[?.!,]+/g, "")), { ask = "", places = [], way = null } = held, one = places.length > 0;
  const low = raw.toLowerCase().replace(/[?.!,]+/g, "").replace(/^(?:hey |ok )?athena | athena$/g, ""), yes = !/\bagain\b/.test(low) && (is(YES, text) || is(YES, low));
  // --- Her own question first.
  if (ask === "web") { if (yes) return { do: "look" }; if (no) return { do: "no" }; }
  if (ask === "offer") {
    if (yes || is(`(?:yes |please |ok |go ahead and )*(?:download|get|save|keep|fetch|start|install)(?: (?:it|that|the map|the download|this|them))?(?: now)?|(?:press|push|hit|tap)(?: (?:it|the button|download))+(?: for me)?`, text)) return { do: "fetch" }; if (no) return { do: "no", kept: true };
    if (is("(?:the |a |make it |get |take |only |just )*(?:smaller|smallest|less|center|small)(?: (?:one|area|map|download|size|only))*|(?:that's |it's |is )*too (?:big|large|much)", text)) return { do: "size", by: -1 }; if (is("(?:the |a |make it |get |take )*(?:bigger|biggest|larger|largest|more|region|whole region|wider|big)(?: (?:one|area|map|around it|size))*|(?:that's |it's )*(?:too small|not enough)", text)) return { do: "size", by: 1 };
    if (is("how (?:big|large|much)(?: (?:is|will|would|does|space|it|that|the map|the download|be|take|need|up))*", text)) return { do: "howbig" };
  }
  if (ask === "town" || ask === "offer") { const town = townSaid(raw, ask); if (town) return { do: "town", town }; if (ask === "town" && no) return { do: "no", kept: true }; }
  if (ask === "home") { const to = placeSaid(raw); if (to) return { do: "route", to: to.name, sure: to.sure, mode: "" }; if (no) return { do: "no" }; }
  // --- Where the owner is: a start, and what "near me" counts from.
  if (ask === "me") { const there = placeSaid(raw); if (there) return { do: "here", place: there.name, sure: there.sure }; if (no) return { do: "no" }; }
  const mine = mineSaid(raw); if (mine) return { do: "here", place: mine };
  if (is(`(?:that(?:'s| is)|this is|it(?:'s| is)) (?:where (?:i am|i'm at|we are|i live)|my (?:house|home|place|spot|hotel|street|address))|(?:i'm|i am|we're|we are) (?:there|at that one|at ${IT})(?: now)?|(?:start|count) (?:from|at) ${IT}`, text) && one) return { do: "here", at: held.at ?? 0 };
  if (ask === "start") { if (is("(?:from )?(?:here|my location|where i am|my place|home|my house)", text)) return { do: "unknown" }; const from = placeSaid(raw); if (from && !kindAfter(text, held)) return { do: "start", ...from }; if (no) return { do: "no" }; }
  if (is("(?:open|show)(?: me)?(?: (?:it|them|that|this|the map|maps|all of them|these|everything))?(?: (?:on|in) (?:the |a )?maps?)?|(?:put|see) (?:it|them|that) on (?:the|a) map|(?:let me see|where are they)(?: (?:it|them|that))?(?: on the map)?|back to the map", text) && (one || way)) return { do: "show" };
  // --- The way she worked out.
  if (way) { const on = wayNext(text, raw, way, now); if (on) return on; }
  // --- One of the places, or all of them.
  const goal = aimed(text, held), at = goal.at < 0 ? held.at ?? 0 : goal.at, it = goal.text, sure = !!goal.said;
  if (one) {
    const fact = FACTS.find(([, , form]) => is(form, it)); if (fact) return { do: "fact", kind: fact[0], at, which: !sure && /^(?:which|what (?:one|ones|of)|(?:is|are) (?:any|one)\b)/.test(it) };
    const more = cut(`(?:do|does|have|has|is|are) ${IT} (?:have|sell|serve|do|deliver|offer|take|accept|allow|got) (.{3,40})|(?:do|does) ${IT} (deliver)`, it); if (more && !kept(`^(?:${IT}|me|you)$`).test(more[1] ?? "")) return { do: "fact", kind: (more[1] ?? "delivery").replace(/^(?:any|a|an|the|some) /, ""), at };
    const from = cut(`(?:how (?:far|long|close)|what(?:'s| is) the (?:distance|drive|walk)|directions|(?:the )?way|how (?:do|can) i get(?: ${IT})?)(?: ${TIME_WORDS})*? from (.+?)(?: to ${IT})?${MODE}`, it); if (from && / to /.test(from[1])) return null; if (from && !is(`now|here|me|${IT}|my (?:place|house|location)|home|where i am`, from[1])) return { do: /^(?:how (?:far|long|close)|what)/.test(it) ? "time" : "route", from: asSaid(raw, from[1]), at, mode: modeIn(it) };
    if (wantsTime(it) && !(way && !sure)) return { do: "time", at, mode: modeIn(it), there: /^(?:can|could|should) /.test(it) };
    if (is(`(?:(?:get|give|show|find) me |i need |can i get |start |open |get )*(?:the )?(?:walking |driving |cycling |biking |bike )?(?:directions?|route|way|navigation|navigating)(?: (?:to )?${IT})?${MODE}|(?:how (?:do|can|would|should) (?:i|we) (?:get|go|walk|drive|bike)|how to get|take (?:me|us)|navigate|guide me|bring me|lead me|(?:i(?:'ll| will| want to| wanna|'d like to)|let's|let us|we(?:'ll| will| want to)) (?:go|walk|drive|head|bike)|walk|drive|go|head|bike)(?: me| us| over)?(?: to)?(?: ${IT})${MODE}|let's go|navigate|start navigation`, it)) return { do: "route", at, mode: modeIn(it) };
    if (is(`(?:what(?:'s| is) |give me |show me |tell me |do you have |and )*(?:the |its |their )?(?:exact |street |full )?address(?: (?:of|for) ${IT})?|where (?:exactly |precisely )?(?:is|are) ${IT}(?: at| located| exactly)?|(?:what|which) street(?: is)? ${IT}(?: is)?(?: on)?|where(?:'s| is) that(?: at)?|(?:what(?:'s| is) )?(?:the )?cross street`, it)) return { do: "address", at };
    if (is("(?:what(?:'s| is| are)|show me|tell me|give me|are there|is there|got|have|do you have|i want|find|see|list|read(?: me)?|name|any|the|all|of|them|other|others|more|else|options|choices|places|ones|list|whole|anything|nearby|around(?: here)?|results)(?: (?:any|the|all|of|them|other|others|more|else|options|choices|places|ones|rest|list|whole|anything|nearby|around here|there|results|me))*", text) && /\b(?:other|others|more|else|options|choices|rest|list|all|ones)\b/.test(text) && text !== "all" || is("what else(?: (?:is|are|do you have|did you find|have you got))?(?: (?:there|around|nearby|close|here))*", text)) return { do: "list" };
    if (is("how many(?: (?:are|is|of|them|there|did|you|find|found|do|have|results|places|around|here|nearby|ones|in|total))*", text)) return { do: "count" };
    if (is("(?:(?:show me |give me |is there |find(?: me)? |what about |how about |try |do you have |i want |got )*(?:another|a different|some other)(?: (?:one|place|option|choice))?|(?:the )?next(?: (?:one|place|option))?|(?:show me |find(?: me)? |is there |how about )*(?:something|anything|somewhere) (?:else|different)|not (?:that|this) one|i don't (?:like|want)(?: (?:that|this|it))(?: one| place)?|i(?:'ve| have) (?:been|already been) there(?: already)?|keep going|skip(?: (?:it|that one|this one))?|go on|(?:any|is there) other)", text)) return { do: "next" };
    if (is("(?:is there |are there |do you have |show me |find(?: me)? |i want |i need |give me |what(?:'s| is) |which(?: one)?(?:'s| is) )*(?:something|anything|one|any|somewhere|any of them|the|a)?(?: ?(?:that(?:'s| is)|a bit|much|even))* ?(?:closer|nearer|closest|nearest)(?: (?:one|to me|to us|by|than (?:that|this)|here|of them|place))*|(?:that's |it's )?too far(?: away)?", text)) return { do: "closest" };
    // "The second one", "what about Walgreens", "tell me about it".
    if (is(`(?:(?:show|tell|give|find|open|pick|choose|select|take|try)(?: me)?(?: (?:more|something|on))*(?: about)? |(?:what|how) about |(?:let's|i(?:'ll| will)|we(?:'ll| will)|i want to) (?:try|take|do|pick|choose|go with|see) |go with |what(?:'s| is) |i (?:like|want|meant|mean) |more (?:about|on) |zoom in on |look at |see )?${sure ? IT : "(?:it|that one|this one|that place)"}(?: on the map)?`, it) && (sure || /\b(?:about|more)\b/.test(it))) return { do: "pick", at };
  }
  const nearer = nearKind(text, it, goal, held, one, raw); if (nearer) return nearer;
  const within = withinOf(text); if (one && held.about && within && is("(?:is there |are there |show me |find(?: me)? |only |just |i want |do you have |what(?:'s| is) )*(?:any|anything|something|ones|one|the ones|any of them|those)?", text.replace(REACH, "").trim())) return { do: "find", about: held.about, within };
  return null;
}
/** "And coffee?", "any gas stations near there", "Italian instead", "a park within a mile": another kind of place around the same middle, or around one of the places. */
function nearKind(text, it, goal, held, one, raw = "") {
  const within = withinOf(text), rest = (within ? it.replace(REACH, "") : it).trim(); let m = cut(`(.+?),? (?:(?:right |somewhere )?(?:near|around|by|close to|next to|beside|not far from|along|at|nearby)) ${IT}`, rest) ?? cut("(.+?) (?:there|nearby there|over there)", rest), by = m && !/^(?:how|directions?)\b/.test(rest) ? goal.at < 0 ? held.at ?? 0 : goal.at : -1;
  const lead = /^(?:(?:what about|how about|is there|are there|do you (?:have|see)|show me|find(?: me)?|look for|search for|i(?: also)? (?:need|want)|we(?: also)? (?:need|want)|where(?:'s| is| are| can i (?:get|find|buy))|what|which|any|switch to|make (?:it|that)|only|just|other|also|one that(?:'s| is)|somewhere (?:to|for)|a place (?:to|for)) )+/;
  const said = m ? m[1] : rest, led = lead.test(said) || !!m, bare = said.replace(lead, "").replace(/ (?:is|are)(?: there)?$/, ""); if (/^open\b/.test(said) || !led && ALONE_NO.test(bare)) return null;
  const about = (led ? kindOf : placeOf)(bare) || (/^\w+(?: \w+)?$/.test(bare) ? kindOf(`${bare} place`) : ""); if (!about) return null;
  if (by >= 0 && one) return { do: "find", about, near: by, ...(within && { within }) };
  // A whole request of its own ("find me a pharmacy") is for the reader of first sentences.
  if (raw && parseMapRequest(raw) || kept(`\\b(?:near|around|by|close to|from|to) ${MY_PLACE}\\b`).test(text) || /^(?:directions?|how|take|navigate)\b/.test(text)) return null;
  return held.from || held.ask === "kind" ? { do: "find", about, ...(within && { within }) } : held.way || one ? { do: "find", about, near: held.at ?? 0, ...(within && { within }) } : null;
}
const kindAfter = (text, held) => /^(?:what|how|is|are|find|show|any|where)\b/.test(text) && !!nearKind(text, text, { at: -1 }, { ...held, from: {} }, false);

/** What is said about a way: another means, the steps, the way back, another start, when one gets there. */
function wayNext(text, raw, way, now) {
  let m; const mode = modeIn(text), go = "(?:walk|walking|on foot|by foot|drive|driving|by car|take the car|taking the car|bike|biking|by bike|by bicycle|cycle|cycling|ride my bike|taking? (?:an? )?(?:uber|taxi|cab))";
  if (is(`(?:(?:what|how) (?:about|if)|if|is it (?:faster|quicker|better|shorter)(?: (?:to|if))?|how (?:long|far)(?: ${TIME_WORDS})*?|switch to|change(?: it)? to|show me|make it|i(?:'ll| will| want to|'d rather| would rather)|let's|can (?:i|we)|should (?:i|we)|(?:i|we)|(?:i'm|we're))?(?: (?:i|we|to|the|just|going to))*(?: ?${go})(?: (?:there|it|directions|route|way|time|faster|take|to get there|then))*`, text) && mode) return { do: "mode", mode };
  if (is("(?:what(?:'s| is)|which(?: way| one)? is|how do i get there|find|show me)?(?: ?the)? ?(?:fastest|quickest|best|shortest)(?: (?:way|route|option|one))?(?: (?:there|to get there))?|(?:walk or drive|should i (?:walk or drive|drive or walk)|compare (?:them|all))", text)) return { do: "compare" };
  if (is(`how (?:long|far|many (?:miles|minutes|blocks|km|kilometers))(?: ${TIME_WORDS})*|what(?:'s| is) the (?:distance|time)|is it (?:far|a long way|walkable)`, text)) return { do: "mode", mode: mode || way.mode };
  if (is("(?:what are|give me|tell me|read(?: me)?|show me|list|say|go through|can i hear|let me hear)?(?: ?(?:the|all|all the|every))* ?(?:directions|steps|turns|turn by turn|route|instructions)(?: (?:out loud|aloud|to me|step by step))*|read (?:it|them)(?: (?:to me|aloud|out loud|out))*|(?:how|which way) do i (?:go|walk|drive)|turn by turn|which (?:streets|roads)(?: do i take)?", text)) return { do: "steps" };
  if (is("(?:what(?:'s| is)|tell me|give me)?(?: ?the)? ?first (?:step|turn|one|street)|how do i (?:start|begin)|where do i (?:start|begin|go first|turn first)|which way (?:first|do i start)", text)) return { do: "step", at: 0 };
  if (is("(?:and )?(?:then|next|then what|what(?:'s| is)? (?:next|then)|what(?:'s| is) (?:the|my) next (?:step|turn|one)|(?:the )?next (?:step|turn|one|street)|after that|and (?:then|after that)|done|got it|i(?:'m| am) (?:there|on it)|what now|where (?:now|next)|keep going|go on|continue)", String(raw).toLowerCase().replace(/[?.!,]+/g, "").trim()) || is("next(?: (?:step|turn|one|street))?|what(?:'s| is) next|after that|what(?:'s| is) the next (?:step|turn)|where (?:now|next)|then what|what now", text)) return { do: "step", at: "next" };
  if (is("(?:repeat|say)(?: (?:that|it))?|what was that|(?:the )?(?:last|previous) (?:step|turn|one)|which (?:step|turn) am i (?:at|on)", text)) return { do: "step", at: "same" };
  if (is("(?:what about |how about |show me |give me |and )*(?:the )?(?:way|trip|route|directions) (?:back|home from there)|(?:and )?back|(?:and )?how do i get back|reverse(?: (?:it|the route|them))?|(?:the )?other way (?:around|round)|swap(?: (?:them|it))?|return (?:trip|route)", text)) return { do: "back" };
  if (is("(?:is there|are there|how(?:'s| is)|what(?:'s| is)|any|check)?(?: ?(?:the|a lot of|much|any|heavy))* ?(?:traffic|road ?works?|construction|closures|closed roads|accidents|delays|tolls|toll roads)(?: (?:like|there|on the way|right now|now|today|bad))*", text)) return { do: "traffic" };
  if (is("(?:what about |how about |can i |is there |by |take |taking |on |i(?:'ll| want to) |with |and |go )*(?:the |a |an )?(?:bus(?:es)?|trains?|subway|metro|public transport(?:ation)?|transit|tram|ferry)(?: (?:there|stop|route|line|schedule|times?|instead))*", text)) return { do: "transit" };
  if (m = cut(`(?:what time|when)(?: (?:will|would|do|does|can|could|am|are))? (?:i|we) (?:get|be|arrive|going to be|make it)(?: (?:there|to it))?(?: (?:if|when) (?:i|we) (?:leave|start|go|set off|head out)(?: (?:here|at))* ?${AT})?|(?:what |and )?(?:if|when) (?:i|we) (?:leave|start|go)(?: at)? ${AT}(?: when .*)?|(?:my )?eta`, text)) { const at = clock((m[1] ?? m[2] ?? "now").trim(), now); return at === null ? null : { do: "arrive", at, mode }; }
  if (m = cut(`(?:what time|when)(?: (?:do|should|must|would|will))? (?:i|we) (?:have to |need to |got to )?(?:leave|go|start|head out|set off)(?: to (?:be|get|arrive|make it)(?: there)?)? ?(?:by|at|before|for|if .* (?:at|by)) ${AT}|(?:i|we) (?:have to|need to|must|should|want to) be there (?:by|at|before) ${AT}(?:,? when .*)?`, text)) { const at = clock((m[1] ?? m[2]).trim(), now); return at === null ? null : { do: "leave", at, mode }; }
  // Another end, as it was written: "from Navy Pier", "to the airport instead".
  const end = /^(?:(?:no|and|ok|okay|so|actually|now|then|what about|how about|what if i|directions|start|starting|i(?:'m| am) (?:starting|coming)|go|change the (?:start|destination))[, ]+)*(from|to|at) (?:the )?(.{3,60}?)(?: instead| then| please)?[?.!]*$/i.exec(raw.replace(/[’]/g, "'")); if (end && !/\b(?:here|there|it|me|now|\d{1,2}(?::\d\d)? ?(?:am|pm)?)$/i.test(end[2]) && !(end[1].toLowerCase() === "at" && !/start/i.test(raw))) return /^to$/i.test(end[1]) ? { do: "other", to: end[2], mode: "" } : { do: "other", from: end[2], mode: "" };
  return null;
}

const asSaid = (raw, small) => { const at = raw.toLowerCase().replace(/[’]/g, "'").indexOf(small); return at < 0 ? small : raw.slice(at, at + small.length); };
const ORDER = /^(?:what|when|who|why|how|which|is|are|do|does|did|can|could|would|will|should|find|show|play|open|set|remind|tell|make|write|turn|add|stop|thanks?|thank you|good|great|cool|nice|wow|lol|hello|hi|hey|help|sing|read|call|send|draw|create|start|close|delete|remove|translate|calculate|i|you|we|they|he|she|it|my|your)\b/i;
/** "Chicago", "I'm in Naperville, Illinois", "60601": the town, as it was written, or "". */
function townSaid(raw, ask) {
  const said = raw.replace(/[?.!\s]+$/, "").replace(/[’]/g, "'"), hit = /^(?:(?:oh|ok|okay|so|well|no|actually|hi|hey|um|uh|then|please)[, ]+)*(i(?:'m| am| live| stay)|we(?:'re| are| live)|im|it(?:'s| is)|my (?:town|city) is|that(?:'s| is| would be)|(?:try|use|get|take|for|make it|download|look for)(?= ))? ?((?:in|near|from|outside(?: of)?|just outside(?: of)?|close to|for|the map of|a map of) )*(.{2,60}?)(?: (?:instead|please|then|now))*$/i.exec(said); if (!hit || /[?:|]/.test(raw) || /^(?:i(?:'m| am)|im)$/i.test(hit[1] ?? "") && !hit[2] || /^it/i.test(hit[1] ?? "") && /for/i.test(hit[2] ?? "")) return "";
  const name = hit[3].replace(/^(?:the )?(?:town|city) of /i, ""), led = !!hit[1] && /^(?:i|we|my)/i.test(hit[1]) && (!!hit[2] || /^my|live$/i.test(hit[1])); if (/^\d{5}$/.test(name)) return name; if (/\d|\b(?:to|me)\b/i.test(name) || ORDER.test(name) || is(`${YES}|${NO}`, name.toLowerCase())) return "";
  const known = citiesCalled(name).length > 0 || !!townInState(name), written = name.split(/[ ,-]+/).length <= 5 && name.split(/[ ,-]+/).every(word => /^\p{Lu}/u.test(word)); return known || led && name.split(" ").length <= 5 || written && ask === "town" ? name : "";
}
/** A start or an end said as an answer: "Union Station", "from 120 Main Street". { name, sure } or null. Unsure words count only when the map has them. */
function placeSaid(raw) {
  const said = raw.replace(/[?.!\s]+$/, "").replace(/[’]/g, "'"), hit = /^(?:(?:ok|okay|so|well|um|uh|oh|no|then|please)[, ]+)*((?:i(?:'m| am)|we(?:'re| are)|im)? ?(?:start(?:ing)?|leav(?:e|ing)|com(?:e|ing)|set(?:ting)? off)? ?(?:(?:now|right now|currently) )?(?:from|at|by|near|in front of|outside)|(?:my (?:address|home|home address|start) is|it(?:'s| is)|use|start with))? ?(?:the )?(.{2,80}?)(?: (?:please|then|now))*$/i.exec(said); if (!hit || /\?\s*$/.test(raw) || is(`${YES}|${NO}|here|home|there`, hit[2].toLowerCase())) return null;
  const sure = !!hit[1]?.trim() || /^\d{1,5}[a-z]? \p{L}/iu.test(hit[2]) && /\b(?:st|street|ave|avenue|rd|road|blvd|boulevard|dr|drive|ln|lane|ct|court|way|pl|place|pkwy|parkway|hwy|highway|ter|terrace|cir|circle)\b/i.test(hit[2]); return !sure && (ORDER.test(hit[2]) || hit[2].split(" ").length > 6) ? null : { name: hit[2], sure };
}
/** "I'm at Union Station", "I live at 120 Main Street": where the owner is, as it was written, or "". */
function mineSaid(raw) {
  const hit = /^(?:(?:ok|okay|so|well|actually|and|but|no|hey|athena|right now)[, ]+)*(?:(?:i(?:'m| am)|im|we(?:'re| are)) (?:right now |now |currently |standing |staying |sitting |here )?(?:at|on|by|outside|in front of|near|next to)|(?:i|we) (?:live|am staying|stay) (?:at|on|by|near)|my (?:home |street )?address is|my (?:home|house|hotel|place|apartment) is (?:at|on|near|by)) (.{3,80}?)(?: (?:right now|now|at the moment))?[?.!]*$/i.exec(raw.replace(/[’]/g, "'")); if (!hit) return "";
  return /^(?:home|work|the (?:moment|phone|computer|beach|toilet)|it|that|this|my (?:own|phone|way|desk|computer|mom|dad)|a (?:diet|break|call|budget|roll|meeting|date)|least|all|vacation|holiday|fire|time|the (?:way|road|go|edge|verge|fence|phone|couch|bus|train)|\d+ ?(?:%|percent)|day \d)\b|^an? /i.test(hit[1]) || /,? (?:what|add|remind|do|can|please|and|i|i'm|where|how|so|tell|find|show|with|but|because|when|if) /i.test(hit[1]) || placeWord(hit[1].toLowerCase().replace(/^the /, "")) ? "" : hit[1].replace(/^the (?=corner of )?/i, "");
}

// ---- first sentences ----
const KIND = "(.+?)", HERE = `(?:(?:near(?:by)?|around|close(?: ?by)?|closest|nearest|right)(?: (?:to )?${MY_PLACE})?|around here|in town|in (?:my|the|this) (?:area|neighbou?rhood)|out here)`;
const EAT = /^(?:(?:anything|something|somewhere|good|places?)(?: good| nice)* )?to eat$/;
const found = (about, more = {}) => ({ action: "find", about, near: "", ...more });
/**
 * First sentences about places that the older reader (map-source.mjs) leaves: a request for Maps, or
 * { action: "maps" | "drop" | "renew" | "offline" | "where" | "home" | "forget" } about the maps themselves.
 * @param {string} content
 * @param {{ saved?: boolean, areas?: string[] }} here whether a map is on this device, and their names
 */
export function mapAlone(content, { saved = false, areas = [] } = {}) {
  const raw = String(content ?? "").replace(/\s+/g, " ").replace(/[’]/g, "'").trim(), text = plain(raw); if (!text || raw.length > 160) return null; let m;
  // --- The maps themselves.
  if (is("(?:what|which|how many) (?:offline |street |saved )*(?:maps|areas) (?:do i have|have i got|are saved|are there|did i (?:save|download)|are (?:on|kept on) (?:this|my) (?:phone|pc|computer|device))(?: .*)?|(?:list|show me) (?:all )?my (?:saved |downloaded |offline )*maps|do i have (?:any |a )?(?:offline |saved |street )*maps?(?: (?:saved|downloaded))?|how (?:big|large) (?:is|are) (?:my |the )?(?:offline |saved )*maps?(?: of .+)?|how much space do (?:my |the )?maps (?:take|use)(?: up)?", text)) return { action: "maps" };
  if (m = cut("(?:delete|remove|get rid of|erase|uninstall) (?:my |the |all |all my |all the )*(?:offline |saved |street )*(?:maps?(?: (?:of|for) (.+))?|(.+?) (?:offline |street )*map)", text)) { const name = m[1] ?? m[2] ?? ""; return !name || areas.some(area => fold(area) === fold(name)) ? { action: "drop", about: name } : null; }
  if (is("(?:update|refresh|renew) (?:my |the |all my )*(?:offline |saved |street )*maps?(?: of .+)?|(?:is|are) my maps? (?:up to date|current|old|outdated)|how (?:old|new|current) (?:is|are) (?:my|the) maps?", text)) return { action: "renew" };
  if (saved && is("(?:do|does|will|can|is|are) (?:my |the |your )?(?:offline |street )*maps? (?:work |works |run |available |usable )*(?:offline|with(?:out| no) (?:the )?(?:internet|wifi|wi-fi|signal|service|data|connection))", text)) return { action: "offline" };
  if (is("where (?:am i|are we)(?: (?:right now|now|at|exactly|at the moment))*|(?:what|which) (?:street|address|place|town|city|neighbou?rhood) (?:am i|are we) (?:on|at|in|standing on)(?: (?:right now|now))*|what(?:'s| is) my (?:current |exact )*(?:location|position)|do you know where (?:i am|i live|we are)|find my location|locate me|show (?:me )?(?:my|where i am)(?: location| position)?(?: on (?:the|a) map)?|where do you think i am", text) && !/^show (?:me )?my$/.test(text)) return { action: "where" };
  if (is("forget (?:where i (?:am|live)|my (?:spot|location|place))(?: on the map)?|(?:delete|remove|clear) my (?:spot|location)(?: (?:on|from) the map)?", text)) return { action: "forget" };
  if (is(`(?:(?:give me |get |show me |i need )?(?:the )?(?:walking |driving )?(?:directions?|route|way)(?: to)?|take (?:me|us)|navigate(?: me)?(?: to)?|bring me|how (?:do|can) (?:i|we) (?:get|walk|drive|go)(?: back)?|walk me|get me|guide me) (?:back )?(?:home|to my (?:house|home|place))(?: from here)?${MODE}`, text)) return { action: "home" };
  if (is("(?:what(?:'s| is)|show me what(?:'s| is)|is there anything|anything|what do we have|what all is)(?: (?:interesting|cool|good|there|close|open(?: right now| now)?))* (?:around(?: here| me)?|near(?:by| me| here)|close by|in (?:my|this|the) (?:area|neighbou?rhood))(?: .*)?", text) && !/\b(?:happening|going on|on tv|playing|to (?:do|eat|see|drink))\b/.test(text)) return { action: "kinds" };
  // --- Something to find. What a reach or an address asks for is kept beside it.
  let said = text, more = {}; const within = withinOf(said); if (within && REACH.test(said)) { more.within = within; said = said.replace(REACH, "").trim(); }
  const address = /^(?:what(?:'s| is) |give me |find )?the (?:exact |street )?address (?:of|for) /.exec(said); if (address) { more.address = true; said = said.slice(address[0].length); }
  const far = /^how (?:far|close)(?: away)? (?:is|are) (.+?)(?: from (?:here|me|my (?:house|place)))$/.exec(said); if (far && kindOf(far[1])) return found(kindOf(far[1]), more);
  const along = / (?:on|along) (?:the|my) way(?: (?:home|to work|there|back|to school))?$/.exec(said); if (along) { const kind = kindOf(said.slice(0, along.index).replace(/^(?:(?:find(?: me)?|is there|are there|i need|any|where is|show me) )+/, "")); if (kind) return found(kind, { along: true }); }
  // "Coffee near Union Station": only with a map, and she looks on the web when the map does not have that place.
  if (saved && (m = /^(?:(?:find(?: me| us)?|show me|look for|search for|is there|are there|what|which|where(?:'s| is| are| can i (?:get|find|eat|park))?|any|some|list|i need|i want|the|recommend) )*(?:(?:a|an|any|some|good|nice|the|cheap|anywhere|somewhere) )*(.+?)(?: (?:is|are|is there|are there))? (?:near|around|close to|next to|beside|nearest to|closest to|not far from|across from) (?:the )?(.{3,60})$/.exec(said)) && !kept(`^(?:${MY_PLACE}|here|there|it|me|us|town|this|that|my .*|the .* (?:time|corner of the year)|noon|midnight|\\d.*)$`).test(m[2])) {
    const kind = kindOf(m[1]) || (EAT.test(m[1]) ? "food" : ""); if (kind) { const area = areas.find(name => fold(m[2]).endsWith(` in ${fold(name)}`)) ?? areas.find(name => fold(m[2]).endsWith(` ${fold(name)}`)), place = asSaid(raw, m[2]); return { ...found(kind, more), near: area ? place.slice(0, place.length - area.length).replace(/,? (?:in)? ?$/i, "").replace(/,$/, "") : place }; } }
  // "How do I get to Navy Pier": only when the map has it (`sure`).
  if (saved && (m = /^(?:how (?:do|can|would|should) (?:i|we) (?:get|go|walk|drive|bike)|how long (?:does it take|is it|would it take|will it take)(?: me| us)? to (?:get|walk|drive|bike|go)|navigate(?: me)?|guide me|walk me|drive me) to (?:the )?(.{3,60}?)( on foot| by bike| by car)?$/.exec(said))) return { action: "route", about: asSaid(raw, m[1]), near: "", mode: modeIn(said), sure: false };
  // An address, or a street with its number, on the map that is here.
  if (saved && (m = /^(?:where(?:'s| is)|find(?: me)?|show me|look up|locate|go to|take me to|open|zoom (?:in )?(?:to|on))? ?(\d{1,5}[a-z]? (?:[nsew]\.? |north |south |east |west )?[\p{L}\d][\p{L}\d .'-]*? (?:st|street|ave|avenue|rd|road|blvd|boulevard|dr|drive|ln|lane|ct|court|pl|place|pkwy|parkway|hwy|highway|ter|terrace|cir|circle|way)\.?)(?: on (?:the|a|my) map)?$/u.exec(said))) return { action: "show", about: asSaid(raw, m[1]), near: "" };
  // "Where can I get my car washed", "a place to do laundry", "somewhere for the kids to play".
  if (m = cut(`(?:where(?:'s| is)? (?:can|could|do|should|would|to|a good place to|the best place to|the (?:nearest|closest) place to)(?: (?:i|we|you|my kids|the kids))?(?: go to| go)?|(?:(?:i|we)(?:'m| am|'re| are)? (?:need|want|looking for|have to find|need to find) |find(?: me| us)? |is there |are there |do you know |know )?(?:a |any |some |the (?:nearest|closest|best) )?(?:good |cheap |nice )?(?:place|places|somewhere|anywhere|spot|shop|someone)(?: (?:near me|nearby|around here|close by))?(?: (?:to|where (?:i|we) can|that (?:can|will|does|do)|for)))(?: go)? (.+?)(?: (?:right now|now|today|tonight|${HERE}))?`, said)) { const kind = doing(m[1]); if (kind) return found(kind, more); }
  const bare = m = cut(`(?:(?:find(?: me| us)?|show me|is there|are there|any|i need|i want|we need|i(?:'m| am) looking for) )*(?:an? |some |any |the )?(?:good |nice |safe |big )?(playground|park|zoo|museum|swimming pool|pool|restaurant|place to eat|library|beach|hikes?|hiking trails?|trails?)(?: (?:for (?:the |my |our )?(?:kids?|children|toddlers?|family|dog)|to take (?:the|my) (?:kids?|dog)))`, said); if (bare) return found(kindOf(m[1]) || "park", more);
  // "Which pharmacy is closest", "is there a Walgreens around", "any sushi places close", "what pizza places do we have around here".
  m = cut(`(?:which|what(?:'s| is)?|where(?:'s| is)?) (?:the )?${KIND} (?:is|are)(?: the)? (?:closest|nearest)(?: to ${MY_PLACE}| to here| from here)?`, said) ?? cut(`(?:the |find(?: me)? the |what(?:'s| is) the |where(?:'s| is) the )?(?:closest|nearest) (?:place|spot|shop|store)(?: (?:to (?:get|buy|find|grab|have|drink|eat)|for|with|that (?:has|sells?|serves?)))? ${KIND}(?: (?:from|to|near) ${MY_PLACE}| right now| now)?`, said)
    ?? cut(`(?:(?:is there|are there|do we have|do you know|find(?: me| us)?|show me|what|which|where(?:'s| is| are)|got|know)(?: of)? )?(?:(?:an?|any|some|the|good|nice|cheap|decent|best|all|other) )*${KIND}(?: (?:are there|is there|are|is|do (?:we|i|you) have|can i (?:find|get)))? ${HERE}(?: (?:here|now|right now|open))*`, said);
  const kind = m && !/^(?:how|directions?|take|when|who|why|i'm|weather|news|what)\b/.test(m[1]) ? kindOf(m[1]) || kindOf(m[1].replace(/^(?:anything |something |somewhere |good |places? )+(?:good |nice )?(?:to |for )?/, "")) || (EAT.test(m[1]) ? "food" : "") : ""; if (kind) return found(kind, more);
  if (more.within || more.address) { const thing = kindOf(said.replace(/^(?:(?:find(?: me| us)?|show me|is there|are there|any|all|what|which|the|an?|i need|i want|list|nearest|closest) )+/, "").replace(/ (?:are|is)(?: there)?$/, "")); if (thing) return found(thing, more); }
  if (is("(?:i(?:'m| am)|we(?:'re| are)) (?:so |really |very |super |absolutely )?(?:hungry|starving)[, ]+(?:and |so )?(?:what(?:'s| is)|where(?:'s| is| can (?:i|we))|anything|find|show)\\b.*\\b(?:near|nearby|close|around|eat)\\b.*", text)) return found("food");
  if (is("(?:(?:i|we) (?:need|have|want) to (?:stop (?:for|at)|get|find|go (?:for|get))|(?:i |we )?(?:need|gotta get|have to get)) (?:some |more |a )?(?:gas|petrol|fuel)(?: (?:soon|now|first|asap))?|(?:i'm |we're |i am |my car is |the car is )?(?:almost |nearly |running )?(?:out of|low on) (?:gas|fuel|petrol)", text)) return found("gas station");
  if (m = cut(`where(?:'s| is| are)(?: there)? (?:a |some |the )?(?:good|nice|decent|great|best|cheap) (?:place|places|spot|restaurant)s? (?:to (?:get|have|eat|go for)|for) ${KIND}`, said)) { const meal = kindOf(m[1]); if (meal || /^(?:eat|dinner|lunch)$/.test(m[1])) return found(meal || "food", { rated: true }); }
  return null;
}
