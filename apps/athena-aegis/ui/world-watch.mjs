// WORLD-WATCH-1: fires seen from space, how safe each country is, street
// cameras, and the bars that show when things happened this week.
//
// Pure module: no DOM, no network. Every feed is untrusted text; the page
// screens what comes out of here like every other layer.
import { DAY, TIMELINE_DAYS, clean } from "./world-feeds.mjs";
import { countryCalled, spokenCountry } from "./world-places.mjs";

const finite = Number.isFinite;
const parse = (text, name) => { try { return JSON.parse(text); } catch { throw new Error(`${name} sent something that is not a feed.`); } };
const list = (value, name) => { if (!Array.isArray(value)) throw new Error(`${name} changed its feed, so it cannot be read.`); return value; };
const onGlobe = (lat, lon) => finite(lat) && finite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0);

// ── Fires ────────────────────────────────────────────────────────────
/** NASA's MODIS hot spots of the past day. One fire is many spots, so those
 *  within a quarter of a degree are one mark. */
export function parseHotspots(text) {
  const [head, ...rows] = text.trim().split(/\r?\n/).map(line => line.split(","));
  const at = Object.fromEntries((head ?? []).map((name, i) => [name, i]));
  if (["latitude", "longitude", "acq_date", "acq_time", "confidence", "frp"].some(name => at[name] === undefined)) throw new Error("NASA changed its feed, so it cannot be read.");
  const cells = new Map();
  for (const row of rows) {
    const lat = Number(row[at.latitude] || NaN), lon = Number(row[at.longitude] || NaN), power = Number(row[at.frp]), hhmm = String(row[at.acq_time]).padStart(4, "0");
    const time = Date.parse(`${row[at.acq_date]}T${hhmm.slice(0, 2)}:${hhmm.slice(2)}:00Z`);
    // Under half sure is often a hot roof or the sun on water.
    if (!onGlobe(lat, lon) || !finite(power) || !finite(time) || Number(row[at.confidence]) < 50) continue;
    const key = `${Math.floor(lat * 4)}:${Math.floor(lon * 4)}`, cell = cells.get(key) ?? { spots: 0, power: 0, best: -1, first: time, time };
    cell.spots++; cell.power += power; cell.time = Math.max(cell.time, time); cell.first = Math.min(cell.first, time);
    if (power > cell.best) Object.assign(cell, { best: power, lat, lon });
    cells.set(key, cell);
  }
  return [...cells.values()].map(c => ({
    id: `hotspots:${c.lat}:${c.lon}`, layer: "hotspots", title: c.spots === 1 ? "One hot spot seen from space" : `${c.spots} hot spots seen from space`,
    lat: c.lat, lon: c.lon, time: c.time, first: c.first, power: Math.round(c.power), weight: Math.min(0.6, 0.1 + Math.log10(1 + c.power) / 7),
    facts: [`Giving off ${Math.max(1, Math.round(c.power)).toLocaleString("en-US")} megawatts of heat`, "Mostly fires. Volcanoes, gas flares and hot factories look the same."],
    source: "NASA FIRMS", url: "",
  })).sort((a, b) => b.power - a.power);
}

