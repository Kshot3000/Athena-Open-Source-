// ATHENA-WORLD-1: turn the World view's feeds into plain, screened entities.
//
// Pure module: no DOM, no network, no globe. Every feed is untrusted text
// from the internet. A line that Aegis flags is dropped and counted, never
// shown, spoken or handed to the model.
//
// Feed choices and field reading follow Strategic OSINT Dashboard (MIT), and
// the aircraft accuracy rule follows God's Eye View (MIT). Notices are in
// THIRD_PARTY_NOTICES.md.
import { countryIn } from "./world-places.mjs";

export const LAYERS = Object.freeze([
  { id: "news", label: "World news", feeds: ["news-un", "news-bbc", "news-aljazeera"], color: "#dce8f0", hosts: "news.un.org, feeds.bbci.co.uk, aljazeera.com",
    note: "Placed at the centre of the first country each headline names.", refresh: 900, core: true },
  { id: "sports", label: "League games", feeds: [], scores: ["nfl", "epl", "ucl", "nba", "mlb", "nhl", "laliga", "mls", "wnba"], color: "#86e39a", hosts: "site.api.espn.com",
    note: "NFL, NBA, MLB, NHL, WNBA, MLS, Premier League, La Liga and Champions League, placed at the city of each stadium. Scores: ESPN.", refresh: 900, core: true },
  { id: "weather", label: "Weather", feeds: ["reports"], color: "#7cc4ff", hosts: "aviationweather.gov", note: "Measured now at airports in 71 cities, from NOAA's Aviation Weather Center.", refresh: 900, core: true },
  { id: "disasters", label: "Disaster alerts", feeds: ["disasters"], color: "#ff8a5c", hosts: "gdacs.org", note: "GDACS alerts from the UN and European Commission.", refresh: 900, core: true },
  { id: "quakes", label: "Earthquakes", feeds: ["quakes"], color: "#ffd166", hosts: "earthquake.usgs.gov", note: "Magnitude 2.5 and up, past 7 days, from USGS.", refresh: 300, core: true },
  { id: "events", label: "Fires, storms, volcanoes", feeds: ["events"], color: "#ff6b4a", hosts: "eonet.gsfc.nasa.gov", note: "Open natural events tracked by NASA EONET.", refresh: 1800, core: true },
  { id: "stations", label: "Space stations", feeds: ["stations"], color: "#c5a66b", hosts: "celestrak.org", note: "Positions computed from CelesTrak orbits.", refresh: 21600, core: true },
  { id: "aurora", label: "Aurora forecast", feeds: ["aurora"], color: "#4ade9b", hosts: "services.swpc.noaa.gov", note: "NOAA forecast for the next 30 to 90 minutes.", refresh: 600, core: true },
  { id: "imagery", label: "Satellite close-ups", feeds: [], color: "#8fc7a0", hosts: "tiles.maps.eox.at", note: "Zoom in to see the ground. Pictures from 2016 and 2017, not live.", refresh: 0, core: true },
  { id: "clouds", label: "Live clouds", feeds: [], color: "#eef4fa", hosts: "noaa-gmgsi-pds.s3.amazonaws.com", note: "What NOAA's weather satellites see, a new picture every hour.", refresh: 1800, core: true },
  { id: "wind", label: "Wind", feeds: [], color: "#5fd6ff", hosts: "noaa-gfs-bdp-pds.s3.amazonaws.com", note: "Wind ten metres up, from NOAA's GFS forecast. The streams show direction and relative strength, not true speed.", refresh: 3600 },
  { id: "jet", label: "Jet stream", feeds: [], color: "#ffc46b", hosts: "noaa-gfs-bdp-pds.s3.amazonaws.com", note: "Wind about ten kilometres up, from NOAA's GFS forecast.", refresh: 3600 },
  { id: "starlink", label: "Starlink shell", feeds: ["starlink"], color: "#62e5ff", hosts: "celestrak.org", note: "Every Starlink satellite, computed from CelesTrak orbits.", refresh: 21600 },
  { id: "military", label: "Military aircraft", feeds: ["military"], color: "#9fb8ff", hosts: "api.adsb.lol", note: "Aircraft broadcasting their position now. Data: adsb.lol, ODbL.", refresh: 60 },
  { id: "aircraft", label: "Aircraft in view", feeds: ["aircraft"], color: "#8fd3ff", hosts: "api.adsb.lol", note: "Within 250 nautical miles of the centre of your view, sent rounded to a whole degree. Data: adsb.lol, ODbL.", refresh: 30 },
  { id: "gps", label: "GPS trouble", feeds: ["aircraft", "military"], color: "#ff5c8a", hosts: "api.adsb.lol", note: "Areas where aircraft report poor GPS accuracy. Jamming is one possible cause, not proof.", refresh: 60 },
  { id: "hotspots", label: "Fires from space", feeds: ["hotspots"], color: "#ff7a2f", hosts: "firms.modaps.eosdis.nasa.gov", note: "Heat that NASA's Aqua and Terra satellites saw in the past day. Volcanoes and gas flares show too.", refresh: 3600 },
  { id: "safety", label: "Country safety", feeds: ["advice", "stability"], color: "#ff9142", hosts: "cadataapi.state.gov, api.worldbank.org", note: "Green, yellow, orange and red are levels 1 to 4 of the US State Department's travel advice. The World Bank's yearly stability score is on each country's card.", refresh: 21600 },
  { id: "cameras", label: "Street cameras", feeds: ["cameras-london", "cameras-finland", "cameras-la", "cameras-bay", "cameras-hongkong"], color: "#7df0c8", hosts: "api.tfl.gov.uk, s3-eu-west-1.amazonaws.com, tie.digitraffic.fi, weathercam.digitraffic.fi, cwwp2.dot.ca.gov, static.data.gov.hk, tdcctv.data.one.gov.hk",
    note: "Public traffic cameras in London, Finland, Los Angeles, San Francisco Bay and Hong Kong. No worldwide source is free.", refresh: 86400 },
  { id: "cables", label: "Undersea cables", feeds: [], file: "cables", color: "#4fd8ff", hosts: "", note: "Internet and phone cables mapped by OpenStreetMap volunteers, ODbL. Many of the world's cables are missing. Works offline.", refresh: 0 },
  { id: "pipelines", label: "Pipelines", feeds: [], file: "pipelines", color: "#ffd27a", hosts: "", note: "Gas and hydrogen pipelines of 150 km and more, from Global Energy Monitor, CC BY 4.0. Oil pipelines are missing. Works offline.", refresh: 0 },
  { id: "exploited", label: "Exploited software flaws", feeds: ["exploited"], color: "#c79bff", hosts: "cisa.gov", note: "Newest entries in the CISA list. They have no location, so they appear in the list only.", refresh: 21600 },
].map(layer => Object.freeze(layer)));
export const LAYER = Object.freeze(Object.fromEntries(LAYERS.map(layer => [layer.id, layer])));

