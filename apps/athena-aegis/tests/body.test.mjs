import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { LAYER_NAMES, LOOKS, STOPS, belongsTo, bodyAnswer, bodyTour, findInBody, layName, parseBodyRequest, partsOf, readBody, sizeOf } from "../ui/body-source.mjs";
import { colourOf, layOf, lifeAt, rayMeets, seeThrough, stuffOf } from "../ui/body-scene.mjs";
import { JOURNEYS, grainOf, journeyOf, lineOf, quizFor, quizOf } from "../ui/body-paths.mjs";
import { PICTURES } from "../ui/body-pictures.mjs";
import { PLACES } from "../ui/places-source.mjs";
import { openView } from "../ui/view-tool.mjs";

const at = path => new URL(path, import.meta.url), read = path => readFileSync(at(path), "utf8");
const book = JSON.parse(read("../ui/vendor/body/body.json")), bytes = gunzipSync(readFileSync(at("../ui/vendor/body/body.bin"))), body = readBody(book, bytes);
const named = name => body.parts.find(p => p.key === name), names = items => items.map(i => body.parts[i].key);

test("plain requests open the body, and everyday words keep their meaning", () => {
  for (const [text, want] of [["show me the human body", { look: "whole" }], ["Athena, show me the skeleton!", { look: "bones" }], ["show me the nervous system", { look: "nerves" }], ["show me the heart", { stop: "heart" }], ["where is my pancreas?", { stop: "pancreas" }], ["show me human teeth", { stop: "teeth" }], ["show me the shin bone", { name: "shin bone" }], ["/body left femur", { name: "left femur" }], ["/anatomy", { look: "whole" }], ["take the body apart", { look: "whole", apart: true }]]) assert.deepEqual(parseBodyRequest(text), want, text);
  for (const text of ["show me your face", "show me my hands", "where are my keys", "where is the bank", "show me the news", "show me the human genome", "show me human history", "show me caffeine", "show me the body of the email", "show me teeth", "my heart hurts", "show me the heart\nof it", ""]) assert.equal(parseBodyRequest(text), null, text);
  const app = read("../ui/app.js"); assert.ok(app.indexOf("?parseBodyRequest(") > 0 && app.indexOf("?parseBodyRequest(") < app.search(/&&parseWorldRequest\(|\?parseWorldRequest\(/), "the heart is asked for before a town");
});

test("every part and journey in the list has its picture, and they weigh little", () => {
  assert.deepEqual([...PICTURES.ids], [...JOURNEYS, ...STOPS].map(({ id }) => id)); assert.ok(PICTURES.across * PICTURES.down >= PICTURES.ids.length); assert.ok(statSync(at("../ui/assets/body/list.webp")).size < 60_000);
  assert.match(read("../ui/body.css"), new RegExp(`list\\.webp\\) 0 0/${PICTURES.across}00% ${PICTURES.down}00%`)); for (const { id } of PLACES) assert.ok(statSync(at(`../ui/assets/places/${id}.webp`)).size < 14_000, id);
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
  assert.ok(partsOf(body, STOPS.find(s => s.id === "lungs")).every(i => body.parts[i].to[1] > 1.2), "no loose vessel far below the lungs");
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

// --- BODY-2: journeys, the quiz, and what makes the picture live
const grain = grainOf(body), gap = (a, b) => Math.hypot(...a.map((n, k) => n - b[k]));
test("a muscle knows which way its fibres run, and a tube has its middle line inside", () => {
  const thigh = grain[named("right rectus femoris").id]; assert.ok(Math.abs(thigh.axis[1]) > 0.98 && thigh.drawn > 5); assert.ok(thigh.high - thigh.low > 0.3);
  for (const g of grain) { assert.ok(Math.abs(Math.hypot(...g.axis) - 1) < 1e-6); assert.ok(g.high >= g.low && g.drawn >= 1); }
  const colon = named("transverse colon"), line = lineOf(body, grain, colon.id, 6); assert.equal(line.length, 6); for (const p of line) p.forEach((n, k) => assert.ok(n >= colon.from[k] && n <= colon.to[k]));
  assert.equal(stuffOf(named("right rectus femoris")), 1); assert.equal(stuffOf(named("left calcaneal tendon")), 2); assert.equal(stuffOf(named("right femur")), 0); assert.equal(layOf(named("diaphragm")), 4, "it moves with the breath"); assert.equal(layOf(named("abdominal aorta")), 3);
});
test("each journey goes on from where the last stop ended, through things that are there", () => {
  for (const { id } of JOURNEYS) {
    const trip = journeyOf(body, id, grain); assert.ok(trip.items.length > 15); let at = null;
    for (const [i, stop] of trip.stops.entries()) {
      assert.ok(stop.lit.length, `${id}: ${stop.text}`); assert.ok(stop.way.length > 1); assert.ok(stop.text.length < 150 && /[.]$/.test(stop.text)); assert.ok(stop.lit.some(i => trip.items.includes(i)), stop.text);
      if (at && !JOURNEYS.find(j => j.id === id).stops[i].from) assert.ok(gap(at, stop.way[0]) < 0.14, `${id} jumps before: ${stop.text}`); for (let i = 1; i < stop.way.length; i++) assert.ok(gap(stop.way[i - 1], stop.way[i]) < 0.26, `${id}: ${stop.text}`); at = stop.way.at(-1);
    }
  }
  const food = journeyOf(body, "food", grain), names = food.stops.map(s => s.lit.map(i => body.parts[i].key)); assert.ok(names[1].includes("esophagus") && names[2].includes("stomach") && names[4].every(n => /jejunum|ileum/.test(n)));
  assert.equal(journeyOf(body, "nowhere", grain), null);
});
test("the quiz asks for things that can be seen and tapped", () => {
  for (const kind of ["organs", "bones", "muscles"]) {
    const { look, questions } = quizOf(body, kind, { most: 99, random: () => 0.5 }), layers = LOOKS.find(l => l.id === look).layers; assert.ok(questions.length >= 8); assert.equal(new Set(questions.map(q => q.name)).size, questions.length);
    for (const q of questions) assert.ok(q.items.some(i => layers.includes(body.parts[i].layer)), q.name);
  }
  assert.equal(quizOf(body, "bones").questions.length, 8); assert.equal(quizFor("vessels"), "organs"); assert.equal(quizFor("bones"), "bones");
  assert.ok(quizOf(body, "organs", { most: 99 }).questions.find(q => q.name === "Kidneys").items.every(i => /kidney$/.test(body.parts[i].key)), "the bladder is no kidney");
});
test("journeys and the quiz are asked for in plain words", () => {
  for (const [text, want] of [["show me how digestion works", { journey: "food" }], ["show me what happens when I eat", { journey: "food" }], ["follow my food", { journey: "food" }], ["show me how we breathe", { journey: "breath" }], ["follow a breath through the body", { journey: "breath" }], ["show me how blood flows through the body", { journey: "blood" }], ["Athena, show me how the heart works?", { journey: "blood" }], ["show me how my eyes work", { journey: "sight" }], ["follow the light", { journey: "sight" }], ["quiz me on the bones", { quiz: "bones" }], ["give me an anatomy quiz", { quiz: "organs" }], ["test me on my muscles", { quiz: "muscles" }]]) assert.deepEqual(parseBodyRequest(text), want, text);
  for (const text of ["show me how to breathe", "how does digestion work", "follow the news", "quiz me on my lessons", "quiz me on French", "give me a quiz", "show me how the market works", "follow the recipe", "where food goes"]) assert.equal(parseBodyRequest(text), null, text);
  for (const { id } of JOURNEYS) assert.match(bodyAnswer({ journey: id }), /^Let's follow /);
});
test("the heart beats once a second, small chambers first, and rests in between", () => {
  assert.ok(lifeAt(0.08).small > 0.5 && lifeAt(0.08).big === 0); assert.ok(lifeAt(0.32).big > 0.8 && lifeAt(0.32).small === 0); assert.deepEqual([lifeAt(0.9).small, lifeAt(0.9).big], [0, 0]); assert.equal(lifeAt(2).breath, 1); assert.ok(lifeAt(4).breath < 1e-9);
});
