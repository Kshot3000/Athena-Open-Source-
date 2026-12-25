// ATHENA-WORLD-2: what is at the place the owner clicked.
//
// Pure module. The country comes from the bundled map, so it works offline;
// weather, places and background come from public sources and are treated as
// untrusted text like every other feed. Athena's sentences are assembled from
// those facts and name where they came from.
import { DAY, ago, clean } from "./world-feeds.mjs";
import { ringOf, countryIn, decodeArcs, spokenCountry } from "./world-places.mjs";
import { firstSentences, spokenPlace } from "./world-brief.mjs";

const finite = value => typeof value === "number" && Number.isFinite(value);
const read = (text, name) => { try { return JSON.parse(text); } catch { throw new Error(`${name} sent something that is not a feed.`); } };
const rad = Math.PI / 180;

/** Great-circle distance in kilometres. */
export function distanceKm(a, b) {
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
  return 12_742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The point `angle` (in radians, seen from the Earth's centre) away from here. */
function along({ lat, lon }, way, angle) {
  const y = lat * rad, to = Math.asin(Math.sin(y) * Math.cos(angle) + Math.cos(y) * Math.sin(angle) * Math.cos(way));
  const east = lon + Math.atan2(Math.sin(way) * Math.sin(angle) * Math.cos(y), Math.cos(angle) - Math.sin(y) * Math.sin(to)) / rad;
  return { lat: to / rad, lon: ((east + 540) % 360) - 180 };
}
/** Where something moving at `speed` m/s on `heading` is by now. Carried
 *  forward two minutes at most; after that its last report is too old. */
export function ahead({ lat, lon, heading, speed, time }, now) {
  if (!finite(heading) || !finite(speed) || !finite(time)) return { lat, lon };
  return along({ lat, lon }, heading * rad, speed * Math.max(0, Math.min(120, (now - time) / 1000)) / 6_371_000);
}

/** The largest part of the window left free by what lies over it. Each thing
 *  takes the whole strip on the side where it costs the least room. */
export function freeArea(all, taken) {
  let area = { left: all.left, top: all.top, right: all.right, bottom: all.bottom };
  const room = a => Math.max(0, a.right - a.left) * Math.max(0, a.bottom - a.top);
  for (const r of taken) {
    if (r.left >= area.right || r.right <= area.left || r.top >= area.bottom || r.bottom <= area.top) continue;
    area = [{ ...area, left: r.right }, { ...area, right: r.left }, { ...area, top: r.bottom }, { ...area, bottom: r.top }].reduce((a, b) => (room(b) > room(a) ? b : a));
  }
  return area;
}
/** Where a camera looking straight down must stand so that a place appears
 *  `x` pixels right of and `y` pixels below the middle. `focal` is the
 *  camera's focal length in pixels. */
export function standFor(place, { x, y }, height, focal) {
  const away = Math.atan(Math.hypot(x, y) / focal), far = (6_371_000 + height) * Math.sin(away) / 6_371_000;
  if (!(away > 0) || far >= 0.95) return { lat: place.lat, lon: place.lon };
  const angle = Math.asin(far) - away, way = Math.atan2(x, -y);
  let stand = { lat: place.lat, lon: place.lon };
  // North stays up, so the way there changes a little with where it starts.
  for (let i = 0; i < 6; i++) {
    const seen = along(stand, way, angle), turn = ((place.lon - seen.lon + 540) % 360) - 180;
    stand = { lat: Math.max(-80, Math.min(80, stand.lat + place.lat - seen.lat)), lon: ((stand.lon + turn + 540) % 360) - 180 };
  }
  return stand;
}

/** Map of country -> polygons, each a list of rings in one unbroken piece. */
export function countryShapes(topology) {
  const arcs = decodeArcs(topology), shapes = new Map();
  for (const shape of topology.objects.countries.geometries) {
    const polygons = shape.type === "Polygon" ? [shape.arcs] : shape.type === "MultiPolygon" ? shape.arcs : [];
    shapes.set(shape.properties.name, polygons.map(rings => rings.map(ring => {
      const points = ringOf(ring, arcs);
      let west = Infinity, east = -Infinity, south = 90, north = -90;
      for (const [lon, lat] of points) { west = Math.min(west, lon); east = Math.max(east, lon); south = Math.min(south, lat); north = Math.max(north, lat); }
      return { points, west, east, south, north };
    })));
  }
  return shapes;
}
function inside({ points, west, east, south, north }, lat, lon) {
  if (lat < south || lat > north) return false;
  // A ring that crosses 180 degrees runs past it, so try each way round.
  for (const x of [lon, lon - 360, lon + 360]) {
    if (x < west || x > east) continue;
    let hit = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, yi] = points[i], [xj, yj] = points[j];
      if (yi > lat !== yj > lat && x < (xj - xi) * (lat - yi) / (yj - yi) + xi) hit = !hit;
    }
    if (hit) return true;
  }
  return false;
}
/** The country at a point on the bundled map, or null over open water. */
export function countryAt(shapes, lat, lon) {
  for (const [name, polygons] of shapes)
    // An odd number of rings: inside the outline and not inside a hole.
    if (polygons.some(rings => rings.filter(ring => inside(ring, lat, lon)).length % 2 === 1)) return name;
  return null;
}
/** The closest country to a point at sea. */
export function nearestCountry(shapes, lat, lon) {
  let best = null;
  for (const [country, polygons] of shapes) for (const rings of polygons) for (const { points } of rings)
    for (let i = 0; i < points.length; i += points.length > 400 ? 4 : 1) {
      const km = distanceKm({ lat, lon }, { lon: points[i][0], lat: points[i][1] });
      if (!best || km < best.km) best = { country, km };
    }
  return best;
}

