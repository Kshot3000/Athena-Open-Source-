/**
 * The leagues and teams Athena knows by name, for Right now and Sports and odds.
 * Pure data and one question: which team is meant.
 */
export const LEAGUES = Object.freeze([
  ["nfl", "NFL", "nfl|pro football|football"], ["nba", "NBA", "nba|basketball"], ["mlb", "MLB", "mlb|baseball"], ["nhl", "NHL", "nhl|hockey"], ["wnba", "WNBA", "wnba"],
  ["ncaaf", "College football", "college football|ncaa football|cfb"], ["ncaam", "College basketball", "college basketball|ncaa basketball|march madness"],
  ["epl", "Premier League", "premier league|epl|soccer"], ["ucl", "Champions League", "champions league|ucl"], ["laliga", "La Liga", "la liga"], ["mls", "MLS", "mls"],
].map(([id, label, words]) => Object.freeze({ id, label, words })));
const TEAMS = {
  nfl: "Cardinals,Falcons,Ravens,Bills,Panthers,Bears,Bengals,Browns,Cowboys,Broncos,Lions,Packers,Texans,Colts,Jaguars,Chiefs,Raiders,Chargers,Rams,Dolphins,Vikings,Patriots,Saints,Giants,Jets,Eagles,Steelers,49ers,Seahawks,Buccaneers,Titans,Commanders",
  nba: "Hawks,Celtics,Nets,Hornets,Bulls,Cavaliers,Mavericks,Nuggets,Pistons,Warriors,Rockets,Pacers,Clippers,Lakers,Grizzlies,Heat,Bucks,Timberwolves,Pelicans,Knicks,Thunder,Magic,76ers,Suns,Trail Blazers,Kings,Spurs,Raptors,Jazz,Wizards",
  mlb: "Diamondbacks,Braves,Orioles,Red Sox,Cubs,White Sox,Reds,Guardians,Rockies,Tigers,Astros,Royals,Angels,Dodgers,Marlins,Brewers,Twins,Mets,Yankees,Athletics,Phillies,Pirates,Padres,Giants,Mariners,Cardinals,Rays,Rangers,Blue Jays,Nationals",
  nhl: "Ducks,Bruins,Sabres,Flames,Hurricanes,Blackhawks,Avalanche,Blue Jackets,Stars,Red Wings,Oilers,Panthers,Kings,Wild,Canadiens,Predators,Devils,Islanders,Rangers,Senators,Flyers,Penguins,Sharks,Kraken,Blues,Lightning,Maple Leafs,Mammoth,Canucks,Golden Knights,Capitals,Jets",
  epl: "Arsenal,Aston Villa,Chelsea,Liverpool,Everton,Manchester City,Manchester United,Newcastle United,Tottenham Hotspur,West Ham United,Crystal Palace,Brighton",
  laliga: "Real Madrid,Barcelona,Atletico Madrid", mls: "Inter Miami,LA Galaxy,Atlanta United,Seattle Sounders",
};
const NICK = { niners: "49ers", sixers: "76ers", cavs: "Cavaliers", mavs: "Mavericks", wolves: "Timberwolves", blazers: "Trail Blazers", bucs: "Buccaneers", pats: "Patriots", jags: "Jaguars", yanks: "Yankees", "d-backs": "Diamondbacks", dbacks: "Diamondbacks",
  habs: "Canadiens", leafs: "Maple Leafs", "man city": "Manchester City", "man united": "Manchester United", "man utd": "Manchester United", spurs: "Spurs", tottenham: "Tottenham Hotspur", newcastle: "Newcastle United", "west ham": "West Ham United", barca: "Barcelona" };
const TEAM_LEAGUES = new Map();
for (const [league, names] of Object.entries(TEAMS)) for (const name of names.split(",")) TEAM_LEAGUES.set(name.toLowerCase(), { name, leagues: [...(TEAM_LEAGUES.get(name.toLowerCase())?.leagues ?? []), league] });
/** The places teams are named after, and the short ways to say them. */
const CITY = Object.fromEntries("arizona,atlanta,baltimore,buffalo,carolina,chicago,cincinnati,cleveland,dallas,denver,detroit,green bay,houston,indianapolis,jacksonville,kansas city,las vegas,los angeles,miami,minnesota,new england,new orleans,new york,philadelphia,pittsburgh,san francisco,seattle,tampa bay,tennessee,washington,boston,brooklyn,charlotte,golden state,indiana,memphis,milwaukee,oklahoma city,orlando,phoenix,portland,sacramento,san antonio,toronto,utah,colorado,st louis,oakland,san diego,texas,anaheim,calgary,columbus,edmonton,florida,montreal,nashville,new jersey,ottawa,san jose,vancouver,vegas,winnipeg".split(",").map(name => [name, name]));
Object.assign(CITY, { kc: "kansas city", la: "los angeles", ny: "new york", nyc: "new york", philly: "philadelphia", sf: "san francisco", okc: "oklahoma city", tampa: "tampa bay", "st. louis": "st louis", nola: "new orleans" });
const either = names => names.sort((a, b) => b.length - a.length).map(name => name.replace(/[.]/g, "\\.")).join("|");
/** A team in the middle of a sentence, with or without its city: "the Dallas Cowboys'". */
export const TEAM_IN_TEXT = new RegExp(`(?<![\\p{L}\\p{N}'-])(?:(${either(Object.keys(CITY))}) )?(${either([...TEAM_LEAGUES.keys(), ...Object.keys(NICK)])})(?:'s|')?(?![\\p{L}\\p{N}-])`, "iu");
const BARE = new RegExp(`^${TEAM_IN_TEXT.source}$`, "iu");
/** A team by nickname, or by its full name ("Chicago Bears"), or null. */
export function teamNamed(raw) {
  const hit = BARE.exec(raw.trim().replace(/^the /i, "")); if (!hit) return null;
  const said = hit[2].toLowerCase(), known = TEAM_LEAGUES.get(NICK[said]?.toLowerCase() ?? said);
  return { team: known.name, city: CITY[hit[1]?.toLowerCase()] ?? "", leagues: [...known.leagues] };
}
export const LEAGUE_WORDS = LEAGUES.map(league => league.words).join("|");
export const leagueNamed = text => LEAGUES.find(league => new RegExp(`^(?:${league.words})$`, "i").test(text))?.id;
