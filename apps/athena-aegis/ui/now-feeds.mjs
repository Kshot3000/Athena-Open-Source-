/**
 * LIVE-NOW-1: turn the lookups' raw answers into plain, screened facts, and
 * facts into the sentence Athena gives.
 *
 * Pure module: no DOM, no network, no model. Every answer is untrusted text
 * from the internet. A value that is missing stays missing: nothing here is
 * estimated, and every sentence names its source.
 */
import { clean, pageUrl } from "./world-feeds.mjs";
import { INDEXES } from "./now-ask.mjs";
import { WEEKDAYS } from "./weather-ask.mjs";

const finite = value => typeof value === "number" && Number.isFinite(value);
const number = value => finite(value) ? value : typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)) ? Number(value) : null;
const read = (text, name) => { try { return JSON.parse(text); } catch { throw new Error(`${name} sent something Athena cannot read.`); } };
const list = (value, name) => { if (!Array.isArray(value)) throw new Error(`${name} changed its answer, so it cannot be read.`); return value; };
const DAY = 86_400_000;

export const NOW_PLACE_KEY = "athena.now.place.v1";
// ---- Weather --------------------------------------------------------------
const STATES = "AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,DC District of Columbia,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming"
  .split(",").map(row => [row.slice(0, 2).toLowerCase(), row.slice(3).toLowerCase()]);
const fold = text => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[.]/g, "").replace(/\s+/g, " ").trim();
const REGIONS = { uk: "united kingdom", england: "united kingdom", scotland: "united kingdom", usa: "united states", us: "united states" };
const region = text => { const said = fold(text); return STATES.find(([code]) => code === said)?.[1] ?? REGIONS[said] ?? said; };
/** "Denver, CO" and "Paris France" as a name to search and where it must be. */
export function splitPlace(text) {
  const said = String(text ?? "").replace(/\s+/g, " ").trim(), comma = said.indexOf(",");
  if (comma > 0) return { name: said.slice(0, comma).trim(), within: region(said.slice(comma + 1).split(",")[0]) };
  const words = said.split(" ");
  for (let n = Math.min(3, words.length - 1); n > 0; n--) {
    const tail = fold(words.slice(-n).join(" "));
    // "New York" is a city; "Portland Maine" is a city and its state.
    if (STATES.some(([code, name]) => name === tail || (n === 1 && code === tail && words.at(-1) === words.at(-1).toUpperCase())) || REGIONS[tail]) return { name: words.slice(0, -n).join(" "), within: region(tail) };
  }
  return { name: said, within: "" };
}
/** The best match from the place search, or null. */
export function parsePlace(text, { within = "", zone = "" } = {}) {
  const raw = read(text, "Open-Meteo");
  const found = (Array.isArray(raw?.results) ? raw.results : []).flatMap(r => {
    const name = clean(r?.name, 60), lat = number(r?.latitude), lon = number(r?.longitude);
    if (!name || lat === null || lon === null || Math.abs(lat) > 90 || Math.abs(lon) > 180) return [];
    return [{ name, region: clean(r.admin1, 60), country: clean(r.country, 60), code: /^[A-Z]{2}$/.test(r.country_code) ? r.country_code : "", lat, lon, zone: clean(r.timezone, 60) }];
  });
  if (within) return found.find(p => [p.region, p.country, p.code].some(part => fold(part) === within)) ?? null;
  return found.find(p => zone && p.zone === zone) ?? found[0] ?? null;
}
export const placeLabel = place => [place.name, place.code === "US" ? place.region : place.country].filter((part, i, all) => part && all.indexOf(part) === i).join(", ");
/** A place kept on this device, checked again on load. */
export function admitNowPlace(raw) {
  if (!raw || typeof raw.name !== "string" || !finite(raw.lat) || !finite(raw.lon) || Math.abs(raw.lat) > 90 || Math.abs(raw.lon) > 180) return null;
  const word = value => clean(typeof value === "string" ? value : "", 60);
  return word(raw.name) ? { name: word(raw.name), region: word(raw.region), country: word(raw.country), code: /^[A-Z]{2}$/.test(raw.code) ? raw.code : "", lat: raw.lat, lon: raw.lon, zone: word(raw.zone), guess: raw.guess === true } : null;
}

