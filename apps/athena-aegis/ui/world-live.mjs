// WORLD-LIVE-1: weather and league games for the World view, and the
// choice of what to show while the globe turns by itself.
//
// Pure module: no DOM, no network, no globe. Measurements and scores are used
// as their source gives them. A game whose city is not known stays in the list
// without a place; nothing is put on the globe by guesswork.
import { clean, DAY } from "./world-feeds.mjs";
import { cityPlace } from "./world-cities.mjs";
import { gameWords, parseScores } from "./now-feeds.mjs";

const HOUR = 3_600_000;
const finite = Number.isFinite;

// ── Weather measured at airports ───────────────────────────────────
/** One airport per city. The native side asks for exactly these reports. */
export const STATIONS = Object.freeze(Object.fromEntries((
  "KJFK New York,KLAX Los Angeles,KORD Chicago,KDEN Denver,KMIA Miami,KDFW Dallas,KSEA Seattle,KATL Atlanta,KPHX Phoenix,CYYZ Toronto,CYVR Vancouver,CYWG Winnipeg,MMMX Mexico City,MUHA Havana,PANC Anchorage,PHNL Honolulu,"
  + "SKBO Bogotá,SPJC Lima,SBGR São Paulo,SBGL Rio de Janeiro,SAEZ Buenos Aires,SCEL Santiago,BIKF Reykjavík,EGLL London,EIDW Dublin,LFPG Paris,EDDB Berlin,LEMD Madrid,LPPT Lisbon,LIRF Rome,LGAV Athens,ESSA Stockholm,ENGM Oslo,EPWA Warsaw,UUEE Moscow,LTFM Istanbul,"
  + "HECA Cairo,GMMN Casablanca,DNMM Lagos,DGAA Accra,GOBD Dakar,HAAB Addis Ababa,HKJK Nairobi,FAOR Johannesburg,FACT Cape Town,FMMI Antananarivo,OERK Riyadh,OMDB Dubai,OIIE Tehran,OPKC Karachi,VIDP Delhi,VABB Mumbai,VGHS Dhaka,VCBI Colombo,"
  + "VTBS Bangkok,WSSS Singapore,WIII Jakarta,RPLL Manila,VHHH Hong Kong,ZBAA Beijing,ZSPD Shanghai,RKSI Seoul,RJTT Tokyo,UTTT Tashkent,UAAA Almaty,ZMCK Ulaanbaatar,YSSY Sydney,YMML Melbourne,YPPH Perth,NZAA Auckland,PGUM Guam"
).split(",").map(row => [row.slice(0, 4), row.slice(5)])));

// The first match wins, so the worst weather in a report names it. The number
// says how much it matters on a globe that shows only a few.
const SKY = [
  [/FC/, "Tornado or waterspout", 1], [/TS.*GR|GR.*TS/, "Thunderstorm with hail", 0.95], [/TS/, "Thunderstorm", 0.9], [/FZ(?:RA|DZ)/, "Freezing rain", 0.9], [/GR/, "Hail", 0.85],
  [/\+(?:SH|BL)?SN|\+SNRA/, "Heavy snow", 0.88], [/(?:SS|DS)/, "Dust storm", 0.85], [/\+(?:SH)?RA/, "Heavy rain", 0.75], [/BLSN/, "Blowing snow", 0.75], [/-(?:SH)?SN/, "Light snow", 0.55], [/SN|SG|PL|GS/, "Snow", 0.65],
  [/SHRA/, "Showers", 0.5], [/-RA/, "Light rain", 0.45], [/RA/, "Rain", 0.55], [/DZ/, "Drizzle", 0.4], [/FU/, "Smoke", 0.6], [/DU|SA/, "Blowing dust", 0.55], [/FZFG/, "Freezing fog", 0.55], [/(?:^| )[A-Z]{0,2}FG/, "Fog", 0.45], [/HZ/, "Haze", 0.35], [/BR/, "Mist", 0.3],
];
// CAVOK and NSC promise no low cloud, not an empty sky.
const COVER = [[/OVC|VV/, "Overcast"], [/BKN/, "Mostly cloudy"], [/SCT/, "Partly cloudy"], [/FEW|CAVOK|NSC/, "Mostly clear"], [/CLR|SKC|NCD/, "Clear"]];
export function skyWords(wx, clouds) {
  const now = clean(wx, 60).split(" ").filter(part => !part.startsWith("VC")).join(" "), hit = now && SKY.find(([pattern]) => pattern.test(now));
  if (hit) return { label: hit[1], weight: hit[2] };
  const cover = COVER.find(([pattern]) => pattern.test(clouds));
  return { label: cover?.[1] ?? "", weight: 0.2 };
}
export const warmth = (celsius, fahrenheit) => `${Math.round(fahrenheit ? celsius * 1.8 + 32 : celsius)}°${fahrenheit ? "F" : "C"}`.replace(/^-0/, "0");

