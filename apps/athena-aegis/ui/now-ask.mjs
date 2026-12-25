/**
 * LIVE-NOW-1: what the owner is looking up, from plain words.
 *
 * Pure module. It recognises the things people look up most (weather,
 * scores, prices, headlines) and names one lookup, or returns null so the
 * message goes to Athena's model as usual. It never guesses: "the price of
 * milk" is not a stock and "how do I weather a storm" is not a forecast.
 */
import { parseMoneyAbroad } from "./money-abroad.mjs";
import { followWeather, INDOORS, NOT_A_PLACE, parseWeatherAsk, PRONOUN } from "./weather-ask.mjs";

const tidy = text => String(text ?? "").trim().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").replace(/[\s?.!]+$/, "");
const LEAD = "(?:(?:hey |hi |ok |okay )?athena[, ]+)?(?:please )?(?:(?:can|could|would|will) you )?(?:please )?(?:(?:show|tell|give|get|find|read|check|look up|pull up)(?: me| us)?(?: up)? )?";
const NOW = "(?: right now| now| today| currently| at the moment| this morning| this afternoon)?";
const make = source => new RegExp(`^${LEAD}${source}$`, "i");

export const TOPICS = Object.freeze([
  ["all", "Everything"], ["weather", "Weather"], ["sports", "Sports"], ["markets", "Stocks"], ["crypto", "Crypto"],
  ["top", "Top stories"], ["politics", "Politics"], ["war", "War"], ["us", "US"], ["world", "World"], ["business", "Business"],
  ["technology", "Tech"], ["science", "Science"], ["health", "Health"], ["entertainment", "Entertainment"],
].map(([id, label]) => Object.freeze({ id, label })));
export const NEWS_TOPICS = Object.freeze(TOPICS.slice(5).map(topic => topic.id));
const NEWS_WORDS = {
  top: "top|main|biggest|breaking|latest|general", politics: "politics|political|election|congress|white house|government", war: "war|wars|military|conflict|conflicts",
  us: "us|u\\.s|usa|american|national|america", world: "international", business: "business|finance|financial|economy|economic",
  technology: "tech|technology|ai", science: "science|space", health: "health|medical", entertainment: "entertainment|celebrity|movie|hollywood", sports: "sports?",
};

// ---- Prices ---------------------------------------------------------------
/** Coin id at CoinGecko, ticker, and the names people use. */
export const COINS = Object.freeze([
  ["bitcoin", "BTC", "bitcoin|btc"], ["ethereum", "ETH", "ethereum|ether|eth"], ["solana", "SOL", "solana|sol"], ["ripple", "XRP", "xrp|ripple"],
  ["dogecoin", "DOGE", "dogecoin|doge"], ["cardano", "ADA", "cardano|ada"], ["binancecoin", "BNB", "bnb|binance coin"], ["tron", "TRX", "tron|trx"],
  ["chainlink", "LINK", "chainlink"], ["avalanche-2", "AVAX", "avalanche coin|avax"], ["litecoin", "LTC", "litecoin|ltc"], ["polkadot", "DOT", "polkadot"],
  ["shiba-inu", "SHIB", "shiba(?: inu)?|shib"], ["stellar", "XLM", "stellar|xlm"], ["monero", "XMR", "monero|xmr"], ["sui", "SUI", "sui"],
  ["hedera-hashgraph", "HBAR", "hedera|hbar"], ["bitcoin-cash", "BCH", "bitcoin cash|bch"], ["pepe", "PEPE", "pepe(?: coin)?"], ["uniswap", "UNI", "uniswap"],
  ["cosmos", "ATOM", "cosmos coin"], ["near", "NEAR", "near protocol"], ["midnight", "NIGHT", "midnight coin|night token"], ["tether", "USDT", "tether|usdt"], ["usd-coin", "USDC", "usdc"],
].map(([id, symbol, words]) => Object.freeze({ id, symbol, words: new RegExp(`^(?:${words})$`, "i") })));
const coinNamed = text => COINS.find(coin => coin.words.test(text)) ?? null;

