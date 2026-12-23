/**
 * OFFLINE-2: when the owner wants the maps on this device, how the native
 * answers are read, and how the map is drawn (colors and buildings).
 * Fetching, tiles and place search are native (src-tauri/src/maps.rs).
 */
const fold = text => String(text ?? "").toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").trim();

/** { action: "open"|"get"|"show"|"find", about, near } or null. `saved` says
 *  whether an area is on this device: only then is "nearest pharmacy" ours.
 *  Directions are { action: "route", about: where to, near: where from, mode }. */
export function parseMapRequest(content, saved = false) {
  const raw = String(content ?? "").replace(/\s+/g, " ").trim(); if (!raw || raw.length > 200) return null;
  const plain = raw.replace(/[?.!\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would|will) you )?(?:please )?/i, "").replace(/ (?:please|for me)$/i, "").replace(/[’]/g, "'"), text = fold(plain);
  const is = pattern => new RegExp(`^(?:${pattern})$`).test(text), parts = pattern => new RegExp(`^(?:${pattern})$`, "i").exec(plain)?.slice(1).map(p => p?.trim() ?? "");
  const act = (action, about = "", near = "") => ({ action, about, near });
  if (is(`/maps?|(?:open|show me|show|go to|start) (?:(?:the|my|your) )?(?:offline maps?|street maps?|saved maps?|maps)`)) return act("open");
  if (is(`(?:download|get|save|install) (?:an? |some |the |my |more )?(?:offline |street )*maps?(?: (?:offline|for offline(?: use)?|to (?:this|my) (?:pc|phone|computer|device)))?`)) return act("get");
  let hit = parts(`(?:download|save|get|install|keep) (?:me )?(?:an? |the )?(?:offline |street )*maps? (?:of|for) (.+?)(?: (?:offline|for offline(?: use)?|(?:to|on) (?:this|my) (?:pc|phone|computer|device)))?`);
  if (hit && !/^(?:the )?(?:world|earth|mars|moon)$/i.test(hit[0])) return act("get", hit[0]);
  hit = parts(`(?:open|show me|show) (?:an? |the )?(?:offline |street )+map (?:of|for) (.+)`) ?? parts("(?:open|show me|show|find) (.+?) on (?:the|my|your) (?:offline |street |saved )+maps?") ?? parts("/maps? (.+)");
  if (hit) return act("show", hit[0]);
  const way = parseWay(plain, saved); if (way) return way;
  if (!saved) return null;
  hit = parts(`(?:where(?:'s| is| are) |find |show |show me |look for )(?:me )?the (?:nearest|closest) (.+?)(?: (?:to|near|by) (.+))?`) ?? parts(`(?:find|show me|look for|are there(?: any)?|is there an?) (?:an? |any |some |the )?(${PLACES})(?: (?:near|around|close to|by|next to) (.+))?`);
  return hit && !/\b(?:star|planet|galaxy|earthquake|hurricane|storm|volcano|satellite)\b/i.test(hit[0]) ? act("find", hit[0], /^(?:me|here|us|my location|where i am)$/i.test(hit[1]) ? "" : hit[1]) : null;
}
const HOW = [["walk", /\b(?:walk(?:ing)?|on foot)\b/i], ["bike", /\b(?:bike|biking|bicycle|cycl(?:e|ing))\b/i], ["drive", /\b(?:driv(?:e|ing)|by car|car)\b/i]];
const NOT_A_PLACE = /\b(?:earth|moon|sun|mars|venus|jupiter|saturn|planet|star|galaxy|beginner|expert|zero|scratch|point [a-z]|[a-z] to z|here to there|rags|start to finish)\b/i;
/** "directions from A to B", "directions to B", and, with a map on this
 *  device, "how long to walk from A to B". Without one that is a question for her. */
