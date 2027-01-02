/**
 * LOOK-UP-1: "look up", "search for" and "google" make her search.
 *
 * On a real PC, "look up when Apollo 11 landed" was answered from her own
 * head, with no search step and no source, and "what is the tallest lighthouse
 * in the world" got a tower that does not exist. Whether to search was left to
 * her small model, and it often does not. So when the owner asks for a look-up
 * in plain words, the app itself makes the search her first step, and she
 * writes from what came back. A question about a record of the world (the
 * tallest, the oldest) is searched the same way: those are the facts a small
 * model invents.
 *
 * The step goes the same way as one she asks for: the same gate, the same
 * permission, the same approval card when the words hold something private.
 * Only the search words are made here, and only from what the owner typed.
 */
import { kept, RegExp } from "./kept-pattern.mjs";
import { placesIn } from "./map-source.mjs";
import { webSearchUrl } from "./search-service.mjs";

// What may stand before the asking: "hey Athena, could you please".
const LEAD = String.raw`(?:(?:hey|hi|ok|okay|so|and|now|then)[ ,]+)*(?:athena[ ,]+)?(?:(?:(?:can|could|would|will) you|please|i need you to|i want you to|i'd like you to|go(?: and)?|just|quickly|then)[ ,]+)*`;
const NET = String.raw`(?:the )?(?:web|internet|net|google|duckduckgo)`;
const VERBS = {
  en: String.raw`look(?:ing)? up|look (?:this|that|it) up|look online for|look on ${NET} for|search (?:on )?(?:${NET}|online)(?: for)?|search for|search up|do an? (?:web |online |internet |quick |google )?search (?:for|on|about)|run an? (?:web |online |internet )?search (?:for|on|about)|google|find out online|check online|check ${NET} for`,
  es: String.raw`b[uú]sca(?:me|r)?(?: en (?:internet|la web|la red|google))?|googlea`,
  fr: String.raw`(?:re)?cherche(?:[zr]|-moi)?(?: sur (?:internet|le web|le net|google))?`,
  de: String.raw`such(?:e|en)?(?: (?:im internet|im netz|im web|bei google|online))?(?: mal)? nach|google|schlag(?:e)? nach|schau(?:e)?(?: mal)? nach`,
  it: String.raw`cerca(?:mi|re)?(?: (?:su|in) (?:internet|google)| sul web| online)?`,
  pt: String.raw`(?:pesquis[ea]r?|procur[ea]r?|busqu?[ea]r?)(?: (?:na internet|na web|no google|online))?(?: por| sobre)?`,
};
const asking = code => kept(`^${LEAD}(${VERBS.en}${code !== "en" && VERBS[code] ? `|${VERBS[code]}` : ""})[ :,]+(.+)$`, "iu");
// "When did Apollo 11 land? Look it up."
const POLITE = String.raw`(?:(?:can|could|would|will) you |please |and |then |just |go )*`, CLOSE = String.raw`(?: (?:for me|please|online|on (?:the )?(?:web|internet|google)))*[\s.!?]*$`;
// Said aloud there is no comma, and "look it up" at the end can mean nothing else.
const AFTER_PLAIN = new RegExp(String.raw`^(.{6,}?)[\s,.;:!?–—-]+${POLITE}(?:look (?:it|that|this) up|google (?:it|that))${CLOSE}`, "iu");
const AFTER_MARKED = new RegExp(String.raw`^(.{6,}?)\s*[,.;:!?–—-]+\s*${POLITE}(?:look up (?:it|that)|search (?:for )?(?:it|that)?(?: ?(?:on )?(?:the )?(?:web|internet|net|online))?|check (?:it |that )?online)${CLOSE}`, "iu");
// "Look it up", said about the question before.
const AGAIN = new RegExp(`^${LEAD}(?:look (?:it|that|this) up|look up (?:it|that|this)|search (?:for )?(?:it|that)(?: (?:on )?(?:the )?(?:web|internet|net|online))?|search (?:the )?(?:web|internet|net)(?: for (?:it|that))?|google (?:it|that)|check (?:it |that )?online)(?: (?:for me|please|online|on (?:the )?(?:web|internet|google)|instead|then))*[\\s.!?]*$`, "iu");
// "Look up at the sky" and "Google Maps" are no searches.
const NOT_A_SEARCH = {
  "look up": /^(?:at|from|to|and|into|in the sky|high|there)\b/i,
  google: /^(?:maps?|drive|docs?|sheets?|slides|translate|chrome|photos|earth|play|pixel|home|nest|calendar|mail|meet|account|assistant|lens|pay|wallet|is|was|has|had|does|did|will|can|and|or|inc|llc|stock|shares|search)\b|^['’]s\b/i,
};
// Her own files, notes, chats and people: other parts of the app look there.
const OWN_WORDS = {
  en: String.raw`my|mine|our|ours|me|(?<!\b(?:war|part|type|phase|class|volume|chapter|act|apollo) )i|i'm|i've|we|your|yours`,
  es: String.raw`mi|mis|mío|mía|nuestr[oa]s?`, fr: String.raw`mon|ma|mes|notre|nos|moi`, de: String.raw`mein\w*|unser\w*|mir|mich`,
  it: String.raw`mio|mia|miei|mie|nostr[oaie]`, pt: String.raw`meus?|minhas?|noss[oa]s?`,
};
// "us" is the owner, "US" is a country.
const own = (text, code) => new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${OWN_WORDS.en}${code !== "en" && OWN_WORDS[code] ? `|${OWN_WORDS[code]}` : ""})(?![\p{L}\p{N}])`, "iu").test(text) || /\bus\b/.test(text)
  || /\p{Lu}[\p{L}-]+['’]s (?:phone|cell|number|address|e-?mail|birthday|house|contact)\b/u.test(text);
const HERE = /\b(?:in|on|from|inside|within) (?:this|that|these|those|the) (?:files?|documents?|docs?|pdfs?|pages?|folders?|chats?|conversations?|photos?|pictures?|images?|lists?|notes?|pc|computer|laptop|phone|screen|globe|map|whiteboard|recording|transcript|video)\b/i;
// "Search for the invoice from Acme" means her files, unless the web is named.
const KEPT = /\b(?:files?|folders?|documents?|docs?|pdfs?|spreadsheets?|invoices?|receipts?|notes?|e-?mails?|messages?|chats?|conversations?|reminders?|calendar|contacts?|downloads?|desktop)\b/i;
const NAMES_THE_WEB = /\b(?:web|internet|net|google|duckduckgo|online)\b/i;
const TAIL = /(?:[\s,]+(?:for me|please|thanks|thank you|online|right now|real quick|quickly|on (?:the )?(?:web|internet|net)|on google|en (?:internet|la web|google)|sur (?:internet|le web|google)|im (?:internet|netz)|bei google|su (?:internet|google)|na (?:internet|web)|no google|por favor|s'il (?:te|vous) pla[iî]t|bitte|per favore))+[\s.!?]*$/iu;

/** The words of a search: letters, digits and spaces, as the gate wants them. */
export function searchWords(text) {
  const words = String(text ?? "").replace(TAIL, "").replace(/[^\p{L}\p{N} '’-]+/gu, " ").replace(/(?:^|\s)['’-]+|['’-]+(?=\s|$)/g, " ").replace(/\s+/g, " ").trim();
  return words.length >= 3 && words.length <= 180 && /\p{L}{2}/u.test(words) ? words : "";
}

const RECORD = /\b(?:tallest|longest|oldest|biggest|largest|smallest|highest|deepest|fastest|slowest|heaviest|shortest|widest|richest|youngest|hottest|coldest|driest|wettest|busiest|deadliest|rarest|steepest|most (?:populous|populated|expensive|visited|spoken|venomous|poisonous|dangerous|valuable|watched|remote|powerful|active|common))\b/i;
const OF_THE_WORLD = /\b(?:in the (?:whole |entire )?world|on earth|on the planet|in (?:human |recorded |all of )?history|of all time|ever (?:built|made|recorded|measured|found|lived|sold|caught|grown)|on record|world record)\b|\bworld['’]s\b/i;
const QUESTION = /^(?:what|which|who|where|when|how|name|tell me|do you know|is|are|was)\b|\?\s*$/i;
/** "What is the tallest lighthouse in the world?" */
const asksForRecord = said => said.length <= 160 && QUESTION.test(said) && RECORD.test(said) && OF_THE_WORLD.test(said) && !/\n/.test(said);

// PHONE-2B-1: what changes, or what people say about a thing. A phone's small
// brain answers these from an old memory, or invents them.
const FRESH = [
  /\bwho(?:['’]s| is| are)? (?:the )?(?:current |new |now )?(?:president|vice president|prime minister|king|queen|pope|chancellor|ceo|mayor|governor|head coach|champions?)\b/i,
  /\b(?:latest|newest|current|most recent) (?:version|release|model|price|news|score|update)\b/i,
  /\b(?:is|are|has|have) (?:the )?(?:new )?.{2,60}\b(?:out|released|open|closed|on sale) (?:yet|now|today|tonight)\b/i,
  /^(?:when|what time) (?:does|do|is|are) .{2,60}\b(?:open|close|come out|start)\b/i,
  /\bwho (?:won|is winning)\b.*\b(?:last|yesterday|this|today|tonight|20[2-9]\d)\b/i,
  /\bhow much (?:does|do|is|are) .{2,60}\b(?:cost|worth)\b/i,
  /^(?:find|show|get)(?: me)? (?:some )?reviews? (?:of|for|on)\b/i,
  // "Yellowstone winter hours", "what are the holiday hours of the library". "How many hours" and "the last 24 hours" are no such thing.
  /^(?:(?:what(?:['’]?s|['’]?re| is| are) )?(?:the )?)?(?!how |in |for |after |\d|my |our |many |few |some |two |three )(?:[\p{L}'’&-]+ ){0,5}(?:opening|store|shop|business|visiting|winter|summer|holiday|weekend|sunday|saturday) hours(?: (?:of|for|at) .{2,60})?[\s.?!]*$/iu,
  // "What are the best board games of 2026": a year her model never read about.
  /^(?:(?:what|which|who)(?:['’]?s|['’]?re| is| are| were)? |(?:show|give|tell) me |list )?(?:the )?(?:\d+ |ten |five )?(?:best|top|newest|most popular|highest[- ]rated|biggest)\b.{2,80}\b(?:20(?:2[5-9]|[3-9]\d)|this year)[\s.?!]*$/i,
];
const changes = said => said.length <= 160 && FRESH.some(form => form.test(said));

// NOW-WORDS-1: figures and winners that Right now has no source for, and that
// no model can know: gas prices, mortgage rates, who won the last Super Bowl.
const EVENT = String.raw`super ?bowl|world series|stanley cup|nba (?:finals|championship|title)|(?:fifa )?world cup|champions league|masters|us open|wimbledon|french open|australian open|ryder cup|kentucky derby|daytona 500|indy 500|(?:last|latest) (?:grand prix|f1 race|ufc fight|nascar race)|heisman(?: trophy)?|oscars?|grammys?|(?:nba|nfl|mlb|nhl) mvp|(?:nba|nfl|mlb|nhl) draft`;
const NO_SOURCE = [
  new RegExp(String.raw`^who won (?:the )?(?:(?:last|latest|most recent|this|20\d\d)(?: year['’]?s)? )?(?:${EVENT})(?: (?:last|this) (?:year|night|week|weekend|season)| in 20\d\d| 20\d\d| yesterday| today)?[\s.?!]*$`, "i"),
  /^(?:what(?:['’]?s| is| are) )?(?:the )?(?:current |average |latest |today['’]?s )?(?:gas(?:oline)?|diesel|egg) prices?(?: (?:in|near|for) [\p{L} ,]{2,40}?)?(?: today| right now| now| this week)?[\s.?!]*$/iu,
  /^(?:what(?:['’]?s| is| are) )?(?:the )?(?:current |average |latest |today['’]?s )?(?:30[- ]year |15[- ]year )?(?:mortgage|interest|federal funds|fed|inflation|unemployment) rates?(?: (?:in|for) (?:the )?[\p{L} ,]{2,40}?)?(?: today| right now| now| this week)?[\s.?!]*$/iu,
  /^(?:(?:show|give|tell) me )?(?:the )?(?:latest |live |today['’]?s )?(?:golf|pga|tennis|atp|wta|f1|formula (?:1|one)|nascar|ufc|boxing|cricket|rugby) (?:scores?|results?|standings|leaderboard|rankings?)(?: today| right now| this week| this weekend)?[\s.?!]*$/i,
];
// NOW-REAL-1: and what was true last season, or this morning: who coaches a team, when a season starts, why a price fell.
const LEAGUE = String.raw`nfl|nba|mlb|nhl|wnba|mls|football|baseball|basketball|hockey|soccer|college (?:football|basketball)|premier league|nascar|f1|formula (?:1|one)`, END = String.raw`(?: (?:this|next) (?:year|season|week)| again| now| today| right now| 20\d\d)*[\s.?!]*$`;
const FALLS = "up|down|dropping|drop|falling|fall|crashing|crash|rising|so (?:high|low|expensive|cheap)|tanking|soaring|jumping|going (?:up|down)";
const LIVE = [
  /^how much (?:is|does|are) (?:(?:a )?gallon of |the )?(?:gas(?:oline)?|diesel)(?: cost)?(?: (?:per gallon|a gallon))?(?: (?:in|near|around) [\p{L} ,]{2,40}?)?(?: today| right now| now| these days| this week)?[\s.?!]*$/iu,
  new RegExp(String.raw`^(?:what (?:day|date|time) (?:is|are)|when(?:['’]?s| is| are| does| do| will))(?: the)?(?: next)? (?:(?:${LEAGUE}) (?:season|regular season|play-?offs?|post ?season|draft|preseason|finals|trade deadline|all[- ]star game)|(?:${LEAGUE})(?= (?:start|begin|end|be|come|going|over|back|on))|play-?offs|march madness|free agency|${EVENT})(?: (?:season|game|be|start|starts|begin|begins|end|ends|over|come back|back|going to start|on))*${END}`, "i"),
  new RegExp(String.raw`^why (?:is|are|did|has|have|does)(?: the)? (?:(?:us |stock |crypto |housing )*markets?|stocks|dow(?: jones)?|nasdaq|s ?& ?p(?: 500)?|bitcoin|ethereum|crypto|gold|silver|oil|gas(?:oline)?(?: prices)?|[\p{L}&]+ stock)(?: (?:keep|been|go|gone))? (?:${FALLS})(?: so (?:much|bad|badly|fast))?${END}`, "iu"),
  new RegExp(String.raw`^who(?:['’]?s| is| are)? (?:the )?(?:(?:current |new |starting )*(?:quarterback|qb|head coach|coach|manager|owner|goalie|captain|point guard|kicker) (?:of|for) the [\p{L} ]{3,30}|[\p{L} ]{3,30}?(?:['’]s?)? (?:starting )?(?:quarterback|qb|head coach|goalie|point guard|kicker)|(?:coaches|owns|manages) the [\p{L} ]{3,30})${END}`, "iu"),
];
const live = said => said.length <= 120 && LIVE.some(form => form.test(said));
const noSource = said => said.length <= 120 && NO_SOURCE.some(form => form.test(said));

/**
 * What to search for, or null when the message asks for no look-up.
 *   { query, kind: "asked" }   the owner said "look up", "search for", "google"
 *   { query, kind: "again" }   "look it up", about the question before (`before`)
 *   { query, kind: "record" }  a record of the world, searched without being asked to;
 *                              also what only the web knows today: gas prices, who won the
 *                              Super Bowl; with `fresh`, also what changes: who holds an office, prices, hours
 *   { query, kind: "live" }    what a season, a team or this morning changed: she is told when the web is off
 *   { query, kind: "places" }  MAP-TALK-1: "hotels in Denver", with no map of Denver here:
 *                              her model would make up names and addresses
 */
export function lookUpAsk(said, { before = "", code = "en", fresh = false } = {}) {
  const text = String(said ?? "").trim().replace(/\s+/g, " ");
  if (!text || text.length > 300 || /\n/.test(String(said).trim())) return null;
  if (AGAIN.test(text)) {
    const earlier = String(before ?? "").trim();
    if (!earlier || earlier.length > 300 || AGAIN.test(earlier) || own(earlier, code) || HERE.test(earlier)) return null;
    const query = searchWords(lookUpAsk(earlier, { code })?.query ?? earlier);
    return query ? { query, kind: "again" } : null;
  }
  const after = AFTER_PLAIN.exec(text) ?? AFTER_MARKED.exec(text), hit = after ? null : asking(code).exec(text);
  const what = (after ? after[1] : hit?.[2])?.replace(TAIL, "");
  if (what !== undefined) {
    const verb = hit?.[1].toLowerCase() ?? "";
    if (NOT_A_SEARCH[verb.replace(/^looking/, "look")]?.test(what) || own(what, code) || HERE.test(what)) return null;
    if (KEPT.test(what) && !NAMES_THE_WEB.test(after ? text.slice(after[1].length) : verb)) return null;
    // "Search for it", "google that": handled above when it is the whole message.
    if (/^(?:it|that|this|them|those|these)\b[\s.!?]*$/i.test(what)) return null;
    const query = searchWords(what);
    return query ? { query, kind: "asked" } : null;
  }
  if ((asksForRecord(text) || noSource(text) || fresh && changes(text)) && !own(text, code) && !HERE.test(text)) {
    const query = searchWords(text);
    return query ? { query, kind: "record" } : null;
  }
  if (live(text) && !own(text.replace(/\b(?:near|around) (?:me|us)\b/i, ""), code) && !HERE.test(text)) { const query = searchWords(text); return query ? { query, kind: "live" } : null; }
  if (text.length <= 120 && placesIn(text)) { const query = searchWords(text); return query ? { query, kind: "places" } : null; }
  return null;
}

/** Her first step, in the shape of a step she asks for herself. */
export const lookUpCall = query => Object.freeze({ id: "look-up-1", name: "web_fetch", arguments: JSON.stringify({ url: webSearchUrl(query) }) });

/** What the owner reads where the search step would stand, when web access is off. */
export const WEB_OFF_SEEN = "Web access is off in Settings, so nothing was looked up.";
// She says a note back almost word for word, so it is written the way she should say it.
const WEB_OFF = "\n\n(Nothing can be looked up now: web access is turned off in Settings. Begin with this sentence: \"I could not look this up, because web access is turned off in Settings.\" Then answer from what you know, and say plainly if you are not sure.)";
/** With web access off, a look-up that was asked for is not passed over in silence. */
export function withWebOffHint(messages, off) {
  const last = messages.at(-1);
  return off && last?.role === "user" ? [...messages.slice(0, -1), { ...last, content: last.content + WEB_OFF }] : messages;
}
