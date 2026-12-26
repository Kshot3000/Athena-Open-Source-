// WORLD-ASK-1: World's layers asked for in the chat, and what she says about them.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HERE, TOLD, layerScript, linesNear, parseLayerAsk, parseSafetyAsk } from "../ui/world-asks.mjs";
import { parseGlobeAsk, parseWorldCommand, parseWorldRequest } from "../ui/world-brief.mjs";
import { plainView } from "../ui/everyday-asks.mjs";
import { parseLines } from "../ui/world-lines.mjs";
import { LAYER } from "../ui/world-feeds.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
/** From the chat to what World does. */
const plan = ask => { const request = parseWorldRequest(plainView(ask)); return request && parseWorldCommand(request.text); };

test("the chat opens World for its layers, near a place when one is named", () => {
  for (const [ask, layer, near] of [
    ["show undersea cables", "cables"], ["Can you show me the submarine cables please?", "cables"], ["show internet cables under the ocean", "cables"], ["undersea cables to Japan", "cables", "Japan"], ["which undersea cables land in Ireland", "cables", "Ireland"],
    ["show me a map of gas pipelines in Germany", "pipelines", "Germany"], ["show me the planes over Chicago", "aircraft", "Chicago"], ["what planes are near London right now", "aircraft", "London"], ["show live flights over Texas", "aircraft", "Texas"],
    ["what planes are flying over me", "aircraft", HERE], ["any planes over my house", "aircraft", HERE], ["planes overhead", "aircraft", HERE], ["planes near me", "aircraft", HERE], ["where are the military aircraft", "military"],
    ["show me satellites", "starlink"], ["where are the northern lights tonight", "aurora"], ["can I see the northern lights tonight?", "aurora", HERE], ["are the northern lights visible in Seattle tonight", "aurora", "Seattle"],
    ["where is GPS being jammed", "gps"], ["fires from space near California", "hotspots", "California"], ["any natural disasters right now", "disasters"], ["show the clouds from space", "clouds"], ["which countries are dangerous", "safety"], ["show travel warnings", "safety"],
  ]) { const got = plan(ask); assert.deepEqual([got?.action, got?.layer, got?.near], ["layer", layer, near], ask); assert.ok(TOLD.has(layer) && LAYER[layer], layer); }
});

test("how safe a country is, also for a city abroad", () => {
  for (const [ask, country, town] of [["is Mexico safe", "Mexico"], ["is it safe to travel to Egypt right now", "Egypt"], ["travel advice for Turkey", "Turkey"], ["is it safe to go to Cancun", "Mexico", "Cancun"], ["is it safe to visit Paris", "France", "Paris"]]) {
    const got = plan(ask); assert.deepEqual([got?.action, got?.country, got?.town], ["safety", country, town], ask);
  }
  assert.equal(plan("safest countries to visit").pick, "safest");
  assert.deepEqual([plan("show cameras in London"), plan("any traffic cameras in Austin")].map(p => [p.action, p.name]), [["cameras", "London"], ["cameras", "Austin"]]);
});

test("everything else stays in the chat", () => {
  for (const ask of ["show me flights to Paris", "find me flights to Paris", "any flights", "show my flights", "is the plane in the air", "what are the northern lights", "what causes the northern lights", "tell me about satellites", "how many satellites are in orbit", "show me Aurora", "where is Aurora, Colorado",
    "is turkey safe", "is Jordan safe", "is Georgia safe", "is it safe in Chicago", "is it safe to swim", "is my computer safe", "how safe is my password", "are gas pipelines safe", "show me how pipelines work", "show me the pipeline", "show me pipelines in Jenkins", "show the front door camera", "show my cameras", "show me the cables behind my desk",
    "show me a picture of the northern lights", "what aircraft did the wright brothers fly", "are there disasters in the bible", "disasters", "hide the undersea cables"]) assert.equal(parseWorldRequest(plainView(ask)), null, ask);
});

test("\"show volcanoes\" is answered and no longer only switches on what is already on", () => {
  for (const ask of ["show volcanoes", "show wildfires", "show earthquakes"]) assert.equal(plan(ask)?.action, "recent", ask);
  assert.deepEqual(parseWorldCommand("turn on earthquakes"), { action: "layer", layer: "quakes", on: true });
});

test("the model can show a layer, never one around the owner's home", () => {
  assert.equal(parseGlobeAsk("undersea cables near Japan").near, "Japan");
  assert.equal(parseGlobeAsk("planes near me"), null);
});

const say = (ask, data) => layerScript(plan(ask), data).words;
test("cables: counted from the file on the device, with what is missing", () => {
  const items = parseLines(JSON.parse(read("../ui/vendor/lines/cables.json")), "cables"), iceland = { name: "Iceland", whole: true, country: "Iceland", lat: 65, lon: -18 };
  assert.match(say("show undersea cables", { items }), new RegExp(`^These are ${items.length} undersea cables from OpenStreetMap, about [\\d,]+ kilometres in all\\. The longest is .+ Many of the world's cables are missing`));
  const near = linesNear(items, iceland);
  assert.ok(near.length > 1 && near.every(e => e.lands.includes("Iceland")) && near[0].km >= near[1].km);
  assert.match(say("undersea cables to Iceland", { items, spot: iceland }), new RegExp(`OpenStreetMap has ${near.length} undersea cables landing in Iceland\\. The longest is ${near[0].title}`));
  assert.match(say("undersea cables to Mongolia", { items, spot: { name: "Mongolia", whole: true, country: "Mongolia" } }), /has no undersea cable landing in Mongolia\. Many/);
  assert.match(say("show oil pipelines", { items: [{ title: "Test Line", km: 900, lands: ["France", "Spain"] }] }), /between France and Spain\. I have no free source for oil pipelines/);
});

