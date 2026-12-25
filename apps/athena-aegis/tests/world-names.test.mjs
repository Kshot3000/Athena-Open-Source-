// WORLD-NAMES-1: "Show me Texas" flew to a village in Mexico, "Scotland" to one in
// Pennsylvania, and New York was "New York most commonly refers to:". The articles
// here have the shape Wikipedia sent on 2026-12-24, shortened.
import test from "node:test";
import assert from "node:assert/strict";
import { parseWorldCommand } from "../ui/world-brief.mjs";
import { citiesCalled, cityArticles, knownCity, titled, townInState } from "../ui/world-cities.mjs";
import { distanceKm, parseAbout, placeScript, withoutSounds } from "../ui/world-place.mjs";
import { regionCalled } from "../ui/world-waters.mjs";

const wiki = page => JSON.stringify({ query: { pages: [page] } });
const find = (said, name) => assert.deepEqual(parseWorldCommand(said), { action: "find", name }, said);

test("a state or a nation is itself, not a village of that name", () => {
  for (const [name, lat, lon] of [["Texas", 31, -99], ["hawaii", 20.6, -157], ["Scotland", 57, -4], ["England", 52.6, -1.5], ["the state of Texas", 31, -99], ["Ontario", 50, -85], ["New York State", 43, -75.5]]) {
    const at = regionCalled(name.replace(/^the state of /, ""));
    assert.ok(at && distanceKm(at, { lat, lon }) < 250, name);
  }
  assert.equal(regionCalled("Texas").land, true); assert.equal(regionCalled("Red Sea").land, false);
  assert.equal(regionCalled("Washington State").article, "Washington (state)");
  // These names belong to a city or a country first.
  for (const name of ["New York", "Washington", "Georgia"]) assert.equal(regionCalled(name), null, name);
  assert.equal(parseWorldCommand("show me Georgia").country, "Georgia");
});

test("World's own line takes a place in plain words, and leaves questions to her", () => {
  find("show me Texas", "Texas"); find("Texas", "Texas"); find("show me the Eiffel Tower", "Eiffel Tower"); find("where is Chicago", "Chicago"); find("fly to Hawaii", "Hawaii");
  assert.equal(parseWorldCommand("japan").action, "fly");
  for (const said of ["how big is it", "show me more", "why is that", "show me pizza"]) assert.equal(parseWorldCommand(said).action, "ask", said);
});

test("a town with its state, with or without the comma", () => {
  for (const said of ["Paris Texas", "Paris, Texas", "paris, tx"]) assert.deepEqual(townInState(said), { town: "Paris", state: "Texas", code: "TX" }, said);
  assert.equal(townInState("Charleston West Virginia").state, "West Virginia");
  assert.equal(townInState("Austin TX").code, "TX"); assert.equal(townInState("come in"), null); assert.equal(townInState("New York"), null);
  assert.equal(citiesCalled("Austin", townInState("Austin Texas").state).length, 1);
  assert.equal(titled("Statue Of liberty"), "Statue of Liberty"); assert.equal(titled("taj mahal"), "Taj Mahal"); assert.equal(titled("of Man"), "Of Man");
});

test("the article is about the place, not a list of its namesakes", () => {
  for (const extract of ["New York most commonly refers to:", "Mercury may refer to: a planet"]) assert.equal(parseAbout(wiki({ title: "New York", extract })), null);
  assert.equal(parseAbout(wiki({ title: "Paris, Texas (disambiguation)", pageprops: { disambiguation: "" }, extract: "Paris, Texas is a city in the northeast portion of the U.S. state of Texas." })), null);
  assert.deepEqual(cityArticles("New York", knownCity("New York")), ["New York City"]);
  assert.deepEqual(cityArticles("washington", knownCity("washington")), ["Washington, D.C."]);
  assert.deepEqual(cityArticles("phoenix", knownCity("phoenix")), ["Phoenix", "Phoenix, Arizona"]);
  assert.deepEqual(cityArticles("Tokyo", knownCity("Tokyo")), ["Tokyo", "Tokyo, Japan"]);
});

test("an article says where its place is and how wide", () => {
  const tower = parseAbout(wiki({ title: "Eiffel Tower", extract: "The Eiffel Tower (  EYE-fəl; French: Tour Eiffel [tuʁ ɛfɛl] ) is a lattice tower on the Champ de Mars in Paris, France.", coordinates: [{ lat: 48.85822222, lon: 2.2945, primary: true, globe: "earth", dim: "1000" }] }));
  assert.deepEqual([tower.point, tower.wide, tower.the], [{ lat: 48.85822222, lon: 2.2945 }, 1, true]);
  assert.equal(tower.summary, "The Eiffel Tower is a lattice tower on the Champ de Mars in Paris, France.");
  assert.match(placeScript({ title: "Eiffel Tower, France", country: "France", the: tower.the, about: tower }), /^This is the Eiffel Tower, France\. The Eiffel Tower is a lattice tower/);
  // A crater on the Moon has coordinates too.
  assert.equal(parseAbout(wiki({ title: "Tycho", extract: "Tycho is a crater.", coordinates: [{ lat: -43, lon: -11, globe: "moon" }] })).point, null);
  assert.equal(parseAbout(wiki({ title: "Amazon rainforest", extract: "The Amazon rainforest is large." })).point, null);
});

test("she does not read how a name is pronounced", () => {
  assert.equal(withoutSounds("Hawaii ( , hə-WY-ee; Hawaiian: Hawaiʻi [həˈʋɐjʔi, həˈwɐjʔi]) is a state."), "Hawaii is a state.");
  assert.equal(withoutSounds("Bali (English:  ; Indonesian: ['bali]; Balinese: ᬩᬮᬶ (x)) is an island."), "Bali is an island.");
  assert.equal(withoutSounds("Tokyo ( ), officially the Tokyo Metropolis, is the capital."), "Tokyo, officially the Tokyo Metropolis, is the capital.");
  for (const same of ["Paris (population two million) is a city.", "A town. It has (see: map) a mill.", "Broken (Greek: x", "Plain."]) assert.equal(withoutSounds(same), same);
});
