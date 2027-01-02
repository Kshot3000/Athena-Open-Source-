/**
 * LIVE-NOW-1: the "Right now" view.
 *
 * One place for what people look up most: weather, scores, prices and
 * headlines. Each card is one lookup from a fixed public source, with that
 * source's name and time on it. A card that fails says why and is never
 * filled in. Nothing here waits for the model.
 */
import { createGlow } from "./pace.mjs";
import { COINS, INDEXES, LEAGUES, NEWS_TOPICS, TOPICS, WATCH, parseNowQuery } from "./now-ask.mjs";
import { NOW_PLACE_KEY, admitNow, admitNowPlace, aheadWords, aroundNow, byDay, changeText, dayShort, degrees, direction, gameWords, headlineList, headlineSpeech, marketsWords, orderGames, parseCoinSpot, parseCoins, parseCompany, parseHeadlines, parsePlace, parseQuote, parseScores, parseStanding, parseTeams, parseWeather,
  placeLabel, priceText, priceWords, skyFor, skyAlone, splitPlace, stamp, teamIn, teamWords, usesFahrenheit, aheadLabel, curveOf, dayAhead, dayDetail, daysAsked, mainGame, weatherDetail, sunWords, weatherWords } from "./now-feeds.mjs";
import { MONEY, bothWays, figure, inWords, moneyItem, moneyName, moneyWords, parseRates, quotedPair, sharedWords } from "./money-abroad.mjs";
import { ago } from "./world-feeds.mjs";
import { placeFromZone } from "./sky-math.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { WITHOUT, besideOthers, notGot, plainReason, reachOf, reachWords } from "./now-reach.mjs";
import { amountWords, askedGames, asksMore, dayHeading, daysToAsk, gainWords, gameAnswer, hoursWords, marketsMoved, moveWords, nearestLeague, onAskedDay, oneLeague, spendWords, underDay } from "./game-words.mjs";
import { coinSymbol } from "./markets-feeds.mjs";
import { startPage } from "./start-page.mjs";
import { gameWhen, leagueLabel, matchup, named, scored } from "./now-match.mjs";
import { groundOf, lineChart, nowThing, skyMark, teamBadge, warmth, weatherSky } from "./now-draw.mjs";
import { LOCALE } from "./language.mjs";
import { bothWords, weatherAnswer } from "./weather-words.mjs";
import { AIR_ASKS, AIR_SOURCE, airAnswer, airPicture, parseAir } from "./air.mjs";

export { NOW_PLACE_KEY };
const WEEKLY = ["nfl", "ncaaf", "ucl"], SOCCER = ["epl", "laliga", "mls", "ucl"];
const REFRESH = 60_000, MAIN_LEAGUES = ["nfl", "nba", "nhl", "mlb", "epl"];
const SOURCES = "Google News, ESPN, Yahoo Finance, CoinGecko, Coinbase and Open-Meteo";
const labelOf = id => TOPICS.find(topic => topic.id === id)?.label ?? "";
const readingTime = text => Math.max(3200, text.split(/\s+/).length * 330);
const reasonOf = error => String(error?.message ?? error).slice(0, 220);

/** Decide a lookup before anything leaves the device. */
export function planNow(words, { permission, native }) {
  if (words && screenInput(words).length) return { ok: false, aegis: true, reason: "Aegis blocked this lookup. Nothing was sent." };
  if (permission === "deny") return { ok: false, reason: "Web access is set to Deny in Tool permissions, so nothing was looked up." };
  if (!native) return { ok: false, reason: "This browser preview cannot look things up. Open the installed Athena app." };
  return { ok: true, ask: permission !== "allow" };
}