const SKIES = [
  [[0], "clear", "Clear"], [[1], "clear", "Mostly clear"], [[2], "partly", "Partly cloudy"], [[3], "cloud", "Cloudy"], [[45, 48], "fog", "Fog"],
  [[51, 53, 55], "rain", "Drizzle"], [[56, 57], "sleet", "Freezing drizzle"], [[61], "rain", "Light rain"], [[63], "rain", "Rain"], [[65], "rain", "Heavy rain"], [[66, 67], "sleet", "Freezing rain"],
  [[71], "snow", "Light snow"], [[73, 77], "snow", "Snow"], [[75], "snow", "Heavy snow"], [[80, 81], "rain", "Showers"], [[82], "rain", "Heavy showers"], [[85, 86], "snow", "Snow showers"],
  [[95], "storm", "Thunderstorms"], [[96, 99], "storm", "Thunderstorms with hail"],
];
/** WMO weather code to words and an icon name. */
export const skyFor = code => { const hit = SKIES.find(([codes]) => codes.includes(code)); return hit ? { icon: hit[1], label: hit[2] } : { icon: "cloud", label: "Conditions not reported" }; };
/** The same where it stands alone: "Clear" is also what a button says that empties something, and so it was translated. */
export const skyAlone = code => { const { label } = skyFor(code); return label === "Clear" ? "Clear sky" : label; };
const theirs = place => ["US", "LR", "BS", "KY", "PW", "FM", "MH", "PR", "GU", "VI"].includes(place?.code);
const US_TIME = /^(?:US\/|(?:America\/(?:New_York|Detroit|Chicago|Menominee|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Nome|Yakutat|Metlakatla|Adak|Indiana\/.+|Kentucky\/.+|North_Dakota\/.+|Indianapolis|Louisville|Puerto_Rico|Nassau|Cayman)|Pacific\/(?:Honolulu|Guam))$)/;
/** The degrees the owner is used to, told from their clock: somebody in Chicago asks about Rome in Fahrenheit. A clock that names no country leaves it to the place. */
export const usesFahrenheit = (place, zone = Intl.DateTimeFormat().resolvedOptions().timeZone) => place?.degrees ? place.degrees === "f" : !zone || /^(?:UTC|GMT|Etc\/.*|Universal|Zulu)$/.test(zone) ? theirs(place) : US_TIME.test(zone);
export const degrees = (celsius, fahrenheit) => celsius === null ? "–" : `${Math.round(fahrenheit ? celsius * 9 / 5 + 32 : celsius)}°`.replace("-0°", "0°");
export const wind = (kmh, fahrenheit) => fahrenheit ? `${Math.round(kmh / 1.609344)} mph` : `${Math.round(kmh)} km/h`;

export function parseWeather(text) {
  const raw = read(text, "Open-Meteo"), now = raw?.current, daily = raw?.daily, hourly = raw?.hourly, offset = number(raw?.utc_offset_seconds) ?? 0;
  const temp = number(now?.temperature_2m);
  if (temp === null || !Array.isArray(daily?.time) || !Array.isArray(hourly?.time)) throw new Error("Open-Meteo changed its answer, so it cannot be read.");
  const at = (values, i) => number(values?.[i]);
  const start = (number(now.time) ?? 0) - 3600;
  const all = hourly.time.map((time, i) => ({ time: time * 1000, temp: at(hourly.temperature_2m, i), rain: at(hourly.precipitation_probability, i), code: at(hourly.weather_code, i), wind: at(hourly.wind_speed_10m, i), humidity: at(hourly.relative_humidity_2m, i) }))
    .filter(hour => hour.temp !== null && hour.time / 1000 > start);
  return {
    temp, feels: number(now.apparent_temperature), humidity: number(now.relative_humidity_2m), wind: number(now.wind_speed_10m), code: number(now.weather_code), day: now.is_day !== 0, offset,
    hours: all.slice(0, 24), ahead: all,
    days: daily.time.map((time, i) => ({ time: time * 1000, code: at(daily.weather_code, i), high: at(daily.temperature_2m_max, i), low: at(daily.temperature_2m_min, i), rain: at(daily.precipitation_probability_max, i),
      sunrise: at(daily.sunrise, i), sunset: at(daily.sunset, i),
      uv: at(daily.uv_index_max, i), wind: at(daily.wind_speed_10m_max, i), gusts: at(daily.wind_gusts_10m_max, i), wet: at(daily.precipitation_sum, i), snow: at(daily.snowfall_sum, i) })).filter(day => day.high !== null && day.low !== null),
  };
}
/** Clock and day names where the weather is, not where the device is. */
export const placeTime = (ms, offset, options) => new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(ms + offset * 1000);

/** A day's short name in the owner's language. Put it on the page with translate off: a word list reads "Sun" as the sun. */
export const dayShort = (ms, offset, locale = "en-US") => new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(ms + offset * 1000);

