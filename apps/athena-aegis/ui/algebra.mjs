/**
 * SCHOOL-MATH-1: equations, worked out step by step. "Solve 2x + 3 = 11",
 * "x^2 - 5x + 6 = 0", "x + y = 10 and x - y = 2", "factor x^2 + 7x + 12".
 * A small language model slips on these; here every figure is an exact
 * fraction, and each answer is put back into the equation before it is shown.
 * Whatever can't be read in full goes on to Athena. Pure words, no DOM.
 */
import { RegExp } from "./kept-pattern.mjs";
import { inFigures } from "./sum-words.mjs";

// ---- Exact fractions -------------------------------------------------------------
class Unread extends Error {}
const no = () => { throw new Unread(); };
const LIMIT = 10n ** 60n, abs = n => (n < 0n ? -n : n), gcd = (a, b) => { a = abs(a); b = abs(b); while (b) [a, b] = [b, a % b]; return a; };
function frac(n, d = 1n) { if (!d) no(); const g = gcd(n, d) || 1n, s = d < 0n ? -1n : 1n; n = n / g * s; d = d / g * s; if (abs(n) > LIMIT || d > LIMIT) no(); return { n, d }; }
const ZERO = frac(0n), ONE = frac(1n);
const add = (a, b) => frac(a.n * b.d + b.n * a.d, a.d * b.d), mul = (a, b) => frac(a.n * b.n, a.d * b.d), div = (a, b) => frac(a.n * b.d, a.d * b.n), neg = a => ({ n: -a.n, d: a.d }), sub = (a, b) => add(a, neg(b));
const same = (a, b) => a.n === b.n && a.d === b.d, size = a => (a.n < 0n ? neg(a) : a), num = a => Number(a.n) / Number(a.d);
const read = text => { const [whole, part = ""] = text.split("."); return frac(BigInt((whole || "0") + part), 10n ** BigInt(part.length)); };
const near = value => Number(value.toPrecision(6)).toLocaleString("en-US", { maximumFractionDigits: 6, useGrouping: false }).replace("-", "−");
const ends = d => { while (d % 2n === 0n) d /= 2n; while (d % 5n === 0n) d /= 5n; return d === 1n; };
/** 7/2 as "7/2", or as "3.5" when the question was asked in decimals. */
const show = (a, decimals = false) => `${a.n < 0n ? "−" : ""}${a.d === 1n ? abs(a.n) : decimals && ends(a.d) ? near(Math.abs(num(a))) : `${abs(a.n)}/${a.d}`}`;

// ---- Polynomials: a Map from "x2y1" to a fraction ------------------------------------
const powers = key => [...key.matchAll(/([a-z])(\d+)/g)].map(m => [m[1], Number(m[2])]), degree = key => powers(key).reduce((sum, [, p]) => sum + p, 0);
const poly = entries => new Map(entries.filter(([, c]) => c.n)), fixed = c => poly([["", c]]);
function plus(a, b, sign = ONE) { const out = new Map(a); for (const [key, c] of b) out.set(key, add(out.get(key) ?? ZERO, mul(c, sign))); return poly([...out]); }
function times(a, b) {
  const out = new Map();
  for (const [ka, ca] of a) for (const [kb, cb] of b) {
    const all = new Map(powers(ka)); for (const [v, p] of powers(kb)) all.set(v, (all.get(v) ?? 0) + p);
    if ([...all.values()].some(p => p > 12)) no();
    const key = [...all].sort((x, y) => (x[0] < y[0] ? -1 : 1)).map(([v, p]) => v + p).join(""); out.set(key, add(out.get(key) ?? ZERO, mul(ca, cb)));
  }
  if (out.size > 60) no(); return poly([...out]);
}
const scale = (a, c) => poly([...a].map(([key, each]) => [key, mul(each, c)])), minus = (a, b) => plus(a, b, neg(ONE));
const isFixed = a => [...a.keys()].every(key => !key), constant = a => a.get("") ?? ZERO, letters = a => [...new Set([...a.keys()].flatMap(key => powers(key).map(([v]) => v)))].sort();
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹", sup = p => (p === 1 ? "" : [...String(p)].map(d => SUP[d]).join(""));
const order = ([x], [y]) => { const a = new Map(powers(x)), b = new Map(powers(y)), v = [...new Set([...a.keys(), ...b.keys()])].sort().find(each => a.get(each) !== b.get(each)); return degree(y) - degree(x) || (v ? (b.get(v) ?? 0) - (a.get(v) ?? 0) : 0); };
/** "2x² − 5x + 6", highest power first. */
function words(a, decimals = false) {
  const parts = [...a].sort(order).map(([key, c]) => {
    const name = powers(key).map(([v, p]) => v + sup(p)).join(""), at = size(c), whole = decimals && ends(at.d) ? show(at, true) : null;
    return [c.n < 0n, !name ? show(at, decimals) : whole ? `${whole === "1" ? "" : whole}${name}` : `${at.n === 1n ? "" : at.n}${name}${at.d === 1n ? "" : `/${at.d}`}`];
  });
  return parts.map(([less, text], i) => (i ? ` ${less ? "−" : "+"} ` : less ? "−" : "") + text).join("") || "0";
}