function parseWay(plain, saved) {
  const lead = "(?:give me |get me |show me |show |find |i need |what are |what is )?(?:the |a )?", how = "(?:walking |driving |cycling |biking |bike )?", sure = `${lead}${how}(?:directions?|route)(?: on foot| by bike| by bicycle| by car)?`;
  const soft = `${lead}(?:best |fastest |shortest |quickest )?way|how (?:do|can|would|should) (?:i|we) (?:get|go|walk|drive|cycle|bike)|how (?:long|far)(?: is it| does it take| would it take| will it take)? (?:to |by )?(?:walk|drive|cycle|bike|foot|car|get|go)|(?:walk|drive|cycle|bike)`, by = "(?: (on foot|walking|by bike|by bicycle|cycling|by car|driving))?";
  const both = new RegExp(`^(${sure}|${soft}) from (.+?) to (.+?)${by}$`, "i").exec(plain), one = both ? null : new RegExp(`^(${sure}) to (.+?)${by}$`, "i").exec(plain);
  const hit = both ?? one; if (!hit || !saved && !new RegExp(`^(?:${sure})$`, "i").test(hit[1])) return null;
  const [from, to] = both ? [both[2].trim(), both[3].trim()] : ["", one[2].trim()];
  if (NOT_A_PLACE.test(`${from} ${to}`) || /^(?:do|make|be|use|say|cook|write|learn|get|the top|success)\b/i.test(to)) return null;
  const mode = HOW.find(([, word]) => word.test(`${hit[1]} ${hit.at(-1) ?? ""}`))?.[0] ?? "";
  return { action: "route", about: to.replace(/^the /i, "").replace(/^(?:nearest|closest) /i, ""), near: /^(?:me|here|my location|where i am|my place)$/i.test(from) ? "" : from.replace(/^the /i, ""), mode };
}
// Words the native search knows as kinds of place (KINDS in map_near.rs).
const PLACES = "(?:coffee(?: shops?)?|cafes?|restaurants?|food|pharmac(?:y|ies)|drugstores?|hospitals?|doctors?|dentists?|schools?|universit(?:y|ies)|librar(?:y|ies)|museums?|parks?|playgrounds?|hotels?|gas stations?|fuel|charging stations?|parking(?: lots?| garages?)?|supermarkets?|grocer(?:y|ies)(?: stores?)?|baker(?:y|ies)|banks?|atms?|airports?|(?:train |subway |metro )?stations?|bus stops?|beach(?:es)?|bars?|pubs?|post offices?|toilets?|restrooms?|bathrooms?|drinking water|cinemas?|gyms?|police(?: stations?)?)";

const near = (n, most) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= most;
const words = (value, most) => typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, most) : "";
export const readAreas = rows => (Array.isArray(rows) ? rows : []).filter(a => /^[a-z0-9-]{1,40}$/.test(a?.id ?? "") && words(a.name, 80) && near(a.lat, 90) && near(a.lon, 180)).map(a => Object.freeze({ id: a.id, name: words(a.name, 80), lat: a.lat, lon: a.lon, km: Number(a.km) || 10, bytes: Number(a.bytes) || 0, places: Number(a.places) || 0 }));
/** A place with no name of its own, such as a bench or a toilet, is called by its kind. */
export const readPlaces = rows => (Array.isArray(rows) ? rows : []).filter(p => (words(p?.name, 160) || words(p?.kind, 40)) && near(p.lat, 90) && near(p.lon, 180)).map(p => Object.freeze({ name: words(p.name, 160) || kindName(words(p.kind, 40)), kind: words(p.kind, 40), lat: p.lat, lon: p.lon, ...words(p.name, 160) ? {} : { unnamed: true } }));

const TURNS = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest", "straight", "slight left", "slight right", "left", "right", "sharp left", "sharp right", "back"], ONS = ["street", "path", "steps", "cycle", "square", "service", "ramp"];
/** A way as the native side worked it out, or null when it is not one. */
export function readRoute(way) {
  const line = (Array.isArray(way?.line) ? way.line : []).filter(p => Array.isArray(p) && near(p[0], 180) && near(p[1], 90)).map(p => [p[0], p[1]]);
  if (line.length < 2 || !(way.meters >= 0) || !(way.seconds >= 0) || !Array.isArray(way.steps)) return null;
  const steps = way.steps.filter(s => TURNS.includes(s?.turn) && ONS.includes(s.on) && s.meters >= 0 && Number.isInteger(s.at) && s.at >= 0 && s.at < line.length).map(s => Object.freeze({ turn: s.turn, name: words(s.name, 160), on: s.on, meters: s.meters, at: s.at, along: words(s.along, 160) }));
  return Object.freeze({ meters: way.meters, seconds: way.seconds, line, steps });
}
/** The streets within reach: five shares of the time, each a list of short lines. */
export const readReach = bands => (Array.isArray(bands) ? bands : []).slice(0, 5).map(band => (Array.isArray(band) ? band : []).filter(l => Array.isArray(l) && near(l[0], 180) && near(l[1], 90) && near(l[2], 180) && near(l[3], 90)).map(l => [[l[0], l[1]], [l[2], l[3]]]));

