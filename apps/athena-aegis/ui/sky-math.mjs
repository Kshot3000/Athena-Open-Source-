/**
 * SKY-APP-1: where everything in the sky is, from one place at one time.
 *
 * Pure functions over a vendored star catalogue and astronomy-engine.
 * Nothing here draws, speaks or touches a network. Directions for the
 * scene are [east, up, south]: x east, y toward the zenith, z south, so
 * a camera looking down -z faces north.
 */
import { kept as keptForm } from "./kept-pattern.mjs";
import * as A from "./vendor/sky/astronomy.min.js";
import { CONSTELLATIONS, NAMED_STARS, STARS, ZONES, ZONE_ALIASES } from "./vendor/sky/sky-data.mjs";
import { LORE } from "./sky-lore.mjs";
import { dayFrom } from "./solar-source.mjs";

const RAD = Math.PI / 180, HOUR = 3600000, DAY = 24 * HOUR;
export const DARK = -12; // The Sun this far down leaves a properly dark sky.
export const STAR_COUNT = STARS.length / 4;

// ---- Places -------------------------------------------------------------
const cityName = zone => zone.split("/").at(-1).replaceAll("_", " ");
let places = null;
/** Sorted when first asked for: four hundred names took a phone a moment at every start. */
const allPlaces = () => places ??= Object.entries(ZONES).map(([zone, [lat, lon]]) => ({ name: cityName(zone), lat, lon, zone }))
  .sort((a, b) => a.name.localeCompare(b.name));
export const placeNames = () => [...new Set(allPlaces().map(place => place.name))];
const fold = text => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/** The city a device's time zone is named after. It can be far from the
 * owner, so it is marked as a guess. */