/** The lookups themselves: typed, screened, and the same for every card. */
export function createLookups({ feed, zone = () => "", now = Date.now }) {
  const get = async (kind, query, parse, at = {}) => {
    const out = await feed(kind, query, at.lat, at.lon);
    if (typeof out?.text !== "string") throw new Error("The lookup returned nothing readable.");
    return { value: parse(out.text), at: out.fetched_at || now(), stale: out.stale === true, note: String(out.note ?? "") };
  };
  const screened = (got, items) => { const { items: kept, withheld } = admitNow(items, screenInput); return { ...got, items: kept, withheld }; };
  /** Several of one kind at once. One that fails is named, not hidden. */
  const many = async jobs => {
    const settled = await Promise.allSettled(jobs.map(job => job.run())), good = settled.flatMap(s => s.status === "fulfilled" ? [s.value] : []);
    if (!good.length) throw settled[0].reason;
    return { items: good.flatMap(g => g.items), at: Math.min(...good.map(g => g.at)), stale: good.some(g => g.stale), withheld: good.reduce((n, g) => n + g.withheld, 0), standings: good.flatMap(g => g.standings ?? []), missing: [...jobs.filter((_, i) => settled[i].status === "rejected").map(job => job.name), ...good.flatMap(g => g.missing ?? [])] };
  };
  const api = {
    async place(text) {
      const { name, within } = splitPlace(text);
      const { value } = await get("place", name, raw => parsePlace(raw, { within }));
      if (!value || admitNow([value], screenInput).withheld) throw new Error(`I could not find a place called ${text}. Try a city with its state or country.`);
      return value;
    },
    /** The city of the device's time zone. It can be far off, so it is marked. */
    async guess() {
      const city = placeFromZone(zone());
      const { value } = await get("place", city.name, raw => parsePlace(raw, { zone: city.zone }));
      return { ...(value ?? { name: city.name, region: "", country: "", code: "", lat: city.lat, lon: city.lon, zone: city.zone }), guess: true };
    },
    async weather(place) { const got = await get("weather", "", parseWeather, place); return { ...got, items: [got.value], withheld: 0, place }; },
    async air(place) { const got = await get("air", "", parseAir, place); return { ...got, items: [got.value], withheld: 0, place }; },
    async news(topic) { const got = await get("news", topic, text => parseHeadlines(text, now())); return screened(got, got.value); },
    async search(query) { const got = await get("search", query, text => parseHeadlines(text, now())); return screened(got, got.value); },
    async slate(kind, query, id) { const got = await get(kind, query, text => parseScores(text, id)); return screened(got, got.value); },
    /** The current slate, and last night's for leagues that play daily. */
    async league(id, want = null) {
      // NOW-WORDS-1: a day by its name has a scoreboard of its own. Today's is the current one, which has the scores as they change.
      const other = want?.day && String(daysToAsk(want, now())) !== String(daysToAsk({ day: "today" }, now()));
      const jobs = other ? daysToAsk(want, now()).map(day => ({ name: `${leagueLabel(id)} games`, run: () => api.slate("day", `${id}:${day}`, id) })) : [{ name: leagueLabel(id), run: () => api.slate("scores", id, id) }, ...(WEEKLY.includes(id) ? [] : [{ name: `yesterday's ${leagueLabel(id)} games`, run: () => api.slate("yesterday", id, id) }])];
      const all = await many(jobs), seen = new Set();
      return { ...all, items: orderGames((want?.day ? onAskedDay(all.items, want, now()) : all.items).filter(g => !seen.has(g.id) && seen.add(g.id)), now()) };
    },
    /** A team's own schedule, with the live score from the scoreboard. */
    async teamGames(id, want) {
      const { value: teams } = await get("teams", id, parseTeams), team = teamIn(teams, want);
      if (!team) throw new Error(`I could not find ${want.team} in the ${leagueLabel(id)}.`);
      const soccer = SOCCER.includes(id);
      const [past, ahead, board] = await Promise.allSettled([api.slate("schedule", `${id}:${team.id}`, id), soccer ? api.slate("schedule", `${id}:${team.id}:next`, id) : null, api.slate("scores", id, id)]);
      if (past.status === "rejected") throw past.reason;
      const fresh = board.status === "fulfilled" ? board.value.items.filter(g => g.sides.some(s => s.team === team.id)) : [], seen = new Set();
      const items = [...fresh, ...past.value.items, ...(ahead.value?.items ?? [])].filter(g => !seen.has(g.id) && seen.add(g.id));
      for (const g of items) { g.mine = team.id; for (const s of g.sides) { const own = teams.find(t => t.id === s.team); s.color ||= own?.color ?? ""; s.trim ||= own?.trim ?? ""; } }
      // NOW-WORDS-1: the game that is meant may be months away, and a schedule is more than the next few.
      const asked = aroundNow(askedGames(items, want, now()), now()), near = aroundNow(items, now()); for (const g of asked) g.asked = true;
      let standings = [];
      if (want.about === "record") { const { value } = await get("schedule", `${id}:${team.id}`, text => parseStanding(text, id)); standings = value ? admitNow([value], screenInput).items : []; }
      return { ...past.value, standings, items: [...asked, ...near.filter(g => !asked.includes(g))] };
    },
    async leagues(ids, want = null) { const all = await many(ids.map(id => ({ name: leagueLabel(id), run: () => api.league(id, want) }))); // Out of season a league answers with next season's opener.
      return { ...all, items: orderGames(all.items.filter(g => Math.abs(g.time - now()) < 10 * 86_400_000), now()) }; },
    async crypto() { const got = await get("crypto", "", parseCoins); return screened(got, got.value); },
    async coin(id) {
      const coin = COINS.find(c => c.id === id);
      let failed;
      try { const all = await api.crypto(), hit = all.items.find(c => c.id === id) ?? all.items.find(c => c.symbol === coin.symbol); if (hit) return { ...all, items: [hit] }; } catch (error) { failed = error; }
      try { const got = await get("coin", coin.symbol, text => parseCoinSpot(text, coin)); return screened(got, [got.value]); } catch (error) { throw failed ?? error; }
    },
    async quote(symbol) { const got = await get("quote", symbol, parseQuote); return screened(got, [got.value]); },
    async company(name) {
      const { value } = await get("company", name, parseCompany);
      if (!value) throw new Error(`I could not find a listed company called ${name}.`);
      return api.quote(value);
    },
    /** MONEY-ABROAD-1: the live pair, or Coinbase's table when Yahoo has none. */
    async abroad(request) {
      const pair = quotedPair(request);
      let failed;
      try {
        const got = await get("quote", pair.symbol, parseQuote), q = got.value;
        // The amounts are only right if the answer is for the pair that was asked.
        if (q.type !== "CURRENCY" || q.currency !== pair.other) throw new Error("Yahoo Finance has no price for that pair.");
        return { ...got, withheld: 0, items: [moneyItem(request, { rate: q.price, line: q.line, time: q.time ?? got.at, source: q.source })] };
      } catch (error) { failed = error; }
      try { const got = await get("rates", "", raw => parseRates(raw, pair)); return { ...got, withheld: 0, items: [moneyItem(request, { rate: got.value, time: got.at, source: "Coinbase" })] }; }
      catch { throw failed; }
    },
    team: want => many(want.leagues.map(id => ({ name: leagueLabel(id), run: () => api.teamGames(id, want) }))),
    quotes: symbols => many(symbols.map(symbol => ({ name: INDEXES.find(i => i.symbol === symbol)?.name ?? symbol, run: () => api.quote(symbol) }))),
  };
  return api;
}

// Coins built to stand still, and loans sold as coins, are left out of the list, not out of a search.
const STILL = /^(?:tether|usd-coin|dai)$/;
export const moving = coin => (COINS.some(known => known.id === coin.id) && !STILL.test(coin.id)) || (Math.abs(coin.price - 1) > 0.25 && !/_/.test(coin.symbol));

