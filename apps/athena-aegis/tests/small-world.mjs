// A small world for the proofs: a few quakes, storms, headlines and places, in the shapes of the real feeds.
const HOUR = 3_600_000;
export const WORLD_ON = { "athena.world.sources.v6": "allowed", "athena.now.place.v1": JSON.stringify({ name: "Chicago", region: "Illinois", country: "United States", code: "US", lat: 41.88, lon: -87.63, zone: "America/Chicago" }) };
export function smallWorld(now = Date.now()) {
  const asked = [], iso = hours => new Date(now - hours * HOUR).toISOString();
  const quake = (id, mag, place, lon, lat, hours, depth = 20, more = {}) => ({ id, properties: { mag, place, time: now - hours * HOUR, type: "earthquake", url: `https://earthquake.usgs.gov/${id}`, ...more }, geometry: { coordinates: [lon, lat, depth] } });
  const item = (title, n, says) => `<item><title>${title}</title><link>https://www.aljazeera.com/${n}</link><description>${says}</description><pubDate>${new Date(now - n * HOUR).toUTCString()}</pubDate></item>`;
  const places = { japan: ["Japan", 36, 138, 3000, "Japan is an island country in East Asia. About 123 million people live there. Its capital is Tokyo."], paris: ["Paris", 48.857, 2.352, 20, "Paris is the capital and largest city of France, with about two million people."],
    egypt: ["Egypt", 27, 30, 1500, "Egypt is a country in the northeast corner of Africa. Its capital is Cairo."], "eiffel tower": ["Eiffel Tower", 48.858, 2.294, 1, "The Eiffel Tower is a lattice tower in Paris, 330 metres high, finished in 1889."], italy: ["Italy", 42.8, 12.8, 1200, "Italy is a country in Southern Europe. Its capital is Rome."], tokyo: ["Tokyo", 35.69, 139.69, 90, "Tokyo is the capital of Japan, with about 14 million people."] };
  const near = [["Louvre", "museum", 800], ["Notre-Dame de Paris", "cathedral", 900], ["Paris", "capital city of France", 100]];
  const page = ([title, lat, lon, km, extract]) => JSON.stringify({ query: { pages: [{ title, extract, coordinates: [{ lat, lon, dim: km * 1000, globe: "earth" }] }] } });
  const iss = { OBJECT_NAME: "ISS (ZARYA)", OBJECT_ID: "1998-067A", EPOCH: new Date(now).toISOString().slice(0, 23), MEAN_MOTION: 15.49, ECCENTRICITY: 0.0006, INCLINATION: 51.63, RA_OF_ASC_NODE: 120, ARG_OF_PERICENTER: 80, MEAN_ANOMALY: 20, EPHEMERIS_TYPE: 0, CLASSIFICATION_TYPE: "U", NORAD_CAT_ID: 25544, ELEMENT_SET_NO: 999, REV_AT_EPOCH: 1000, BSTAR: 0.0001, MEAN_MOTION_DOT: 0.0001, MEAN_MOTION_DDOT: 0 };
  const feeds = {
    stations: () => `${Object.keys(iss).join()}\n${Object.values(iss).join()}\n`,
    quakes: () => ({ features: [quake("q1", 6.3, "82 km SSW of Kushiro, Japan", 144, 42.2, 5, 40), quake("q2", 5.1, "30 km E of Tonga", -174, -20, 11), quake("q3", 4.6, "12 km N of Ridgecrest, California", -117.7, 35.7, 30, 8), quake("q4", 2.9, "9 km W of Anchorage, Alaska", -150, 61.2, 2)] }),
    events: () => ({ events: [{ id: "e1", title: "Tropical Storm Lena", categories: [{ title: "Severe Storms" }], sources: [{ url: "https://www.nhc.noaa.gov/" }], geometry: [{ type: "Point", coordinates: [-60, 18], date: iso(3), magnitudeValue: 55, magnitudeUnit: "kts" }] }, { id: "e2", title: "Kilauea Volcano, Hawaii", categories: [{ title: "Volcanoes" }], sources: [], geometry: [{ type: "Point", coordinates: [-155.3, 19.4], date: iso(20) }] }, { id: "e3", title: "Pine Ridge Wildfire", categories: [{ title: "Wildfires" }], sources: [], geometry: [{ type: "Point", coordinates: [-120, 39], date: iso(9), magnitudeValue: 1200, magnitudeUnit: "acres" }] }] }),
    disasters: () => ({ features: [{ properties: { eventtype: "FL", eventid: 7, name: "Flood in Bangladesh", country: "Bangladesh", alertlevel: "Orange", fromdate: iso(40), todate: iso(1), severitydata: { severitytext: "" }, url: { report: "https://www.gdacs.org/7" } }, geometry: { type: "Point", coordinates: [90.4, 23.8] } }] }),
    "news-aljazeera": () => `<rss><channel>${[["Japan opens a new railway under the sea", "The line joins two islands. The first train left this morning."], ["Kenya plants a forest the size of a city", "Schools helped with the planting."], ["Brazil counts its trees from the air", "The count takes two years."]].map(([title, says], n) => item(title, n + 1, says)).join("")}</channel></rss>`,
    "news-bbc": () => `<rss><channel>${item("France votes on a new budget", 4, "The vote is expected tonight.")}</channel></rss>`, "news-un": () => "<rss><channel></channel></rss>",
    reports: () => ["RJTT", "LFPG", "HECA", "KORD", "EGLL", "YSSY"].map((icaoId, i) => ({ icaoId, lat: [35.55, 49, 30.1, 41.98, 51.47, -33.95][i], lon: [139.78, 2.55, 31.4, -87.9, -.46, 151.18][i], temp: [4, 6, 17, -3, 7, 26][i], wspd: 8, wdir: 200, cover: "FEW", obsTime: (now - HOUR / 2) / 1000 })),
    aircraft: ({ latitude: lat, longitude: lon }) => ({ now, ac: [["a00001", "TEST1", .2], ["a00002", "TEST2", 2]].map(([hex, flight, off]) => ({ hex, flight, t: "A320", lat: lat + off, lon, alt_baro: 31000, gs: 440, track: 90, seen_pos: 1, type: "adsb_icao", version: 2, nic: 8, nac_p: 9 })) }),
    aurora: () => ({ "Forecast Time": new Date(now).toISOString(), coordinates: [[212, 65, 42], [20, 70, 12]] }),
    advice: () => [["Mexico", 2, "Exercise Increased Caution"], ["Egypt", 2, "Exercise Increased Caution"], ["Mali", 4, "Do Not Travel"], ["Japan", 1, "Exercise Normal Precautions"]].map(([land, level, says]) => ({ Title: `${land} - Level ${level}: ${says}`, Summary: "<p>Because of crime.</p>", Updated: "2026-11-03T00:00:00" })),
    stability: () => [{}, [{ country: { value: "Mexico" }, date: "2024", value: 22 }, { country: { value: "Japan" }, date: "2024", value: 88 }]],
    weather: ({ longitude }) => ({ utc_offset_seconds: longitude > 100 ? 32400 : longitude > 20 ? 7200 : longitude > -20 ? 3600 : -21600, current: { temperature_2m: 12, weather_code: 2, wind_speed_10m: 10, relative_humidity_2m: 60 } }),
    about: ({ name }) => { const hit = places[String(name).toLowerCase()]; return hit ? page(hit) : JSON.stringify({ query: { pages: [{ title: name, missing: true }] } }); },
    nearby: ({ latitude }) => ({ query: { pages: Math.abs(latitude - 48.86) < 1 ? near.map(([title, description, dist]) => ({ title, description, extract: `${title} is a place in Paris.`, coordinates: [{ dist }] })) : [] } }),
    find: ({ name }) => ({ results: /fairbanks/i.test(name) ? [{ name: "Fairbanks", admin1: "Alaska", latitude: 64.84, longitude: -147.72, population: 32000 }] : [] }),
  };
  return { asked, native(command, args = {}) {
    if (command !== "world_feed" || !feeds[args.id]) throw new Error(`Not in this stand-in: ${command} ${args.id ?? ""}`);
    asked.push(args); const out = feeds[args.id](args); return { text: typeof out === "string" ? out : JSON.stringify(out), fetched_at: now, stale: false, note: "" };
  } };
}
