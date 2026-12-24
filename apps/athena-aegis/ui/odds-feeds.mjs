/**
 * SPORTS-ODDS-1: the raw answers of ESPN and Polymarket as plain facts, and
 * facts as sentences. Pure module: no DOM, no network, no model. Every answer
 * is untrusted text. A price that is missing stays missing.
 */
import { clean, pageUrl } from "./world-feeds.mjs";
import { gameWords, parseScores } from "./now-feeds.mjs";
import { american, breakEven, fairChances, finePercent, percent, signed } from "./odds-math.mjs";

const number = value => typeof value === "number" && Number.isFinite(value) ? value : typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)) ? Number(value) : null;
const read = (text, name) => { try { return JSON.parse(text); } catch { throw new Error(`${name} sent something Athena cannot read.`); } };
const list = value => Array.isArray(value) ? value : [];
const fold = text => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
const share = value => { const n = number(value); return n !== null && n >= 0 && n <= 1 ? n : null; };

/** Leagues with one season-long "who wins it all" market that is small enough to read. */
export const TITLES = Object.freeze({ nfl: "the Super Bowl", nba: "the NBA title", mlb: "the World Series", nhl: "the Stanley Cup", ncaaf: "the college football title", ncaam: "the college basketball title", epl: "the Premier League", laliga: "La Liga", ucl: "the Champions League" });
/** ESPN's college basketball table is too large to be read here. */
export const TABLES = Object.freeze(["nfl", "nba", "mlb", "nhl", "wnba", "ncaaf", "epl", "laliga", "mls", "ucl"]);
const SOCCER = ["epl", "laliga", "mls", "ucl"];

// ---- The bookmaker's lines -------------------------------------------------
/** One price: what it is now and what it opened at. "o35.5" and "+7" are lines. */
function price(raw) {
  const at = part => ({ odds: american(part?.odds), line: number(String(part?.line ?? "").replace(/^[ou]/i, "")) });
  const now = at(raw?.close), open = at(raw?.open);
  return now.odds === null ? null : { odds: now.odds, line: now.line, openOdds: open.odds, openLine: open.line };
}
export function parseLines(raw) {
  const from = list(raw).find(item => item?.moneyline || item?.pointSpread || item?.total); if (!from) return null;
  const pair = (group, one, two) => { const a = price(group?.[one]), b = price(group?.[two]); return a && b ? { [one]: a, [two]: b } : null; };
  const win = pair(from.moneyline, "away", "home"), draw = price(from.moneyline?.draw), spread = pair(from.pointSpread, "away", "home"), total = pair(from.total, "over", "under");
  const lines = { book: clean(from.provider?.displayName ?? from.provider?.name, 30) || "Sportsbook", win: win && (draw ? { ...win, draw } : win),
    spread: spread && spread.away.line !== null && spread.home.line !== null ? spread : null, total: total && total.over.line !== null ? total : null };
  return lines.win || lines.spread || lines.total ? lines : null;
}
/** The chances in the book's prices to win: {away, draw, home}, without its share. */
export function bookChances(lines) {
  if (!lines?.win) return null;
  const sides = ["away", ...(lines.win.draw ? ["draw"] : []), "home"], fair = fairChances(sides.map(side => lines.win[side].odds));
  return fair && { ...Object.fromEntries(sides.map((side, i) => [side, fair.chances[i]])), cut: fair.cut };
}
/** The scoreboard Right now reads, with the lines that stand in it. */
export function parseBoard(text, league) {
  const games = parseScores(text, league), raw = new Map(list(read(text, "ESPN")?.events).map(e => [`${league}:${clean(e?.id, 20)}`, e]));
  return games.filter(g => g.sides.every(s => !/^tbd$/i.test(s.name))).map(g => ({ ...g, lines: parseLines(raw.get(g.id)?.competitions?.[0]?.odds) }));
}

