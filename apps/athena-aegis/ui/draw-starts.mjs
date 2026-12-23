/**
 * DRAW-2: ready-made boards to begin with, and where new thoughts go beside an
 * old one. Things for the board only: no drawing, no page.
 */
import { boundsOf, boundsOfAll, isLink, refOf } from "./draw-board.mjs";

const wide = words => Math.max(130, Math.min(250, words.length * 12.5 + 40)), BRANCH = ["light", "coral", "leaf", "violet", "gold"];
const title = (words, x = 0, y = 0) => ({ kind: "text", ink: "gold", text: words, size: 46, x: x - words.length * 9.2, y, w: words.length * 18.4, h: 55 });
const head = (words, ink, x, y, size = 32) => ({ kind: "text", ink, text: words, size, x: x - words.length * size * .2, y, w: words.length * size * .4, h: size * 1.2 });
const box = (words, ink, x, y, w = wide(words), h = 66, more = {}) => ({ kind: "box", ink, fill: true, text: words, x: x - w / 2, y: y - h / 2, w, h, ...more });
const link = (a, b, more = {}) => ({ kind: "line", ink: "chalk", x: 0, y: 0, w: 1, h: 1, a, b, ...more });

const MADE = {
  /** Seven days and room below. */
  week({ t, days }) { const w = 176, gap = 14, all = 7 * w + 6 * gap; return [title(t("My week")), ...days.flatMap((day, i) => { const x = -all / 2 + i * (w + gap), ink = BRANCH[i % 4]; return [{ kind: "box", ink, fill: true, x, y: 90, w, h: 330 }, head(day, ink, x + w / 2, 102, 28)]; }), { kind: "box", ink: "gold", x: -all / 2, y: 440, w: all, h: 130 }, head(t("Do not forget"), "gold", -all / 2 + 100, 452, 28)]; },
  /** Three columns, a first note in the first. */
  todo({ t }) { const w = 270, gap = 26, names = [["To do", "coral"], ["Doing", "gold"], ["Done", "leaf"]]; return [...names.flatMap(([name, ink], i) => { const x = (i - 1.5) * (w + gap); return [{ kind: "box", ink, fill: true, x, y: 0, w, h: 470 }, head(t(name), ink, x + w / 2, 14, 36)]; }), { kind: "note", ink: "coral", x: -1.5 * (w + gap) + 45, y: 82, w: 180, h: 120, text: t("Write here") }]; },
  /** One thought in the middle, four around it. */
  mind({ t }) { return [{ kind: "oval", ink: "gold", fill: true, id: "m0", text: t("My idea"), x: -130, y: -60, w: 260, h: 120, size: 38 }, ...[["Why?", -330, -165], ["How?", 330, -165], ["Who helps?", -330, 165], ["What first?", 330, 165]].flatMap(([words, x, y], i) => [link("m0", `m${i + 1}`, { ink: BRANCH[i], line: 3 }), box(t(words), BRANCH[i], x, y, 200, 74, { id: `m${i + 1}` })])]; },
  /** Two sides of one question. */
  sides({ t }) { return [title(t("Should I?")), { kind: "box", ink: "leaf", fill: true, x: -390, y: 84, w: 370, h: 400 }, { kind: "box", ink: "coral", fill: true, x: 20, y: 84, w: 370, h: 400 }, head(t("For it"), "leaf", -205, 98, 36), head(t("Against it"), "coral", 205, 98, 36)]; },
  /** Five moments along one line. */
  time({ t }) { return [title(t("How it went")), { kind: "arrow", ink: "gold", line: 4, x: -560, y: 260, w: 1120, h: 0 }, ...["First", "Then", "After that", "Later", "Now"].flatMap((words, i) => { const n = i + 1, x = (n - 3) * 205, up = n % 2, ink = BRANCH[(n - 1) % 4], id = `t${n}`; return [{ kind: "oval", ink, fill: true, id: `${id}d`, x: x - 11, y: 249, w: 22, h: 22 }, box(t(words), ink, x, up ? 160 : 360, 160, 76, { id }), link(id, `${id}d`, { ink })]; })]; },
  /** Three generations. */
  family({ t }) { const own = [["g1", "Grandmother", -390, 0, "leaf"], ["g2", "Grandfather", -170, 0, "leaf"], ["g3", "Grandmother", 170, 0, "leaf"], ["g4", "Grandfather", 390, 0, "leaf"], ["p1", "Mother", -280, 190, "light"], ["p2", "Father", 280, 190, "light"], ["me", "Me", 0, 380, "gold"]]; return [title(t("My family"), 0, -150), ...own.map(([id, words, x, y, ink]) => box(t(words), ink, x, y, 190, 72, { id })), ...[["g1", "p1"], ["g2", "p1"], ["g3", "p2"], ["g4", "p2"], ["p1", "me"], ["p2", "me"]].map(([a, b]) => link(a, b))]; },
};
export const STARTS = Object.freeze([["mind", "Mind map"], ["week", "My week"], ["todo", "To-do board"], ["sides", "For and against"], ["time", "Timeline"], ["family", "Family tree"]]);
/** The things of a ready-made board. `t` puts words into the owner's language. */
export function startItems(id, { t = words => words, days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], mark = "" } = {}) { if (!Object.hasOwn(MADE, id)) return []; const named = v => v ? `${mark}${v}` : v; return MADE[id]({ t, days }).map((item, i) => ({ seed: i + 3, ...item, ...(item.id ? { id: named(item.id) } : {}), ...(item.a ? { a: named(item.a), b: named(item.b) } : {}) })); }