export function parseReports(text, { fahrenheit = false, now = Date.now() } = {}) {
  let raw; try { raw = JSON.parse(text); } catch { throw new Error("NOAA's airport weather sent something that is not a feed."); }
  if (!Array.isArray(raw)) throw new Error("NOAA's airport weather changed its feed, so it cannot be read.");
  const newest = new Map();
  for (const r of raw) if (Object.hasOwn(STATIONS, r?.icaoId) && finite(r.obsTime) && r.obsTime > (newest.get(r.icaoId)?.obsTime ?? 0)) newest.set(r.icaoId, r);
  return [...newest.values()].flatMap(r => {
    const time = r.obsTime * 1000, temp = r.temp, lat = r.lat, lon = r.lon;
    // A report older than three hours is not the weather now.
    if (!finite(temp) || Math.abs(temp) > 65 || !finite(lat) || !finite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || now - time > 3 * HOUR || time > now + HOUR) return [];
    const city = STATIONS[r.icaoId], covers = [r.cover, ...(Array.isArray(r.clouds) ? r.clouds.map(c => c?.cover) : [])].filter(c => typeof c === "string").join(" ");
    const sky = skyWords(r.wxString, covers), knots = finite(r.wspd) ? r.wspd : null, gust = finite(r.wgst) ? r.wgst : null, blow = Math.max(knots ?? 0, gust ?? 0);
    const windy = blow >= 34 && sky.weight < 0.7, label = windy ? "Strong wind" : sky.label;
    const speed = kn => (fahrenheit ? `${Math.round(kn * 1.15078)} mph` : `${Math.round(kn * 1.852)} km/h`);
    return [{
      id: `weather:${r.icaoId}`, layer: "weather", city, temp, sky: label, title: `${city}: ${warmth(temp, fahrenheit)}${label ? `, ${label.toLowerCase()}` : ""}`, lat, lon, time,
      weight: Math.max(sky.weight, windy ? 0.75 : 0, temp >= 40 || temp <= -20 ? 0.7 : temp >= 35 || temp <= -10 ? 0.5 : 0),
      facts: [`${warmth(temp, true)} (${warmth(temp, false)})`, ...(label ? [label === "Clear" ? "Clear sky" : label] : []), ...(knots === null ? [] : [knots ? `Wind ${speed(knots)}${gust ? `, gusts ${speed(gust)}` : ""}` : "No wind"]), "Measured at the airport, from NOAA's Aviation Weather Center"],
      source: "NOAA", url: "",
    }];
  });
}

// ── League games ───────────────────────────────────────────────────
/** The leagues World follows, most followed first where all else is equal. */
export const GAMES = Object.freeze({ nfl: "NFL", epl: "Premier League", ucl: "Champions League", nba: "NBA", mlb: "MLB", nhl: "NHL", laliga: "La Liga", mls: "MLS", wnba: "WNBA" });
const RANK = Object.keys(GAMES);
const clock = (ms, options) => new Intl.DateTimeFormat("en-US", options).format(ms);
const ended = (time, now) => { const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(time).setHours(0, 0, 0, 0)) / DAY); return days < 1 ? "" : days === 1 ? " yesterday" : `, ${clock(time, { weekday: "long" })}`; };
// These play about once a week, so their last round stays a little longer.
const WEEKLY = new Set(["nfl", "epl", "ucl", "laliga", "mls"]), reach = league => (WEEKLY.has(league) ? 4 : 2) * DAY;
/** A soccer scoreboard holds one day. The calendar in the same answer names
 *  the others; these are the ones close enough to show, as YYYYMMDD. */