/** Names people use for a listed symbol. The first group is the market overview. */
export const INDEXES = Object.freeze([
  ["^GSPC", "S&P 500", "(?:the )?s ?(?:&|and) ?p(?: ?500)?|spx"], ["^DJI", "Dow Jones", "(?:the )?dow(?: jones)?"], ["^IXIC", "Nasdaq", "(?:the )?nasdaq"],
  ["GC=F", "Gold", "gold"], ["CL=F", "Crude oil", "(?:crude )?oil|crude"], ["^TNX", "10-year Treasury yield", "(?:the )?10[- ]year(?: treasury)?(?: yield)?"],
].map(([symbol, name, words]) => Object.freeze({ symbol, name, words: new RegExp(`^(?:${words})$`, "i") })));
export const WATCH = Object.freeze(["AAPL", "NVDA", "MSFT", "GOOGL", "AMZN", "TSLA"]);
const COMPANIES = new Map(Object.entries({
  apple: "AAPL", nvidia: "NVDA", microsoft: "MSFT", google: "GOOGL", alphabet: "GOOGL", amazon: "AMZN", tesla: "TSLA", meta: "META", facebook: "META", netflix: "NFLX",
  amd: "AMD", intel: "INTC", broadcom: "AVGO", palantir: "PLTR", oracle: "ORCL", ibm: "IBM", salesforce: "CRM", adobe: "ADBE", qualcomm: "QCOM", micron: "MU", cisco: "CSCO",
  berkshire: "BRK-B", "berkshire hathaway": "BRK-B", jpmorgan: "JPM", "jp morgan": "JPM", chase: "JPM", "bank of america": "BAC", "wells fargo": "WFC", "goldman sachs": "GS", visa: "V", mastercard: "MA", paypal: "PYPL",
  coinbase: "COIN", robinhood: "HOOD", microstrategy: "MSTR", strategy: "MSTR", walmart: "WMT", target: "TGT", costco: "COST", "home depot": "HD", nike: "NKE", starbucks: "SBUX", mcdonalds: "MCD", "mcdonald's": "MCD",
  "coca cola": "KO", "coca-cola": "KO", coke: "KO", pepsi: "PEP", disney: "DIS", boeing: "BA", ford: "F", gm: "GM", "general motors": "GM", rivian: "RIVN", uber: "UBER", airbnb: "ABNB", spotify: "SPOT", shopify: "SHOP",
  exxon: "XOM", chevron: "CVX", pfizer: "PFE", "eli lilly": "LLY", moderna: "MRNA", "johnson & johnson": "JNJ", "lockheed martin": "LMT", caterpillar: "CAT", "john deere": "DE", verizon: "VZ", "at&t": "T", "t-mobile": "TMUS",
  gamestop: "GME", amc: "AMC", reddit: "RDDT", snap: "SNAP", snapchat: "SNAP", roblox: "RBLX", crowdstrike: "CRWD", snowflake: "SNOW", spy: "SPY", qqq: "QQQ", silver: "SI=F",
}));
/** `how`: "stock" when the words said so, "company" when a known company name
 * is enough, "price" when only a coin, index or ticker is: "how much is
 * Netflix" asks about a subscription, not a share. */
