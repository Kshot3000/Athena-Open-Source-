import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CARE, MINUTES, PATTERNS, WORDS, breathAt, breathsIn, doneWords, parseWaterRequest, patternById, waterAnswer } from "../ui/water-source.mjs";
import { LIGHTS, REST_AFTER, drift, ease, gridFor, stroke } from "../ui/water-sim.mjs";
import { plainView } from "../ui/everyday-asks.mjs";
import { openView } from "../ui/view-tool.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("plain requests open the water or start a session", () => {
  for (const text of ["show me the living water", "open the liquid light", "/water"]) assert.deepEqual(parseWaterRequest(text), {}, text);
  for (const [text, breathe, minutes] of [["help me relax", "slow", 3], ["Athena, can you help me calm down?", "slow", 3], ["guide me through a breathing exercise", "slow", 3], ["start box breathing", "box", 3], ["start a 5 minute breathing session", "slow", 5], ["do 4-7-8 breathing for one minute", "long", 1], ["walk me through a two minute breathing exercise", "slow", 2], ["breathe with me for seven minutes", "slow", 7], ["start a 20 minute breathing session", "slow", 10], ["help me wind down before bed", "long", 3], ["/breathe box 1 min", "box", 1], ["let's do some deep breathing", "slow", 3]]) assert.deepEqual(parseWaterRequest(plainView(text)), { breathe, minutes }, text);
});

test("a person who cannot breathe, or wants to talk, gets an answer and not a picture", () => {
  for (const text of ["I can't breathe", "help me I cannot breathe", "help me breathe", "I have trouble breathing", "it hurts to breathe", "I'm so stressed", "I feel anxious", "how do fish breathe", "play something relaxing", "show me the water cycle", "why is breathing hard at night", "remind me to do breathing exercises", "help me relax\nplease", ""]) assert.equal(parseWaterRequest(plainView(text)), null, text);
});

test("breaths are counted right, step by step", () => {
  const slow = patternById("slow"), box = patternById("box");
  assert.deepEqual(breathAt(slow, 0), { step: "in", index: 0, breath: 0, left: 4, full: 0 }); assert.equal(breathAt(slow, 3.9).left, 1); assert.equal(breathAt(slow, 4).step, "out"); assert.equal(breathAt(slow, 4).full, 1); assert.equal(breathAt(slow, 10).breath, 1);
  assert.deepEqual([0, 4, 8, 12].map(s => breathAt(box, s).step), ["in", "hold", "out", "rest"]); assert.equal(breathAt(box, 13).full, 0); assert.equal(breathAt(slow, -1), null); assert.equal(breathAt(slow, -Infinity), null); assert.equal(breathAt(slow, 20, 2), null);
  for (const p of PATTERNS) { for (const n of MINUTES) { const breaths = breathsIn(p, n), whole = p.steps.reduce((s, [, k]) => s + k, 0); assert.ok(Math.abs(breaths * whole - n * 60) <= whole / 2 + 1e-9); assert.ok(breathAt(p, breaths * whole - 0.01, breaths)); assert.equal(breathAt(p, breaths * whole, breaths), null); }
    let was = 0; for (let t = 0; t < 40; t += 0.05) { const { full } = breathAt(p, t); assert.ok(full >= 0 && full <= 1 && Math.abs(full - was) < 0.03, `${p.id} ${t}`); was = full; } for (const [step] of p.steps) assert.ok(WORDS[step]); }
});

test("the water's grid fits the shape of the window", () => {
  assert.deepEqual(gridFor(1600, 800, 128), [256, 128]); assert.deepEqual(gridFor(400, 800, 100), [100, 200]); assert.deepEqual(gridFor(0, 0, 64), [64, 64]);
  for (const light of LIGHTS) assert.ok(light.every(c => c >= 0 && c <= 1)); assert.match(read("../ui/vendor/fluid/LICENSE"), /Pavel Dobryakov[\s\S]*Permission is hereby granted/);
});

test("she can open it herself and says what will happen", () => {
  const seen = [], water = { open: request => { seen.push(request); return waterAnswer(request); } };
  assert.match(openView({ view: "living_water", subject: "box breathing" }, { water }).answer, /three minutes\. Follow the ring/); openView({ view: "living_water" }, { water }); assert.deepEqual(seen, [{ breathe: "box", minutes: 3 }, {}]);
  assert.match(waterAnswer({ breathe: "slow", minutes: 1 }), /one minute/); assert.match(waterAnswer({ breathe: "slow", minutes: 2 }), /^Let's breathe together for two minutes\./, "asked for two minutes, she used to lead one"); assert.match(doneWords(1), /1 slow breath\./); assert.match(CARE, /light-headed/);
});

test("colour follows the clock and the hand, never the number of pictures drawn", () => {
  const poured = fps => { let sum = 0; for (let i = 0; i < fps * 12; i++) sum += drift(i / fps, 1 / fps, i).much; return sum; };
  assert.ok(Math.abs(poured(60) - poured(15)) < 0.01, "slow pictures poured in more"); assert.ok(drift(5, 0, 0).much === 0);
  for (let i = 0; i < 4000; i++) { const d = drift(i / 7, 0.25, i); assert.ok(d.x > 0.1 && d.x < 0.9 && d.y > 0.1 && d.y < 0.9 && d.much < 0.4 && LIGHTS[d.light % LIGHTS.length], JSON.stringify(d)); }
  const drag = (steps, aspect) => { let sum = 0; for (let i = 0; i < steps; i++) sum += stroke(0.5 / steps, 0.1 / steps, aspect, true).much; return sum; };
  for (const aspect of [0.46, 1.6]) assert.ok(Math.abs(drag(20, aspect) - drag(200, aspect)) < 1e-9, "a slow finger flooded the pool");
  assert.ok(stroke(0.02, 0, 1.6, true).much > stroke(0.02, 0, 1.6, false).much); assert.ok(stroke(1, 1, 1.6, true).much < 1);
});

test("an untouched phone comes to rest slowly, and moves again when it is opened or a session ends", () => {
  assert.equal(ease(0), 1); assert.equal(ease(REST_AFTER), 0); assert.equal(ease(REST_AFTER + 60), 0); let was = 1; for (let t = 0; t <= REST_AFTER; t += 0.1) { assert.ok(ease(t) <= was && was - ease(t) < 0.05); was = ease(t); }
  const view = read("../ui/water-view.mjs"); assert.match(view, /drawn = 0; quiet = clock; if \(water\)/); assert.match(view, /session = null; quiet = clock;/);
  assert.match(view, /const gone = Math\.max\(0,/, "the first picture can come from before the page was opened");
});