/** Country and nearest land for a click. The bundled coast is a simplified
 *  one, so a point a few kilometres off it belongs to the country beside it. */
export function whereIs(shapes, { lat, lon }) {
  const country = countryAt(shapes, lat, lon);
  if (country) return { country, sea: null };
  const sea = nearestCountry(shapes, lat, lon);
  return sea.km < 12 ? { country: sea.country, sea: null } : { country: null, sea };
}

const SKY = { 0: "clear", 1: "mostly clear", 2: "partly cloudy", 3: "overcast", 45: "foggy", 48: "freezing fog", 51: "light drizzle", 53: "drizzle", 55: "heavy drizzle", 56: "freezing drizzle", 57: "freezing drizzle",
  61: "light rain", 63: "rain", 65: "heavy rain", 66: "freezing rain", 67: "freezing rain", 71: "light snow", 73: "snow", 75: "heavy snow", 77: "snow grains", 80: "light showers", 81: "showers", 82: "violent showers",
  85: "snow showers", 86: "heavy snow showers", 95: "a thunderstorm", 96: "a thunderstorm with hail", 99: "a thunderstorm with hail" };
export function parseWeather(text) {
  const raw = read(text, "Open-Meteo"), now = raw?.current, offset = raw?.utc_offset_seconds;
  if (!finite(now?.temperature_2m) || !finite(offset) || Math.abs(offset) > 54_000) throw new Error("Open-Meteo changed its feed, so it cannot be read.");
  return { celsius: now.temperature_2m, sky: SKY[now.weather_code] ?? null, wind: finite(now.wind_speed_10m) ? now.wind_speed_10m : null, humidity: finite(now.relative_humidity_2m) ? now.relative_humidity_2m : null, offset };
}
/** The clock on the wall there. */
export const localTime = (offset, now = Date.now()) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", hour: "numeric", minute: "2-digit" }).format(now + offset * 1000);
const fahrenheit = celsius => Math.round(celsius * 9 / 5 + 32);

const wikiUrl = title => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;
const pages = text => {
  const raw = read(text, "Wikipedia");
  if (raw?.error || (raw?.query && !Array.isArray(raw.query.pages))) throw new Error("Wikipedia changed its feed, so it cannot be read.");
  return (raw?.query?.pages ?? []).filter(p => p && !p.missing && typeof p.title === "string");
};
/** "Hawaii ( , hə-WY-ee; Hawaiian: …) is a state": how a name is pronounced
 *  and spelled elsewhere is for the eye of a dictionary, not for her voice. */
export function withoutSounds(text) {
  const said = String(text ?? ""), from = said.indexOf("(");
  if (from < 1 || from > 90 || /[.!?] /.test(said.slice(0, from))) return said;
  let deep = 0, to = from;
  for (; to < said.length; to++) { if (said[to] === "(") deep++; else if (said[to] === ")" && --deep === 0) break; }
  const inside = said.slice(from + 1, to);
  if (deep || !(/[:;[\]ˈˌəɪʊɛɔɑ]/.test(inside) || !/[\p{L}\p{N}]/u.test(inside))) return said;
  return `${said.slice(0, from).trimEnd()}${/^[,.;]/.test(said.slice(to + 1)) ? "" : " "}${said.slice(to + 1).trimStart()}`;
}
/** Places with an article near a point, closest first. */
export function parseNearby(text) {
  return pages(text).flatMap(p => {
    const km = p.coordinates?.[0]?.dist, title = clean(p.title, 90);
    if (!finite(km) || !title) return [];
    return [{ title, km: km / 1000, kind: clean(p.description, 90), summary: clean(withoutSounds(p.extract), 300), url: wikiUrl(p.title), facts: [clean(p.description, 90), clean(withoutSounds(p.extract), 300)] }];
  }).sort((a, b) => a.km - b.km);
}
/** One article's opening sentences, or null when there is no such article.
 *  `point` is where it is, or null; `wide` is roughly how many km it spans;
 *  `the` is true for "the Eiffel Tower". */
