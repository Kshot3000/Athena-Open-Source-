/**
 * ROOM-PLAN-1: the plan as an SVG drawing, in centimeters. The page and the
 * saved picture use the same code with other colors. Drawing only: what is on
 * it comes from roomplan-logic.mjs.
 */
import { THINGS, boxOf, gapsOf, spotOf, swingOf, titleOf, wallSpot } from "./roomplan-logic.mjs";

export const NIGHT = Object.freeze({ floor: "#0d2347", grid: "#9cc8ff17", wall: "#dcecff", hole: "#0d2347", line: "#a9d6ff", thing: "#1d4478", soft: "#2a5b98", ink: "#f2f8ff", halo: "#0b1f40", quiet: "#c3d6ec", rug: "#8fe0ff14", picked: "#f1cc74", pickedFill: "#5a4a26", bad: "#ff9d86", glass: "#8fe0ff" });
export const PAPER = Object.freeze({ floor: "#ffffff", grid: "#1b355714", wall: "#1c2a3d", hole: "#ffffff", line: "#3a5472", thing: "#e9f0f8", soft: "#d3e0ee", ink: "#142235", halo: "#ffffff", quiet: "#42566e", rug: "#3a547212", picked: "#3a5472", pickedFill: "#e9f0f8", bad: "#3a5472", glass: "#5b9ccc" });
const n = value => Number(value.toFixed(2)), escape = text => String(text).replace(/[&<>"]/g, sign => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[sign]);
const tag = (name, about, inner = "") => `<${name}${Object.entries(about).map(([key, value]) => value === undefined ? "" : ` ${key}="${typeof value === "number" ? n(value) : escape(value)}"`).join("")}>${inner}</${name}>`;
const box = (x, y, w, h, r = 0, more = {}) => tag("rect", { x, y, width: Math.max(0, w), height: Math.max(0, h), rx: Math.min(r, w / 2, h / 2), ...more }), oval = (cx, cy, rx, ry = rx, more = {}) => tag("ellipse", { cx, cy, rx, ry, ...more }), way = (d, more = {}) => tag("path", { d, ...more });

/** What a thing looks like from above, around its own middle, its back at the top. `s` fills what is soft. */
function looks({ kind, w, d }, { soft, line }) {
  const x = -w / 2, y = -d / 2, s = { fill: soft }, none = { fill: "none" }, shell = (r = 4) => box(x, y, w, d, r), seats = count => { const arm = Math.min(16, w * .16), back = Math.min(22, d * .27), one = (w - 2 * arm) / count; return shell(9) + Array.from({ length: count }, (_, at) => box(x + arm + at * one, y + back, one, d - back - 3, 6, s)).join(""); };
  const doors = count => shell(2) + way(`M${n(x)} ${n(y + d - 5)}H${n(x + w)}${Array.from({ length: count - 1 }, (_, at) => `M${n(x + w * (at + 1) / count)} ${n(y + d - 5)}V${n(y + d)}`).join("")}`, none);
  const bed = pillows => { const deep = Math.min(38, d * .22), one = w / pillows; return shell(5) + box(x, y + deep + 14, w, d - deep - 14, 5, s) + way(`M${n(x)} ${n(y + deep + 32)}H${n(x + w)}`, none) + Array.from({ length: pillows }, (_, at) => box(x + at * one + 5, y + 7, one - 10, deep - 4, 7, s)).join(""); };
  switch (kind) {
    case "sofa": return seats(w > 175 ? 3 : 2); case "loveseat": return seats(2); case "armchair": return seats(1);
    case "corner": { const deep = Math.min(91.4, d, w), back = 20; return way(`M${n(x + 8)} ${n(y)}H${n(x + w - 8)}Q${n(x + w)} ${n(y)} ${n(x + w)} ${n(y + 8)}V${n(y + deep - 8)}Q${n(x + w)} ${n(y + deep)} ${n(x + w - 8)} ${n(y + deep)}H${n(x + deep)}V${n(y + d - 8)}Q${n(x + deep)} ${n(y + d)} ${n(x + deep - 8)} ${n(y + d)}H${n(x + 8)}Q${n(x)} ${n(y + d)} ${n(x)} ${n(y + d - 8)}V${n(y + 8)}Q${n(x)} ${n(y)} ${n(x + 8)} ${n(y)}Z`) + box(x + back, y + back, w - back - 16, deep - back - 3, 6, s) + (d > deep + 20 ? box(x + back, y + deep, deep - back - 3, d - deep - 14, 6, s) : ""); }
    case "king": case "queen": case "full": return bed(2); case "twin": return bed(1); case "bunk": return bed(1) + way(`M${n(x + w - 9)} ${n(y + d * .55)}V${n(y + d - 8)}${[.62, .72, .82, .92].map(at => `M${n(x + w - 9)} ${n(y + d * at)}H${n(x + w)}`).join("")}`, none);
    case "crib": return shell(5) + box(x + 6, y + 6, w - 12, d - 12, 4, s) + box(x + 11, y + 11, 24, d - 22, 5, none);
    case "nightstand": return shell(3) + oval(0, 0, Math.min(w, d) * .24, undefined, s); case "dresser": case "sideboard": return doors(3); case "wardrobe": return doors(2) + way(`M${n(x)} ${n(y + d / 2)}H${n(x + w)}${Array.from({ length: 7 }, (_, at) => `M${n(x + w * (at + 1) / 8)} ${n(-d * .22)}V${n(d * .22)}`).join("")}`, none);
    case "bookcase": return shell(1) + way(`M${n(x)} ${n(y + d * .62)}H${n(x + w)}${Array.from({ length: Math.max(3, Math.round(w / 12)) }, (_, at, many = Math.max(3, Math.round(w / 12))) => `M${n(x + w * (at + .5) / many)} ${n(y + d * .62)}V${n(y)}`).join("")}`, none);
    case "tv": return shell(2) + box(x + w * .1, y + 4, w * .8, 5, 2, { fill: line }); case "piano": return shell(3) + box(x + 5, y + d * .55, w - 10, d * .32, 1, s) + way(Array.from({ length: 13 }, (_, at) => `M${n(x + 5 + (w - 10) * (at + 1) / 14)} ${n(y + d * .55)}V${n(y + d * .87)}`).join(""), none);
    case "coffee": return shell(6) + box(x + 6, y + 6, w - 12, d - 12, 4, none); case "table": return shell(5); case "desk": return shell(3) + box(-22, y + 5, 44, 5, 2, { fill: line }); case "round": return oval(0, 0, w / 2, d / 2) + oval(0, 0, w / 2 - 6, d / 2 - 6, none);
    case "chair": return box(x, y + 3, w, d - 3, 7, s) + box(x, y, w, 7, 3); case "officechair": return oval(0, 2, w * .4, d * .4, s) + way(`M${n(-w * .4)} ${n(-d * .22)}Q0 ${n(-d * .68)} ${n(w * .4)} ${n(-d * .22)}`, none) + way(`M${n(-w * .5)} 2V${n(d * .2)}M${n(w * .5)} 2V${n(d * .2)}`, none);
    case "fridge": return shell(3) + way(`M${n(x)} ${n(y + d - 9)}H${n(x + w)}M${n(x + 8)} ${n(y + d - 4)}H${n(x + w * .4)}`, none); case "stove": return shell(2) + [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => oval(a * w * .23, b * d * .2 - 2, Math.min(w, d) * .14, undefined, s)).join("") + way(`M${n(x)} ${n(y + d - 6)}H${n(x + w)}`, none);
    case "counter": return shell(1) + way(`M${n(x)} ${n(y + d - 4)}H${n(x + w)}`, none); case "kitchensink": return shell(1) + box(-w * .36, y + d * .24, w * .34, d * .56, 5, s) + box(w * .02, y + d * .24, w * .34, d * .56, 5, s) + way(`M0 ${n(y + d * .1)}V${n(y + d * .34)}`, none); case "sink": return shell(5) + oval(0, d * .06, w * .34, d * .3, s) + way(`M0 ${n(y + 3)}V${n(y + d * .36)}`, none);
    case "cabinet": case "box": return shell(2) + way(kind === "box" ? `M${n(x)} ${n(y)}L${n(x + w)} ${n(y + d)}M${n(x + w)} ${n(y)}L${n(x)} ${n(y + d)}` : `M${n(x)} ${n(y + d - 5)}H${n(x + w)}`, { ...none, ...(kind === "box" && { opacity: .35 }) });
    case "tub": return shell(8) + box(x + 7, y + 7, w - 14, d - 14, Math.min(26, d / 3), s) + oval(x + 24, 0, 3.5, undefined, none); case "shower": return shell(2) + way(`M${n(x)} ${n(y)}L${n(x + w)} ${n(y + d)}M${n(x + w)} ${n(y)}L${n(x)} ${n(y + d)}`, { ...none, opacity: .4 }) + oval(0, 0, 6, undefined, s); case "toilet": return box(x, y, w, d * .3, 4) + oval(0, y + d * .64, w * .42, d * .35) + oval(0, y + d * .64, w * .27, d * .23, s); case "washer": return shell(4) + oval(0, 2, Math.min(w, d) * .3, undefined, s);
    case "lamp": return oval(0, 0, w / 2, d / 2) + oval(0, 0, w / 6, d / 6, s); case "plant": return Array.from({ length: 7 }, (_, at) => tag("ellipse", { cx: 0, cy: -d * .29, rx: w * .13, ry: d * .24, transform: `rotate(${n(at * 360 / 7)})`, ...s })).join("") + oval(0, 0, w * .14, d * .14);
    default: return shell();
  }
}

/** The middle of a wall opening, how it lies, and what is drawn there. */
function opening(room, hole, colors, thin, thick, on) {
  const turn = hole.wall % 2 ? 90 : 0, [x, y] = wallSpot(room, hole.wall, hole.at, -thick / 2), half = hole.w / 2, color = on ? colors.picked : colors.line;
  const cut = box(-half, -thick / 2 - 1, hole.w, thick + 2, 0, { fill: colors.hole }), jambs = way(`M${n(-half)} ${n(-thick / 2 - 1)}V${n(thick / 2 + 1)}M${n(half)} ${n(-thick / 2 - 1)}V${n(thick / 2 + 1)}`, { stroke: on ? colors.picked : colors.wall, "stroke-width": thin * 2, fill: "none" });
  if (hole.kind === "window") return tag("g", { transform: `translate(${n(x)} ${n(y)}) rotate(${turn})` }, cut + box(-half, -thick / 5, hole.w, thick * .4, 0, { fill: colors.glass, "fill-opacity": .45, stroke: on ? colors.picked : colors.glass, "stroke-width": thin * 1.5 }) + jambs);
  const [hinge, ...arc] = swingOf(room, hole), open = arc.at(-1); return tag("g", { transform: `translate(${n(x)} ${n(y)}) rotate(${turn})` }, cut + jambs) + way(`M${arc.map(point => point.map(n).join(" ")).join("L")}`, { fill: "none", stroke: color, "stroke-width": thin, "stroke-dasharray": `${n(thin * 4)} ${n(thin * 4)}`, opacity: .75 }) + way(`M${hinge.map(n).join(" ")}L${open.map(n).join(" ")}`, { stroke: color, "stroke-width": thin * 3, "stroke-linecap": "round" });
}

/**
 * @param dot centimeters to one pixel of the screen, so lines and letters keep their size
 * @param words(text) puts a name into the owner's language  @param long(cm) writes a length
 * @param picked the id of what is chosen  @param bad ids of things that are in the way
 * @returns {{ view: [x, y, w, h], body }} `body` goes inside an <svg>
 */
export function drawPlan(room, { dot = 1, colors = NIGHT, words = text => text, long = String, picked = null, bad = new Set(), grid = 30.48, title = "", focus = false } = {}) {
  const thin = 1.15 * dot, thick = Math.max(9, 5 * dot), size = 14 * dot, edge = thick + 34 * dot, top = edge + (title ? 30 * dot : 0), parts = [], halo = { "paint-order": "stroke", stroke: colors.halo, "stroke-width": 3.5 * dot, "stroke-linejoin": "round" };
  const label = (x, y, text, more = {}) => tag("text", { x, y, "text-anchor": "middle", "dominant-baseline": "central", "font-size": size, "font-weight": 600, "font-family": "DM Sans, system-ui, sans-serif", fill: colors.ink, stroke: "none", ...more }, escape(text));
  parts.push(box(-thick, -thick, room.w + 2 * thick, room.d + 2 * thick, 2 * dot, { fill: colors.wall }), box(0, 0, room.w, room.d, 0, { fill: colors.floor }));
  let lines = ""; for (let x = grid; x < room.w - 1; x += grid) lines += `M${n(x)} 0V${n(room.d)}`; for (let y = grid; y < room.d - 1; y += grid) lines += `M0 ${n(y)}H${n(room.w)}`; parts.push(way(lines, { stroke: colors.grid, "stroke-width": dot, fill: "none" }));
  // Something thin to press is hard to hit with a finger, so each opening has a wider place that answers.
  for (const hole of room.holes) { const name = words(hole.kind === "door" ? "Door" : "Window"), [x, y] = wallSpot(room, hole.wall, hole.at, 6 * dot - thick / 2), half = [hole.w / 2, Math.max(thick, 17 * dot)], [a, b] = hole.wall % 2 ? half.reverse() : half; parts.push(tag("g", { "data-id": String(hole.id), class: "rp-hole", ...(focus && { tabindex: "0", role: "button", "aria-pressed": String(picked === hole.id), "aria-label": `${name}, ${long(hole.w)}` }) }, opening(room, hole, colors, thin, thick, picked === hole.id) + box(x - a, y - b, 2 * a, 2 * b, 0, { fill: "transparent" }))); }
  const names = [];
  for (const item of room.items) {
    const on = picked === item.id, wrong = bad.has(item.id), flat = THINGS[item.kind].flat, name = item.name ?? words(THINGS[item.kind].name), color = on ? colors.picked : wrong ? colors.bad : colors.line, look = { ...colors, soft: on ? colors.pickedFill : colors.soft, line: color };
    parts.push(tag("g", { "data-id": String(item.id), class: "rp-item", transform: `translate(${n(item.x)} ${n(item.y)}) rotate(${n(item.turn)})`, fill: flat ? colors.rug : on ? colors.pickedFill : colors.thing, stroke: color, "stroke-width": thin * (on || wrong ? 1.9 : 1), "stroke-linejoin": "round", ...(focus && { tabindex: "0", role: "button", "aria-pressed": String(on), "aria-label": `${name}, ${long(item.w)} × ${long(item.d)}` }) },
      (flat ? box(-item.w / 2, -item.d / 2, item.w, item.d, 3) + box(-item.w / 2 + 8, -item.d / 2 + 8, item.w - 16, item.d - 16, 2, { fill: "none", "stroke-dasharray": `${n(3 * dot)} ${n(4 * dot)}` }) : looks(item, look)) + (Math.min(item.w, item.d) < 44 * dot ? box(-Math.max(item.w, 44 * dot) / 2, -Math.max(item.d, 44 * dot) / 2, Math.max(item.w, 44 * dot), Math.max(item.d, 44 * dot), 0, { fill: "transparent", stroke: "none" }) : "")));
    const side = Math.abs(Math.sin(item.turn * Math.PI / 180)) > .7, wide = side ? item.d : item.w, deep = side ? item.w : item.d, need = [...name].length * size * .56 + 6 * dot; if (["chair", "officechair", "plant", "lamp"].includes(item.kind)) continue;
    // A rug's name stands at its lower edge, where the table on it leaves room.
    const covers = other => { const { left, right, top, bottom } = boxOf(other); return Math.abs(other.x - item.x) < 60 && Math.abs(other.y - item.y) < deep / 2 || left < item.x + need / 2 && right > item.x - need / 2 && top < item.y + size && bottom > item.y - size; }, under = flat && room.items.some(other => other !== item && !THINGS[other.kind].flat && covers(other)); if (deep < size * 1.25) continue; const [cx, cy] = item.kind === "corner" ? spotOf(item, 0, Math.min(91.4, item.d) / 2 - item.d / 2 + 6) : item.kind === "tv" ? spotOf(item, 0, 6) : [item.x, item.y], y = under ? item.y + deep / 2 - size : cy; if (need <= wide) names.push(label(cx, y, name, halo)); else if (need <= deep && wide >= size * 1.4 && !flat) names.push(label(cx, cy, name, { ...halo, transform: `rotate(-90 ${n(cx)} ${n(cy)})` }));
  }
  parts.push(tag("g", { "pointer-events": "none" }, names.join("")));
  // How far the chosen thing is from what is next to it.
  const item = room.items.find(({ id }) => id === picked); if (item) parts.push(tag("g", { "pointer-events": "none" }, gapsOf(room, item).filter(({ far }) => far > 3).map(({ side, from: [ax, ay], to: [bx, by], far }) => { const text = long(far), up = side % 2 === 0, wide = [...text].length * size * .56, short = up ? far < size * 1.6 : far < wide + 6 * dot, mx = (ax + bx) / 2, my = (ay + by) / 2; return way(`M${n(ax)} ${n(ay)}L${n(bx)} ${n(by)}`, { stroke: colors.picked, "stroke-width": thin * 1.3, "stroke-dasharray": `${n(5 * dot)} ${n(3 * dot)}` }) + label(mx + (up && short ? wide / 2 + 6 * dot : 0), my - (!up && short ? size : 0), text, { ...halo, fill: colors.picked }); }).join("")));
  const ruler = (x1, y1, x2, y2) => way(`M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}${y1 === y2 ? `M${n(x1)} ${n(y1 - 5 * dot)}v${n(10 * dot)}M${n(x2)} ${n(y1 - 5 * dot)}v${n(10 * dot)}` : `M${n(x1 - 5 * dot)} ${n(y1)}h${n(10 * dot)}M${n(x1 - 5 * dot)} ${n(y2)}h${n(10 * dot)}`}`, { stroke: colors.quiet, "stroke-width": thin, fill: "none" }), off = thick + 15 * dot, back = { ...halo, "stroke-width": 9 * dot, stroke: colors === PAPER ? colors.floor : "#071329", fill: colors.quiet };
  parts.push(ruler(0, -off, room.w, -off), label(room.w / 2, -off, long(room.w), back), ruler(-off, 0, -off, room.d), label(-off, room.d / 2, long(room.d), { ...back, transform: `rotate(-90 ${n(-off)} ${n(room.d / 2)})` }));
  if (title) parts.push(label(room.w / 2, -top + 16 * dot, title, { "font-size": size * 1.35 }));
  return { view: [-edge, -top, room.w + edge + thick + 12 * dot, room.d + top + thick + 12 * dot].map(n), body: parts.join("") };
}
/** A picture file's worth of plan: black on white, to print or to send. */
export function planFile(rooms, room, { words, long, wide = 1600, grid }) {
  const dot = Math.max(room.w, room.d * .8) / 820, title = `${titleOf(rooms, room, words)}  ·  ${long(room.w)} × ${long(room.d)}`, { view, body } = drawPlan(room, { dot, colors: PAPER, words, long, title, grid }), high = Math.round(wide * view[3] / view[2]);
  return { wide, high, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${high}" viewBox="${view.join(" ")}">${box(view[0], view[1], view[2], view[3], 0, { fill: "#fff" })}${body}</svg>` };
}
