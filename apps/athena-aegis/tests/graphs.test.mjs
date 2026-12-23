import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { EXAMPLES, GraphError, describe, features, frameFor, graphAnswer, leaps, mend, number, parseFormulaRequest, plainMath, readFormula, readFormulas, spoken, startValues, ticks } from "../ui/graph-source.mjs";

const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const at = (text, x, more = {}) => readFormula(text).f(x, more);

test("formulas give the right numbers", () => {
  near(at("2x^2 - 3", 2), 5); near(at("x(x+1)", 3), 12); near(at("-x^2", 3), -9); near(at("2^3^2", 0), 512); near(at("sin x / x", 1), Math.sin(1)); near(at("e^(-x^2)", 1), Math.exp(-1));
  near(at("log(x)", 1000), 3); near(at("ln x", Math.E), 1); near(at("|x| - 2", -5), 3); near(at("x^(1/3)", -8), -2); near(at("x^(2/3)", -8), 4); near(at("√x", 9), 3); near(at("π x", 1), Math.PI); near(at("x² + 1", 3), 10);
  near(at("x squared plus 1", 3), 10); near(at("square root of x", 16), 4); near(at("mod(x, 3)", -1), 2); near(at("a*x + b", 2, { a: 3, b: 1 }), 7); assert.ok(Number.isNaN(at("sqrt(x)", -1)));
  near(readFormula("z = x^2 - y^2").f(3, 2, {}), 5); near(readFormula("x^2 + y^2 = 25").f(3, 4, {}), 0); near(readFormula("r = cos(4theta)").f(Math.PI / 4, {}), -1);
});
test("each formula is drawn as the right kind of thing", () => {
  for (const [text, kind, label] of [["sin(x)", "curve", "y = sin(x)"], ["f(x) = x^2", "curve", "y = x²"], ["x^2 + 1 = y", "curve", "y = x² + 1"], ["x*y", "surface", "z = x·y"], ["z = x", "surface", "z = x"], ["x^2 + y^2 = 25", "level", "x² + y² = 25"], ["x = 2", "level", "x = 2"], ["r = 1 + cos(theta)", "polar", "r = 1 + cos(θ)"], ["e^(x^2)", "curve", "y = e^(x²)"]]) { const g = readFormula(text); assert.equal(g.kind, kind, text); assert.equal(g.label, label); }
  assert.deepEqual(readFormula("a*sin(b*x + t)").sliders, ["a", "b", "t"]); assert.deepEqual(startValues(readFormulas("a*x + t")), { a: 1, t: 0 });
  assert.deepEqual(readFormulas("sin(x), cos(x) and max(x, 2)").map(g => g.label), ["y = sin(x)", "y = cos(x)", "y = max(x, 2)"]);
});
test("a formula can only be arithmetic", () => {
  for (const text of ["import(x)", "constructor(x)", "x.constructor", "[1,2]", "{a:1}", "x = y = 1", "f(x) = g(x) := 2", "\"x\"", "x; y; z; x; y", "sin", "sin()", "", "x +", "a*b*c*d*k*x", `x${"+x".repeat(90)}`, "z^2 + x^2 + y^2 = 1", "__proto__", "x ? 1 : 2", "toString(x)"]) assert.throws(() => readFormulas(text), GraphError, text);
  const bundle = readFileSync(new URL("../ui/vendor/mathjs/mathjs.min.js", import.meta.url), "utf8"); assert.match(bundle.split("\n")[0], /Apache-2\.0/); assert.doesNotMatch(bundle, /new Function|\beval\(/);
});
test("zeros, peaks and dips are real ones", () => {
  const seen = (text, from = -8, to = 8) => { const g = readFormula(text); return features(x => g.f(x, {}), from, to); }, xs = list => list.map(p => p.x);
  const sine = seen("sin(x)"); assert.equal(sine.zeros.length, 5); near(sine.zeros[4].x, 2 * Math.PI); assert.equal(sine.highs.length, 3); assert.equal(sine.lows.length, 3);
  const cubic = seen("x^3 - 3x"); cubic.zeros.forEach((p, i) => near(p.x, [-Math.sqrt(3), 0, Math.sqrt(3)][i])); near(cubic.highs[0].y, 2); near(cubic.lows[0].y, -2);
  assert.deepEqual(xs(seen("x^2").zeros), [0], "a touch counts"); for (const text of ["1/x", "1/(x-1)", "e^(-x^2)", "1/x^2"]) { const s = seen(text); assert.deepEqual(xs(s.zeros), [], text); assert.ok(s.highs.every(p => Number.isFinite(p.y)) && s.lows.length === 0, text); }
  assert.equal(seen("tan(x)").zeros.length, 5, "poles are not zeros"); assert.equal(seen("floor(x)").highs.length, 0); assert.ok(seen("floor(x)").resting); assert.ok(seen("3").flat); assert.ok(seen("sqrt(-1 - x^2)").empty);
  const hole = seen("sin(x)/x"); assert.deepEqual(hole.gaps, [0]); assert.equal(hole.highs.length, 3); near(hole.highs[1].y, 1, 1e-5);
  assert.ok(Number.isNaN(mend(x => 1 / x ** 2 || NaN, 0.01)(NaN))); assert.ok(!Number.isFinite(mend(x => x ? 1 / x ** 2 : NaN, 0.01)(0)));
  assert.ok(leaps(Math.floor, 0.5, 1.5, 0, 1)); assert.ok(!leaps(Math.exp, 5, 6, Math.exp(5), Math.exp(6)));
});
test("what she says is worked out from the graph", () => {
  const words = text => graphAnswer({ formula: text });
  assert.equal(words("x^2 - 3"), "Here is y = x² − 3. It meets zero at x = −1.732 and 1.732. It dips to −3, where x = 0. Its slope is 2·x.");
  assert.match(words("z = sin(x)*cos(y)"), /from about −1 to about 1/); assert.match(words("z = 1/(x*y)"), /passes a million/); assert.match(words("a*x"), /Move a to change it/); assert.match(words("sin(x) and cos(x)"), /y = sin\(x\) and y = cos\(x\)/);
  assert.equal(spoken("y = x² − 3"), "y equals x squared minus 3"); assert.equal(number(-0.5), "−0.5"); assert.deepEqual(ticks(-1, 1, 5), [-1, -0.5, 0, 0.5, 1]);
  assert.deepEqual(describe(readFormula("5"), { x0: -1, x1: 1 }), [{ text: "It is a flat line." }]);
});
test("chat asks open it, and ordinary talk does not", () => {
  for (const [text, formula] of [["plot sin(x)", "sin(x)"], ["Athena, can you graph x^2 - 3 please?", "x^2 - 3"], ["draw the graph of y = 1/x", "y = 1/x"], ["graph z = sin(x)*cos(y)", "z = sin(x)*cos(y)"], ["show me a 3D plot of sin(x*y)", "sin(x*y)"], ["what does e^(-x^2) look like?", "e^(-x^2)"], ["plot x squared", "x squared"], ["plot log(x)", "log(x)"], ["/graph tan(x)", "tan(x)"], ["open the graphing calculator", ""]]) assert.deepEqual(parseFormulaRequest(text), { formula }, text);
  for (const text of ["plot a course to mars", "graph my sales", "plot twist", "graph paper", "what does aspirin look like", "draw a graph of my spending", "draw a flowchart of sin", "the plot of Dune", "graph theory", "plot the story of x", "write a function", "solve x^2 = 4", ""]) assert.equal(parseFormulaRequest(text), null, text);
  assert.match(parseFormulaRequest("plot sin(x").problem, /brackets/); assert.match(parseFormulaRequest("plot foo(x)+1").problem, /foo/); assert.equal(plainMath("2 × x"), "2 * x");
});
test("every example draws and starts in a sensible window", () => {
  for (const [, items] of EXAMPLES) for (const [, text] of items) { const all = readFormulas(text), view = frameFor(all, startValues(all)); assert.ok(view.x1 > view.x0 && view.y1 > view.y0 && Object.values(view).every(Number.isFinite), text); assert.doesNotMatch(graphAnswer({ formula: text }), /undefined|NaN|Infinity/, text); }
  const cubic = frameFor(readFormulas("x^3 - 3x")); assert.ok(cubic.y1 < 12 && cubic.y0 > -12, "its peaks are not squashed flat");
});
test("the view is wired in", () => {
  const read = path => readFileSync(new URL(path, import.meta.url), "utf8"), html = read("../ui/index.html"), view = read("../ui/graph-view.mjs");
  for (const name of view.match(/Object\.fromEntries\(\[([^\]]+)\]/)[1].match(/[a-z]+/g)) assert.ok(html.includes(`data-graph="${name}"`), name);
  assert.ok(html.includes('id="nav-graphs"')); assert.ok(read("../ui/tool-library.mjs").includes('"nav-graphs"')); assert.ok(read("../ui/olympus-entities.mjs").includes('"nav-graphs": "graphs"')); assert.ok(read("../ui/app.js").includes("parseGraphRequest(asked)"));
  assert.match(read("../ui/conversation-store.mjs"), /"graph"/);
});