export function parseAbout(text) {
  const p = pages(text)[0], summary = clean(withoutSounds(p?.extract), 420), at = p?.coordinates?.[0];
  // A list of namesakes says nothing about this place.
  if (!summary || p.pageprops?.disambiguation !== undefined || /\b(?:may|can|could) (?:also )?refer to\b|^.{1,90}\b(?:commonly|usually|often|typically) refers to\b/i.test(summary)) return null;
  const title = clean(p.title, 90), point = finite(at?.lat) && finite(at?.lon) && Math.abs(at.lat) <= 90 && Math.abs(at.lon) <= 180 && (!at.globe || at.globe === "earth") ? { lat: at.lat, lon: at.lon } : null;
  return { title, summary, url: wikiUrl(p.title), facts: [summary], point, wide: point && finite(Number(at.dim)) && Number(at.dim) > 0 ? Number(at.dim) / 1000 : null, the: summary.startsWith(`The ${title}`) };
}
/** The best match for a place name. */
export function parseFind(text) {
  const raw = read(text, "Open-Meteo");
  const hit = (Array.isArray(raw?.results) ? raw.results : []).find(r => finite(r?.latitude) && finite(r?.longitude) && Math.abs(r.latitude) <= 90 && Math.abs(r.longitude) <= 180);
  if (!hit) return null;
  const title = clean(hit.name, 80), region = clean(hit.admin1, 80);
  return title ? { title, region: region === title ? "" : region, lat: hit.latitude, lon: hit.longitude, population: finite(hit.population) && hit.population > 0 ? hit.population : null, facts: [region] } : null;
}

const TOWN = /\b(?:city|capital|town|village|municipality|commune|borough|suburb|settlement|metropolis|ward|township|hamlet)\b/i;
/** The settlement to name the click after, when one is close enough. */
export const townOf = nearby => nearby.find(p => TOWN.test(p.kind) && !/\b(?:station|school|hall|council|club|government|building|university|hospital)\b/i.test(p.kind)) ?? null;

// A game belongs to its own city, and comes after what can hurt people.
const GAME_KM = 60, game = ({ entity }) => entity.layer === "sports";
/** Loaded events close to a point, nearest first. */
export function eventsNear(entities, point, now = Date.now(), km = 800, limit = 4) {
  // Droughts stay open for a year; "happening nearby" means this month.
  return entities.filter(e => ["quakes", "events", "disasters", "sports"].includes(e.layer) && e.lat !== null && e.time !== null && now - e.time < 30 * DAY)
    .map(entity => ({ entity, km: distanceKm(point, entity) })).filter(e => e.km <= (game(e) ? GAME_KM : km)).sort((a, b) => game(a) - game(b) || a.km - b.km).slice(0, limit);
}
/** Where World opens: the Americas, Africa, India or Japan and Australia,
 *  whichever is nearest to noon, so the Earth is in the sun. */
export function sunnySide(now) {
  const noon = 180 - ((now / 86_400_000) % 1) * 360, off = lon => Math.abs(((lon - noon + 540) % 360) - 180);
  return [-85, 15, 80, 130].sort((a, b) => off(a) - off(b))[0];
}
const COAST_KM = 200;
/** On a country's land, or an earthquake under the sea beside it. Most of
 *  Japan's are out there, and USGS names the country in the place. */
function belongs(shapes, e, country) {
  const land = countryAt(shapes, e.lat, e.lon);
  if (land || e.layer !== "quakes") return land === country;
  // The Philippine Sea and the Gulf of Mexico are not in the country they name.
  const named = countryIn(String(e.place ?? "").replace(/\bgulf of \w+|\w+ (?:sea|ocean|gulf|trench|ridge)\b/gi, ""));
  if (named) return named === country;
  const near = nearestCountry(shapes, e.lat, e.lon);
  return near?.country === country && near.km <= COAST_KM;
}
/** This week's heaviest events in a country, and earthquakes off its coast. */
export function eventsIn(entities, shapes, country, now = Date.now(), limit = 4) {
  return entities.filter(e => ["quakes", "events", "disasters"].includes(e.layer) && e.lat !== null && e.time !== null && now - e.time < 7 * DAY)
    .sort((a, b) => b.weight - a.weight || b.time - a.time).filter(e => belongs(shapes, e, country)).slice(0, limit).map(entity => ({ entity, km: null }));
}
/** What Athena says about earthquakes near a place. `found` is strongest first. */
export function quakeScript({ title, whole, hours, found }, now = Date.now()) {
  const where = whole ? `in and around ${spokenCountry(whole)}` : `within ${QUAKE_KM} kilometres of ${title}`, when = hours <= 24 ? "in the last 24 hours" : "in the past seven days";
  if (!found.length) return `USGS lists no earthquakes of magnitude 2.5 or more ${where} ${when}. Outside the United States it often leaves out quakes below about 4.5.`;
  const { entity: e } = found[0], one = found.length === 1;
  return `USGS lists ${one ? "one earthquake" : `${found.length} earthquakes`} ${where} ${when}. ${one ? "It" : "The strongest"} was magnitude ${e.mag.toFixed(1)}, ${ago(e.time, now)}, ${spokenPlace(e.place)}.`;
}
export const QUAKE_KM = 500;
/** Earthquakes near a point, or in and around a country, strongest first. */
export function quakesNear(entities, { point, shapes, whole }, hours, now = Date.now()) {
  return entities.filter(e => e.layer === "quakes" && e.time !== null && now - e.time <= hours * 3_600_000)
    .map(entity => ({ entity, km: whole ? null : distanceKm(point, entity) }))
    .filter(({ entity: e, km }) => (whole ? belongs(shapes, e, whole) : km <= QUAKE_KM)).sort((a, b) => b.entity.mag - a.entity.mag);
}
export const newsFrom = (entities, country, limit = 3) => (country ? entities.filter(e => e.layer === "news" && e.country === country).sort((a, b) => b.time - a.time).slice(0, limit) : []);

