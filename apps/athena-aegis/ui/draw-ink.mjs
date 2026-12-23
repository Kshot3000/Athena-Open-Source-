/**
 * DRAW-1, DRAW-2: puts the things of a board on a canvas, whole or partly drawn,
 * in the inks of the board's look. Shapes by rough.js, strokes by perfect-freehand.
 */
import rough from "./vendor/board/rough.mjs";
import { getStroke } from "./vendor/board/freehand.mjs";
import { INKS, isLink, pullOf } from "./draw-board.mjs";

const generator = rough.generator(), kept = new WeakMap(), HAND = "Caveat, 'DM Sans', sans-serif";
/** What each look writes with. The names stay, so a board can change its look. */
export const LOOKS = Object.freeze({
  night: { inks: INKS, fill: .13, marker: .46, glow: true },
  slate: { inks: { chalk: "#f3f4ee", light: "#a6dcec", gold: "#f4dc96", leaf: "#b3e0b4", coral: "#f5b3a3", violet: "#d3c6f5" }, fill: .15, marker: .42, chalk: true },
  paper: { inks: { chalk: "#1c2b3a", light: "#0f6f96", gold: "#a8700c", leaf: "#23794b", coral: "#c0432c", violet: "#6b48b8" }, fill: .13, marker: .32 },
});
const NOTES = { chalk: "#eef4f8", light: "#a5e6f5", gold: "#ffdf8a", leaf: "#b4ecc6", coral: "#ffc0b0", violet: "#d8c9ff" };