const ONTO = { straight: "Continue onto {}", left: "Turn left onto {}", right: "Turn right onto {}", "slight left": "Keep left onto {}", "slight right": "Keep right onto {}", "sharp left": "Turn sharp left onto {}", "sharp right": "Turn sharp right onto {}", back: "Turn around onto {}" };
const WAYS = { street: "the street", path: "the path", steps: "the steps", cycle: "the cycle path", square: "the square", service: "the service road", ramp: "the ramp" };
// On a real PC three lines in a row read "onto the path". Already on a way with no name, a turn onto the same kind of way is only a turn.
const TURN = { straight: "Continue straight", left: "Turn left", right: "Turn right", "slight left": "Keep left", "slight right": "Keep right", "sharp left": "Turn sharp left", "sharp right": "Turn sharp right", back: "Turn around" };
/** "Turn left onto Main Street". The first step says which way to set off. `before` is the step ahead of this one. */
export function stepWords(step, before = null) {
  if (!step.name && before && !before.name && before.on === step.on && TURN[step.turn]) return TURN[step.turn];
  const name = step.name || WAYS[step.on]; return ONTO[step.turn] ? ONTO[step.turn].replace("{}", name) : `Head ${step.turn} on ${name}`;
}
/** A pavement has no name, so it is told by the street it runs beside. */
export const stepAlong = step => step.along && !step.name ? `Along ${step.along}` : "";
/** "32 min", "1 h 5 min". */
export function timeText(seconds) { const minutes = Math.max(1, Math.round(seconds / 60)); return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`; }

export const readLights = rows => (Array.isArray(rows) ? rows : []).filter(p => Array.isArray(p) && near(p[0], 180) && near(p[1], 90)).map(p => [p[0], p[1]]);

/** "train_station" → "Train station". */
export const kindName = kind => { const own = { __proto__: null, aerodrome: "airport", fuel: "gas station", atm: "ATM", address: "address", address_near: "nearest house number on this street", toilets: "toilet", doctors: "doctor", books: "bookshop", doityourself: "DIY store", hardware: "hardware store", convenience: "convenience store", grocery: "grocery store", pastry: "pastry shop", halt: "train stop", fitness_centre: "gym", sports_centre: "sports center", theatre: "theater", locality: "place", neighbourhood: "neighborhood", minor_road: "street", major_road: "main road", highway: "highway", path: "path", rail: "railway", other: "place" }[kind] ?? kind.replace(/_/g, " "); return own ? own[0].toUpperCase() + own.slice(1) : "Place"; };
export const areaId = (name, lat, lon, km) => `${name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 20) || "area"}-${Math.round((lat + 90) * 100)}-${Math.round((lon + 180) * 100)}-${km}`;
/** Straight-line kilometres. */
export function apart(a, b) { const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(h))); }
export function farText(km, miles) { if (miles) { const mi = km / 1.609344; return mi < .1 ? `${Math.round(mi * 528) * 10} ft` : `${mi < 10 ? mi.toFixed(1) : Math.round(mi)} mi`; } return km < 1 ? `${Math.round(km * 100) * 10} m` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`; }

// Her night: deep sea, glass blocks, and golden main roads.
const NIGHT = {
  background: "#040b16", earth: "#0a1826", water: "#0b3450", park_a: "#0f2f31", park_b: "#103634", wood_a: "#0e2c2d", wood_b: "#0f3231", scrub_a: "#0e2a2c", scrub_b: "#0f2e2e", hospital: "#2a2130", industrial: "#0d1c2b", school: "#152637", pedestrian: "#12273a", glacier: "#1d3a4c", sand: "#1f2a30", beach: "#2a3132", aerodrome: "#10202f", runway: "#25425a", zoo: "#10302f", military: "#13202c", pier: "#16293a", buildings: "#143b56",
  highway: "#e2b968", highway_casing_early: "#0a1826", highway_casing_late: "#0a1826", major: "#6f8fa3", major_casing_early: "#0a1826", major_casing_late: "#0a1826", link: "#a98f5c", link_casing: "#0a1826", minor_a: "#2f5268", minor_b: "#274558", minor_casing: "#0a1826", minor_service: "#1e3748", minor_service_casing: "#0a1826", other: "#1f3a4c", railway: "#3b5a70", boundaries: "#c5a66b",
  bridges_highway: "#e2b968", bridges_highway_casing: "#0a1826", bridges_major: "#6f8fa3", bridges_major_casing: "#0a1826", bridges_link: "#a98f5c", bridges_link_casing: "#0a1826", bridges_minor: "#2f5268", bridges_minor_casing: "#0a1826", bridges_other: "#1f3a4c", bridges_other_casing: "#0a1826",
  tunnel_highway: "#6b5b3b", tunnel_highway_casing: "#0a1826", tunnel_major: "#33485a", tunnel_major_casing: "#0a1826", tunnel_link: "#54492f", tunnel_link_casing: "#0a1826", tunnel_minor: "#1d3443", tunnel_minor_casing: "#0a1826", tunnel_other: "#182d3b", tunnel_other_casing: "#0a1826",
  roads_label_minor: "#a9c6d8", roads_label_minor_halo: "#071321", roads_label_major: "#e6f1f8", roads_label_major_halo: "#071321", ocean_label: "#7fc4de", subplace_label: "#a9d4e6", subplace_label_halo: "#071321", city_label: "#f6e8c8", city_label_halo: "#071321", state_label: "#8fb0c2", state_label_halo: "#071321", country_label: "#e9cd8d", address_label: "#7f9cad", address_label_halo: "#071321",
  pois: { blue: "#8fd0f0", green: "#7ccaa6", lapis: "#8fbdf0", pink: "#f0d9a6", red: "#f2b8a6", slategray: "#b3c6d3", tangerine: "#efc48a", turquoise: "#7fdbe6" },
  landcover: { barren: "#15242b", farmland: "#0f2529", forest: "#0c2b2c", glacier: "#24485c", grassland: "#0e282c", scrub: "#11272a", urban_area: "#1b3140" },
};

