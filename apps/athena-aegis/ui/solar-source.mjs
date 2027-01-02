/**
 * SOLAR-1: where the Sun, planets and moons are, and what is true of them.
 * No drawing. Positions, tilts and spin come from astronomy-engine (MIT);
 * nothing here needs the network or a model.
 *
 * Directions are the ecliptic of J2000 turned for drawing: x is the spring
 * equinox, y is up (north of the planets' plane).
 */
import { kept } from "./kept-pattern.mjs";
import * as A from "./vendor/sky/astronomy.min.js";

export const AU_KM = 149597870.7, LIGHT_AU_S = 499.004784, DAY = 86400000;
const body = (id, km, more) => Object.freeze({ id, name: id[0].toUpperCase() + id.slice(1), km, ...more });
/** km is the mean radius (NASA). day and year are as people say them. */
export const BODIES = Object.freeze([
  body("sun", 695700, { name: "Sun", the: "the Sun", kind: "star", day: "about 25 days at its equator", heat: "5,500 °C at the surface", tell: "It holds more than 99 percent of everything in the solar system. Its light comes from hydrogen turning into helium in its core.", map: "Solar System Scope, CC BY 4.0" }),
  body("mercury", 2439.7, { kind: "planet", year: "88 days", period: 87.969, day: "176 Earth days from one noon to the next", heat: "430 °C by day, −180 °C at night", moons: "none", tell: "It is the smallest planet and the fastest, and it has almost no air to hold its heat.", map: "NASA/JHUAPL/USGS, MESSENGER; colours by Shady Tex and Solar System Scope, CC BY 4.0" }),
  body("venus", 6051.8, { kind: "planet", year: "225 days", period: 224.701, day: "117 Earth days from one noon to the next", heat: "about 465 °C", moons: "none", tell: "Thick clouds trap its heat, so it is the hottest planet of all. It turns backwards, so the Sun rises in the west.", map: "NASA/JPL, Magellan radar. This is the ground under the clouds; by eye you would see only pale cloud" }),
  body("earth", 6371, { the: "Earth", kind: "planet", year: "365.25 days", period: 365.256, day: "24 hours", heat: "about 15 °C on average", moons: "one", tell: "It is the only place we know of with life, and the only planet with oceans open to the sky.", map: "NASA Blue Marble and Black Marble. The clouds are one real picture by NOAA, from December 22, 2026" }),
  body("moon", 1737.4, { name: "Moon", the: "the Moon", kind: "moon", of: "earth", year: "27.3 days around Earth", day: "29.5 Earth days from one noon to the next", heat: "120 °C by day, −130 °C at night", tell: "The same face always points at Earth. Twelve people have walked on it.", map: "NASA, Lunar Reconnaissance Orbiter" }),
  body("mars", 3389.5, { kind: "planet", year: "687 days", period: 686.98, day: "24 hours 40 minutes", heat: "about −60 °C on average", moons: "two, Phobos and Deimos", tell: "Iron in its dust makes it red. It has the tallest volcano known, Olympus Mons, about 22 kilometres high.", map: "NASA/JPL/USGS, Viking" }),
  body("jupiter", 69911, { kind: "planet", year: "11.9 years", period: 4332.59, day: "9 hours 56 minutes", heat: "about −110 °C at the cloud tops", moons: "more than 100", tell: "It outweighs all the other planets put together. The Great Red Spot is a storm wider than Earth.", map: "Nestaeric, CC BY 4.0" }),
  body("io", 1821.6, { kind: "moon", of: "jupiter", year: "1.8 days around Jupiter", heat: "about −130 °C, but its lava is over 1,000 °C", tell: "It has hundreds of volcanoes, more active than anywhere else we know.", map: "NASA/JPL/USGS, Galileo and Voyager", painted: true }),
  body("europa", 1560.8, { kind: "moon", of: "jupiter", year: "3.6 days around Jupiter", heat: "about −160 °C", tell: "Under its cracked ice there is very likely an ocean with more water than all of Earth's.", map: "NASA/JPL/USGS, Galileo and Voyager", painted: true }),
  body("ganymede", 2634.1, { kind: "moon", of: "jupiter", year: "7.2 days around Jupiter", heat: "about −160 °C", tell: "It is the largest moon in the solar system, bigger than the planet Mercury.", map: "NASA/JPL/USGS, Galileo and Voyager", painted: true }),
  body("callisto", 2410.3, { kind: "moon", of: "jupiter", year: "16.7 days around Jupiter", heat: "about −140 °C", tell: "Its old, dark ground is covered in craters. Little has changed there for billions of years.", map: "NASA/JPL/USGS, Galileo and Voyager", painted: true }),
  body("saturn", 58232, { kind: "planet", year: "29.4 years", period: 10759.22, day: "10 hours 42 minutes", heat: "about −140 °C at the cloud tops", moons: "more than 280", tell: "Its rings are mostly water ice. They are very wide and very thin, in most places about 10 metres thick.", map: "Solar System Scope and Nestaeric, CC BY 4.0. Rings: NASA/JPL/Space Science Institute, Cassini" }),
  body("uranus", 25362, { kind: "planet", year: "84 years", period: 30688.5, day: "17 hours 14 minutes", heat: "about −195 °C at the cloud tops", moons: "about 30", tell: "It is tipped right over, so it rolls around the Sun on its side. Each pole gets about 42 years of daylight, then 42 of night.", map: "Nestaeric, CC BY 4.0, softened toward its real, paler colour" }),
  body("neptune", 24622, { kind: "planet", year: "165 years", period: 60182, day: "16 hours 6 minutes", heat: "about −200 °C at the cloud tops", moons: "16 known", tell: "It has the fastest winds of any planet. It was found by arithmetic, from the way it pulls on Uranus.", map: "Solar System Scope, CC BY 4.0, softened toward its real, paler colour" }),
  body("pluto", 1188.3, { kind: "dwarf planet", year: "248 years", period: 90560, day: "6.4 Earth days", heat: "about −230 °C", moons: "five", tell: "Its pale heart is a plain of frozen nitrogen. It has been called a dwarf planet since 2006.", map: "NASA/JHUAPL/SwRI, New Horizons", painted: true }),
]);
const BY_ID = new Map(BODIES.map(b => [b.id, b])); export const bodyById = id => BY_ID.get(id) ?? null; export const the = b => b.the ?? b.name;
export const PLANETS = Object.freeze(BODIES.filter(b => b.period)); export const moonsOf = id => BODIES.filter(b => b.of === id);

