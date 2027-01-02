/**
 * OLIVE-1: the lines between parents and children are the boughs of an olive
 * tree. They run where Topola's lines run, so they never say anything else;
 * the corners are bent, the wood has a dark side and a lit one, and leaves grow
 * along it. The whole tree is five paths, however large it is.
 */
const SVG = "http://www.w3.org/2000/svg", BEND = 20, EVERY = 17;
export const WOOD = Object.freeze({
  night: [["fam-bark", "#4a2f0c", 6], ["fam-wood", "#c8963c", 3.6], ["fam-shine", "#ffe9b4", 1.1], ["fam-leaf", "#4f9377"], ["fam-leaf fam-lit-leaf", "#a5dcb4"]],
  paper: [["fam-bark", "#5d4220", 4.6], ["fam-wood", "#8f6c36", 3], ["fam-shine", "#cfae74", .9], ["fam-leaf", "#4d7a5f"], ["fam-leaf fam-lit-leaf", "#7fa886"]],
});
const r1 = value => Math.round(value * 10) / 10;
/** The corners of a line written as M, L, H and V. */
export function cornersOf(d) {
  const points = []; let x = 0, y = 0;
  for (const [, kind, rest] of d.matchAll(/([MLHV])([^MLHVZ]*)/gi)) { const numbers = rest.match(/-?[\d.]+(?:e-?\d+)?/gi)?.map(Number) ?? []; if (/h/i.test(kind)) { x = numbers[0]; points.push([x, y]); } else if (/v/i.test(kind)) { y = numbers[0]; points.push([x, y]); } else for (let at = 0; at + 1 < numbers.length; at += 2) { [x, y] = [numbers[at], numbers[at + 1]]; points.push([x, y]); } }
  return points.filter(([x, y], at) => !at || Math.hypot(x - points[at - 1][0], y - points[at - 1][1]) > .5);
}
/** The same way with bent corners. */
export function bend(points) {
  let d = `M${r1(points[0][0])} ${r1(points[0][1])}`;
  for (let at = 1; at < points.length - 1; at++) {
    const [[ax, ay], [x, y], [bx, by]] = [points[at - 1], points[at], points[at + 1]], a = Math.hypot(ax - x, ay - y), b = Math.hypot(bx - x, by - y), room = Math.min(BEND, a * (at === 1 ? .9 : .5), b * (at === points.length - 2 ? .9 : .5));
    d += `L${r1(x + (ax - x) / a * room)} ${r1(y + (ay - y) / a * room)}Q${r1(x)} ${r1(y)} ${r1(x + (bx - x) / b * room)} ${r1(y + (by - y) / b * room)}`;
  }
  return `${d}L${r1(points.at(-1)[0])} ${r1(points.at(-1)[1])}`;
}
const chance = (x, y) => { const value = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return value - Math.floor(value); };
/** One leaf that grows from a point in a direction: long and narrow, as an olive's. */
function leaf(x, y, angle, long) { const [c, s] = [Math.cos(angle), Math.sin(angle)], at = (along, out) => `${r1(x + c * along - s * out)} ${r1(y + s * along + c * out)}`, wide = long * .27; return `M${at(0, 0)}Q${at(long * .42, wide * 1.5)} ${at(long, 0)}Q${at(long * .42, -wide * 1.5)} ${at(0, 0)}Z`; }
/** @param lines the corners of every line. @returns the five paths, wood first */
export function boughs(lines) {
  const wood = [...new Set(lines.map(bend))].join(""), dark = [], lit = [], drops = lines.flatMap(points => points.length > 2 ? [points[0], points.at(-1)] : []), pieces = new Map();
  // A piece that several children share bears its leaves once: each way from a parent counts as far as it goes.
  for (const points of lines) for (let at = 1; at < points.length; at++) { const [[x, y], [u, v]] = [points[at - 1], points[at]], flat = Math.abs(u - x) > Math.abs(v - y), key = flat ? `h${r1(x)},${r1(y)},${u > x}` : `v${r1(x)},${r1(y)}`, far = Math.hypot(u - x, v - y); if (!(pieces.get(key)?.far >= far)) pieces.set(key, { x, y, flat, angle: Math.atan2(v - y, u - x), far }); }
  for (const { x, y, flat, angle, far } of pieces.values()) {
    const edge = flat ? 17 : 11; if (far < edge * 1.7) continue; const many = Math.max(1, Math.floor((far - edge * 1.6) / EVERY) + 1), step = many > 1 ? (far - edge * 2) / (many - 1) : 0;
    for (let nr = 0; nr < many; nr++) {
      const along = many > 1 ? edge + nr * step : far / 2, px = x + Math.cos(angle) * along, py = y + Math.sin(angle) * along; if (flat && drops.some(([dx, dy]) => Math.abs(dx - px) < 8 && Math.abs(dy - y) < 60)) continue;
      for (const side of [-1, 1]) { const luck = chance(px + side, py); if (luck < .12) continue; const turn = angle + side * (.62 + luck * .5), bow = (luck - .5) * 7; (side * Math.cos(angle) < 0 || !flat && side > 0 ? lit : dark).push(leaf(px + Math.cos(angle) * bow, py + Math.sin(angle) * bow, turn, 11 + luck * 5)); }
    }
  }
  return [wood, wood, wood, dark.join(""), lit.join("")];
}
/** Puts the boughs under the cards of a drawn tree, in place of those of the drawing before. */
export function growBoughs(svg, colors) {
  const document = svg.ownerDocument; for (const old of svg.querySelectorAll(".fam-boughs")) old.remove(); const lines = [...svg.querySelectorAll("path.link:not(.additional-marriage)")], first = lines[0]; if (!first) return;
  const group = document.createElementNS(SVG, "g"), paths = boughs(lines.map(line => cornersOf(line.getAttribute("d") ?? "")).filter(points => points.length > 1)); group.setAttribute("class", "fam-boughs"); group.setAttribute("aria-hidden", "true");
  for (const [nr, [name, color, width]] of colors.entries()) { const path = document.createElementNS(SVG, "path"); path.setAttribute("class", name); path.setAttribute("d", paths[nr]); path.setAttribute("style", width ? `fill:none;stroke:${color};stroke-width:${width}px;stroke-linecap:round;stroke-linejoin:round` : `fill:${color};stroke:none`); if (name === "fam-shine") path.setAttribute("transform", "translate(-.7 -.8)"); group.append(path); }
  first.before(group); for (const line of lines) line.style.stroke = "none";
}
/* SPROUT-1: one person alone is a young tree. Above the card stands the empty place where the parents will be, pale, with the first bough already grown to it. Pressing it adds a parent, as the button beside it does, so a reader of the screen hears only the button. */
const SEAT = { wide: 136, high: 61, gap: 62 };
export const sproutRoom = SEAT.high * 2 + SEAT.gap;
/** @param at where the top of the card's middle is @param words "Parent" in the reader's language */
export function sprout(stage, [x, top], colors, words) {
  stage.querySelector(".fam-sprout")?.remove(); const document = stage.ownerDocument, node = (into, name, attributes, text) => { const made = document.createElementNS(SVG, name); for (const [key, value] of Object.entries(attributes)) made.setAttribute(key, value); if (text) made.textContent = text; into.append(made); return made; };
  const group = document.createElementNS(SVG, "g"), foot = top - SEAT.gap, head = foot - SEAT.high * 2, paths = boughs([[[x, foot], [x, top]]]); group.setAttribute("class", "fam-sprout"); group.setAttribute("aria-hidden", "true");
  const wood = node(group, "g", { class: "fam-sprout-bough" }); for (const [nr, [name, color, width]] of colors.entries()) node(wood, "path", { class: name, d: paths[nr], style: width ? `fill:none;stroke:${color};stroke-width:${width}px;stroke-linecap:round;stroke-linejoin:round` : `fill:${color};stroke:none` });
  const seat = node(group, "g", { class: "fam-seat" }); node(seat, "rect", { class: "fam-seat-card", x: x - SEAT.wide, y: head, width: SEAT.wide * 2, height: SEAT.high * 2, rx: 16 });
  node(seat, "path", { class: "fam-seat-tie", d: `M${x - SEAT.wide / 2 + 30} ${head + 46}H${x + SEAT.wide / 2 - 30}` });
  for (const at of [x - SEAT.wide / 2, x + SEAT.wide / 2]) { node(seat, "circle", { class: "fam-seat-face", cx: at, cy: head + 46, r: 27 }); node(seat, "path", { class: "fam-seat-plus", d: `M${at - 9} ${head + 46}h18M${at} ${head + 37}v18` }); node(seat, "text", { class: "fam-seat-word", x: at, y: head + 97 }, words); }
  stage.prepend(group);
}