export function placeFromZone(zone) {
  const known = ZONES[zone] ? zone : ZONE_ALIASES[zone];
  if (known) return { name: cityName(known), lat: ZONES[known][0], lon: ZONES[known][1], zone: known, guess: true };
  return { name: "Athens", lat: ZONES["Europe/Athens"][0], lon: ZONES["Europe/Athens"][1], zone: "Europe/Athens", guess: true };
}
/** A time zone city, or "latitude, longitude" with optional N S E W. */
export function findPlace(text, zone) {
  const said = fold(text);
  const at = /^([+-]?\d{1,2}(?:\.\d+)?)\s*°?\s*([ns])?\s*[, ]\s*([+-]?\d{1,3}(?:\.\d+)?)\s*°?\s*([ew])?$/.exec(said);
  if (at) {
    const lat = Number(at[1]) * (at[2] === "s" ? -1 : 1), lon = Number(at[3]) * (at[4] === "w" ? -1 : 1);
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    return { name: `${Math.abs(lat)}°${lat < 0 ? "S" : "N"} ${Math.abs(lon)}°${lon < 0 ? "W" : "E"}`, lat, lon, zone: ZONES[zone] || ZONE_ALIASES[zone] ? zone : "UTC" };
  }
  const found = said && allPlaces().find(place => fold(place.name) === said);
  return found ? { ...found } : null;
}
/** Re-admit a saved place; anything odd is dropped. */
export function admitPlace(raw) {
  if (!raw || typeof raw.name !== "string" || raw.name.length > 60 || !Number.isFinite(raw.lat) || !Number.isFinite(raw.lon) ||
    Math.abs(raw.lat) > 90 || Math.abs(raw.lon) > 180 || !(raw.zone === "UTC" || ZONES[raw.zone] || ZONE_ALIASES[raw.zone])) return null;
  return { name: raw.name, lat: raw.lat, lon: raw.lon, zone: raw.zone };
}
export const SKY_PLACE_KEY = "athena.sky.place.v1";
/** The place the sky is drawn for: the kept one, else the city of this device's time zone. */
export function keptSkyPlace(storage) {
  try { const kept = admitPlace(JSON.parse(storage().getItem(SKY_PLACE_KEY))); if (kept) return kept; } catch { /* Start from the time zone. */ }
  return placeFromZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
}
export const clock = (date, place) => new Intl.DateTimeFormat("en-US", { timeZone: place.zone, hour: "numeric", minute: "2-digit" }).format(date);
const dayKey = (date, place) => new Intl.DateTimeFormat("en-CA", { timeZone: place.zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
export const dateLabel = (date, place) => new Intl.DateTimeFormat("en-US", { timeZone: place.zone, month: "long", day: "numeric" }).format(date);
/** "8:40 PM", "8:40 PM tomorrow", "December 28, 8:40 PM", and with the
 * year once a bare date could be taken for this year's. In a sentence, with
 * `said`: "at 8:40 PM", "on December 28 at 8:40 PM". */
export function whenLabel(date, place, now, said = false) {
  const time = clock(date, place), key = dayKey(date, place);
  if (key === dayKey(now, place)) return said ? `at ${time}` : time;
  if (key === dayKey(new Date(now.getTime() + DAY), place)) return `${said ? "at " : ""}${time} tomorrow`;
  const day = `${dateLabel(date, place)}${Math.abs(date - now) > 300 * DAY ? `, ${key.slice(0, 4)}` : ""}`;
  return said ? `on ${day} at ${time}` : `${day}, ${time}`;
}

// ---- Targets ------------------------------------------------------------
export const direction = (alt, az) => [Math.cos(alt * RAD) * Math.sin(az * RAD), Math.sin(alt * RAD), -Math.cos(alt * RAD) * Math.cos(az * RAD)];
export function altAz([x, y, z]) {
  const az = Math.atan2(x, -z) / RAD;
  return { alt: Math.asin(Math.max(-1, Math.min(1, y / Math.hypot(x, y, z)))) / RAD, az: (az + 360) % 360 };
}
/** Unit vector in the catalogue's J2000 frame. */
export const catalogueVector = (ra, dec) => [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)];

const middle = lines => {
  const sum = [0, 0, 0];
  for (const line of lines) for (let i = 0; i < line.length; i += 2) catalogueVector(line[i], line[i + 1]).forEach((n, k) => { sum[k] += n; });
  const size = Math.hypot(...sum);
  return sum.map(n => n / size);
};
const spread = (lines, centre) => {
  let far = 0;
  for (const line of lines) for (let i = 0; i < line.length; i += 2)
    far = Math.max(far, Math.acos(Math.min(1, catalogueVector(line[i], line[i + 1]).reduce((n, v, k) => n + v * centre[k], 0))) / RAD);
  return far;
};
const BODIES = [["Moon", "moon"], ["Venus", "planet"], ["Jupiter", "planet"], ["Mars", "planet"], ["Saturn", "planet"], ["Mercury", "planet"], ["Uranus", "planet"], ["Neptune", "planet"], ["Sun", "sun"]];
export const TARGETS = Object.freeze([
  ...BODIES.map(([name, kind]) => ({ id: `body:${name}`, name, kind, names: [fold(name)] })),
  ...Object.entries(CONSTELLATIONS).filter(([, c]) => c.lines.length).map(([code, c]) => {
    const vector = middle(c.lines), also = { UMa: ["great bear", "plough"], UMi: ["little bear"], Cru: ["southern cross"] }[code] ?? [];
    return { id: `con:${code}`, code, name: c.name, kind: "constellation", en: c.en, rank: c.rank, lines: c.lines, vector, spread: spread(c.lines, vector), names: [fold(c.name), fold(c.en), ...also] };
  }),
  ...NAMED_STARS.map(([index, name, code]) => ({ id: `star:${index}`, name, kind: "star", code, mag: STARS[index * 4 + 2],
    ra: STARS[index * 4], dec: STARS[index * 4 + 1], vector: catalogueVector(STARS[index * 4], STARS[index * 4 + 1]), names: [fold(name), ...(name === "Polaris" ? ["north star", "pole star"] : [])] })),
]);
const BY_ID = new Map(TARGETS.map(target => [target.id, target]));
export const targetById = id => BY_ID.get(id);
export function findTarget(text) {
  const said = fold(text).replace(/^the /, "").replace(/ constellation$/, "");
  if (!said) return null;
  return TARGETS.find(target => target.names.includes(said)) ?? (said.length > 2 ? TARGETS.find(target => target.names.some(name => name.startsWith(said))) : null) ?? null;
}

// ---- One moment -----------------------------------------------------------
export const observerAt = place => new A.Observer(place.lat, place.lon, 0);
export function bodyAt(name, date, observer) {
  const at = A.Equator(A.Body[name], date, observer, true, true), hor = A.Horizon(date, observer, at.ra, at.dec, "normal");
  return { alt: hor.altitude, az: hor.azimuth, au: at.dist };
}
export const sunAltitude = (date, place) => bodyAt("Sun", date, observerAt(place)).alt;

/** Everything the scene and the words need for one place and moment. */
export function skyAt(date, place) {
  const observer = observerAt(place), { rot } = A.Rotation_EQJ_HOR(A.MakeTime(date), observer);
  // astronomy-engine's horizon frame is north, west, up; ours is east, up, south.
  const turn = [-rot[0][1], -rot[1][1], -rot[2][1], rot[0][2], rot[1][2], rot[2][2], -rot[0][0], -rot[1][0], -rot[2][0]];
  const place3 = v => [0, 3, 6].map(row => turn[row] * v[0] + turn[row + 1] * v[1] + turn[row + 2] * v[2]);
  const bodies = {};
  for (const [name, kind] of BODIES) {
    const at = bodyAt(name, date, observer), light = A.Illumination(A.Body[name], date);
    bodies[name] = { name, kind, ...at, dir: direction(at.alt, at.az), mag: light.mag, lit: light.phase_fraction };
  }
  // The lit side of the Moon faces the Sun as it stands in space.
  const moon = A.GeoVector(A.Body.Moon, date, true), sun = A.GeoVector(A.Body.Sun, date, true);
  const toSun = place3([sun.x - moon.x, sun.y - moon.y, sun.z - moon.z]), size = Math.hypot(...toSun);
  return { date, place, turn, bodies, sunAlt: bodies.Sun.alt, moonToSun: toSun.map(n => n / size), moonPhase: A.MoonPhase(date),
    at(target) { return target.id.startsWith("body:") ? { ...bodies[target.name] } : (dir => ({ ...altAz(dir), dir }))(place3(target.vector)); } };
}

// ---- Close up ---------------------------------------------------------------
const AU = 149597870.7, EARTH = 6378.137;
/** Radius at the equator in km, and how much shorter the way to a pole is. */
const SIZE = { Sun: [695700, 0], Moon: [1737.4, 0], Mercury: [2439.7, 0], Venus: [6051.8, 0], Mars: [3396.2, 0.0059], Jupiter: [71492, 0.0649], Saturn: [60268, 0.098], Uranus: [25559, 0.0229], Neptune: [24764, 0.0171] };
const GALILEAN = [["Io", "io"], ["Europa", "europa"], ["Ganymede", "ganymede"], ["Callisto", "callisto"]];
const minus = (a, b) => a.map((n, i) => n - b[i]), dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0), unit = v => { const size = Math.hypot(...v); return v.map(n => n / size); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], xyz = v => [v.x, v.y, v.z];

