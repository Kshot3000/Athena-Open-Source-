/**
 * GRAPH-1: reads formulas and works out what is true of them. No drawing.
 *
 * math.js (Apache-2.0) turns text into a tree and finds slopes. The tree
 * is then rebuilt here from a short list of allowed parts into plain
 * functions, so a formula can only ever be arithmetic. No eval, no model:
 * every number she says about a graph is computed from it.
 */
let derivative = null, parse = null, coming = null;
/** math.js takes a phone a moment to set up, so it is read after the home screen.
 *  app.js asks for it with her answers, and no question goes on before those are here. */
export const readMath = () => coming ??= import("./vendor/mathjs/mathjs.min.js").then(math => { ({ derivative, parse } = math); }).catch(error => { coming = null; throw error; });
// Tests and tools without a screen have it from the start.
if (typeof document === "undefined") await readMath();

const gamma = n => { if (n < 0 || n > 170 || !Number.isInteger(n)) return NaN; let out = 1; for (let i = 2; i <= n; i++) out *= i; return out; };
const FUNCTIONS = Object.freeze({ __proto__: null,
  sin: Math.sin, cos: Math.cos, tan: Math.tan, sec: x => 1 / Math.cos(x), csc: x => 1 / Math.sin(x), cot: x => 1 / Math.tan(x), asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, exp: Math.exp, log: Math.log, log10: Math.log10, log2: Math.log2, sqrt: x => x < 0 ? NaN : Math.sqrt(x), cbrt: Math.cbrt,
  abs: Math.abs, floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign, min: Math.min, max: Math.max, mod: (a, b) => a - b * Math.floor(a / b), atan2: Math.atan2,
});
const CONSTANTS = Object.freeze({ __proto__: null, pi: Math.PI, e: Math.E, tau: Math.PI * 2 });
const AXES = new Set(["x", "y", "z", "r", "theta", "t"]);
export const LIMIT = Object.freeze({ length: 160, nodes: 120, curves: 4, sliders: 4 });
export class GraphError extends Error {}
const fail = text => { throw new GraphError(text); };

