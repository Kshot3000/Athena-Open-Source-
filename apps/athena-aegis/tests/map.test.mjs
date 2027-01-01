import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { MAP_HERE_KEY, apart, areaId, farText, kindName, mapGaps, mapStyle, mapUrgent, parseMapRequest, placeThing, placeThings, placeWord, placesIn, readAreas, readHere, readLights, readPlaces, readReach, readRoute, stepAlong, stepWords, timeText } from "../ui/map-source.mjs";
import { makeTranslator } from "../ui/language.mjs";
import * as kit from "../ui/vendor/streets/basemaps.mjs";
import { lookUpAsk } from "../ui/look-up.mjs";
import { parseWorldRequest } from "../ui/world-brief.mjs";
import { plainView } from "../ui/everyday-asks.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("asking for a map opens, gets or searches the right one", () => {
  for (const [text, action, about = "", near = "", saved = false] of [["open maps", "open"], ["show me my offline maps", "open"], ["/map", "open"], ["download maps", "get"], ["Athena, can you download a map of Chicago?", "get", "Chicago"],
    ["save a map of New York for offline use", "get", "New York"], ["download the offline map for Paris to my phone", "get", "Paris"], ["show me a street map of Boston", "show", "Boston"], ["find Millennium Park on my offline map", "show", "Millennium Park"], ["/map Navy Pier", "show", "Navy Pier"],
    ["where is the nearest pharmacy?", "find", "pharmacy", "", true], ["find coffee near Millennium Park", "find", "coffee", "Millennium Park", true], ["find a gas station near me", "find", "gas station", "", true], ["where's the closest hospital to Navy Pier", "find", "hospital", "Navy Pier", true]])
    assert.deepEqual(parseMapRequest(plainView(text), saved), { action, about, near }, text);
  for (const text of ["who made the first map", "draw a mind map", "download a map of the world", "show me Paris on the map", "show me Mars", "find coffee near Millennium Park", "", "x".repeat(300)]) assert.equal(parseMapRequest(text), null, text);
  for (const text of ["where is the nearest star", "where is the closest earthquake to Tokyo", "find my notes", "what is the closest planet"]) assert.equal(parseMapRequest(text, true), null, text);
});

// NEAR-ME-1: asked with or without a map on the device. Her model has none and made places up.
test("places near me are understood the way people ask for them", () => {
  for (const [text, about, more = {}] of [["restaurants near me", "restaurant"], ["coffee shops near me", "coffee"], ["nearest gas station", "gas station"], ["closest hospital to me", "hospital"], ["where's the nearest pharmacy that's open now?", "pharmacy", { hours: true }], ["pharmacy near me open now", "pharmacy", { hours: true }],
    ["best pizza near me", "pizza", { rated: true }], ["Any good Thai food around here?", "thai", { rated: true }], ["good mexican restaurants near me", "mexican restaurants", { rated: true }], ["where can I eat around here", "food"], ["where can i get gas near me", "gas station"], ["what restaurants are near me", "restaurant"], ["is there a Starbucks near me", "starbucks"], ["closest Walmart", "walmart"],
    ["how far is the nearest hospital", "hospital"], ["things to do near me", "sight"], ["near me, any parks?", "park"], ["I need a bathroom nearby", "toilet"], ["i'm looking for a vet near my house", "vet"], ["urgent care near me", "urgent care"], ["where can I park near here", "parking"], ["find a gas station near me", "gas station"], ["mechanic near me please", "mechanic"],
    ["farmacia cerca de mí", "farmacia"], ["restaurants près de moi", "restaurants"], ["wo ist die nächste Tankstelle?", "tankstelle"], ["ristoranti vicino a me", "ristoranti"], ["farmácia perto de mim", "farmácia"]])
    for (const saved of [false, true]) assert.deepEqual(parseMapRequest(plainView(text), saved), saved && ["find a gas station near me"].includes(text) ? { action: "find", about, near: "" } : { action: "find", about, near: "", ...more }, text);
  for (const [text, about, mode = ""] of [["how do I get to the airport", "airport"], ["take me to the nearest hospital", "hospital"], ["how long does it take to walk to the nearest park", "park", "walk"], ["how do I get to 233 S Wacker Dr by bike", "233 s wacker dr", "bike"]]) assert.deepEqual(parseMapRequest(plainView(text)), { action: "route", about, near: "", mode }, text);
  for (const text of ["planes near me", "earthquakes near me", "events near me", "jobs near me", "houses for sale near me", "news near me", "what's playing near me", "gas prices near me", "nearest whole number to 4.6", "how do I get to sleep", "how do I get to 100 followers", "how do I get to 10000 steps", "how do I get to Chicago", "who is near me", "near me", "nearest", "I want pizza", "pizza dough recipe", "is it safe near me"]) assert.equal(parseMapRequest(plainView(text)), null, text);
});