/** What a telescope would show of one body: how wide it is (its radius as an
 *  angle), which way its north pole and its longitude 0 point, where its light
 *  comes from, Jupiter's four big moons, and the Earth's shadow on the Moon or
 *  the Moon in front of the Sun. All directions are the scene's. */
export function closeUp(sky, name) {
  const { date, turn } = sky, km = SIZE[name][0], flat = SIZE[name][1], body = A.Body[name];
  const scene = v => [0, 3, 6].map(row => turn[row] * v[0] + turn[row + 1] * v[1] + turn[row + 2] * v[2]);
  const at = xyz(A.GeoVector(body, date, true)), far = Math.hypot(...at), here = sky.bodies[name];
  // What is seen left the body a while ago; Jupiter turns 24 degrees meanwhile.
  const then = new Date(date.getTime() - far * 499004.784), axis = A.RotationAxis(body, then), pole = xyz(axis.north);
  const node = unit([-pole[1], pole[0], 0]), ahead = cross(pole, node), spin = axis.spin * RAD;
  const prime = node.map((n, i) => n * Math.cos(spin) + ahead[i] * Math.sin(spin));
  const sun = xyz(A.GeoVector(A.Body.Sun, date, true));
  const seen = { name, radius: Math.asin(km / (here.au * AU)), flat, dir: here.dir, pole: scene(pole), prime: scene(prime), east: scene(cross(pole, prime)), sun: name === "Sun" ? here.dir : scene(unit(minus(sun, at))), moons: [], shadow: null, cover: null };
  if (name === "Jupiter") {
    const all = A.JupiterMoons(then), out = unit(at);
    seen.moons = GALILEAN.map(([title, key]) => {
      const v = xyz(all[key]).map(n => n * AU / km), deep = dot(v, out), aside = Math.hypot(...minus(v, out.map(n => n * deep)));
      return { name: title, offset: scene(v), hidden: deep > 0 && aside < 1 - flat };
    });
  }
  if (name === "Moon") {
    // The shadow's middle, measured from the Moon's middle in Moon radii.
    const away = unit(sun).map(n => -n), grow = (695700 - EARTH) / (Math.hypot(...sun) * AU), wide = (695700 + EARTH) / (Math.hypot(...sun) * AU), deep = dot(at, away) * AU;
    seen.shadow = { offset: scene(minus(away.map(n => n * deep), at.map(n => n * AU)).map(n => n / km)), umbra: (EARTH * 1.01 - deep * grow) / km, penumbra: (EARTH * 1.01 + deep * wide) / km, on: deep > 0 };
  }
  if (name === "Sun") {
    const moon = sky.bodies.Moon, size = Math.asin(SIZE.Moon[0] / (moon.au * AU));
    seen.cover = { offset: minus(moon.dir, here.dir).map(n => n / seen.radius), radius: size / seen.radius };
  }
  return seen;
}
/** One plain sentence on what the telescope shows at this moment. */
export function lookWords(sky, name, level = 1) {
  const lit = Math.round(sky.bodies[name].lit * 100), near = closeUp(sky, name);
  if (name === "Moon") {
    const { shadow } = near, off = shadow.on ? Math.hypot(...shadow.offset) : Infinity;
    if (off < shadow.umbra + 1) return off < shadow.umbra - 1 ? "The Moon is inside the Earth's shadow. The red is sunlight bent through our air." : "The Earth's shadow is crossing the Moon.";
    return "The dark plains are old lava. Craters stand out best along the edge of the light.";
  }
  if (name === "Sun") return Math.hypot(...near.cover.offset) < 1 + near.cover.radius ? "The Moon is passing in front of the Sun. This is the view through a dark filter." : "This is the view through a dark filter, the only safe way to look.";
  if (name === "Jupiter" && level > 1) return "Its light and dark bands are clouds, drawn out by winds that blow all the way around it.";
  if (name === "Jupiter") { const seen = near.moons.filter(moon => !moon.hidden).map(moon => moon.name); return `The dots beside it are its moons, where they really are at this moment: ${seen.join(", ")}.`; }
  if (name === "Saturn") { const tilt = Math.round(Math.abs(Math.asin(dot(near.pole, near.dir)) / RAD)); return tilt < 2 ? "We see its rings almost exactly from the side, as a thin line." : `Its rings are tilted ${tilt} degrees toward us. They open and close over 29 years.`; }
  if (name === "Venus" || name === "Mercury") return `It has phases like the Moon. ${lit}% of it is lit now.`;
  if (name === "Mars") return "The dark patches are bare rock and sand. The bright ends are ice.";
  return "Even a good telescope shows only a small, still disc.";
}
/** Where to look first: the way that shows the most of what is up now. */
export function openingAim(sky) {
  const home = sky.place.lat < 0 ? 0 : 180, away = (a, b) => Math.abs((a - b + 540) % 360 - 180);
  const things = Object.values(sky.bodies).filter(body => body.name !== "Sun" && body.mag < 2.5 && body.alt > 4 && body.alt < 58).map(body => ({ ...body, worth: body.name === "Moon" ? 4.5 : 2.4 - body.mag * 0.25 }));
  if (sky.sunAlt > -0.5) return { az: sky.bodies.Sun.az, alt: Math.max(20, Math.min(38, sky.bodies.Sun.alt - 8)) };
  if (sky.sunAlt < -10) for (const [code, worth] of [["Ori", 2], ["Sco", 1.6], ["UMa", 1], ["Cyg", 1], ["Leo", 0.8], ["Tau", 0.8], ["Gem", 0.7], ["Lyr", 0.7], ["Cas", 0.6], ["Cru", 1.4], ["Sgr", 1.2]]) { const at = sky.at(BY_ID.get(`con:${code}`)); if (at.alt > 12 && at.alt < 55) things.push({ ...at, worth }); }
  let best = { az: home, score: -1 };
  for (let az = 0; az < 360; az += 5) {
    const score = things.reduce((n, thing) => n + thing.worth * Math.max(0, 1 - (away(thing.az, az) / 38) ** 3), 0) + 0.6 * (1 - away(az, home) / 180);
    if (score > best.score) best = { az, score };
  }
  return { az: best.az, alt: 28 };
}

