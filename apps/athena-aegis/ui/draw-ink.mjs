/**
 * DRAW-1: puts the things of a board on a canvas, whole or partly drawn.
 * Shapes by rough.js, pen strokes by perfect-freehand.
 */
import rough from "./vendor/board/rough.mjs";
import { getStroke } from "./vendor/board/freehand.mjs";
import { INKS } from "./draw-board.mjs";

const generator = rough.generator(), kept = new WeakMap(), HAND = "Caveat, 'DM Sans', sans-serif";
// Light around a line, from wide and faint to near.
const HALO = [[18, .035], [12, .05], [7, .08]];
// The same inks on white paper, for saving a light copy and for her eyes.
const PAPER = { chalk: "#16293a", light: "#0b6f8f", gold: "#8a6414", leaf: "#1f7a4b", coral: "#b8402c" };

const outline = (points, size) => { const edge = getStroke(points, { size: size * 1.7, thinning: .55, smoothing: .6, streamline: .45, simulatePressure: points.every(p => p[2] === .5) }), path = new Path2D(); edge.forEach(([x, y], i) => path[i ? "lineTo" : "moveTo"](x, y)); path.closePath(); return path; };
function lines(item) {
  const { x, y, w, h, seed } = item, how = { seed, roughness: 1.3, bowing: 1.4, strokeWidth: 3, stroke: "#000" };
  if (item.kind === "box") return [generator.rectangle(x, y, w, h, how)]; if (item.kind === "oval") return [generator.ellipse(x + w / 2, y + h / 2, w, h, how)];
  if (item.kind === "diamond") return [generator.polygon([[x + w / 2, y], [x + w, y + h / 2], [x + w / 2, y + h], [x, y + h / 2]], how)];
  const shaft = generator.line(x, y, x + w, y + h, how); if (item.kind === "line") return [shaft];
  const turn = Math.atan2(h, w), reach = Math.min(20, Math.hypot(w, h) * .4), tip = side => generator.line(x + w, y + h, x + w - Math.cos(turn + side) * reach, y + h - Math.sin(turn + side) * reach, { ...how, roughness: .8 }); return [shaft, tip(.48), tip(-.48)];
}
/** A shape as { path, node, length }, kept until the shape changes. */
function strokes(item, document) {
  let made = kept.get(item); if (made) return made;
  made = lines(item).flatMap(shape => generator.toPaths(shape)).map(({ d }) => { const node = document.createElementNS("http://www.w3.org/2000/svg", "path"); node.setAttribute("d", d); const parts = (d.match(/M/g) ?? [1]).length; return { path: new Path2D(d), node, parts, length: node.getTotalLength() }; }); kept.set(item, made); return made;
}
/** Words broken into lines that fit. */
export function wrap(pen, words, width) { const out = []; for (const line of words.split("\n")) { let own = ""; for (const word of line.split(" ")) { const next = own ? `${own} ${word}` : word; if (own && pen.measureText(next).width > width) { out.push(own); own = word; } else own = next; } out.push(own); } return out; }
function letters(pen, item, words, ink, part) {
  const inside = item.kind !== "text", pad = item.kind === "note" ? 14 : item.kind === "diamond" ? item.w * .2 : item.kind === "oval" ? item.w * .12 : 8; let size = item.size ?? (item.kind === "note" ? 27 : 28), rows;
  for (;;) { pen.font = `600 ${size}px ${HAND}`; rows = inside ? wrap(pen, words, Math.abs(item.w) - pad * 2) : words.split("\n"); if (!inside || size <= 13 || rows.length * size * 1.02 <= Math.abs(item.h) - 8 && rows.every(r => pen.measureText(r).width <= Math.abs(item.w) - pad)) break; size -= 2; }
  let left = Math.ceil(words.length * part); pen.fillStyle = ink; pen.textBaseline = "middle"; pen.textAlign = inside ? "center" : "left"; const step = size * 1.05, x = inside ? item.x + item.w / 2 : item.x, y0 = inside ? item.y + item.h / 2 - (rows.length - 1) * step / 2 : item.y + size * .6;
  rows.forEach((row, i) => { if (left > 0) { const shown = row.slice(0, left); if (inside && shown.length < row.length) { pen.textAlign = "left"; pen.fillText(shown, x - pen.measureText(row).width / 2, y0 + i * step); pen.textAlign = "center"; } else pen.fillText(shown, x, y0 + i * step); } left -= row.length + 1; });
}
/** Measure free text, so that it can be picked up again. */
export function textBox(pen, words, size) { pen.font = `600 ${size}px ${HAND}`; const rows = words.split("\n"); return { w: Math.max(...rows.map(r => pen.measureText(r).width)), h: rows.length * size * 1.05 + size * .2 }; }