/** What a request shows and says. The first card is the answer. */
export function planCards(request, look, home) {
  // "In celsius" is said of the answer, so it goes along with the town.
  const inTheirs = at => (request.degrees ? { ...at, degrees: request.degrees } : at), place = async () => inTheirs(await home());
  const news = (topic, more = {}) => ({ id: `news-${topic}`, title: labelOf(topic), kind: "news", load: () => look.news(topic), say: d => d.items.length ? `${topic === "top" ? "Top stories" : labelOf(topic)}. ${headlineSpeech(d.items)}` : `No ${labelOf(topic)} headlines came back.`, write: d => `${topic === "top" ? "Top stories" : labelOf(topic)} right now, from Google News. These are headlines, not checked facts.\n\n${headlineList(d.items)}`, ...more });
  const search = (query, more = {}) => ({ id: "search", title: `News: ${query}`, kind: "news", deeper: query, load: () => look.search(query), say: d => d.items.length ? `Here is the latest on ${query}. ${headlineSpeech(d.items)}` : `I found no headlines about ${query} in the last week.`, write: d => d.items.length ? `The latest on ${query}, from Google News. These are headlines, not checked facts.\n\n${headlineList(d.items)}` : `I found no headlines about ${query} in the last week.`, ...more });
  const weather = (when = "now", more = {}) => ({ id: "weather", title: "Weather", kind: "weather", when, load: async () => look.weather(await place()), say: d => (more.sun ? sunWords(d.place, d.items[0], when, more.sun) : (more.asked && weatherAnswer(d.place, d.items[0], more.asked)) || weatherWords(d.place, d.items[0], when, more.wear, more.hour)), ...more });
  const air = said => ({ id: "air", title: said.about === "pollen" ? "Pollen" : "Air quality", kind: "air", big: true, when: said.when, asked: said, load: async () => look.air(await place()), say: d => airAnswer(d.place, d.items[0], said) });
  const markets = (more = {}) => ({ id: "markets", title: "Markets", kind: "prices", load: () => look.quotes(INDEXES.map(i => i.symbol)), say: d => `Markets. ${marketsWords(d.items.slice(0, 3))}`, write: d => `Markets: ${marketsWords(d.items)}`, ...more });
  const stocks = { id: "stocks", title: "Widely held stocks", kind: "prices", load: () => look.quotes(WATCH), say: d => marketsWords(d.items) };
  const crypto = (more = {}) => ({ id: "crypto", title: "Crypto", kind: "prices", load: async () => { const all = await look.crypto(); return { ...all, items: all.items.filter(moving) }; }, say: d => `Crypto. ${marketsWords(d.items.slice(0, 3))}`, write: d => `Crypto, change over 24 hours: ${marketsWords(d.items.slice(0, 8))}`, ...more });
  const sports = (league, more = {}) => ({ id: "sports", league, title: league ? leagueLabel(league) : "Scores", kind: "games", load: () => league ? look.league(league, more.asked) : look.leagues(MAIN_LEAGUES, more.asked),
    say: d => { if (more.asked) { const label = league ? leagueLabel(league) : "Games", rest = d.items.length - 4; return d.items.length ? `${dayHeading(label, more.asked)}: ${d.items.slice(0, 4).map(g => underDay(g)).join(" ")}${rest > 0 ? ` And ${rest} more.` : ""}` : `${dayHeading(`No ${league ? `${label} ` : ""}games`, more.asked)}.`; } const games = d.items.slice(0, 3); return games.length ? `${league ? leagueLabel(league) : "Scores"}. ${games.map(g => gameWords(g)).join(" ")}` : `${league ? leagueLabel(league) : "The main leagues"}: no games close to today.`; },
    write: d => more.asked && !d.items.length ? `${dayHeading(`No ${league ? `${leagueLabel(league)} ` : ""}games`, more.asked)}. Source: ESPN.` : d.items.length ? `${more.asked ? dayHeading(league ? leagueLabel(league) : "Games", more.asked) : league ? leagueLabel(league) : "Scores"}, from ESPN:\n\n${d.items.slice(0, more.asked ? 16 : 8).map(g => `- ${more.asked ? underDay(g) : gameWords(g)}`).join("\n")}` : `No ${league ? leagueLabel(league) : ""} games close to today.`.replace("  ", " "), ...more });

  // NOW-WORDS-1: "is it up" and "how much are 10 shares" are answered as asked.
  const priceSaid = q => request.hours ? hoursWords(q) : request.moved ? moveWords(q, request.moved) : request.amount ? amountWords(q, request.amount) : request.spend ? spendWords(q, request.spend) : request.paid ? gainWords(q, request.many, request.paid) : priceWords(q);
  switch (request.kind) {
    case "weather": if (AIR_ASKS.includes(request.about)) return { topic: "weather", cards: [air(request)] };
      if (request.other) {
        // WEATHER-ASK-2: two towns side by side, each read once.
        const second = async () => look.weather(inTheirs(await (request.other ? look.place(request.other) : home()))); let twin;
        return { topic: "weather", cards: [weather(request.when, { big: true, asked: request, load: async () => { twin = second(); const [one, two] = await Promise.all([place().then(at => look.weather(at)), twin]); return { ...one, at: Math.min(one.at, two.at), stale: one.stale || two.stale, other: two }; },
          say: d => bothWords([d.place, d.items[0]], [d.other.place, d.other.items[0]], request) }), weather(request.when, { id: "weather-other", second: true, load: () => twin ?? second() })] };
      }
      return { topic: "weather", cards: [weather(request.when, { big: true, ...(request.wear && { wear: request.wear }), ...(request.hour !== undefined && { hour: request.hour }), ...(request.sun && { sun: request.sun }), ...((request.about || request.part || request.hour !== undefined && !request.wear) && { asked: request }) })] };
    case "coin": { const coin = COINS.find(c => c.id === request.id); return { topic: "crypto", cards: [{ id: "answer", title: "Price", kind: "price", big: true, load: () => look.coin(request.id), say: d => priceSaid(d.items[0]) }, crypto({ limit: 8 }), search(coin.symbol === "BTC" ? "Bitcoin" : `${coin.id.replace(/-\d+$/, "").replaceAll("-", " ")} crypto`, { limit: 6 })] }; }
    case "fx": return { topic: "markets", cards: [{ id: "answer", title: "Exchange rate", kind: "fx", big: true, load: () => look.abroad(request), say: d => moneyWords(d.items[0], stamp(d.items[0].time)), write: d => `${moneyWords(d.items[0], stamp(d.items[0].time))} Banks and card companies usually give a little less.` }, markets()] };
    case "quote": case "company": return { topic: "markets", cards: [{ id: "answer", title: "Price", kind: "price", big: true, load: () => request.kind === "quote" ? look.quote(request.symbol) : look.company(request.name), say: d => priceSaid(d.items[0]) }, markets()] };
    case "team": {
      const about = (games, id) => asksMore(request) ? gameAnswer(request, games, { standing: said.standings?.find(s => s.league === id) }).words : request.ahead ? aheadWords(request.team, games, { today: request.ahead === "today" }) : teamWords(request.team, games);
      let said = {};
      const say = d => {
        said = d; const only = oneLeague(request) && nearestLeague(d.items);
        const parts = request.leagues.filter(id => !only || id === only).map(id => [id, d.items.filter(g => g.league === id)]).filter(([, games]) => games.length);
        return parts.length > 1 && !request.city ? parts.map(([id, games]) => `${leagueLabel(id)}: ${about(games, id)}`).join(" ") : request.leagues.length > 1 && !request.city && parts.length && !only ? `${leagueLabel(parts[0][0])}: ${about(parts[0][1], parts[0][0])}` : about(only ? parts[0]?.[1] ?? [] : d.items, d.items[0]?.league ?? request.leagues[0]);
      };
      const main = games => asksMore(request) && gameAnswer(request, oneLeague(request) ? games.filter(g => g.league === nearestLeague(games)) : games, {}).game;
      return { topic: "sports", cards: [{ id: "answer", title: request.team, kind: "games", big: true, team: true, main, load: () => look.team(request), say },
        search(`${request.team} ${request.leagues.length === 1 ? leagueLabel(request.leagues[0]) : ""}`.trim(), { limit: 8 })] };
    }
    // NOW-REAL-1: "any local news" is about the town the weather is for, and she says which.
    case "search": if (request.local) { let town = ""; return { topic: "", cards: [search("", { title: "Local news", big: true, load: async () => { const at = await place(); town = placeLabel(at); return look.search(`${at.name}${at.region ? ` ${at.region}` : ""}`); },
      say: d => d.items.length ? `News from ${town}. ${headlineSpeech(d.items)}` : `I found no headlines from ${town} in the last week.`, write: d => d.items.length ? `The latest from ${town}, from Google News. These are headlines, not checked facts.\n\n${headlineList(d.items)}` : `I found no headlines from ${town} in the last week.` })] }; }
      return { topic: "", cards: [search(request.query, { big: true })] };
    default:
      if (request.topic === "weather") return { topic: "weather", cards: [weather("now", { big: true })] };
      if (request.topic === "sports" && request.news) return { topic: "sports", league: "", cards: [news("sports", { title: "Sports news", big: true }), sports("", { limit: 8 })] };
      if (request.topic === "sports") return { topic: "sports", league: request.league ?? "", cards: [sports(request.league, { big: true, limit: 24, ...(request.day && { asked: { day: request.day, past: request.past, night: request.night } }) }), news("sports", { title: "Sports news", limit: 8 })] };
      if (request.topic === "markets") return { topic: "markets", cards: [markets({ big: true, ...(request.moved && { say: d => marketsMoved(d.items, request.moved), write: d => `${marketsMoved(d.items, request.moved)}` }) }), { ...stocks, big: true }, news("business", { limit: 6 })] };
      if (request.topic === "crypto") return { topic: "crypto", cards: [crypto({ big: true, limit: 20 }), search("cryptocurrency", { title: "Crypto news", limit: 8 })] };
      if (NEWS_TOPICS.includes(request.topic)) return { topic: request.topic, cards: [news(request.topic, { big: true })] };
      return { topic: "all", cards: [weather(), sports("", { limit: 4, more: "sports" }), news("top", { limit: 5, more: "top" }), markets({ more: "markets" }), news("politics", { limit: 4, more: "politics" }), crypto({ limit: 5, more: "crypto" }), news("war", { limit: 4, more: "war" })] };
  }
}