/** Now if it is dark, otherwise the coming night. */
export function bestTime(now, place) {
  const observer = observerAt(place), alt = sunAltitude(now, place);
  if (alt <= -6) return { date: now, why: "now" };
  const dark = A.SearchAltitude(A.Body.Sun, observer, -1, now, 1, DARK);
  if (dark) return { date: new Date(dark.date.getTime() + 30 * 60000), why: "tonight" };
  return { date: new Date(now.getTime() + 12 * HOUR), why: "bright" };
}

/** Next rise and set. Null means it does not happen within a day or so. */
export function riseSet(target, date, place) {
  const observer = observerAt(place);
  let body;
  if (target.id.startsWith("body:")) body = A.Body[target.name];
  else {
    const [x, y, z] = target.vector;
    A.DefineStar(A.Body.Star1, ((Math.atan2(y, x) / RAD + 360) % 360) / 15, Math.asin(z) / RAD, 1000);
    body = A.Body.Star1;
  }
  const next = way => A.SearchRiseSet(body, observer, way, date, 1.1)?.date ?? null;
  return { rise: next(1), set: next(-1) };
}

// ---- Words ---------------------------------------------------------------
const COMPASS = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
export const compass = az => COMPASS[Math.round(az / 45) % 8];
export function whereText({ alt, az }) {
  if (alt < 0) return "below the horizon";
  if (alt > 75) return "almost straight up";
  return `${alt < 20 ? "low" : alt < 45 ? "partway up" : "high"} in the ${compass(az)}`;
}
export function phaseName(degrees) {
  const names = ["new Moon", "waxing crescent", "first quarter", "waxing gibbous", "full Moon", "waning gibbous", "last quarter", "waning crescent"];
  // The four named instants get a day each side; the rest is between them.
  const near = [0, 90, 180, 270, 360].findIndex(at => Math.abs(degrees - at) < 7);
  return near >= 0 ? names[(near % 4) * 2] : names[Math.floor(degrees / 90) * 2 + 1];
}
const visiblePlanet = body => body.kind === "planet" && body.alt > 5 && body.mag < 5.5;

/** Meteor showers by the Sun's longitude at their peak (J2000 degrees,
 * International Meteor Organization working list). */
const SHOWERS = [["Quadrantids", 283.15, "Boo"], ["Lyrids", 32.32, "Lyr"], ["Eta Aquariids", 45.5, "Aqr"], ["Perseids", 140, "Per"],
  ["Orionids", 208, "Ori"], ["Leonids", 235.27, "Leo"], ["Geminids", 262.2, "Gem"], ["Ursids", 270.7, "UMi"]];

/** What is coming, soonest first. */
export function comingUp(now, place) {
  const observer = observerAt(place), found = [];
  const full = A.SearchMoonPhase(180, now, 40)?.date;
  if (full) found.push({ kind: "moon", date: full, title: "Full Moon", target: "body:Moon", text: "The whole face is lit, and it rises around sunset." });
  let after = now;
  for (let i = 0; i < 6; i++) {
    const eclipse = A.SearchLunarEclipse(after), date = eclipse.peak.date;
    after = new Date(date.getTime() + 10 * DAY);
    if (eclipse.kind === "penumbral" || bodyAt("Moon", date, observer).alt < 3) continue;
    found.push({ kind: "eclipse", date, title: `${eclipse.kind === "total" ? "Total" : "Partial"} eclipse of the Moon`, target: "body:Moon", text: "Seen from here if the sky is clear. Safe to watch with your eyes." });
    break;
  }
  const solar = A.SearchLocalSolarEclipse(now, observer);
  if (solar.peak.altitude > 0) {
    const share = Math.round(solar.obscuration * 100);
    found.push({ kind: "eclipse", date: solar.peak.time.date, title: `${solar.kind[0].toUpperCase()}${solar.kind.slice(1)} eclipse of the Sun`, target: "body:Sun",
      text: `${solar.kind === "total" ? "The Sun is fully covered here." : `At most ${share || "under 1"}% of the Sun is covered here.`} Never look at it without proper eclipse glasses.` });
  }
  return [...found, ...showersAhead(now, place).filter(event => event.seen).slice(0, 2)].sort((a, b) => a.date - b.date);
}
/** When the Sun next stands at this longitude. A month at a time: over a whole year the search finds nothing when the
 *  moment is less than two days away, because it comes twice in it. The Geminids were missing on their own night. */