/** Words and typeset signs to plain formula text. */
export function plainMath(text) {
  return String(text).normalize("NFC").replace(/[−–—]/g, "-").replace(/[×·⋅∙]/g, "*").replace(/÷/g, "/").replace(/π/g, " pi ").replace(/θ/g, " theta ").replace(/√\s*\(/g, "sqrt(").replace(/√\s*([a-z0-9.]+)/gi, "sqrt($1)")
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, d => `^${[...d].map(c => "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c)).join("")}`).replace(/\*\*/g, "^").toLowerCase()
    .replace(/\bsquare root of (\([^()]*\)|[a-z0-9.]+)/g, (_, a) => `sqrt(${a})`).replace(/\bcube root of (\([^()]*\)|[a-z0-9.]+)/g, (_, a) => `cbrt(${a})`).replace(/\be to the (?:power (?:of )?)?(\([^()]*\)|-?[a-z0-9.]+)/g, "exp($1)")
    .replace(/\s+squared\b/g, "^2").replace(/\s+cubed\b/g, "^3").replace(/\s+to the (?:power (?:of )?)?(-?[a-z0-9.]+)(?:th)?/g, "^($1)").replace(/\bplus\b/g, "+").replace(/\bminus\b/g, "-").replace(/\btimes\b/g, "*").replace(/\b(?:divided by|over)\b/g, "/").replace(/\bequals\b/g, "=")
    .replace(/\b(?:sine|sin) (?:of )/g, "sin ").replace(/\b(?:cosine|cos) (?:of )/g, "cos ").replace(/\b(?:tangent|tan) (?:of )/g, "tan ")
    // "log" is base ten, as on a calculator; "ln" is the natural one.
    .replace(/\blog(?=\s*\(|\s+[a-z0-9])/g, "log10").replace(/\bln\b/g, "log").replace(/\barc(sin|cos|tan)\b/g, "a$1").replace(/\|([^|]+)\|/g, "abs($1)")
    .replace(/\b(sin|cos|tan|sec|csc|cot|asin|acos|atan|sinh|cosh|tanh|exp|log10|log2|log|sqrt|cbrt|abs)\s+((?:\d+(?:\.\d+)?)?[a-z]+(?:\^\d+)?|\d+(?:\.\d+)?)(?!\s*\()/g, "$1($2)").replace(/\s+/g, " ").trim();
}

/** Check a tree and settle "x(x+1)" as a product, since x is no function. */
function tidy(node) {
  let count = 0;
  const walked = node.transform(part => {
    if (++count > LIMIT.nodes) fail("That formula is too long for me to draw.");
    if (part.type === "FunctionNode" && !(part.fn.name in FUNCTIONS)) {
      if (part.args.length === 1 && /^(?:[a-z]|theta|pi)$/.test(part.fn.name ?? "")) return parse(`${part.fn.name}*(${part.args[0].toString()})`);
      fail(`I don't know the function "${String(part.fn.name).slice(0, 20)}".`);
    }
    return part;
  });
  walked.traverse(part => {
    if (part.type === "SymbolNode" && !(part.name in FUNCTIONS) && !(part.name in CONSTANTS) && !AXES.has(part.name) && !/^[a-z]$/.test(part.name)) fail(`I don't know what "${part.name.slice(0, 20)}" means here.`);
    if (!["ConstantNode", "SymbolNode", "OperatorNode", "ParenthesisNode", "FunctionNode"].includes(part.type)) fail("I can only draw formulas made of numbers, letters and functions.");
    if (part.type === "ConstantNode" && typeof part.value !== "number") fail("I can only draw formulas made of numbers, letters and functions.");
  });
  return walked;
}
const bare = node => node.type === "ParenthesisNode" ? bare(node.content) : node;
/** x^(1/3) of a negative number is real; computers usually say it is not. */
function oddRoot(node) {
  const n = bare(node); if (n.type !== "OperatorNode" || n.op !== "/") return null;
  const [p, q] = n.args.map(bare).map(a => a.type === "ConstantNode" ? a.value : NaN);
  return Number.isInteger(p) && Number.isInteger(q) && Math.abs(q) % 2 === 1 ? { p, q } : null;
}
/** Tree to a function of a scope object. */
function build(node) {
  switch (node.type) {
    case "ConstantNode": { const v = node.value; return () => v; }
    case "ParenthesisNode": return build(node.content);
    case "SymbolNode": { const { name } = node; if (name in CONSTANTS) { const v = CONSTANTS[name]; return () => v; } if (name in FUNCTIONS) fail(`"${name}" needs something in brackets after it.`); return s => s[name]; }
    case "FunctionNode": { const call = FUNCTIONS[node.fn.name], args = node.args.map(build), [a, b] = args; if (!args.length) fail(`"${node.fn.name}" needs something in brackets after it.`); return args.length === 1 ? s => call(a(s)) : args.length === 2 ? s => call(a(s), b(s)) : s => call(...args.map(f => f(s))); }
    case "OperatorNode": {
      const [a, b] = node.args.map(build);
      if (node.args.length === 1) { if (node.op === "-") return s => -a(s); if (node.op === "+") return a; if (node.op === "!") return s => gamma(a(s)); }
      if (node.op === "+") return s => a(s) + b(s); if (node.op === "-") return s => a(s) - b(s); if (node.op === "*") return s => a(s) * b(s); if (node.op === "/") return s => a(s) / b(s);
      if (node.op === "^") { const root = oddRoot(node.args[1]); if (root) return s => { const v = a(s), r = Math.abs(v) ** (root.p / root.q); return v < 0 && root.p % 2 ? -r : r; }; return s => a(s) ** b(s); }
    }
  }
  return fail("I can only draw formulas made of numbers, letters and functions.");
}
const letters = node => { const out = new Set(); node.traverse((part, path) => { if (part.type === "SymbolNode" && path !== "fn" && !(part.name in CONSTANTS) && !(part.name in FUNCTIONS)) out.add(part.name); }); return out; };
const POWERS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
/** A tree as people write it: x² − 3. */
export function pretty(node) {
  return node.toString({ parenthesis: "auto", implicit: "hide", handler: (part, options) => part.type === "OperatorNode" && part.op === "^" && bare(part.args[1]).type === "OperatorNode" ? `${/^(?:Constant|Symbol|Function)Node$/.test(part.args[0].type) ? part.args[0].toString(options) : `(${bare(part.args[0]).toString(options)})`}^(${bare(part.args[1]).toString(options)})` : undefined }).replace(/\blog10\b/g, "LOG").replace(/\blog\b/g, "ln").replace(/LOG/g, "log").replace(/ ?\^ ?(\d+)(?![.\d])/g, (_, d) => [...d].map(c => POWERS[c]).join("")).replace(/ \* /g, "·").replace(/ ?\^ ?/g, "^").replace(/(\d) (?=[a-z(])/g, "$1").replace(/ \/ /g, "/").replace(/-/g, "−").replace(/(?<![a-z])theta\b/g, "θ").replace(/(?<![a-z])pi\b/g, "π").replace(/\bsqrt\(/g, "√(");
}
/** The same, for a voice. */
export function spoken(text) {
  return text.replace(/√\(/g, " the square root of (").replace(/²/g, " squared").replace(/³/g, " cubed").replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, d => ` to the power ${[...d].map(c => POWERS.indexOf(c)).join("")}`).replace(/\^/g, " to the power ").replace(/−/g, " minus ").replace(/\+/g, " plus ").replace(/·/g, " times ").replace(/\//g, " over ").replace(/=/g, " equals ")
    .replace(/\bsin\b/g, "sine").replace(/\bcos\b/g, "cosine").replace(/\btan\b/g, "tangent").replace(/\bln\b/g, "natural log").replace(/\bexp\(/g, "e to the power (").replace(/θ/g, "theta").replace(/π/g, "pi").replace(/(sine|cosine|tangent|log)\(/g, "$1 of (").replace(/[()]/g, " ").replace(/\s+/g, " ").trim();
}

/** One formula to { kind, f, label, sliders }. Kinds: curve y=f(x), polar
 * r=f(θ), level f(x,y)=0, surface z=f(x,y). Throws GraphError. */
export function readFormula(source) {
  const text = plainMath(source); if (!text) fail("Type a formula, such as sin(x)."); if (text.length > LIMIT.length) fail("That formula is too long for me to draw.");
  const sides = text.replace(/^f\s*\(\s*x\s*\)\s*=/, "y =").replace(/^f\s*\(\s*x\s*,\s*y\s*\)\s*=/, "z =").split("="); if (sides.length > 2) fail("I can only read one equals sign.");
  let trees; try { trees = sides.map(side => { if (!side.trim()) fail("One side of the equals sign is empty."); return tidy(parse(side)); }); } catch (error) { if (error instanceof GraphError) throw error; fail("I could not read that as a formula. Check the brackets."); }
  let [left, right] = trees, name = null;
  if (right && left.type === "SymbolNode" && ["y", "z", "r"].includes(left.name) && !letters(right).has(left.name)) name = left.name;
  else if (right && right.type === "SymbolNode" && ["y", "z", "r"].includes(right.name) && !letters(left).has(right.name)) { name = right.name; right = left; }
  const body = right ? name ? right : null : left, used = body ? letters(body) : new Set([...letters(left), ...letters(right)]);
  const kind = !body ? "level" : name === "r" || used.has("theta") ? "polar" : name === "z" || !right && used.has("x") && used.has("y") ? "surface" : name === "y" && used.has("y") ? "level" : "curve";
  const own = { curve: ["x"], polar: ["theta"], level: ["x", "y"], surface: ["x", "y"] }[kind], sliders = [...used].filter(l => !own.includes(l)).sort();
  const stray = sliders.find(l => l !== "t" && AXES.has(l)); if (stray) fail(kind === "level" && stray === "z" ? "I can draw z = something in x and y, but not that shape." : `I don't know what to do with "${stray}" there.`);
  if (sliders.length > LIMIT.sliders) fail(`I can only take ${LIMIT.sliders} extra letters.`);
  if (kind === "level" && !used.has("x") && !used.has("y")) fail("There is no x or y in that.");
  const run = body ? build(body) : ((a, b) => s => a(s) - b(s))(build(left), build(right));
  const label = body ? `${{ curve: "y", polar: "r", surface: "z" }[kind]} = ${pretty(body)}` : `${pretty(left)} = ${pretty(right)}`;
  let slope = ""; if (kind === "curve") try { const text = pretty(derivative(body, "x")); if (!/\d\.\d{4}/.test(text) && text.length < 48) slope = text; } catch { /* Some have no written slope. */ }
  const f = kind === "curve" ? (x, k) => run({ ...k, x }) : kind === "polar" ? (theta, k) => run({ ...k, theta }) : (x, y, k) => run({ ...k, x, y });
  return Object.freeze({ kind, f, label, slope, sliders, source: String(source).trim() });
}
/** Several formulas split on "and" or commas outside brackets. */
export function readFormulas(source) {
  const parts = []; let depth = 0, from = 0; const text = String(source).replace(/\s+(?:and|vs\.?|versus|with)\s+/gi, " ; ");
  for (let i = 0; i <= text.length; i++) { const c = text[i]; if (c === "(") depth++; else if (c === ")") depth--; if (i === text.length || (c === ";" || c === "," || c === "\n") && depth <= 0) { if (text.slice(from, i).trim()) parts.push(text.slice(from, i)); from = i + 1; } }
  if (!parts.length) fail("Type a formula, such as sin(x)."); if (parts.length > LIMIT.curves) fail(`I can draw ${LIMIT.curves} at once.`);
  const all = parts.map(readFormula);
  if (all.some(g => g.kind === "surface") && all.length > 1) fail("I draw one 3D surface at a time.");
  if (new Set(all.flatMap(g => g.sliders)).size > LIMIT.sliders) fail(`I can only take ${LIMIT.sliders} extra letters.`);
  return all;
}

/** Fill single missing points, such as sin(x)/x at 0, with the value both
 * sides agree on. A pole does not settle as it is approached, so it stays. */
export function mend(f, reach) {
  return x => { const y = f(x); if (Number.isFinite(y)) return y; const e = reach * 1e-3, near = [f(x - e), f(x + e), f(x - 2 * e), f(x + 2 * e)]; return near.every(Number.isFinite) && Math.max(...near) - Math.min(...near) <= 1e-4 * (Math.abs(near[0]) + 1e-9) ? (near[0] + near[1]) / 2 : NaN; };
}
/** Zeros and turning points of a curve in view, by search then halving. */
export function features(given, from, to, steps = 1600) {
  const f = mend(given, (to - from) / steps);
  let resting = false; const zeros = [], highs = [], lows = [], width = (to - from) / steps, xs = Array.from({ length: steps + 1 }, (_, i) => from + i * width), ys = xs.map(f), real = ys.filter(Number.isFinite);
  if (!real.length) return { zeros, highs, lows, flat: false, empty: true };
  const big = Math.max(...real.map(Math.abs)), snap = x => { const near = Math.round(x * 1e6) / 1e6; return Math.abs(near) < 1e-6 ? 0 : near; };
  if (Math.max(...real) - Math.min(...real) <= 1e-12 * (1 + big)) return { zeros, highs, lows, flat: true, empty: false };
  const add = (list, x) => { if (!list.some(p => Math.abs(p.x - x) < width * 1.5)) list.push({ x: snap(x), y: snap(f(snap(x))) }); };
  for (let i = 0; i < steps; i++) {
    const a = ys[i], b = ys[i + 1]; if (!Number.isFinite(a) || !Number.isFinite(b)) { if (a === 0) add(zeros, xs[i]); continue; }
    if (a === 0) { if (ys[i - 1] !== 0 && b !== 0) add(zeros, xs[i]); else resting = true; continue; }
    if (a * b < 0) { let lo = xs[i], hi = xs[i + 1], low = a; for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2, v = f(mid); if (v === 0) { lo = hi = mid; break; } if (v * low < 0) hi = mid; else { lo = mid; low = v; } }
      // A jump, as in 1/x or tan, changes sign without reaching zero.
      const x = (lo + hi) / 2; if (Math.abs(f(x)) <= Math.max(1e-9, Math.min(Math.abs(a), Math.abs(b)) * 1e-3 + Math.abs(a - b) * 1e-6)) add(zeros, x); }
  }
  for (let i = 1; i < steps; i++) for (const [list, sign] of [[highs, 1], [lows, -1]]) {
    if (![ys[i - 1], ys[i], ys[i + 1]].every(Number.isFinite)) continue; const [a, b, c] = [ys[i - 1] * sign, ys[i] * sign, ys[i + 1] * sign]; if (!(b >= a && b > c || b > a && b >= c)) continue;
    let lo = xs[i - 1], hi = xs[i + 1]; for (let k = 0; k < 70; k++) { const p = lo + (hi - lo) * 0.382, q = lo + (hi - lo) * 0.618; if (f(p) * sign < f(q) * sign) lo = p; else hi = q; }
    const x = (lo + hi) / 2, y = f(x); if (!Number.isFinite(y) || leaps(f, xs[i - 1], xs[i], ys[i - 1], ys[i]) || leaps(f, xs[i], xs[i + 1], ys[i], ys[i + 1]) || y * sign < b - 1e-9 * (1 + Math.abs(b)) || Math.abs(y - ys[i]) > 4 * (Math.abs(ys[i] - ys[i - 1]) + Math.abs(ys[i] - ys[i + 1])) + 1e-9) continue;
    // Flat shelves, as in floor(x), are not peaks.
    if (Math.abs(b - a) < 1e-13 * (1 + big) && Math.abs(b - c) < 1e-13 * (1 + big)) continue; add(list, x); if (list.at(-1)) { if (!Number.isFinite(list.at(-1).y)) { list.pop(); continue; } const p = list.at(-1); if (Math.abs(f(p.x)) < 1e-9) p.y = 0; if (Math.abs(p.y) < 1e-9 && !zeros.some(z => Math.abs(z.x - p.x) < width * 1.5)) zeros.push({ x: p.x, y: 0 }); }
  }
  zeros.sort((a, b) => a.x - b.x);
  const gaps = xs.filter((x, i) => Number.isFinite(ys[i]) && !Number.isFinite(given(x))).map(snap);
  return { zeros, highs, lows, gaps, resting, flat: false, empty: false };
}
export const number = n => { if (!Number.isFinite(n)) return "undefined"; if (n === 0) return "0"; const size = Math.abs(n); return (size >= 1e6 || size < 1e-3 ? n.toExponential(2).replace("e+", "e") : String(Number(n.toFixed(size >= 1000 ? 0 : size >= 100 ? 1 : size >= 10 ? 2 : 3)))).replace("-", "−"); };
const list = (items, most = 4) => { const shown = items.slice(0, most); return shown.length < 2 ? shown.join("") : `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}`; };

/** What is true of a graph in this view, as sentences. */
export function describe(graph, view, sliders = {}) {
  const lines = [];
  if (graph.kind === "curve") {
    const seen = features(x => graph.f(x, sliders), view.x0, view.x1), span = `between ${number(view.x0)} and ${number(view.x1)}`;
    if (seen.empty) return [{ text: `It has no real value ${span}.` }]; if (seen.flat) return [{ text: "It is a flat line." }];
    lines.push({ mark: "zeros", text: seen.resting ? "For part of this view it is zero, or too small to tell from zero." : seen.zeros.length > 4 ? `It meets zero ${seen.zeros.length} times ${span}.` : seen.zeros.length ? `It meets zero at x = ${list(seen.zeros.map(p => number(p.x)))}.` : `It never reaches zero ${span}.` });
    const top = seen.highs.length === 1 ? seen.highs[0] : null, low = seen.lows.length === 1 ? seen.lows[0] : null;
    if (top) lines.push({ mark: "highs", text: `It peaks at ${number(top.y)}, where x = ${number(top.x)}.` }); else if (seen.highs.length) lines.push({ mark: "highs", text: `It has ${seen.highs.length} peaks in view.` });
    if (low) lines.push({ mark: "lows", text: `It dips to ${number(low.y)}, where x = ${number(low.x)}.` }); else if (seen.lows.length) lines.push({ mark: "lows", text: `It has ${seen.lows.length} dips in view.` });
    if (seen.gaps.length === 1) lines.push({ text: `The formula has no value at exactly x = ${number(seen.gaps[0])}, but both sides lead to the same point.` });
    if (graph.slope) lines.push({ mark: "slope", text: `Its slope is ${graph.slope}.` });
  } else if (graph.kind === "surface") {
    let low = null, top = null; for (let i = 0; i <= 80; i++) for (let j = 0; j <= 80; j++) { const x = view.x0 + (view.x1 - view.x0) * i / 80, y = view.y0 + (view.y1 - view.y0) * j / 80, z = graph.f(x, y, sliders); if (!Number.isFinite(z)) continue; if (!low || z < low.z) low = { x, y, z }; if (!top || z > top.z) top = { x, y, z }; }
    if (!low) return [{ text: "It has no real value in this square." }];
    // Walk uphill and downhill from the best samples to the real ends.
    const climb = (p, sign) => { let step = (view.x1 - view.x0) / 80; for (let i = 0; i < 400 && step > (view.x1 - view.x0) * 1e-7; i++) { const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => { const x = Math.max(view.x0, Math.min(view.x1, p.x + a * step)), y = Math.max(view.y0, Math.min(view.y1, p.y + b * step)); return { x, y, z: graph.f(x, y, sliders) }; }).filter(q => Number.isFinite(q.z) && q.z * sign > p.z * sign).sort((a, b) => (b.z - a.z) * sign)[0]; if (next) p = next; else step /= 2; } return p; };
    top = climb(top, 1); low = climb(low, -1); const wild = Math.abs(top.z) > 1e6 || Math.abs(low.z) > 1e6; if (wild) return [{ text: "Its height passes a million in part of this square, so the drawing may be cut there." }];
    lines.push(top.z - low.z < 1e-9 ? { text: "It is a flat sheet." } : { mark: "ends", low, top, text: `In this square its height runs from about ${number(low.z)} to about ${number(top.z)}.` });
  } else lines.push({ text: graph.kind === "polar" ? "This is drawn by angle: r is how far out it goes in each direction." : "Every point on the line makes the two sides equal." });
  return lines;
}
/** A window that shows the interesting part. */
export function frameFor(graphs, sliders = {}) {
  const g = graphs[0];
  if (g.kind === "surface") return { x0: -5, x1: 5, y0: -5, y1: 5 };
  if (graphs.every(h => h.kind === "polar")) { let far = 0; for (const h of graphs) for (let i = 0; i <= 720; i++) { const r = Math.abs(h.f(i * Math.PI / 180, sliders)); if (r < 1e3) far = Math.max(far, r); } far = (far || 1) * 1.2; return { x0: -far, x1: far, y0: -far, y1: far }; }
  if (graphs.some(h => h.kind !== "curve")) { // widen until the line is inside
    for (const far of [2, 5, 12, 30, 80]) for (const h of graphs.filter(h => h.kind === "level")) { let inside = 0, edge = false, reach = 0; const n = 60; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const at = k => -far + 2 * far * k / n, a = h.f(at(i), at(j), sliders); if (a * h.f(at(i + 1), at(j), sliders) <= 0 || a * h.f(at(i), at(j + 1), sliders) <= 0) { inside++; reach = Math.max(reach, Math.abs(at(i)), Math.abs(at(j))); if (i < 2 || j < 2 || i > n - 3 || j > n - 3) edge = true; } } if (inside > 8 && !edge) { const all = Math.min(far * 1.15, reach * 1.3); return { x0: -all, x1: all, y0: -all, y1: all }; } }
    return { x0: -8, x1: 8, y0: -8, y1: 8 };
  }
  const x0 = -8, x1 = 8, ys = []; for (const h of graphs) for (let i = 0; i <= 400; i++) { const y = h.f(x0 + (x1 - x0) * i / 400, sliders); if (Number.isFinite(y)) ys.push(y); }
  if (!ys.length) return { x0, x1, y0: -5, y1: 5 };
  ys.sort((a, b) => a - b); const at = p => ys[Math.round(p * (ys.length - 1))]; let y0 = at(0.03), y1 = at(0.97);
  // A steep curve would squash its own turning points flat, so keep to the middle.
  if (y1 - y0 > 12) { const keys = graphs.flatMap(h => { const s = features(x => h.f(x, sliders), x0, x1); return [...s.zeros, ...s.highs, ...s.lows].map(p => p.y); }).filter(Number.isFinite); if (keys.length) { const lo = Math.min(...keys), hi = Math.max(...keys), span = Math.max(4, hi - lo); y0 = Math.max(y0, lo - span * 0.7); y1 = Math.min(y1, hi + span * 0.7); } }
  y0 = Math.min(y0, 0); y1 = Math.max(y1, 0); const pad = Math.max(0.6, (y1 - y0) * 0.18); return { x0, x1, y0: y0 - pad, y1: y1 + pad };
}

/** { formula } for "plot sin(x)", { problem } when it was clearly a
 * formula that cannot be read, { formula: "" } to just open, else null. */
export function parseFormulaRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 200 || /[\n\r]/.test(raw)) return null;
  const text = raw.replace(/[’]/g, "'").replace(/\s+/g, " ").replace(/[?.\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would) you )?(?:please )?/i, "").replace(/ please$/i, "").replace(/ (?:in 3d|for me)$/i, "");
  if (/^\/(?:graph|plot)$/i.test(text) || /^(?:open|show(?: me)?|pull up|bring up) (?:the |a )?(?:graphs|graph view|graphing calculator|grapher|plotter)$/i.test(text)) return { formula: "" };
  const command = /^(?:\/(?:graph|plot)|plot|graph)(?: me)?(?: (?:the )?(?:graph|plot|curve|surface|function|equation|line)(?: of| for)?)? (.+)$/i.exec(text) ?? /^(?:draw|show(?: me)?|make|sketch|give me|what does)(?: me)? (?:the |a |an )?(?:3d )?(?:graph|plot|curve|surface)(?: of| for)? (.+)$/i.exec(text), look = /^what does (?:the graph of )?(.+) look like$/i.exec(text), formula = (command ?? look)?.[1]?.replace(/^(?:the )?(?:graph|function|equation|curve|line|surface)(?: of)? /i, "").replace(/ look like$/i, "");
  if (!formula) return null;
  const mathy = /[=^+*/!]|\d\s*[xy]\b|\b(?:a?(?:sin|cos|tan)h?|sec|csc|cot|exp|log(?:2|10)?|sqrt|cbrt|abs|floor|ceil|round|sign)\b/i.test(plainMath(formula));
  if (look && !command && !mathy) return null;
  try { const all = readFormulas(formula); return all.some(g => g.kind === "level" || mathy || /^[^a-z]*[xy][^a-z]*$/i.test(formula)) ? { formula } : null; }
  // Only answer for it when it reads like mathematics, not "plot a course".
  catch (error) { return command && mathy && /\b(?:x|y|theta)\b|[xy](?=[\^+*/=²³)-])/i.test(plainMath(formula)) && error instanceof GraphError ? { formula, problem: error.message } : null; }
}
export function graphAnswer(request) {
  if (request.problem) return `${request.problem} You can fix it in the graph view.`; if (!request.formula) return "The graph view is open. Type a formula, such as sin(x) or z = sin(x)·cos(y).";
  const graphs = readFormulas(request.formula), start = startValues(graphs), view = frameFor(graphs, start);
  return graphs.length > 1 ? `Here are ${list(graphs.map(g => g.label))}.` : [`Here is ${graphs[0].label}.`, ...describe(graphs[0], view, start).map(l => l.text), ...(graphs[0].sliders.length ? [`Move ${list(graphs[0].sliders)} to change it.`] : [])].join(" ");
}
export const startValues = graphs => Object.fromEntries([...new Set(graphs.flatMap(g => g.sliders))].sort().map(l => [l, l === "t" ? 0 : 1]));