const TURN = A.Rotation_EQJ_ECL(), engine = b => A.Body[b.name], flat = v => { const e = A.RotateVector(TURN, v); return [e.x, e.z, -e.y]; };
/** From the Sun in AU; a moon's place is from its planet. */
export function placeOf(id, date) {
  const b = bodyById(id); if (id === "sun") return [0, 0, 0]; if (id === "moon") return flat(A.GeoMoon(date)); if (b.of === "jupiter") return flat(A.JupiterMoons(date)[id]); return flat(A.HelioVector(engine(b), date));
}
export const fromSun = (id, date) => { const b = bodyById(id), at = placeOf(id, date); return b.of ? placeOf(b.of, date).map((n, k) => n + at[k]) : at; };
export function distanceAU(a, b, date) { const p = fromSun(a, date), q = fromSun(b, date); return Math.hypot(...p.map((n, k) => n - q[k])); }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = v => { const l = Math.hypot(...v) || 1; return v.map(n => n / l); };
/** Which way it stands: { north, prime }, prime being longitude 0. */
export function stanceOf(id, date) {
  const b = bodyById(id); if (b.of === "jupiter") { const north = stanceOf("jupiter", date).north, home = unit(placeOf(id, date).map(n => -n)), up = unit(north.map((n, k) => n - home[k] * north.reduce((s, m, j) => s + m * home[j], 0))); return { north: up, prime: home }; } // one face always toward Jupiter
  const axis = A.RotationAxis(engine(b), date), n = [axis.north.x, axis.north.y, axis.north.z], node = unit([-n[1], n[0], 0]), side = cross(n, node), w = axis.spin * Math.PI / 180, prime = node.map((v, k) => v * Math.cos(w) + side[k] * Math.sin(w)), time = A.MakeTime(date), turn = v => flat({ x: v[0], y: v[1], z: v[2], t: time }); return { north: unit(turn(n)), prime: unit(turn(prime)) };
}
/** Its path once around the Sun, as points in AU. */
export function pathOf(id, date, steps = 180) { const b = bodyById(id); return Array.from({ length: steps }, (_, i) => placeOf(id, new Date(date.getTime() - b.period * DAY * i / steps))); }
export const tiltOf = (id, date) => { // against its own path
  const a = placeOf(id, date), b = placeOf(id, new Date(date.getTime() + bodyById(id).period * DAY / 50)), up = unit(cross(a, b)), { north } = stanceOf(id, date); return Math.acos(Math.max(-1, Math.min(1, up.reduce((s, n, k) => s + n * north[k], 0)))) * 180 / Math.PI; };

