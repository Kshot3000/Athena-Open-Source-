// WORLD-NAMES-1 browser proof, in the real page: a state, a landmark, a town in a state and a
// city whose name is shared each open a card for the right place. The sources are stand-ins in
// the shape Wikipedia and Open-Meteo sent on 2026-12-24.
// Usage: NODE_PATH=$(npm root -g) node tests/world-names-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const page1 = page => ({ text: JSON.stringify({ query: { pages: [page] } }) }), at = (lat, lon, dim) => [{ lat, lon, primary: true, globe: "earth", ...(dim ? { dim } : {}) }];
const ARTICLES = {
  "New York": { title: "New York", extract: "New York most commonly refers to:", pageprops: { disambiguation: "" } },
  "New York City": { title: "New York City", extract: "New York, often called New York City (NYC), is the most populous city in the United States.", coordinates: at(40.7127, -74.0061) },
  Texas: { title: "Texas", extract: "Texas ( TEK-səss, locally also  TEK-siz) is the most populous state in the South Central region of the United States.", coordinates: at(31, -99, "1000000") },
  "Eiffel Tower": { title: "Eiffel Tower", extract: "The Eiffel Tower (  EYE-fəl; French: Tour Eiffel [tuʁ ɛfɛl] ) is a lattice tower on the Champ de Mars in Paris, France.", coordinates: at(48.8582, 2.2945, "1000") },
  "Paris, Texas": { title: "Paris, Texas", extract: "Paris is a city and the county seat of Lamar County, Texas, United States.", coordinates: at(33.6625, -95.5477) },
};
const asked = [];
const native = (command, { id, name } = {}) => {
  if (command !== "world_feed") throw new Error("Not in this stand-in");
  if (id === "about" || id === "find") asked.push(`${id} ${name}`);
  if (id === "about") return page1(ARTICLES[name] ?? { title: name, missing: true });
  // What the town search really answers for these.
  if (id === "find") return { text: JSON.stringify({ results: /^Hidalgo/.test(name) ? [{ name: "Hidalgo", admin1: "Texas", latitude: 26.1, longitude: -98.26 }] : [] }) };
  if (id === "nearby") return { text: JSON.stringify({ query: { pages: [] } }) };
  if (id === "weather") return { text: JSON.stringify({ current: { temperature_2m: 8, weather_code: 0, wind_speed_10m: 5, relative_humidity_2m: 50 }, utc_offset_seconds: 0 }) };
  if (id === "quakes") return { text: JSON.stringify({ features: [{ id: "a", properties: { type: "earthquake", mag: 4.2, place: "10 km S of Volcano, Hawaii", time: Date.now() - 3_600_000, url: "https://earthquake.usgs.gov/a" }, geometry: { coordinates: [-155.2, 19.3, 5] } }] }), fetched_at: Date.now(), stale: false, note: "" };
  throw new Error("Not in this stand-in");
};
const app = await launch(process.argv[2] ?? "/tmp/world-names", { native, args: ["--disable-3d-apis"] });
try {
  for (const [size, options] of [["desktop", DESKTOP], ["phone", PHONE]]) {
    const { page, shot, errors } = await app.open(options, { storage: { "athena.world.sources.v6": "yes" } });
    const say = words => page.evaluate(words => { const box = document.querySelector("#prompt"); box.value = words; box.dispatchEvent(new Event("input", { bubbles: true })); document.querySelector("#composer").requestSubmit(); }, words);
    const card = async (words, title, text, not) => {
      asked.length = 0; await say(words);
      await page.waitForFunction(title => document.querySelector("#world [data-w=card-title]")?.textContent === title && /Wikipedia/.test(document.querySelector("#world [data-w=card-source]").textContent), title, { timeout: 15_000 }).catch(async error => { await shot(`${size}-wrong`); console.log(await page.evaluate(() => document.querySelector("#world").innerText.slice(0, 1500)), asked); throw error; });
      const all = await page.textContent("#world"); assert.match(all, text, words); if (not) assert.doesNotMatch(all, not, words);
      await shot(`${size}-${title.replace(/\W+/g, "-").toLowerCase()}`);
    };
    await card("show me Texas", "Texas, United States", /This is Texas\. Texas is the most populous state/, /TEK-/);
    assert.ok(!asked.some(each => each.startsWith("find")), "a state is never looked up among towns");
    await card("show me the Eiffel Tower", "Eiffel Tower, France", /This is the Eiffel Tower, France\./, /EYE-/);
    await card("fly me to New York", "New York, United States", /most populous city/, /refers to/);
    await card("fly me to Paris Texas", "Paris, Texas, United States", /county seat of Lamar County/);
    // The same names in a question about earthquakes: Hawaii was a village in Guatemala.
    await say("any earthquakes near Hawaii today?");
    await page.waitForFunction(() => /USGS lists one earthquake within 500 kilometres of Hawaii/.test(document.querySelector("#world [data-w=caption]").textContent), null, { timeout: 15_000 });
    // A town is seen from close by, so the close-ups are on.
    assert.equal(await page.$eval("#world [data-w=layer-imagery] input", box => box.checked), true);
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("Each name opens the place people mean.");
} finally { await app.close(); }
