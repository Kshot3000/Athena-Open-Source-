/**
 * SPORTS-ODDS-1: the lookups behind Sports and odds. Each names one kind that
 * the native reader (now_feeds.rs) knows; nothing here is an address, and
 * nothing here can place a bet.
 */
import { admitNow, orderGames, parseTeams } from "./now-feeds.mjs";
import { leagueLabel } from "./now-match.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { TITLES, marketFor, parseBoard, parseGame, parseHistory, parseMarkets, parseSportsNews, parseTable, parseTitle, sameTeam } from "./odds-feeds.mjs";

export const MAIN = Object.freeze(["nfl", "nba", "nhl", "mlb", "epl"]);
const WEEKLY = ["nfl", "ncaaf"], DAY = 86_400_000;
/** ESPN keeps its days on the US East Coast. */
const dayKey = ms => new Date(ms - 5 * 3_600_000).toISOString().slice(0, 10).replaceAll("-", "");
const unique = games => { const seen = new Set(); return games.filter(g => !seen.has(g.id) && seen.add(g.id)); };

export function createOddsLookups({ feed, now = Date.now }) {
  const get = async (kind, query, parse) => {
    const out = await feed(kind, query);
    if (typeof out?.text !== "string") throw new Error("The lookup returned nothing readable.");
    return { value: parse(out.text), at: out.fetched_at || now(), stale: out.stale === true };
  };
  const safe = items => admitNow(items, screenInput).items;
  const api = {
    /** A league's games around now with their lines. `short` leaves out the days further off. */
    async board(league, short = false) {
      const days = WEEKLY.includes(league) ? [] : short ? [1] : [-1, 1, 2];
      const jobs = [["scores", league], ...days.map(day => ["day", `${league}:${dayKey(now() + day * DAY)}`])].map(([kind, query]) => get(kind, query, text => parseBoard(text, league)));
      const settled = await Promise.allSettled(jobs), good = settled.flatMap(s => s.status === "fulfilled" ? [s.value] : []);
      if (!good.length) throw settled[0].reason;
      return { items: orderGames(unique(safe(good.flatMap(g => g.value))).filter(g => Math.abs(g.time - now()) < 10 * DAY), now()), at: Math.min(...good.map(g => g.at)), stale: good.some(g => g.stale), missing: [] };
    },
    async boards(leagues) {
      const settled = await Promise.allSettled(leagues.map(league => api.board(league, true))), good = settled.flatMap(s => s.status === "fulfilled" ? [s.value] : []);
      if (!good.length) throw settled[0].reason;
      return { items: orderGames(good.flatMap(g => g.items).filter(g => g.live || Math.abs(g.time - now()) < 3 * DAY), now()), at: Math.min(...good.map(g => g.at)), stale: good.some(g => g.stale), missing: leagues.filter((_, i) => settled[i].status === "rejected").map(leagueLabel) };
    },
    /** Puts Polymarket's price on each game that has one. */
    async markets(league, games) { const { value } = await get("betmarkets", league, parseMarkets); for (const g of games) if (g.league === league) g.market = marketFor(g, value); },
    async game(g) { const got = await get("game", g.id, parseGame); return got.value; },
    async title(league) {
      const [got, teams] = await Promise.allSettled([get("title", league, parseTitle), ["ncaaf", "ncaam"].includes(league) ? null : get("teams", league, parseTeams)]);
      if (got.status === "rejected") throw got.reason;
      const known = teams.value?.value ?? [], items = safe(got.value.value.items).map(item => { const own = known.find(team => sameTeam(item.name, team)); return { ...item, short: "", color: own?.color ?? "", trim: own?.trim ?? "" }; });
      return { ...got.value, value: { ...got.value.value, items } };
    },
    async table(league) {
      const [got, teams] = await Promise.allSettled([get("table", league, text => parseTable(text, league)), get("teams", league, parseTeams)]);
      if (got.status === "rejected") throw got.reason;
      for (const row of got.value.value.groups.flatMap(g => g.rows)) { const own = teams.value?.value.find(team => team.id === row.team); row.color = own?.color ?? ""; row.trim = own?.trim ?? ""; }
      return { ...got.value, value: { ...got.value.value, groups: got.value.value.groups.map(g => ({ ...g, rows: safe(g.rows) })) } };
    },
    async news(leagues) {
      const settled = await Promise.allSettled(leagues.map(league => get("sportsnews", league, text => parseSportsNews(text, now())))), good = settled.flatMap(s => s.status === "fulfilled" ? [s.value] : []);
      if (!good.length) throw settled[0].reason;
      return { value: unique(safe(good.flatMap(g => g.value))).sort((a, b) => b.time - a.time).slice(0, 30), at: Math.min(...good.map(g => g.at)), stale: good.some(g => g.stale) };
    },
    async history(token, span) { return (await get("pricehistory", `${token}:${span}`, parseHistory)).value; },
    hasTitle: league => league in TITLES,
  };
  return api;
}