export function whenSun(longitude, start) {
  for (let i = 0; i < 13; i++) { const found = A.SearchSunLongitude(longitude, new Date(start.getTime() + i * 29 * DAY), 29); if (found) return found.date; }
  return null;
}
/** Every known shower's next peak, soonest first. `seen` is false where its radiant never climbs, which means no show. */
export function showersAhead(now, place) {
  const start = new Date(now.getTime() - DAY / 2), year = now.getUTCFullYear() + now.getUTCMonth() / 12;
  return SHOWERS.flatMap(([name, longitude, code]) => {
    const date = whenSun((longitude + 0.01397 * (year - 2000)) % 360, start), radiant = BY_ID.get(`con:${code}`);
    if (!date) return [];
    return [{ kind: "meteors", date, name, title: `${name} meteor shower`, target: `con:${code}`, seen: 90 - Math.abs(place.lat - Math.asin(radiant.vector[2]) / RAD) >= 15,
      text: `Peaks around this time. The streaks seem to come from ${radiant.name}. Best late at night, away from lights.` }];
  }).sort((a, b) => a.date - b.date);
}

/** What is worth looking at, best first: Moon, planets, then figures with
 * a story that stand well up, then bright stars. */
export function upNow(sky) {
  const { Moon } = sky.bodies, rows = [];
  if (sky.sunAlt > -0.5) rows.push(BY_ID.get("body:Sun"));
  if (Moon.alt > 3 && Moon.lit > 0.02) rows.push(BY_ID.get("body:Moon"));
  // Daylight hides everything else, and twilight all but the brightest.
  if (sky.sunAlt > -0.5) return rows;
  const faintest = sky.sunAlt > -6 ? 0.5 : 9;
  rows.push(...Object.values(sky.bodies).filter(body => visiblePlanet(body) && body.mag < faintest).sort((a, b) => a.mag - b.mag).map(body => BY_ID.get(`body:${body.name}`)));
  if (sky.sunAlt > -6) return rows;
  const figures = TARGETS.filter(t => t.kind === "constellation").map(target => ({ target, alt: sky.at(target).alt }))
    .filter(({ target, alt }) => alt > 18 && target.rank < 3)
    .sort((a, b) => (LORE[b.target.code] ? 30 : 0) - (LORE[a.target.code] ? 30 : 0) + (a.target.rank - b.target.rank) * 40 + b.alt - a.alt);
  rows.push(...figures.slice(0, 12).map(({ target }) => target));
  rows.push(...TARGETS.filter(t => t.kind === "star" && t.mag < 1.3 && sky.at(t).alt > 10).sort((a, b) => a.mag - b.mag).slice(0, 8));
  return rows;
}

export function facts(target, sky, now) {
  const at = sky.at(target), { place } = sky, { rise, set } = riseSet(target, sky.date, place);
  const lines = [];
  if (target.kind === "moon") lines.push(["Phase", `${phaseName(sky.moonPhase)}, ${Math.round(at.lit * 100)}% lit`], ["Distance", `${Math.round(at.au * 149597.8707).toLocaleString("en-US")} thousand km`]);
  if (target.kind === "planet") lines.push(["Distance", `${(at.au * 149.5978707).toFixed(0)} million km`], ["Its light left", lightTime(at.au)], ["In front of", constellationBehind(target, sky.date)]);
  if (target.kind === "sun") lines.push(["Its light left", lightTime(at.au)]);
  if (target.kind === "star") lines.push(["In", CONSTELLATIONS[target.code]?.name ?? "the sky"]);
  if (target.kind !== "constellation") lines.push(["Brightness", target.kind === "star" ? brightness(target.mag) : brightness(at.mag)]);
  if (at.alt > 0) lines.push(["Sets", set ? whenLabel(set, place, now) : target.vector ? "Never here" : "Not in the next day"]);
  else lines.push(["Rises", rise ? whenLabel(rise, place, now) : target.vector ? "Never from here" : "Not in the next day"]);
  return { at, rise, set, lines };
}
const lightTime = au => { const minutes = au * 8.3168; return minutes < 60 ? `${Math.round(minutes)} minutes ago` : `${Math.floor(minutes / 60)} h ${Math.round(minutes % 60)} min ago`; };
const brightness = mag => `${mag < 0 ? "Very bright" : mag < 1.5 ? "Bright" : mag < 3.5 ? "Easy to see" : mag < 5.5 ? "Faint" : "Needs binoculars"} (magnitude ${mag.toFixed(1)})`;
function constellationBehind(target, date) {
  const v = A.GeoVector(A.Body[target.name], date, true);
  return A.Constellation(((Math.atan2(v.y, v.x) / RAD + 360) % 360) / 15, Math.atan2(v.z, Math.hypot(v.x, v.y)) / RAD).name;
}