export function priced(raw, how) {
  const sure = how === "stock";
  const name = raw.trim().replace(/^(?:the|a) (?=\S)/i, "").replace(/'s$/i, "").replace(/^\$/, "");
  const index = INDEXES.find(item => item.words.test(name));
  if (index) return { kind: "quote", symbol: index.symbol };
  const coin = !sure && coinNamed(name);
  if (coin) return { kind: "coin", id: coin.id };
  const listed = how !== "price" && COMPANIES.get(name.toLowerCase());
  if (listed) return { kind: "quote", symbol: listed };
  if (/^\$[A-Za-z]{1,5}$/.test(raw.trim())) return { kind: "quote", symbol: name.toUpperCase() };
  if (!sure) return /^[A-Z]{2,5}$/.test(name) && !/^(?:US|USA|UK|EU|TV|PC|AI|GPU|CPU|RAM|SSD|EV|NFT|CD|DVD)$/.test(name) ? { kind: "quote", symbol: name } : null;
  if (/^[A-Z]{1,5}(?:[.-][A-Z])?$/.test(name)) return { kind: "quote", symbol: name.replace(".", "-") };
  return /^[\p{L}\p{N}&'. -]{2,40}$/u.test(name) && !/\b(?:my|your|our|in|out|of|best|good|hot|cheap|right|single|any|penny|this|that|any|which|what)\b/i.test(name) ? { kind: "company", name } : null;
}

// ---- Sports ---------------------------------------------------------------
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
/** A team by nickname, or by its full name ("Chicago Bears"), or null. */
export function teamNamed(raw) {
  const said = raw.trim().toLowerCase().replace(/^the /, "").replace(/'s?$/, ""), known = TEAM_LEAGUES.get(NICK[said]?.toLowerCase() ?? said);
  if (known) return { team: known.name, city: "", leagues: [...known.leagues] };
  for (const { name, leagues } of TEAM_LEAGUES.values()) {
    const tail = ` ${name.toLowerCase()}`;
    if (said.endsWith(tail) && /^[a-z. ]{3,20}$/.test(said.slice(0, -tail.length)) && !/\b(?:who|what|when|how|did|won|the|score|game)\b/.test(said)) return { team: name, city: said.slice(0, -tail.length), leagues: [...leagues] };
  }
  return null;
}
const LEAGUE_WORDS = LEAGUES.map(league => league.words).join("|");
const leagueNamed = text => LEAGUES.find(league => new RegExp(`^(?:${league.words})$`, "i").test(text))?.id;
const SCORES = make(`(?:the |any |today's |tonight's |yesterday's |last night's |latest |live )*(${LEAGUE_WORDS}|sports?)? ?(?:scores?|games?|results?|schedule|scoreboard)(?: today| tonight| last night| yesterday| this week| now| right now)?`);
// "Who is playing tonight", "what games are on today".
const WHO_PLAYS = make(`(?:(?:who(?:'s|s| is| all is|'s all)? (?:playing|plays|on)|(?:(?:what|which|any)|(?:are|is) there (?:any|a)) (?:big |good )?(${LEAGUE_WORDS}|sports?)? ?(?:games?|match(?:es)?)(?: are| is)?(?: on| playing| there)?)(?: (?:on )?(?:tv|the tv))?) (?:today|tonight|right now|this evening)`);
const TEAM_ASKS = [
  "(?:when is |when's |what is |what's )?(?:the )?(?:next (.{3,30}?)|(.{3,30}?)(?:'s?)? next) (?:game|match)",
  "(?:are|is|do|does) (?:the )?(.{3,30}?) (?:play|playing)(?: today| tonight| this week| this weekend| on \\w+day)+",
  "(?:did|have) (?:the )?(.{3,30}?) (?:win|won|lose|lost|play)(?: (?:last night|yesterday|today|tonight|their game|the game|this week|on \\w+day))*",
  "(?:what(?:'s| is| was) )?(?:the )?(?:final |latest |live )?(?:score )(?:of |for |in )?(?:the )?(.{3,30}?)(?: game)?(?: last night| yesterday| today| tonight| right now)?",
  "(?:what(?:'s| is| was) )?(?:the )?(.{3,30}?)(?:'s?)? (?:game )?(?:score|result|game)(?: last night| yesterday| today| tonight| right now)?",
  "who (?:won|is winning|'s winning|won in) (?:the )?(.{3,30}?)(?: game)?(?: last night| yesterday| today| tonight| right now)?",
  "(?:when|what time) (?:do|does|are|is) (?:the )?(.{3,30}?) (?:play|playing|on)(?: next| again| today| tonight| this week)*",
  "(?:when|what time) is (?:the )?(?:next )?(.{3,30}?) game(?: today| tonight)?",
  "who (?:do|does|are|is) (?:the )?(.{3,30}?) (?:play|playing)(?: against)?(?: next| today| tonight| this week| this weekend| on \\w+day)*",
  "how (?:did|are|have) (?:the )?(.{3,30}?) (?:do|doing|done|play|playing)(?: last night| yesterday| today| tonight| this week)?",
].map(make);

// ---- Weather --------------------------------------------------------------
const WHEN = "(?: (?:for |on )?(?:right now|now|today|tonight|tomorrow|this week|this weekend|the week|the weekend|next week|currently|outside|like))*";
const WEATHER = [
  `(?:what(?:'s| is|s)|how(?:'s| is|s)) (?:the )?(?:current |local |today's |tomorrow's |weekend(?:'s)? |this weekend's )?(?:weather|forecast|temperature|temp)(?: forecast| like| looking| going to be| gonna be| be)*${WHEN}(?: (?:in|for|at|near|around) (.+?))?${WHEN}`,
  `(?:the )?(?:current |local |today's |tomorrow's |weekend(?:'s)? |this weekend's )?(?:weather|forecast)(?: forecast| report| update)?${WHEN}(?: (?:in|for|at|near|around) (.+?))?${WHEN}`,
  `(?:is it |will it |is it going to |is it gonna )(?:be )?(?:rain|snow|raining|snowing|storm|cold|hot|warm|sunny|windy)(?:ing)?${WHEN}(?: (?:in|at|near|around) (.+?))?${WHEN}`,
  `(?:do i need|should i (?:bring|take)) (?:an umbrella|a coat|a jacket)${WHEN}(?: (?:in|at) (.+?))?${WHEN}`,
  `how (?:hot|cold|warm) is it(?: going to be| gonna be)?${WHEN}(?: (?:in|at|near|around) (.+?))?${WHEN}`,
].map(make);
// "What time is sunset", "when does it get dark tomorrow in Denver".
const SUN = make(`(?:(?:what time|when|what)(?:'s|s| is| does| will| do| did)? (?:it |the )?|(?:the )?)(?:(sunrise|sun ?up|dawn)|(sunset|sundown|dusk)|sun (?:will )?(?:(?:come|rise|go|get)s?(?: (up))?|(set|go(?:es)? down)s?)|(?:gets?|be|going to (?:get|be)) (?:(light)|(dark)))(?: time)?${WHEN}(?: (?:in|at|near) (.+?))?${WHEN}`);
// Nothing but the day may follow on its own: "what should I wear to a wedding" is another question.
const WEAR = /^(?:what|how) should (?:i|we|the kids) (?:wear|dress)(?: outside)?(?: (?:today|tonight|tomorrow|this weekend|right now))?$|(?:[,.?]| and| so)+ (?:(?:what|how) (?:should|do|can) (?:i|we|they|the kids) (?:wear|dress|put on)|should (?:i|we|they|the kids) (?:wear|take|bring) an? (?:coat|jacket|umbrella|sweater|hat))\b.*$/i;
// "At 2 pm", "to a 2 pm walk": the hour is no part of the place.
const CLOCK = "(\\d{1,2}(?::\\d{2})? ?[ap]\\.?m\\.?|noon)", AT_HOUR = new RegExp(` (?:at|around|by) ${CLOCK}(?=$|[ ,])`, "i"), SOME_HOUR = new RegExp(` (?:at|around|by|for|to|on|before|during)(?: an?| my| our| the)? ${CLOCK}(?=$|[ ,])`, "i");
/** 14.5 for "2:30 pm", or null. */
function hourSaid(ask) {
  const said = SOME_HOUR.exec(ask)?.[1].toLowerCase(); if (!said) return null; if (said === "noon") return 12;
  const [, h, m] = /^(\d+)(?::(\d+))?/.exec(said); return h < 1 || h > 12 || m > 59 ? null : h % 12 + (/p/.test(said) ? 12 : 0) + Number(m ?? 0) / 60;
}
const PLACE_FIRST = make(`([\\p{L}][\\p{L}'., -]{1,38}?) (?:weather|forecast)${WHEN}`.replaceAll("\\p{L}", "A-Za-zÀ-ɏ"));

// ---- Headlines ------------------------------------------------------------
const subject = Object.entries(NEWS_WORDS).map(([id, words]) => [id, new RegExp(`^(?:the )?(?:${words})$`, "i")]);
const newsTopic = text => subject.find(([, words]) => words.test(text.trim()))?.[0];
const HEADLINES = make(`(?:what(?:'s| is| are) )?(?:(?:happening |going on )?in |making )?(?:the |any |some |today's |tonight's |this morning's |latest |recent |current |new |more )*(?:(.{2,20}?) )?(?:news|headlines|top stories)(?: stories| headlines| update| updates)?${NOW}`);
const ABOUT = [
  `(?:what(?:'s| is| are) )?(?:the |any |some )?(?:latest |recent |new |breaking |current )*(?:news|headlines|updates?|stories|latest|word)(?: right now| today)? (?:on|about|with|from|in|regarding) (.{2,80}?)${NOW}`,
  `what(?:'s| is| has been) (?:going on|happening|new|up|the latest)(?: right now| today)? (?:in|with|on|about) (.{2,80}?)${NOW}`,
].map(make);

/** What to look up, or null when these words are not one of these asks. */
export function parseNowRequest(text) {
  if (/[\n\r]/.test(String(text ?? "").trim())) return null;
  const ask = tidy(text);
  if (!ask || ask.length > 140) return null;
  if (/^\/now$/i.test(ask) || /^(?:hey |ok )?(?:athena[, ]+)?(?:open|show(?: me)?|pull up|bring up) (?:the )?right now(?: view)?$/i.test(ask)) return { kind: "topic", topic: "all" };
  if (/^(?:hey |ok )?(?:athena[, ]+)?(?:please )?(?:catch me up|brief me|(?:give|show) me (?:my|the|a|today's) (?:daily |morning |evening )?briefing|(?:my |today's )?(?:daily|morning|evening) briefing)(?: on (?:today|the day|everything))?(?: please)?$/i.test(ask)) return { kind: "topic", topic: "all" };
  const slash = /^\/now (.+)$/i.exec(ask);
  if (slash) return parseNowQuery(slash[1]);

  // MONEY-ABROAD-1: before prices, where "EUR" would be a ticker.
  const abroad = parseMoneyAbroad(ask);
  if (abroad) return abroad;

  // "What's the weekend weather and what should I wear, we're going to the zoo".
  const wear = WEAR.exec(ask), sky = (wear ? ask.slice(0, wear.index).trim() : ask).replace(AT_HOUR, ""), hour = hourSaid(ask);
  // An umbrella is a question of rain, a coat one of cold.
  const more = { ...(/\bumbrella\b/i.test(wear?.[0] ?? sky) ? { wear: "umbrella" } : wear ? { wear: true } : {}), ...(hour !== null ? { hour } : {}) };
  if (wear && !sky) return { ...weather(ask, ""), ...more };
  const plain = !wear && parseWeatherAsk(ask);
  if (plain) return plain;
  const sun = SUN.exec(ask);
  // "Dawn" alone is a name.
  if (sun && /\b(?:what time|when|time|today|tomorrow|tonight)\b/i.test(ask) && !/^what (?:is|was) an? /i.test(ask)) { const asked = weather(ask, sun[7]); return asked && { ...asked, sun: sun[2] || sun[4] ? "set" : sun[6] ? "dark" : "rise" }; }
  for (const pattern of WEATHER) {
    const hit = pattern.exec(sky);
    if (hit) { const asked = weather(sky, hit[1]); return asked && { ...asked, ...more }; }
  }
  const placed = PLACE_FIRST.exec(ask);
  if (placed && !NOT_A_PLACE.test(placed[1])) return weather(ask, placed[1]);

  if (make(`(?:how(?:'s| is| are| did) )?(?:the )?crypto(?:currency|currencies)?(?: market)?(?: prices?| do| doing| looking)?${NOW}`).test(ask) && /price|market|doing|looking|how/i.test(ask)) return { kind: "topic", topic: "crypto" };
  if (make(`(?:how(?:'s| is| are| did) |what(?:'s| is) )?(?:the )?(?:stock |us )?(?:markets?|stocks)(?: prices?| do| doing| looking| report| update| summary| up| down)*${NOW}`).test(ask) && !/^(?:the )?(?:markets?)$/i.test(ask)) return { kind: "topic", topic: "markets" };
  const dear = [
    [make(`(?:what(?:'s| is|s) )?(?:the )?(?:current |latest |live )?(?:stock|share) price (?:of|for) (.{1,40}?)${NOW}`), "stock"],
    [make(`(?:how(?:'s| is| are) |what(?:'s| is) )?(?:the )?(.{1,40}?)(?:'s?)? (?:stock|shares|share price|stock price)(?: price)?(?: at| doing| trading| trading at| looking| up| down)*${NOW}`), "stock"],
    [make(`(?:what(?:'s| is|s) )?(?:the )?(?:current |latest |live )?price (?:of|for) (.{1,40}?)${NOW}`), "price"],
    [make(`how much (?:is|are|does) (?:one |a |an )?(.{1,40}?)(?: worth| cost| going for)?${NOW}`), "price"],
    [make(`(?:how(?:'s| is| did) |what(?:'s| is) )(.{1,40}?)(?: price| at| doing| trading| trading at| do)${NOW}`), "company"],
    [make(`(.{1,40}?) (?:price|quote)${NOW}`), "price"],
  ];
  for (const [pattern, how] of dear) {
    const hit = pattern.exec(ask);
    // Names that are as likely a person or a shop: "how is Chase doing".
    if (!hit || (how === "company" && /^(?:chase|ford|target|strategy|snap|visa|gold)$/i.test(hit[1]))) continue;
    const found = priced(hit[1], how);
    if (found) return found;
  }
  if (/^\$[A-Za-z]{1,5}$/.test(ask) || /^(?:btc|bitcoin|eth|ethereum|dogecoin|solana|xrp|nasdaq|dow jones|s&p 500)$/i.test(ask)) return priced(ask, "price");

  const scores = SCORES.exec(ask);
  if (scores && (scores[1] || /score/i.test(ask))) return { kind: "topic", topic: "sports", ...(leagueNamed(scores[1] ?? "") ? { league: leagueNamed(scores[1]) } : {}) };
  const plays = WHO_PLAYS.exec(ask);
  if (plays) return { kind: "topic", topic: "sports", ...(leagueNamed(plays[1] ?? "") ? { league: leagueNamed(plays[1]) } : {}) };
  for (const pattern of TEAM_ASKS) {
    const hit = pattern.exec(ask), found = hit && teamNamed(hit[1] ?? hit[2]);
    if (found) return { kind: "team", ...found, ...aheadOf(ask) };
  }

  const headlines = HEADLINES.exec(ask);
  if (headlines) {
    const topic = headlines[1] ? newsTopic(headlines[1]) : "top";
    // "Mars news" is a search for Mars; "good news" is not a request.
    if (topic) return topicAsk(topic);
    if (!PRONOUN.test(headlines[1]) && !/^(?:good|bad|great|fake|big|old|world|global|local|no|more|the|what|is|a|an)\b/i.test(headlines[1])) return { kind: "search", query: headlines[1] };
  }
  for (const pattern of ABOUT) {
    const hit = pattern.exec(ask);
    if (!hit || PRONOUN.test(hit[1])) continue;
    const topic = newsTopic(hit[1]);
    if (topic) return topicAsk(topic);
    if (/^(?:the )?(?:world|globe|planet|earth|sky)$/i.test(hit[1])) return null;
    if (pattern === ABOUT[0] || /\b(?:war|election|strike|trial|shooting|storm|hurricane|protests?|economy|senate|congress)\b/i.test(hit[1])) return { kind: "search", query: hit[1] };
  }
  return null;
}
/** Asked about a game to come, that game is the answer, not the last result. */
const aheadOf = ask => /^(?:when|what time|are|is|do|does|who (?:do|does|are|is))\b|\bnext\b/i.test(ask) && !/^when did\b/i.test(ask) ? { ahead: /\b(?:today|tonight)\b/i.test(ask) ? "today" : "next" } : {};
const topicAsk = topic => ({ kind: "topic", topic });
function weather(ask, place) {
  const named = place?.trim().replace(/^the /i, "");
  if (named && !/^(?:here|there|my area|me)$/i.test(named) && (PRONOUN.test(named) || INDOORS.test(named))) return null;
  return { kind: "weather", place: named && !/^(?:here|there|my area|me)$/i.test(named) ? named : "", when: /tomorrow/i.test(ask) ? "tomorrow" : /weekend/i.test(ask) ? "weekend" : /week/i.test(ask) ? "week" : "now" };
}

/** The weather question these messages end on, follow-ups read with the one before, or null. */
export const weatherLast = asks => asks.slice(-12).reduce((last, said) => { const asked = parseNowRequest(said); return asked ? (asked.kind === "weather" ? asked : null) : followWeather(said, last); }, null);

/** The view's own box: anything typed there is a lookup, so a bare name counts. */
export function parseNowQuery(text) {
  const ask = tidy(text);
  if (!ask) return null;
  const topic = TOPICS.find(item => item.label.toLowerCase() === ask.toLowerCase() || item.id === ask.toLowerCase());
  if (topic) return topicAsk(topic.id);
  const said = /^\/now\b/i.test(ask) ? null : parseNowRequest(ask);
  if (said) return said;
  const league = leagueNamed(ask);
  if (league) return { kind: "topic", topic: "sports", league };
  const team = teamNamed(ask);
  if (team) return { kind: "team", ...team };
  return priced(ask, "company") ?? { kind: "search", query: ask.slice(0, 120) };
}
