/**
 * SPORTS-ODDS-1: when the owner asks for sports odds, a table, or what a bet
 * would pay. Pure module. A sentence counts only when it names a league, a team
 * or a title known here: "what are the odds of rain" is not one of these.
 * Plain scores and "did the Lakers win" stay with Right now.
 */
import { RegExp } from "./kept-pattern.mjs";
import { LEAGUES, teamNamed } from "./now-ask.mjs";
import { TABLES, TITLES } from "./odds-feeds.mjs";
import { american, breakEven, decimal, payout, percent, signed } from "./odds-math.mjs";

const tidy = text => String(text ?? "").trim().replace(/[’‘]/g, "'").replace(/[−–]/g, "-").replace(/\s+/g, " ").replace(/[\s?.!]+$/, "");
const LEAD = "(?:(?:hey |hi |ok |okay )?athena[, ]+)?(?:please )?(?:(?:can|could|would|will) you )?(?:please )?(?:(?:show|tell|give|get|find|check|look up|pull up|open)(?: me| us)?(?: up)? )?";
const WHEN = "(?: (?:today|tonight|tomorrow|now|right now|this week|this weekend|this season|this year|currently|next|please|on (?:sun|mon|tues|wednes|thurs|fri|satur)day))*";
const make = source => new RegExp(`^${LEAD}${source}${WHEN}$`, "i");
const ODDS = "(?:(?:betting |gambling |sports ?book |polymarket |prediction market |vegas |live |latest |current )*(?:odds|lines?|spreads?|point spreads?|money ?lines?|over[ -/]?unders?|totals?|chances|betting|prediction markets?|probabilit(?:y|ies)))";
const WORDS = LEAGUES.map(league => league.words).join("|");
const leagueOf = text => LEAGUES.find(league => new RegExp(`^(?:the )?(?:${league.words})(?: games?)?$`, "i").test(String(text ?? "").trim()))?.id ?? "";

const TITLE_WORDS = [
  ["nfl", "super ?bowl|nfl (?:title|championship)"], ["nba", "nba (?:title|championship|finals)|nba"], ["mlb", "world series|mlb (?:title|championship)"], ["nhl", "stanley cup|nhl (?:title|championship)"],
  ["ncaaf", "(?:college football|cfp|cfb) (?:title|championship|national championship|playoffs?)"], ["ncaam", "march madness|(?:college basketball|ncaa) (?:title|championship|tournament|national championship)"],
  ["epl", "premier league(?: title)?|epl(?: title)?"], ["laliga", "la ?liga(?: title)?"], ["ucl", "champions league(?: title| final)?|ucl"],
];
const TITLE = TITLE_WORDS.map(([, words]) => words).join("|"), titleOf = text => TITLE_WORDS.find(([, words]) => new RegExp(`^(?:${words})$`, "i").test(text))?.[0] ?? "";
const FAVORITE = "(?:favorites?|favourites?|favored|favoured|likely|expected|supposed|predicted|going)";

const OPEN = make("(?:the )?(?:sports? (?:and|&) odds|sports?(?: (?:tool|betting|odds|lines?|gambling|book))|(?:sports? )?betting(?: odds| lines?| page| tool)?|(?:betting|gambling) (?:odds|info|information)|(?:sports? )?odds(?: page| tool)?|sports? prediction markets?)(?: page| tool| view)?");
const LEAGUE_ODDS = [make(`(?:what(?:'s| are| is) )?(?:the |any |all )?(?:today's |tonight's |this week's )?(${WORDS})(?: games?)? ${ODDS}`), make(`(?:what(?:'s| are| is) )?(?:the |any |all )?(?:today's |tonight's )?${ODDS} (?:for|on|in|of) (?:the |tonight's |today's |this week's )?(${WORDS})(?: games?| slate)?`)];
const TITLE_ODDS = [make(`(?:what(?:'s| are| is) )?(?:the )?(${TITLE}) (?:odds|favorites?|favourites?|futures|chances|contenders?|prediction markets?)`), make(`(?:what(?:'s| are| is) )?(?:the )?(?:odds|favorites?|favourites?|futures|chances|prediction markets?) (?:for|on|to win|of winning) (?:the |this year's )?(${TITLE})`),
  make(`who(?:'s| is| are| will| 's)?(?: the)?(?: most)?(?: ${FAVORITE})?(?: to)? win(?:ning)? (?:the |this year's )?(${TITLE})`)];
