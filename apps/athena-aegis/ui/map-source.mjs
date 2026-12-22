/**
 * OFFLINE-2: when the owner wants the maps on this device, how the native
 * answers are read, and how the map is drawn (colors and buildings).
 * Fetching, tiles and place search are native (src-tauri/src/maps.rs).
 */
const fold = text => String(text ?? "").toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").trim();

/** { action: "open"|"get"|"show"|"find", about, near } or null. `saved` says
 *  whether an area is on this device: only then is "nearest pharmacy" ours. */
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
  if (!saved) return null;
  hit = parts(`(?:where(?:'s| is| are) |find |show |show me |look for )(?:me )?the (?:nearest|closest) (.+?)(?: (?:to|near|by) (.+))?`) ?? parts(`(?:find|show me|look for|are there(?: any)?|is there an?) (?:an? |any |some |the )?(${PLACES})(?: (?:near|around|close to|by|next to) (.+))?`);
  return hit && !/\b(?:star|planet|galaxy|earthquake|hurricane|storm|volcano|satellite)\b/i.test(hit[0]) ? act("find", hit[0], /^(?:me|here|us|my location|where i am)$/i.test(hit[1]) ? "" : hit[1]) : null;
}
// Words the native search knows as kinds of place (KINDS in maps.rs).
const PLACES = "(?:coffee(?: shops?)?|cafes?|restaurants?|food|pharmac(?:y|ies)|drugstores?|hospitals?|doctors?|schools?|universit(?:y|ies)|librar(?:y|ies)|museums?|parks?|hotels?|gas stations?|fuel|supermarkets?|grocer(?:y|ies)(?: stores?)?|banks?|airports?|(?:train |subway |metro )?stations?|beach(?:es)?|bars?|post offices?)";

const near = (n, most) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= most;
const words = (value, most) => typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, most) : "";
export const readAreas = rows => (Array.isArray(rows) ? rows : []).filter(a => /^[a-z0-9-]{1,40}$/.test(a?.id ?? "") && words(a.name, 80) && near(a.lat, 90) && near(a.lon, 180)).map(a => Object.freeze({ id: a.id, name: words(a.name, 80), lat: a.lat, lon: a.lon, km: Number(a.km) || 10, bytes: Number(a.bytes) || 0, places: Number(a.places) || 0 }));
export const readPlaces = rows => (Array.isArray(rows) ? rows : []).filter(p => words(p?.name, 160) && near(p.lat, 90) && near(p.lon, 180)).map(p => Object.freeze({ name: words(p.name, 160), kind: words(p.kind, 40), lat: p.lat, lon: p.lon }));

export const readLights = rows => (Array.isArray(rows) ? rows : []).filter(p => Array.isArray(p) && near(p[0], 180) && near(p[1], 90)).map(p => [p[0], p[1]]);

/** "train_station" → "Train station". */
export const kindName = kind => { const own = { aerodrome: "airport", fuel: "gas station", locality: "place", neighbourhood: "neighborhood", minor_road: "street", major_road: "main road", highway: "highway", path: "path", rail: "railway", other: "place" }[kind] ?? kind.replace(/_/g, " "); return own ? own[0].toUpperCase() + own.slice(1) : "Place"; };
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
  return { version: 8, projection: { type: "globe" }, glyphs: `${home}fonts/{fontstack}/{range}.pbf`, sprite: `${home}sprites/dark`, layers,
    light: { anchor: "viewport", color: "#cfefff", intensity: .42, position: [1.3, 210, 34] },
    sky: { "sky-color": "#0b2c46", "horizon-color": "#2b7595", "fog-color": "#0c2438", "sky-horizon-blend": .7, "horizon-fog-blend": .6, "fog-ground-blend": .4, "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 7, 0] },
    sources: { map: { type: "vector", tiles: ["athena-map://{z}/{x}/{y}"], maxzoom: 15 }, towns: { type: "geojson", data: { type: "Feature", geometry: { type: "MultiPoint", coordinates: lights }, properties: {} } } } };
}