export function matchDays(text, league, now = Date.now()) {
  if (!["epl", "laliga", "mls"].includes(league)) return [];
  let raw; try { raw = JSON.parse(text); } catch { return []; }
  const calendar = raw?.leagues?.[0]?.calendar, day = value => (typeof value === "string" && /^20\d\d-\d\d-\d\dT/.test(value) ? value.slice(0, 10) : "");
  const have = new Set((Array.isArray(raw?.events) ? raw.events : []).map(e => day(e?.date)));
  return [...new Set((Array.isArray(calendar) ? calendar : []).map(day))].filter(d => d && !have.has(d) && Math.abs(Date.parse(d) + 15 * HOUR - now) < reach(league)).slice(0, 5).map(d => d.replaceAll("-", ""));
}
export function parseGames(text, league, now = Date.now()) {
  return parseScores(text, league).flatMap(g => {
    // What is on, the latest results and the next games.
    if (!g.live && (g.off || (g.done ? now - g.time > reach(league) : g.time - now > reach(league) || now - g.time > 6 * HOUR))) return [];
    const [away, home] = g.sides, scored = (g.live || g.done) && away.score !== null && home.score !== null, spot = cityPlace(g.venue);
    const today = new Date(g.time).toDateString() === new Date(now).toDateString();
    const start = `${today ? "Today" : clock(g.time, { weekday: "short" })}${g.tbd ? "" : ` ${clock(g.time, { hour: "numeric", minute: "2-digit" })}`}`;
    const label = GAMES[league], city = clean(g.venue?.city, 60);
    return [{
      id: `sports:${g.id}`, layer: "sports", league, game: g, live: g.live, done: g.done,
      title: scored ? `${away.name} ${away.score}, ${home.name} ${home.score}` : `${away.name} at ${home.name}`,
      lat: spot?.lat ?? null, lon: spot?.lon ?? null, time: g.time,
      when: g.live ? `${label} · live${g.detail ? `, ${g.detail}` : ""}` : g.done ? `${label} · final${ended(g.time, now)}` : `${label} · ${start}`,
      weight: (g.live ? 0.93 : g.done ? (now - g.time < 30 * HOUR ? 0.68 : now - g.time < 3 * DAY ? 0.5 : 0.4) : g.time - now < 12 * HOUR ? 0.6 : 0.4) - RANK.indexOf(league) * 0.01,
      facts: [g.live ? `Live${g.detail ? `: ${g.detail}` : " now"}` : gameWords(g, now), ...(g.venue?.name ? [[g.venue.name, city].filter((part, i, all) => part && all.indexOf(part) === i).join(", ")] : []), ...(g.recap ? [g.recap] : [])],
      source: "ESPN", url: g.url,
    }];
  });
}
const LEAGUE_WORDS = [["nfl", /^(?:nfl|(?:american |pro )?football)$/i], ["nba", /^(?:nba|(?:pro )?basketball)$/i], ["mlb", /^(?:mlb|baseball)$/i], ["nhl", /^(?:nhl|(?:ice )?hockey)$/i], ["wnba", /^wnba$/i], ["mls", /^mls$/i],
  ["epl", /^(?:the )?(?:english )?premier league$|^epl$/i], ["ucl", /^(?:the )?champions league$|^ucl$/i], ["laliga", /^la ?liga$/i]];