// MAP-TALK-1
test("a place somebody is after is looked for around them, also without \"near me\"", () => {
  for (const [text, about] of [["find me a gas station", "gas station"], ["Find a coffee shop please", "coffee"], ["I need gas", "gas station"], ["I need a bathroom", "toilet"], ["where can I eat?", "food"], ["find me somewhere to eat", "food"], ["where can we park", "parking"], ["where can I get a haircut", "hairdresser"], ["I'm looking for a mechanic", "mechanic"], ["find me a pizza place", "pizza"], ["where can I buy flowers", "florist"]]) assert.deepEqual(parseMapRequest(plainView(text)), { action: "find", about, near: "" }, text);
  for (const text of ["find me some chicken", "I need a haircut", "I need coffee", "I need a doctor", "find the library", "find me a hotel", "find a recipe", "where can I find my photos", "I need to go to the bank", "I need food", "I need a break", "find my car", "find a target", "I need the er"]) assert.equal(parseMapRequest(plainView(text)), null, text);
});
test("places in a town: from its map when that is here, else a web search", () => {
  for (const [text, about, near] of [["best pizza in new york", "pizza", "new york"], ["restaurants in Naperville", "restaurant", "Naperville"], ["find a hotel in miami", "hotel", "miami"], ["where can I eat in austin?", "food", "austin"], ["things to do in Paris this weekend", "sight", "Paris"], ["where should we stay in Tokyo", "hotel", "Tokyo"]]) {
    const hit = placesIn(text); assert.deepEqual([hit?.about, hit?.near], [about, near], text); assert.equal(parseMapRequest(text, true, null, ["Denver"]), null, text); assert.equal(lookUpAsk(text)?.kind, "places", text);
  }
  for (const text of ["chicken in the oven", "jobs in denver", "parks in trouble", "schools in our town", "bars in my area", "flowers in spring", "gym in the morning", "food in the fridge", "best time to visit museums in rome", "banks in monopoly", "turkey in the oven", "restaurants near me", "coffee in the morning"]) { assert.equal(placesIn(text), null, text); assert.equal(lookUpAsk(text), null, text); }
  assert.deepEqual(parseMapRequest("best tacos in denver", true, null, ["Chicago", "Denver"]), { action: "find", about: "tacos", near: "Denver", rated: true }); assert.deepEqual(parseMapRequest("Show me a map of Denver", true, null, ["Denver"]), { action: "show", about: "Denver", near: "" });
});
test("a map of a place that is not kept here is the globe", () => {
  for (const text of ["show me a map of Denver", "map of Paris", "can you pull up a map of Japan"]) { assert.equal(parseMapRequest(plainView(text)), null); assert.match(parseWorldRequest(plainView(text))?.text ?? "", /^fly me to /, text); }
  assert.deepEqual(parseWorldRequest("show me a map of the world"), { action: "open" });
  for (const text of ["draw a map of my garden", "map of the human genome", "make a map of the story", "show me a map of my route"]) assert.equal(parseWorldRequest(plainView(text)), null, text);
});

test("the way to the place she just showed", () => {
  const found = { name: "CVS Pharmacy" };
  for (const [text, mode = ""] of [["how do I get there?"], ["directions there"], ["take me there"], ["how long does it take to walk there", "walk"], ["give me walking directions there", "walk"]]) {
    assert.deepEqual(parseMapRequest(text, true, found), { action: "route", about: "CVS Pharmacy", near: "", mode, there: true }, text); assert.equal(parseMapRequest(text, true), null, text);
  }
  assert.equal(parseMapRequest("get it", true, found), null); assert.equal(parseMapRequest("how do I do it", true, found), null);
});