function outline({ points, size, look }) {
  const marker = look === "marker", edge = getStroke(points, marker ? { size: size * 5, thinning: 0, smoothing: .7, streamline: .5 } : { size: size * 1.7, thinning: .55, smoothing: .65, streamline: .4, simulatePressure: points.every(p => p[2] === .5) }), path = new Path2D(); if (edge.length < 2) return path;
  // Through the middle of each pair of points, so that no corner shows.
  path.moveTo((edge.at(-1)[0] + edge[0][0]) / 2, (edge.at(-1)[1] + edge[0][1]) / 2); edge.forEach(([x, y], i) => { const [a, b] = edge[(i + 1) % edge.length]; path.quadraticCurveTo(x, y, (x + a) / 2, (y + b) / 2); }); path.closePath(); return path;
}
/** The clean outline of a shape, for its soft fill and for rough.js to follow. */
function clean({ kind, x, y, w, h }) {
  if (kind === "oval") return `M${x} ${y + h / 2}a${w / 2} ${h / 2} 0 1 0 ${w} 0a${w / 2} ${h / 2} 0 1 0 ${-w} 0Z`; if (kind === "diamond") return `M${x + w / 2} ${y}L${x + w} ${y + h / 2}L${x + w / 2} ${y + h}L${x} ${y + h / 2}Z`; if (kind === "triangle") return `M${x + w / 2} ${y}L${x + w} ${y + h}L${x} ${y + h}Z`;
  const r = Math.min(18, Math.min(Math.abs(w), Math.abs(h)) * .22), sx = Math.sign(w) * r, sy = Math.sign(h) * r; return `M${x + sx} ${y}L${x + w - sx} ${y}Q${x + w} ${y} ${x + w} ${y + sy}L${x + w} ${y + h - sy}Q${x + w} ${y + h} ${x + w - sx} ${y + h}L${x + sx} ${y + h}Q${x} ${y + h} ${x} ${y + h - sy}L${x} ${y + sy}Q${x} ${y} ${x + sx} ${y}Z`;
}
function lines(item) {
  const { x, y, w, h, seed, bend = 0 } = item, how = { seed, roughness: 1, bowing: 1.1, strokeWidth: 3, stroke: "#000", preserveVertices: true };
  if (item.kind === "oval") return [generator.ellipse(x + w / 2, y + h / 2, w, h, { ...how, roughness: 1.2 })]; if (!isLink(item)) return [generator.path(clean(item), how)];
  const pull = pullOf(item), shaft = bend ? generator.path(`M${x} ${y}Q${pull.x} ${pull.y} ${x + w} ${y + h}`, { ...how, roughness: .7 }) : generator.line(x, y, x + w, y + h, how); if (item.kind === "line") return [shaft];
  const turn = bend ? Math.atan2(y + h - pull.y, x + w - pull.x) : Math.atan2(h, w), reach = Math.min(16 + (item.line ?? 2.6) * 2, Math.hypot(w, h) * .4), tip = side => generator.line(x + w, y + h, x + w - Math.cos(turn + side) * reach, y + h - Math.sin(turn + side) * reach, { ...how, roughness: .7 }); return [shaft, tip(.46), tip(-.46)];
}
/** A shape as { path, node, length }, kept until the shape changes. */
function strokes(item, document) {
  let made = kept.get(item); if (made) return made;
  made = lines(item).flatMap(shape => generator.toPaths(shape)).map(({ d }) => { const node = document.createElementNS("http://www.w3.org/2000/svg", "path"); node.setAttribute("d", d); const parts = (d.match(/M/g) ?? [1]).length; return { path: new Path2D(d), node, parts, length: node.getTotalLength() }; }); made.fill = isLink(item) ? null : new Path2D(clean(item)); kept.set(item, made); return made;
}
/** Words broken into lines that fit. */
export function wrap(pen, words, width) { const out = []; for (const line of words.split("\n")) { let own = ""; for (const word of line.split(" ")) { const next = own ? `${own} ${word}` : word; if (own && pen.measureText(next).width > width) { out.push(own); own = word; } else own = next; } out.push(own); } return out; }
/** How words stand in a shape or a note: { size, rows, inner }. They grow smaller until they fit. */
export function fitWords(pen, { kind, w, h, size: own }, words) {
  const inside = kind !== "text", pad = kind === "note" ? 16 : kind === "diamond" ? w * .22 : kind === "triangle" ? w * .24 : kind === "oval" ? w * .13 : 10, inner = Math.abs(w) - Math.abs(pad) * 2, tall = kind === "triangle" ? Math.abs(h) * .55 : Math.abs(h); let size = own ?? (kind === "note" ? 27 : 28), rows;
  for (;;) { pen.font = `600 ${size}px ${HAND}`; rows = inside ? wrap(pen, words, inner) : words.split("\n"); if (!inside || size <= 13 || rows.length * size * 1.05 <= tall - 8 && rows.every(r => pen.measureText(r).width <= inner + 6)) return { size, rows, inner }; size -= 2; }
}
/** The middle of the words, up and down. */
export const wordsAt = ({ kind, y, h }) => y + h * (kind === "triangle" ? .68 : .5);
function letters(pen, item, words, ink, part) {
  const inside = item.kind !== "text", { size, rows } = fitWords(pen, item, words); let left = Math.ceil(words.length * part); pen.fillStyle = ink; pen.textBaseline = "middle"; pen.textAlign = inside ? "center" : "left"; const step = size * 1.05, x = inside ? item.x + item.w / 2 : item.x, y0 = inside ? wordsAt(item) - (rows.length - 1) * step / 2 : item.y + size * .6;
  rows.forEach((row, i) => { if (left > 0) { const shown = row.slice(0, left); if (inside && shown.length < row.length) { pen.textAlign = "left"; pen.fillText(shown, x - pen.measureText(row).width / 2, y0 + i * step); pen.textAlign = "center"; } else pen.fillText(shown, x, y0 + i * step); } left -= row.length + 1; });
}
/** Words that ride on an arrow, beside its middle. */
function aside(pen, item, ink, part) { const pull = pullOf(item), x = (item.x + item.w / 2 + pull.x) / 2, y = (item.y + item.h / 2 + pull.y) / 2, long = Math.hypot(item.w, item.h) || 1, size = item.size ?? 23; let nx = item.h / long, ny = -item.w / long; if (ny > 0 || !ny && nx < 0) { nx = -nx; ny = -ny; } pen.font = `600 ${size}px ${HAND}`; pen.textBaseline = "middle"; pen.textAlign = Math.abs(nx) > .5 ? nx > 0 ? "left" : "right" : "center"; pen.fillStyle = ink; pen.fillText(item.text.slice(0, Math.ceil(item.text.length * part)), x + nx * 12, y + ny * size * .75); }
/** Measure free text, so that it can be picked up again. */
export function textBox(pen, words, size) { pen.font = `600 ${size}px ${HAND}`; const rows = words.split("\n"); return { w: Math.max(...rows.map(r => pen.measureText(r).width)), h: rows.length * size * 1.05 + size * .2 }; }
/** Text that keeps to a width, with its own line ends. */
export function textLines(pen, words, size, width) { pen.font = `600 ${size}px ${HAND}`; return wrap(pen, words, width).join("\n"); }

const pictures = new Map(); let told = () => {};
/** Be told when a picture on the board can be drawn. */
export const whenPicture = fn => { told = fn; };
function pictureOf(data, document) { let own = pictures.get(data); if (!own) { if (pictures.size > 60) pictures.clear(); own = document.createElement("img"); own.addEventListener("load", () => told()); own.src = data; pictures.set(data, own); } return own.complete && own.naturalWidth ? own : null; }
const corners = (pen, x, y, w, h, r) => { pen.beginPath(); pen.roundRect(x, y, w, h, r); };

