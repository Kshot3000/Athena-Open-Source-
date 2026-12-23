/**
 * DRAW-1, DRAW-2: the things on the whiteboard and what can be done with them:
 * add, move, size, erase, take back, find under a point, keep. An arrow may hold
 * on to what it points at, and things may belong together. No drawing, no page.
 */
import { doodleStrokes, placeParts } from "./draw-source.mjs";

export const INKS = Object.freeze({ chalk: "#eaf4fb", light: "#62e5ff", gold: "#f3cf7a", leaf: "#8fe0b0", coral: "#ff9f8a", violet: "#c3b0ff" });
export const TOOLS = Object.freeze(["move", "hand", "pen", "marker", "erase", "shape", "arrow", "text", "note", "photo"]);
export const SHAPES = Object.freeze(["box", "oval", "diamond", "triangle"]);
const MOST = 3000, KINDS = ["pen", "line", "arrow", ...SHAPES, "text", "note", "photo"], PHOTO = 300_000;
const num = (v, most = 1e6) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= most, short = v => typeof v === "string" && /^[a-z0-9]{1,12}$/.test(v);
const round = v => Math.round(v * 10) / 10;
export const isLink = item => item.kind === "arrow" || item.kind === "line";
/** Things an arrow can hold on to. */
export const holds = item => SHAPES.includes(item.kind) || ["text", "note", "photo"].includes(item.kind);
/** Things that can have words. */
export const writes = item => SHAPES.includes(item.kind) || ["text", "note", "arrow", "line"].includes(item.kind);
/** What stands for a thing to others: the group it belongs to, or itself. */
export const refOf = item => item.g ?? item.id;

/** Only what a board can hold; anything else is dropped. */
export function readItem(raw) {
  if (!raw || !KINDS.includes(raw.kind) || !Object.hasOwn(INKS, raw.ink)) return null; const own = { kind: raw.kind, ink: raw.ink, seed: Number.isInteger(raw.seed) ? raw.seed : 1, ...(short(raw.id) ? { id: raw.id } : {}), ...(short(raw.g) ? { g: raw.g } : {}) };
  if (raw.kind === "pen") { const points = (Array.isArray(raw.points) ? raw.points : []).filter(p => Array.isArray(p) && num(p[0]) && num(p[1])).slice(0, 4000).map(p => [round(p[0]), round(p[1]), num(p[2], 1) ? Math.round(p[2] * 100) / 100 : .5]); return points.length ? { ...own, size: num(raw.size, 60) ? raw.size : 5, ...(raw.look === "marker" ? { look: "marker" } : {}), points } : null; }
  if (![raw.x, raw.y, raw.w, raw.h].every(v => num(v))) return null; const text = typeof raw.text === "string" ? raw.text.slice(0, 600) : ""; if (["text", "note"].includes(raw.kind) && !text.trim()) return null;
  if (raw.kind === "photo" && !(typeof raw.data === "string" && raw.data.length <= PHOTO && /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(raw.data))) return null;
  return { ...own, x: round(raw.x), y: round(raw.y), w: round(raw.w), h: round(raw.h), ...(text ? { text } : {}), ...(num(raw.size, 200) ? { size: raw.size } : {}), ...(num(raw.line, 20) && raw.line > 0 ? { line: raw.line } : {}), ...(raw.fill ? { fill: true } : {}),
    ...(raw.kind === "photo" ? { data: raw.data } : {}), ...(isLink(raw) && short(raw.a) ? { a: raw.a } : {}), ...(isLink(raw) && short(raw.b) ? { b: raw.b } : {}), ...(isLink(raw) && num(raw.bend, 1) && raw.bend ? { bend: Math.round(raw.bend * 1000) / 1000 } : {}) };
}
export function boundsOf(item) {
  if (item.kind === "pen") { let x = Infinity, y = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [a, b] of item.points) { x = Math.min(x, a); y = Math.min(y, b); x1 = Math.max(x1, a); y1 = Math.max(y1, b); } return { x, y, w: x1 - x, h: y1 - y }; }
  return { x: Math.min(item.x, item.x + item.w), y: Math.min(item.y, item.y + item.h), w: Math.abs(item.w), h: Math.abs(item.h) };
}
export function boundsOfAll(items) { if (!items.length) return null; const all = items.map(boundsOf), x = Math.min(...all.map(b => b.x)), y = Math.min(...all.map(b => b.y)); return { x, y, w: Math.max(...all.map(b => b.x + b.w)) - x, h: Math.max(...all.map(b => b.y + b.h)) - y }; }
function toLine(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(px - ax - t * dx, py - ay - t * dy); }
/** The point a bent line is pulled towards, and the points along it. */
export const pullOf = ({ x, y, w, h, bend = 0 }) => ({ x: x + w / 2 + h * bend, y: y + h / 2 - w * bend });
export function alongLink(item, many = 14) { const c = pullOf(item); return Array.from({ length: many + 1 }, (_, i) => { const t = i / many, u = 1 - t; return [u * u * item.x + 2 * u * t * c.x + t * t * (item.x + item.w), u * u * item.y + 2 * u * t * c.y + t * t * (item.y + item.h)]; }); }
/** Is the point on this thing, give or take `slack`? */
export function touches(item, x, y, slack = 8) {
  if (isLink(item)) { const path = item.bend ? alongLink(item) : [[item.x, item.y], [item.x + item.w, item.y + item.h]]; return path.some((p, i) => i && toLine(x, y, ...path[i - 1], ...p) <= slack); }
  const b = boundsOf(item); if (x < b.x - slack || y < b.y - slack || x > b.x + b.w + slack || y > b.y + b.h + slack) return false;
  if (item.kind === "pen") return item.points.length === 1 || item.points.some((p, i) => i && toLine(x, y, ...item.points[i - 1].slice(0, 2), p[0], p[1]) <= slack + item.size / 2);
  return true;
}
export const moved = (item, dx, dy) => item.kind === "pen" ? { ...item, points: item.points.map(([x, y, p]) => [x + dx, y + dy, p]) } : { ...item, x: item.x + dx, y: item.y + dy };
/** From one frame into another. Letters and pen strokes grow with it. */
export function sized(item, from, to) {
  const kx = from.w ? to.w / from.w : 1, ky = from.h ? to.h / from.h : 1, x = v => to.x + (v - from.x) * kx, y = v => to.y + (v - from.y) * ky, k = Math.sqrt(Math.abs(kx * ky)) || 1;
  if (item.kind === "pen") return { ...item, size: Math.max(1, Math.min(60, item.size * k)), points: item.points.map(p => [x(p[0]), y(p[1]), p[2]]) };
  return { ...item, x: x(item.x), y: y(item.y), w: item.w * kx, h: item.h * ky, ...(item.kind === "text" ? { size: Math.max(8, Math.min(200, (item.size ?? 30) * k)) } : {}) };
}