const article = text => `a ${text}`;
/** One spoken sentence or two about a target, all of it computed. */
export function tell(target, sky, now) {
  const { at, rise, set } = facts(target, sky, now), here = whereText(at), { place } = sky;
  const until = set ? ` It sets ${whenLabel(set, place, now, true)}.` : target.vector ? " It never sets here." : " It stays up for the next day.";
  if (at.alt < 0) return `${named(target)} is below the horizon${rise ? `. It rises ${whenLabel(rise, place, now, true)}.` : target.vector ? ", and never rises from here." : ", and does not rise in the next day."}`;
  if (target.kind === "moon") return `The Moon is ${here}, ${article(phaseName(sky.moonPhase))}, ${Math.round(at.lit * 100)} percent lit.${until}`;
  if (target.kind === "planet") return at.mag < 5.5 ? `That steady light ${here} is ${target.name}. Its light left ${lightTime(at.au)}.${until}` : `${target.name} is ${here}, but you need binoculars or a telescope to see it.${until}`;
  if (target.kind === "sun") return `The Sun is ${here}. Never look straight at it.${until}`;
  if (target.kind === "star") return `${target.name} is ${here}, in ${CONSTELLATIONS[target.code]?.name}.${until}`;
  const lore = LORE[target.code];
  return `${target.name} is ${here}. ${lore ? lore.line : `Its name means ${target.en}.`}`;
}
const named = target => target.kind === "moon" || target.kind === "sun" ? `The ${target.name}` : target.name;

/** Her tour. Every stop names a target the scene can turn to. */
export function tourStops(sky, why, now) {
  const { place } = sky, rows = upNow(sky), solar = rows.filter(t => t.id.startsWith("body:")), figures = rows.filter(t => t.kind === "constellation" && LORE[t.code]);
  const time = whenLabel(sky.date, place, now, true), from = `from ${place.name}`;
  const opening = why === "now" ? `This is the sky ${from} right now.`
    : why === "tonight" ? `It is still light, so this is the sky ${from} ${time}, once it is dark.`
    : why === "bright" ? `The Sun does not go far enough down for real darkness ${from} at the moment. This is the sky ${time}.`
    : `This is the sky ${from} ${time}.`;
  const stops = [{ target: null, text: `${opening}${sky.sunAlt > -0.5 ? " The Sun is up, so the stars are hidden." : solar.length ? "" : " No Moon or bright planets are up."}` }];
  for (const target of solar.filter(t => t.kind === "moon" || t.kind === "planet" && sky.bodies[t.name].mag < 2.5).slice(0, 4)) stops.push({ target: target.id, text: tell(target, sky, now), look: target.kind === "sun" ? "" : lookWords(sky, target.name) });
  for (const target of figures.slice(0, 3)) stops.push({ target: target.id, text: tell(target, sky, now) });
  const next = comingUp(now, place)[0];
  if (next) stops.push({ target: null, text: `Coming up: ${eventText(next, place, now)}` });
  return stops;
}
export const eventText = (event, place, now) => `${event.title}, ${whenLabel(event.date, place, now)}. ${event.text}`;

/** What stays in the conversation. */
export function skySummary(sky, why, now) {
  const { place } = sky, rows = upNow(sky), solar = rows.filter(t => t.id.startsWith("body:"));
  const lines = solar.map(t => `- ${t.name}: ${whereText(sky.at(t))}`);
  const figures = rows.filter(t => t.kind === "constellation").slice(0, 5).map(t => t.name);
  const next = comingUp(now, place).slice(0, 3).map(event => `- ${event.title}: ${whenLabel(event.date, place, now)}`);
  return [`The sky from ${place.name} ${whenLabel(sky.date, place, now, true)}${why === "tonight" ? ", once it is dark" : ""}, worked out on this device.`,
    lines.length ? lines.join("\n") : "No Moon or bright planets are up.",
    figures.length ? `Well placed constellations: ${figures.join(", ")}.` : "", `Coming up:\n${next.join("\n")}`,
    "It cannot see clouds."].filter(Boolean).join("\n\n");
}

// ---- Asking ----------------------------------------------------------------
/** Names that are ordinary words need the sky mentioned too. */
export const PLAIN_WORDS = new Set(["mercury", "sun", "cancer", "phoenix", "eagle", "ram", "crab", "lion", "bull", "twins", "archer", "virgin", "swan", "dolphin", "dragon", "crow", "cup", "wolf", "hare", "dove", "fly", "clock", "net", "arrow", "shield", "whale", "unicorn", "painter", "peacock", "crane", "giraffe", "compass", "furnace", "level", "octant", "triangle", "altar", "keel", "sails", "balance", "scorpion", "centaur", "goldfish", "colt", "fishes", "microscope", "telescope", "sculptor", "indian", "lizard", "lynx", "cross", "serpent", "sextant", "horse", "ara", "leo", "aries", "virgo", "libra", "gemini", "taurus", "pisces", "scorpius", "aquarius", "men", "navi", "atlas", "electra", "nash", "alya"]);
/** "what's in the sky tonight" and its relatives. Returns null, or
 * { target } with a target id when one thing was asked for, or { coming },
 * with `day` when a day was named and `near` for the look of a telescope. */
