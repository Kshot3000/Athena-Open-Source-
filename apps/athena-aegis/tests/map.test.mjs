import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { apart, areaId, farText, kindName, mapStyle, parseMapRequest, readAreas, readLights, readPlaces } from "../ui/map-source.mjs";
import * as kit from "../ui/vendor/streets/basemaps.mjs";
import { plainView } from "../ui/everyday-asks.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("asking for a map opens, gets or searches the right one", () => {
  for (const [text, action, about = "", near = "", saved = false] of [["open maps", "open"], ["show me my offline maps", "open"], ["/map", "open"], ["download maps", "get"], ["Athena, can you download a map of Chicago?", "get", "Chicago"],
    ["save a map of New York for offline use", "get", "New York"], ["download the offline map for Paris to my phone", "get", "Paris"], ["show me a street map of Boston", "show", "Boston"], ["find Millennium Park on my offline map", "show", "Millennium Park"], ["/map Navy Pier", "show", "Navy Pier"],
    ["where is the nearest pharmacy?", "find", "pharmacy", "", true], ["find coffee near Millennium Park", "find", "coffee", "Millennium Park", true], ["find a gas station near me", "find", "gas station", "", true], ["where's the closest hospital to Navy Pier", "find", "hospital", "Navy Pier", true]])
    assert.deepEqual(parseMapRequest(plainView(text), saved), { action, about, near }, text);
  for (const text of ["who made the first map", "draw a mind map", "download a map of the world", "show me Paris on the map", "show me Mars", "where is the nearest pharmacy?", "find coffee near me", "", "x".repeat(300)]) assert.equal(parseMapRequest(text), null, text);
  for (const text of ["where is the nearest star", "where is the closest earthquake to Tokyo", "find my notes", "what is the closest planet"]) assert.equal(parseMapRequest(text, true), null, text);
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