/** Where a line from the middle of a frame towards `to` leaves it, a little outside. */
function leaves(frame, to, gap = 9) {
  const cx = frame.x + frame.w / 2, cy = frame.y + frame.h / 2, dx = to.x - cx, dy = to.y - cy, long = Math.hypot(dx, dy); if (long < 1) return { x: cx, y: cy }; const ux = dx / long, uy = dy / long, a = Math.max(1, frame.w / 2), b = Math.max(1, frame.h / 2);
  const reach = frame.kind === "oval" ? 1 / Math.hypot(ux / a, uy / b) : frame.kind === "diamond" ? 1 / (Math.abs(ux) / a + Math.abs(uy) / b) : Math.min(a / (Math.abs(ux) || 1e-9), b / (Math.abs(uy) || 1e-9)), out = Math.min(reach + gap, long * .49); return { x: cx + ux * out, y: cy + uy * out };
}
/** Every arrow that holds on to something, drawn to where that is now. */
export function settle(items) {
  if (!items.some(i => i.a || i.b)) return items; const own = new Map(), frames = new Map(); for (const i of items) if (!isLink(i)) for (const ref of i.g ? [i.g, i.id] : [i.id]) own.has(ref) ? own.get(ref).push(i) : own.set(ref, [i]);
  const frame = ref => { if (!frames.has(ref)) { const list = own.get(ref); frames.set(ref, list ? { ...boundsOfAll(list), kind: list.length === 1 ? list[0].kind : "" } : null); } return frames.get(ref); }, middle = f => ({ x: f.x + f.w / 2, y: f.y + f.h / 2 });
  return items.map(i => {
    if (!i.a && !i.b) return i; const from = i.a ? frame(i.a) : null, to = i.b ? frame(i.b) : null, next = { ...i }; if (!from) delete next.a; if (!to) delete next.b;
    if (from || to) { const p = from ? middle(from) : { x: i.x, y: i.y }, q = to ? middle(to) : { x: i.x + i.w, y: i.y + i.h }, start = from ? leaves(from, q) : p, end = to ? leaves(to, p) : q; next.x = round(start.x); next.y = round(start.y); next.w = round(end.x - start.x); next.h = round(end.y - start.y); }
    return next.a === i.a && next.b === i.b && ["x", "y", "w", "h"].every(k => next[k] === i[k]) ? i : next;
  });
}