export function parseSkyRequest(content) {
  const raw = String(content ?? "").trim();
  if (!raw || raw.length > 160 || /[\n\r]/.test(raw)) return null;
  const text = fold(raw).replace(/[’]/g, "'").replace(/[?.!\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would) you )?(?:please )?/, "");
  const when = "(?: (?:right )?now| tonight| this evening| today)?", sky = "(?:in|across) the (?:night )?sky|overhead|above (?:me|us)";
  if (/^\/sky$/.test(text) || keptForm(`^(?:show(?: me)?|open|pull up|bring up|see) (?:the |my )?(?:night sky|sky tonight|sky|stars|planets)(?: above (?:me|us)| overhead)?${when}$`).test(text) ||
    keptForm(`^what(?:'s| is|s| are)? (?:up |out |visible )?(?:${sky})${when}$`).test(text) || /^what(?:'s| is|s) (?:up|out) tonight in the sky$/.test(text) || keptForm(`^what(?:'s| is|s| can (?:i|we) see) (?:up|out up) there(?: in the (?:night )?sky)?(?: right now| now| tonight| this evening)$`).test(text) ||
    keptForm(`^(?:what|which) (?:stars|planets|constellations|stars and planets)(?: can (?:i|we) see| are (?:out|up|visible))(?: ${sky.replace("|overhead", "|overhead")})?${when}$`).test(text) ||
    keptForm(`^what (?:stars|planets|constellations) (?:is|are) (?:${sky})${when}$`).test(text) || /^what does the (?:night )?sky look like(?: right now| tonight)?$/.test(text)) return { target: null };
  const then = /^(?:show me|open|what did|what does|what will) (?:the )?(?:night )?(?:sky|stars)(?: look like)? (?:on|from) (.+)$/.exec(text), day = then && dayFrom(then[1]);
  if (day) return { target: null, day };
  // Somewhere else, tonight or on a named day: "the night sky over Tokyo". The plain sky in a city is a question about its weather.
  const there = /^(?:show me|open|(?:what|how) (?:did|does|do|will)) (?:the )?(night )?(sky|stars)(?: look)?(?: like)? (?:over|above|in|from|for|at) (.+?)(?: (tonight|now|right now|(?:on )?(?:the )?(?:night of )?((?:[a-z]+ )?\d.*|[a-z]+ \d.*)))?$/.exec(text);
  if (there && (there[1] || there[2] === "stars" || there[4])) { const place = findPlace(there[3]), named = there[5] ? dayFrom(there[5]) : null; if (place && (named || !there[5])) return { target: null, place, ...(named ? { day: named } : {}) }; }
  const scope = /^(?:show me|look at|let me see|point (?:the|your|a) telescope at) (?:the )?(.+?)(?: (?:through|with|in) (?:a|the|your) telescope)?$/.exec(text);
  if (scope && /\btelescope\b/.test(text)) { const seen = TARGETS.find(t => t.id.startsWith("body:") && t.names.includes(scope[1])); if (seen) return { target: seen.id, near: true }; }
  if (/^(?:(?:look up|find out|check|tell me|do you know) )?when(?:(?:'s| is|s) the next (?:full moon|(?:lunar |solar )?eclipse|meteor shower)| the next (?:full moon|(?:lunar |solar )?eclipse|meteor shower) is)$/.test(text)) return { target: null, coming: /full/.test(text) ? "moon" : /meteor/.test(text) ? "meteors" : /lunar/.test(text) ? "lunar" : /solar/.test(text) ? "solar" : "eclipse" };
  if (/^what(?:'s| is|s) the (?:moon phase|phase of the moon)(?: tonight| today)?$/.test(text)) return { target: "body:Moon" };
  const ask = /^(?:where(?:'s| is|s)|show me|find|point (?:me )?to|can (?:i|we) see|is) (?:the )?(?:(?:constellation|star|planet) )?(.+?)(?: (?:constellation|star|planet))?(?: (up|visible|out))?(?: (in the (?:night )?sky|overhead|above (?:me|us)))?(?: (right now|now|tonight|this evening))?$/.exec(text);
  if (!ask) return null;
  if (/^is /.test(text) && !ask[2] && !ask[3]) return null;
  const target = TARGETS.find(t => t.names.includes(ask[1]));
  if (!target) return null;
  const skyWords = ask[2] || ask[3] || / (?:constellation|star|planet)\b/.test(text) || (ask[4] && /^can /.test(text));
  if (PLAIN_WORDS.has(ask[1]) && !skyWords) return null;
  return { target: target.id };
}

// ---- A time, and the reminder ----------------------------------------------
const TIMED = /^(.*?)(?:^|,? )(?:(tomorrow(?: night| evening| morning)?|tonight)(?: (?:at|around) (\d{1,2}(?::\d{2})? ?(?:[ap]\.?m\.?)?|midnight))?|(?:at|around) (\d{1,2}(?::\d{2})? ?(?:[ap]\.?m\.?)?|midnight)(?: (tomorrow(?: night| evening| morning)?|tonight))?)$/i;
/** The moment "tomorrow at 10" means for somebody looking at the sky, { at }; { night } for a day without an hour. */
function momentOf(day, hour, now) {
  const late = /tomorrow/i.test(day ?? "") ? 1 : 0, date = shift => new Date(now.getFullYear(), now.getMonth(), now.getDate() + shift);
  if (!hour) return late ? { night: new Date(date(1).getTime() + 12 * HOUR) } : {};
  if (/^midnight$/i.test(hour)) return { at: date(late + 1) };
  const [, h, m = "0", half] = /^(\d{1,2})(?::(\d{2}))? ?([ap])?/i.exec(hour), n = Number(h); if (n < 1 || n > 12 || Number(m) > 59) return null;
  // A bare 10 is the evening one, a bare 3 could be either.
  const morning = half ? /a/i.test(half) : /morning/i.test(day ?? ""); if (!half && !morning && (n < 5 || n === 12)) return null;
  const set = shift => { const at = date(shift); at.setHours(n % 12 + (morning ? 0 : 12), Number(m)); return at; };
  let at = set(late + (/night/i.test(day ?? "") && morning && (n < 7 || n === 12) ? 1 : 0)); if (at < now && !late) at = set(1);
  return { at };
}
/** parseSkyRequest, also with a time in it, and what follows on a sky she has
 *  just shown: "what about tomorrow at 10", "and Saturn?". `last` is that request. */
export function parseSkyAsk(content, { now = new Date(), last = null } = {}) {
  const whole = parseSkyRequest(content); if (whole) return whole;
  const said = String(content ?? "").trim().replace(/[’]/g, "'").replace(/[?.!\s]+$/, ""); if (!said || said.length > 160 || /[\n\r]/.test(said)) return null;
  const cut = TIMED.exec(said), moment = cut && momentOf(cut[2] ?? cut[5], cut[3] ?? cut[4], now), rest = (cut ? cut[1] : said).trim().replace(/,$/, "");
  if (cut && moment) { const asked = parseSkyRequest(rest); if (asked && !asked.coming && !asked.day) return { ...asked, ...moment }; }
  if (!last || last.coming) return null;
  const follow = /^(?:(?:and|so|ok|okay|but)[, ]+)*(?:(?:what|how) about|and|(?:where|how) (?:will|is|would) (?:it|that|he|she)(?: be| look)?)?(?: (?:for|at|on))?(?: (.+))?$/i.exec(rest); if (!follow || !rest && !cut) return null;
  if (!follow[1]) return cut && moment && (moment.at || moment.night) ? { ...last, day: undefined, at: undefined, night: undefined, ...moment } : null;
  const other = parseSkyRequest(`where is ${follow[1]} in the sky`); if (!other?.target || !/^(?:and|(?:what|how) about)\b/i.test(rest)) return null;
  return { ...last, target: other.target, near: undefined, ...(cut && moment ? { day: undefined, at: undefined, night: undefined, ...moment } : {}) };
}

const EVENT = "(?:the )?(?:next )?(full moon|lunar eclipse|solar eclipse|eclipse|meteor shower)", LEAD = "(?:the (evening|night|day) before|(\\d|one|two|three|a) days? before|(?:on )?(?:that|the same) (day|evening|night))", REMIND = "(?:(?:set|make|give me|create)(?: me)? (?:a|the) reminder(?: for)?|remind me)";
const SKY_REMINDERS = [
  [new RegExp(`^(?:(?:look up|find out|check|tell me|see) )?when(?:'s| is)? ${EVENT}(?: is)?[,.;?]*(?: and)?(?: then| also| please)* ${REMIND} ${LEAD}(?: (?:it|that))?$`, "i"), [1, 2, 3, 4]],
  [new RegExp(`^${REMIND} (?:the (evening|night|day) before|(\\d|one|two|three|a) days? before|(?:on|of|about) ()) ?${EVENT}$`, "i"), [4, 1, 2, 3]],
];
/** "Look up when the next full moon is and set a reminder the evening before":
 *  worked out here, so it is right. { action: "set", text, due } or null. */
export function skyReminder(content, place, now = new Date()) {
  const said = String(content ?? "").trim().replace(/[’]/g, "'").replace(/\s+/g, " ").replace(/[?.!\s]+$/, "").replace(/^(?:(?:hey |ok |okay )?athena,? )?(?:(?:can|could|would) you )?(?:please )?/i, "");
  for (const [pattern, [what, before, days]] of SKY_REMINDERS) {
    const m = pattern.exec(said); if (!m) continue;
    const name = m[what].toLowerCase(), n = m[before] ? 1 : m[days] ? { one: 1, a: 1, two: 2, three: 3 }[m[days].toLowerCase()] ?? Number(m[days]) : 0, hour = /^day$/i.test(m[before] ?? "") || m[days] ? 9 : 19;
    const fits = e => name === "full moon" ? e.kind === "moon" : name === "meteor shower" ? e.kind === "meteors" : e.kind === "eclipse" && (name === "eclipse" || e.title.endsWith(/^lunar/.test(name) ? "Moon" : "Sun"));
    // When that evening has gone by, the one after it is meant.
    for (let from = now, tries = 0; tries < 3; tries++) {
      const event = comingUp(from, place).find(fits); if (!event) return null;
      const day = event.date, due = new Date(day.getFullYear(), day.getMonth(), day.getDate() - n, hour);
      if (due > now) return { action: "set", text: `${event.kind === "moon" ? "the full Moon" : event.title} (${new Intl.DateTimeFormat("en-US", { timeZone: place.zone, weekday: "long" }).format(day)}, ${whenLabel(day, place, now).replace(/, (?=\d+:)/, " at ")})`, due, reason: null };
      from = new Date(day.getTime() + 2 * DAY);
    }
    return null;
  }
  return null;
}