export function coordinates({ lat, lon }) {
  return `${Math.abs(lat).toFixed(2)}° ${lat < 0 ? "S" : "N"}, ${Math.abs(lon).toFixed(2)}° ${lon < 0 ? "W" : "E"}`;
}
export const kilometres = km => (km < 1 ? "under 1" : km < 10 ? km.toFixed(1).replace(/\.0$/, "") : Math.round(km).toLocaleString("en-US"));
const bare = country => spokenCountry(country).replace(/^the /, "");

export function placeTitle({ town, country, sea }) {
  if (town) return country && town !== bare(country) ? `${town}, ${bare(country)}` : town;
  return country ? bare(country) : sea && sea.km < 100 ? `Off the coast of ${spokenCountry(sea.country)}` : "Open water";
}
export function placeFacts({ point, country, sea, weather, aircraft, population }, now = Date.now()) {
  return [
    ...(point ? [coordinates(point)] : []),
    ...(weather ? [`Local time ${localTime(weather.offset, now)}`, `${Math.round(weather.celsius)}°C (${fahrenheit(weather.celsius)}°F)${weather.sky ? `, ${weather.sky}` : ""}${weather.wind !== null ? `, wind ${Math.round(weather.wind)} km/h` : ""}`] : []),
    ...(population ? [`Population ${population.toLocaleString("en-US")}`] : []),
    ...(!country && sea ? [`Nearest land: ${bare(sea.country)}, about ${kilometres(sea.km)} km`] : []),
    ...(finite(aircraft) ? [`${aircraft.toLocaleString("en-US")} aircraft within 460 km`] : []),
  ];
}
/** What Athena says about it. Only facts that arrived are mentioned. */
export function placeScript({ title, region = "", the = false, country, sea, weather, about, events = [], news = [], missing = [] }, now = Date.now()) {
  const lines = [title === "Open water" && sea ? `This is open water, about ${kilometres(sea.km)} kilometres from ${spokenCountry(sea.country)}.` : `This is ${region || (title === (country && bare(country)) ? spokenCountry(country) : `${the ? "the " : ""}${title.replace(/^Off/, "off")}`)}.`];
  // The weather in the middle of a sea or a desert says little about all of it.
  if (weather && !region) lines.push(`It's ${localTime(weather.offset, now).replace(/^(\w+)(?: at|,)? /, "$1, ")} there, ${Math.round(weather.celsius)} degrees Celsius or ${fahrenheit(weather.celsius)} Fahrenheit${weather.sky ? `, with ${weather.sky.replace(/^a /, "a ")}${/^(?:clear|mostly clear|partly cloudy|overcast)$/.test(weather.sky) ? " skies" : ""}` : ""}.`.replace("foggy", "fog"));
  if (about) lines.push(firstSentences(about.summary, 240));
  if (events[0]) {
    const { entity: e, km } = events[0];
    lines.push(`The ${km === null ? "main" : "closest"} event ${km === null ? "there" : "on my globe"} is ${e.layer === "quakes" ? `a magnitude ${e.mag.toFixed(1)} earthquake` : spokenPlace(e.title)}, ${km === null ? "" : `${kilometres(km)} kilometres away, `}${ago(e.time, now)}.`);
  }
  if (news[0]) lines.push(`In the news, from ${news[0].source}, ${ago(news[0].time, now)}: ${/[.!?…]$/.test(news[0].title) ? news[0].title : `${news[0].title}.`}`);
  if (missing.length) lines.push(`I could not reach ${new Intl.ListFormat("en").format(missing)}.`);
  return lines.join(" ");
}