const ASK = /^(?:please )?(?:(?:can|could) you )?(?:show (?:me )?|what |which |tell me |are there |any |find |where are |list )*(?:the |any |all |all the |today's |tonight's |live |latest |current |major league )*((?:[a-z]+ ){0,3}?)(?:sports?|games?|match(?:es)?|scores?)(?: (?:are|is))?(?: (?:on|live|playing|being played|happening|today|tonight|now|right now|this week|on (?:the )?(?:globe|map|world)|around the world|in the world))*$/i;
/** "What games are on?", "show me the NFL games". Leagues null means all. */
export function parseGamesAsk(text) {
  const said = String(text ?? "").trim().replace(/[’‘]/g, "'").replace(/[\s?.!]+$/, "").replace(/\s+/g, " ");
  const plain = said.replace(/^(?:show (?:me )?|find )(?:the )?/i, "");
  const bare = LEAGUE_WORDS.find(([, words]) => words.test(plain)) ?? (/^(?:soccer|futbol)$/i.test(plain) ? [null] : null);
  const hit = bare ? null : ASK.exec(said), name = hit?.[1].trim().replace(/^(?:the|live|major league) /i, "") ?? "";
  if (!bare && !hit) return null;
  if (/^(?:soccer|futbol)$/i.test(bare ? plain : name)) return { action: "games", leagues: ["epl", "ucl", "laliga", "mls"], name: "soccer" };
  if (!bare && (!name || /^(?:major league|live|the|big)$/i.test(name))) return { action: "games", leagues: null, name: "" };
  const league = bare?.[0] ?? LEAGUE_WORDS.find(([, words]) => words.test(name))?.[0];
  return league ? { action: "games", leagues: [league], name: GAMES[league] } : null;
}
const order = (a, b) => b.live - a.live || b.weight - a.weight || (a.done ? b.time - a.time : a.time - b.time);
/** The games asked for, and what Athena says about them. */
export function gamesScript({ leagues, name }, items, now = Date.now()) {
  const list = items.filter(e => !leagues || leagues.includes(e.league)).sort(order), kind = name ? `${name} ` : "";
  if (!list.length) return { list, text: `ESPN lists no ${kind}games around today.` };
  const live = list.filter(e => e.live), first = live.length ? live : list;
  const lead = live.length ? `${live.length === 1 ? `One ${kind}game is` : `${live.length} ${kind}games are`} on right now.` : `No ${kind}game is on right now.`;
  // What is on is said as a score; the clock of a game is for the eye.
  return { list, text: `${lead} ${first.slice(0, 3).map(e => (e.live ? `${e.title}.` : gameWords(e.game, now))).join(" ")} Scores are from ESPN.` };
}
/** One line for the briefing. */
export function gameLine(e, now) {
  const words = e.live ? `${e.title}, and it is still on.` : gameWords(e.game, now), recap = e.done ? e.game.recap : "";
  return `In ${e.league === "laliga" ? "" : "the "}${GAMES[e.league]}: ${words.replace(/^The /, "the ")}${recap ? ` ESPN's headline: ${/[.!?]$/.test(recap) ? recap : `${recap}.`}` : ""}`;
}
/** The one game a briefing mentions: on now, else the newest big result. */
export const topGame = (items, now = Date.now()) => items.filter(e => e.layer === "sports" && e.lat !== null && (e.live || (e.done && now - e.time < DAY))).sort(order)[0] ?? null;

// ── What the globe shows from far away ─────────────────────────────
/** How much a view from this height can hold: 2 the whole Earth, 1 a continent, 0 a country. */
export const crowd = height => (height > 9_000_000 ? 2 : height > 2_200_000 ? 1 : 0);
const newest = (a, b) => b.weight - a.weight || (b.time ?? 0) - (a.time ?? 0);
// Spread over the Earth, so some of them are in view whichever way it is turned.
const BIG = new Set("Tokyo,London,New York,São Paulo,Cairo,Sydney,Delhi,Los Angeles,Lagos,Singapore,Mexico City,Moscow,Nairobi,Beijing".split(","));
const FEW = {
  news: items => { const seen = new Set(); return [...items].sort(newest).filter(e => !seen.has(e.country) && seen.add(e.country)).slice(0, 18); },
  quakes: items => items.filter(e => e.mag >= 4.5).sort(newest).slice(0, 18),
  disasters: items => items.filter(e => e.alert !== "Green").sort(newest).slice(0, 12),
  events: items => [...items].sort(newest).slice(0, 16),
  sports: items => [...items].sort(order).slice(0, 16),
  weather: items => items.filter(e => e.weight >= 0.45 || BIG.has(e.city)).sort(newest).slice(0, 18),
};
/** The most important mark in each patch of a few degrees, so a fire season
 *  does not bury a whole continent. */