const dayName = (d, offset) => placeTime(d.time, offset, { weekday: "long" });
/** The days a question is about, as places in `days`: tomorrow, a day by its name, or what is left of the weekend. */
export function daysAsked(w, when) {
  if (when === "tomorrow") return w.days[1] ? [1] : [];
  // "Next Friday", said on a Friday, is past the end of the forecast.
  const next = when.startsWith("next "), named = WEEKDAYS.indexOf(when.replace("next ", ""));
  if (named >= 0) { const i = w.days.findIndex((d, n) => (!next || n > 0) && dayName(d, w.offset).toLowerCase() === WEEKDAYS[named]); return i < 0 ? [] : [i]; }
  if (when !== "weekend") return [];
  const free = w.days.map((d, i) => i).filter(i => /^S/.test(dayName(w.days[i], w.offset)));
  return free.filter((i, n) => !n || i === free[0] + 1).slice(0, 2);
}
/** The day to show large when the question is not about today, else undefined. */
export const dayAhead = (w, when, big = true) => big ? w.days[daysAsked(w, when)[0] || -1] : undefined;
/** The curve under it: the hours of the day asked about, else the next 24; `named` holds the places that get a clock. */
export function curveOf(w, when, big = true) {
  const day = dayAhead(w, when, big), from = day && Math.round((day.time / 1000 + w.offset) / 3600), own = day && daysAsked(w, when)[0] > 0 ? (w.ahead ?? []).filter(h => { const at = Math.round((h.time / 1000 + w.offset) / 3600) - from; return at >= 0 && at < 24; }) : [];
  const hours = own.length >= 20 ? own : w.hours, clock = i => placeTime(hours[i].time, w.offset, { hour: "numeric" }), now = hours === w.hours;
  return { values: hours.map(h => h.temp), name: now ? "Temperature, next 24 hours" : "Temperature by the hour", label: i => `${clock(i)}${hours[i].rain === null ? "" : `, ${Math.round(hours[i].rain)}% wet`}`, ends: hours.length > 1 ? [now ? "Now" : clock(0), clock(hours.length - 1)] : [], marks: [0, 6, 12, 18, 23].filter(i => hours[i]).map(i => (now && !i ? "Now" : clock(i))) };
}
export const aheadLabel = (w, day, when) => `${when === "tomorrow" ? "Tomorrow" : dayName(day, w.offset)}: ${skyFor(day.code).label.toLowerCase()}`;
/** What to put on, from the forecast alone. */
export function wearWords(days) {
  if (!days.length) return "";
  const high = Math.max(...days.map(d => d.high)), low = Math.min(...days.map(d => d.low)), wet = days.some(d => (d.rain ?? 0) >= 40);
  const wear = high >= 26 ? "Light clothes and something against the sun" : high >= 19 ? "A T-shirt is enough by day" : high >= 11 ? "Take a jacket" : high >= 4 ? "Wear a warm coat" : "Wear a warm coat, a hat and gloves";
  return `${wear}${high >= 19 && high - low >= 9 ? ", with a layer for when it cools down" : ""}${wet ? ", and take something for the rain or snow" : ""}.`;
}
/** When the sun rises and sets there; `asked` is "set", "rise" or "dark". */
export function sunWords(place, w, when, asked, now = Date.now()) {
  const day = w.days[daysAsked(w, when)[0] ?? 0]; if (!day?.sunrise || !day.sunset) return weatherWords(place, w, when);
  const at = seconds => placeTime(seconds * 1000, w.offset, { hour: "numeric", minute: "2-digit" }), tense = (seconds, will, was) => (seconds * 1000 < now ? was : will);
  const rise = `${tense(day.sunrise, "rises", "rose")} at ${at(day.sunrise)}`, set = `${tense(day.sunset, "sets", "set")} at ${at(day.sunset)}`, first = asked === "rise";
  return `${when === "tomorrow" ? "Tomorrow the" : "The"} sun ${first ? rise : set} in ${placeLabel(place)}${when === "tomorrow" ? "" : " today"}, and it ${first ? set : rise}.${asked === "dark" ? " It gets dark about half an hour after sunset." : ""}`;
}
/** "Snow" beside "8% chance" reads like a contradiction, so an unlikely fall is called one. */
const expected = day => { const label = skyFor(day.code).label.toLowerCase(); return day.code >= 51 && day.rain !== null && day.rain < 30 ? `a slight chance of ${label}` : label; };
/** The forecast for one hour of the day asked about, or null when it does not reach that far. */
function hourAsked(w, when, hour) {
  const day = w.days[daysAsked(w, when)[0] ?? 0]; if (!day || hour === undefined || when === "week" || when === "weekend") return null;
  const key = ms => placeTime(ms, w.offset, { dateStyle: "short" }), at = Math.floor(hour);
  return (w.ahead ?? w.hours).find(h => key(h.time) === key(day.time) && new Date(h.time + w.offset * 1000).getUTCHours() === at) ?? null;
}
function umbrellaWords(chance, there) {
  if (chance === null || chance === undefined) return "";
  return chance >= 50 ? `Yes, take an umbrella${there}.` : chance >= 25 ? `An umbrella is worth taking${there}, just in case.` : `You don't need an umbrella${there}.`;
}
/** Where they count in other degrees than the owner does, the first number says which ones these are. */
export const inDegrees = (words, place) => { const f = usesFahrenheit(place); return !words || f === theirs(place) ? words : words.replace("°", f ? "°F" : "°C"); };
/** Where no hour is near freezing, "rain or snow" is only rain. */
export const plainRain = (words, ...all) => !words || all.some(w => w.days.some(d => d.snow > 0 || white(d.code) || d.low <= 2 && !(w.ahead ?? w.hours).length) || (w.ahead ?? w.hours).some(h => white(h.code) || (h.rain ?? 0) >= 20 && h.temp <= 3)) ? words : words.replace(/\b(rain) or snow\b/gi, "$1").replace("rain and melted snow", "rain");
const white = code => code >= 71 && code <= 77 || code === 85 || code === 86;
export const weatherWords = (place, w, when = "now", wear = false, hour = undefined) => inDegrees(plainRain(weatherSaid(place, w, when, wear, hour), w), place);
function weatherSaid(place, w, when, wear, hour) {
  const then = hourAsked(w, when, hour);
  if (then || wear === "umbrella") {
    const f = usesFahrenheit(place), at = then && placeTime(then.time, w.offset, { hour: "numeric" }), days = daysAsked(w, when).map(i => w.days[i]);
    const chance = then ? then.rain : Math.max(...(days.length ? days : when === "week" ? w.days : w.days.slice(0, 1)).map(d => d.rain ?? -1));
    const first = wear === "umbrella" ? umbrellaWords(chance === -1 ? null : chance, then ? ` at ${at}` : "") : "";
    const detail = then ? `At ${at} it should be ${degrees(then.temp, f)}, ${expected(then)}${then.rain === null ? "" : `, with a ${Math.round(then.rain)}% chance of rain or snow`}.` : "";
    return [first, detail, weatherSaid(place, w, when, wear === "umbrella" ? false : wear)].filter(Boolean).join(" ");
  }
  if (wear) { const asked = daysAsked(w, when); return `${weatherSaid(place, w, when)} ${wearWords(asked.length ? asked.map(i => w.days[i]) : w.days.slice(0, 1))}`.trim(); }
  const f = usesFahrenheit(place), t = value => degrees(value, f), [today, tomorrow] = w.days;
  const rain = day => day.rain === null ? "" : `, ${Math.round(day.rain)}% chance of rain or snow`;
  const now = `It's ${t(w.temp)} in ${placeLabel(place)} with ${skyFor(w.code).label.toLowerCase()}${w.code <= 3 ? " skies" : ""}${w.feels !== null && Math.abs(w.feels - w.temp) >= 2 ? `, and it feels like ${t(w.feels)}` : ""}.`;
  const next = tomorrow ? `Tomorrow: ${expected(tomorrow)}, high ${t(tomorrow.high)}, low ${t(tomorrow.low)}${rain(tomorrow)}.` : "";
  const day = today ? `Today's high is ${t(today.high)} and the low is ${t(today.low)}${rain(today)}.` : "";
  if (when === "tomorrow" && tomorrow) return `${next.replace("Tomorrow:", `Tomorrow in ${placeLabel(place)}:`)} Right now it's ${t(w.temp)}.`;
  if (when === "weekend") {
    const asked = daysAsked(w, when);
    if (asked.length) return `This weekend in ${placeLabel(place)}: ${asked.map(i => w.days[i]).map(d => `${dayName(d, w.offset)} ${expected(d)}, high ${t(d.high)}, low ${t(d.low)}${rain(d)}.`).join(" ")}`;
  }
  const named = w.days[daysAsked(w, when)[0]];
  if (named) return `${named === today ? "Today" : dayName(named, w.offset)} in ${placeLabel(place)}: ${expected(named)}, high ${t(named.high)}, low ${t(named.low)}${rain(named)}.`;
  // "January 15" is a date past the end, as "next Friday" can be.
  if (/day$|^[a-z]+ \d+$/.test(when)) return `The forecast reaches 7 days, so it does not cover ${when.replace(/\w+$|^[a-z]+(?= \d)/, word => word.charAt(0).toUpperCase() + word.slice(1))} yet. ${now}`;
  if (when === "week") {
    const name = d => placeTime(d.time, w.offset, { weekday: "long" }), wet = w.days.filter(d => d.rain !== null && d.rain >= 50).map(name);
    const warm = w.days.reduce((a, b) => b.high > a.high ? b : a, w.days[0]), cold = w.days.reduce((a, b) => b.low < a.low ? b : a, w.days[0]);
    return `${now} Over the next ${w.days.length} days the warmest is ${name(warm)} at ${t(warm.high)} and the coldest night is ${name(cold)} at ${t(cold.low)}. ${wet.length ? `Rain or snow is likely on ${new Intl.ListFormat("en").format(wet)}.` : "No day has a 50% chance of rain or snow."}`;
  }
  return [now, day, next].filter(Boolean).join(" ");
}
/** The same for a day to come. What it is now stays in the list. */
export const dayDetail = (place, w, d) => [["Low", degrees(d.low, usesFahrenheit(place))], ...(d.rain !== null ? [["Rain or snow", `${Math.round(d.rain)}%`]] : []),
  ...(d.sunrise ? [["Sunrise", placeTime(d.sunrise * 1000, w.offset, { hour: "numeric", minute: "2-digit" })]] : []), ["Right now", degrees(w.temp, usesFahrenheit(place))]];