/** The list is long, so it comes in parts. */
export const GROUPS = Object.freeze([
  ["Happening now", ["news", "sports", "weather", "disasters", "quakes", "events", "hotspots"]],
  ["In the sky", ["clouds", "wind", "jet", "aurora", "stations", "starlink", "aircraft", "military", "gps"]],
  ["On the ground", ["imagery", "safety", "cameras", "cables", "pipelines", "exploited"]],
]);

export const DAY = 86_400_000;
export const TIMELINE_DAYS = 7;

const finite = value => typeof value === "number" && Number.isFinite(value);
const number = value => (finite(value) ? value : typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)) ? Number(value) : null);
const onGlobe = (lat, lon) => finite(lat) && finite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…" };
const unescape = text => text.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]+));/gi, (all, dec, hex, name) => {
  const code = dec ? Number(dec) : hex ? parseInt(hex, 16) : 0;
  if (code) return code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : "";
  return ENTITIES[name.toLowerCase()] ?? all;
});
/** One plain line: no markup, control or invisible characters, bounded. */
export function clean(value, max = 200) {
  if (typeof value !== "string" && !finite(value)) return "";
  const text = unescape(unescape(String(value)).replace(/<[^>]*>/g, " "))
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\s]+/gu, " ").trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).replace(/[\uD800-\uDBFF]$/, "").replace(/\s+\S*$/, "")}…`;
}
/** An https page address, or "" for anything else. */
export function pageUrl(value) {
  try {
    const url = new URL(String(value));
    // Campaign tags say where a reader came from; the page opens without them.
    for (const key of [...url.searchParams.keys()]) if (/^(?:utm_|at_|traffic_source$)/.test(key)) url.searchParams.delete(key);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}
const when = value => {
  const ms = finite(value) ? value : Date.parse(String(value ?? ""));
  return Number.isFinite(ms) ? ms : null;
};
const parse = (text, name) => {
  try { return JSON.parse(text); } catch { throw new Error(`${name} sent something that is not a feed.`); }
};
const list = (value, name) => {
  if (!Array.isArray(value)) throw new Error(`${name} changed its feed, so it cannot be read.`);
  return value;
};

/** Drop whatever Aegis flags. `screen` returns findings; empty is clean. */
export function admit(entities, screen) {
  const kept = entities.filter(e => screen([e.title, ...e.facts].join("\n")).length === 0);
  return { entities: kept, withheld: entities.length - kept.length };
}

export function parseQuakes(text) {
  return list(parse(text, "USGS")?.features, "USGS").flatMap(f => {
    const p = f?.properties ?? {}, [lon, lat, depth] = f?.geometry?.coordinates ?? [];
    const mag = number(p.mag);
    if (!onGlobe(lat, lon) || mag === null || p.type !== "earthquake") return [];
    const place = clean(p.place, 120) || "an unnamed place";
    return [{
      id: `quakes:${clean(f.id, 40)}`, layer: "quakes", title: `Magnitude ${mag.toFixed(1)}, ${place}`, lat, lon, time: when(p.time),
      weight: Math.min(1, Math.max(0.1, (mag - 2) / 6)), mag, depth: finite(depth) ? depth : null, place,
      facts: [finite(depth) ? `${Math.round(depth)} km deep` : "Depth not reported", ...(p.tsunami === 1 ? ["USGS links tsunami information to this event"] : [])],
      source: "USGS", url: pageUrl(p.url),
    }];
  });
}

export function parseEvents(text) {
  return list(parse(text, "NASA EONET")?.events, "NASA EONET").flatMap(e => {
    const track = (Array.isArray(e?.geometry) ? e.geometry : [])
      .filter(g => g?.type === "Point" && onGlobe(g.coordinates?.[1], g.coordinates?.[0]) && when(g.date) !== null)
      .map(g => ({ time: when(g.date), lat: g.coordinates[1], lon: g.coordinates[0], size: number(g.magnitudeValue), unit: clean(g.magnitudeUnit, 12) }))
      .sort((a, b) => a.time - b.time);
    const last = track.at(-1), title = clean(e?.title, 140);
    if (!last || !title) return [];
    const kind = clean(e.categories?.[0]?.title, 40) || "Natural event";
    return [{
      id: `events:${clean(e.id, 40)}`, layer: "events", title, lat: last.lat, lon: last.lon, time: last.time, start: track[0].time, track, kind,
      weight: /volcano/i.test(kind) ? 0.7 : /storm/i.test(kind) ? 0.75 : 0.3,
      facts: [kind, ...(last.size !== null ? [`${last.size.toLocaleString("en-US")} ${last.unit}`.trim()] : [])],
      source: "NASA EONET", url: pageUrl(e.sources?.[0]?.url) || pageUrl(e.link),
    }];
  });
}

const HAZARD = { EQ: "Earthquake", TC: "Tropical cyclone", FL: "Flood", VO: "Volcano", DR: "Drought", WF: "Wildfire", TS: "Tsunami" };
const ALERT = { Red: 1, Orange: 0.8, Green: 0.35 };
export function parseDisasters(text) {
  const seen = new Set();
  return list(parse(text, "GDACS")?.features, "GDACS").flatMap(f => {
    const p = f?.properties ?? {}, [lon, lat] = f?.geometry?.type === "Point" ? f.geometry.coordinates ?? [] : [];
    const kind = HAZARD[p.eventtype], id = `disasters:${clean(p.eventtype, 4)}${clean(p.eventid, 20)}`;
    if (!kind || !onGlobe(lat, lon) || seen.has(id)) return [];
    seen.add(id);
    const alert = Object.hasOwn(ALERT, p.alertlevel) ? p.alertlevel : "Green";
    // GDACS times carry no zone; they are UTC.
    const utc = value => when(typeof value === "string" && !/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? `${value}Z` : value);
    // The feed leaves gaps in its lists: "Colombia, , Guyana".
    const places = value => clean(value, 120).replace(/,(?:\s*,)+/g, ",").replace(/^[\s,]+|[\s,]+$/g, "");
    const name = places(p.name) || kind, country = places(p.country), severity = clean(p.severitydata?.severitytext, 120);
    return [{
      id, layer: "disasters", title: name, lat, lon, time: utc(p.fromdate), end: utc(p.todate), kind, alert, country, weight: ALERT[alert],
      facts: [`${alert} alert`, kind, ...(country ? [country] : []), ...(severity ? [severity] : [])],
      source: "GDACS", url: pageUrl(p.url?.report) || pageUrl(p.url),
    }];
  });
}

const NEWSROOMS = { "news-un": "UN News", "news-bbc": "BBC News", "news-aljazeera": "Al Jazeera" };
const tag = (item, name) => {
  const hit = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i").exec(item);
  return hit ? hit[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1") : "";
};
/** RSS items, in the newsroom's own order. `centres` gives country positions. */
export function parseNews(text, feed, centres, now = Date.now()) {
  const source = NEWSROOMS[feed];
  if (!/<rss[\s>]/i.test(text)) throw new Error(`${source} sent something that is not a feed.`);
  return [...text.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].slice(0, 60).flatMap(([item], rank) => {
    const title = clean(tag(item, "title"), 180), summary = clean(tag(item, "description"), 320), time = when(tag(item, "pubDate").trim());
    if (!title || time === null || time > now + 3_600_000 || now - time > TIMELINE_DAYS * DAY) return [];
    const country = countryIn(title) ?? countryIn(summary), centre = country && centres.get(country);
    return [{
      id: `news:${feed}:${time}:${rank}`, layer: "news", title, summary: summary === title ? "" : summary, time, rank, country: country || null,
      lat: centre ? centre.lat : null, lon: centre ? centre.lon : null, span: centre?.span ?? null, weight: Math.max(0.4, 0.9 - rank * 0.03),
      facts: [...(summary && summary !== title ? [summary] : [])], source, url: pageUrl(clean(tag(item, "link"), 500)),
    }];
  });
}

/** CISA often repeats the maker in the product: "Acronis", "Acronis Backup". */
const product = v => {
  const maker = clean(v.vendorProject, 60), name = clean(v.product, 100);
  return name.toLowerCase().startsWith(maker.toLowerCase()) ? name : `${maker} ${name}`;
};
export function parseExploited(text) {
  return list(parse(text, "CISA")?.vulnerabilities, "CISA").flatMap(v => {
    const cve = /^CVE-\d{4}-\d{4,7}$/.test(v?.cveID) ? v.cveID : null, time = when(v?.dateAdded);
    if (!cve || time === null) return [];
    const ransom = v.knownRansomwareCampaignUse === "Known";
    return [{
      id: `exploited:${cve}`, layer: "exploited", title: `${cve}, ${product(v)}`, lat: null, lon: null, time,
      weight: ransom ? 0.9 : 0.6, facts: ["Being used in attacks", ...(ransom ? ["Used by ransomware groups"] : [])],
      source: "CISA", url: `https://nvd.nist.gov/vuln/detail/${cve}`,
    }];
  }).sort((a, b) => b.time - a.time).slice(0, 40);
}