function patches(items, size) {
  const best = new Map();
  for (const e of [...items].sort(newest)) { const key = `${Math.floor(e.lat / size)}:${Math.floor(e.lon * Math.cos(e.lat * Math.PI / 180) / size)}`; if (!best.has(key)) best.set(key, e); }
  return [...best.values()];
}
const PATCH = { events: 6, quakes: 4, disasters: 4 };
/** From space, only what matters most of each kind; closer in, more; over a
 *  country, everything. `keep` is the one the owner picked. */
export function thin(id, items, level, keep = null) {
  if (!level || !FEW[id]) return items;
  const placed = items.filter(e => e.lat !== null), few = level === 2 ? FEW[id](placed) : PATCH[id] ? patches(placed, PATCH[id]) : placed, held = keep && placed.find(e => e.id === keep);
  return held && !few.includes(held) ? [...few, held] : few;
}

/** The things worth a label while the globe turns: recent, placed, and never
 *  more than a handful of each kind. */
export function stories(items, now = Date.now()) {
  const fresh = (e, days) => now - e.time < days * DAY;
  const eligible = { news: e => fresh(e, 2), quakes: e => fresh(e, 2) && e.mag >= 4.5, disasters: e => e.alert !== "Green" && fresh(e, 14), events: e => /storm|volcano/i.test(e.kind) && fresh(e, 3), sports: () => true, weather: () => true };
  return items.filter(e => e.lat !== null && e.time !== null && eligible[e.layer]?.(e));
}

const apart = (a, b, gap = 10) => a.left > b.right + gap || b.left > a.right + gap || a.top > b.bottom + gap || b.top > a.bottom + gap;
/** Where a label lies for a point: beside it, or above it on a narrow screen. */
export function labelBox(p, side, size, area) {
  const left = side === "right" ? p.x + size.stem : side === "left" ? p.x - size.stem - size.width : Math.min(area.right - size.width, Math.max(area.left, p.x - size.width / 2));
  const top = side === "above" ? p.y - size.rise - size.height : p.y - size.rise - size.height / 2;
  return { left, top, right: left + size.width, bottom: top + size.height };
}
/**
 * Which labels to show now. `spot(e)` is where a story is on screen, or null
 * when it is behind the Earth. Labels on show keep their place while they still
 * fit; a free place goes to the kind shown least, then to what matters most.
 * Each label sits on the side of its point that faces away from the middle.
 */
export function pickLabels(items, { spot, area, size, max, shown = [], seen = new Set(), middle, narrow = false }) {
  const inside = b => b.left >= area.left && b.right <= area.right && b.top >= area.top && b.bottom <= area.bottom;
  const known = new Map(items.map(e => [e.id, e])), kept = [], boxes = [];
  for (const { id, side } of shown) {
    const e = known.get(id), p = e && spot(e), b = p && labelBox(p, side, size, area);
    if (b && inside(b) && boxes.every(other => apart(b, other, 0))) { kept.push({ id, side }); boxes.push(b); }
  }
  const pool = kept.length < max ? items.filter(e => !seen.has(e.id) && !kept.some(k => k.id === e.id)).sort(newest) : [];
  while (kept.length < max) {
    let best = null;
    for (const e of pool) {
      const n = kept.filter(k => known.get(k.id).layer === e.layer).length;
      if (best && n >= best.n) continue;
      const p = spot(e);
      // Too close to the edge of the Earth, it would turn out of sight at once.
      if (!p || p.edge) continue;
      const side = narrow ? "above" : p.x >= middle ? "right" : "left", b = labelBox(p, side, size, area);
      if (inside(b) && boxes.every(other => apart(b, other))) { best = { e, n, side, b }; if (!n) break; }
    }
    if (!best) break;
    kept.push({ id: best.e.id, side: best.side }); boxes.push(best.b); pool.splice(pool.indexOf(best.e), 1);
  }
  return kept;
}