/** Round steps for an axis: 1, 2 or 5 times a power of ten. */
export function ticks(from, to, most = 8) { const raw = (to - from) / most, ten = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map(n => n * ten).find(n => n >= raw * 0.999); const out = []; for (let i = Math.ceil(from / step - 1e-9); i * step <= to + step * 1e-9; i++) out.push(i * step); return out; }
/** True where a curve leaps between two samples instead of climbing:
 * halving the gap again and again never makes a leap smaller. */
export function leaps(f, a, b, ya, yb) { const gap = Math.abs(yb - ya); if (!gap) return false; for (let i = 0; i < 24; i++) { const m = (a + b) / 2, y = f(m); if (!Number.isFinite(y)) return true; if (Math.abs(y - ya) > Math.abs(yb - y)) { b = m; yb = y; } else { a = m; ya = y; } } return Math.abs(yb - ya) > gap * 0.5; }

/** The room between a curve and the zero line, from one zero to the next, for the
 *  pair nearest to the middle of the view. Null when there is no such pair. */
export function areaFact(graph, view, sliders = {}) {
  if (graph.kind !== "curve") return null; const f = x => graph.f(x, sliders), { zeros, empty, flat, resting } = features(f, view.x0, view.x1); if (empty || flat || resting || zeros.length < 2) return null;
  const middle = (view.x0 + view.x1) / 2, pairs = zeros.slice(1).map((b, i) => ({ from: zeros[i].x, to: b.x })), best = pairs.reduce((a, b) => Math.abs((b.from + b.to) / 2 - middle) < Math.abs((a.from + a.to) / 2 - middle) - 1e-9 || Math.abs(Math.abs((b.from + b.to) / 2 - middle) - Math.abs((a.from + a.to) / 2 - middle)) <= 1e-9 && b.from > a.from ? b : a), area = areaUnder(f, best.from, best.to);
  return Number.isFinite(area) ? { mark: "area", ...best, area, text: `From ${number(best.from)} to ${number(best.to)} the area between it and the zero line is ${number(Math.abs(area))}.` } : null;
}
/** Simpson's rule on 400 strips; NaN when the curve has a gap there. */
export function areaUnder(given, from, to, strips = 400) { const f = mend(given, (to - from) / strips), wide = (to - from) / strips; let sum = 0; for (let i = 0; i <= strips; i++) sum += f(from + i * wide) * (i === 0 || i === strips ? 1 : i % 2 ? 4 : 2); return sum * wide / 3; }