export const weatherDetail = (place, w) => [
  ...(w.feels !== null ? [["Feels like", degrees(w.feels, usesFahrenheit(place))]] : []), ...(w.wind !== null ? [["Wind", wind(w.wind, usesFahrenheit(place))]] : []), ...(w.humidity !== null ? [["Humidity", `${Math.round(w.humidity)}%`]] : []),
  ...(w.days[0]?.sunset ? [["Sunset", placeTime(w.days[0].sunset * 1000, w.offset, { hour: "numeric", minute: "2-digit" })]] : []),
];

// ---- Prices ---------------------------------------------------------------
export function money(value, currency = "USD") {
  if (value === null) return "–";
  const digits = Math.abs(value) >= 1 ? 2 : Math.abs(value) >= 0.01 ? 4 : 8;
  try { return new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: digits }).format(value); }
  catch { return `${value.toLocaleString("en-US", { maximumFractionDigits: digits })} ${clean(currency, 6)}`; }
}
/** An index is points and a yield is a percentage; neither is money. */
export const priceText = q => q.type === "INDEX" ? (q.symbol === "^TNX" ? `${q.price.toFixed(2)}%` : q.price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })) : money(q.price, q.currency);
export const changeText = change => change === null ? "change not reported" : `${change > 0 ? "+" : change < 0 ? "−" : ""}${Math.abs(change).toFixed(2)}%`;
export const direction = change => change === null || Math.abs(change) < 0.005 ? "flat" : change > 0 ? "up" : "down";
const moved = change => change === null ? "" : direction(change) === "flat" ? ", unchanged" : `, ${direction(change)} ${Math.abs(change).toFixed(2)}%`;