// --- Words -----------------------------------------------------------------
const big = n => n >= 1e9 ? `${(n / 1e9).toFixed(2)} billion` : n >= 1e8 ? `${Math.round(n / 1e6)} million` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} million` : (Math.round(n / 100) * 100).toLocaleString("en-US");
export const kilometres = au => `${big(au * AU_KM)} km`;
export function lightTime(au) { const s = au * LIGHT_AU_S; if (s < 90) return `${s.toFixed(1)} seconds`; const m = Math.round(s / 60); return m < 60 ? `${m} minutes` : `${Math.floor(m / 60)} ${m < 120 ? "hour" : "hours"}${m % 60 ? ` ${m % 60} ${m % 60 === 1 ? "minute" : "minutes"}` : ""}`; }
export function sizeWords(b) { const across = `${Math.round(b.km * 2).toLocaleString("en-US")} km across`, times = b.km / 6371; return b.id === "earth" ? across : `${across}, ${times >= 1.15 ? `${times < 10 ? times.toFixed(1) : Math.round(times)} times as wide as Earth` : times > 0.9 ? "nearly as wide as Earth" : `${Math.round(times * 100)}% as wide as Earth`}`; }
export function factsOf(id, date) {
  const b = bodyById(id), rows = [["size", sizeWords(b)]]; if (b.of) rows.push([`from ${the(bodyById(b.of))}`, kilometres(Math.hypot(...placeOf(id, date)))]); else if (id !== "sun") rows.push(["from the Sun", kilometres(distanceAU(id, "sun", date))]); if (id !== "earth" && id !== "moon") { const au = distanceAU(id, "earth", date); rows.push(["from Earth", kilometres(au)], ["light takes", lightTime(au)]); }
  if (b.year) rows.push([b.of ? "goes round in" : "year", b.year.replace(/ around .*/, "")]); if (b.day) rows.push([id === "sun" ? "turns in" : "day", b.day]); if (b.period) rows.push(["tilt", `${Math.round(tiltOf(id, date))}°`]); rows.push(["heat", b.heat]); if (b.moons) rows.push(["moons", { none: "0", one: "1", five: "5" }[b.moons] ?? b.moons.replace("two,", "2,")]); return rows;
}
const start = text => text[0].toUpperCase() + text.slice(1);
/** What she says about one, with today's distance worked out. */
export function tellOf(id, date) {
  const b = bodyById(id), au = id === "earth" ? 0 : distanceAU(id, "earth", date), from = id === "earth" ? `This is Earth, ${kilometres(distanceAU("earth", "sun", date))} from the Sun.` : `This is ${the(b)}, ${b.of && id !== "moon" ? `a moon of ${bodyById(b.of).name}, ` : ""}${kilometres(au)} from Earth.${id === "moon" ? "" : ` Its light takes ${lightTime(au)} to reach us.`}`; return `${from} ${b.tell}`;
}
/** The first and last day the owner can go to. */
export const FIRST_DAY = Date.UTC(1700, 0, 1), LAST_DAY = Date.UTC(2200, 0, 1);
const longDay = date => new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(date);
/** `held` is a day the owner chose, in place of this moment. */
export function overview(date, held = false) {
  const near = PLANETS.filter(p => p.id !== "earth" && p.kind === "planet").map(p => ({ p, au: distanceAU(p.id, "earth", date) })).sort((a, b) => a.au - b.au)[0]; if (held) return `Here is the solar system on ${longDay(date)}. The closest planet to us then ${date < Date.now() ? "was" : "will be"} ${near.p.name}, ${kilometres(near.au)} away.`; return `Here is the solar system as it stands now. The closest planet to us is ${near.p.name}, ${kilometres(near.au)} away.`;
}
export const TOUR = Object.freeze(["sun", "mercury", "venus", "earth", "moon", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"]);
export const tourLine = (id, date) => { const b = bodyById(id); return id === "sun" ? `We start at the Sun. ${b.tell}` : `${start(the(b))}. ${b.tell}`; };
export const SIZES_LINE = "Here they are side by side at their true sizes, with the edge of the Sun on the left. Jupiter is about 11 Earths wide, and the Sun is about 10 Jupiters wide.";

const NAMES = "sun|mercury|venus|earth|moon|mars|jupiter|io|europa|ganymede|callisto|saturn|uranus|neptune|pluto";
/** Asked for by name alone. "Show me the Earth" is for the globe. */
const SHOWN = BODIES.filter(b => b.id !== "earth" && (b.kind === "planet" || b.kind === "star" || b.id === "moon" || b.id === "pluto")).map(b => b.id).join("|");
const MONTHS = "january|february|march|april|may|june|july|august|september|october|november|december".split("|");
/** Noon (UTC) of a day written as "July 20, 1969", "20 July 1969" or "1969-07-20", else null. */
export function dayFrom(text) {
  const said = String(text ?? "").toLowerCase().replace(/(\d)(?:st|nd|rd|th)\b/g, "$1").replace(/,/g, " ").replace(/ of /g, " ").replace(/\s+/g, " ").trim(), iso = /^(\d{4})-(\d\d?)-(\d\d?)$/.exec(said), us = /^([a-z]{3,9})\.? (\d\d?) (\d{4})$/.exec(said), eu = /^(\d\d?) ([a-z]{3,9})\.? (\d{4})$/.exec(said);
  const [year, name, day] = iso ? [iso[1], iso[2] - 1, iso[3]] : us ? [us[3], us[1], us[2]] : eu ? [eu[3], eu[2], eu[1]] : [], month = typeof name === "number" ? name : MONTHS.findIndex(m => name && m.startsWith(name)); if (year === undefined || month < 0) return null;
  const at = new Date(Date.UTC(year, month, day, 12)); return at.getUTCMonth() === month && at.getUTCDate() === Number(day) && at >= FIRST_DAY && at < LAST_DAY ? at : null;
}
/** { body, sizes } for "take me to Saturn", with `day` when one was named, else null. "Show me Saturn"
 * comes here, because whoever says it wants to see the planet, and in the Night sky it may be down.
 * "Where is Saturn", "Saturn tonight" and "in the sky" stay with the Night sky. */
export function parseSolarRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 120 || /[\n\r]/.test(raw)) return null;
  const text = raw.toLowerCase().replace(/[’]/g, "'").replace(/[?!.\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would|will) you )?(?:please )?/, "").replace(/ (?:please|now|right now|in 3d)$/, "");
  if (/^\/(?:solar|planets)$/.test(text) || /^(?:show(?: me)?|open|pull up|bring up|explore|see|tour|take me (?:to|through|around|on a tour of)|fly (?:me )?(?:through|around)|give me a tour of) (?:the |our |a )?(?:whole )?(?:3d )?(?:solar system|orrery)(?: tour| view)?$/.test(text) || /^(?:where are (?:all )?the planets|show me where the planets are)$/.test(text)) return { body: null, sizes: false };
  if (/^(?:compare|line up|show me) (?:the )?(?:sizes? of (?:all )?the planets|planets? sizes?|planets (?:by size|side by side))$/.test(text) || /^how big are (?:all )?the planets$/.test(text) || kept(`^(?:compare the sizes? of (?:the )?(?:${NAMES}) (?:and|with|to) (?:the )?(?:${NAMES})|how big is (?:the )?(?:${NAMES}) (?:compared (?:to|with)|next to) (?:the )?(?:${NAMES}))$`).test(text)) return { body: null, sizes: true };
  const then = /^(?:show me|where (?:are|were|will)|what did|open) (?:the )?(?:planets|solar system)(?: (?:stand|look like|be|stood))? (?:on|for|from) (.+)$/.exec(text), day = then && dayFrom(then[1]); if (day) return { body: null, sizes: false, day };
  if (/^(?:show me|let me see|let's see) (?:all )?(?:the |our )?planets$/.test(text)) return { body: null, sizes: false };
  const seen = kept(`^(?:(?:show me|let me see|let's see) (?:the )?(${SHOWN})|what does (?:the )?(?:planet )?(${SHOWN}) look like)$`).exec(text); if (seen) return { body: seen[1] ?? seen[2], sizes: false };
  const go = kept(`^(?:(?:take|fly|bring) me to|fly to|go to|travel to|visit|zoom (?:in )?(?:to|on)|let's (?:go to|visit|fly to)|\\/planets) (?:the )?(?:planet |moon )?(${NAMES})(?: planet)?$`).exec(text)?.[1] ?? kept(`^show me (?:(?:the )?planet (${NAMES})(?: up close)?|(?:the )?(${NAMES}) (?:up close|close up|from space|in the solar system))$`).exec(text)?.slice(1).find(Boolean) ?? (/^show me (?:the rings of saturn|saturn's rings)$/.test(text) ? "saturn" : null);
  return go ? { body: go, sizes: false } : null;
}
/** A name typed in the view. */
export function findBody(text) { const said = String(text ?? "").toLowerCase().replace(/[^a-z ]/g, "").replace(/^(?:the|planet) /, "").trim(); return said ? BODIES.find(b => b.id === said) ?? (said.length > 1 ? BODIES.find(b => b.id.startsWith(said)) : null) ?? null : null; }
export function solarAnswer(request, date) { return request.sizes ? SIZES_LINE : request.body ? tellOf(request.body, date) : overview(date, Boolean(request.day)); }
/** A star's direction, from right ascension and declination in degrees. */
export function starAt(ra, dec) { const a = ra * Math.PI / 180, d = dec * Math.PI / 180; return flat({ x: Math.cos(d) * Math.cos(a), y: Math.cos(d) * Math.sin(a), z: Math.sin(d), t: STILL }); }
const STILL = A.MakeTime(new Date(Date.UTC(2000, 0, 1, 12)));

// --- The model's two layouts. Real scale would leave every planet too small
// to see, so distances and sizes are squeezed; directions are never changed.
export const mapRadius = id => { const b = bodyById(id), r = id === "sun" ? 4.6 : 1.2 * (b.km / 6378) ** 0.45; return b.of === "jupiter" ? r * 0.6 : r; };
/** How far from the Sun on the map, for a distance in AU. */
export const reachOf = au => 20 * au ** 0.36;
/** The map's edge: a little past Pluto. */
export const MAP_EDGE = reachOf(41);
const JUPITER_AU = bodyById("jupiter").km / AU_KM;
export function mapPlace(id, date) {
  const b = bodyById(id), at = placeOf(id, date), far = Math.hypot(...at) || 1, reach = !b.of ? reachOf(far) : id === "moon" ? 2.7 : mapRadius("jupiter") * (0.9 + 0.62 * Math.sqrt(far / JUPITER_AU));
  const step = at.map(n => n / far * reach); return b.of ? mapPlace(b.of, date).map((n, k) => n + step[k]) : step;
}
/** Side by side at true relative size: { at, r } for each, Earth being 0.5. */
export const LINE = Object.freeze((() => {
  const r = id => bodyById(id).km / 6371 * 0.5, out = {}; let x = 0; out.sun = { at: [-r("sun"), 0, 0], r: r("sun") };
  for (const [id, gap, wing = 1] of [["mercury", 1.6], ["venus", 0.9], ["earth", 0.9], ["moon", 0.5], ["mars", 0.9], ["jupiter", 1.2], ["saturn", 0.8, 2.36], ["uranus", 0.8], ["neptune", 1.2], ["pluto", 1]]) { x += gap + r(id) * wing; out[id] = { at: [x, 0, 0], r: r(id) }; x += r(id) * wing; }
  out.end = x; return out;
})());
