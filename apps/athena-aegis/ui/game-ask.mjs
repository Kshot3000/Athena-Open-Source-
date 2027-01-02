/**
 * NOW-WORDS-1: questions about games, the way people ask them.
 *
 * Pure module. It takes the teams and the day out of the sentence first, and
 * reads what is left: "what channel is @ game on". A sentence counts only when
 * nothing is left over that it does not know, so "the Giants game was fun" and
 * "are the dolphins smart" stay with Athena's model.
 */
import { RegExp } from "./kept-pattern.mjs";
import { LEAGUE_WORDS, leagueNamed, TEAM_IN_TEXT } from "./teams.mjs";

const DAYS = "sunday|monday|tuesday|wednesday|thursday|friday|saturday";
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|well)[ ,]+)*(?:athena[ ,]+)?(?:(?:please|quickly|just)[ ,]+)*(?:(?:can|could|would|will) you (?:please )?(?:tell|show|give) me |do you (?:happen to )?know |i (?:want|need|would like|'d like) to know |(?:tell|show|give) me |check |find(?: out)? |look up |any idea |i wonder )?(?:if |whether )?/;
const END = /(?:[ ,]+(?:please|athena|for me|do you know|then|by the way))+$/;
/** Lower case, short forms written out, nothing at the ends that says nothing. */
const plain = text => String(text ?? "").toLowerCase().replace(/[’‘`]/g, "'").replace(/[“”"]/g, "").replace(/\s+/g, " ").trim().replace(/[\s?.!]+$/, "")
  .replace(/\b(who|what|when|where|how)(?:'s|s)(?= )/g, "$1 is").replace(/\b(who|what|when|where|how)'?re(?= )/g, "$1 are").replace(/\b(who|how)'d(?= )/g, "$1 did").replace(LEAD, "").replace(END, "").trim();

const WHEN = [
  [new RegExp(` ?\\b(?:on |for )?(?:(this|next|last|coming|this coming|this past) )?(${DAYS})(?:'s)?(?: (?:night|afternoon|evening|morning)(?:'s)?)?\\b`), hit => ({ day: hit[2], ...(/last|past/.test(hit[1] ?? "") ? { past: true } : {}) })],
  [/ ?\b(?:tonight|today|this (?:evening|afternoon|morning))(?:'s)?\b/, () => ({ day: "today" })],
  [/ ?\btomorrow(?:'s)?(?: (?:night|afternoon|evening|morning)(?:'s)?)?\b/, () => ({ day: "tomorrow" })],
  [/ ?\b(?:last night|yesterday)(?:'s)?(?: (?:night|afternoon|evening))?\b/, () => ({ day: "yesterday" })],
  [/ ?\b(?:on |over )?(?:(last) |this |the )weekend(?:'s)?\b/, hit => ({ day: "weekend", ...(hit[1] ? { past: true } : {}) })],
  [/ ?\b(?:so far )?(?:this|the) (?:season|year)(?: so far)?\b| ?\bso far\b/, () => ({ season: true })],
  [/ ?\b(?:right now|now|currently|at the moment|(?:this|last|next|this past) week)\b/, () => ({})],
];
/** Takes the day out: "are the bears playing sunday" is "are the bears playing" and sunday. */
function dayTaken(text) {
  for (const [pattern, make] of WHEN) { const hit = pattern.exec(text); if (hit) return { rest: text.replace(hit[0], " ").replace(/\s+/g, " ").trim(), ...make(hit) }; }
  return { rest: text };
}

const G = "(?: (?:game|match|matchup))?", ONE = "(?:the )?@", TWO = `${ONE} ?(?:and|vs\\.?|v|versus|at|against|or|to|-|/|,)? ?(?:the )?@`, SIDE = `(?:the )?(?:last |latest |next |big |playoff )?(?:${TWO}|@)${G}`;
const make = source => new RegExp(`^(?:${source})$`);
// Names that are birds, weather or bills first: a bare "where can I see the stars" is not about hockey.
const COMMON = /^(?:stars|lightning|thunder|heat|magic|wild|jazz|suns|kings|sharks|ducks|penguins|dolphins|bears|lions|tigers|eagles|cardinals|panthers|jets|bills|saints|angels|rays|flames|avalanche|hurricanes|blues|twins|pirates|rockets|chelsea|liverpool|barcelona|brighton|hawks|falcons|ravens|seahawks|hornets|bucks|rams|colts|broncos|cubs|spurs|nuggets|browns|reds|royals|mammoth|kraken|devils|senators|capitals|predators|giants|titans|vikings|rangers)$/;
/** What is asked, by the shape of what is left. The first that fits is it. */
const ASKS = [
  ["lead", [`who is (?:winning|ahead|leading|up|losing)(?: in)? ${SIDE}`, `(?:is|are) ${ONE} (?:winning|losing|ahead|behind|leading)(?:${G})?`]],
  ["tv", [`(?:what|which) (?:tv )?(?:channel|network|station|streaming service|service|app|channels) (?:is|are|has|shows|is showing|have|will show|will)(?: got)? ${SIDE}(?: be)?(?: on| playing on)?`, `(?:where|how) (?:can|do|could|should) (?:i|we|you) (?:watch|stream|see|catch|find) ${SIDE}(?: on tv| live| online)*`, `(?:what|which) (?:tv )?(?:channel|network|station) ${SIDE} (?:is|are) on`, `where is ${SIDE} (?:on|streaming|showing|on tv|playing on tv)`,
    `(?:is|are|will) ${SIDE}(?: be)? (?:on )?(?:tv|television|regular tv)`, `(?:is|are|will) ${SIDE}(?: be)? on (?:tv|television|espn|fox|cbs|nbc|abc|netflix|prime|peacock)`, `what is ${SIDE} on`]],
  ["state", [`(?:is|was) ${SIDE} (?:over|done|finished|on|still on|still going|still playing)(?: yet| already)?`, `(?:did|has|does) ${SIDE} (?:end|ended|finish|finished|start|started|begin|begun|over)(?: yet| already)?`]],
  ["record", [`(?:what is )?${ONE} (?:win loss |win-loss |season |overall )?record`, `(?:what is )?the record (?:of|for) ${ONE}`, `how many (?:games|wins|losses)(?: (?:do|does|have|has|did|are|is))? ${ONE}(?: (?:have|has|got|won|lost|win|lose|at))*`,
    `(?:what place|where|how) (?:are|is) ${ONE}(?: ranked| placed| in| standing)? ?(?:in )?(?:the |their )?(?:standings|division|league|table|conference|rankings)?`, `(?:are|is) ${ONE} (?:any )?good`, `how good are ${ONE}`, `what place (?:are|is) ${ONE}(?: in)?`, `how (?:have|has) ${ONE} (?:been )?(?:doing|playing|done|played)`]],
  ["schedule", [`(?:what is )?${ONE} (?:upcoming |full |game )?(?:schedule|games|fixtures|calendar)`, `(?:what is )?the schedule (?:of|for) ${ONE}`, `(?:when|what) (?:are|is) ${ONE} (?:next |upcoming )?games`, `who (?:do|does) ${ONE} (?:have|play) (?:coming up|left|next few games)`]],
  ["beat", [`did ${ONE} (?:beat|defeat|win against|win over|lose to|lose against) ${ONE}`]],
  ["result", [`who (?:won|beat who|lost)(?: in| between)? ${SIDE}`, `how did ${SIDE} (?:go|end|end up|turn out|finish|play out)`, `(?:what (?:is|was) )?(?:the )?(?:any )?(?:final |latest |live |current )*score(?:s)? (?:of|for|in|on|from|between) ${SIDE}`, `(?:what (?:is|was) )?${SIDE} (?:final )?(?:score|result|results)`,
    `who (?:did )?${ONE} (?:beat|play|lose to|face|win against|lost to)(?: last)?`, `who (?:beat|defeated|did beat) ${ONE}`, `did ${ONE} (?:win|lose|play)(?: (?:their|the) (?:last )?game)?`, `how did ${ONE} do`, `how (?:are|is) ${ONE} (?:doing|playing)`]],
  // "Do you know when the Bears play", after the first words are gone.
  ["next", [`(?:when|what time|what day) ${SIDE} (?:is|are|starts?|begins?|plays?|is on)(?: next| again)?`, `(?:when|what time|what day)(?: (?:is|does|do|are|will))? ${SIDE}(?: (?:be|start|starts|begin|on|play|playing|kick off|kickoff|tip off|tipoff|happening))?(?: next| again)?`, `(?:when|what time|what day) (?:do|does|are|is|will) ${ONE} (?:play|playing|face|facing|meet|meeting)(?: against)? ${ONE}(?: next| again)?`,
    `(?:when|what time) (?:is|does) (?:kick ?off|tip ?off|the game)(?: (?:for|in|of))? ${SIDE}(?: start| begin)?`, `(?:do|does|are|is|will) ${ONE} (?:play|playing|have a game|got a game)(?: ${"(?:against |at )?"}${ONE})?`, `who (?:do|does|are|is|will) ${ONE} (?:play|playing|face|facing|up against)(?: against)?(?: next)?`, `is there an? ${ONE} (?:game|match)`]],
  ["pair", [TWO + G]],
].map(([about, forms]) => [about, forms.map(make)]);

const same = (a, b) => a.leagues.filter(id => b.leagues.includes(id));
/** Teams in the sentence, and the sentence with "@" in their place. */
function teamsTaken(text, teamNamed) {
  const found = []; let rest = text;
  for (let hit; found.length < 3 && (hit = TEAM_IN_TEXT.exec(rest));) { found.push(teamNamed(hit[0].replace(/'s?$/, ""))); rest = `${rest.slice(0, hit.index)}@${rest.slice(hit.index + hit[0].length)}`; }
  return { teams: found, rest };
}

/**
 * A question about one team or two, or null.
 *   about    what is asked, when it is more than "how did they do": lead, tv, state, record, schedule, beat, result, next, pair
 *   against  the other team
 *   day      today, tomorrow, yesterday, weekend or a day by its name; `past` when it is behind us
 */
export function parseTeamAsk(text, teamNamed) {
  const said = plain(text); if (!said || said.length > 120) return null;
  const { teams, rest: marked } = teamsTaken(said, teamNamed); if (!teams.length || teams.length > 2) return null;
  // "How are my Bulls doing" is about the team, "how are my twins doing" is not.
  const mine = /\b(?:my|our) (?=@)/.test(marked); if (mine && !teams[0].city && COMMON.test(teams[0].team.toLowerCase())) return null;
  let { rest, day, past, season } = dayTaken(marked.replace(/\b(?:my|our) (?=@)/g, "the ")), leagues = teams[1] ? same(...teams) : teams[0].leagues;
  // "The New York Giants baseball game".
  const sport = new RegExp(`(?:the )?\\b(${LEAGUE_WORDS})\\b (?=@)|(?<=@) (${LEAGUE_WORDS})\\b`).exec(rest), only = sport && leagueNamed(sport[1] ?? sport[2]);
  if (only && leagues.includes(only)) { leagues = [only]; rest = rest.replace(sport[0], sport[1] ? "the " : "").replace("the the ", "the "); }
  if (!leagues.length) return null;
  let about = ASKS.find(([, forms]) => forms.some(form => form.test(rest)))?.[0]; if (!about) return null;
  if (!season && about === "result" && /^how (?:are|is)\b/.test(rest) && !teams[0].city && teams[0].leagues.some(id => ["epl", "laliga"].includes(id))) return null;
  if (season && about === "result" && teams.length === 1) about = "record";
  const game = /\b(?:game|match|matchup|tv|channel|score)\b/.test(rest), pair = teams.length === 2;
  if (!game && !pair && !teams[0].city && COMMON.test(teams[0].team.toLowerCase()) && (about === "tv" || about === "state" || about === "lead" && /^who is up/.test(rest) || /\bgood$/.test(rest))) return null;
  // "How is Barcelona", "where are the Bears": the place, the band or the animal.
  if (about === "record" && !season && /^(?:how|where) (?:are|is) (?:the )?@(?: in)?$/.test(rest)) return null;
  // "Is Chelsea on": a person.
  if (about === "state" && !game && !pair) return null;
  const behind = past || ["beat", "result"].includes(about) || /^(?:did|who (?:won|beat)|how did|what was)\b/.test(rest), first = teams[0];
  // A day nobody needs told back: "today" and "last night" are read from the answer's own dates, a day by its name is not.
  const named = day && !["today", "yesterday"].includes(day);
  return { kind: "team", team: first.team, city: first.city, leagues: [...leagues], ...(pair ? { against: teams[1].team } : {}),
    ...(["result", "next", "pair"].includes(about) ? pair ? { about: about === "pair" ? "result" : about } : {} : { about }),
    ...(about === "next" ? { ahead: day === "today" ? "today" : "next" } : {}), ...(named ? { day, ...(behind ? { past: true } : {}) } : {}), ...(about === "beat" && /\blose\b/.test(rest) ? { lost: true } : {}) };
}

const L = `(${LEAGUE_WORDS}|sports?|sporting)`;
const LEAGUE_ASKS = [`(?:the |any |all |all the )?${L} (?:games?|match(?:es)?|scores?|results?|schedule|scoreboard)(?: on| playing)?`, `(?:what|which|any) (?:good |big )?(?:${L} )?(?:games?|match(?:es)?)(?: are| is)?(?: on| playing| there)?(?: tv)?`,
  `(?:is|are|will) there (?:be )?(?:any |an? )?(?:good |big )?(?:${L}(?: games?| match(?:es)?)?|games?)(?: on| playing)?(?: tv)?`, `(?:is|are) (?:any )?${L}(?: games?)? (?:on|playing)(?: tv)?`, `any ${L}(?: on)?(?: tv)?`, `who (?:won|played|is playing|plays|all is playing)(?: in)? (?:the )?${L}(?: games?)?`, `who (?:plays|is playing|played|won)(?: on)?`, `(?:what are )?the ${L} (?:games?|scores?)`].map(make);
const NIGHT = new RegExp(`^(?:who (?:plays|is playing|is on|won|played)(?: on| in)? |when is |what (?:is|game is)(?: on)? |what time (?:is|does) |who has )?(?:the )?(sunday|monday|thursday) night football(?: game)?(?: this week)?(?: start| on| today| tonight)*$`);
/** Games of a league on a day: "what NFL games are on Sunday", "who plays Monday night football". */
export function parseLeagueDay(text) {
  const said = plain(text); if (!said || said.length > 100) return null;
  const night = NIGHT.exec(said); if (night) return { kind: "topic", topic: "sports", league: "nfl", day: night[1], night: true, ...(/\bwon|played\b/.test(said) ? { past: true } : {}) };
  const { rest, day, past, season } = dayTaken(said); if (!day || season) return null;
  for (const form of LEAGUE_ASKS) {
    const hit = form.exec(rest); if (!hit) continue;
    const league = leagueNamed(hit[1] ?? "");
    // "Who won yesterday" may be an election, "who plays on Friday" a band.
    if (!hit[1] && /^who\b/.test(rest) && !(day === "today" && /^who (?:plays|is playing)/.test(rest))) return null;
    return { kind: "topic", topic: "sports", ...(league ? { league } : {}), ...(day === "today" || day === "yesterday" && !league ? {} : { day }), ...(past || day !== "yesterday" && /\b(?:won|played|results?|scores?)\b/.test(rest) ? { past: true } : {}) };
  }
  return null;
}

const named = (last, team = last.team) => `the ${last.city && team === last.team ? `${last.city} ` : ""}${team}`;
/** "What channel is it on?", "who are they playing", "and the Bears?" after a question about a game, or null. */
export function followGame(text, last, parse, teamNamed) {
  if (last?.kind !== "team") return null;
  const said = plain(text).replace(/^(?:and|ok|okay|so|then|but)[ ,]+/, ""); if (!said || said.length > 80) return null;
  const swap = /^(?:(?:what|how) about|and)? ?(?:the )?(.{3,30})$/.exec(said), other = swap && teamNamed(swap[1]);
  if (other) { const { against: _, ...rest } = last; return { ...rest, ...other, ...(rest.about === "beat" ? { about: "result" } : {}), kind: "team" }; }
  const team = named(last), game = `${last.against ? `${team} ${last.against}` : team} game`;
  const asks = said === "who is winning" || said === "who won" ? `${said} ${game}` : /^(?:what (?:is|was) )?the (?:final )?score$/.test(said) ? `${said} of ${game}` : /^what (?:channel|network)$/.test(said) ? `${said} is ${game} on` : /^(?:what time|when)$/.test(said) ? `when is ${game}`
    : /^when is the next (?:game|one)$/.test(said) ? `when is the next ${last.team} game` : /\b(?:they|them|their)\b/.test(said) ? said.replace(/\btheir (?=game\b)/, `${team} `).replace(/\btheir\b/, team).replace(/\b(?:they|them)\b/, team) : /\b(?:it|the game|that game)\b/.test(said) ? said.replace(/\b(?:it|the game|that game)\b/, game) : "";
  const next = asks && parse(asks); return next?.kind === "team" ? { ...next, ...(next.team === last.team ? { leagues: last.leagues } : {}) } : null;
}
