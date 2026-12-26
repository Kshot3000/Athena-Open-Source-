// Small answers in each source's own shape, for tests only. Never shipped.
export const NOW = Date.parse("2026-12-22T18:00:00Z");
const hour = n => NOW / 1000 + n * 3600;
export const place = { results: [
  { name: "Denver", latitude: 39.73915, longitude: -104.9847, country_code: "US", country: "United States", admin1: "Colorado", timezone: "America/Denver" },
  { name: "Denver", latitude: 40.23315, longitude: -76.13717, country_code: "US", country: "United States", admin1: "Pennsylvania", timezone: "America/New_York" }] };
export const weather = (code = 71) => ({ utc_offset_seconds: -25200,
  current: { time: hour(0), temperature_2m: -2, apparent_temperature: -7, relative_humidity_2m: 64, weather_code: code, wind_speed_10m: 16.1, is_day: 1 },
  hourly: { time: Array.from({ length: 48 }, (_, i) => hour(i - 11)), temperature_2m: Array.from({ length: 48 }, (_, i) => Math.round(Math.sin(i / 4) * 60) / 10), precipitation_probability: Array.from({ length: 48 }, (_, i) => i % 60), weather_code: Array(48).fill(code) },
  daily: { time: Array.from({ length: 7 }, (_, i) => hour(-11 + i * 24)), weather_code: [71, 3, 0, 2, 61, 73, 1], temperature_2m_max: [1, 4, 9, 11, 6, 0, 3], temperature_2m_min: [-8, -6, -3, 0, -1, -9, -7], precipitation_probability_max: [80, 10, 0, 5, 70, 90, 15], sunrise: Array.from({ length: 7 }, (_, i) => hour(-4 + i * 24)), sunset: Array.from({ length: 7 }, (_, i) => hour(5 + i * 24)) } });
const side = (homeAway, city, name, abbreviation, score, winner, color) => ({ homeAway, score: String(score), winner, records: [{ type: "total", summary: "12-8" }], team: { displayName: `${city} ${name}`, shortDisplayName: name, name, abbreviation, color } });
const game = (id, date, state, detail, sides, completed = state === "post") => ({ id, date, status: { type: { state, completed, shortDetail: detail } }, competitions: [{ competitors: sides }] });
export const scores = { events: [
  game("1", "2026-12-21T01:30:00Z", "post", "Final", [side("home", "Los Angeles", "Lakers", "LAL", 118, true, "552583"), side("away", "Phoenix", "Suns", "PHX", 109, false, "29127a")]),
  game("2", "2026-12-22T17:00:00Z", "in", "Q3 4:12", [side("home", "Chicago", "Bulls", "CHI", 71, false, "ce1141"), side("away", "Boston", "Celtics", "BOS", 77, false, "008348")]),
  game("3", "2026-12-24T03:00:00Z", "pre", "Wed 9:00 PM", [side("home", "Golden State", "Warriors", "GS", 0, false, "fdb927"), side("away", "Los Angeles", "Lakers", "LAL", 0, false, "552583")]),
  game("4", "2026-12-21T23:00:00Z", "post", "Postponed", [side("home", "Miami", "Heat", "MIA", 0, false, "98002e"), side("away", "Utah", "Jazz", "UTAH", 0, false, "002b5c")], false)] };
export const teams = { sports: [{ leagues: [{ teams: [["13", "Los Angeles", "Lakers", "552583"], ["19", "New York", "Giants", "003c7f"]].map(([id, city, name, color]) => ({ team: { id, displayName: `${city} ${name}`, shortDisplayName: name, name, color } })) }] }] };
export const schedule = { events: [scores.events[0], scores.events[2]] };
const spark = (from, drift) => Array.from({ length: 168 }, (_, i) => from * (1 + drift * i / 168 + Math.sin(i / 9) * 0.01));
export const crypto = [["bitcoin", "Bitcoin", "btc", 100000, 2.5], ["ethereum", "Ethereum", "eth", 4000, -1.25], ["solana", "Solana", "sol", 200, 0], ["dogecoin", "Dogecoin", "doge", 0.1234, 4.1]]
  .map(([id, name, symbol, current_price, change]) => ({ id, name, symbol, current_price, price_change_percentage_24h: change, market_cap: current_price * 2e7, high_24h: current_price * 1.02, low_24h: current_price * 0.98, last_updated: "2026-12-22T17:59:00Z", sparkline_in_7d: { price: spark(current_price, change / 100) } }));
export const quote = (symbol, price = 210, before = 200, more = {}) => ({ chart: { result: [{ meta: { symbol, shortName: `${symbol} Test Co`, instrumentType: symbol.startsWith("^") ? "INDEX" : "EQUITY", currency: "USD", regularMarketPrice: price, chartPreviousClose: before, regularMarketTime: NOW / 1000 - 60, regularMarketDayHigh: price * 1.01, regularMarketDayLow: price * 0.98,
  currentTradingPeriod: { regular: { start: NOW / 1000 - 3 * 3600, end: NOW / 1000 + 3 * 3600 } }, ...more }, indicators: { quote: [{ close: [before, null, before * 1.01, price] }] } }], error: null } });
export const news = titles => `<?xml version="1.0"?><rss version="2.0"><channel><title>x</title>${titles.map((title, i) => `<item><title>${title} - Test Paper</title><link>https://news.google.com/rss/articles/T${i}?oc=5</link><pubDate>${new Date(NOW - (i + 1) * 1800000).toUTCString()}</pubDate><source url="https://example.com">Test Paper</source></item>`).join("")}</channel></rss>`;
/** Air quality as Open-Meteo sends it: each day's highest at 3 PM, and each kind of pollen by day. */
export const air = ({ now = 72, days = [160, 120, 60, 35, 90], pollen = {} } = {}) => ({ utc_offset_seconds: -25200,
  current: { time: hour(0), us_aqi: now, us_aqi_pm2_5: now, us_aqi_pm10: Math.round(now / 3), us_aqi_ozone: Math.round(now / 2), us_aqi_nitrogen_dioxide: 9, us_aqi_carbon_monoxide: 2, us_aqi_sulphur_dioxide: 1, pm2_5: now / 4, ozone: 61 },
  hourly: { time: Array.from({ length: 120 }, (_, i) => hour(i - 11)), us_aqi: Array.from({ length: 120 }, (_, i) => Math.max(1, days[Math.floor(i / 24)] - Math.abs(i % 24 - 15) * 3)),
    ...Object.fromEntries(["alder", "birch", "olive", "grass", "mugwort", "ragweed"].map(plant => [`${plant}_pollen`, Array.from({ length: 120 }, (_, i) => pollen[plant]?.[Math.floor(i / 24)] ?? null)])) } });