const plane = (title, lat, lon, feet = 30000) => ({ id: title, title, lat, lon, facts: [feet ? `${feet.toLocaleString("en-US")} ft` : "On the ground"] });
test("planes: those in the air, the nearest first, and none is said plainly", () => {
  const spot = { name: "Chicago", lat: 41.88, lon: -87.63 }, items = [plane("FAR1, B738", 43, -87.6), plane("NEAR2, A320", 41.95, -87.63), plane("PARKED", 41.88, -87.63, 0), plane("AWAY", 10, 10)];
  const { words, list } = layerScript(plan("planes over Chicago"), { items, spot });
  assert.equal(words, "adsb.lol hears 2 aircraft in the air within 460 kilometres of Chicago right now, one of them within 100. The nearest is NEAR2, A320, at 30,000 feet, 7.8 kilometres away. Press one to follow it.");
  assert.deepEqual(list.map(e => e.id), ["NEAR2, A320", "FAR1, B738"]);
  assert.match(say("planes over Chicago", { items: [], spot }), /^No aircraft in the air is reporting within 460 kilometres of Chicago/);
  assert.match(say("military planes near Texas", { items, spot: { name: "Texas", wide: true, lat: 31, lon: -99 } }), /hears no military aircraft within 800 kilometres of the middle of Texas/);
});

test("northern lights: NOAA's own numbers, and none is not a maybe", () => {
  const raw = { cells: [[210, 65, 40], [20, 70, 12], [100, -65, 55]] }, over = p => `at ${p.lat}`;
  assert.match(say("where are the northern lights", { raw, over }), /northern lights their best chance at 65, 40 percent/);
  assert.match(say("where are the southern lights", { raw, over }), /southern lights their best chance at -65, 55 percent/);
  assert.match(say("northern lights in Fairbanks", { raw, over, spot: { name: "Fairbanks", lat: 64.8, lon: -147.7 } }) ?? "", /up to a 40 percent chance over Fairbanks/);
  assert.match(say("northern lights in Norway", { raw, over, spot: { name: "Norway", whole: true, country: "Norway", lat: 65, lon: 14 }, inside: p => p.lon === 20 }), /12 percent chance somewhere over Norway/);
  assert.match(say("can I see the northern lights tonight", { raw, over, spot: { name: "Miami", lat: 25.8, lon: -80.2 } }), /almost no chance of the northern lights over Miami in the next hour or so\. The nearest fair chance is [\d,]+ kilometres away/);
  assert.match(say("where are the northern lights", { raw: { cells: [] }, over }), /no real chance/);
});

test("travel advice, disasters and fires name their source and count what is there", () => {
  const land = (title, level, score) => ({ title, level, score });
  const items = [land("Mali", 4, 5), land("Chad", 4, 9), land("Egypt", 3, 20), land("Japan", 1, 90), land("Iceland", 1, 97)];
  assert.match(say("which countries are dangerous", { items }), /State Department says not to travel to 2 countries, shown in red: Chad and Mali\. For the 1 in orange/);
  assert.match(say("safest countries to visit", { items }), /has 2 countries at level 1.+most stable of them: Iceland and Japan/);
  assert.match(say("which countries are dangerous", { items: [] }), /could not read/);
  assert.match(say("any natural disasters right now", { items: [{ alert: "Orange", title: "Flood in Testland", time: 1 }, { alert: "Green", title: "Small", time: 2 }] }), /has one serious alert right now\. Orange: Flood in Testland\.$/);
  assert.match(say("show me fires from space", { items: [{ lat: 1, lon: 1, power: 30 }, { lat: 2, lon: 2, power: 90 }], over: p => `over ${p.lat}` }), /in 2 spots around the world in the past day\. The strongest is over 2, giving off 90 megawatts/);
});

test("her answer goes back to the chat it was asked in, and only there", () => {
  const app = read("../ui/app.js"), view = read("../ui/world-view.mjs");
  assert.match(app, /world\.show\(request\.text,words=>/);
  assert.match(view, /const pass = relay; relay = null; pass\?\.\(text\);/);
  assert.match(view, /quiet = true; relay = null;/);
  // Reading a long sentence on every letter typed must stay quick.
  const from = performance.now();
  for (const ask of ["what ".repeat(20), `planes ${"over ".repeat(20)}`, `is it safe to go to ${"visit ".repeat(14)}`]) for (let i = 0; i < 20; i++) { parseLayerAsk(ask); parseSafetyAsk(ask); }
  assert.ok(performance.now() - from < 1000);
});