// ---- Reading ---------------------------------------------------------------------
/** One side as { top, bottom }, so that 6/x can be read too. */
function side(source) {
  const tokens = source.match(/\d+(?:\.\d+)?|\.\d+|[a-z]|[-+*/^()]|\S/g) ?? []; let at = 0;
  const whole = a => ({ top: a, bottom: fixed(ONE) });
  const base = () => {
    const token = tokens[at++] ?? no();
    if (token === "(") { const inside = sum(); return tokens[at++] === ")" ? inside : no(); }
    if (/^[\d.]/.test(token)) return whole(fixed(read(token)));
    // e and i are numbers of their own, and o is a zero.
    return /^[a-df-hj-np-z]$/.test(token) ? whole(poly([[`${token}1`, ONE]])) : no();
  };
  const power = () => {
    const value = base(); if (tokens[at] !== "^") return value; at++;
    const less = tokens[at] === "-" && ++at, high = power(); if (!isFixed(high.top) || !isFixed(high.bottom)) no();
    const p = div(constant(high.top), constant(high.bottom)); if (p.d !== 1n || p.n < 0n || p.n > 12n) no();
    let out = whole(fixed(ONE)); for (let i = 0; i < Number(p.n); i++) out = { top: times(out.top, value.top), bottom: times(out.bottom, value.bottom) };
    return less ? over(whole(fixed(ONE)), out) : out;
  };
  const over = (a, b) => (b.top.size ? { top: times(a.top, b.bottom), bottom: times(a.bottom, b.top) } : no());
  const signed = () => { if (tokens[at] === "-") { at++; const value = signed(); return { ...value, top: scale(value.top, neg(ONE)) }; } if (tokens[at] === "+") { at++; return signed(); } return power(); };
  const product = () => {
    let value = signed();
    for (;;) {
      const next = tokens[at];
      if (next === "*") { at++; const by = signed(); value = { top: times(value.top, by.top), bottom: times(value.bottom, by.bottom) }; }
      else if (next === "/") { at++; value = over(value, signed()); }
      else if (/^[a-z(]$/.test(next ?? "")) { const by = power(); value = { top: times(value.top, by.top), bottom: times(value.bottom, by.bottom) }; }
      else break;
    }
    return isFixed(value.bottom) ? { top: scale(value.top, div(ONE, constant(value.bottom))), bottom: fixed(ONE) } : value;
  };
  const sum = () => {
    let value = product();
    while (tokens[at] === "+" || tokens[at] === "-") { const less = tokens[at++] === "-", next = product(); value = { top: plus(times(value.top, next.bottom), times(next.top, value.bottom), less ? neg(ONE) : ONE), bottom: times(value.bottom, next.bottom) }; }
    return value;
  };
  const value = sum(); return at === tokens.length ? value : no();
}
const pretty = source => source.replace(/\s+/g, "").replace(/(?<![\d^/.])(\d+)\/(\d+)(?=[a-z(])/g, "($1/$2)").replace(/\^(\d+)/g, (_, p) => sup(Number(p)) || "").replace(/(?<=[\w)²³⁴-⁹])([-+])/g, " $1 ").replace(/\*/g, " × ").replace(/-/g, "−");
const ORDINAL = { second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6 };
function signs(text) {
  let said = String(text ?? "").toLowerCase().replace(/[’‘`]/g, "'").replace(/[−–—]/g, "-").replace(/[×·✕]/g, "*").replace(/÷/g, "/").replace(/≤/g, "<=").replace(/≥/g, ">=").replace(/[⁰¹²³⁴-⁹]+/g, all => `^${[...all].map(d => SUP.indexOf(d)).join("")}`).replace(/\*\*/g, "^").replace(/[\r\n]+/g, " ; ").replace(/\s+/g, " ").trim();
  if (/\b(?:plus|minus|times|over|equals?|squared|cubed|divided|power)\b/.test(said)) said = inFigures(said);
  return said.replace(/ ?\b(?:is equal to|equals|equal to|=)\b ?/g, " = ").replace(/\bis (greater|more|less) than or equal to\b/g, (_, w) => (w === "less" ? "<=" : ">=")).replace(/\bis (greater|more|less) than\b/g, (_, w) => (w === "less" ? "<" : ">"))
    .replace(/ squared\b/g, "^2").replace(/ cubed\b/g, "^3").replace(/ (?:raised )?to the (?:power (?:of )?)?(\d+)(?:st|nd|rd|th)?(?: power)?\b/g, "^$1").replace(/ to the (second|third|fourth|fifth|sixth)(?: power)?\b/g, (_, w) => `^${ORDINAL[w]}`)
    .replace(/\bplus\b/g, "+").replace(/\bminus\b/g, "-").replace(/\btimes\b|\bmultiplied by\b/g, "*").replace(/\b(?:divided by|over)\b/g, "/").replace(/(\d),(?=\d{3}(?!\d))/g, "$1").replace(/\s+/g, " ").trim();
}

// ---- Roots of one unknown --------------------------------------------------------
const row = (a, v) => { const top = Math.max(0, ...[...a.keys()].map(degree)); return Array.from({ length: top + 1 }, (_, p) => a.get(p ? v + p : "") ?? ZERO); };
const unrow = (list, v) => poly(list.map((c, p) => [p ? v + p : "", c]));
/** Whole numbers without a common divisor, the highest one positive. */
function primitive(list) {
  const under = list.reduce((all, c) => all / gcd(all, c.d) * c.d, 1n), ints = list.map(c => c.n * (under / c.d)), g = ints.reduce((all, n) => gcd(all, n), 0n) || 1n, s = ints.at(-1) < 0n ? -1n : 1n;
  return { ints: ints.map(n => n / g * s), out: frac(g * s, under) };
}
function divisors(n) { n = abs(n); if (n > 1000000n) no(); const out = [], top = Number(n); for (let i = 1; i * i <= top; i++) if (top % i === 0) out.push(BigInt(i), BigInt(top / i)); return out; }
const valueAt = (list, x) => list.reduceRight((sum, c) => add(mul(sum, x), c), ZERO);
/** Takes out every root that is a fraction: { roots, rest } with rest as whole numbers. */
function fractionRoots(ints) {
  const roots = []; let rest = ints.map(n => frac(n));
  for (let found = true; found && rest.length > 1;) {
    found = false; const now = primitive(rest).ints; if (!now[0]) { roots.push(ZERO); rest = rest.slice(1); found = true; continue; }
    if (now.length === 3) { const [c, b, a] = now, d = root(b * b - 4n * a * c); if (d === null) break; }
    search: for (const q of divisors(now.at(-1))) for (const p of divisors(now[0])) for (const x of [frac(p, q), frac(-p, q)]) if (!valueAt(rest, x).n) {
      roots.push(x); const out = []; let carry = ZERO; for (let i = rest.length - 1; i > 0; i--) { carry = add(mul(carry, x), rest[i]); out.unshift(carry); }
      rest = out; found = true; break search;
    }
  }
  return { roots, rest: primitive(rest).ints };
}
/** The whole square root, or null. Newton's steps, because a figure of 40 digits has no exact Number. */
function root(n) { if (n < 0n) return null; if (n < 2n) return n; let x = 1n << BigInt(n.toString(2).length + 1 >> 1); for (;;) { const y = (x + n / x) / 2n; if (y >= x) break; x = y; } return x * x === n ? x : null; }
/** √72 as [6, 2]. */
function pulled(n) { let out = 1n; for (let i = 2n; i * i <= n && i < 2000n; i++) while (n % (i * i) === 0n) { n /= i * i; out *= i; } return [out, n]; }
/** (−b ± √D) / 2a in its simplest form, in words. */
function surd([c, b, a]) {
  const D = b * b - 4n * a * c, unreal = D < 0n; let [s, r] = pulled(abs(D)), down = 2n * a; const g = gcd(gcd(b, s), down), front = -b / g; s /= g; down /= g;
  const under = `${s === 1n && (r !== 1n || unreal) ? "" : s}${unreal ? "i" : ""}${r === 1n ? "" : `√${r}`}`, top = front ? `${front < 0n ? "−" : ""}${abs(front)} ± ${under}` : `±${under}`;
  return { unreal, text: down === 1n ? top : front ? `(${top})/${down}` : `${top}/${down}`, values: unreal ? [] : [1, -1].map(sign => (Number(-b) + sign * Math.sqrt(Number(D))) / (2 * Number(a))) };
}
const factorWords = (x, v) => (x.n ? `(${words(poly([[`${v}1`, frac(x.d)], ["", frac(-x.n)]]))})` : v);
/** "2(x − 3)²(x + 1)" from the roots, what is left and the number in front. */
function factored(roots, rest, front, v) {
  const seen = new Map(); for (const x of roots) { const name = factorWords(x, v); seen.set(name, (seen.get(name) ?? 0) + 1); }
  const lone = [...seen].sort(([a], [b]) => a.length - b.length).map(([name, p]) => name + sup(p)).join(""), left = rest.length > 1 ? `(${words(unrow(rest.map(n => frac(n)), v))})` : "";
  return `${same(front, ONE) ? "" : same(front, neg(ONE)) ? "−" : front.d === 1n ? show(front) : `(${show(front)})`}${lone}${left}`;
}

// ---- Answers -----------------------------------------------------------------------
const list = steps => steps.map((step, i) => `${i + 1}. ${step}`).join("\n");
const bothWays = (x, decimals) => { const one = show(x, decimals); return x.d === 1n || decimals && ends(x.d) ? one : `${one}, ${ends(x.d) ? "or" : "about"} ${near(num(x))}`; };
const OR = all => (all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} or ${all.at(-1)}`);
/** The steps from ax + b (sign) cx + d down to x. */
function linear(L, R, v, sign, decimals) {
  const steps = [], say = (what, left, right) => steps.push(`${what}: ${words(left, decimals)} ${sign} ${words(right, decimals)}`), key = `${v}1`; let left = L, right = R;
  const FLIP = { "=": "=", "<": ">", ">": "<", "≤": "≥", "≥": "≤" };
  const shift = part => { const name = words(poly([[part[0], size(part[1])]]), decimals); left = minus(left, poly([part])); right = minus(right, poly([part])); say(part[1].n < 0n ? `Add ${name} to both sides` : `Take ${name} from both sides`, left, right); };
  if (!left.has(key) && right.has(key)) { [left, right] = [right, left]; sign = FLIP[sign]; say("Swap the sides", left, right); }
  if (right.has(key)) shift([key, right.get(key)]);
  if (left.has("") && left.has(key)) shift(["", left.get("")]);
  const by = left.get(key); if (!by) return { steps, sign, none: true, true: (() => { const gap = num(sub(constant(left), constant(right))); return { "=": gap === 0, "<": gap < 0, ">": gap > 0, "≤": gap <= 0, "≥": gap >= 0 }[sign]; })() };
  if (!same(by, ONE)) {
    if (by.n < 0n) sign = FLIP[sign];
    left = scale(left, div(ONE, by)); right = scale(right, div(ONE, by));
    say(`${by.d === 1n || decimals ? `Divide both sides by ${show(by, decimals)}` : `Multiply both sides by ${show(div(ONE, by))}`}${by.n < 0n && sign !== "=" ? ", which turns the sign around" : ""}`, left, right);
  }
  return { steps, sign, value: constant(right) };
}
const put = (a, v, x) => { let out = ZERO; for (const [key, c] of a) { let each = c; for (const [name, p] of powers(key)) { if (name !== v) return null; for (let i = 0; i < p; i++) each = mul(each, x); } out = add(out, each); } return out; };
const DECIMAL = /\d\.\d/;

function one({ left, right, sign, typed }, v, formula = false) {
  const decimals = DECIMAL.test(typed), solid = isFixed(left.bottom) && isFixed(right.bottom), first = `Start with ${typed}`;
  const L = solid ? left.top : times(left.top, right.bottom), R = solid ? right.top : times(right.top, left.bottom), gap = minus(L, R), steps = [first], power = Math.max(0, ...[...gap.keys()].map(degree));
  if (sign !== "=" && (!solid || power > 1)) return null;
  const now = `${words(L, decimals)} ${sign} ${words(R, decimals)}`; if (now.replace(/\s/g, "") !== typed.replace(/\s/g, "")) steps.push(`${solid ? "Tidy up each side" : `Multiply by everything that stands under a line`}: ${now}`);
  const fits = x => !solid && (!put(left.bottom, v, x).n || !put(right.bottom, v, x).n) ? false : same(div(put(left.top, v, x), put(left.bottom, v, x)), div(put(right.top, v, x), put(right.bottom, v, x)));
  const checked = roots => { const [x] = roots; return roots.length === 1 ? `\n\nCheck: with ${v} = ${show(x, decimals)}, both sides are ${show(div(put(left.top, v, x), put(left.bottom, v, x)), decimals)}.` : "\n\nCheck: put back in, each of them makes both sides equal."; };
  const lost = roots => (roots.length ? `\n\n${v} = ${OR(roots.map(x => show(x, decimals)))} is left out, because it would mean dividing by zero.` : "");
  if (power < 2) {
    const done = linear(L, R, v, sign, decimals), all = list([...steps, ...done.steps]);
    if (done.none) return `**${done.true ? `Every number works` : "There is no solution"}**.\n\n${all}\n\n${done.true ? `Whatever ${v} is, that is true.` : "That can never be true."}`;
    if (sign !== "=") return `**${v} ${done.sign} ${bothWays(done.value, decimals)}**.\n\n${all}`;
    if (!fits(done.value)) return solid ? null : `**There is no solution**.\n\n${all}${lost([done.value])}`;
    return `**${v} = ${bothWays(done.value, decimals)}**.\n\n${all}${checked([done.value])}`;
  }
  const { ints } = primitive(row(gap, v)), whole = unrow(ints.map(n => frac(n)), v), { roots, rest } = fractionRoots(ints), pure = ints.slice(1, -1).every(n => !n);
  if (words(whole) !== words(L) || R.size) steps.push(`Bring everything to one side: ${words(whole)} = 0`);
  const distinct = roots.filter((x, i) => roots.findIndex(y => same(x, y)) === i).sort((a, b) => num(b) - num(a)), good = distinct.filter(fits), bad = distinct.filter(x => !fits(x));
  if (solid && bad.length || !solid && rest.length > 1) return null;
  if (rest.length === 1) {
    if (formula && ints.length === 3) { const [c, b, a] = ints, D = b * b - 4n * a * c; steps.push(...byFormula(ints, v), `x = (−b ± √${D}) / 2a = (${show(frac(-b))} ± ${root(D)}) / ${2n * a}`.replace(/^x/, v)); }
    else steps.push(`Factor: ${factored(roots, rest, ONE, v)} = 0`, good.length + bad.length > 1 ? "One of the factors must be zero" : "The factor must be zero");
    if (!good.length) return `**There is no solution**.\n\n${list(steps)}${lost(bad)}`;
    return `**${v} = ${OR(good.map(x => bothWays(x, decimals)))}**.\n\n${list(steps)}${checked(good)}${lost(bad)}`;
  }
  // x³ = 5 has one root, x⁴ = 5 has two.
  if (pure && rest.length > 3 && !roots.length) {
    const x = frac(-ints[0], ints.at(-1)), even = power % 2 === 0; if (even && x.n < 0n) return `**No real number works**.\n\n${list([...steps, `Get the power alone: ${v}${sup(power)} = ${show(x)}`])}\n\nAn even power is never below zero.`;
    const about = Math.sign(num(x)) * Math.abs(num(x)) ** (1 / power); return `**${v} = ${even ? "±" : ""}${near(about)}**, rounded.\n\n${list([...steps, `Get the power alone: ${v}${sup(power)} = ${show(x)}`, `Take the ${power === 3 ? "cube" : power === 4 ? "fourth" : `${power}th`} root of both sides`])}`;
  }
  if (rest.length !== 3) return null;
  const [c, b, a] = rest, out = surd(rest);
  if (roots.length) steps.push(`Factor: ${factored(roots, rest, ONE, v)} = 0`);
  if (!b) steps.push(`Get the square alone: ${v}² = ${show(frac(-c, a))}`, out.unreal ? "A square is never below zero" : "Take the square root of both sides, plus and minus");
  else steps.push(...byFormula(rest, v));
  const known = good.map(x => show(x));
  if (out.unreal) return known.length ? `**${v} = ${OR(known)}**.\n\n${list(steps)}\n\nThe other two are not real numbers: ${v} = ${out.text}.` : `**No real number works**.\n\n${list(steps)}\n\nWith complex numbers it is ${v} = ${out.text}.`;
  return `**${v} = ${OR([...known, out.text])}**, about ${out.values.map(near).join(" and ")}.\n\n${list(steps)}`;
}

const byFormula = ([c, b, a], v) => [`Use the quadratic formula, ${v} = (−b ± √(b² − 4ac)) / 2a, with a = ${show(frac(a))}, b = ${show(frac(b))}, c = ${show(frac(c))}`, `Under the root: ${show(frac(b * b))} − ${show(frac(4n * a * c)).replace(/^−(.*)$/, "(−$1)")} = ${show(frac(b * b - 4n * a * c))}`];

/** Two or three equations with as many unknowns, each to the first power. */
function together(all, names) {
  const typed = all.map(each => each.typed), decimals = typed.some(each => DECIMAL.test(each)), rows = all.map(each => minus(each.left.top, each.right.top));
  if (all.some(each => !isFixed(each.left.bottom) || !isFixed(each.right.bottom) || each.sign !== "=") || rows.some(each => [...each.keys()].some(key => degree(key) > 1))) return null;
  const grid = rows.map(each => [...names.map(v => each.get(`${v}1`) ?? ZERO), neg(constant(each))]);
  for (let i = 0; i < names.length; i++) {
    const at = grid.findIndex((each, k) => k >= i && each[i].n);
    if (at < 0) return grid.some(each => each.slice(0, -1).every(c => !c.n) && each.at(-1).n) ? "**There is no solution**. The equations contradict each other." : names.length === 2 ? sameLine(grid) : null;
    [grid[i], grid[at]] = [grid[at], grid[i]]; const by = grid[i][i]; grid[i] = grid[i].map(c => div(c, by));
    grid.forEach((each, k) => { if (k !== i) { const f = each[i]; grid[k] = each.map((c, j) => sub(c, mul(f, grid[i][j]))); } });
  }
  const found = names.map((v, i) => [v, grid[i].at(-1)]), answer = `**${found.map(([v, x]) => `${v} = ${show(x, decimals)}`).join(", ")}**`;
  // Every equation must hold with the figures found.
  if (rows.some(each => names.reduce((sum, v, i) => add(sum, mul(each.get(`${v}1`) ?? ZERO, found[i][1])), constant(each)).n)) return null;
  const steps = typed.map((each, i) => `${["First", "Second", "Third"][i]} equation: ${each}`);
  if (names.length === 2) {
    // The easiest unknown to get alone is one that stands there once.
    const easy = rows.flatMap((each, r) => names.map(v => [r, v, each.get(`${v}1`)])).filter(([, , c]) => c); const [r, v, c] = easy.find(([, , each]) => same(size(each), ONE)) ?? easy[0], w = names.find(name => name !== v), alone = scale(minus(rows[r], poly([[`${v}1`, c]])), div(neg(ONE), c)), next = rows[1 - r], inside = plus(minus(next, poly([[`${v}1`, next.get(`${v}1`) ?? ZERO]])), scale(alone, next.get(`${v}1`) ?? ZERO)), x = new Map(found);
    steps.push(`From the ${r ? "second" : "first"}: ${v} = ${words(alone, decimals)}`, `Put that into the ${r ? "first" : "second"}: ${words(inside, decimals)} = 0, so ${w} = ${show(x.get(w), decimals)}`, `Then ${v} = ${show(x.get(v), decimals)}`);
  }
  return `${answer}.\n\n${list(steps)}\n\nCheck: put back in, ${names.length === 2 ? "both" : "all three"} equations are true.`;
}
const sameLine = grid => (grid.some(each => each.slice(0, -1).every(c => !c.n) && each.at(-1).n) ? "**There is no solution**. The equations contradict each other." : "**There are endless solutions**. Both equations say the same thing.");
/** 2x + y = 10 for y. */
function alone({ left, right, sign, typed }, v) {
  if (sign !== "=" || !isFixed(left.bottom) || !isFixed(right.bottom)) return null;
  const gap = minus(left.top, right.top), by = gap.get(`${v}1`); if (!by || [...gap.keys()].some(key => key !== `${v}1` && key.includes(v))) return null;
  const rest = scale(minus(gap, poly([[`${v}1`, by]])), neg(ONE)), decimals = DECIMAL.test(typed), steps = [`Start with ${typed}`, `Get ${v} alone on one side: ${words(poly([[`${v}1`, by]]), decimals)} = ${words(rest, decimals)}`];
  if (!same(by, ONE)) steps.push(`Divide both sides by ${show(by, decimals)}`);
  return `**${v} = ${words(scale(rest, div(ONE, by)), decimals)}**.\n\n${list(steps)}`;
}

/** "Factor", "expand" and "simplify". */
function reshape(verb, source) {
  if (!/\d|[-+*/^(]/.test(source)) return null;
  const { top, bottom } = side(source), names = letters(top).concat(letters(bottom)), typed = pretty(source), decimals = DECIMAL.test(source); if (!names.length) return null;
  if (verb !== "factor") {
    if (isFixed(bottom)) { const out = words(top, decimals); return out.replace(/\s/g, "") === typed.replace(/\s/g, "") ? `${typed} is already as simple as it gets.` : `${typed} = **${out}**`; }
    if (verb !== "simplify" || new Set(names).size > 1) return null;
    const v = names[0], a = primitive(row(top, v)), b = primitive(row(bottom, v)), up = fractionRoots(a.ints), down = fractionRoots(b.ints), gone = [], left = [...up.roots], under = [];
    for (const x of down.roots) { const i = left.findIndex(y => same(x, y)); if (i < 0) under.push(x); else { left.splice(i, 1); gone.push(x); } }
    const same2 = up.rest.length > 1 && String(up.rest) === String(down.rest); if (!gone.length && !same2) return null; if (!same2 && down.rest.length > 1) return null;
    const build = (roots, rest) => roots.reduce((all, x) => times(all, poly([[`${v}1`, frac(x.d)], ["", frac(-x.n)]])), unrow(rest.map(n => frac(n)), v)), front = div(a.out, b.out), numer = scale(build(left, same2 ? [1n] : up.rest), frac(front.n)), denom = scale(build(under, [1n]), frac(front.d));
    const wrap = (each, text = words(each)) => (each.size > 1 ? `(${text})` : text), out = isFixed(denom) ? words(scale(numer, div(ONE, constant(denom)))) : `${wrap(numer)}/${wrap(denom)}`, never = gone.filter((x, i) => gone.findIndex(y => same(x, y)) === i && !under.some(y => same(x, y)));
    return `${typed} = **${out}**${never.length ? `, as long as ${v} is not ${OR(never.map(x => show(x)))}` : ""}.\n\nTop: ${factored(up.roots, up.rest, a.out, v)}\n\nBottom: ${factored(down.roots, down.rest, b.out, v)}\n\nWhat is in both cancels out.`;
  }
  if (!isFixed(bottom) || new Set(names).size > 1) return null;
  const v = names[0], { ints, out } = primitive(row(top, v)), { roots, rest } = fractionRoots(ints); if (rest.length > 4) return null;
  if (!roots.length && same(out, ONE) || ints.length < 3 && same(size(out), ONE)) return `${words(top)} can't be factored any further with whole numbers.`;
  return `${words(top)} = **${factored(roots, rest, out, v)}**\n\nMultiplied out again it gives ${words(top)}.`;
}

const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|now|athena|please)[,.! ]+)*(?:(?:can|could|would|will) you (?:please )?)?(?:(?:please|help me|show me how to|how do (?:i|you)|tell me|i need to|let's)(?: to)? |(?:my|our) [a-z]+ needs help with |(?:i'm|i am) stuck (?:on|with) |(?:i )?(?:need |want )?help (?:me )?(?=solving )|(?:my |math )*homework(?: is)?:? |help with )*/;
const V = "([a-df-hj-np-z])", ASK = [
  [new RegExp(`^(?:solve|find|calculate|work out|figure out|what(?:'s| is)|get)(?: the value of)?(?: for)? ${V}(?: in terms of [a-z])? ?(?:if|when|where|in|given(?: that)?|from|:|,)(?: the equation)? ?:? ?(.+)$`), 2, 1], [new RegExp(`^what does ${V} (?:equal|=) ?(?:if|when|in) (.+)$`), 2, 1],
  [new RegExp(`^(?:solve|find)(?: (?:this|the|these))*(?: (?:equations?|system(?: of equations)?|problem|inequality))? ?:? ?(.+?) for ${V}$`), 1, 2], [new RegExp(`^(?:(?:if|when|given(?: that)?) )?(.+?) ?[,;.]? ?(?:then )?(?:what(?:'s| is)|find|solve for|what does|calculate)(?: the value of)? ${V}(?: equal| =)?$`), 1, 2],
  [/^(?:solve|find x and y)(?: (?:this|the|these|for me|following))*(?: (?:quadratic |linear |simultaneous )*(?:equations?|system(?: of equations)?|problem|inequality))?(?: if| when)? ?:? ?(.+)$/, 1],
  [/^what (?:are|is) the (?:solutions?|roots?|answers?) (?:of|to)(?: the equation)? ?:? ?(.+)$/, 1],
];
/** The worked answer, or null when Athena should answer. */
export function algebra(text) {
  if (String(text ?? "").length > 240 || !/[a-z]/i.test(text ?? "")) return null;
  let said = signs(text).replace(LEAD, "").replace(/(?:[,;.]? ?(?:please|thanks|thank you|athena|for me|step by step|(?:and |with )?(?:show|showing) (?:me )?(?:your|the|all)? ?(?:steps|work|working)|with steps|(?:and )?(?:explain|tell me|show me)(?: (?:how|why|it|the steps))?))+$/, "").replace(/[?!. ;]+$/, "").trim().replace(/^solving /, "solve ");
  // "Solve by factoring", "using the quadratic formula": the way to go, not a part of the equation.
  let formula = false; said = said.replace(/^solve (?:(?:this|the) (?:quadratic |equation )*)?(?:by|using|with) (factoring|factori[sz]ation|(?:the )?quadratic formula) ?:? /, (_, way) => { formula = /formula/.test(way); return "solve "; }).replace(/ (?:by|using|with) (factoring|factori[sz]ation|(?:the )?quadratic formula)$/, (_, way) => { formula = /formula/.test(way); return ""; });
  try {
    const shape = /^(factor(?:ise|ize)?|expand|multiply out|foil|simplify)(?: (?:the|this))?(?: (?:expression|polynomial|quadratic|trinomial|fraction))? ?:? ?(.+)$/.exec(said);
    if (shape && !/[=<>]/.test(shape[2])) return reshape(/^factor/.test(shape[1]) ? "factor" : shape[1] === "simplify" ? "simplify" : "expand", shape[2]);
    if (!/[=<>]/.test(said)) return null;
    const hit = ASK.map(([words, body, name]) => { const m = words.exec(said); return m && { body: m[body], name: name && m[name] }; }).find(each => each && /[=<>]/.test(each.body)), body = hit?.body ?? said, wanted = hit?.name ?? "";
    const parts = body.split(/ ?[;,] ?(?:and )?| and /).filter(Boolean); if (!parts.length || parts.length > 3) return null;
    const all = parts.map(part => {
      const m = /^([^=<>]+?) ?(<=|>=|=|<|>) ?([^=<>]+)$/.exec(part) ?? no(); if (/[a-z]{3}/.test(part)) no();
      const sign = { "<=": "≤", ">=": "≥" }[m[2]] ?? m[2]; return { left: side(m[1]), right: side(m[3]), sign, typed: `${pretty(m[1])} ${sign} ${pretty(m[3])}` };
    });
    const names = [...new Set(all.flatMap(each => [each.left, each.right].flatMap(half => [...letters(half.top), ...letters(half.bottom)])))].sort();
    if (!names.length || wanted && !names.includes(wanted)) return null;
    // "x = 5" is told, not asked, and without a word of asking only the usual letters are unknowns.
    const told = all.some(each => /^[a-z] = [−\d./]+$/.test(each.typed)); if (!hit && (told || !names.every(v => /[xyzabnw]/.test(v)))) return null;
    if (all.length === 1) return names.length === 1 ? one(all[0], names[0], formula) : wanted ? alone(all[0], wanted) : null;
    return names.length === all.length ? together(all, names) : null;
  } catch (error) { if (error instanceof Unread) return null; throw error; }
}