test("the spot near me counts from, and what a map does not know", () => {
  assert.deepEqual(readHere({ name: " 12 Main Street ", lat: 1, lon: 2, area: "Town", more: 1 }), { name: "12 Main Street", lat: 1, lon: 2, area: "Town" }); assert.deepEqual(readHere({ name: "Denver", lat: 1, lon: 2, town: true }), { name: "Denver", lat: 1, lon: 2, town: true });
  for (const bad of [null, {}, { name: "", lat: 1, lon: 2 }, { name: "x", lat: 91, lon: 2 }, { name: "x", lat: "1", lon: 2 }]) assert.equal(readHere(bad), null);
  assert.match(mapUrgent("hospital"), /call your emergency number/); assert.ok(mapUrgent("krankenhaus") && mapUrgent("urgent care")); assert.equal(mapUrgent("pharmacy"), "");
  assert.equal(mapGaps(), ""); assert.match(mapGaps({ hours: true }), /no opening hours/); assert.match(mapGaps({ rated: true }), /closest ones, not the best/); assert.match(mapGaps({ hours: true, rated: true }), /hours and no ratings/);
  assert.match(read("../ui/privacy.mjs"), new RegExp(`"${MAP_HERE_KEY}"`), "named in Privacy, and deleted with the rest");
  // Every word the parser hands on is one the native search knows, except names of shops.
  const native = read("../src-tauri/src/map_near.rs"), names = native.slice(native.indexOf("const KINDS"), native.indexOf("const TABLES"));
  for (const said of ["restaurants", "food", "fast food", "gas", "ev charger", "parking", "drug store", "er", "urgent care", "doctors", "vets", "groceries", "corner store", "liquor stores", "cash machines", "mailbox", "restrooms", "water fountain", "motels", "sights", "swimming pool", "dog parks", "golf course", "bowling", "movie theaters", "gyms", "pubs", "daycare", "colleges", "metro station", "bus stops", "car rental", "mechanics", "car wash", "bike shop", "police", "haircut", "nail salon", "laundromats", "book stores", "hardware stores", "pet stores", "florists", "malls", "clothing stores", "shoe stores", "electronics stores", "phone stores", "toy stores", "eye doctors"]) {
    const word = placeWord(said); assert.ok(word, said); assert.match(names, new RegExp(`[" ]${word.replaceAll(" ", "_")}[" ]`), `${said}: ${word}`);
  }
});

test("what the native side returns is read strictly", () => {
  assert.deepEqual(readAreas([{ id: "chicago-1", name: " Chicago ", lat: 41, lon: -87, km: 15, bytes: 5, places: 2 }, { id: "../x", name: "x", lat: 1, lon: 1 }, { id: "a", name: "a", lat: 400, lon: 1 }, null]), [{ id: "chicago-1", name: "Chicago", lat: 41, lon: -87, km: 15, bytes: 5, places: 2 }]);
  assert.deepEqual(readPlaces([{ name: "A", kind: "cafe", lat: 1, lon: 2, rank: 1 }, { name: "", lat: 1, lon: 2 }, { name: "B", lat: "1", lon: 2 }]), [{ name: "A", kind: "cafe", lat: 1, lon: 2 }]); assert.deepEqual(readPlaces(null), []);
  assert.deepEqual(readLights([[1, 2], [200, 1], ["1", 2], null]), [[1, 2]]);
});

test("names, distances and ids read well", () => {
  assert.equal(kindName("train_station"), "Train station"); assert.equal(kindName("fuel"), "Gas station"); assert.equal(kindName(""), "Place");
  assert.ok(Math.abs(apart({ lat: 41.88, lon: -87.63 }, { lat: 40.71, lon: -74.01 }) - 1144) < 5); assert.equal(farText(.2, false), "200 m"); assert.equal(farText(3.21, false), "3.2 km"); assert.equal(farText(3.219, true), "2.0 mi"); assert.equal(farText(.1, true), "330 ft");
  for (const id of [areaId("São Paulo", -23.55, -46.63, 15), areaId("東京", 35.68, 139.69, 40), areaId("A very long name for a small town indeed", 1, 1, 5)]) assert.match(id, /^[a-z0-9-]{1,40}$/);
});

