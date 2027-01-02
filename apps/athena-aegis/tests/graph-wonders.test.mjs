// GRAPH-2: endless patterns, chaos, famous shapes, everyday questions and the
// owner's own numbers. What the Graphs view shows beside formulas.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { GROW, JULIAS, NARROW, PLACES, aheadInFlight, behindInFlight, bigWords, eyeOf, fixed, pathOf, plain, sizeOf, stepsFrom } from "../ui/graph-deep.mjs";
import { LIFE, lifeById, lifeStart, paidOff, saved, throwPath } from "../ui/graph-life.mjs";
import { lineThrough, numberFacts, parseNumbersRequest, readNumber, readNumbers } from "../ui/graph-numbers.mjs";
import { FLOWS, SHAPES, createPair, flowById, flowPath, shapeById } from "../ui/graph-space.mjs";
import { TABS, THINGS, graphsAnswer, parseGraphRequest, thingById } from "../ui/graph-things.mjs";

const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`), read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("every place to fly to lies on the figure, with something to see around it", () => {
  assert.equal(plain(fixed("-0.75")), -0.75); assert.equal(fixed(NaN), 0n, "a view closed while it opens has no width: no step, and no error"); assert.equal(fixed(Infinity), 0n); assert.equal(fixed("0.1") * 10n > fixed("1") - 100n, true, "200 digits are kept");
  for (const place of PLACES) {
    const path = pathOf(fixed(place.re), fixed(place.im), 6000); assert.ok(place.wide >= NARROW);
    const round = Array.from({ length: 24 }, (_, i) => stepsFrom(path, Math.cos(i * Math.PI / 12) * place.wide * 0.45, Math.sin(i * Math.PI / 12) * place.wide * 0.3, 6000)), away = round.filter(n => n < 6000);
    assert.ok(away.length > 12, `${place.id}: the dots around it run away`); assert.ok(path.length / 2 > 1.5 * Math.max(...away), `${place.id}: the middle outlasts them`); assert.ok(new Set(away).size > 4, `${place.id}: and not all at once`);
  }
});
test("a dot beside the path is counted as exactly as if it were followed itself", () => {
  for (const { id, re, im, wide } of PLACES) {
    const path = pathOf(fixed(re), fixed(im), 5000); let same = 0, all = 0;
    for (let i = 0; i < 12; i++) { const x = Math.cos(i * 2.4) * wide * 0.4, y = Math.sin(i * 2.4) * wide * 0.4, own = pathOf(fixed(re) + fixed(x), fixed(im) + fixed(y), 5000), left = own.length / 2 - 1, quick = stepsFrom(path, x, y, 5000); if (left >= 5000) continue; all++; if (Math.abs(left - quick) <= 1) same++; }
    assert.ok(all > 4, id); assert.equal(same, all, id);
  }
});
test("a Julia set turns around a point its rule leaves alone", () => {
  for (const { name, x, y } of JULIAS) { const e = eyeOf({ x, y }); near(e.x ** 2 - e.y ** 2 + x, e.x, 1e-12); near(2 * e.x * e.y + y, e.y, 1e-12); assert.ok(2 * Math.hypot(e.x, e.y) > 1, `${name}: and pushes the rest away`); }
});
test("depth is told in things people know", () => {
  assert.equal(sizeOf(10), null); assert.equal(sizeOf(1e9 / 0.3 * 1.39).name, "the Sun"); assert.deepEqual(bigWords(4.3e6), { much: 4.3, name: "million" }); assert.deepEqual(bigWords(1e30), { much: 1, name: "nonillion" }); assert.deepEqual(bigWords(740), { much: 740, name: "" });
  let last = 0; for (let z = 40; z < 1e30; z *= 7) { const s = sizeOf(z); assert.ok(s?.name && s.times >= 1, String(z)); last++; } assert.ok(last > 30);
});

test("money is worked out the way a bank does it", () => {
  near(saved({ start: 1000, monthly: 0, rate: 12 }, 1), 1000 * 1.01 ** 12); near(saved({ start: 100, monthly: 50, rate: 0 }, 2), 1300); let by = 1000; for (let i = 0; i < 360; i++) by = by * (1 + 0.05 / 12) + 200; near(saved({ start: 1000, monthly: 200, rate: 5 }, 30), by, 1e-3);
  const d = paidOff({ owed: 20000, rate: 7, pay: 400 }), months = -Math.log(1 - 20000 * 0.07 / 12 / 400) / Math.log(1 + 0.07 / 12); assert.equal(d.months, Math.ceil(months)); assert.equal(paidOff({ owed: 1200, rate: 0, pay: 100 }).months, 12); assert.equal(paidOff({ owed: 100000, rate: 12, pay: 1000 }), null, "it would never end");
  assert.match(lifeById("loan").facts({ owed: 100000, rate: 12, pay: 900 })[0], /never gets smaller/); const more = lifeById("offers"); assert.match(more.facts({ a: 20, b: 0.15, c: 35, d: 0.05 })[0], /^At 150 they cost the same/); assert.deepEqual(more.facts({ a: 10, b: 1, c: 20, d: 2 }), ["The first is cheaper, however many you take."]); assert.deepEqual(more.facts({ a: 10, b: 1, c: 10, d: 1 }), ["They cost the same."]);
});
test("a ball flies as physics says", () => {
  const free = throwPath({ speed: 20, angle: 45 }, false).at(-1); near(free.x, 400 / 9.80665, 0.01); near(free.t, 2 * 20 * Math.SQRT1_2 / 9.80665, 0.01); const air = throwPath({ speed: 45, angle: 35 }).at(-1); assert.ok(air.x > 95 && air.x < 130, `a home run lands at about 120 m, not ${air.x}`);
});
test("each everyday question has a picture that fits and words that are true for it", () => {
  for (const story of LIFE) for (const end of ["value", "min", "max"]) {
    const k = Object.fromEntries(story.sliders.map(s => [s.id, s[end]])), f = story.frame(k); assert.ok(f.x1 > f.x0 && f.y1 > f.y0 && Object.values(f).every(Number.isFinite), `${story.id} ${end}`); for (const text of story.facts(k)) assert.doesNotMatch(text, /NaN|undefined|Infinity|null/, `${story.id} ${end}`);
    if (end === "value") assert.ok(story.curves.every(([, fn]) => Number.isFinite(fn((f.x0 + f.x1) / 2, k)) || Number.isFinite(fn(f.x0 + (f.x1 - f.x0) * 0.1, k))), story.id);
  }
  assert.deepEqual(lifeStart(lifeById("coffee")), { cup: 95, at: 15, half: 5 }); assert.match(lifeById("coffee").facts({ cup: 95, at: 15, half: 5 })[0], /about 31 mg/);
});

test("numbers are read the way people write them", () => {
  for (const [text, n] of [["1,200", 1200], ["$1,200.50", 1200.5], ["1.200,50 €", 1200.5], ["-3", -3], ["−3", -3], ["12%", 12], ["3.5", 3.5]]) near(readNumber(text), n); assert.ok(!Number.isFinite(readNumber("abc")));
  assert.deepEqual(readNumbers("12, 15, 18").values, [12, 15, 18]); assert.deepEqual(readNumbers("Rent: $900\nFood: $450").names, ["Rent", "Food"]); assert.deepEqual(readNumbers("Month\tSales\nJan\t12\nFeb\t15").values, [12, 15], "the heading is no number"); assert.deepEqual(readNumbers("2019 12\n2020 15\n2021 19").names, ["2019", "2020", "2021"], "years are names");
  const points = readNumbers("1\t2\n2\t4\n3\t6"); assert.equal(points.kind, "pairs"); assert.deepEqual(points.ys, [2, 4, 6]); assert.equal(readNumbers("hello"), null); assert.equal(readNumbers("7"), null); assert.equal(readNumbers(Array.from({ length: 80 }, (_, i) => `A${i} ${i}`).join("\n")).short, 20);
});
test("what is said about the numbers is worked out from them", () => {
  const words = text => numberFacts(readNumbers(text)).map(f => f.text); assert.deepEqual(words("12, 15, 18, 21"), ["The highest is 21, at place 4.", "The lowest is 12, at place 1.", "Together they make 66.", "The average is 16.5.", "It goes up by about 3 each time.", "If that went on, the next one would be about 24."]);
  assert.ok(words("Rent 900\nFood 450\nCar 300\nFun 100").every(w => !/each time/.test(w)), "things without an order have no trend"); assert.deepEqual(words("5, 5, 5"), ["They are all 5."]); assert.ok(words("50%, 30%, 20%").every(w => !/Together/.test(w)));
  const fit = lineThrough([1, 2, 3], [3, 5, 7]); near(fit.slope, 2); near(fit.at0, 1); near(fit.share, 1); assert.deepEqual(numberFacts(readNumbers("1\t5\n2\t1\n3\t5")).map(f => f.text), ["The points do not follow a straight line."]);
});

test("the shapes are the ones they are called", () => {
  const at = (id, u, v, k) => shapeById(id).at(u, v, k), same = (a, b, why) => a.forEach((x, i) => near(x, b[i], 1e-9));
  same(at("strip", 0, 0.7), at("strip", 2 * Math.PI, -0.7), "once round, the other side"); same(at("ring", 0, 1), at("ring", 2 * Math.PI, 1)); same(at("bottle", 0, 1), at("bottle", 2 * Math.PI, Math.PI - 1), "the end meets the beginning turned over"); same(at("shell", 1 + 2 * Math.PI, 0.4).map((x, i) => i === 1 ? 0 : x / Math.exp(0.135 * 2 * Math.PI)), at("shell", 1, 0.4).map((x, i) => i === 1 ? 0 : x));
  // Bending the soap film stretches nothing: small steps on it keep their length.
  const step = (k, du, dv) => { const a = at("film", 0.7, 0.4, k), b = at("film", 0.7 + du, 0.4 + dv, k); return Math.hypot(...a.map((x, i) => x - b[i])); }; for (const k of [0.3, 0.6, 1]) { near(step(k, 1e-4, 0), step(0, 1e-4, 0), 1e-9); near(step(k, 0, 1e-4), step(0, 0, 1e-4), 1e-9); }
  for (const s of SHAPES) for (let i = 0; i <= 20; i++) for (let j = 0; j <= 10; j++) { const p = s.at(s.u[0] + (s.u[1] - s.u[0]) * i / 20, s.v[0] + (s.v[1] - s.v[0]) * j / 10, 0.5); assert.ok(p.every(Number.isFinite) && Math.hypot(...p) < 6, s.id); }
});
test("chaos stays in the room, and a hair's breadth grows until it fills it", () => {
  for (const flow of FLOWS) {
    const path = flowPath(flow, 9000); for (let i = 0; i < 9000; i++) assert.ok(Math.hypot(path[i * 4], path[i * 4 + 1], path[i * 4 + 2]) < 5 && path[i * 4 + 3] <= 1, flow.id);
    const pair = createPair(flow, flow.hair); assert.ok(pair.apart < 0.011, flow.id); let n = 0; while (pair.apart * flow.size < 1 && n < 60000) { pair.step(20); n += 20; } assert.ok(pair.apart * flow.size >= 1, `${flow.id}: ${pair.apart}`);
  }
  assert.ok(flowById("butterfly"));
});

test("what the owner says opens the right thing, and ordinary talk opens nothing", () => {
  for (const [text, thing, fly] of [["show me the Mandelbrot set", "mandelbrot", false], ["fly into the mandelbrot set", "mandelbrot", true], ["Fly into the Mandelbrot set", "mandelbrot", true], ["Athena, can you show me a fractal?", "mandelbrot", false], ["show me a Möbius strip", "strip"], ["draw a klein bottle please", "bottle"], ["show me the butterfly effect", "butterfly"], ["open the julia sets", "julia"]]) { const got = parseGraphRequest(text); assert.equal(got?.thing, thing, text); if (fly !== undefined) assert.equal(got.fly, fly, text); }
  assert.deepEqual(parseGraphRequest("plot sin(x)"), { formula: "sin(x)" }); assert.deepEqual(parseGraphRequest("make a bar chart of rent 900, food 450"), { numbers: "rent 900, food 450", look: "bars" }); assert.deepEqual(parseGraphRequest("make a line chart of rent 900, food 450"), { numbers: "rent 900, food 450", look: "line" }); assert.deepEqual(parseNumbersRequest("chart 12, 15, 18"), { numbers: "12, 15, 18" });
  for (const text of ["who was Mandelbrot", "what is the butterfly effect", "show me a butterfly", "show me the ring", "my loan is killing me", "draw a chart of my 3 best ideas", "plot 3 heroes and 2 villains in a story", "draw a diagram of how 2 pumps work", "show me my savings goals", "tell me about the Möbius strip", "chart my 2024 goals", "the apple is on the table", "show me a knot for my tie"]) assert.equal(parseGraphRequest(text), null, text);
  assert.equal(graphsAnswer({ thing: "mandelbrot" }), "Here you are: the Mandelbrot set. Fly in as deep as you like."); assert.match(graphsAnswer({ numbers: "1, 2, 3" }), /as a chart/);
});
test("the list, its pictures and its texts are whole", () => {
  assert.equal(new Set(THINGS.map(t => t.id)).size, THINGS.length); for (const t of THINGS) assert.ok(t.name && t.line && TABS.some(([id]) => id === t.tab) && thingById(t.id) === t, t.id);
  // The width of a WebP stands at a fixed place in the file.
  const wide = name => { const b = readFileSync(new URL(`../ui/assets/graphs/${name}.webp`, import.meta.url)), kind = b.toString("latin1", 12, 16); return kind === "VP8 " ? b.readUInt16LE(26) & 0x3fff : kind === "VP8X" ? b.readUIntLE(24, 3) + 1 : (b.readUInt32LE(21) & 0x3fff) + 1; };
  assert.equal(wide("list"), THINGS.length * 96, "run release/graph_pictures.mjs again"); assert.equal(wide("places"), PLACES.length * 240, "run release/graph_pictures.mjs again"); assert.ok(existsSync(new URL("../ui/assets/abilities/graphs.webp", import.meta.url)));
  const view = read("../ui/graph-view.mjs"), html = read("../ui/index.html"); for (const name of ["deep", "tabs", "fly", "save"]) assert.ok(html.includes(`data-graph="${name}"`), name); assert.match(view, /restWhenClosed\(root, ui\.deep/); assert.match(read("../ui/graph-deep-scene.mjs"), /pace\.next\(loop\); if \(!pace\.due\(now\)\) return;/);
});

test("a flight always has a sharp picture around what is seen, however fast the graphics card", () => {
  // Alien, 2026-12-23: its card finished every picture at once, ran on to the goal, and the way there was a blur and then one colour.
  for (const [kept, perPicture] of [[5, 1], [5, 40], [3, 1], [3, 12]]) {
    const goal = 3e-11; let view = 3.7, widths = [3.7], busy = 0, worst = 1, pictures = 0;
    for (let frame = 0; view > goal * 1.0005; frame++) {
      view = Math.max(goal, view * 2 ** -(0.62 / 144));
      if (busy) { if (--busy === 0) { widths.push(pictures); pictures = 0; while (widths.length > kept) { const old = widths.slice(0, -1), behind = behindInFlight(old, view); widths.splice(behind >= 0 ? behind : old.indexOf(old.reduce((a, b) => Math.abs(Math.log2(b / view)) > Math.abs(Math.log2(a / view)) ? b : a)), 1); } } }
      if (!busy) { const w = aheadInFlight(widths, view, goal, kept); if (w) { pictures = w; busy = perPicture; } }
      const around = widths.filter(w => w >= view * 0.999); assert.ok(around.length, `kept ${kept}: nothing around what is seen at ${view}`); worst = Math.max(worst, Math.min(...around) / view);
      assert.ok(widths.length <= kept && Math.min(...widths) >= view * GROW ** (kept - 1) * 0.99, `kept ${kept}: ran ahead to ${Math.min(...widths)} at ${view}`);
    }
    assert.ok(worst < (perPicture > 20 ? 2.4 : 1 / GROW + 0.02), `kept ${kept}, ${perPicture} pictures of the screen for one of hers: enlarged ${worst} times`); assert.ok(widths.includes(goal), "the goal itself is there on arriving");
  }
  assert.equal(aheadInFlight([], 2, 1e-9, 5), 2); assert.equal(aheadInFlight([2, 2 * GROW], 2, 2 * GROW, 5), 0); assert.equal(behindInFlight([4, 3, 1], 2), 0); assert.equal(behindInFlight([4, 1], 2), -1);
});

// DEEP-UNSIZED-1: the owner left Graphs while the endless pattern loaded, so it was seated on a screen without a
// size. 0 / 0 made its width NaN, and the sentence about how big the figure is threw "undefined is not iterable".
test("a pattern asked for before its screen has a size keeps real numbers", () => {
  assert.equal(sizeOf(NaN), null); assert.equal(sizeOf(undefined), null); assert.equal(sizeOf(-5), null); assert.equal(sizeOf(0), null); assert.ok(sizeOf(Infinity) === null || sizeOf(Infinity).name);
  const scene = read("../ui/graph-deep-scene.mjs");
  assert.match(scene, /const tall = \(\) => W \? H \/ W : 0\.72/, "no shape yet is not 0 / 0");
  assert.match(scene, /whole\(\{ point = null, instant = true \} = \{\}\) \{ unseated = W \? null : \{ point \};/, "it remembers that it was seated without a size");
  assert.match(scene, /if \(unseated\) \{ const again = unseated; unseated = null; scene\.whole\(again\); \}/, "and is seated again when the screen gets one");
});
