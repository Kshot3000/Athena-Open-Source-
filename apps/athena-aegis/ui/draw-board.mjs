/**
 * DRAW-1: the things on the whiteboard and what can be done with them: add,
 * move, erase, take back, find under a point, keep. No drawing, no page.
 */
import { doodleStrokes, placeParts } from "./draw-source.mjs";

export const INKS = Object.freeze({ chalk: "#eaf4fb", light: "#62e5ff", gold: "#f0d9a6", leaf: "#8fe0b0", coral: "#ff9f8a" });
export const TOOLS = Object.freeze(["hand", "move", "pen", "line", "arrow", "box", "oval", "diamond", "text", "note", "erase"]);
const MOST = 3000, KINDS = ["pen", "line", "arrow", "box", "oval", "diamond", "text", "note"], WIDE = ["box", "oval", "diamond", "note", "text"];
const num = (v, most = 1e6) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= most;
const round = v => Math.round(v * 10) / 10;

/** Only what a board can hold; anything else is dropped. */
export function readItem(raw) {
  if (!raw || !KINDS.includes(raw.kind) || !Object.hasOwn(INKS, raw.ink)) return null; const own = { kind: raw.kind, ink: raw.ink, seed: Number.isInteger(raw.seed) ? raw.seed : 1 };
  if (raw.kind === "pen") { const points = (Array.isArray(raw.points) ? raw.points : []).filter(p => Array.isArray(p) && num(p[0]) && num(p[1])).slice(0, 4000).map(p => [round(p[0]), round(p[1]), num(p[2], 1) ? Math.round(p[2] * 100) / 100 : .5]); return points.length ? { ...own, size: num(raw.size, 40) ? raw.size : 5, points } : null; }
  if (![raw.x, raw.y, raw.w, raw.h].every(v => num(v))) return null; const text = typeof raw.text === "string" ? raw.text.slice(0, 600) : ""; if (["text", "note"].includes(raw.kind) && !text.trim()) return null;
  return { ...own, x: round(raw.x), y: round(raw.y), w: round(raw.w), h: round(raw.h), ...(text ? { text } : {}), ...(num(raw.size, 200) ? { size: raw.size } : {}) };
}
export function boundsOf(item) {
  if (item.kind === "pen") { const xs = item.points.map(p => p[0]), ys = item.points.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; }
  return { x: Math.min(item.x, item.x + item.w), y: Math.min(item.y, item.y + item.h), w: Math.abs(item.w), h: Math.abs(item.h) };
}
export function boundsOfAll(items) { if (!items.length) return null; const all = items.map(boundsOf), x = Math.min(...all.map(b => b.x)), y = Math.min(...all.map(b => b.y)); return { x, y, w: Math.max(...all.map(b => b.x + b.w)) - x, h: Math.max(...all.map(b => b.y + b.h)) - y }; }
function toLine(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(px - ax - t * dx, py - ay - t * dy); }
/** Is the point on this thing, give or take `slack`? */
export function touches(item, x, y, slack = 8) {
  const b = boundsOf(item); if (x < b.x - slack || y < b.y - slack || x > b.x + b.w + slack || y > b.y + b.h + slack) return false;
  if (item.kind === "pen") return item.points.length === 1 || item.points.some((p, i) => i && toLine(x, y, ...item.points[i - 1].slice(0, 2), p[0], p[1]) <= slack + item.size / 2);
  if (item.kind === "line" || item.kind === "arrow") return toLine(x, y, item.x, item.y, item.x + item.w, item.y + item.h) <= slack; return true;
}
export const moved = (item, dx, dy) => item.kind === "pen" ? { ...item, points: item.points.map(([x, y, p]) => [x + dx, y + dy, p]) } : { ...item, x: item.x + dx, y: item.y + dy };

/** The board: its things, and every step back. */
export function createBoard(saved = []) {
  let items = (Array.isArray(saved) ? saved : []).map(readItem).filter(Boolean).slice(0, MOST), back = [], ahead = [];
  const step = next => { back = [...back.slice(-99), items]; ahead = []; items = next; };
  return Object.freeze({
    get items() { return items; }, get canUndo() { return back.length > 0; }, get canRedo() { return ahead.length > 0; }, get full() { return items.length >= MOST; },
    /** One step, however many things it adds. */
    add(...raw) { const good = raw.map(readItem).filter(Boolean).slice(0, MOST - items.length); if (good.length) step([...items, ...good]); return good; },
    swap(old, raw) { const good = readItem(raw); if (items.includes(old)) step(good ? items.map(i => i === old ? good : i) : items.filter(i => i !== old)); return good; },
    remove(gone) { const left = items.filter(i => !gone.includes(i)); if (left.length < items.length) step(left); },
    clear() { if (items.length) step([]); }, undo() { if (!back.length) return; ahead.push(items); items = back.pop(); }, redo() { if (!ahead.length) return; back.push(items); items = ahead.pop(); },
    under: (x, y, slack) => items.findLast(i => touches(i, x, y, slack)) ?? null,
  });
}