/** The whole style. `kit` is the basemaps module; every file comes with the app. */
export function mapStyle(kit, home, lights = []) {
  const layers = kit.layers("map", { ...kit.namedFlavor("dark"), ...NIGHT }, { lang: "en" }).map(layer => {
    const text = JSON.stringify(layer).replaceAll("Noto Sans Italic", "Noto Sans Regular").replaceAll("Noto Sans Devanagari Regular v1", "Noto Sans Regular"); return JSON.parse(text);
  }).filter(layer => layer.id !== "buildings" && layer.id !== "address_label");
  const height = ["coalesce", ["get", "height"], 6], up = ["interpolate", ["linear"], ["zoom"], 13.4, 0, 14.6, height];
  layers.splice(layers.findIndex(l => l.type === "symbol"), 0, { id: "buildings", type: "fill-extrusion", source: "map", "source-layer": "buildings", minzoom: 13, filter: ["in", ["get", "kind"], ["literal", ["building", "building_part"]]],
    paint: { "fill-extrusion-color": ["interpolate", ["linear"], height, 0, "#14384f", 40, "#1d5877", 120, "#3a92b4", 300, "#9fdcee"], "fill-extrusion-height": up, "fill-extrusion-base": ["interpolate", ["linear"], ["zoom"], 13.4, 0, 14.6, ["coalesce", ["get", "min_height"], 0]], "fill-extrusion-opacity": .82, "fill-extrusion-vertical-gradient": true } });
  // From far away, towns are the lights of the night side.
  const size = grow => ["interpolate", ["linear"], ["zoom"], 0, 1.1 * grow, 6, 3.4 * grow];
  layers.splice(layers.findIndex(l => l.type === "symbol"), 0, ...[["town-glow", 4.2, 1, .34], ["town-light", 1, .35, .95]].map(([id, grow, blur, glow]) => ({ id, type: "circle", source: "towns", maxzoom: 9, paint: { "circle-radius": size(grow), "circle-blur": blur, "circle-color": "#ffdf9e", "circle-opacity": ["interpolate", ["linear"], ["zoom"], 6, glow, 9, 0], "circle-pitch-alignment": "map" } })));
  // The way: a gold line in a soft light. What is within reach: lines that cool with the minutes.
  const round = { "line-cap": "round", "line-join": "round" }, wide = (thin, thick) => ["interpolate", ["linear"], ["zoom"], 10, thin, 17, thick];
  layers.splice(layers.findIndex(l => l.type === "symbol"), 0,
    { id: "reach", type: "line", source: "reach", layout: round, paint: { "line-color": ["interpolate", ["linear"], ["get", "band"], 0, "#fff3d6", 2, "#f0d9a6", 4, "#62e5ff"], "line-width": wide(1.2, 5), "line-opacity": ["interpolate", ["linear"], ["get", "band"], 0, .95, 4, .6] } },
    { id: "way-glow", type: "line", source: "way", layout: round, paint: { "line-color": "#62e5ff", "line-width": wide(9, 26), "line-blur": 12, "line-opacity": .5 } },
    { id: "way-edge", type: "line", source: "way", layout: round, paint: { "line-color": "#04101e", "line-width": wide(5.5, 11) } },
    { id: "way", type: "line", source: "way", layout: round, paint: { "line-color": "#f6e3b4", "line-width": wide(3.2, 7) } });
  const none = { type: "geojson", data: { type: "FeatureCollection", features: [] } };
  return { version: 8, projection: { type: "globe" }, glyphs: `${home}fonts/{fontstack}/{range}.pbf`, sprite: `${home}sprites/dark`, layers,
    light: { anchor: "viewport", color: "#cfefff", intensity: .42, position: [1.3, 210, 34] },
    sky: { "sky-color": "#0b2c46", "horizon-color": "#2b7595", "fog-color": "#0c2438", "sky-horizon-blend": .7, "horizon-fog-blend": .6, "fog-ground-blend": .4, "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 7, 0] },
    sources: { map: { type: "vector", tiles: ["athena-map://{z}/{x}/{y}"], maxzoom: 15 }, way: none, reach: none, towns: { type: "geojson", data: { type: "Feature", geometry: { type: "MultiPoint", coordinates: lights }, properties: {} } } } };
}