const TEAM_TITLE = [make(`(?:what(?:'s| are| is) )?(?:the )?(?:odds|chances|probability)(?: that| of| for)? (?:the )?(.{3,30}?)(?: to| will| of)? win(?:ning|s)? (?:the |this year's )?(${TITLE})`), make(`(?:will|can|are|is|could)(?: the)? (.{3,30}?)(?: going to| gonna)? win (?:the |this year's )?(${TITLE})`), make(`(?:the )?(.{3,30}?)(?:'s?)? (${TITLE}) (?:odds|chances)`)];
const GAME = "(?: games?| match(?:up)?)?";
const TEAM_ODDS = [
  make(`(?:what(?:'s| are| is) )?(?:the )?${ODDS}(?: for| on| in| of| that)?(?: the)? (.{3,60}?)${GAME}`),
  make(`(?:what(?:'s| are| is) )?(?:the )?(.{3,60}?)(?:'s?)?${GAME} ${ODDS}`),
  make(`who(?:'s| is)? ${FAVORITE}(?: to win)?(?: in| between|,)? (?:the )?(.{3,60}?)${GAME}`),
  make(`who(?:'s| is| will)?(?: going to| gonna)? win(?:s)? (?:the )?(.{3,60}?)${GAME}`),
  make(`(?:are|is)(?: the)? (.{3,40}?) (?:the )?(?:favorites?|favourites?|favored|favoured|underdogs?)(?: to win)?`),
  make(`(?:will|can)(?: the)? (.{3,40}?) win(?: (?:their|the|its) (?:next )?game)?`),
  make(`how likely (?:are|is|will)(?: it (?:that )?)?(?: the)? (.{3,40}?)(?: going)?(?: to)? win(?:ning)?`),
  make(`what(?:'s| does| is)? (?:polymarket|the prediction markets?|vegas|the bookies|draftkings)(?: say| think| saying| have)?(?: about| on| for)? (?:the )?(.{3,60}?)${GAME}`),
];
const TABLE = [make(`(?:what(?:'s| are| is) )?(?:the )?(${WORDS}) (?:standings?|table|rankings)`), make(`(?:what(?:'s| are| is) )?(?:the )?(?:standings?|table|rankings) (?:in|for|of) (?:the )?(${WORDS})`)];
const NEWS = make(`(?:what(?:'s| is) )?(?:the )?(?:latest )?(?:sports? and odds|sports page) news`);
/** "Bills vs Broncos", "the Bills at the Broncos": the first team known here finds the game. */
function teamsIn(text) {
  const parts = text.replace(/ (?:to win|win|winning|beat|cover).*$/i, "").replace(/ (?:today|tonight|tomorrow).*$/i, "").split(/ (?:vs?\.?|versus|at|against|and|or|over|beating) (?:the )?|, ?/i).map(part => part.trim()).filter(Boolean);
  if (!parts.length || parts.length > 2) return null;
  const known = parts.map(teamNamed), first = known.find(Boolean); if (!first || known.some(team => !team) && parts.length === 1) return null;
  const other = parts.length === 2 ? parts[known.indexOf(first) ? 0 : 1] : "", second = parts.length === 2 ? known[known.indexOf(first) ? 0 : 1] : null;
  const leagues = second ? first.leagues.filter(id => second.leagues.includes(id)) : first.leagues;
  return { ...first, leagues: leagues.length ? leagues : first.leagues, ...(other ? { against: second?.team ?? other.replace(/^the /i, "").slice(0, 40) } : {}) };
}