test("the style draws only from files that come with the app", () => {
  const style = mapStyle(kit, "http://localhost/vendor/streets/", [[1, 2]]), text = JSON.stringify(style);
  assert.deepEqual([...new Set(text.match(/https?:\/\/[^/"]+/g))], ["http://localhost"]);
  const fonts = new Set(style.layers.flatMap(l => JSON.stringify(l.layout?.["text-font"] ?? "").match(/Noto Sans [A-Za-z ]+/g) ?? [])); assert.ok(fonts.size > 1);
  for (const font of fonts) for (const range of ["0-255", "256-511", "1024-1279"]) assert.ok(existsSync(new URL(`../ui/vendor/streets/fonts/${font}/${range}.pbf`, import.meta.url)), `${font} ${range}`);
  for (const file of ["dark.json", "dark.png", "dark@2x.json", "dark@2x.png", "LICENSE.txt"]) assert.ok(existsSync(new URL(`../ui/vendor/streets/sprites/${file}`, import.meta.url)), file);
  assert.equal(style.layers.filter(l => l.id === "buildings").length, 1); assert.equal(style.layers.find(l => l.id === "buildings").type, "fill-extrusion");
  assert.equal(new Set(style.layers.map(l => l.id)).size, style.layers.length);
});

test("nothing downloads by itself, and only the listed host is asked", () => {
  const view = read("../ui/map-view.mjs"), native = read("../src-tauri/src/maps.rs"); assert.equal(view.match(/"map_download"/g).length, 1); assert.match(view, /ui\.go\.addEventListener\("click", \(\) => void download\(\)\)/);
  assert.doesNotMatch(view, /fetch\(|localStorage|innerHTML/); assert.match(native, /went_online::leaving\(&url\)\?;\s+let mut ask = self\.client\.get/);
  assert.match(read("../ui/privacy.mjs"), new RegExp(`"${new URL(native.match(/WORLD: &str = "([^"]+)"/)[1]).host}"`)); assert.match(read("../ui/index.html"), /streets-credit">© OpenStreetMap contributors/);
  const app = read("../ui/app.js"), at = app.indexOf("parseMapRequest(asked"); assert.ok(at > 0 && at < app.indexOf("parseWorldRequest(asked)"));
  assert.doesNotMatch(read("../src-tauri/src/profiles.rs").match(/CHILD_MAY[\s\S]*?\];/)[0], /map_/);
});

// MAP-2: the way from one place to another, house numbers, and what is within reach.
test("asking for directions gives both ends and how one travels", () => {
  for (const [text, about, near = "", mode = "", saved = false] of [["directions from Navy Pier to Wrigley Field", "Wrigley Field", "Navy Pier"], ["Athena, can you give me directions from here to the Field Museum please", "Field Museum"],
    ["walking directions to the Art Institute", "Art Institute", "", "walk"], ["give me the route from 233 S Wacker Dr to 1060 W Addison St by car", "1060 W Addison St", "233 S Wacker Dr", "drive"], ["bike route from the station to the lake", "lake", "station", "bike"],
    ["directions to the nearest pharmacy", "pharmacy"], ["how do I get from the Loop to Lincoln Park by bike?", "Lincoln Park", "Loop", "bike", true], ["how long to walk from Union Station to Millennium Park", "Millennium Park", "Union Station", "walk", true],
    ["how long does it take to drive from Heidelberg to Mannheim", "Mannheim", "Heidelberg", "drive", true], ["show me the way from the castle to the old bridge on foot", "old bridge", "castle", "walk", true]])
    assert.deepEqual(parseMapRequest(plainView(text), saved), { action: "route", about, near, mode }, text);
  // PC test, round 8: said in this order she did not know it for directions, and her model made up a route.
  for (const [text, about, near, mode] of [["directions on foot from Navy Pier to Wrigley Field", "Wrigley Field", "Navy Pier", "walk"], ["Give me directions by car to the Art Institute", "Art Institute", "", "drive"],
    ["show me the route by bike from the Loop to Lincoln Park", "Lincoln Park", "Loop", "bike"]])
    assert.deepEqual(parseMapRequest(plainView(text), false), { action: "route", about, near, mode }, text);
  // With no map here, "how long from A to B" is a question for her, and so is all of this.
  for (const text of ["how long does it take to drive from Boston to New York", "how do I get from the Loop to Lincoln Park"]) assert.equal(parseMapRequest(text, false), null, text);
  for (const text of ["how far is it from the earth to the moon", "how do i get from beginner to expert", "directions to make pancakes", "what is the best way to learn piano", "how do I get to sleep faster", "walk me through it from start to finish", "how do I get from zero to one"]) assert.equal(parseMapRequest(text, true), null, text);
});

test("a way and what is within reach are read strictly", () => {
  const line = [[-87.62, 41.88], [-87.62, 41.87], [-87.61, 41.87]], step = { turn: "south", name: "Main Street", on: "street", meters: 1100, at: 0 };
  const way = readRoute({ mode: "walk", meters: 1900, seconds: 1425, line: [...line, [400, 1], "x"], steps: [step, { turn: "left", name: "", on: "path", meters: 800, at: 1, along: "Lake Street" }, { turn: "up", name: "x", on: "street", meters: 1, at: 0 }, { turn: "left", name: "x", on: "street", meters: 1, at: 9 }, null] });
  assert.deepEqual(way, { meters: 1900, seconds: 1425, line, steps: [{ ...step, along: "" }, { turn: "left", name: "", on: "path", meters: 800, at: 1, along: "Lake Street" }] });
  for (const bad of [null, {}, { meters: 1, seconds: 1, line: [[1, 2]], steps: [] }, { meters: -1, seconds: 1, line, steps: [] }, { meters: 1, seconds: 1, line, steps: "x" }]) assert.equal(readRoute(bad), null);
  assert.deepEqual(readReach([[[1, 2, 3, 4], [1, 2, 3], [1, 2, 3, 400]], "x", [], [], [], [[9, 9, 9, 9]]]), [[[[1, 2], [3, 4]]], [], [], [], []]); assert.deepEqual(readReach(null), []);
  // A place with no name of its own is called by its kind.
  assert.deepEqual(readPlaces([{ name: "", kind: "toilets", lat: 1, lon: 2 }]), [{ name: "Toilet", kind: "toilets", lat: 1, lon: 2, unnamed: true }]);
  assert.equal(kindName("atm"), "ATM"); assert.equal(kindName("address"), "Address"); assert.equal(kindName("constructor"), "Constructor");
});

test("every turn is said in words, in all five languages", async () => {
  assert.equal(stepWords({ turn: "north", name: "Main Street", on: "street" }), "Head north on Main Street"); assert.equal(stepWords({ turn: "left", name: "", on: "steps" }), "Turn left onto the steps"); assert.equal(stepWords({ turn: "slight right", name: "Oak Avenue", on: "street" }), "Keep right onto Oak Avenue");
  // Found on a real PC: three lines in a row read "onto the path". On a way with no name, a turn onto the same kind is only a turn.
  const path = { turn: "left", name: "", on: "path" };
  assert.equal(stepWords(path, { turn: "north", name: "", on: "path" }), "Turn left"); assert.equal(stepWords({ ...path, turn: "straight" }, path), "Continue straight"); assert.equal(stepWords({ ...path, turn: "slight right" }, path), "Keep right");
  assert.equal(stepWords(path, { turn: "north", name: "Main Street", on: "street" }), "Turn left onto the path", "coming from a street it says where onto"); assert.equal(stepWords(path, { turn: "left", name: "", on: "steps" }), "Turn left onto the path"); assert.equal(stepWords({ ...path, name: "Lake Trail" }, path), "Turn left onto Lake Trail"); assert.equal(stepWords({ turn: "north", name: "", on: "path" }, null), "Head north on the path");
  assert.equal(read("../ui/map-view.mjs").split("stepWords(step, all[at - 1])").length, 3, "the list and what is read aloud say the same");
  assert.equal(stepAlong({ name: "", along: "Lake Street" }), "Along Lake Street"); assert.equal(stepAlong({ name: "Main Street", along: "Lake Street" }), ""); assert.equal(stepAlong({ name: "" }), "");
  assert.equal(timeText(20), "1 min"); assert.equal(timeText(1425), "24 min"); assert.equal(timeText(3900), "1 h 5 min"); assert.equal(timeText(7200), "2 h");
  const source = read("../ui/map-source.mjs"), turns = JSON.parse(source.match(/const TURNS = (\[[^\]]+\])/)[1]), ons = JSON.parse(source.match(/, ONS = (\[[^\]]+\])/)[1]);
  // The same words the native side uses.
  const native = read("../src-tauri/src/map_route.rs"); for (const word of [...turns, ...ons]) assert.match(native, new RegExp(`"${word}"`), word);
  for (const code of ["de", "es", "fr", "it", "pt"]) {
    const say = makeTranslator(Object.values(await import(`../ui/lang/${code}.mjs`))[0]);
    for (const turn of turns.slice(8)) { const english = stepWords({ turn, name: "", on: "path" }, { turn: "left", name: "", on: "path" }), said = say(english); assert.ok(!/path/.test(english) && said && said !== english, `${code}: ${english}`); assert.doesNotMatch(said, /\b(?:the|onto|Turn|Keep|Continue|straight|left|right|around)\b/, `${code}: ${said}`); }
    for (const turn of turns) for (const on of ons) for (const name of ["", "Xyz 9"]) {
      const english = stepWords({ turn, name, on }), said = say(english); assert.ok(said && said !== english, `${code}: ${english}`);
      assert.doesNotMatch(said.replace("Xyz 9", ""), /\b(?:the|onto|Head|Turn|Keep|Continue|north|south|east|west)\b/, `${code}: ${said}`);
    }
    // A place in the list says what it is and how far, in her language.
    for (const kind of ["cafe", "pharmacy", "toilets", "fuel", "bus_stop", "supermarket", "atm"]) { const row = `${kindName(kind)} · 200 m away`, said = say(row); assert.ok(said && !/away/.test(said) && !said.startsWith(`${kindName(kind)} ·`) || /^(?:ATM|Café)/.test(said) && !/away/.test(said), `${code}: ${row} became ${said}`); }
    for (const text of ["Along Xyz 9", "You arrive at Xyz 9.", "On foot from A to B it is 2 km, about 24 min.", "By bike from A to B it is 2 km, about 8 min.", "By car from A to B it is 2 km, about 4 min.", "There is no street near the start on the maps here.", "I found no way between these two.", "Part of it may lie outside the maps on this device."]) assert.ok(say(text) && say(text) !== text, `${code}: ${text}`);
  }
});

test("MAP-3D-1: every kind of place has its thing, and the city glows only where it may", () => {
  for (const file of placeThings()) assert.ok(existsSync(new URL(`../ui/assets/${file}.webp`, import.meta.url)), file);
  assert.match(placeThing("cafe"), /remind-break/); assert.match(placeThing("something new"), /pin/); assert.match(placeThing(""), /pin/);
  const ids = (...more) => mapStyle(kit, "http://localhost/vendor/streets/", [], ...more).layers.map(l => l.id), lit = ids(), calm = ids(true);
  for (const id of ["road-glow", "windows", "roofs"]) { assert.ok(lit.includes(id), id); assert.ok(!calm.includes(id), id); }
  assert.ok(lit.indexOf("buildings") < lit.indexOf("windows") && lit.indexOf("windows") < lit.indexOf("roofs") && lit.indexOf("roofs") < mapStyle(kit, "http://localhost/", []).layers.findIndex(l => l.type === "symbol"));
});

test("the screen asks the device for the way, and draws it under the names", () => {
  const view = read("../ui/map-view.mjs"), shelf = read("../src-tauri/src/maps_shelf.rs"), lib = read("../src-tauri/src/lib.rs");
  for (const command of ["map_route", "map_reach", "map_here"]) { assert.match(view, new RegExp(`host\\.invoke\\("${command}"`), command); assert.match(shelf, new RegExp(`pub async fn ${command}\\(`), command); assert.match(lib, new RegExp(`maps_shelf::${command}\\b`), command); }
  // A point goes over as latitude, then longitude.
  assert.match(view, /"map_route", \{ from: \[from\.lat, from\.lon\], to: \[to\.lat, to\.lon\], mode: id \}/); assert.match(shelf, /type Point = \(f64, f64\);/);
  const style = mapStyle(kit, "http://localhost/vendor/streets/", []), ids = style.layers.map(l => l.id), first = style.layers.findIndex(l => l.type === "symbol");
  for (const id of ["reach", "way-glow", "way-edge", "way"]) assert.ok(ids.indexOf(id) >= 0 && ids.indexOf(id) < first, id);
  assert.ok(ids.indexOf("reach") < ids.indexOf("way-glow") && ids.indexOf("way-edge") < ids.indexOf("way")); assert.equal(style.sources.way.type, "geojson"); assert.equal(style.sources.reach.type, "geojson");
  // Escape steps out of the directions before it closes the map.
  assert.match(view, /root\.addEventListener\("cancel", event => \{ if \(going\) \{ event\.preventDefault\(\); closeWay\(\);/);
  // Each thing to look for around here is a word the search on the device knows.
  const near = read("../src-tauri/src/map_near.rs"), kinds = [...view.matchAll(/\["[A-Za-z]+", "([a-z]+)", "([a-z]+)"\]/g)]; assert.equal(kinds.length, 8);
  for (const [, word] of kinds) assert.match(near, new RegExp(`\\("[^"]*\\b${word}\\b[^"]*", &\\[`), word);
  // Nothing of it goes online: these three read the saved files only.
  for (const file of ["map_route.rs", "map_roads.rs", "map_near.rs"]) assert.doesNotMatch(read(`../src-tauri/src/${file}`), /reqwest|client\.get|https?:\/\//, file);
});