/** Formulas worth seeing: [name, formula]. */
export const EXAMPLES = Object.freeze([
  ["Landscapes", [["Rings on a pond", "z = sin(sqrt(x^2 + y^2) - 2t)"], ["A drop in water", "z = 8*sin(sqrt(x^2 + y^2))/sqrt(x^2 + y^2)"], ["Hills and valleys", "z = sin(x)*cos(y)"], ["A rolling sea", "z = sin(x + t)*cos(y - t)"], ["The saddle", "z = x^2 - y^2"], ["Two peaks", "z = x*y*e^(-(x^2 + y^2)/4)"], ["Half a ball", "z = sqrt(25 - x^2 - y^2)"]]],
  ["Waves", [["A wave", "sin(x)"], ["Sine and cosine", "sin(x) and cos(x)"], ["Two tones that beat", "sin(x) + sin(1.1x)"], ["Shape your own wave", "a*sin(b*x + c)"], ["A wave on its way", "sin(x - t)"]]],
  ["Curves", [["A parabola", "x^2 - 3"], ["A cubic", "x^3 - 3x"], ["The bell curve", "e^(-x^2)"], ["A fading wave", "sin(x)/x"], ["One divided by x", "1/x"], ["The logarithm", "ln(x)"], ["The tangent", "tan(x)"]]],
  ["Round and round", [["Eight petals", "r = cos(4theta)"], ["A spiral", "r = theta/4"], ["A heart by angle", "r = 1 + cos(theta)"], ["A circle", "x^2 + y^2 = 25"], ["A heart", "(x^2 + y^2 - 1)^3 = x^2*y^3"], ["Islands", "sin(x) + sin(y) = 1"]]],
]);
