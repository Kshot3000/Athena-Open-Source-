/**
 * SCHOOL-MATH-1: shapes, points on a grid and school grades. "Area of a circle
 * with radius 5", "volume of a cylinder, radius 3, height 10", "slope between
 * (1, 2) and (3, 6)", "GPA with A, B+, A-", "I have an 85, the final is worth
 * 20%, what do I need for a 90". Equations are in algebra.mjs. A message with
 * a word or a figure that has no place goes on to Athena. Pure words, no DOM.
 */
import { RegExp } from "./kept-pattern.mjs";
import { algebra } from "./algebra.mjs";
import { finalWords } from "./plain-sums.mjs";
import { inFigures } from "./sum-words.mjs";

const neat = (value, places = 2) => value.toLocaleString("en-US", { maximumFractionDigits: Math.abs(value) < 1 ? 4 : places });
const tidy = text => inFigures(String(text ?? "").toLowerCase().replace(/[’‘`]/g, "'").replace(/[−–—]/g, "-")).replace(/(\d),(?=\d{3}(?!\d))/g, "$1").replace(/\s+/g, " ").replace(/[?!. ]+$/, "").replace(/(?:,? (?:please|thanks|thank you|athena))+$/, "").trim();
const round = value => Number(value.toPrecision(12)), about = value => (Math.abs(Number(value.toFixed(Math.abs(value) < 1 ? 4 : 2)) - value) < 1e-9 * Math.max(1, Math.abs(value)) ? "" : "about ");

// ---- Shapes -----------------------------------------------------------------------
const UNIT = { inch: .0254, foot: .3048, yard: .9144, mile: 1609.344, mm: .001, cm: .01, meter: 1, km: 1000 }, MANY = { inch: "inches", foot: "feet", yard: "yards", mile: "miles", mm: "mm", cm: "cm", meter: "meters", km: "km" };
const UNITS = "(inch(?:es)?|in|\"|feet|foot|ft|'|yards?|yd|miles?|mi|millimet(?:er|re)s?|mm|centimet(?:er|re)s?|cm|kilomet(?:er|re)s?|km|met(?:er|re)s?|m)(?![a-z])";
const unitOf = text => (!text ? "" : /^(?:in|")/.test(text) ? "inch" : /^(?:f|')/.test(text) ? "foot" : /^y/.test(text) ? "yard" : /^(?:mile|mi$)/.test(text) ? "mile" : /^(?:mm|milli)/.test(text) ? "mm" : /^c/.test(text) ? "cm" : /^k/.test(text) ? "km" : "meter");
const SHAPES = [["semicircle", /\b(?:semi-?circle|half[ -]circle)\b/], ["circle", /\b(?:circles?|circular|pizza)\b/], ["sphere", /\b(?:sphere|ball|globe)\b/], ["cylinder", /\bcylind(?:er|rical)\b/], ["cone", /\bcone\b/], ["pyramid", /\b(?:square(?:-based)? )?pyramid\b/], ["cube", /\bcube\b/], ["box", /\b(?:box|room|tank|aquarium|fish tank|container|suitcase|rectangular (?:prism|box|solid)|cuboid)\b/],
  ["equilateral", /\bequilateral(?: triangle)?\b/], ["right", /\bright(?:[ -]angled?)?[ -]triangle\b/], ["triangle", /\btriang(?:le|ular)\b/], ["trapezoid", /\btrapez(?:oid|ium)\b/], ["parallelogram", /\bparallelogram\b/], ["rectangle", /\brectang(?:le|ular)\b/], ["square", /\bsquare\b(?! (?:inch|f(?:ee|oo)t|yard|mile|m\b|cm|met|root|kilo|centi|in\b|ft))/]];
const WANTS = [["surface", /\bsurface area\b/], ["area", /\barea\b/], ["circumference", /\bcircumference\b/], ["perimeter", /\bperimeter\b/], ["volume", /\bvolume\b/], ["diagonal", /\bdiagonal\b/]];
const NAMES = { radius: "radius|radii", diameter: "diameter|across", height: "height|high|tall|altitude", base: "bases?", side: "sides?|edges?|legs?", length: "length|long", width: "width|wide", hypotenuse: "hypotenuse", slant: "slant height", area: "area", circumference: "circumference" };
const FIG = "(\\d+(?:\\.\\d+)?|\\.\\d+)", ONE = `${FIG}(?:[ -]?${UNITS})?`, NAME = Object.entries(NAMES).sort(([, a], [, b]) => b.length - a.length).map(([key, words]) => `(?<${key}_>${words})`).join("|");
const nameOf = groups => Object.entries(groups ?? {}).find(([, hit]) => hit)?.[0].slice(0, -1);
/** { shape, want, found: { radius: [5] }, unit }, or null when a word is left over. */
function readShape(said) {
  // "50 square feet" is a figure in feet; "5 feet 6 inches" is one length.
  let rest = said.replace(new RegExp(`${FIG} ?(?:square|sq\\.?|cubic|cu\\.?) ?(?=${UNITS})`, "g"), "$1 ").replace(new RegExp(`${FIG} ?(?:feet|foot|ft|')(?: and)? ?${FIG} ?(?:inches|inch|in|")(?![a-z])`, "g"), (all, feet, inches) => `${Number(feet) + Number(inches) / 12} feet`), units = new Set(); const found = {}, plain = [];
  const value = (figure, unit) => { const name = unitOf(unit); if (name) units.add(name); return { value: Number(figure), unit: name }; };
  const want = WANTS.find(([, words]) => words.test(rest) && !new RegExp(`${words.source}(?: (?:of|is|=))? ?\\d`).test(rest))?.[0] ?? (/^(?:(?:what(?:'s| is)|how (?:long|big) is|find|calculate|and) )*(?:the |its |a )*(radius|diameter|hypotenuse|(?:third|missing|other) side)\b(?! (?:of |is |= ?)?\d)/.exec(rest)?.[1] ?? "").replace(/^.* side$/, "leg");
  if (want) rest = rest.replace(want === "leg" ? /\b(?:third|missing|other) side\b/ : want === "surface" ? "surface area" : want, " ");
  const shape = SHAPES.find(([, words]) => words.test(rest))?.[0] ?? ""; if (shape) rest = rest.replace(SHAPES.find(([name]) => name === shape)[1], " ");
  // "3 by 4 by 5", "radius of 5 inches", "5 inch radius", "sides 3, 4 and 5".
  rest = rest.replace(new RegExp(`${ONE} ?(?:by|x|×|\\*) ?${ONE}(?: ?(?:by|x|×|\\*) ?${ONE})?`), (...m) => { for (const i of [1, 3, 5]) if (m[i]) plain.push(value(m[i], m[i + 1])); return " "; });
  rest = rest.replace(new RegExp(`\\b(?:${NAME})(?: (?:of|is|are|=|length|lengths|measuring))*(?: ?[=:])? ?((?:${ONE}(?:, and |, ?| and | )?)+)`, "g"), (all, ...m) => {
    (found[nameOf(m.at(-1))] ??= []).push(...[...all.matchAll(new RegExp(ONE, "g"))].map(each => value(each[1], each[2]))); return " ";
  });
  rest = rest.replace(new RegExp(`${ONE}[ -]?(?:${NAME})\\b`, "g"), (all, figure, unit, ...m) => { (found[nameOf(m.at(-1))] ??= []).push(value(figure, unit)); return " "; });
  rest = rest.replace(new RegExp(ONE, "g"), (all, figure, unit) => { plain.push(value(figure, unit)); return " "; });
  if (/\d/.test(rest) || rest.replace(/\b(?:what(?:'s| is|s)?|how (?:big|much|long) is|find|calculate|compute|work out|figure out|tell me|can you|the|a|an|of|with|that|has|have|is|and|if|its|it|for|in|whose|having|are|about|how|get|me|which|where|measuring|triangle|right|other|leg|lengths?|equal|parallel|base|to|inside|give|then|square|cubic)\b/g, "").replace(/[ ,.:;()=-]/g, "")) return null;
  if (!want && !shape && !plain.length && !Object.keys(found).length) return null;
  // Everything in the unit that was said first; figures without one take the same.
  const unit = [...units][0] ?? "", same = each => (each.unit && each.unit !== unit ? each.value * UNIT[each.unit] / UNIT[unit] : each.value);
  return { shape, want, unit, plain: plain.map(same), found: Object.fromEntries(Object.entries(found).map(([key, all]) => [key, all.map(same)])) };
}
function solveShape({ shape, want, unit, plain, found }) {
  const all = [...plain, ...Object.values(found).flat()]; if (!all.length || all.some(each => !(each > 0) || each > 1e9)) return null;
  const pick = (...keys) => { for (const key of keys) if (found[key]?.length) return found[key][0]; return undefined; }, say = value => neat(value, 4), used = new Set(Object.keys(found));
  const only = (...keys) => [...used].every(key => keys.includes(key)), power = { area: 2, surface: 2, volume: 3 }[want] ?? 1;
  const name = power === 1 ? (unit ? ` ${MANY[unit]}` : "") : unit ? ` ${power === 2 ? "square" : "cubic"} ${MANY[unit]}` : "", answer = (value, how) => { const exact = !about(value); return Number.isFinite(value) && value > 0 ? `**${exact ? "" : "About "}${neat(value)}${name}**. ${how}` : null; };
  const pi = (times, how) => answer(times * Math.PI, `${how}${about(times) ? "" : ` = ${times === 1 ? "" : neat(round(times), 4)}π`}.`);
  if (["circle", "semicircle", "sphere", "cylinder", "cone"].includes(shape) || !shape && (used.has("radius") || used.has("diameter") || want === "circumference")) {
    const kind = shape || "circle", flat = /circle/.test(kind), tall = /cylinder|cone/.test(kind); if (!only("radius", "diameter", "width", "height", "area", "circumference", "slant") || Object.values(found).some(each => each.length > 1)) return null;
    let r = pick("radius"), h = pick("height", "slant") && pick("height"); const wide = pick("diameter", "width"), left = [...plain];
    if (r === undefined && wide !== undefined) r = wide / 2;
    if (kind === "circle" && r === undefined && (used.has("circumference") || used.has("area"))) { r = used.has("area") ? Math.sqrt(pick("area") / Math.PI) : pick("circumference") / 2 / Math.PI; }
    // "A 10 inch circle" is measured across.
    if (r === undefined && flat && left.length === 1 && unit) r = left.pop() / 2;
    if (tall && h === undefined && left.length === 1 && r !== undefined) h = left.pop();
    if (r === undefined || left.length || used.has("slant") || flat && used.has("height") || !tall && used.has("height")) return null;
    if (want === "radius" && !used.has("radius")) return kind === "circle" || kind === "sphere" ? answer(r, used.has("area") ? `√(${say(pick("area"))} / π).` : used.has("circumference") ? `${say(pick("circumference"))} / 2π.` : `Half of the diameter.`) : null;
    if (want === "diameter" && !used.has("diameter")) return kind === "circle" || kind === "sphere" ? answer(2 * r, `Twice the radius${used.has("radius") ? "" : ` of ${about(r)}${neat(r, 4)}`}.`) : null;
    if (kind === "circle" && want === "area" && !used.has("area")) return pi(r * r, `π × radius² = π × ${say(r)}²`);
    if (kind === "circle" && (want === "circumference" || want === "perimeter") && !used.has("circumference")) return pi(2 * r, `2 × π × radius = 2 × π × ${say(r)}`);
    if (kind === "semicircle") return want === "area" ? pi(r * r / 2, `Half of π × radius² = π × ${say(r)}² / 2`) : want === "perimeter" ? answer((Math.PI + 2) * r, `The curve, π × ${say(r)}, and the straight side, ${say(2 * r)}.`) : null;
    if (kind === "sphere") return want === "volume" ? pi(4 / 3 * r ** 3, `4/3 × π × radius³ = 4/3 × π × ${say(r)}³`) : want === "surface" || want === "area" ? pi(4 * r * r, `4 × π × radius² = 4 × π × ${say(r)}²`) : want === "circumference" ? pi(2 * r, `2 × π × radius = 2 × π × ${say(r)}`) : null;
    if (!h) return null;
    if (kind === "cylinder") return want === "volume" ? pi(r * r * h, `π × radius² × height = π × ${say(r)}² × ${say(h)}`) : want === "surface" ? pi(2 * r * (r + h), `Both ends, 2 × π × ${say(r)}², and the side, 2 × π × ${say(r)} × ${say(h)}: together`) : null;
    return want === "volume" ? pi(r * r * h / 3, `1/3 × π × radius² × height = 1/3 × π × ${say(r)}² × ${say(h)}`) : want === "surface" ? answer(Math.PI * r * (r + Math.hypot(r, h)), `The round base, π × ${say(r)}², and the side, π × ${say(r)} × ${neat(Math.hypot(r, h), 4)}, which is the slant height.`) : null;
  }
  const sides = [...(found.side ?? []), ...(found.length ?? []), ...(found.width ?? []), ...plain, ...(shape === "right" || shape === "triangle" || want === "hypotenuse" || want === "leg" ? [...(found.base ?? []), ...(found.height ?? [])] : [])];
  if (want === "hypotenuse") return sides.length === 2 && all.length === 2 && (!shape || /triangle|right/.test(shape)) ? answer(Math.hypot(...sides), `√(${say(sides[0])}² + ${say(sides[1])}²) = √${neat(round(sides[0] ** 2 + sides[1] ** 2), 4)}.`) : null;
  if (want === "leg") { const c = pick("hypotenuse"); return c && sides.length === 1 && all.length === 2 && c > sides[0] ? answer(Math.sqrt(c * c - sides[0] ** 2), `√(${say(c)}² − ${say(sides[0])}²) = √${neat(round(c * c - sides[0] ** 2), 4)}.`) : null; }
  if (used.has("radius") || used.has("diameter") || used.has("area") || used.has("circumference")) return null;
  if (shape === "square" || shape === "cube" || shape === "equilateral") {
    if (all.length !== 1 && !(all.length === 2 && all[0] === all[1])) return null; if (used.has("base") || used.has("hypotenuse")) return null; const a = all[0], s = say(a);
    if (shape === "square") return want === "area" ? answer(a * a, `${s} × ${s}.`) : want === "perimeter" ? answer(4 * a, `4 × ${s}.`) : want === "diagonal" ? answer(a * Math.SQRT2, `${s} × √2.`) : null;
    if (shape === "cube") return want === "volume" ? answer(a ** 3, `${s} × ${s} × ${s}.`) : want === "surface" ? answer(6 * a * a, `6 sides of ${s} × ${s}.`) : want === "diagonal" ? answer(a * Math.sqrt(3), `${s} × √3, from corner to opposite corner.`) : null;
    return used.has("height") ? null : want === "area" ? answer(Math.sqrt(3) / 4 * a * a, `√3 / 4 × ${s}².`) : want === "perimeter" ? answer(3 * a, `3 × ${s}.`) : null;
  }
  if (shape === "box") { const three = [...(found.length ?? []), ...(found.width ?? []), ...(found.height ?? []), ...(found.side ?? []), ...plain]; if (three.length !== 3 || all.length !== 3) return null; const [a, b, c] = three; return want === "volume" ? answer(a * b * c, `${three.map(say).join(" × ")}.`) : want === "surface" ? answer(2 * (a * b + a * c + b * c), `Twice each of ${say(a)} × ${say(b)}, ${say(a)} × ${say(c)} and ${say(b)} × ${say(c)}.`) : want === "diagonal" ? answer(Math.hypot(a, b, c), `√(${three.map(each => `${say(each)}²`).join(" + ")}), from corner to opposite corner.`) : null; }
  if (shape === "rectangle" || !shape && want === "diagonal") { const two = [...(found.length ?? []), ...(found.width ?? []), ...(found.base ?? []), ...(found.height ?? []), ...(found.side ?? []), ...plain]; if (two.length !== 2 || all.length !== 2) return null; const [a, b] = two; return want === "area" ? answer(a * b, `${say(a)} × ${say(b)}.`) : want === "perimeter" ? answer(2 * (a + b), `2 × (${say(a)} + ${say(b)}).`) : want === "diagonal" ? answer(Math.hypot(a, b), `√(${say(a)}² + ${say(b)}²).`) : null; }
  if (shape === "triangle" || shape === "right") {
    const b = pick("base"), h = pick("height"), three = [...(found.side ?? []), ...plain];
    if (want === "area" && all.length === 2) { const pair = b && h ? [b, h] : shape === "right" && three.length === 2 ? three : null; return pair && answer(pair[0] * pair[1] / 2, `Half of ${say(pair[0])} × ${say(pair[1])}.`); }
    if (all.length !== 3 || three.length !== 3) return null; const [p, q, r] = [...three].sort((x, y) => x - y); if (p + q <= r) return `Sides of ${three.map(say).join(", ")} don't make a triangle: the two short ones together must be longer than the third.`;
    if (want === "perimeter") return answer(p + q + r, `${three.map(say).join(" + ")}.`);
    const s = (p + q + r) / 2; return want === "area" ? answer(Math.sqrt(s * (s - p) * (s - q) * (s - r)), `Heron's formula: half the way around is ${neat(s, 4)}, then √(${neat(s, 4)} × ${[p, q, r].map(each => neat(s - each, 4)).join(" × ")}).`) : null;
  }
  if (shape === "trapezoid") { const two = [...(found.base ?? []), ...(found.side ?? []), ...plain], h = pick("height"); return want === "area" && h && two.length === 2 && all.length === 3 ? answer((two[0] + two[1]) / 2 * h, `Half of (${say(two[0])} + ${say(two[1])}) × ${say(h)}.`) : null; }
  if (shape === "parallelogram") { const b = pick("base", "length", "side"), h = pick("height"); return want === "area" && b && h && all.length === 2 ? answer(b * h, `Base × height = ${say(b)} × ${say(h)}.`) : null; }
  if (shape === "pyramid") { const b = pick("base", "side", "length"), h = pick("height"); return want === "volume" && b && h && all.length === 2 ? answer(b * b * h / 3, `1/3 × base × height = 1/3 × ${say(b)}² × ${say(h)}, with a square base.`) : null; }
  return null;
}
const SHAPE_WORDS = /\b(?:area|circumference|perimeter|volume|diagonal|hypotenuse|radius|diameter|side)\b/;
function shapes(said, asks) {
  if (said.length > 160) return null;
  const now = SHAPE_WORDS.test(said) || /^(?:and|what about|how about|what if)\b/.test(said) ? readShape(said.replace(/^(?:(?:ok|okay|so|hey|hi|athena)[, ]+)+/, "").replace(/^(?:and|what about|how about|what if)\b ?/, "")) : null; if (!now) return null;
  const whole = now.want && (now.plain.length || Object.keys(now.found).length) && solveShape(now); if (whole) return whole;
  // "And the circumference?", "what about radius 10".
  if (!/^(?:(?:ok|okay|so)[, ]+)*(?:and|what about|how about|what if)\b/.test(said) || !asks.length) return null;
  const last = tidy(asks.at(-1)), before = SHAPE_WORDS.test(last) && readShape(last); if (!before || !solveShape(before)) return null;
  const measured = now.plain.length || Object.keys(now.found).length;
  if (now.want && !measured && (!now.shape || now.shape === before.shape)) return solveShape({ ...before, want: now.want });
  if (measured && !now.want && !now.shape && (!now.unit || now.unit === before.unit)) {
    const keys = Object.keys(now.found); if (now.plain.length || keys.length !== 1) return null;
    const [key] = keys, twin = { radius: "diameter", diameter: "radius" }[key], found = { ...before.found, ...now.found }; if (twin) delete found[twin]; else if (!before.found[key]) return null;
    return solveShape({ ...before, found, plain: before.plain });
  }
  return null;
}

function roots(said) {
  const m = /^(?:(?:what(?:'s| is)|find|calculate) )?(?:the )?(cube|cubed|third|3rd|fourth|4th|fifth|5th) root of (-?\d+(?:\.\d+)?)$/.exec(said); if (!m) return null;
  const by = /^(?:c|t|3)/.test(m[1]) ? 3 : /^4|^fo/.test(m[1]) ? 4 : 5, value = Number(m[2]); if (value < 0 && by === 4) return null;
  const out = Math.sign(value) * Number((Math.abs(value) ** (1 / by)).toPrecision(12)), sure = round(out ** by) === value && !about(out); return `The ${{ 3: "cube", 4: "fourth", 5: "fifth" }[by]} root of ${neat(value, 6)} is ${sure ? "" : "about "}**${neat(out, 4)}**.`;
}

// ---- Two points ----------------------------------------------------------------------
function points(said) {
  const m = /^(?:(?:what(?:'s| is)|find|calculate) )?(?:the )?(slope|distance|midpoint|equation of the line)(?: of (?:the|a) line)?(?: (?:between|of|from|through|passing through|that goes through|going through|with))*(?: the)?(?: points?)? ?\((-?\d+(?:\.\d+)?), ?(-?\d+(?:\.\d+)?)\)(?: and| to| through|,)? ?\((-?\d+(?:\.\d+)?), ?(-?\d+(?:\.\d+)?)\)$/.exec(said); if (!m) return null;
  const [a, b, c, d] = m.slice(2).map(Number), dx = round(c - a), dy = round(d - b), signed = value => neat(value, 4).replace("-", "−"), part = value => (value < 0 ? `(${signed(value)})` : signed(value)); if (!dx && !dy) return "Both points are the same.";
  if (m[1] === "distance") { const far = Math.hypot(dx, dy); return `**${about(far) ? "About " : ""}${neat(far)}**. √(${part(dx)}² + ${part(dy)}²) = √${neat(round(dx * dx + dy * dy), 4)}.`; }
  if (m[1] === "midpoint") return `**(${signed(round((a + c) / 2))}, ${signed(round((b + d) / 2))})**, the average of the two points.`;
  if (!dx) return m[1] === "slope" ? `**There is no slope**: the line goes straight up, at x = ${signed(a)}.` : `**x = ${signed(a)}**. The line goes straight up.`;
  const slope = dy / dx, whole = Number.isInteger(dx) && Number.isInteger(dy), g = (x, y) => (y ? g(y, x % y) : Math.abs(x)), by = whole ? g(dx, dy) : 1, fraction = whole && dx / by !== 1 && dx / by !== -1 ? `${slope < 0 ? "−" : ""}${Math.abs(dy / by)}/${Math.abs(dx / by)}` : signed(slope);
  const rise = `Up ${part(dy)}, across ${part(dx)}.`; if (m[1] === "slope") return `**${fraction}**. ${rise}`;
  const meets = b - slope * a, start = whole && Number.isInteger(a) && Number.isInteger(b) && !Number.isInteger(round(meets)) ? (() => { const top = Math.round(b * dx - dy * a), k = g(top, dx); return `${Math.abs(top / k)}/${Math.abs(dx / k)}`; })() : neat(Math.abs(meets), 4), times = fraction === "1" ? "x" : fraction === "−1" ? "−x" : fraction === "0" ? "" : /\//.test(fraction) ? `(${fraction})x` : `${fraction}x`;
  return `**y = ${times}${Math.abs(meets) < 1e-9 ? times ? "" : "0" : times ? ` ${meets < 0 ? "−" : "+"} ${start}` : signed(meets)}**. The slope is ${fraction}. ${rise}`;
}

// ---- Grades ---------------------------------------------------------------------------
const POINTS = { a: 4, b: 3, c: 2, d: 1, f: 0 }, pointsOf = grade => Math.min(4, POINTS[grade[0].toLowerCase()] + (/f/i.test(grade[0]) ? 0 : grade[1] === "+" ? .3 : grade[1] === "-" ? -.3 : 0));
/** "What's my GPA with an A in math, B+ in English (3 credits)". */
function gpa(text) {
  let said = String(text ?? "").replace(/[−–—]/g, "-").replace(/\s+/g, " ").replace(/\b(plus|minus)\b/gi, w => (/p/i.test(w[0]) ? "+" : "-")).replace(/(?<=\b[ABCDFabcdf]) (?=[+-](?:\W|$))/g, "");
  if (!/\bgpa\b|\bgrade point average\b/i.test(said) || /\b(?:weighted|ap|honou?rs|raise|bring|need|required?|good|minimum|average gpa|get into|scale)\b/i.test(said) || said.length > 400) return null;
  said = said.replace(/\bgpa\b|\bgrade point average\b/gi, " ");
  // "An A" has a big letter; "a, b+, c" is read when nothing else is there.
  const big = /(?:^|[^A-Za-z'])[A-DF][+-]?(?:'?s)?(?![A-Za-z'])/.test(said.replace(/^\W*[A-Z][a-z]+/, "")), small = !big && /((?:\b[a-df][+-]?(?:, ?(?:and )?| and | ))+(?:and )?[a-df][+-]?)\W*$/.exec(said)?.[1]; if (!big && !small) return null;
  const source = big ? said : small, COUNT = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 }, all = [], words = Object.keys(COUNT).join("|"), CREDIT = "\\(?(\\d(?:\\.\\d)?)[ -]?(?:credits?|cr|units?|hours?)(?: hours?| class| course)?\\)?";
  const rest = source.replace(new RegExp(`(?:\\b(\\d{1,2}|${words}) )?(?<![A-Za-z'])(${big ? "[A-DF]" : "[a-df]"}[+-]?)(?:'?s)?(?![A-Za-z'+])(?:(?: (?:in|for|on|from|with|worth))?(?: an?)?,? ?${CREDIT})?((?: (?:in|for|on) (?!an? \\d)(?:[A-Za-z]+ ?){1,3}?(?=[,.;?]|$| and| with|\\())?(?:(?: with| worth| for)? ?${CREDIT})?)?`, "g"), (whole, many, grade, first, tail, second) => { const n = many ? COUNT[many] ?? Number(many) : 1; for (let i = 0; i < n && all.length < 80; i++) all.push({ grade: grade.toUpperCase(), credits: first ?? second ? Number(first ?? second) : null }); return " "; });
  const counted = all.filter(each => each.credits !== null).length; if (all.length < 2 || /\d/.test(rest) || counted && counted !== all.length) return null;
  const credits = all.reduce((sum, each) => sum + (each.credits ?? 1), 0), sum = all.reduce((total, each) => total + pointsOf(each.grade) * (each.credits ?? 1), 0); if (!credits) return null;
  return `**${(sum / credits).toFixed(2)}**. ${all.length > 12 ? `${all.length} grades` : all.map(each => `${each.grade} ${pointsOf(each.grade).toFixed(1)}${each.credits === null ? "" : ` × ${each.credits}`}`).join(", ")}. That is ${neat(round(sum))} points over ${counted ? `${neat(credits)} credits` : `${all.length} classes, each counted the same`}.\n\nThis is the usual 4.0 scale, where an A+ counts as 4.0 too. Some schools count a little differently.`;
}
const LETTER = { a: 90, b: 80, c: 70, d: 60 };
/** What the final has to be, in looser words than plain-sums.mjs reads, or with a letter. Asks for the figure that is missing. */
function finalNeeded(said, asks) {
  const about = words => /\b(?:final|exam|midterm|last test)\b/.test(words) && /\bneed|have to (?:get|score)|must i\b/.test(words) && /\b(?:what|how much|how high)\b.*\b(?:grade|score|percent|need (?:to (?:get|score) )?on (?:the|my))\b|%/.test(words) && !/\b(?:study|shoes|bring|when|where|time|register|sign up|calculator)\b/.test(words);
  let all = said, follow = false;
  if (!about(said)) { const last = asks.slice(-2).map(tidy), from = last.findLastIndex(words => about(words)); if (from < 0 || !/\d/.test(said) || said.length > 120) return null; const before = last.slice(from).join(" , "); if (!parts(before).missing.length) return null; all = `${before} , ${said}`; follow = true; }
  const { now, weight, goal, missing, letter } = parts(all);
  if (follow && missing.length && !/\b(?:worth|have|want|counts?|now|grade|final|%)/.test(said)) return null;
  if (missing.length) {
    const list = missing.length > 1 ? `${missing.slice(0, -1).join(", ")} and ${missing.at(-1)}` : missing[0];
    return `I can work that out. Tell me ${list}. For example: "I have an 85, the final is worth 20% and I want a 90."`;
  }
  if (weight <= 0 || weight >= 100 || now > 120 || goal > 120) return null;
  return finalWords(now, weight, goal, letter && ` (${letter})`);
}
function parts(words) {
  const P = "(\\d{1,3}(?:\\.\\d+)?)", said = words.replace(/ percent\b/g, "%"), find = (...all) => { for (const each of all) { const m = new RegExp(each).exec(said); if (m) return Number(m[1]); } return null; };
  const weight = find(`(?:worth|counts?(?: for| as)?|weighs?|weighted(?: at)?|makes? up|weight(?: is| of)?) (?:about )?${P} ?%?`, `(?:final|exam|midterm|test|it)(?: exam)? is ${P} ?% (?:of|and|,)`, `${P} ?% (?:of (?:my|the|our)(?: \\w+){0,2} grade|final|exam|weight)`);
  const own = said.replace(new RegExp(`(?:worth|counts?(?: for| as)?|weighs?|weighted(?: at)?|makes? up|weight(?: is| of)?) (?:about )?${P} ?%?`), " ");
  const at = (...all) => { for (const each of all) { const m = new RegExp(each).exec(own); if (m) return m; } return null; }, G = "(?:an? |at least |a grade of |about )*(\\d{1,3}(?:\\.\\d+)?(?! ?% of)|[abcd]\\b(?![+-]))";
  const to = at(`\\b(?:want|hope for|aim(?:ing)? for|goal is|target is)(?: to (?:get|have|finish with|end (?:up )?with|end at|keep))? ${G}`, `\\b(?:to|and) (?:get|keep|have|finish with|finish at|end (?:up )?with|end at|make|reach|earn|maintain|still get) ${G}`, `\\b(?:need|get|score)(?: on (?:the|my)(?: \\w+)? (?:final|exam|midterm))(?: exam)? (?:for|to get) ${G}`, `\\bfor ${G}(?: (?:overall|in the class|total))?(?:$| ,)`), pass = !to && /\bto pass\b/.test(own);
  const has = at(`\\b(?:i have|i've got|i've|i got|i'm at|im at|i am at|have|currently(?: have| at)?|(?:grade|average)(?: right now| now)? is(?: currently)?|with|at|sitting at) (?:an? |about |currently )*${P}(?! ?% ?(?:final|exam))`, `^${P} ?%? (?:now|in the class|right now)`, `\\b(?:an?|my) ${P} (?:now|average|in (?:the )?class|right now)`);
  const goal = pass ? 60 : to ? LETTER[to[1]] ?? Number(to[1]) : null, now = has && has.index !== to?.index ? Number(has[1]) : null, missing = [];
  if (now === null) missing.push("your grade now"); if (weight === null) missing.push("how much the final counts"); if (goal === null) missing.push("the grade you want");
  return { now, weight, goal, missing, letter: pass ? "a pass at most schools" : to && LETTER[to[1]] ? `${/a/.test(to[1]) ? "an" : "a"} ${to[1].toUpperCase()} at most schools` : "" };
}
/** "Homework 90 worth 20%, tests 80 worth 50%". */
function weightedGrade(said) {
  if (!/\b(?:grade|average|weighted)\b/.test(said) || !/\b(?:worth|weight\w*|counts?|%)/.test(said) || said.length > 300) return null;
  const found = [], rest = said.replace(/ percent\b/g, "%").replace(/(\d{1,3}(?:\.\d+)?)%?(?: on (?:the |my )?[a-z]+)?,? ?(?:\(|(?:which is |that's |that is )?(?:worth|weighted|weighs|counts?(?: for| as)?|at a weight of|with a weight of) )(\d{1,3}(?:\.\d+)?) ?%\)?/g, (all, grade, weight) => { found.push([Number(grade), Number(weight)]); return " "; });
  const total = round(found.reduce((sum, [, w]) => sum + w, 0)); if (found.length < 2 || /\d/.test(rest) || !total || total > 100 || found.some(([grade]) => grade > 150)) return null;
  const sum = found.reduce((all, [grade, w]) => all + grade * w, 0);
  return `**${about(sum / total) ? "About " : ""}${neat(sum / total)}%**. ${found.map(([grade, w]) => `${neat(grade)} × ${neat(w)}%`).join(" + ")}${total < 100 ? `.\n\nThat is your grade so far: these parts are ${neat(total)}% of the class.` : "."}`;
}

/** The exact answer in words, or null when Athena should answer. `asks` are the owner's messages before it, oldest first. */
export function schoolMath(text, asks = []) {
  const said = tidy(text); if (!said || said.length > 400) return null;
  return algebra(text) ?? roots(said) ?? points(said) ?? shapes(said, asks) ?? gpa(text) ?? finalNeeded(said, asks) ?? weightedGrade(said);
}