export function parseCoins(text) {
  return list(read(text, "CoinGecko"), "CoinGecko").flatMap(c => {
    const price = number(c?.current_price), name = clean(c?.name, 40), symbol = clean(c?.symbol, 12).toUpperCase();
    if (price === null || !name) return [];
    const line = (Array.isArray(c.sparkline_in_7d?.price) ? c.sparkline_in_7d.price : []).filter(finite);
    return [{ kind: "coin", id: clean(c.id, 60), name, symbol, price, currency: "USD", change: number(c.price_change_percentage_24h), cap: number(c.market_cap), high: number(c.high_24h), low: number(c.low_24h),
      line: line.filter((_, i) => i % 3 === 0 || i === line.length - 1), span: "7 days", time: Date.parse(c.last_updated) || null, source: "CoinGecko" }];
  });
}
/** Coinbase knows only the price, so nothing else is claimed. */
export function parseCoinSpot(text, coin) {
  const data = read(text, "Coinbase")?.data, price = number(data?.amount);
  if (price === null || data.currency !== "USD") throw new Error("Coinbase changed its answer, so it cannot be read.");
  return { kind: "coin", id: coin.id, name: coin.symbol, symbol: coin.symbol, price, currency: "USD", change: null, cap: null, high: null, low: null, line: [], span: "", time: null, source: "Coinbase" };
}
/** "NVIDIA", as people say it, and not "NVIDIA Corporation". */
const spoken = name => name.replace(/,? (?:Inc\.?|Incorporated|Corp\.?|Corporation)$/i, "");
export function parseQuote(text) {
  const raw = read(text, "Yahoo Finance")?.chart?.result?.[0], meta = raw?.meta;
  const price = number(meta?.regularMarketPrice), before = number(meta?.chartPreviousClose) ?? number(meta?.previousClose);
  if (price === null) throw new Error("Yahoo Finance has no price for that symbol.");
  const known = INDEXES.find(index => index.symbol === meta.symbol);
  const seconds = number(meta.regularMarketTime), end = number(meta.currentTradingPeriod?.regular?.end), start = number(meta.currentTradingPeriod?.regular?.start);
  return { kind: "quote", id: clean(meta.symbol, 12), symbol: clean(meta.symbol, 12), name: known?.name ?? (spoken(clean(meta.shortName ?? meta.longName, 60)) || clean(meta.symbol, 12)), price, type: clean(meta.instrumentType, 12), currency: /^[A-Z]{3}$/.test(meta.currency) ? meta.currency : "USD",
    change: before ? (price - before) / before * 100 : null, before, high: number(meta.regularMarketDayHigh), low: number(meta.regularMarketDayLow),
    line: (raw.indicators?.quote?.[0]?.close ?? []).filter(finite), span: "latest session", time: seconds ? seconds * 1000 : null,
    period: start && end ? [start * 1000, end * 1000] : null, source: "Yahoo Finance" };
}
/** Is the regular session on? Null when the source did not say. */
export const marketOpen = (q, now = Date.now()) => q.period ? now >= q.period[0] && now < q.period[1] : null;
export function parseCompany(text) {
  const hit = list(read(text, "Yahoo Finance")?.quotes, "Yahoo Finance").find(q => ["EQUITY", "ETF", "INDEX", "MUTUALFUND"].includes(q?.quoteType) && /^[A-Z0-9^][A-Z0-9.^=-]{0,11}$/.test(q.symbol));
  return hit ? hit.symbol : null;
}
export const zoned = (ms, options) => new Intl.DateTimeFormat("en-US", options).format(ms);
export const stamp = (ms, now = Date.now()) => {
  if (!ms) return "";
  const clock = zoned(ms, { hour: "numeric", minute: "2-digit" });
  return new Date(ms).toDateString() === new Date(now).toDateString() ? clock : `${zoned(ms, { weekday: "short", month: "short", day: "numeric" })}, ${clock}`;
};
export function priceWords(q, now = Date.now()) {
  if (q.kind === "coin") return `${q.name}${q.name === q.symbol ? "" : ` (${q.symbol})`} is ${money(q.price)}${q.change === null ? "" : `${moved(q.change)} in the last 24 hours`}.`;
  const open = marketOpen(q, now), listed = q.type === "INDEX" ? "" : ` (${q.symbol})`;
  return `${q.name}${listed} ${open === false ? "last traded at" : "is at"} ${priceText(q)}${q.change === null ? "" : `${moved(q.change)} from the previous close`}${q.time ? `, as of ${stamp(q.time, now)}` : ""}.${open === false ? " The regular session is closed." : ""}`;
}
export const marketsWords = quotes => `${quotes.map(q => `${q.name} ${priceText(q)}${moved(q.change)}`).join("; ")}.`;