// ---- Prediction markets ----------------------------------------------------
const listed = text => { try { return list(JSON.parse(text)); } catch { return []; } };
const NOISE = /\b(?:fc|afc|cf|sc|ac|cd|ud|rcd|rc|club|de|and|the)\b/g;
const core = text => fold(text).replace(NOISE, " ").replace(/\s+/g, " ").trim();
/** Whether a market's name for a team is this side of the game. */
export function sameTeam(name, side) {
  const said = core(name); if (!said) return false;
  const names = [side.full, side.name, side.nick].map(core).filter(Boolean);
  if (names.includes(said)) return true;
  const words = new Set(said.split(" "));
  return names.slice(0, 2).some(own => { const parts = own.split(" "); return parts.every(word => words.has(word)) || [...words].every(word => parts.includes(word)); });
}
/** Every open "who wins this game" market: one per game, or one per outcome in soccer. */
export function parseMarkets(text) {
  const raw = read(text, "Polymarket"); if (!Array.isArray(raw)) throw new Error("Polymarket changed its answer, so it cannot be read.");
  const events = new Map();
  for (const m of raw) {
    const time = Date.parse(String(m?.gameStartTime ?? "").replace(" ", "T").replace(/\+00$/, "Z")), names = listed(m?.outcomes).map(name => clean(name, 60)), prices = listed(m?.outcomePrices).map(share), tokens = listed(m?.clobTokenIds).map(id => /^\d{10,90}$/.test(id) ? id : "");
    const slug = clean(m?.events?.[0]?.slug, 120);
    if (!Number.isFinite(time) || !slug || names.length !== 2 || prices.length !== 2 || prices.includes(null) || m.closed === true) continue;
    const event = events.get(slug) ?? { slug, time, volume: 0, outcomes: [] };
    event.volume += number(m.volumeNum) ?? 0;
    const change = number(m.oneDayPriceChange);
    if (/^yes$/i.test(names[0])) { const label = clean(m.groupItemTitle, 90); event.outcomes.push({ name: /^draw\b/i.test(label) ? "draw" : label, chance: prices[0], token: tokens[0] ?? "", change }); }
    else names.forEach((name, i) => event.outcomes.push({ name, chance: prices[i], token: tokens[i] ?? "", change: change === null ? null : i ? -change : change }));
    events.set(slug, event);
  }
  return [...events.values()].filter(event => event.outcomes.length > 1);
}
/** The market for one game, or null. Both teams have to be in it. */
export function marketFor(game, markets) {
  const [away, home] = game.sides, near = markets.map(m => ({ m, off: Math.abs(m.time - game.time) })).filter(({ off }) => off < 12 * 3_600_000).sort((a, b) => a.off - b.off);
  for (const { m } of near) {
    const teams = m.outcomes.filter(o => o.name !== "draw"), a = teams.find(o => sameTeam(o.name, away)), h = teams.find(o => o !== a && sameTeam(o.name, home)), draw = m.outcomes.find(o => o.name === "draw");
    if (a && h) return { away: a.chance, home: h.chance, ...(draw ? { draw: draw.chance } : {}), change: h.change, token: h.token, volume: m.volume };
  }
  return null;
}
export function parseTitle(text) {
  const events = list(read(text, "Polymarket")?.events).filter(e => /\bchampion\b/i.test(e?.title) && !/\b(?:conference|division|afc|nfc|teams?|country|women'?s|winning)\b/i.test(e.title));
  const best = events.sort((a, b) => list(b.markets).length - list(a.markets).length)[0];
  if (!best) return { name: "", volume: 0, early: false, items: [] };
  const items = list(best.markets).flatMap(m => {
    const name = clean(m?.groupItemTitle, 60), chance = share(listed(m?.outcomePrices)[0]), token = listed(m?.clobTokenIds)[0];
    return !name || chance === null || m.active === false || m.closed === true ? [] : [{ kind: "runner", name, chance, day: number(m.oneDayPriceChange), week: number(m.oneWeekPriceChange), token: /^\d{10,90}$/.test(token) ? token : "", source: "Polymarket" }];
  }).sort((a, b) => b.chance - a.chance);
  // Hardly anyone has traded yet, or the prices add up to far more than one winner: they say little.
  const volume = number(best.volume) ?? 0, sum = items.reduce((all, item) => all + item.chance, 0);
  return { name: clean(best.title, 90), volume, early: volume < 25_000 || sum > 1.35, items };
}
/** Prices over time: [{time, chance}], oldest first. */
export function parseHistory(text) {
  const raw = read(text, "Polymarket"); if (!Array.isArray(raw?.data)) throw new Error("Polymarket changed its answer, so it cannot be read.");
  return raw.data.flatMap(at => { const time = number(at?.timestamp), chance = share(at?.price); return time === null || chance === null ? [] : [{ time: time * 1000, chance }]; });
}

// ---- One game --------------------------------------------------------------
const thin = (points, most) => points.length <= most ? points : points.filter((_, i) => i === points.length - 1 || i % Math.ceil(points.length / most) === 0);
export function parseGame(text) {
  const raw = read(text, "ESPN"), plays = new Map([...list(raw?.plays), ...list(raw?.drives?.previous).flatMap(d => list(d?.plays)), ...list(raw?.drives?.current?.plays)].map(p => [String(p?.id), p]));
  const side = key => { const value = number(raw?.predictor?.[key]?.gameProjection); return value !== null && value >= 0 && value <= 100 ? value / 100 : null; };
  const away = side("awayTeam"), home = side("homeTeam");
  const course = list(raw?.winprobability).flatMap(at => {
    const chance = share(at?.homeWinPercentage), play = plays.get(String(at?.playId)); if (chance === null) return [];
    const score = number(play?.awayScore) !== null && number(play?.homeScore) !== null ? [number(play.awayScore), number(play.homeScore)] : null;
    return [{ home: chance, when: clean([play?.clock?.displayValue, play?.period?.displayValue ?? (number(play?.period?.number) ? `Period ${play.period.number}` : "")].filter(Boolean).join(", "), 40), score }];
  });
  const byTeam = (items, make) => new Map(list(items).map(item => [clean(item?.team?.id, 10), make(item)]));
  const form = byTeam(raw?.lastFiveGames, item => list(item.events).flatMap(e => /^[WLDT]$/.test(e?.gameResult) ? [{ result: e.gameResult === "T" ? "D" : e.gameResult, score: clean(e.score, 14), against: clean(e.opponent?.displayName, 50), away: e.atVs === "@", time: Date.parse(e.gameDate) || null }] : []).slice(-5));
  const RANK = { out: 0, "injured reserve": 1, doubtful: 2, questionable: 3, "day-to-day": 4 };
  const hurt = byTeam(raw?.injuries, item => list(item.injuries).flatMap(i => { const name = clean(i?.athlete?.displayName, 50), status = clean(i?.status, 30); return name && status && !/^active$/i.test(status) ? [{ name, status, place: clean(i.athlete.position?.abbreviation, 6) }] : []; })
    .sort((a, b) => (RANK[a.status.toLowerCase()] ?? 5) - (RANK[b.status.toLowerCase()] ?? 5)));
  return { lines: parseLines(raw?.pickcenter), forecast: away !== null && home !== null && away + home > 0 ? { away, home } : null, course: thin(course, 180), form, hurt };
}

// ---- Tables and news -------------------------------------------------------
const COLUMNS = {
  soccer: [["GP", "gamesPlayed"], ["W", "wins"], ["D", "ties"], ["L", "losses"], ["GD", "pointDifferential"], ["Pts", "points"]],
  nhl: [["GP", "gamesPlayed"], ["W", "wins"], ["L", "losses"], ["OTL", "otLosses"], ["Pts", "points"], ["Streak", "streak"]],
  nfl: [["W", "wins"], ["L", "losses"], ["T", "ties"], ["Pct", "winPercent"], ["Diff", "pointDifferential"], ["Streak", "streak"]],
  ncaaf: [["Record", "overall"], ["Home", "Home"], ["Road", "Road"]],
  other: [["W", "wins"], ["L", "losses"], ["Pct", "winPercent"], ["GB", "gamesBehind"], ["Streak", "streak"]],
};
export function parseTable(text, league) {
  const raw = read(text, "ESPN"), groups = list(raw?.children).length ? raw.children : [raw], columns = COLUMNS[SOCCER.includes(league) ? "soccer" : league] ?? COLUMNS.other;
  const found = groups.flatMap(group => {
    const rows = list(group?.standings?.entries).flatMap(entry => {
      const stat = name => clean(list(entry?.stats).find(s => s?.name === name)?.displayValue, 14), full = clean(entry?.team?.displayName, 60); if (!full) return [];
      return [{ kind: "row", team: clean(entry.team.id, 10), name: clean(entry.team.shortDisplayName, 40) || full, full, short: clean(entry.team.abbreviation, 6), color: "", trim: "", order: number(SOCCER.includes(league) ? stat("rank") : stat("playoffSeed")) ?? 99, best: number(stat("leagueWinPercent")) ?? 0, cells: columns.map(([, name]) => stat(name) || "–"), note: clean(entry.note?.description, 70), source: "ESPN" }];
    }).sort((a, b) => league === "ncaaf" ? b.best - a.best : a.order - b.order);
    return rows.length ? [{ name: clean(group.name, 60), rows }] : [];
  });
  if (!found.length) throw new Error("ESPN has no table for this league right now.");
  return { columns: columns.map(([label]) => label), groups: found };
}
export function parseSportsNews(text, now = Date.now()) {
  const articles = read(text, "ESPN")?.articles; if (!Array.isArray(articles)) throw new Error("ESPN changed its answer, so it cannot be read.");
  return articles.flatMap(a => {
    const title = clean(a?.headline, 200), time = Date.parse(a?.published), url = pageUrl(a?.links?.web?.href ?? "");
    let host = ""; try { host = new URL(url).hostname; } catch { /* No page to open. */ }
    return !title || !Number.isFinite(time) || time > now + 3_600_000 || !/(?:^|\.)espn\.com$/.test(host) ? [] : [{ kind: "story", id: url, title, detail: clean(a.description, 300), outlet: "ESPN", time, url, source: "ESPN" }];
  }).sort((a, b) => b.time - a.time);
}

// ---- Words -----------------------------------------------------------------
const PRO = ["nfl", "nba", "mlb", "nhl", "wnba"];
export const called = (side, g) => PRO.includes(g.league) ? `the ${side.name}` : side.name;
const capital = text => text ? text[0].toUpperCase() + text.slice(1) : text;
const plural = (side, g) => PRO.includes(g.league) ? "are" : "is";
/** Every source's view of who wins, in one shape: {id, name, away, draw?, home}. */
export function viewsOf(game) {
  const book = bookChances(game.lines), over = game.done || game.off, out = [];
  if (book) out.push({ id: "book", name: game.lines.book, away: book.away, home: book.home, ...(book.draw !== undefined ? { draw: book.draw } : {}) });
  if (game.market && !over) out.push({ id: "market", name: "Polymarket", away: game.market.away, home: game.market.home, ...(game.market.draw !== undefined ? { draw: game.market.draw } : {}) });
  if (game.more?.forecast) out.push({ id: "forecast", name: "ESPN forecast", ...game.more.forecast });
  return out;
}
const leader = view => { const top = Math.max(view.away, view.home, view.draw ?? 0), tops = ["away", "draw", "home"].filter(key => view[key] === top); return tops.length === 1 ? tops[0] : ""; };
/** Whether the sources agree, in one sentence. */
export function agreeWords(game, views = viewsOf(game)) {
  if (views.length < 2) return "";
  const leads = views.map(leader), [away, home] = game.sides, name = key => key === "draw" ? "a draw" : called(key === "away" ? away : home, game);
  const gap = Math.max(...["away", "home"].map(key => { const all = views.map(v => v[key]); return Math.max(...all) - Math.min(...all); }));
  if (leads[0] && leads.every(lead => lead === leads[0])) return `${views.length === 2 ? "Both" : "All three"} favor ${name(leads[0])}${gap >= 0.1 ? `, but they are ${Math.round(gap * 100)} points apart` : ""}.`;
  return "They do not agree on a favorite.";
}
/** The spread as people say it: "7-point favorites". */
function spreadWords(game) {
  const spread = game.lines?.spread; if (!spread || SOCCER.includes(game.league) || ["mlb", "nhl"].includes(game.league)) return "";
  if (spread.home.line === 0) return "no points either way";
  const side = spread.away.line < 0 ? 0 : 1, points = Math.abs(spread[side ? "home" : "away"].line);
  return `${called(game.sides[side], game)} ${plural(game.sides[side], game)} favored by ${points} ${points === 1 ? "point" : "points"}`;
}
/** What the lines came to once the game was over. */
export function settledWords(game) {
  const [away, home] = game.sides, lines = game.lines; if (!game.done || !lines || away.score === null || home.score === null) return [];
  const out = [];
  if (lines.spread && lines.spread.home.line !== 0) {
    const side = lines.spread.away.line < 0 ? away : home, other = side === away ? home : away, line = lines.spread[side === away ? "away" : "home"].line, left = side.score - other.score + line;
    out.push(`${capital(called(side, game))} had to win by more than ${Math.abs(line)} and ${left > 0 ? "did" : left === 0 ? "landed exactly on it, so those bets were returned" : "did not"}.`);
  }
  if (lines.total) { const sum = away.score + home.score, line = lines.total.over.line; out.push(sum === line ? `The total was exactly ${line}.` : `The total was ${sum}, ${sum > line ? "over" : "under"} the line of ${line}.`); }
  return out;
}
/** The answer to "what are the odds on this game". */
export function oddsWords(game, now = Date.now()) {
  const start = gameWords(game, now), views = viewsOf(game), book = views.find(v => v.id === "book"), market = views.find(v => v.id === "market"), forecast = views.find(v => v.id === "forecast"), [away, home] = game.sides;
  if (game.done) return [start, ...settledWords(game)].join(" ");
  if (!views.length && !game.lines) return `${start} No odds are listed for it yet.`;
  const lead = views.length ? leader(views[0]) : "", side = lead === "away" ? away : lead === "home" ? home : null, parts = [start];
  if (game.lines) {
    const line = spreadWords(game), key = side === away ? "away" : "home", win = side && game.lines.win ? `${signed(game.lines.win[key].odds)} to win` : "";
    if (line) parts.push(`At ${game.lines.book}, ${line}${win ? `, ${win}` : ""}${game.lines.total ? `, and the total is ${game.lines.total.over.line}` : ""}.`);
    else if (win) parts.push(`At ${game.lines.book}, ${called(side, game)} ${plural(side, game)} the ${game.lines.win.draw ? "most likely winner" : "favorite"}, ${win}${game.lines.total ? `, and the total is ${game.lines.total.over.line}` : ""}.`);
  }
  if (side) {
    const key = side === away ? "away" : "home", said = [book && `the odds give them ${percent(book[key])}`, market && `Polymarket gives them ${percent(market[key])}`, forecast && `ESPN's forecast says ${percent(forecast[key])}`].filter(Boolean);
    // Without the lines nobody has been named yet.
    if (!parts[1]) parts.push(`${capital(called(side, game))} ${plural(side, game)} the favorite.`);
    parts.push(`${capital(new Intl.ListFormat("en").format(said))}.`);
  }
  return parts.join(" ");
}
export function titleWords(league, title, team = null) {
  const what = TITLES[league], top = title.items.slice(0, 3); if (!top.length) return `I found no open market on who wins ${what}.`;
  if (title.early) return `Hardly anyone has traded on who wins ${what} yet, so those prices say little so far.`;
  const names = PRO.includes(league) ? item => `the ${item.name}` : item => item.name;
  if (team) { const place = title.items.indexOf(team); return `Polymarket gives ${names(team)} ${finePercent(team.chance)} to win ${what}, ${place ? `number ${place + 1} on the list. ${capital(names(top[0]))} lead with ${finePercent(top[0].chance)}` : "more than anyone else"}.`; }
  return `To win ${what}, Polymarket has ${new Intl.ListFormat("en").format(top.map(item => `${names(item)} at ${finePercent(item.chance)}`))}.`;
}
/** The one bet a pick stands for: its name, its price and the fair chance when it is known. */
export function picksOf(game) {
  const [away, home] = game.sides, lines = game.lines, out = [], fair = group => fairChances(Object.values(group).map(p => p.odds));
  const add = (id, group, key, label) => { const all = Object.keys(group), f = fair(group); out.push({ id, label, odds: group[key].odds, times: null, fair: f ? f.chances[all.indexOf(key)] : null }); };
  if (lines?.win) { add("win-away", lines.win, "away", `${away.name} to win`); if (lines.win.draw) add("win-draw", lines.win, "draw", "A draw"); add("win-home", lines.win, "home", `${home.name} to win`); }
  if (lines?.spread) for (const [key, side] of [["away", away], ["home", home]]) add(`spread-${key}`, lines.spread, key, `${side.name} ${signed(lines.spread[key].line)}`);
  if (lines?.total) for (const key of ["over", "under"]) add(`total-${key}`, lines.total, key, `${capital(key)} ${lines.total[key].line}`);
  return out;
}
export { breakEven };