const edge = (from, to, half) => { const dx = to.x - from.x, dy = to.y - from.y, k = Math.min(half.w / (Math.abs(dx) || 1e-6), half.h / (Math.abs(dy) || 1e-6), .44); return { x: from.x + dx * k, y: from.y + dy * k }; };
/** A fact on one or two short lines. */
function halves(words) { if (words.length < 25) return [words]; const list = words.split(" "); let best = 1; for (let i = 1; i < list.length; i++) if (Math.abs(list.slice(0, i).join(" ").length - words.length / 2) < Math.abs(list.slice(0, best).join(" ").length - words.length / 2)) best = i; return [list.slice(0, best).join(" "), list.slice(best).join(" ")]; }
/** A plan as things for the board, in the order she draws them. `at` is the middle of its top. */
export function sketchItems(sketch, at, { tall = false } = {}) {
  const spots = placeParts(sketch, { tall }), x0 = Math.min(...spots.map(s => s.x)), x1 = Math.max(...spots.map(s => s.x)), y0 = Math.min(...spots.map(s => s.y)), hub = sketch.kind === "parts", titled = sketch.title && !hub ? 74 : 0, dx = at.x - (x0 + x1) / 2, dy = at.y - y0 + titled + 84, all = []; let seed = 7;
  const text = (words, x, y, size, ink) => { const w = Math.max(30, words.length * size * .4); all.push({ kind: "text", ink, text: words, x: x - w / 2, y, w, h: size * 1.2, size, seed: seed++ }); }; if (titled) text(sketch.title, at.x, at.y, 46, "gold");
  const centers = spots.map(s => ({ x: s.x + dx, y: s.y + dy })), order = sketch.arrows.filter(a => a.to !== 0), leads = new Map();
  const part = i => {
    const { name, note = "", doodle } = sketch.parts[i], c = centers[i], main = hub && i === 0; let y;
    if (doodle) { const strokes = doodleStrokes(doodle, { x: c.x - 52, y: c.y - 76, w: 104, h: 84 }), drop = (c.y + 8 - Math.max(...strokes.flat().map(p => p.y))) * .8; for (const stroke of strokes) all.push({ kind: "pen", ink: "light", size: 4, points: stroke.map(p => [p.x, p.y + drop, .5]), seed: seed++ }); text(name, c.x, c.y + 15, main ? 36 : 30, main ? "gold" : "chalk"); y = c.y + (main ? 56 : 48); }
    else { const w = Math.min(230, Math.max(116, name.length * (main ? 15 : 12.5) + 36)); all.push({ kind: main ? "oval" : "box", ink: main ? "gold" : "light", x: c.x - w / 2, y: c.y - 46, w, h: main ? 92 : 68, text: name, seed: seed++ }); y = c.y + (main ? 52 : 28); }
    if (note) for (const line of halves(note)) { text(line, c.x, y, 21, "leaf"); y += 21; }
  };
  const half = i => { const { doodle, name, note = "" } = sketch.parts[i], long = Math.max(name.length * 13, ...halves(note).map(l => l.length * 8.6)) / 2 + 16; return { w: Math.max(doodle ? 66 : 74, Math.min(110, long)), h: note ? 100 : 72 }; };
  const arrow = a => { const p = edge(centers[a.from], centers[a.to], half(a.from)), q = edge(centers[a.to], centers[a.from], half(a.to)); all.push({ kind: a.plain ? "line" : "arrow", ink: "gold", x: p.x, y: p.y, w: q.x - p.x, h: q.y - p.y, seed: seed++ }); };
  // As she would tell it: a part, the arrow onward, the next part.
  for (const a of order) if (!leads.has(a.to)) leads.set(a.to, a); sketch.parts.forEach((_, i) => { if (leads.has(i)) arrow(leads.get(i)); part(i); }); for (const a of sketch.arrows) if (leads.get(a.to) !== a) arrow(a);
  return all;
}
/** One thing, drawn large. */
export const doodleItems = (name, at, size = 300) => doodleStrokes(name, { x: at.x - size / 2, y: at.y, w: size, h: size * .8 }).map((stroke, i) => ({ kind: "pen", ink: "light", size: 6, points: stroke.map(p => [p.x, p.y, .5]), seed: i + 1 }));
/** What the board says in words, for a reader who cannot see it. */
export function describeBoard(items) { if (!items.length) return "The board is empty."; const words = items.filter(i => i.text).map(i => i.text.replace(/\s+/g, " ")), n = items.length; return `${n} ${n === 1 ? "thing" : "things"} on the board.${words.length ? ` It says: ${words.join("; ").slice(0, 600)}.` : ""}`; }