/** Draw one thing. `part` is how much of it is there yet; `light` draws only what shines. Returns the pen's tip. */
export function drawItem(pen, item, { part = 1, look = "night", light = false } = {}) {
  const how = LOOKS[look], ink = how.inks[item.ink], document = pen.canvas.ownerDocument ?? globalThis.document, { kind } = item; if (part <= 0 || light && (kind === "note" || kind === "photo" || item.look === "marker")) return null;
  if (kind === "pen") {
    const count = Math.max(1, Math.ceil(item.points.length * part)), points = part < 1 ? item.points.slice(0, count) : item.points; let path = part < 1 ? null : kept.get(item); if (!path) { path = outline({ ...item, points }); if (part >= 1) kept.set(item, path); }
    const marker = item.look === "marker"; if (marker) { pen.globalAlpha = how.marker; pen.globalCompositeOperation = look === "paper" ? "multiply" : "lighter"; } pen.fillStyle = ink; pen.fill(path); if (marker) { pen.globalAlpha = 1; pen.globalCompositeOperation = "source-over"; } const tip = points.at(-1); return { x: tip[0], y: tip[1] };
  }
  if (kind === "text") { letters(pen, item, item.text, ink, part); return { x: item.x + item.w * part, y: item.y + item.h * .7 }; }
  const { x, y, w, h } = item;
  if (kind === "photo") { const own = pictureOf(item.data, document); pen.save(); pen.globalAlpha = part; pen.shadowColor = "#0008"; pen.shadowBlur = 22; pen.shadowOffsetY = 8; pen.fillStyle = "#12283c"; corners(pen, x, y, w, h, 10); pen.fill(); pen.shadowColor = "transparent"; if (own) { pen.clip(); pen.drawImage(own, x, y, w, h); } pen.restore(); return { x: x + w * part, y: y + h * part }; }
  if (kind === "note") {
    const fold = Math.min(26, w * .16, h * .2), paper = pen.createLinearGradient(0, y, 0, y + h), own = NOTES[item.ink]; paper.addColorStop(0, own); paper.addColorStop(1, `color-mix(in srgb, ${own} 86%, #7a4a10)`);
    pen.save(); pen.translate(x + w / 2, y + h / 2); pen.rotate((item.seed % 7 - 3) * .007); pen.scale(.9 + .1 * part, .9 + .1 * part); pen.translate(-x - w / 2, -y - h / 2); pen.globalAlpha = Math.min(1, part * 3); pen.shadowColor = look === "paper" ? "#3a2c1052" : "#0009"; pen.shadowBlur = 20; pen.shadowOffsetY = 9;
    pen.fillStyle = paper; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + w, y); pen.lineTo(x + w, y + h - fold); pen.lineTo(x + w - fold, y + h); pen.lineTo(x, y + h); pen.closePath(); pen.fill(); pen.shadowColor = "transparent";
    pen.fillStyle = `color-mix(in srgb, ${own} 70%, #6b4a1a)`; pen.beginPath(); pen.moveTo(x + w, y + h - fold); pen.lineTo(x + w - fold, y + h); pen.lineTo(x + w - fold * .96, y + h - fold * .96); pen.closePath(); pen.fill(); letters(pen, item, item.text, "#13212e", part); pen.restore(); return { x: x + w * part, y: y + h / 2 };
  }
  const own = strokes(item, document), whole = own.reduce((sum, s) => sum + s.length, 0); let left = whole * Math.min(1, part * (item.text ? 1.6 : 1)), tip = null; if (item.fill && own.fill && !light) { pen.globalAlpha = how.fill * Math.max(0, Math.min(1, part * 2 - .6)); pen.fillStyle = ink; pen.fill(own.fill); pen.globalAlpha = 1; } pen.strokeStyle = ink; pen.lineCap = pen.lineJoin = "round"; pen.lineWidth = item.line ?? 2.6;
  for (const s of own) { if (left <= 0) break; const on = Math.min(1, left / s.length); left -= s.length; pen.setLineDash(on < 1 ? [s.length / s.parts * on, s.length * 2] : []); pen.stroke(s.path); if (part < 1) { const at = s.node.getPointAtLength(s.length / s.parts * on); tip = { x: at.x, y: at.y }; } }
  pen.setLineDash([]); if (item.text) { const words = Math.max(0, (part - .5) * 2), color = how.inks[isLink(item) ? item.ink : "chalk"]; if (isLink(item)) aside(pen, item, color, words); else letters(pen, item, item.text, color, words); } return tip;
}
/** How long her hand takes over a thing, in milliseconds. */
export function drawTime(item) { if (item.kind === "text") return 160 + item.text.length * 26; if (item.kind === "pen") return 90 + item.points.length * 6; return 420 + (item.text?.length ?? 0) * 18; }