/** Draw one thing. `part` is how much of it is there yet. Returns the pen's tip. */
export function drawItem(pen, item, { part = 1, paper = false } = {}) {
  const ink = (paper ? PAPER : INKS)[item.ink], document = pen.canvas.ownerDocument ?? globalThis.document; if (part <= 0) return null;
  if (item.kind === "pen") {
    const count = Math.max(1, Math.ceil(item.points.length * part)), points = part < 1 ? item.points.slice(0, count) : item.points; let path = part < 1 ? null : kept.get(item); if (!path) { path = outline(points, item.size); if (part >= 1) kept.set(item, path); }
    if (!paper) { pen.save(); pen.strokeStyle = ink; pen.lineJoin = "round"; for (const [wide, glow] of HALO) { pen.globalAlpha = glow; pen.lineWidth = wide; pen.stroke(path); } pen.restore(); } pen.fillStyle = ink; pen.fill(path); const tip = points.at(-1); return { x: tip[0], y: tip[1] };
  }
  if (item.kind === "text") { letters(pen, item, item.text, ink, part); return { x: item.x + item.w * part, y: item.y + item.h * .7 }; }
  if (item.kind === "note") {
    pen.save(); pen.translate(item.x + item.w / 2, item.y + item.h / 2); pen.rotate((item.seed % 7 - 3) * .007); pen.scale(.9 + .1 * part, .9 + .1 * part); pen.translate(-item.x - item.w / 2, -item.y - item.h / 2); pen.globalAlpha = Math.min(1, part * 3); pen.shadowColor = "#0009"; pen.shadowBlur = 16; pen.shadowOffsetY = 6; pen.fillStyle = INKS[item.ink]; pen.fillRect(item.x, item.y, item.w, item.h); pen.shadowColor = "transparent"; letters(pen, item, item.text, "#13212e", part); pen.restore(); return { x: item.x + item.w * part, y: item.y + item.h / 2 };
  }
  const own = strokes(item, document), whole = own.reduce((sum, s) => sum + s.length, 0); let left = whole * Math.min(1, part * (item.text ? 1.6 : 1)), tip = null; pen.strokeStyle = ink; pen.lineCap = pen.lineJoin = "round";
  for (const s of own) { if (left <= 0) break; const on = Math.min(1, left / s.length); left -= s.length; pen.setLineDash(on < 1 ? [s.length / s.parts * on, s.length * 2] : []); if (!paper) { for (const [wide, glow] of HALO) { pen.globalAlpha = glow; pen.lineWidth = wide; pen.stroke(s.path); } pen.globalAlpha = 1; } pen.lineWidth = 2.6; pen.stroke(s.path); const at = s.node.getPointAtLength(s.length / s.parts * on); tip = { x: at.x, y: at.y }; }
  pen.setLineDash([]); if (item.text) letters(pen, item, item.text, paper ? PAPER.chalk : INKS.chalk, Math.max(0, (part - .5) * 2)); return tip;
}
/** How long her hand takes over a thing, in milliseconds. */
export function drawTime(item) { if (item.kind === "text") return 160 + item.text.length * 26; if (item.kind === "pen") return 90 + item.points.length * 7; return 420 + (item.text?.length ?? 0) * 18; }