/** The board: its things, and every step back. */
export function createBoard(saved = []) {
  let count = 0; const fresh = (kind = "i") => `${kind}${++count}`, learn = list => { for (const i of list) for (const id of [i.id, i.g]) count = Math.max(count, Number(/^[is](\d{1,9})/.exec(id ?? "")?.[1] ?? 0)); return list; };
  const named = list => { const seen = new Set(); return list.map(i => { const own = i.id && !seen.has(i.id) ? i : { ...i, id: fresh() }; seen.add(own.id); return own; }); };
  let items = settle(named(learn((Array.isArray(saved) ? saved : []).map(readItem).filter(Boolean).slice(0, MOST)))), back = [], ahead = [];
  const step = next => { back = [...back.slice(-99), items]; ahead = []; items = settle(next); }, now = list => { const ids = new Set(list.map(i => i.id)); return items.filter(i => ids.has(i.id)); };
  /** One step, however many things it adds. */
  const add = (...raw) => { const good = named(learn(raw.map(readItem).filter(Boolean))).slice(0, MOST - items.length); if (good.length) step([...items, ...good]); return now(good); };
  return Object.freeze({
    get items() { return items; }, get canUndo() { return back.length > 0; }, get canRedo() { return ahead.length > 0; }, get full() { return items.length >= MOST; }, fresh, add, now,
    /** Copies beside the old ones. What held on to each other still does. */
    copy(list, dx = 24, dy = 24) {
      const inside = new Set(list.flatMap(i => [i.id, i.g]).filter(Boolean)), names = new Map([...inside].map(id => [id, fresh()]));
      return add(...list.map(i => { const own = { ...moved(i, dx, dy), id: names.get(i.id) }; if (i.g) own.g = names.get(i.g); for (const end of ["a", "b"]) if (own[end]) { if (inside.has(own[end])) own[end] = names.get(own[end]); else delete own[end]; } return own; }));
    },
    /** Put changed things in the place of the old ones, by their names. Returns them as they now are. */
    change(list) { const next = new Map(list.map(readItem).filter(Boolean).map(i => [i.id, i])); if (next.size) step(items.map(i => next.get(i.id) ?? i)); return now(list); },
    /** One thing for another under the same name. Without a good one it goes away. */
    swap(old, raw) { const good = readItem({ ...raw, id: old.id }); step(good ? items.map(i => i.id === old.id ? good : i) : items.filter(i => i.id !== old.id)); return items.find(i => i.id === old.id) ?? null; },
    remove(gone) { const ids = new Set(gone.map(i => i.id)), left = items.filter(i => !ids.has(i.id)); if (left.length < items.length) step(left); },
    lift(list, front = true) { const ids = new Set(list.map(i => i.id)), own = items.filter(i => ids.has(i.id)), rest = items.filter(i => !ids.has(i.id)); step(front ? [...rest, ...own] : [...own, ...rest]); },
    clear() { if (items.length) step([]); }, undo() { if (!back.length) return; ahead.push(items); items = back.pop(); }, redo() { if (!ahead.length) return; back.push(items); items = ahead.pop(); },
    under: (x, y, slack) => items.findLast(i => touches(i, x, y, slack)) ?? null,
    /** With everything that belongs to them. */
    whole(list) { const groups = new Set(list.map(i => i.g).filter(Boolean)), ids = new Set(list.map(i => i.id)); return items.filter(i => ids.has(i.id) || i.g && groups.has(i.g)); },
    within: f => items.filter(i => { const b = boundsOf(i); return b.x >= f.x && b.y >= f.y && b.x + b.w <= f.x + f.w && b.y + b.h <= f.y + f.h; }),
  });
}

