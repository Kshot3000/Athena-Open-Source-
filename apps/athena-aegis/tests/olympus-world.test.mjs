// OLYMPUS-3D-1 and WORLD-WAKES-1: the pictures of the mountain, and how the light of the orb runs out over it.
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import test from "node:test";
import { AWAKE, FAIR, cranesAt, drift, runOut, stillness, weatherOver } from "../ui/night.mjs";

const at = path => new URL(`../${path}`, import.meta.url), text = path => readFileSync(at(path), "utf8");

test("every picture the night asks for is here, and together they stay light", () => {
  const names = [...text("ui/night.mjs").matchAll(/assets\/olympus\/([\w-]+\.webp)/g)].map(m => m[1]);
  assert.deepEqual(names.sort(), ["olympus-crag.webp", "olympus-far.webp", "olympus-lights.webp", "olympus-rock.webp", "olympus-sea.webp"]);
  const bytes = names.reduce((sum, name) => sum + statSync(at(`ui/assets/olympus/${name}`)).size, 0);
  assert.ok(bytes < 1.6e6, `${bytes} bytes`);
  assert.ok(existsSync(at("ui/assets/olympus/olympus-still.webp")));
});

test("the still pictures can be drawn again from the same code", () => {
  const line = text("release/olympus/still.mjs").match(/code\.replace\("([^"]+)"/)[1];
  assert.equal(text("ui/night.mjs").split(line).length, 2);
  // What is changed for the tall pictures of the phone must still be there to change.
  for (const [, from] of text("release/olympus/still.mjs").match(/const TALL = (.*);/)[1].matchAll(/\["([^"]+)",/g)) assert.ok(text("ui/night.mjs").includes(from), from);
});

test("the light runs out once and then stays", () => {
  let lit = 0;
  for (let n = 0; n < 60; n++) lit = runOut(lit, .1);
  assert.equal(lit, AWAKE);
  assert.equal(runOut(0, .1, { seen: false }), AWAKE);
});

test("without her brain it waits, comes nearer with the download, and goes on when she wakes", () => {
  const settle = (lit, how) => { for (let n = 0; n < 80; n++) lit = runOut(lit, .1, how); return lit; };
  const none = settle(0, { brought: 0 }), half = settle(none, { brought: .5 }), all = settle(half, { brought: 1 });
  assert.ok(none > 1 && none < half && half < all && all < 2.5);
  const step = runOut(all, .1);
  assert.ok(step > all && step < all + .11);
  assert.equal(settle(all, {}), AWAKE);
  // Her brain was taken away in Settings: the dark comes back slowly, not with a jump.
  assert.ok(runOut(AWAKE, .1, { brought: 0 }) > AWAKE - .2);
});

test("the world is quiet only while the two of them talk, and she brings some of it back when she speaks (TALK-SCENE-1)", () => {
  for (const view of ["home", "chat", "scene"]) assert.equal(stillness(view, "speaking"), 0);
  assert.ok(stillness("voice", "thinking") > stillness("voice", "listening") && stillness("voice", "listening") > stillness("voice", "speaking"));
  assert.ok(stillness("voice", "speaking") > .5);
  // The phone, whose world is a still picture, does the same with the strength of that picture.
  const css = text("ui/olympus.css"), strength = state => Number(css.match(new RegExp(`\\[data-sky\\]\\[data-view=voice\\]${state}::after\\{opacity:([.\\d]+)`))[1]);
  assert.ok(strength("") < strength("\\[data-state=speaking\\]"));
});

test("the weather of her answer comes over Olympus and leaves it as it was", () => {
  for (const icon of ["cloud", "fog", "rain", "sleet", "snow", "storm"]) assert.ok(weatherOver(icon).some(Boolean), icon);
  for (const icon of ["clear", "partly", "", undefined]) assert.equal(weatherOver(icon), null, "a clear sky stays the sky");
  const falls = icon => weatherOver(icon).slice(1, 3).map(Boolean);
  assert.deepEqual([falls("rain"), falls("snow"), falls("cloud")], [[true, false], [false, true], [false, false]], "nothing falls that was not told");
  let now = FAIR; const snow = weatherOver("snow");
  now = drift(now, snow, 16); assert.ok(now[2] > 0 && now[2] < .05, "it starts softly");
  for (let i = 0; i < 600; i++) now = drift(now, snow, 16);
  assert.deepEqual(now, [...snow]);
  for (let i = 0; i < 600; i++) now = drift(now, FAIR, 16);
  assert.deepEqual(now, [...FAIR], "and nothing of it is left");
  assert.deepEqual(drift(FAIR, snow, Infinity), [...snow], "at once where nothing moves");
});

test("with a mouse at the edge no picture of the world ends before the sky", () => {
  const code = text("ui/night.mjs");
  assert.match(code, /s\.x=min\(s\.x,2\.-s\.x\);\n vec4 hill=texture\(picture,s\)/, "the holy rock goes on, mirrored");
  assert.match(code, /card\(farther,vec2\(clamp\(p\.x\+look\.x\*\.0016,FAR\.x,FAR\.z\)/, "and the snow mountains");
});

test("FLOCK-1: nine cranes cross the sky from one side to the other, and then the sky is empty for a while", () => {
  let flying = 0, seen = 0, last = null; const left = .43;
  for (let seconds = 0; seconds < 360; seconds += .5) {
    const fly = cranesAt(seconds, left); seen++; if (!fly) { last = null; continue; } flying++;
    assert.equal(fly.birds.length, 36); const [a, b, c, d] = fly.box;
    for (let nr = 0; nr < 9; nr++) { const [x, y, span, wing] = fly.birds.slice(nr * 4, nr * 4 + 4); assert.ok(x - span > a && x + span < c && y - span > b && y + span < d && Math.abs(wing) <= 1, "inside the box"); assert.ok(y > .15 && y < .52, "over the mountains, under the words at the top"); }
    if (last !== null) assert.ok(fly.birds[0] > last && fly.birds[0] - last < .05, "they never jump"); else assert.ok(fly.birds[0] < left, "they come from outside the picture"); last = fly.birds[0];
  }
  assert.ok(flying / seen > .3 && flying / seen < .5); assert.equal(cranesAt(1, left), null, "the world wakes first"); assert.ok(cranesAt(12, left));
});
