// MATH-CARD-1: a sum out of a school book is set as it is in one. An equation
// stands with its = under the = of the step before it, a fraction has its line
// and a root its roof, and what comes out of it stands large on top. A shape is
// drawn with the sides it was asked with, in their true proportion, and a grade
// average shows its grades.
// She says the same words as before, letter for letter: the signs a book sets
// otherwise (/ and the brackets round what stands under a line) stay in the
// text and are not shown. What fits no form is left to the other cards.
import { RegExp } from "./kept-pattern.mjs";
const UP = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9" }, UPS = Object.keys(UP).join(""), N = "\\(?[−-]?\\d[\\d,]*(?:\\.\\d+)?\\)?";

// ── How a line of it is set ─────────────────────────────────────
const TOKEN = new RegExp(`\\s+|[${UPS}]+|[A-Za-zπ]{2,}|\\d[\\d,]*(?:\\.\\d+)?|.`, "gu");
/**
 * A line of mathematics as a tree: { kind: "text" | "letter" | "up" | "part" (a fraction) | "root" | "in" (brackets), … }.
 * Joined by `wordsOf`, it is the line again.
 */
export function readMath(line) {
  const tokens = line.match(TOKEN) ?? []; let at = 0;
  const space = () => (/^\s+$/.test(tokens[at] ?? "") ? tokens[at++] : "");
  // One thing that can stand over or under a line: 2x², (x − 2), √41, 3i√3.
  function thing() {
    const out = [];
    for (;;) {
      const token = tokens[at]; if (token === undefined) break;
      if (token === "(") { const from = at++, inside = list(")"); if (tokens[at] !== ")") { at = from + 1; out.push({ kind: "text", text: "(" }); break; } at++; out.push({ kind: "in", inside }); }
      else if (token === "√") { at++; const under = thing1(); out.push({ kind: "root", under }); }
      else if (new RegExp(`^[${UPS}]+$`, "u").test(token)) { at++; out.push({ kind: "up", text: token }); }
      else if (/^[A-Za-zπ]$/.test(token)) { at++; out.push({ kind: "letter", text: token }); }
      else if (/^\d/.test(token)) { if (out.length) break; at++; out.push({ kind: "text", text: token }); }
      else break;
      // Two brackets side by side are two things; a fraction takes only the one beside its line.
      if (out.at(-1).kind === "in" && tokens[at] === "(") break;
    }
    return out;
  }
  function thing1() { const token = tokens[at]; if (token === "(") return thing(); if (/^(?:\d.*|[A-Za-zπ])$/.test(token ?? "")) { at++; return [{ kind: /^\d/.test(token) ? "text" : "letter", text: token }]; } return []; }
  function list(end) {
    const out = [];
    while (at < tokens.length && tokens[at] !== end) {
      const top = thing(); if (!top.length) { out.push({ kind: "text", text: tokens[at++] }); continue; }
      const from = at, before = space();
      if (tokens[at] === "/") { at++; const after = space(), under = thing(); if (under.length) { out.push({ kind: "part", top, line: `${before}/${after}`, under }); continue; } }
      at = from; out.push(...top);
    }
    return out;
  }
  return list();
}
export const wordsOf = tree => tree.map(({ kind, text, top, line, under, inside }) => kind === "part" ? `${wordsOf(top)}${line}${wordsOf(under)}` : kind === "root" ? `√${wordsOf(under)}` : kind === "in" ? `(${wordsOf(inside)})` : text).join("");