// ---- Scores ---------------------------------------------------------------
const hue = value => /^[0-9a-f]{6}$/i.test(value) ? `#${value}` : "";
export function parseScores(text, league) {
  return list(read(text, "ESPN")?.events, "ESPN").flatMap(e => {
    const game = e?.competitions?.[0], time = Date.parse(e?.date), status = e?.status ?? game?.status, state = status?.type?.state;
    const tbd = game?.timeValid === false || status?.type?.shortDetail === "TBD";
    const sides = (Array.isArray(game?.competitors) ? game.competitors : []).map(c => ({
      home: c?.homeAway === "home", team: clean(c?.team?.id, 10), name: clean(c?.team?.shortDisplayName ?? c?.team?.displayName, 40), full: clean(c?.team?.displayName, 60), nick: clean(c?.team?.name, 40), short: clean(c?.team?.abbreviation, 6),
      color: hue(c?.team?.color), trim: hue(c?.team?.alternateColor), score: number(c?.score?.value ?? c?.score), won: c?.winner === true,
      record: clean((Array.isArray(c?.records) ? c.records : []).find(r => r?.type === "total" || r?.name === "overall")?.summary, 12),
    }));
    if (sides.length !== 2 || sides.some(s => !s.name) || !Number.isFinite(time) || !["pre", "in", "post"].includes(state)) return [];
    const done = state === "post" && status.type.completed === true, address = game.venue?.address ?? {};
    const recap = (Array.isArray(game.headlines) ? game.headlines : []).find(h => h?.type === "Recap");
    // ESPN names the channels in two shapes, and all of them are channels in the US.
    const channels = national => [...new Set((Array.isArray(game.broadcasts) ? game.broadcasts : []).flatMap(b => /^national$/i.test(b?.market?.type ?? b?.market) === national ? b?.names ?? [b?.media?.shortName] : []).map(name => clean(name, 24)).filter(Boolean))];
    return [{ kind: "game", id: `${league}:${clean(e.id, 20)}`, league, time, tbd, tv: channels(true).slice(0, 2), local: channels(false).slice(0, 4), live: state === "in", done, off: state === "post" && !done, detail: clean(status.type.shortDetail, 40), sides: sides.sort((a, b) => a.home - b.home), source: "ESPN",
      venue: { name: clean(game.venue?.fullName, 60), city: clean(address.city, 60), state: clean(address.state, 40), country: clean(address.country, 40) },
      recap: clean(recap?.shortLinkText, 160), url: pageUrl((Array.isArray(e.links) ? e.links : []).find(l => typeof l?.href === "string")?.href ?? "") }];
  });
}
/** A team's record and place, which its own schedule carries: { record: "10-5", place: "2nd in AFC West" }, or null. */
export function parseStanding(text, league) {
  const team = read(text, "ESPN")?.team, record = clean(team?.recordSummary, 12);
  return /^\d{1,3}-\d{1,3}(?:-\d{1,3})?$/.test(record) ? { league, record, place: clean(team.standingSummary, 60), season: /^20\d\d(?:-\d\d)?$/.test(team.seasonSummary) ? team.seasonSummary : "" } : null;
}
/** ESPN's own list of a league's teams. */
export function parseTeams(text) {
  return list(read(text, "ESPN")?.sports?.[0]?.leagues?.[0]?.teams, "ESPN").flatMap(({ team } = {}) => /^\d{1,7}$/.test(team?.id) ? [{ id: team.id, full: clean(team.displayName, 60), name: clean(team.shortDisplayName, 40), nick: clean(team.name, 40),
    color: hue(team.color), trim: hue(team.alternateColor) }] : []);
}
// The Clippers write their city "LA".
const inCity = (full, city) => fold(full).replace(/^la /, "los angeles ").startsWith(city);
export const isTeam = (side, { team, city }) => [side.nick, side.name, side.full].some(name => fold(name) === fold(team)) || fold(side.full).endsWith(` ${fold(team)}`) ? !city || inCity(side.full, city) : false;
export const teamIn = (teams, want) => teams.find(team => isTeam(team, want)) ?? null;
/** What is on now, the last few results and the next few games. */
export function aroundNow(games, now = Date.now()) {
  const live = games.filter(g => g.live), past = games.filter(g => g.done || g.off).sort((a, b) => b.time - a.time).slice(0, 4);
  return [...live, ...past.slice(0, 1), ...games.filter(g => !g.live && !g.done && !g.off && g.time > now - 4 * 3_600_000).sort((a, b) => a.time - b.time).slice(0, 5), ...past.slice(1)];
}
/** Live first, then the nearest in time, next before last. */
export function orderGames(games, now = Date.now()) {
  const today = new Date(now).toDateString(), rank = g => g.live ? 0 : new Date(g.time).toDateString() === today ? 1 : g.time > now ? 2 : 3;
  return [...games].sort((a, b) => rank(a) - rank(b) || (rank(a) === 3 ? b.time - a.time : a.time - b.time));
}
const daysOff = (ms, now) => Math.round((new Date(ms).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY);
export const dayWords = (ms, now) => {
  const days = daysOff(ms, now);
  return days === 0 ? "today" : days === 1 ? "tomorrow" : days === -1 ? "yesterday" : `on ${zoned(ms, { weekday: "long", month: "long", day: "numeric" })}`;
};
/** "Today", "Tomorrow", "Friday, December 25": the heading over a day's games. */
export const dayTitle = (ms, now = Date.now()) => ({ 0: "Today", 1: "Tomorrow", [-1]: "Yesterday" })[daysOff(ms, now)] ?? zoned(ms, { weekday: "long", month: "long", day: "numeric" });
/** Games in their order, under the day each belongs to. What is on now stands alone. */
export function byDay(games, now = Date.now()) {
  const groups = new Map();
  for (const g of games) { const title = g.live ? "On now" : dayTitle(g.time, now); groups.set(title, [...groups.get(title) ?? [], g]); }
  return [...groups].map(([title, items]) => ({ title, items }));
}
/** What is on and what comes, by time; then what is over, the latest first. */
export const comingFirst = games => { const over = g => g.done || g.off, rank = g => g.live ? 0 : over(g) ? 2 : 1; return [...games].sort((a, b) => rank(a) - rank(b) || (over(a) ? b.time - a.time : a.time - b.time)); };
/** "in 25 minutes", "in 7 hours", "in 2 days". Nothing once it has begun, or for a time nobody has set. */
export function untilWords(g, now = Date.now()) {
  const minutes = Math.round((g.time - now) / 60_000), days = daysOff(g.time, now), in_ = (n, one) => `in ${n} ${one}${n === 1 ? "" : "s"}`;
  if (g.live || g.done || g.off || minutes <= 0) return "";
  if (days > 1) return in_(days, "day");
  if (g.tbd || minutes >= 24 * 60) return "";
  return minutes < 60 ? in_(minutes, "minute") : in_(Math.round(minutes / 60), "hour");
}
/** The game a team's page opens on: the one that is on, else the next, else the last. */
export const mainGame = (games, now = Date.now()) => games.find(g => g.live) ?? comingGames(games, now)[0] ?? games.filter(g => g.done).sort((a, b) => b.time - a.time)[0] ?? null;
export const comingGames = (games, now) => games.filter(g => !g.done && !g.off && !g.live && g.time > now - 3 * 3_600_000).sort((a, b) => a.time - b.time);
// "The Lakers", but "Arsenal" and "Duke".
export const called = (side, g) => ["nfl", "nba", "mlb", "nhl", "wnba"].includes(g.league) ? `the ${side.name}` : side.name;
const capital = text => text[0].toUpperCase() + text.slice(1);
export function gameWords(g, now = Date.now()) {
  const [away, home] = g.sides, clock = zoned(g.time, { hour: "numeric", minute: "2-digit" }), pair = `${called(away, g)} at ${called(home, g)}`;
  const scored = away.score !== null && home.score !== null;
  if (g.live) return scored ? `Live now: ${away.name} ${away.score}, ${home.name} ${home.score}${g.detail ? ` (${g.detail})` : ""}.` : `${capital(pair)} is under way.`;
  if (g.off) return `${capital(pair)} ${dayWords(g.time, now)}: ${g.detail || "not played"}.`;
  if (!g.done) return `${capital(pair)} is ${dayWords(g.time, now)}${g.tbd ? ", time not set" : ` at ${clock}`}.`;
  if (!scored) return `${capital(pair)} finished ${dayWords(g.time, now)}. The score was not reported.`;
  // A shoot-out winner can have the same score, so the source's own flag decides.
  const won = away.won !== home.won ? (away.won ? away : home) : away.score === home.score ? null : away.score > home.score ? away : home, lost = won === away ? home : away;
  return capital(won ? `${called(won, g)} beat ${called(lost, g)} ${won.score}–${lost.score} ${dayWords(g.time, now)}.` : `${called(away, g)} and ${called(home, g)} drew ${away.score}–${home.score} ${dayWords(g.time, now)}.`);
}
export function teamWords(name, games, now = Date.now()) {
  const live = games.find(g => g.live), last = games.filter(g => g.done).sort((a, b) => b.time - a.time)[0], [next] = comingGames(games, now);
  if (!live && !last && !next) return `I found no recent or coming ${name} game.`;
  return [live && gameWords(live, now), last && gameWords(last, now), next && `Next: ${gameWords(next, now).replace(/^The /, "the ")}`].filter(Boolean).join(" ");
}

/** "When do they play next?" and "do they play tonight?" are asked about what is ahead. */
export function aheadWords(name, games, { today = false, now = Date.now() } = {}) {
  const live = games.find(g => g.live), [next] = comingGames(games, now), played = games.find(g => g.done && !daysOff(g.time, now));
  if (live) return gameWords(live, now);
  if (today && played) return gameWords(played, now);
  if (!next) return `I found no coming ${name} game.`;
  const [away, home] = next.sides, at = `${called(away, next)} at ${called(home, next)}, ${dayWords(next.time, now)}${next.tbd ? ", time not set" : ` at ${zoned(next.time, { hour: "numeric", minute: "2-digit" })}`}.`;
  return today ? daysOff(next.time, now) ? `Not today. Next game: ${at}` : `Yes: ${at}` : `Next game: ${at}`;
}

// ---- Headlines ------------------------------------------------------------
const part = (item, name) => { const hit = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i").exec(item); return hit ? hit[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1") : ""; };
export function parseHeadlines(text, now = Date.now()) {
  if (!/<rss[\s>]/i.test(text)) throw new Error("Google News sent something that is not a feed.");
  const seen = new Set();
  return [...text.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].slice(0, 100).flatMap(([item]) => {
    const whole = clean(part(item, "title"), 260), time = Date.parse(part(item, "pubDate").trim()), url = pageUrl(clean(part(item, "link"), 900));
    const outlet = clean(part(item, "source"), 60), cut = whole.lastIndexOf(" - ");
    const title = outlet && whole.endsWith(` - ${outlet}`) ? whole.slice(0, -outlet.length - 3) : cut > 20 ? whole.slice(0, cut) : whole;
    const key = fold(title);
    if (!title || seen.has(key) || !Number.isFinite(time) || time > now + 3_600_000 || !url.startsWith("https://news.google.com/")) return [];
    seen.add(key);
    return [{ kind: "story", id: url, title, outlet: outlet || (cut > 20 ? whole.slice(cut + 3) : "Outlet not named"), time, url, source: "Google News" }];
  }).slice(0, 30);
}
const safe = text => text.replace(/([\\`*_[\]<>|~])/g, "\\$1");
export const headlineList = stories => stories.slice(0, 6).map((s, i) => `${i + 1}. ${safe(s.title)} (${safe(s.outlet)})`).join("\n");
export const headlineSpeech = stories => stories.slice(0, 3).map(s => `From ${s.outlet}: ${/[.!?…]$/.test(s.title) ? s.title : `${s.title}.`}`).join(" ");

/** Drop whatever Aegis flags. `screen` returns findings; empty is clean. */
export function admitNow(items, screen) {
  const words = item => [item.title, item.outlet, item.name, item.detail, item.region, item.country, item.venue?.name, item.venue?.city, ...(item.tv ?? []), ...(item.local ?? []), item.place, ...(item.sides ?? []).flatMap(s => [s.name, s.full, s.short])].filter(Boolean).join("\n");
  const kept = items.filter(item => !screen(words(item)).length);
  return { items: kept, withheld: items.length - kept.length };
}