export function createNow(root, host) {
  const $ = name => root.querySelector(`[data-now="${name}"]`);
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["form", "input", "topics", "leagues", "grid", "consent", "agree", "status", "line", "brief", "refresh", "close"].map(name => [name, $(name)]));
  const look = createLookups({ feed: host.feed, zone: () => Intl.DateTimeFormat().resolvedOptions().timeZone });
  let request = { kind: "topic", topic: "all" }, plan = null, cards = [], run = 0, turn = 0, talking = false, timer = 0, pending = null, place = null, painters = [], gap = null, columns = [];

  function loadPlace() { try { return admitNowPlace(JSON.parse(host.storage()?.getItem(NOW_PLACE_KEY))); } catch { return null; } }
  function keepPlace(found) { place = found; try { host.storage()?.setItem(NOW_PLACE_KEY, JSON.stringify(found)); } catch { /* It lasts until the app closes. */ } }
  const homePlace = async () => { place ??= loadPlace(); if (!place) place = await look.guess(); return place; };

  const say = (text, tone = "") => { ui.line.textContent = text; ui.line.dataset.tone = tone; };
  const status = text => { ui.status.textContent = text; };

  // --- Games
  function gameRow(g, { mixed, dated }) {
    const row = make("li"), head = make("p"), won = g.done && g.sides.some(s => g.mine && s.team === g.mine) && g.sides.find(s => s.won); if (g.live) row.dataset.live = "";
    const first = g.live ? "Live" : mixed ? leagueLabel(g.league) : won ? won.team === g.mine ? "Won" : "Lost" : "";
    if (first) head.append(make("span", "", first)); head.append(make("span", "", gameWhen(g, dated))); row.append(head);
    for (const s of g.sides) {
      const side = make("div"); if (g.done && s.won) side.dataset.won = "";
      // With a score to show, the record gives its place to the team's whole name.
      side.append(teamBadge(s), named(s), scored(g, s) ? make("b", "", String(s.score)) : make("small", "", s.record)); row.append(side);
    }
    return row;
  }

  // --- Cards
  /** What the card is about: the sport of its games, its subject, or what its price is the price of. A weather card has the sky itself. */
  function about(card, data) {
    const first = data?.items?.[0];
    if (card.kind === "games") return first?.league ?? "";
    return card.kind === "weather" ? "" : card.kind === "fx" ? "fx" : card.kind === "price" ? first?.kind === "coin" ? "coin" : "markets" : card.kind === "air" ? card.asked?.about === "pollen" ? "pollen" : "air" : card.kind === "news" ? card.id === "news-sports" ? "top" : card.id.replace("news-", "") : card.id;
  }
  function heading(card, data) {
    const head = make("header"), title = make("h3", "", card.title), meta = make("small");
    if (data) meta.textContent = [...new Set(data.items.map(i => i.source).concat(card.kind === "weather" ? ["Open-Meteo"] : card.kind === "air" ? [AIR_SOURCE] : []).filter(Boolean))].concat(`${data.stale ? "older copy from " : ""}${stamp(data.at)}`).join(" · ");
    const thing = about(card, data); if (thing) title.prepend(nowThing(thing));
    head.append(title, meta); return head;
  }
  function delta(change) { const node = make("span", "now-delta", changeText(change)); node.dataset.way = direction(change); return node; }
  /** From the weather to the air and back, for the place that is shown. */
  function airDoors(here) {
    const row = make("div", "now-doors"), place = request?.place ?? "";
    for (const [id, text] of [["", "Weather"], ["air", "Air quality"], ["pollen", "Pollen"]]) if (id !== here) row.append(button(text, () => ask({ kind: "weather", when: "now", place, ...(id && { about: id }) })));
    return row;
  }
  const draw = {
    air(data, card) {
      const w = data.items[0], look = airPicture(w, card.asked), out = make("div", "now-weather now-air"), main = make("div", "now-main"), side = make("div", "now-side"), top = make("div", "now-temp"), words = make("div"), facts = make("dl", "now-facts"), days = make("ul", "now-days");
      words.append(make("strong", "", look.under), make("span", "", placeLabel(data.place)), ...(data.place.guess ? [make("small", "", "Guessed from your time zone")] : []));
      top.append(make("b", look.word ? "now-word" : "", look.big), words); top.dataset.way = look.way;
      for (const [name, value] of look.facts) { const pair = make("div"); pair.append(make("dt", "", name), make("dd", "", value)); facts.append(pair); }
      const scale = make("div", "now-scale"), ball = make("i"); scale.setAttribute("aria-hidden", "true"); scale.style.setProperty("--at", look.scale.at.toFixed(3)); for (let step = 0; step < look.scale.steps; step++) { const part = make("span"); part.dataset.tone = String(step); part.toggleAttribute("data-here", step === look.scale.tone); scale.append(part); } scale.append(ball);
      main.append(top, scale, ...(look.care ? [make("p", "now-said", look.care)] : []), facts);
      if (look.line) { const axis = make("div", "now-axis"); axis.setAttribute("aria-hidden", "true"); axis.append(...look.line.ends.map(text => make("span", "", text))); main.append(lineChart(look.line.values, { ...look.line, peaks: true }), axis); }
      main.append(airDoors(look.title === "Pollen" ? "pollen" : "air"));
      for (const day of look.days) { const row = make("li"), name = make("span", "", day.name); name.translate = day.name === "Today"; const bar = make("i"); bar.dataset.tone = String(day.tone); bar.style.setProperty("--at", day.at.toFixed(3)); row.append(name, make("b", "", day.value), bar, make("span", "", day.word)); row.toggleAttribute("data-asked", day.asked); days.append(row); }
      side.append(days, cityForm()); out.append(main, side); return out;
    },
    weather(data, card) {
      const w = data.items[0], f = usesFahrenheit(data.place), about = card.big ? daysAsked(w, card.when) : [], ahead = dayAhead(w, card.when, card.big), bright = !!ahead || w.day, sky = skyFor((ahead ?? w).code), out = make("div", "now-weather"), scene = make("canvas", "now-sky"), top = make("div", "now-temp"), words = make("div");
      scene.setAttribute("aria-hidden", "true"); painters.push(weatherSky(scene, sky.icon, bright)); out.dataset.sky = sky.icon; out.dataset.day = String(bright);
      // Asked about a day to come, that day is the large one and now is a line below.
      words.append(make("strong", "", ahead ? aheadLabel(w, ahead, card.when) : skyAlone(w.code)), make("span", "", placeLabel(data.place)), ...(data.place.guess ? [make("small", "", "Guessed from your time zone")] : []));
      top.append(make("b", "", degrees(ahead ? ahead.high : w.temp, f)), skyMark(sky.icon, bright), words);
      const curve = curveOf(w, card.when, card.big), hours = lineChart(curve.values, { ...curve, rest: 0, soft: true, tone: warmth, peaks: "above", format: v => degrees(v, f) });
      const axis = make("div", "now-axis"); axis.setAttribute("aria-hidden", "true"); axis.append(...curve.marks.map(text => make("span", "", text)));
      const facts = make("dl", "now-facts"); for (const [name, value] of ahead ? dayDetail(data.place, w, ahead) : weatherDetail(data.place, w)) { const pair = make("div"); pair.append(make("dt", "", name), make("dd", "", value)); facts.append(pair); }
      const low = Math.min(...w.days.map(d => d.low)), range = Math.max(...w.days.map(d => d.high)) - low || 1, days = make("ul", "now-days");
      w.days.slice(0, card.big ? 7 : 4).forEach((day, i) => {
        const row = make("li"), bar = make("span", "now-range"), mark = make("i"), rain = make("small", "", day.rain ? `${Math.round(day.rain)}%` : "");
        bar.setAttribute("aria-hidden", "true"); mark.style.left = `${(day.low - low) / range * 100}%`; mark.style.right = `${100 - (day.high - low) / range * 100}%`; bar.append(mark);
        const sr = make("span", "sr-only", `${skyAlone(day.code)}${day.rain ? `, ${Math.round(day.rain)}% chance of rain or snow` : ""}`); rain.setAttribute("aria-hidden", "true");
        const name = make("span", "", i ? dayShort(day.time, w.offset, LOCALE) : "Today"); name.translate = !i;
        row.append(name, skyMark(skyFor(day.code).icon), sr, rain, make("span", "now-low", degrees(day.low, f)), bar, make("span", "", degrees(day.high, f)));
        row.toggleAttribute("data-asked", !!i && about.includes(i)); days.append(row);
      });
      const main = make("div", "now-main"); main.append(top, facts, hours, axis);
      if (card.big) main.append(airDoors(""));
      const form = make("form", "now-place"), label = make("label", "sr-only", "City for the weather"), input = make("input"), set = make("button", "", "Set city");
      label.htmlFor = input.id = "now-city"; input.maxLength = 60; input.autocomplete = "off"; input.placeholder = "Another city"; set.type = "submit"; form.append(label, input, set);
      form.addEventListener("submit", event => { event.preventDefault(); if (input.value.trim()) void setCity(input.value.trim()); });
      const side = make("div", "now-side"); side.append(days, ...(card.second ? [] : [form]));
      out.append(scene, main, side); return out;
    },
    prices(data, card) {
      const out = make("ul", "now-prices");
      for (const q of data.items.slice(0, card.limit ?? 12)) {
        const row = make("li"), pick = button("", () => ask(q.kind === "coin" && COINS.some(c => c.id === q.id) ? { kind: "coin", id: q.id } : { kind: "quote", symbol: q.symbol })), name = make("span", "now-name");
        name.append(make("strong", "", q.name), make("small", "", q.type === "INDEX" || q.symbol.includes("=") ? "" : q.symbol));
        const fixed = q.kind === "coin" && !COINS.some(c => c.id === q.id), holder = fixed ? make("div", "now-price") : pick; holder.classList.add("now-price");
        holder.append(name, q.line.length > 1 ? lineChart(q.line, { name: q.name, format: v => priceText({ ...q, price: v }), read: false, base: q.before ?? null }) : make("span"), make("b", "", priceText(q)), delta(q.change)); row.append(holder); out.append(row);
      }
      if (!card.big) return out;
      const both = make("div"); both.append(out, make("small", "now-note now-key", data.items[0].kind === "coin" ? "Each chart shows 7 days, and the percentage the last 24 hours." : "The dashed line is the previous close.")); return both;
    },
    price(data) {
      const q = data.items[0], out = make("div", "now-hero"), name = make("p", "now-name");
      name.append(make("strong", "", q.name), make("small", "", q.type === "INDEX" ? "" : q.symbol)); out.append(name, make("b", "now-big", priceText(q)));
      const row = make("p", "now-row"); row.append(delta(q.change), make("small", "", q.kind === "coin" ? (q.change === null ? "" : "last 24 hours") : "from the previous close")); out.append(row);
      if (q.line.length > 1) out.append(lineChart(q.line, { base: q.before ?? null, name: `${q.name}, ${q.span}`, format: v => priceText({ ...q, price: v }), label: i => i === q.line.length - 1 ? "Latest" : q.kind === "coin" ? `${((q.line.length - 1 - i) / (q.line.length - 1) * 7).toFixed(1)} days ago` : "This session" }), make("small", "now-note", q.kind === "coin" ? "Last 7 days" : "Latest session"));
      const facts = make("dl", "now-facts"), add = (label, value) => { if (value === null) return; const pair = make("div"); pair.append(make("dt", "", label), make("dd", "", priceText({ ...q, price: value }))); facts.append(pair); };
      add(q.kind === "coin" ? "24-hour high" : "High", q.high); add(q.kind === "coin" ? "24-hour low" : "Low", q.low); if (q.before) add("Previous close", q.before);
      if (q.cap) { const pair = make("div"); pair.append(make("dt", "", "Market value"), make("dd", "", `$${new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(q.cap)}`)); facts.append(pair); }
      out.append(facts);
      // MARKETS-1: the same price on a chart that can be worked with.
      if (host.chart) out.append(button("Open the full chart", () => { close(); host.chart({ kind: "chart", symbol: q.kind === "coin" ? coinSymbol(q.symbol) : q.symbol }); }, "now-more"));
      out.append(make("small", "now-note", "Prices can be delayed. Not financial advice.")); return out;
    },
    fx(data) {
      const item = data.items[0], out = make("div", "now-hero"), name = make("p", "now-name"), row = make("p", "now-row"), facts = make("dl", "now-facts now-pairs");
      name.append(make("strong", "", inWords(item.amount, item.from))); row.append(make("span", "now-money", moneyName(item.to, item.value)));
      out.append(name, make("b", "now-big", figure(item.value, item.to)), row);
      for (const [one, other] of [...bothWays(item), ["As of", stamp(item.time)]]) { const pair = make("div"); pair.append(make("dt", "", one), make("dd", "", other)); facts.append(pair); }
      out.append(facts);
      // The same sum with other numbers, without asking again.
      const form = make("form", "now-place now-convert"), amount = make("input"), swap = button("Swap", () => convert(to.value, from.value)), go = make("button", "", "Convert");
      const pick = (label, code) => { const list = make("select"); list.setAttribute("aria-label", label); list.append(...MONEY.map(money => ({ code: money.code, name: moneyName(money.code) })).sort((a, b) => a.name.localeCompare(b.name)).map(money => { const option = make("option", "", money.name); option.value = money.code; option.selected = money.code === code; return option; })); return list; };
      const from = pick("From", item.from), to = pick("To", item.to);
      amount.type = "text"; amount.inputMode = "decimal"; amount.maxLength = 15; amount.autocomplete = "off"; amount.value = String(item.amount); amount.setAttribute("aria-label", "Amount"); go.type = "submit"; form.append(amount, from, swap, to, go);
      // Swap turns round what stands in the boxes now, also when it was just changed.
      const convert = (one, other) => {
        const value = Number(amount.value.replaceAll(",", ""));
        if (!(value > 0 && value <= 1e12)) return say("Type an amount above zero, such as 50.", "error");
        if (one === other) return say("Choose two different currencies.", "error");
        document.activeElement?.blur?.(); ask({ kind: "fx", amount: value, from: one, to: other });
      };
      form.addEventListener("submit", event => { event.preventDefault(); convert(from.value, to.value); });
      out.append(form);
      if (item.line.length > 1) out.append(lineChart(item.line, { name: `${moneyName(item.one, 1)} in ${moneyName(item.other)}`, format: v => figure(v, item.other), label: i => i === item.line.length - 1 ? "Latest" : "This session" }), make("small", "now-note", `1 ${moneyName(item.one, 1)} in ${moneyName(item.other)}, latest session`));
      out.append(make("small", "now-note", `${sharedWords(item)} Banks and card companies usually give a little less.`.trim())); return out;
    },
    games(data, card) {
      const games = data.items.slice(0, card.limit ?? 12), mixed = new Set(games.map(g => g.league)).size > 1 || !card.big;
      const list = (items, more) => { const out = make("ul", "now-games"); out.append(...items.map(g => gameRow(g, { mixed, ...more }))); return out; };
      const under = (title, node) => { const part = make("section", "now-day"); part.style.setProperty("--games", String(node.childElementCount)); part.append(make("h4", "", title), node); return part; };
      if (!card.big) return list(games);
      const out = make("div", "now-slate"), main = card.team ? card.main?.(games) || mainGame(games) : null;
      if (!card.team) { out.append(...byDay(games).map(day => under(day.title, list(day.items, { dated: true })))); return out; }
      if (main) out.append(matchup(main, mixed));
      // A team's page: the game that matters most, what comes after it, and how the last ones went.
      const rest = games.filter(g => g !== main), over = g => g.done || g.off;
      for (const [title, items] of [["On now", rest.filter(g => g.live)], ["Coming up", rest.filter(g => !g.live && !over(g))], ["Results", rest.filter(over)]]) if (items.length) out.append(under(title, list(items)));
      return out;
    },
    news(data, card) {
      const out = make("ol", "now-stories");
      data.items.slice(0, card.limit ?? 20).forEach(story => {
        const row = make("li"), pick = button("", () => { const open = pick.getAttribute("aria-expanded") !== "true"; for (const other of root.querySelectorAll(".now-story[aria-expanded=true]")) { other.setAttribute("aria-expanded", "false"); other.nextElementSibling.hidden = true; } pick.setAttribute("aria-expanded", String(open)); actions.hidden = !open; }, "now-story");
        const actions = make("div", "now-actions"), page = button("Open the page", () => host.page(story.url, story.outlet)); actions.hidden = true; pick.setAttribute("aria-expanded", "false");
        actions.append(button("Ask Athena about this", () => { close(); host.draft(`About "${story.title}" (${story.outlet}): `); }), page);
        const title = make("strong", "", story.title); title.translate = false; pick.append(title, make("small", "", `${story.outlet} · ${ago(story.time)}`)); row.append(pick, actions); out.append(row);
      });
      if (card.deeper && card.big) out.append(Object.assign(make("li"), { className: "now-deeper" })), out.lastChild.append(button(`Search the last 30 days on ${card.deeper}`, () => { close(); host.deeper(card.deeper); }));
      return out;
    },
  };
  const stampAhead = ms => { const text = stamp(ms); return new Date(ms).toDateString() === new Date().toDateString() ? `Today, ${text}` : text; };

  function paint(entry) {
    const { card, node, data, error } = entry, held = root.contains(document.activeElement) && node.contains(document.activeElement);
    // A refresh never takes a chart, a box or an open story away from the owner.
    if (data && entry.drawn && (held || node.querySelector("[data-reading],[aria-expanded=true]"))) return;
    if (!data && error && held) return;
    node.dataset.state = data ? "ready" : error ? "failed" : "loading";
    // NONE-3D-1: one card with nothing in it has the page to itself, so a picture stands over the sentence (now.css).
    node.toggleAttribute("data-alone", cards.length === 1); if (data && groundOf(card.league)) node.style.setProperty("--thing", `url("./assets/arena/${groundOf(card.league)}.webp")`);
    node.toggleAttribute("data-none", !!error && !data || !!data && !data.items.length); const parts = [heading(card, data)];
    if (data) {
      if (entry.drawn) painters = painters.filter(p => p !== entry.painter);
      const before = painters.length;
      parts.push(data.items.length ? draw[card.kind](data, card) : make("p", "now-empty", card.kind === "games" ? "No games in the days shown." : "Nothing came back for this."));
      entry.painter = painters.length > before ? painters.at(-1) : null;
      const notes = [data.missing?.length ? `No answer for ${new Intl.ListFormat("en").format(data.missing)}.` : "", data.stale ? "The source did not answer just now." : "", data.withheld ? `Aegis withheld ${data.withheld}.` : ""].filter(Boolean).join(" ");
      if (notes) parts.push(make("p", "now-note", notes));
      if (card.more) parts.push(button(`More ${card.more === "top" ? "stories" : labelOf(card.more).toLowerCase()}`, () => ask({ kind: "topic", topic: card.more }), "now-more"));
      entry.drawn = true;
    } else if (error) {
      parts.push(make("p", "now-empty", cards.some(other => other.data) ? besideOthers(error) : plainReason(error)));
      if (["weather", "air"].includes(card.kind)) parts.push(cityForm());
    } else parts.push(make("p", "now-empty", "Checking…"));
    node.replaceChildren(...parts); paintSkies(performance.now());
  }
  /** Still reachable when the first place could not be found. */
  function cityForm() {
    const form = make("form", "now-place"), input = make("input"), set = make("button", "", "Set city"); input.maxLength = 60; input.placeholder = "City"; input.setAttribute("aria-label", "City for the weather"); set.type = "submit"; form.append(input, set);
    form.addEventListener("submit", event => { event.preventDefault(); if (input.value.trim()) void setCity(input.value.trim()); }); return form;
  }
  async function setCity(text) {
    const gate = planNow(text, { permission: host.permission(), native: host.native() });
    if (!gate.ok) return say(gate.reason, "error");
    say(`Finding ${text}…`);
    try { keepPlace(await look.place(text)); } catch (error) { return say(reasonOf(error), "error"); }
    document.activeElement?.blur?.(); const air = cards[0]?.card.kind === "air" && cards[0].card.asked;
    void show({ kind: "weather", when: "now", place: "", ...(air && { about: air.about, ...(air.plant && { plant: air.plant }) }) });
  }

  function paintSkies(ms) { for (const painter of painters) painter(ms); }
  const wake = createGlow(root, { motion: host.motion, voice: host.voiceLevel, paint(ms) { paintSkies(ms); return painters.length > 0; } });

  function renderRails() {
    for (const node of ui.topics.children) { const on = node.dataset.topic === plan?.topic; node.setAttribute("aria-pressed", String(on)); if (on) node.scrollIntoView({ block: "nearest", inline: "center" }); }
    ui.leagues.hidden = plan?.topic !== "sports" || request.kind === "team";
    for (const node of ui.leagues.children) node.setAttribute("aria-pressed", String(node.dataset.league === (plan?.league ?? "")));
  }
  // A mouse wheel moves a row that is longer than the window, and the row shows that it goes on.
  for (const rail of [ui.topics, ui.leagues]) {
    const more = () => rail.toggleAttribute("data-more", rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 2);
    rail.addEventListener("scroll", more, { passive: true }); new ResizeObserver(more).observe(rail); new MutationObserver(more).observe(rail, { childList: true });
    rail.addEventListener("wheel", event => { if (rail.scrollWidth <= rail.clientWidth || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return; rail.scrollLeft += event.deltaY; event.preventDefault(); }, { passive: false });
  }
  ui.topics.replaceChildren(...TOPICS.map(topic => { const node = button(topic.label, () => ask({ kind: "topic", topic: topic.id })); node.dataset.topic = topic.id; return node; }));
  ui.leagues.replaceChildren(...[{ id: "", label: "Main leagues" }, ...LEAGUES].map(league => { const node = button(league.label, () => ask({ kind: "topic", topic: "sports", ...(league.id ? { league: league.id } : {}) })); node.dataset.league = league.id; if (league.id) node.prepend(nowThing(league.id)); return node; }));

  // --- Lookups
  async function fill(entry, mine) {
    try { const data = await entry.card.load(); if (mine !== run) return; entry.data = data; entry.error = ""; }
    catch (error) { if (mine !== run) return; if (!entry.data) entry.error = reasonOf(error); }
    paint(entry); reach();
  }
  // NOW-OFFLINE-1: when nothing at all came back, one page says why instead of every card.
  function reach() {
    const found = reachOf(cards.map(({ data, error }) => ({ data, raw: error })), navigator.onLine !== false), same = JSON.stringify(found) === JSON.stringify(gap);
    if (cards.every(entry => entry.data || entry.error)) for (const entry of cards) if (entry.error && !entry.data) paint(entry);
    if (same) return;
    const back = gap && !found; gap = found; frameGap();
    if (gap) {
      const { picture, title, words } = reachWords(gap), more = [];
      if (gap.kind === "stay") { const row = make("div", "pulse-actions"); row.append(button("Open Privacy", () => { close(); host.elsewhere("nav-privacy"); }, "now-gold")); more.push(row); }
      const page = startPage(document, { picture, title, words, ask: false, more, ideas: WITHOUT.map(({ id, ...idea }) => ({ ...idea, act: () => { close(); host.elsewhere(id); } })) });
      ui.grid.replaceChildren(page); ui.grid.scrollTop = 0; say(reachWords(gap).line); status(reachWords(gap).line);
    } else if (back) {
      ui.grid.replaceChildren(...columns); const first = cards[0], line = plan.topic === "all" ? HERE : first.data ? first.card.say(first.data) : plainReason(first.error);
      say(line); status(line);
    }
  }
  /** With nothing to read out, looking again is the one thing to do. */
  function frameGap() {
    root.toggleAttribute("data-gap", Boolean(gap)); ui.brief.hidden = Boolean(gap);
    ui.refresh.classList.toggle("now-gold", Boolean(gap) && gap.kind !== "stay");
  }
  const HERE = "Here is what's happening right now.";
  async function show(next, { done = () => {}, aloud = null } = {}) {
    stopTalking();
    const mine = ++run; request = next; ui.consent.hidden = true; painters = []; gap = null; frameGap();
    let where = homePlace;
    if (next.kind === "weather" && next.place) { let found; where = async () => found ??= await look.place(next.place); }
    plan = planCards(next, look, where); renderRails();
    root.dataset.layout = plan.topic === "all" ? "all" : plan.cards.length > 1 ? "pair" : "one";
    cards = plan.cards.map(card => { const node = make("section", "now-card"); node.setAttribute("aria-label", card.title); node.dataset.kind = card.kind; if (card.big) node.dataset.big = ""; return { card, node, data: null, error: "", drawn: false }; });
    // Columns are fixed, so nothing jumps sideways as answers arrive. A phone
    // shows one column in the order the cards were planned.
    columns = Array.from({ length: { all: 3, pair: 2, one: 1 }[root.dataset.layout] }, () => make("div", "now-col"));
    cards.forEach((entry, i) => { entry.node.style.order = String(i); columns[plan.topic === "all" ? i % 3 : i && !entry.card.big ? columns.length - 1 : 0].append(entry.node); });
    ui.grid.replaceChildren(...columns); ui.grid.scrollTop = 0; for (const entry of cards) paint(entry);
    say(next.kind === "topic" && next.topic === "all" ? HERE : "Checking the live source…"); status("Looking it up.");
    clearInterval(timer); timer = setInterval(() => { if (root.open && !document.hidden) void refresh(true); }, REFRESH);
    const jobs = cards.map(entry => fill(entry, mine));
    if (next.kind === "topic" && next.topic === "all") { await Promise.all(jobs); if (mine === run && gap) done(reachWords(gap).line); else if (mine === run) { status(`${cards.filter(c => c.data).length} of ${cards.length} sections loaded.`); done("Right now is open with the weather, scores, markets and headlines."); } return; }
    await jobs[0];
    if (mine !== run) return done("I moved on to another lookup before this one finished.");
    const first = cards[0], spoken = first.data ? first.card.say(first.data) : notGot(first.error);
    // The page already says why; her line stays the short one.
    if (!gap) { say(spoken, first.data ? "" : "error"); status(spoken); }
    done(written(first), first.data && { kind: first.card.kind, items: first.data.items });
    if (root.open && (aloud ?? host.autoSpeak())) void host.speak(spoken);
  }
  async function refresh(quiet = false) {
    if (!plan || !ui.consent.hidden) return;
    const mine = run; if (!quiet) say("Checking again…");
    await Promise.all(cards.map(entry => fill(entry, mine)));
    if (!quiet && mine === run) say(gap ? `Still nothing. I checked at ${stamp(Date.now())}.` : `Checked at ${stamp(Date.now())}.`);
  }

  // --- Athena
  function stopTalking() { turn++; if (talking) { talking = false; host.hush(); } for (const entry of cards) delete entry.node.dataset.on; ui.brief.textContent = "Brief me"; }
  /** She goes card by card. Without her voice the same words are captions. */
  async function brief() {
    if (talking) { stopTalking(); return; }
    const mine = ++turn; talking = true; ui.brief.textContent = "Stop";
    let speaking = true;
    for (const entry of cards.filter(c => c.data?.items.length)) {
      const text = entry.card.say(entry.data);
      for (const other of cards) delete other.node.dataset.on;
      entry.node.dataset.on = ""; entry.node.scrollIntoView({ block: "nearest", behavior: host.motion() ? "smooth" : "auto" }); say(text);
      const spoken = speaking ? await host.speak(text) : "silent";
      if (mine !== turn) return;
      if (spoken === "stopped") break;
      if (spoken === "silent") { speaking = false; await host.wait(readingTime(text)); if (mine !== turn) return; }
    }
    stopTalking();
  }

  /** What goes in the conversation once a lookup has finished. */
  function written({ card, data, error }) {
    if (!data) return notGot(error);
    const source = card.kind !== "news" ? ` Source: ${[...new Set(data.items.map(i => i.source))].filter(Boolean).join(", ") || ({ weather: "Open-Meteo", air: AIR_SOURCE }[card.kind] ?? "ESPN")}${data.stale ? `, an older copy from ${stamp(data.at)}` : ""}.` : "";
    return `${(card.write ?? card.say)(data)}${card.write && card.kind === "games" ? "" : source}`;
  }
  // ANSWER-SCENES-1: her own screen can show one answer as a scene. It needs
  // the same permission, and anything that must be asked first opens here.
  const canAnswer = next => !next.other && (["weather", "coin", "quote", "company", "fx"].includes(next.kind) || next.topic === "weather") &&
    (gate => gate.ok && !gate.ask)(planNow(wordsOf(next), { permission: host.permission(), native: host.native() }));
  async function answer(next) {
    const [card] = planCards(next, look, next.kind === "weather" && next.place ? () => look.place(next.place) : homePlace).cards;
    try { const data = await card.load(); return { kind: card.kind, when: card.when, asked: card.asked, tell: card.kind === "air" || card.kind === "price" && Boolean(next.moved || next.hours || next.amount || next.spend || next.paid) || card.kind === "weather" && Boolean(next.about || next.part || next.wear || next.sun || next.other || next.hour !== undefined || /^next |\d$/.test(next.when)), data, spoken: card.say(data), text: written({ card, data }) }; }
    catch (error) { const text = written({ card, error: reasonOf(error) }); return { kind: card.kind, data: null, spoken: text, text }; }
  }

  /** NOW-REAL-1: a team's games for her reminders and the calendar, with no page opened. Null when it must be asked first, or did not work. */
  async function games(next) {
    const gate = planNow(wordsOf(next), { permission: host.permission(), native: host.native() }); if (!gate.ok || gate.ask) return null;
    try { return (await look.team(next)).items; } catch { return null; }
  }

  const wordsOf = next => next.other ? `${next.place} and ${next.other}` : next.query ?? next.name ?? next.place ?? "";
  /** One lookup from any door: chat, a chip, a row or the box. */
  function ask(next, options = {}) {
    const gate = planNow(wordsOf(next), { permission: host.permission(), native: host.native() });
    if (!gate.ok) { stopTalking(); run++; plan = planCards(next, look, homePlace); cards = []; gap = null; frameGap(); ui.grid.replaceChildren(); clearInterval(timer); renderRails(); ui.consent.hidden = true; say(gate.reason, gate.aegis ? "aegis" : "error"); status(gate.reason); return "refused"; }
    if (gate.ask && !options.approved) {
      stopTalking(); run++; pending = { next, options }; cards = []; gap = null; frameGap(); ui.grid.replaceChildren(); clearInterval(timer);
      ui.consent.hidden = false; say("Shall I look this up?"); ui.agree.focus(); return "asked";
    }
    void show(next, options); wake(); return "searching";
  }
  function open(next = { kind: "topic", topic: "all" }, options = {}) { if (!root.open) root.showModal(); wake(); return ask(next, options); }
  function close() { if (root.open) root.close(); }

  ui.form.addEventListener("submit", event => { event.preventDefault(); const next = parseNowQuery(ui.input.value); if (next) { ui.input.blur(); ask(next); } });
  ui.agree.addEventListener("click", () => { const held = pending; pending = null; if (held) { void show(held.next, held.options); wake(); } });
  ui.brief.addEventListener("click", () => void brief());
  ui.refresh.addEventListener("click", () => void refresh());
  // The connection is back: look at once, not at the next minute.
  globalThis.addEventListener("online", () => { if (root.open && gap) void refresh(true); });
  ui.close.addEventListener("click", close);
  root.addEventListener("cancel", event => { if (talking) { event.preventDefault(); stopTalking(); } });
  root.addEventListener("close", () => { stopTalking(); host.hush(); clearInterval(timer); pending = null; });
  $("sources").textContent = `Athena will ask ${SOURCES} from this device. Your question, or the city for the weather, goes to the source that answers it. No account or key is used.`;
  return Object.freeze({ open, close, canAnswer, answer, games, forgetPlace() { place = null; }, get isOpen() { return root.open; } });
}