// ── How safe a country is ───────────────────────────────────────────
export const LEVELS = Object.freeze({ 1: "#46c78e", 2: "#f0cf55", 3: "#ff9142", 4: "#f0473f" });
// Names in the two lists that the map writes in another way.
const CALLED = { __proto__: null,
  "the kyrgyz republic": "Kyrgyzstan", "kyrgyz republic": "Kyrgyzstan", "são tomé and príncipe": "São Tomé and Principe", "republic of congo": "Congo", "gaza": "Palestine", "the west bank": "Palestine", "naoero": "Nauru", "virgin islands (u.s.)": "U.S. Virgin Is.", "cote d ivoire": "Côte d'Ivoire", "cote d'ivoire": "Côte d'Ivoire", "burma (myanmar)": "Myanmar", "mainland china": "China", "north korea (democratic people's republic of korea)": "North Korea",
  "korea, dem. people's rep.": "North Korea", "korea, rep.": "South Korea", "egypt, arab rep.": "Egypt", "iran, islamic rep.": "Iran", "russian federation": "Russia", "yemen, rep.": "Yemen", "venezuela, rb": "Venezuela", "venezuela, r.b. de": "Venezuela", "congo, dem. rep.": "Dem. Rep. Congo", "congo, rep.": "Congo",
  "republic of the congo": "Congo", "gambia, the": "Gambia", "the bahamas": "Bahamas", "bahamas, the": "Bahamas", "slovak republic": "Slovakia", "hong kong sar, china": "Hong Kong", "macao sar, china": "Macao", "macau": "Macao", "lao pdr": "Laos", "syrian arab republic": "Syria", "turkiye": "Turkey",
  "viet nam": "Vietnam", "somalia, fed. rep.": "Somalia", "west bank and gaza": "Palestine", "israel, the west bank and gaza": "Israel", "taiwan, china": "Taiwan", "puerto rico (us)": "Puerto Rico", "st. lucia": "Saint Lucia", "brunei darussalam": "Brunei", "micronesia, fed. sts.": "Micronesia",
  "federated states of micronesia": "Micronesia", "st. kitts and nevis": "St. Kitts and Nevis", "saint kitts and nevis": "St. Kitts and Nevis", "st. vincent and the grenadines": "St. Vin. and Gren.", "saint vincent and the grenadines": "St. Vin. and Gren.", "antigua and barbuda": "Antigua and Barb.", "sao tome and principe": "São Tomé and Principe",
  "solomon islands": "Solomon Is.", "marshall islands": "Marshall Is.", "cook islands": "Cook Is.", "cayman islands": "Cayman Is.", "british virgin islands": "British Virgin Is.", "turks and caicos islands": "Turks and Caicos Is.", "equatorial guinea": "Eq. Guinea", "french polynesia": "Fr. Polynesia", "curacao": "Curaçao", "kingdom of denmark": "Denmark",
};
/** The map's own name for a country as either list writes it, or null. */
export function mapName(name, known) {
  const plain = clean(name, 90).replace(/’/g, "'"), low = plain.toLowerCase().replace(/\s+/g, " ").replace(/\b(?:travel advisory|see summaries)\b/g, "").trim();
  return CALLED[low] ?? countryCalled(plain) ?? (known.has(plain) ? plain : [...known.keys()].find(own => spokenCountry(own).replace(/^the /, "").toLowerCase() === low.replace(/^the /, "")) ?? null);
}
/** The State Department's advice for each country. */
export function parseAdvice(text, known) {
  const best = new Map();
  for (const item of list(parse(text, "The State Department"), "The State Department")) {
    const hit = /^(.{2,90}?)\s*[-–]\s*Level ([1-4]):?\s*(.{3,60})$/.exec(clean(item?.Title, 160)), updated = Date.parse(item?.Updated ?? item?.Published ?? "");
    const country = hit && mapName(hit[1], known);
    // Gaza and the West Bank are one place on this map: the stricter advice counts.
    if (!country || best.get(country)?.level >= Number(hit[2])) continue;
    // The first sentences say why; the rest is rules for diplomats.
    const why = clean(String(item.Summary ?? "").replace(/<\/?(?:b|i|em|strong|span|a)\b[^>]*>/gi, "").split(/<\/p>\s*<(?!p)|<h\d/i)[0].replace(/<[^>]*>/g, " ").replace(/\bRead (?:the )?(?:entire|full|complete) Travel Advisory\.?/gi, " "), 260).replace(/ ([.,])/g, "$1");
    const told = why.split(/(?<=\.) /), dont = told.findIndex(s => /^Do not travel to /i.test(s));
    // "Do not travel to Libya for any reason." right after saying so with the causes.
    const once = told.filter((s, i) => i <= dont || dont < 0 || !/^Do not travel to [^.]{2,60} for any reason\.$/i.test(s)).join(" ");
    best.set(country, { level: Number(hit[2]), says: hit[3].toLowerCase(), updated: finite(updated) ? updated : null, why: once });
  }
  if (!best.size) throw new Error("The State Department changed its feed, so it cannot be read.");
  return best;
}
/** The World Bank's political stability score, 0 to 100, newest and five years before. */
export function parseStability(text, known) {
  const years = new Map();
  for (const row of list(parse(text, "The World Bank")?.[1], "The World Bank")) {
    const country = mapName(row?.country?.value, known), year = Number(row?.date), score = row?.value;
    if (!country || !finite(year) || !finite(score)) continue;
    if (!years.has(country)) years.set(country, new Map());
    years.get(country).set(year, score);
  }
  return new Map([...years].map(([country, scores]) => {
    const year = Math.max(...scores.keys()), before = [...scores.keys()].filter(y => y <= year - 5).sort((a, b) => b - a)[0] ?? null;
    return [country, { year, score: Math.round(scores.get(year)), before, was: before === null ? null : Math.round(scores.get(before)) }];
  }));
}
export function trendOf({ score, was, before }) {
  if (was === null) return "";
  const by = score - was;
  return Math.abs(by) < 3 ? `about the same as in ${before}` : `${by > 0 ? "up" : "down"} ${Math.abs(by)} since ${before}`;
}
const dated = time => new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" }).format(time);
/** One entry for each country that either list knows. */
export function safety(advice, stability, centres) {
  return [...new Set([...advice?.keys() ?? [], ...stability?.keys() ?? []])].flatMap(country => {
    const centre = centres.get(country), a = advice?.get(country), s = stability?.get(country);
    if (!centre) return [];
    const name = spokenCountry(country).replace(/^the /, "");
    return [{
      id: `safety:${country}`, layer: "safety", country, title: name[0].toUpperCase() + name.slice(1), lat: centre.lat, lon: centre.lon, time: null, level: a?.level ?? null, score: s?.score ?? null, weight: a ? a.level / 10 : 0.1,
      facts: [
        ...(a ? [`US travel advice: level ${a.level} of 4, ${a.says}`, ...(a.why ? [a.why] : []), ...(a.updated ? [`Advice last changed ${dated(a.updated)}`] : [])] : []),
        ...(s ? [`Political stability ${s.score} of 100 in ${s.year}${trendOf(s) ? `, ${trendOf(s)}` : ""}`] : []),
      ],
      source: [a && "US State Department", s && "World Bank, CC BY 4.0"].filter(Boolean).join("; "), url: "",
    }];
  });
}
/** What she says about one country. */
export function safetyScript(e) {
  if (!e) return "";
  const [first, ...rest] = e.facts.filter(fact => !/^Advice last changed/.test(fact));
  return `${spokenCountry(e.country).replace(/^the/, "The")}. ${[first, ...rest].map(f => (/[.!?…]$/.test(f) ? f : `${f}.`)).join(" ")}`;
}

