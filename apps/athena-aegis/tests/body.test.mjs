import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { LAYER_NAMES, LOOKS, STOPS, belongsTo, bodyAnswer, bodyTour, findInBody, layName, parseBodyRequest, partsOf, readBody, sizeOf } from "../ui/body-source.mjs";
import { colourOf, rayMeets, seeThrough } from "../ui/body-scene.mjs";
import { openView } from "../ui/view-tool.mjs";

const at = path => new URL(path, import.meta.url), read = path => readFileSync(at(path), "utf8");
const book = JSON.parse(read("../ui/vendor/body/body.json")), bytes = gunzipSync(readFileSync(at("../ui/vendor/body/body.bin"))), body = readBody(book, bytes);
const named = name => body.parts.find(p => p.key === name), names = items => items.map(i => body.parts[i].key);

test("plain requests open the body, and everyday words keep their meaning", () => {
  for (const [text, want] of [["show me the human body", { look: "whole" }], ["Athena, show me the skeleton!", { look: "bones" }], ["show me the nervous system", { look: "nerves" }], ["show me the heart", { stop: "heart" }], ["where is my pancreas?", { stop: "pancreas" }], ["show me human teeth", { stop: "teeth" }], ["show me the shin bone", { name: "shin bone" }], ["/body left femur", { name: "left femur" }], ["/anatomy", { look: "whole" }], ["take the body apart", { look: "whole", apart: true }]]) assert.deepEqual(parseBodyRequest(text), want, text);
  for (const text of ["show me your face", "show me my hands", "where are my keys", "where is the bank", "show me the news", "show me the human genome", "show me human history", "show me caffeine", "show me the body of the email", "show me teeth", "my heart hurts", "show me the heart\nof it", ""]) assert.equal(parseBodyRequest(text), null, text);
  const app = read("../ui/app.js"); assert.ok(app.indexOf("?parseBodyRequest(") > 0 && app.indexOf("?parseBodyRequest(") < app.search(/&&parseWorldRequest\(|\?parseWorldRequest\(/), "the heart is asked for before a town");
});

test("the model is whole: every corner and triangle is real and close by", () => {
  assert.ok(statSync(at("../ui/vendor/body/body.bin")).size < 4e6); assert.equal(body.parts.length, 2227); assert.equal(body.indices.length, book.triangles * 3);
  const { positions: p, indices } = body; let longest = 0;
  for (const part of body.parts) for (let i = part.start; i < part.start + part.count; i++) { assert.equal(body.part[indices[i]], part.id); if (i % 3 !== 2) longest = Math.max(longest, Math.hypot(...[0, 1, 2].map(k => p[indices[i] * 3 + k] - p[indices[i + 1] * 3 + k])) / Math.hypot(...part.to.map((n, k) => n - part.from[k]))); }
  assert.ok(longest <= 1.0001); const femur = named("right femur"), sides = []; for (let i = femur.start; i < femur.start + femur.count; i += 3) sides.push(Math.hypot(...[0, 1, 2].map(k => p[indices[i] * 3 + k] - p[indices[i + 1] * 3 + k])));
  assert.ok(sides.sort((a, b) => a - b)[sides.length >> 1] < 0.02, "triangles join neighbours, not strangers");
  const tall = Math.max(...body.parts.map(q => q.to[1])); assert.ok(tall > 1.6 && tall < 1.8); assert.throws(() => readBody(book, bytes.subarray(1)), /not whole/);
  assert.match(read("../ui/vendor/body/LICENSE"), /Database Center for Life Science[\s\S]*CC BY 4\.0/);
});

test("each piece sits in the right layer", () => {
  for (const [name, layer] of [["left fibularis longus", "muscles"], ["third ventricle", "nerves"], ["lateral papillary muscle of left ventricle", "heart"], ["hepatovenous segment iv", "digestion"], ["right femur", "bones"], ["wall of ventricle", "heart"], ["skin", "skin"]]) assert.equal(named(name).layer, layer, name);
  assert.ok(!body.parts.some(p => /^cavity of|hair/.test(p.key))); for (const p of body.parts) { assert.ok(LAYER_NAMES[p.layer]); for (const c of colourOf(p)) assert.ok(c >= 0 && c <= 255); }
  assert.equal(seeThrough(named("left cornea")), true); for (const look of LOOKS) for (const layer of look.layers) assert.ok(body.layers.includes(layer), layer);
});

test("everything on the list is really there, and only what it says", () => {
  for (const s of STOPS) { const items = partsOf(body, s); assert.ok(items.length, s.id); assert.equal(bodyAnswer({ stop: s.id }), `${s.name}. ${s.about}`); }
  const of = id => names(partsOf(body, STOPS.find(s => s.id === id)));
  assert.equal(of("hand-bones").length, 54); assert.equal(of("foot-bones").length, 52); assert.equal(of("teeth").length, 28); assert.ok(of("heart").includes("wall of ventricle")); assert.ok(of("liver").filter(n => n.startsWith("hepatovenous")).length === 9); assert.equal(of("calves").length, 8); assert.equal(of("hamstrings").length, 8);
});

test("parts are found by everyday and medical names", () => {
  for (const [asked, first, count] of [["tibia", "left tibia", 2], ["kneecap", "left patella", 2], ["the jaw", "mandible", 1], ["triceps", "lateral head of left triceps brachii", 6], ["right femur", "right femur", 1], ["sternum", "body of sternum", 3], ["gluteus medius", "left gluteus medius", 2]]) { const found = findInBody(body, asked); assert.equal(found?.items.length, count, asked); assert.ok(names(found.items).includes(first), asked); }
  assert.equal(findInBody(body, "unicorn horn"), null); assert.equal(findInBody(body, "tibial"), null); assert.ok(findInBody(body, "tibial", { loose: true }).items.length > 2);
  assert.equal(layName(named("left tibia")), "shin bone"); assert.deepEqual(belongsTo(body, named("right femur").id)[0], "femur"); assert.equal(sizeOf(body, [named("right femur").id]), "47 cm");
});

test("a tap meets the nearest piece that is showing, also when pulled apart", () => {
  const still = () => [0, 0, 0], front = (layers, move = still, x = 0) => { const hit = rayMeets(body, [x, 1.65, 3], [0, 0, -1], p => layers.includes(p.layer), move); return hit && body.parts[hit.id].key; };
  assert.equal(front(["bones", "nerves"]), "frontal bone"); assert.notEqual(front(["nerves"]), "frontal bone"); assert.equal(front(["skin"]), "skin"); assert.equal(front(["kidneys"]), null);
  assert.equal(front(["bones"], () => [1, 0, 0]), null); assert.equal(front(["bones"], () => [1, 0, 0], 1), "frontal bone");
});

test("she can open it herself, and the tour covers every look", () => {
  const seen = [], anatomy = { open: (request, options) => { seen.push([request, options.tell]); return bodyAnswer(request); } };
  assert.match(openView({ view: "human_body", subject: "the heart" }, { anatomy }).answer, /fist/); openView({ view: "human_body" }, { anatomy }); openView({ view: "human_body", subject: "left tibia" }, { anatomy });
  assert.deepEqual(seen, [[{ stop: "heart" }, true], [{ look: "whole" }, true], [{ name: "left tibia" }, true]]);
  assert.deepEqual(bodyTour().map(s => s.look).sort(), LOOKS.map(l => l.id).sort()); assert.match(bodyAnswer({ unknown: "a horn" }), /nothing called a horn/);
});
test("a short name finds that part, not one with the same letters inside it", () => {
  assert.equal(findInBody(body, "ear", { loose: true }).name, "External ear");
  for (const [ask, name] of [["intestines", "Small intestine"], ["knee", "Patella"], ["arm", "Humerus"]]) assert.equal(findInBody(body, ask, { loose: true }).name, name);
});
test("the chest is its organs when the body is meant", () => {
  assert.deepEqual(parseBodyRequest("/body chest"), { look: "organs" }); assert.equal(parseBodyRequest("show me the chest"), null);
});