/** CelesTrak CSV rows as objects, ready for satellite.js json2satrec. */
export function parseOrbits(text) {
  const [head, ...rows] = text.trim().split(/\r?\n/).map(line => line.split(","));
  if (!head?.includes("OBJECT_NAME") || !head.includes("MEAN_MOTION")) throw new Error("CelesTrak changed its feed, so it cannot be read.");
  return rows.filter(row => row.length === head.length).map(row => Object.fromEntries(head.map((key, i) => [key, row[i]])))
    .map(omm => ({ ...omm, OBJECT_NAME: clean(omm.OBJECT_NAME, 60) })).filter(omm => omm.OBJECT_NAME);
}

/** Aurora chance on a 1-degree grid: { observed, forecast, cells:[lon,lat,percent] }. */
export function parseAurora(text) {
  const raw = parse(text, "NOAA");
  const cells = list(raw?.coordinates, "NOAA").filter(c => Array.isArray(c) && finite(c[0]) && c[0] >= 0 && c[0] < 360 && finite(c[1]) && Math.abs(c[1]) <= 90 && finite(c[2]) && c[2] >= 5);
  return { forecast: when(raw["Forecast Time"]), cells: cells.map(c => [c[0], c[1], Math.min(100, c[2])]) };
}

/** A readsb-style snapshot from adsb.lol. */
export function parseAircraft(text, layer) {
  const raw = parse(text, "adsb.lol"), seen = new Set();
  const now = finite(raw?.now) ? (raw.now > 1e10 ? raw.now : raw.now * 1000) : null;
  return list(raw?.ac, "adsb.lol").flatMap(a => {
    const lat = number(a?.lat), lon = number(a?.lon), hex = /^~?[0-9a-f]{6}$/i.test(a?.hex) ? a.hex.toLowerCase() : null;
    const age = number(a?.seen_pos) ?? 0;
    if (!hex || !onGlobe(lat, lon) || age > 60 || seen.has(hex)) return [];
    seen.add(hex);
    const flight = clean(a.flight, 12), type = clean(a.t, 8), feet = a.alt_baro === "ground" ? 0 : number(a.alt_baro) ?? number(a.alt_geom), knots = number(a.gs);
    return [{
      id: `${layer}:${hex}`, layer, title: [flight || hex.toUpperCase(), type].filter(Boolean).join(", "), lat, lon, alt: (feet ?? 0) * 0.3048,
      heading: number(a.track), speed: knots === null ? null : knots * 0.514444, time: now === null ? null : now - age * 1000, weight: 0.3, accuracy: accuracyOf(a),
      facts: [feet === 0 ? "On the ground" : feet === null ? "Altitude not reported" : `${feet.toLocaleString("en-US")} ft`, ...(knots !== null ? [`${Math.round(knots)} knots`] : [])],
      source: "adsb.lol", url: "",
    }];
  });
}