// ── Street cameras ──────────────────────────────────────────────────
// `feed` is the list, `site` the name the native side knows the pictures by.
export const CAMERAS = Object.freeze([
  { id: "london", feed: "cameras-london", place: "London", source: "Powered by TfL Open Data", lat: 51.507, lon: -0.12, height: 60_000 },
  { id: "finland", feed: "cameras-finland", place: "Finland", source: "Fintraffic / digitraffic.fi, CC BY 4.0", lat: 62.9, lon: 26, height: 700_000 },
  { id: "la", feed: "cameras-la", place: "Los Angeles", source: "Caltrans", lat: 34.05, lon: -118.25, height: 130_000 },
  { id: "bay", feed: "cameras-bay", place: "San Francisco Bay", source: "Caltrans", lat: 37.75, lon: -122.3, height: 130_000 },
  { id: "hongkong", feed: "cameras-hongkong", place: "Hong Kong", source: "Transport Department, data.gov.hk", lat: 22.35, lon: 114.13, height: 60_000 },
].map(Object.freeze));
const tag = (text, name) => clean(new RegExp(`<${name}>([^<]*)</${name}>`).exec(text)?.[1] ?? "", 160);
const READ = {
  london: text => list(parse(text, "TfL"), "TfL").map(p => ({ key: String(p?.id ?? "").replace(/^JamCams_/, ""), name: p?.commonName, lat: p?.lat, lon: p?.lon,
    off: (Array.isArray(p?.additionalProperties) ? p.additionalProperties : []).some(a => a?.key === "available" && a.value === "false") })),
  finland: text => list(parse(text, "Digitraffic")?.features, "Digitraffic").map(f => {
    const view = f?.properties?.presets?.find?.(v => v?.inCollection), [lon, lat] = f?.geometry?.coordinates ?? [];
    // "vt1_Espoo_Hirvisuo": the road, then where on it.
    return { key: view?.id ?? "", name: String(f?.properties?.name ?? "").replace(/^(?:vt|kt|st|yt)(\d+)_/, "Road $1, ").replace(/_/g, " "), lat, lon, off: f?.properties?.collectionStatus !== "GATHERING" };
  }),
  la: text => caltrans(text), bay: text => caltrans(text),
  hongkong: text => {
    if (!/<image-list/.test(text)) throw new Error("Hong Kong's list changed, so it cannot be read.");
    return [...text.matchAll(/<image>[\s\S]*?<\/image>/g)].map(([item]) => ({ key: tag(item, "key"), name: tag(item, "description").replace(/\s*\[[A-Z0-9]+\]$/, ""), lat: Number(tag(item, "latitude") || NaN), lon: Number(tag(item, "longitude") || NaN) }));
  },
};
const caltrans = text => list(parse(text, "Caltrans")?.data, "Caltrans").map(({ cctv: c } = {}) => ({
  key: /\/data\/(d\d{1,2}\/cctv\/image\/[a-z0-9]+)\/[a-z0-9]+\.jpg$/.exec(c?.imageData?.static?.currentImageURL ?? "")?.[1].replace("/cctv/image/", "/") ?? "",
  name: String(c?.location?.locationName ?? "").replace(/^[^:]{1,12}: /, "").replace(/^\(\d+\) /, ""), lat: Number(c?.location?.latitude || NaN), lon: Number(c?.location?.longitude || NaN), off: c?.inService !== "true",
}));
/** Must match what the native side accepts (world_feeds.rs, camera_url). */
export const CAMERA_KEY = { london: /^\d{5}\.\d{5}$/, finland: /^C\d{7}$/, la: /^d7\/[a-z0-9]{1,60}$/, bay: /^d4\/[a-z0-9]{1,60}$/, hongkong: /^[A-Z0-9]{3,10}$/ };
export function parseCameras(text, id) {
  const site = CAMERAS.find(c => c.id === id);
  return READ[id](text).flatMap(({ key, name, lat, lon, off }) => {
    const title = clean(name, 90);
    if (off || !CAMERA_KEY[id].test(key) || !onGlobe(lat, lon) || !title) return [];
    return [{ id: `cameras:${id}:${key}`, layer: "cameras", site: id, key, title, lat, lon, time: null, weight: 0.12, facts: [`Street camera, ${site.place}`], source: site.source, url: "" }];
  });
}
/** From space thousands of cameras are a few blots: one mark for each place. */
export function cameraPlaces(items) {
  return CAMERAS.flatMap(site => {
    const count = items.filter(e => e.site === site.id).length;
    return count ? [{ id: `cameras:@${site.id}`, layer: "cameras", site: site.id, title: `${site.place}: ${count.toLocaleString("en-US")} street cameras`, lat: site.lat, lon: site.lon, height: site.height, time: null, weight: 0.75,
      facts: ["Press one of the marks to look through it"], source: site.source, url: "" }] : [];
  });
}
export const cameraPlace = name => {
  const low = String(name ?? "").toLowerCase().replace(/^the /, "").trim();
  return CAMERAS.find(c => c.place.toLowerCase() === low) ?? (/^(?:l\.?a\.?|california|southern california)$/.test(low) ? CAMERAS[2] : /^(?:san francisco|sf|bay area|san francisco bay area|oakland|san jose)$/.test(low) ? CAMERAS[3] : /^(?:uk|england|united kingdom|britain)$/.test(low) ? CAMERAS[0] : /^helsinki$/.test(low) ? CAMERAS[1] : null);
};

// ── When things happened ────────────────────────────────────────────
export const BARS = TIMELINE_DAYS * 8;
const COUNTS = { news: () => true, quakes: e => e.mag >= 4, disasters: () => true, events: e => e.start === undefined || e.start === e.time || /storm|volcano/i.test(e.kind) };
/** How much began in each three hours of the past week, by layer. */
export function bars(groups, now = Date.now()) {
  const from = now - TIMELINE_DAYS * DAY, step = DAY / 8, all = Array.from({ length: BARS }, () => ({ total: 0, parts: {} }));
  for (const [layer, items] of Object.entries(groups)) for (const e of items) {
    const time = layer === "events" ? e.start ?? e.time : e.time;
    if (!COUNTS[layer]?.(e) || !finite(time) || time < from || time > now) continue;
    const bar = all[Math.min(BARS - 1, Math.floor((time - from) / step))];
    bar.total++; bar.parts[layer] = (bar.parts[layer] ?? 0) + 1;
  }
  return all;
}