/** What the model is asked when a thought should go on. */
export const branchPrompt = (thought, about = "") => `Continue a thought on a whiteboard. Answer with exactly four short ideas that belong to it, one on each line, two to five words each. Number them. Use the language of the thought. Write nothing else.

Board: a birthday party
Thought: games for children
1. Treasure hunt outside
2. Musical chairs
3. Balloon relay race
4. Pin the tail

Board: ${(about || thought).replace(/\s+/g, " ").slice(0, 80)}
Thought: ${thought.replace(/\s+/g, " ").slice(0, 200)}`;
/** The model's lines as short ideas, none of them on the board already. It sometimes forgets the numbers. */
export function readBranches(answer, known = []) {
  const seen = new Set(known.map(w => w.toLowerCase().trim())), out = [], lines = String(answer ?? "").replace(/\*\*/g, "").split("\n").map(l => l.trim()).filter(Boolean), marked = lines.filter(l => /^(?:\d+[.)]|[-•*])\s+/.test(l));
  for (const raw of marked.length ? marked : lines.length > 1 ? lines : []) { const words = raw.replace(/^(?:\d+[.)]|[-•*])\s+/, "").replace(/[*_`"“”]/g, "").replace(/\s+/g, " ").trim().replace(/[.;,]$/, ""); if (!words || /:$/.test(words) || words.length > 60 || seen.has(words.toLowerCase())) continue; seen.add(words.toLowerCase()); out.push(words); if (out.length === 5) break; } return out;
}

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]], over = (a, b, room = 14) => a.x < b.x + b.w + room && a.x + a.w > b.x - room && a.y < b.y + b.h + room && a.y + a.h > b.y - room, middle = b => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
/** Would a line from middle to middle run through this frame? */
const through = (a, b, frame) => { const p = middle(a), q = middle(b); for (let i = 1; i < 24; i++) { const x = p.x + (q.x - p.x) * i / 24, y = p.y + (q.y - p.y) * i / 24; if (x > frame.x - 4 && x < frame.x + frame.w + 4 && y > frame.y - 4 && y < frame.y + frame.h + 4) return true; } return false; };
/** Places for `sizes` beside a frame: together on the side with the most room, else one by one wherever there is some. */
export function roomBeside(frame, sizes, taken, { gap = 22, away = 110, from = null } = {}) {
  const w = Math.max(...sizes.map(s => s.w)), h = Math.max(...sizes.map(s => s.h)), tall = sizes.reduce((n, s) => n + s.h + gap, -gap), long = sizes.reduce((n, s) => n + s.w + gap, -gap), { x: cx, y: cy } = middle(frame), backward = (dx, dy) => from ? Math.max(0, ((from.x - cx) * dx + (from.y - cy) * dy) / (Math.hypot(from.x - cx, from.y - cy) || 1)) : 0; let best = null;
  for (const step of [0, 1]) for (const [dx, dy] of SIDES) {
    const out = away + step * 80, area = dx ? { x: dx > 0 ? frame.x + frame.w + out : frame.x - out - w, y: cy - tall / 2, w, h: tall } : { x: cx - long / 2, y: dy > 0 ? frame.y + frame.h + out : frame.y - out - h, w: long, h }; let at = 0;
    const spots = sizes.map(s => { const spot = dx ? { x: dx > 0 ? area.x : area.x + w - s.w, y: area.y + at } : { x: area.x + at, y: area.y }; at += (dx ? s.h : s.w) + gap; return { ...s, ...spot }; });
    const cost = (taken.some(b => over(area, b) || spots.some(s => through(frame, s, b))) ? 100 : 0) + step * 4 + backward(dx, dy) * 9 + (dx ? 0 : 1.5); if (!best || cost < best.cost) best = { cost, spots };
  }
  if (best.cost < 100) return best.spots; const set = [];
  for (const s of sizes) {
    let own = null; for (let ring = 0; ring < 9; ring++) for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a), rx = frame.w / 2 + s.w / 2 + 60 + ring * 60, ry = frame.h / 2 + s.h / 2 + 60 + ring * 52, spot = { ...s, x: cx + dx * rx - s.w / 2, y: cy + dy * ry - s.h / 2 }, cost = [...taken, ...set].reduce((n, b) => n + (over(spot, b) ? 50 : 0) + (through(frame, spot, b) ? 30 : 0), 0) + ring * 3 + backward(dx, dy) * 6; if (!own || cost < own.cost) own = { cost, spot }; } set.push(own.spot);
  }
  return set;
}
/** New ideas around a thing, each held to it by a line. */
export function branchItems(ideas, item, items, { mark = "b" } = {}) {
  const ref = refOf(item), own = items.filter(i => refOf(i) === ref), frame = boundsOfAll(own.length ? own : [item]), line = items.find(i => isLink(i) && i.b === ref), other = line?.a ? boundsOfAll(items.filter(i => refOf(i) === line.a)) : null, taken = items.filter(i => !isLink(i) && refOf(i) !== ref).map(boundsOf), kids = items.filter(i => isLink(i) && i.a === ref).length;
  const spots = roomBeside(frame, ideas.map(words => ({ w: wide(words), h: 62 })), taken, { from: other && { x: other.x + other.w / 2, y: other.y + other.h / 2 } });
  return ideas.flatMap((words, i) => { const ink = BRANCH[(i + kids) % BRANCH.length], id = `${mark}${i}`; return [link(ref, id, { ink, seed: i + 5 }), { kind: "box", ink, fill: true, text: words, id, seed: i + 40, ...spots[i] }]; });
}