const EQUAL = "(?:=|<|>|≤|≥)";
/** One step: what is done, and the line it leads to. { parts: [{ kind: "do" | "mark" | "line" | "rest", text }] } */
export function readStep(text) {
  const found = new RegExp(`^(?:(Start with|Then)( )|([^:=]{3,90}?)(: |, (?=[a-z] = \\()))([^:]*? ${EQUAL} [^:]*?)(?:(, )((?:so|with|for) .+))?$`, "u").exec(text);
  if (!found) return { parts: [{ kind: "do", text }] };
  const [, short, gap, long, colon, line, comma = "", rest = ""] = found, does = short ?? long, join = gap ?? colon; return { parts: [{ kind: "do", text: does }, { kind: "mark", text: join }, { kind: "line", text: line }, { kind: "mark", text: comma }, { kind: "rest", text: rest }].filter(each => each.text) };
}
/** "x = 4." as what she found out and what she adds: { most, dot, rest }, for an answer that begins with a bold part. */
const FOUND = new RegExp(`^(?:[a-z] ${EQUAL} .+|No real number works|\\(.+\\)|.*[a-zπ²³√].*)$`, "u");

// ── A shape in its true proportion ──────────────────────────────
const SHAPES = [
  ["semicircle", `Half of π × radius² = π × (${N})²`], ["cone", `1/3 × π × radius² × height = 1/3 × π × (${N})² × (${N})`], ["cylinder", `π × radius² × height = π × (${N})² × (${N})`], ["sphere", `4(?:/3)? × π × radius[²³] = 4(?:/3)? × π × (${N})[²³]`],
  ["circle", `π × radius² = π × (${N})²`], ["circle", `2 × π × radius = 2 × π × (${N})(?!²)`], ["cylinder", `Both ends, 2 × π × (${N})², and the side, 2 × π × ${N} × (${N})`], ["trapezoid", `Half of \\((${N}) \\+ (${N})\\) × (${N})`], ["triangle", `Half of (${N}) × (${N})`],
  ["parallelogram", `Base × height = (${N}) × (${N})`], ["pyramid", `1/3 × base × height = 1/3 × (${N})² × (${N})`], ["right", `√\\((${N})² \\+ (${N})²\\)`, /hypotenuse|right|triangle|legs?|distance|ladder/], ["rectangle", `√\\((${N})² \\+ (${N})²\\)`, /diagonal/], ["slope", `(?:The slope is .{1,12}\\. )?Up (${N}), across (${N})`], ["cube", `6 sides of (${N})`],
  ["box", `(?:Twice each of )?(${N}) × (${N})(?: × |, ${N} × )(${N})`, /volume|surface|box|cube|room|tank|pool/], ["rectangle", `2 × \\((${N}) \\+ (${N})\\)`], ["square", `4 × (${N})`, /square/], ["rectangle", `(${N}) × (${N})`, /\barea\b|rectang|square/],
].map(([kind, form, asked]) => [kind, new RegExp(`^${form}`, "u"), asked]);
/** The shape her own line works out, with its measures: { kind, sizes, names }, or null. `asked` is the question, where the line alone could be any product. */
export function shapeIn(rest, asked = "") {
  for (const [kind, form, needs] of SHAPES) {
    const found = form.exec(rest); if (!found || needs && !needs.test(asked.toLowerCase())) continue;
    const names = found.slice(1).filter(Boolean).map(text => text.replace(/[()]/g, "")), sizes = names.map(text => Number(text.replace(/,/g, "").replace("−", "-"))); return sizes.every(size => size !== 0 && Number.isFinite(size)) ? { kind, names, sizes } : null;
  }
  return null;
}
const near = (value, least, most) => Math.min(most, Math.max(least, value)), at = value => Number(value.toFixed(1));
/** What is drawn: flat and round faces, dashed lines behind, and the measures. Everything in a field of 200 by 160. */
export function drawn({ kind, names, sizes }) {
  const [a, b = a, c = b] = sizes, face = (d, tone = "front") => ({ d, tone }), poly = (...points) => `M${points.map(([x, y]) => `${at(x)} ${at(y)}`).join("L")}Z`, faces = [], lines = [], marks = [];
  const mark = (text, x, y) => marks.push({ text, x: at(x), y: at(y) }), rule = (x1, y1, x2, y2, soft = false) => lines.push({ x1: at(x1), y1: at(y1), x2: at(x2), y2: at(y2), soft }), oval = (x, y, rx, ry) => `M${at(x - rx)} ${at(y)}a${at(rx)} ${at(ry)} 0 1 0 ${at(2 * rx)} 0a${at(rx)} ${at(ry)} 0 1 0 ${at(-2 * rx)} 0Z`;
  // The longest side fills the field; a very long or flat one is shown a little rounder, so that both measures stay readable.
  const fit = (w, h, W = 130, H = 104) => { const shape = near(w / h, .36, 3.4), k = Math.min(W / shape, H); return [k * shape, k]; };
  if (kind === "circle" || kind === "sphere") { faces.push(face(oval(100, 80, 62, 62), kind === "sphere" ? "ball" : "front")); if (kind === "sphere") faces.push(face(oval(100, 80, 62, 17), "ring")); rule(100, 80, 162, 80); lines.push({ dot: true, x1: 100, y1: 80 }); mark(names[0], 131, 70); }
  else if (kind === "semicircle") { faces.push(face("M34 112A66 66 0 0 1 166 112Z")); rule(100, 112, 166, 112); lines.push({ dot: true, x1: 100, y1: 112 }); mark(names[0], 133, 130); }
  else if (kind === "cylinder" || kind === "cone") {
    const [w, h] = fit(2 * a, b, 112, 100), x = 88, top = 80 - h / 2, low = 80 + h / 2, rx = w / 2, ry = Math.min(18, rx * .3); faces.push(kind === "cone" ? face(`M${at(x)} ${at(top)}L${at(x - rx)} ${at(low)}A${at(rx)} ${at(ry)} 0 0 0 ${at(x + rx)} ${at(low)}Z`, "round") : face(`M${at(x - rx)} ${at(top)}V${at(low)}A${at(rx)} ${at(ry)} 0 0 0 ${at(x + rx)} ${at(low)}V${at(top)}Z`, "round"));
    if (kind === "cylinder") faces.push(face(oval(x, top, rx, ry), "top")); const y = kind === "cone" ? low : top; rule(x, y, x + rx, y); lines.push({ dot: true, x1: at(x), y1: at(y) }); mark(names[0], x + rx / 2, kind === "cone" ? low + ry + 15 : top - ry - 3); rule(x + rx + 14, top, x + rx + 14, low, true); mark(names[1], x + rx + 30, 84);
  } else if (kind === "triangle" || kind === "right" || kind === "slope") {
    const wide = Math.abs(kind === "triangle" ? a : b), tall = Math.abs(kind === "triangle" ? b : a), down = kind === "slope" && a * b < 0, [w, h] = fit(wide, tall, 124, 98), x = 100 - w / 2 - 6, low = 72 + h / 2, top = low - h;
    if (kind === "triangle") { const tip = x + w * .38; faces.push(face(poly([x, low], [x + w, low], [tip, top]))); rule(tip, top, tip, low, true); mark(names[0], x + w / 2, low + 20); mark(names[1], tip + 15, low - h / 2 + 12); }
    else { const corner = down ? [x, low] : [x + w, low], tip = down ? [x, top] : [x + w, top]; faces.push(face(poly([x, low], [x + w, low], tip))); const s = Math.min(11, w / 4, h / 4), d = down ? s : -s; lines.push({ d: `M${at(corner[0] + d)} ${at(low)}v${at(-s)}h${at(-d)}` }); lines.push({ long: true, x1: at(down ? x : x), y1: at(down ? top : low), x2: at(x + w), y2: at(down ? low : top) }); mark(names[kind === "slope" ? 1 : 1], x + w / 2, low + 20); mark(names[0], down ? x - 15 : x + w + 16, low - h / 2 + 5); }
  } else if (kind === "rectangle" || kind === "square" || kind === "parallelogram") {
    const [w, h] = fit(a, kind === "square" ? a : b, 128, 100), lean = kind === "parallelogram" ? 24 : 0, x = 92 - w / 2, low = 72 + h / 2, top = low - h; faces.push(face(poly([x, low], [x + w - lean, low], [x + w, top], [x + lean, top]))); mark(names[0], x + (w - lean) / 2, low + 20);
    if (lean) { rule(x + lean, top, x + lean, low, true); mark(names[1], x + lean + 14, low - h / 2 + 5); } else mark(names[1] ?? names[0], x + w + 17, low - h / 2 + 5);
  } else if (kind === "trapezoid") { const long = Math.max(a, b), [w, h] = fit(long, c, 128, 92), x = 100 - w / 2, low = 84 + h / 2, top = low - h, half = near(a / long, .25, 1) * w / 2, under = near(b / long, .25, 1) * w / 2; faces.push(face(poly([x + w / 2 - under, low], [x + w / 2 + under, low], [x + w / 2 + half, top], [x + w / 2 - half, top]))); mark(names[0], 100, top - 8); mark(names[1], 100, low + 19); rule(100, top, 100, low, true); mark(names[2], 115, low - h / 2 + 5); }
  else if (kind === "cube" || kind === "box") {
    const d = kind === "cube" ? a : b, e = kind === "cube" ? a : c, most = Math.max(a, d, e), [w, deep, h] = [a, d, e].map(size => near(size / most, .28, 1) * 88), sx = deep * .5, sy = deep * .36, x = 92 - (w + sx) / 2, low = 76 + (h + sy) / 2, top = low - h;
    faces.push(face(poly([x, top], [x + w, top], [x + w + sx, top - sy], [x + sx, top - sy]), "top"), face(poly([x + w, low], [x + w + sx, low - sy], [x + w + sx, top - sy], [x + w, top]), "side"), face(poly([x, low], [x + w, low], [x + w, top], [x, top]))); mark(names[0], x + w / 2, low + 19); if (kind === "box") { mark(names[1], x + w + sx / 2 + 14, low - sy / 2 + 14); mark(names[2], x + w + sx + 16, top - sy + h / 2 + 5); }
  } else if (kind === "pyramid") { const [w, h] = fit(a * 1.3, b, 112, 100), x = 92 - w / 2, low = 78 + h / 2, top = low - h, sx = w * .3, sy = w * .2, tip = [x + (w - sx) / 2 + sx / 2, top]; faces.push(face(poly([x + w - sx, low], [x + w, low - sy], tip), "side"), face(poly([x, low], [x + w - sx, low], tip))); rule(tip[0], top, tip[0], low - sy / 2, true); mark(names[0], x + (w - sx) / 2, low + 19); mark(names[1], tip[0] + 11, low - h / 2 + 8); }
  return { faces, lines, marks };
}