/** A fact on one or two short lines. */
function halves(words) { if (words.length < 25) return [words]; const list = words.split(" "); let best = 1; for (let i = 1; i < list.length; i++) if (Math.abs(list.slice(0, i).join(" ").length - words.length / 2) < Math.abs(list.slice(0, best).join(" ").length - words.length / 2)) best = i; return [list.slice(0, best).join(" "), list.slice(best).join(" ")]; }
/** Each part of a sketch in its own ink, so that they are told apart at once. */
const PART_INKS = ["light", "coral", "leaf", "violet"];
/** A plan as things for the board, in the order she draws them. `at` is the middle of its top, `mark` keeps its names apart from others. */
export function sketchItems(sketch, at, { tall = false, mark = "s" } = {}) {
  const spots = placeParts(sketch, { tall }), x0 = Math.min(...spots.map(s => s.x)), x1 = Math.max(...spots.map(s => s.x)), y0 = Math.min(...spots.map(s => s.y)), hub = sketch.kind === "parts", titled = sketch.title && !hub ? 66 : 0, dx = at.x - (x0 + x1) / 2, dy = at.y - y0 + titled + 112, all = []; let seed = 7;
  const text = (words, x, y, size, ink, g) => { const w = Math.max(30, words.length * size * .4); all.push({ kind: "text", ink, text: words, x: x - w / 2, y, w, h: size * 1.2, size, seed: seed++, ...(g ? { g } : {}) }); }; if (titled) text(sketch.title, at.x, at.y, 46, "gold");
  const centers = spots.map(s => ({ x: s.x + dx, y: s.y + dy })), order = sketch.arrows.filter(a => a.to !== 0), leads = new Map(), group = i => `${mark}p${i}`;
  const part = i => {
    const { name, note = "", doodle } = sketch.parts[i], c = centers[i], main = hub && i === 0, ink = main ? "gold" : PART_INKS[(hub ? i - 1 : i) % PART_INKS.length], g = group(i); let y;
    if (doodle) { const strokes = doodleStrokes(doodle, { x: c.x - 76, y: c.y - 108, w: 152, h: 114 }), drop = (c.y + 6 - Math.max(...strokes.flat().map(p => p.y))) * .85; for (const stroke of strokes) all.push({ kind: "pen", ink, size: 3.6, g, points: stroke.map(p => [p.x, p.y + drop, .5]), seed: seed++ }); text(name, c.x, c.y + 13, main ? 40 : 34, main ? "gold" : "chalk", g); y = c.y + (main ? 58 : 51); }
    else { const w = Math.min(230, Math.max(116, name.length * (main ? 15 : 12.5) + 36)); all.push({ kind: main ? "oval" : "box", ink, fill: true, g, x: c.x - w / 2, y: c.y - 46, w, h: main ? 92 : 68, text: name, seed: seed++ }); y = c.y + (main ? 52 : 28); }
    if (note) for (const line of halves(note)) { text(line, c.x, y, 23, "chalk", g); y += 22; }
  };
  const arrow = a => { const p = centers[a.from], q = centers[a.to]; all.push({ kind: a.plain ? "line" : "arrow", ink: "gold", x: p.x, y: p.y, w: q.x - p.x, h: q.y - p.y, ...(sketch.kind === "cycle" ? { bend: .13 } : {}), a: group(a.from), b: group(a.to), seed: seed++ }); };
  // As she would tell it: a part, the arrow onward, the next part.
  for (const a of order) if (!leads.has(a.to)) leads.set(a.to, a); sketch.parts.forEach((_, i) => { if (leads.has(i)) arrow(leads.get(i)); part(i); }); for (const a of sketch.arrows) if (leads.get(a.to) !== a) arrow(a);
  return all;
}
/** One thing, drawn large. */
export const doodleItems = (name, at, { size = 300, mark = "d", ink = "light" } = {}) => doodleStrokes(name, { x: at.x - size / 2, y: at.y, w: size, h: size * .8 }).map((stroke, i) => ({ kind: "pen", ink, size: size / 62, g: `${mark}d`, points: stroke.map(p => [p.x, p.y, .5]), seed: i + 1 }));
/** What the board says in words, for a reader who cannot see it. */
export function describeBoard(items) { if (!items.length) return "The board is empty."; const words = items.filter(i => i.text).map(i => i.text.replace(/\s+/g, " ")), n = items.length; return `${n} ${n === 1 ? "thing" : "things"} on the board.${words.length ? ` It says: ${words.join("; ").slice(0, 600)}.` : ""}`; }