/**
 * Does this aircraft report poor GPS accuracy? true, false, or null when it
 * did not report. Rule adapted from God's Eye View (MIT): NACp below 8, or
 * NIC below 7 unless NIC is unknown (0) and NACp is good.
 */
export function accuracyOf(a) {
  if (!["adsb_icao", "mlat"].includes(a?.type) || ![1, 2].includes(a?.version)) return null;
  if (finite(a.gpsOkBefore)) return true;
  if (!finite(a.nic) || !finite(a.nac_p) || a.alt_baro === "ground") return null;
  return a.nac_p < 8 || (a.nic < 7 && !(a.nic === 0 && a.nac_p >= 10));
}
/** 2-degree cells with GPSJam's published share: 100 * (bad - 1) / all. */
export function gpsCells(aircraft) {
  const cells = new Map();
  for (const a of new Map(aircraft.map(a => [a.id.split(":")[1], a])).values()) {
    if (typeof a.accuracy !== "boolean") continue;
    const south = Math.min(88, Math.floor(a.lat / 2) * 2), west = Math.min(178, Math.floor(a.lon / 2) * 2), key = `${south}:${west}`;
    const cell = cells.get(key) ?? { south, west, all: 0, bad: 0 };
    cell.all++; if (a.accuracy) cell.bad++;
    cells.set(key, cell);
  }
  return [...cells.values()].flatMap(c => {
    const share = 100 * Math.max(0, c.bad - 1) / c.all;
    if (c.all < 4 || share < 2) return [];
    return [{
      id: `gps:${c.south}:${c.west}`, layer: "gps", title: `${c.bad} of ${c.all} aircraft report poor GPS`, lat: c.south + 1, lon: c.west + 1, south: c.south, west: c.west,
      time: null, weight: share > 10 ? 0.9 : 0.6, high: share > 10, facts: ["Jamming is one possible cause, not proof. Faulty equipment reports the same way."], source: "adsb.lol", url: "",
    }];
  });
}

/** What was known at time `at`: future items hidden, moving events put back. */
export function atTime(entities, at) {
  return entities.flatMap(e => {
    if (e.track) {
      const past = e.track.filter(p => p.time <= at).at(-1);
      return past ? [{ ...e, lat: past.lat, lon: past.lon, time: past.time }] : [];
    }
    return e.time === null || e.time <= at ? [e] : [];
  });
}

export function ago(time, now = Date.now()) {
  if (time === null) return "time not reported";
  const minutes = Math.max(0, Math.round((now - time) / 60_000));
  if (minutes < 2) return "just now";
  if (minutes < 60) return `${minutes} minutes ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 36) return hours === 1 ? "an hour ago" : `${hours} hours ago`;
  return `${Math.round(hours / 24)} days ago`;
}