// ── Grades ──────────────────────────────────────────────────────
const ONE = "[A-DF][+-]? \\d\\.\\d(?: × \\d+(?:\\.\\d)?)?", GRADES = new RegExp(`^(${ONE}(?:, ${ONE})+)(\\. )(That is .+)$`, "u");
/** "A 4.0, B+ 3.3" as [{ grade, points }], with what comes after it, or null. */
export function readGrades(rest) { const found = GRADES.exec(rest); return found && { grades: found[1].split(", ").map(each => { const [, grade, points] = /^(\S+) (.+)$/.exec(each); return { grade, points }; }), dot: found[2], more: found[3] }; }

const SVG = "http://www.w3.org/2000/svg", LIGHT = { front: ["#63a6ff", "#2561c4", 1], side: ["#2f6ed2", "#123f8f", 1], top: ["#b4d8ff", "#6fb0ff", 1], round: ["#2b67c6", "#6db0ff", 0] }; let made_ = 0;
/**
 * @param {Element} node her answer as it was drawn
 * @param {string} source
 * @param {{ asked?: () => { text: string } | null, say?: (text: string) => string }} by what was asked, and the owner's language: a sentence it has words for is left to it
 * @returns {boolean} whether it is a card now
 */
export function dressMath(node, source, { asked = () => null, say = text => text } = {}) {
  const document = node.ownerDocument, blocks = [...node.children ?? []], [first, second, ...more] = blocks; if (source !== "exact" || first?.tagName !== "P" || blocks.length > 5) return false;
  const text = first.textContent, strong = first.children.length === 1 && first.firstElementChild.tagName === "STRONG" ? first.firstElementChild : null; if (!strong || say(text) !== text) return false;
  const before = strong.previousSibling?.textContent ?? "", most = strong.textContent, rest = text.slice(before.length + most.length);
  const make = (name, words = "", tag = "span") => { const made = document.createElement(tag); if (name) made.className = name; made.textContent = words; made.translate = false; return made; }, mark = words => make("money-mark", words);
  const set = tree => tree.map(({ kind, text: words, top, line, under, inside }) => {
    if (kind === "part") { const made = make("math-part"), only = (side, name) => { const cell = make(name), one = side.length === 1 && side[0].kind === "in"; cell.append(...one ? [mark("("), ...set(side[0].inside), mark(")")] : set(side)); return cell; }; made.append(only(top, "math-top"), mark(line), only(under, "math-under")); return made; }
    if (kind === "root") { const made = make("math-root", "√"), roof = make("math-roof"), one = under.length === 1 && under[0].kind === "in"; roof.append(...one ? [mark("("), ...set(under[0].inside), mark(")")] : set(under)); made.append(roof); return made; }
    if (kind === "in") { const made = make("math-in"); made.append("(", ...set(inside), ")"); return made; }
    if (kind === "up") { const made = make("math-up"); made.dataset.raised = [...words].map(each => UP[each]).join(""); made.append(mark(words)); return made; }
    return kind === "letter" ? make("math-letter", words) : words;
  });
  const line = (name, words) => { const made = make(`math-line ${name}`); made.append(...set(readMath(words))); return made; };
  const card = () => { const made = make("math-card", "", "div"); node.replaceChildren(made); return made; };

  // A shape: the drawing beside what comes out of it.
  const formula = rest.replace(/^\. /, ""), shape = !before && !second && rest !== formula ? shapeIn(formula, asked()?.text ?? "") : null;
  if (shape) {
    const made = card(), { faces, lines, marks } = drawn(shape), svg = document.createElementNS(SVG, "svg"), put = (tag, of, words) => { const one = document.createElementNS(SVG, tag); for (const [name, value] of Object.entries(of)) one.setAttribute(name, value); if (words) one.textContent = words; svg.append(one); };
    svg.setAttribute("viewBox", "0 0 200 160"); svg.setAttribute("aria-hidden", "true"); svg.classList.add("math-shape"); const own = `math-light-${++made_}`, defs = document.createElementNS(SVG, "defs"); svg.append(defs);
    // Light from the upper left, as on everything in the app.
    const shine = (tone, tag, of, stops) => { const one = document.createElementNS(SVG, tag); one.id = `${own}-${tone}`; for (const [name, value] of Object.entries(of)) one.setAttribute(name, value); for (const [at, color] of stops) { const stop = document.createElementNS(SVG, "stop"); stop.setAttribute("offset", at); stop.setAttribute("stop-color", color); one.append(stop); } defs.append(one); };
    for (const { d, tone } of faces) {
      if (LIGHT[tone] && !defs.querySelector(`#${own}-${tone}`)) { const [light, dark, slant] = LIGHT[tone]; shine(tone, "linearGradient", slant ? { x1: 0, y1: 0, x2: .8, y2: 1 } : { x1: 0, y1: 0, x2: 1, y2: 0 }, slant ? [[0, light], [1, dark]] : [[0, light], [.3, dark], [1, "#153f8d"]]); }
      if (tone === "ball") shine(tone, "radialGradient", { cx: .34, cy: .28, r: .8 }, [[0, "#c6e2ff"], [.35, "#4f95f5"], [1, "#12397f"]]);
      put("path", { d, class: `math-face math-${tone}`, ...(tone === "ring" ? {} : { fill: `url(#${own}-${tone})` }) });
    }
    for (const one of lines) if (one.dot) put("circle", { cx: one.x1, cy: one.y1, r: 3.4, class: "math-dot" }); else if (one.d) put("path", { d: one.d, class: "math-rule" }); else put("line", { x1: one.x1, y1: one.y1, x2: one.x2, y2: one.y2, class: one.soft ? "math-rule math-soft" : one.long ? "math-rule math-long" : "math-rule" });
    // The measures are said in her line; here they are part of the picture, drawn by CSS, so that no number is read twice.
    const holder = make("math-drawing"); holder.setAttribute("aria-hidden", "true"); holder.append(svg, ...marks.map(({ text: words, x, y }) => { const one = make("math-measure"); one.dataset.size = words; one.style.setProperty("--x", `${x / 2}%`); one.style.setProperty("--y", `${y / 1.6}%`); return one; }));
    first.replaceChildren(make("math-most", most), mark(". "), line("math-how", formula)); first.classList.add("math-found"); made.append(holder, first); made.dataset.math = "shape"; return true;
  }
  // A grade average: one tile for each grade.
  const graded = !before && rest !== formula ? readGrades(formula) : null;
  if (graded && blocks.length < 3 && (!second || second.tagName === "P")) {
    const made = card(), row = make("math-grades"); graded.grades.forEach(({ grade, points }, i) => { if (i) row.append(mark(", ")); const tile = make("math-grade"); tile.dataset.grade = grade[0]; tile.append(make("", grade, "b"), mark(" "), make("", points)); row.append(tile); });
    first.replaceChildren(make("math-most", most), mark(". "), row, mark(graded.dot), make("math-more", graded.more)); first.classList.add("math-found"); made.append(first); if (second) { second.classList.add("math-note"); made.append(second); } made.dataset.math = "grades"; return true;
  }
  // An equation with its steps, or one line that is turned into another.
  const list = blocks.find(block => block.tagName === "OL"), steps = list && [...list.children];
  if (list ? list !== second || before || !FOUND.test(most) || !/^(?:Start with |First equation: )/.test(steps[0]?.textContent ?? "") || steps.some(step => step.children.length) || more.some(block => block.tagName !== "P" || block.children.length) : !/ = $/.test(before) || !/[a-z]/.test(before) || /[a-z]{3}/i.test(before) || blocks.slice(1).some(block => block.tagName !== "P" || block.children.length)) return false;
  const made = card(); made.dataset.math = list ? "steps" : "line";
  if (!list) { first.replaceChildren(line("math-from", before.slice(0, -3)), mark(" = "), Object.assign(line("math-most", most), { translate: false }), ...(rest ? [/^,/.test(rest) ? mark(", ") : "", make("math-more", rest.replace(/^, /, ""))] : [])); }
  else {
    const [, join = "", added = ""] = /^(, |\. )?(.*)$/s.exec(rest); first.replaceChildren(line("math-most", most), mark(join || ""), ...(added === "." ? [mark(".")] : added ? [make("math-more", added)] : []));
    list.classList.add("math-steps"); for (const step of steps) { const { parts } = readStep(step.textContent); step.replaceChildren(...parts.map(({ kind, text: words }) => {
      if (kind === "mark") return mark(words); if (kind === "do") return make("math-do", words); if (kind === "rest") return line("math-with", words);
      const [, left, equal, right] = new RegExp(`^(.*?)( ${EQUAL} )(.*)$`, "u").exec(words), row = make("math-row"); row.toggleAttribute("data-wide", right.length > 20 && left.length < 8); row.append(line("math-left", left), make("math-equal", equal), line("math-right", right)); return row;
    })); }
  }
  first.classList.add("math-found"); made.append(first, ...blocks.slice(1));
  for (const block of blocks.slice(1)) if (block.tagName === "P") { const words = block.textContent, side = /^(Top|Bottom)(: )(.+)$/.exec(words); block.classList.add(/^Check:/.test(words) ? "math-check" : "math-note"); block.replaceChildren(...side ? [make("math-do", side[1]), mark(side[2]), line("", side[3])] : [line("math-said", words)]); }
  return true;
}