const STAKE = "\\$?(\\d{1,7}(?:,\\d{3})*(?:\\.\\d{1,2})?) ?(?:dollars?|bucks)?", PRICE = "([+-] ?\\d{3,5}|plus \\d{3,5}|minus \\d{3,5})";
const SUM = [make(`(?:how much|what)(?: money)? (?:does|would|will|do i win if i|would i win if i|could|can)? ?(?:an? )?(?:bet |put |place |win )?(?:an? )?${STAKE}(?: bet)? (?:on|at|with) (?:odds of )?${PRICE}(?: odds)?(?: (?:pay|win|return|make|pay out|get me))?(?: out)?`), make(`(?:payout|winnings?) (?:for|on|of) (?:a |an )?${STAKE}(?: bet)? (?:on|at) ${PRICE}`)];
const MEANS = [make(`what (?:does|do|is|are) (?:odds of )?${PRICE}(?: odds)?(?: mean| in (?:percent|decimal|probability))?(?: in betting)?`), make(`convert ${PRICE}(?: odds)?(?: to| into| in) (?:a )?(?:percent(?:age)?|decimal|probability|chance)`)];
const oddsSaid = text => american(text.replace(/plus /i, "+").replace(/minus /i, "-").replace(/ /g, ""));

/** @returns {{kind: string} | null} what to open, or a sum to answer at once */
export function parseOddsRequest(text) {
  if (/[\n\r]/.test(String(text ?? "").trim())) return null;
  const ask = tidy(text); if (!ask || ask.length > 140) return null;
  for (const pattern of SUM) { const hit = pattern.exec(ask), odds = hit && oddsSaid(hit[2]), stake = hit && Number(hit[1].replace(/,/g, "")); if (odds && stake > 0) return { kind: "sum", stake, odds }; }
  for (const pattern of MEANS) { const hit = pattern.exec(ask), odds = hit && oddsSaid(hit[1]); if (odds && (/mean|percent|decimal|probab|chance|odds|bet/i.test(ask))) return { kind: "sum", stake: 0, odds }; }
  if (OPEN.test(ask)) return { kind: "open" };
  if (NEWS.test(ask)) return { kind: "open", tab: "news" };
  for (const pattern of TEAM_TITLE) { const hit = pattern.exec(ask), found = hit && teamNamed(hit[1]), league = hit && titleOf(hit[2]); if (found && league && found.leagues.includes(league)) return { kind: "title", league, team: found.team, city: found.city }; if (found && league === "ucl") return { kind: "title", league, team: found.team, city: found.city }; }
  for (const pattern of TITLE_ODDS) { const hit = pattern.exec(ask), league = hit && titleOf(hit[1]); if (league && !(pattern === TITLE_ODDS[0] && leagueOf(hit[1]))) return { kind: "title", league }; }
  for (const pattern of TABLE) { const hit = pattern.exec(ask), league = hit && leagueOf(hit[1]); if (league && TABLES.includes(league)) return { kind: "table", league }; }
  for (const pattern of LEAGUE_ODDS) { const hit = pattern.exec(ask), league = hit && leagueOf(hit[1]); if (league) return { kind: "games", league }; }
  for (const pattern of TEAM_ODDS) { const hit = pattern.exec(ask), found = hit && teamsIn(hit[1]); if (found) return { kind: "team", ...found }; }
  return null;
}
/** The page's own box: a league, a team, or a name to look for in the games. */
export function parseOddsQuery(text) {
  const ask = tidy(text).slice(0, 80); if (!ask) return null;
  const said = parseOddsRequest(ask); if (said && said.kind !== "sum") return said;
  const league = leagueOf(ask) || titleOf(ask); if (league) return leagueOf(ask) ? { kind: "games", league } : { kind: "title", league };
  const team = teamsIn(ask); return team ? { kind: "team", ...team } : { kind: "find", name: ask };
}
export const titleName = league => TITLES[league] ?? "";
const dollars = value => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: Number.isInteger(value) ? 0 : 2 }).format(value);
/** "$20 at −150 pays $33.33": worked out here, never by the model. */
export function sumAnswer({ stake, odds }) {
  const even = `A bet at ${signed(odds)} has to win ${percent(breakEven(odds))} of the time to come out even.`;
  if (!stake) return `${signed(odds)} means that ${odds > 0 ? `a $100 bet wins ${dollars(odds)}` : `you bet ${dollars(-odds)} to win $100`}. In decimal odds that is ${decimal(odds).toFixed(2)}. ${even}`;
  const { back, profit } = payout(stake, decimal(odds));
  return `${dollars(stake)} at ${signed(odds)} pays ${dollars(back)} if it wins: your ${dollars(stake)} back and ${dollars(profit)} on top. ${even}`;
}
