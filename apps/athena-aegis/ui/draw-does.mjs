/**
 * BOARD-TALK-1: does on the whiteboard what draw-talk.mjs has read: draws
 * shapes and small drawings, and changes, moves, writes on, joins and takes
 * away what is there. Every order is one step that "undo" takes back.
 */
import { SHAPES, boundsOf, boundsOfAll, describeBoard, doodleItems, holds, isLink, moved, refOf, sized } from "./draw-board.mjs";
import { doodleFor } from "./draw-source.mjs";
import { drawnThing } from "./draw-talk.mjs";

const SIZE = 190, GAP = 34, ROOM = 92, INK_WORDS = { coral: "red", light: "blue", gold: "yellow", leaf: "green", violet: "purple", chalk: "white" }, NEXT = { light: "coral", coral: "leaf", leaf: "gold", gold: "violet", violet: "light", chalk: "light" };
const around = (many, turn, r, cx, cy) => Array.from({ length: many + 1 }, (_, i) => { const a = turn + i * 2 * Math.PI / many; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
/** A straight stroke as a pen makes it: points close together, so that it stays a line. */
const stroke = path => path.flatMap((p, i) => { if (!i) return [p]; const q = path[i - 1], steps = Math.max(1, Math.round(Math.hypot(p[0] - q[0], p[1] - q[1]) / 9)); return Array.from({ length: steps }, (_, k) => [q[0] + (p[0] - q[0]) * (k + 1) / steps, q[1] + (p[1] - q[1]) * (k + 1) / steps]); });
const ARC = (cx, cy, r, from, to) => Array.from({ length: 21 }, (_, i) => { const a = from + (to - from) * i / 20; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
/** The strokes of a shape in a box of 1 by 1. */
const PATHS = {
  heart: () => [Array.from({ length: 61 }, (_, i) => { const t = i / 60 * 2 * Math.PI; return [.5 + Math.sin(t) ** 3 * .5, .44 - (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 34]; })],
  hexagon: () => [around(6, 0, .5, .5, .5)], pentagon: () => [around(5, -Math.PI / 2, .5, .5, .5)], octagon: () => [around(8, Math.PI / 8, .5, .5, .5)],
  spiral: () => [Array.from({ length: 121 }, (_, i) => { const t = i / 120, a = t * 6 * Math.PI; return [.5 + t * .5 * Math.cos(a), .5 + t * .5 * Math.sin(a)]; })],
  cube: () => [[[0, .3], [.7, .3], [.7, 1], [0, 1], [0, .3]], [[0, .3], [.3, 0], [1, 0], [1, .7], [.7, 1]], [[.7, .3], [1, 0]]],
  cross: () => [[[.5, 0], [.5, 1]], [[0, .5], [1, .5]]], ex: () => [[[.1, .1], [.9, .9]], [[.9, .1], [.1, .9]]], check: () => [[[0, .55], [.35, .9], [1, .1]]],
  figure: () => [ARC(.5, .17, .15, -Math.PI / 2, 1.5 * Math.PI), [[.5, .32], [.5, .66]], [[.2, .46], [.5, .42], [.8, .46]], [[.26, 1], [.5, .66], [.74, 1]]],
};
const FORM = { oval: ["oval", 1, 1], ellipse: ["oval", 1.5, .9], box: ["box", 1, 1], wide: ["box", 1.6, .95], triangle: ["triangle", 1.1, 1], diamond: ["diamond", 1, 1] };
/** One thing as items of the board, its middle at 0, 0. */
export function itemsOf({ shape, doodle, size = 1, ink, fill }, { mark, pen = "light" }) {
  const big = SIZE * size, color = ink ?? pen, seed = 1;
  if (doodle) { const items = doodleItems(doodle, { x: 0, y: 0 }, { size: big * 1.35, mark, ink: color }), b = boundsOfAll(items); return items.map(i => moved(i, -b.x - b.w / 2, -b.y - b.h / 2)); }
  if (FORM[shape]) { const [kind, w, h] = FORM[shape]; return [{ kind, ink: color, line: 3.4, x: -big * w / 2, y: -big * h / 2, w: big * w, h: big * h, ...(fill !== false && { fill: true }), seed }]; }
  if (shape === "line" || shape === "arrow") return [{ kind: shape, ink: color, line: 3.4, x: -big * .7, y: 0, w: big * 1.4, h: 0, seed }];
  return PATHS[shape]().map((path, i) => ({ kind: "pen", ink: color, size: Math.max(3.4, 4 * Math.sqrt(size)), g: `${mark}d`, points: stroke(path.map(([x, y]) => [(x - .5) * big, (y - .5) * big])).map(p => [...p, .5]), seed: i + 1 }));
}
/** A line that ends where it began, such as a heart, can be filled as a marker does it: stripe beside stripe. */
const FILL = 3, closed = ({ kind, points }) => kind === "pen" && points.length > 12 && Math.hypot(points[0][0] - points.at(-1)[0], points[0][1] - points.at(-1)[1]) < 14;
function hatched({ points, size }) {
  const ys = points.map(p => p[1]), wide = FILL * 5, pad = wide / 2 + size * .4, out = [];
  for (let y = Math.min(...ys) + pad; y < Math.max(...ys) - size; y += wide * .97) { const cuts = []; for (let i = 1; i < points.length; i++) { const [[ax, ay], [bx, by]] = [points[i - 1], points[i]]; if (ay <= y !== by <= y) cuts.push(ax + (y - ay) * (bx - ax) / (by - ay)); } cuts.sort((a, b) => a - b); for (let i = 0; i + 1 < cuts.length; i += 2) { const from = cuts[i] + pad, to = cuts[i + 1] - pad; if (to > from) out.push(stroke([[from, y], [to, y]]).map(p => [...p, .5])); } }
  return out;
}
const KIND = { oval: ["circle", "ring", "oval", "ellipse"], box: ["square", "box", "rectangle"], triangle: ["triangle"], diamond: ["diamond"], arrow: ["arrow"], line: ["line"], note: ["note", "sticky note"], photo: ["photo", "picture"], text: ["text", "word", "words", "writing", "title", "letters"] };
const single = word => word.replace(/(ch|sh|s|x)es$/, "$1").replace(/s$/, "");

/** @param {object} hand what the whiteboard lends: its board, and ways to show and change things */
export function boardDoes(hand) {
  // What stands for a thing, and what it was called. Every board has its own.
  const all = new WeakMap(), names = { of() { if (!all.has(hand.board)) all.set(hand.board, new Map()); return all.get(hand.board); }, get: ref => names.of().get(ref), set: (ref, name) => names.of().set(ref, name) };
  const list = (words = []) => words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
  const refs = items => [...new Set(items.map(refOf))], whole = ref => hand.board.items.filter(i => refOf(i) === ref);
  /** Each thing on the board once, the newest first. */
  const things = () => refs(hand.board.items).reverse().map(ref => { const items = whole(ref); return { ref, items, kind: items.length === 1 ? items[0].kind : "", text: items.map(i => i.text ?? "").join(" ").toLowerCase(), name: names.get(ref) ?? "" }; });
  /** Which ones are meant. */
  function find(what, all = false) {
    const items = hand.board.items; if (!items.length) return []; if (what === "all") return items; const last = hand.lately.length ? hand.lately : whole(refOf(items.at(-1))); if (what === "it" || what === "them") return last;
    const own = single(what), colored = Object.entries(INK_WORDS).find(([, word]) => new RegExp(`^${word} `).test(own)), bare = colored ? own.slice(colored[1].length + 1) : own, doodle = doodleFor(bare, { whole: true }), fits = ({ items, kind, text, name }) => (!colored || items[0].ink === colored[0]) && (single(name) === bare || !!doodle && doodleFor(name, { whole: true }) === doodle || (KIND[kind] ?? []).includes(bare) || bare.length > 2 && ` ${text} `.includes(` ${bare} `) || /^(?:one|thing)$/.test(bare) && !!colored);
    const hits = things().filter(fits); return (all || /s$/.test(what) && hits.length > 1 && single(what) !== what ? hits : hits.slice(0, 1)).flatMap(({ items }) => items);
  }
  const called = items => { const own = refs(items); if (own.length !== 1) return "them"; const one = names.get(own[0]) ?? (items.length === 1 ? KIND[items[0].kind]?.[0] : ""); return one ? `the ${one}` : "it"; }, It = items => { const word = called(items); return word === "them" ? "They" : word === "it" ? "It" : `The ${word.slice(4)}`; }, are = items => called(items) === "them" || /s$/.test(called(items)) && !/ss$/.test(called(items)) ? "are" : "is";
  const missing = what => hand.board.items.length ? `I see no ${what} on the whiteboard.` : "There is nothing on the whiteboard yet. Tell me what to draw.";
  /** How far to move `own` so that it stands on this side of `frame`. */
  function beside(own, frame, side) { const cx = frame.x + frame.w / 2 - own.x - own.w / 2, cy = frame.y + frame.h / 2 - own.y - own.h / 2; return side === "below" ? [cx, frame.y + frame.h + GAP - own.y] : side === "above" ? [cx, frame.y - GAP - own.h - own.y] : side === "on" ? [cx, frame.y + own.h * .12 - own.h - own.y] : side === "left" ? [frame.x - ROOM - own.w - own.x, cy] : side === "right" ? [frame.x + frame.w + ROOM - own.x, cy] : [cx, cy]; }
  const shift = (items, [dx, dy]) => items.map(i => moved(i, dx, dy));
  /** The same things at another size, around their middle. */
  const scaled = (items, k) => { const b = boundsOfAll(items), to = { x: b.x + b.w * (1 - k) / 2, y: b.y + b.h * (1 - k) / 2, w: b.w * k, h: b.h * k }; return items.map(i => hand.fitted(sized(i, { ...b, w: b.w || 1, h: b.h || 1 }, { ...to, w: to.w || k, h: to.h || k }))); };

  async function drawn(wish) {
    const pen = hand.ink === "chalk" ? "light" : hand.ink, made = [], called = []; let frame = null, near = [];
    if (wish.of) { near = find(wish.of); if (!near.length && wish.of !== "all") return missing(wish.of); frame = near.length ? boundsOfAll(near) : null; }
    for (const thing of wish.things) for (let n = 0; n < thing.n; n++) {
      let own = itemsOf(thing, { mark: hand.fresh(), pen }); const before = made.at(-1);
      if (wish.nest && before) own = scaled(own, Math.min(1, .55 * Math.min(boundsOfAll(before).w / boundsOfAll(own).w, boundsOfAll(before).h / boundsOfAll(own).h))); else if (before) own = shift(own, beside(boundsOfAll(own), boundsOfAll(before), "right"));
      if (wish.text && FORM[thing.shape]) own[0].text = wish.text; made.push(own); called.push(single(thing.name));
    }
    let all = made.flat(); if (frame && wish.side !== "middle") { if (wish.side === "inside") { const b = boundsOfAll(all), k = Math.min(1, .58 * frame.w / b.w, .58 * frame.h / b.h); all = scaled(all, k); } all = shift(all, beside(boundsOfAll(all), frame, wish.side)); } else all = hand.beside(all);
    const shown = await hand.reveal(all, { also: near }); if (!shown.length) return "The board is full. Start a new one.";
    let at = 0; for (const [n, own] of made.entries()) { names.set(refOf(shown[at]), called[n]); at += own.length; }
    const words = wish.things.map(({ n, name, color, near: _ }) => `${n > 1 ? `${n} ` : /^[aeiou]/.test(color ?? name) ? "an " : "a "}${color ? `${color} ` : ""}${n > 1 ? /(?:s|people|men|women)$/.test(name) ? name : `${name}s` : name === "x" ? "X" : single(name)}`);
    return `I drew ${list(words)} on the whiteboard.`;
  }
  /** Put changed things in, all in one step, and keep speaking of them. */
  const change = next => { hand.change(next); return next; };

  /** @returns {Promise<string>} what she says about it */
  return async function told(wish, { clean = false } = {}) {
    // "Delete the dentist reminder" is about no drawing: what is not on the board, and could not be drawn either, is for another tool.
    // "Make the roof red": a drawn house is one thing to the board, so she says what can be done.
    const PART = /^(?:roof|doors?|windows?|chimney|walls?|wheels?|tires?|eyes?|nose|mouth|smile|hair|ears?|tail|whiskers|paws?|legs?|arms?|hands?|feet|head|face|body|wings?|beak|leaf|leaves|trunk|branches|petals?|stem|center|rays?|sails?|flag|handle|lid|top|bottom|left side|right side|inside|outline)$/i;
    if (["ink", "fill", "size", "drop", "move", "thick"].includes(wish.do) && PART.test(wish.what ?? "") && !find(wish.what, wish.all).length) { const whole_ = hand.board.items.length ? called(find("it")) : ""; if (/^the /.test(whole_) && !["the box", "the line", "the text", "the circle"].includes(whole_)) return `${whole_[0].toUpperCase()}${whole_.slice(1)} is one drawing, so I can change all of it, not the ${wish.what} alone. ${wish.do === "ink" ? `Say “make ${whole_} ${wish.color || "blue"}”, or draw over the ${wish.what} with the pen in that color.` : `Say what to do with ${whole_}, or draw over the ${wish.what} with the pen.`}`; }
    for (const named of [wish.what, wish.a, wish.b, wish.of]) if (named && !/^(?:it|them|all)$/.test(named) && !find(named, wish.all).length && !drawnThing(named)) return ""; if (wish.do === "say") return wish.say; await hand.open(); if (clean) hand.clean(); if (wish.do === "draw") return drawn(wish);
    if (wish.do === "look") { hand.look(wish.look); return wish.look === "paper" ? "It is white paper now." : wish.look === "slate" ? "It is a blackboard now." : "It is dark again."; }
    if (wish.do === "tell") { const own = things().reverse().map(({ ref, kind, items }) => kind === "text" ? `“${items[0].text}”` : names.get(ref) ?? (KIND[kind]?.[0] || "drawing")), many = new Map(); for (const name of own) many.set(name, (many.get(name) ?? 0) + 1); const said = [...many].map(([name, n]) => n > 1 ? `${n} ${name}s` : name.startsWith("“") ? name : `${/^[aeiou]/.test(name) ? "an" : "a"} ${name}`); return own.length && said.length <= 12 ? `On the board ${many.size === 1 && own.length === 1 ? "is" : "are"} ${list(said)}.` : describeBoard(hand.board.items); } if (wish.do === "replay") return hand.replay() ? "Watch." : "There is nothing on the whiteboard yet.";
    if (wish.do === "write") {
      if (!wish.words) return "Which name should I write? Say “write Anna”."; const near = wish.of ? find(wish.of) : []; if (wish.of && wish.of !== "all" && !near.length) return missing(wish.of);
      const inside = /^(?:inside|on)$/.test(wish.side) && near.length === 1 && near[0].kind !== "text" && (SHAPES.includes(near[0].kind) || near[0].kind === "note"); if (inside) { change([{ ...near[0], text: wish.words }]); return `I wrote “${wish.words}” in ${called(near)}.`; }
      const frame = near.length ? boundsOfAll(near) : null, item = hand.fitted({ kind: "text", ink: wish.ink ?? "chalk", text: wish.words, size: Math.round(52 * (wish.size ?? 1)), x: 0, y: 0, w: 1, h: 1, seed: 1 }), side = /^(?:inside|on)$/.test(wish.side) ? "below" : wish.side, all = frame && side !== "middle" ? shift([item], beside(boundsOf(item), frame, side)) : hand.beside([item]);
      await hand.reveal(all, { also: near }); return `I wrote “${wish.words}”${near.length && wish.of !== "all" ? ` ${{ below: "under", above: "above", left: "to the left of", right: "next to" }[side] ?? "by"} ${called(near)}` : " on the whiteboard"}.`;
    }
    if (wish.do === "join") {
      const own = things().filter(({ items }) => !isLink(items[0])), a = wish.a ? find(wish.a) : own[1]?.items ?? [], b = wish.b ? find(wish.b) : own[0]?.items ?? []; if (wish.a && !a.length) return missing(wish.a); if (wish.b && !b.length) return missing(wish.b); if (!a.length || !b.length || refOf(a[0]) === refOf(b[0])) return "I need two things to join. Draw another one first.";
      const made = await hand.reveal([{ kind: wish.kind, ink: wish.ink ?? "gold", line: 3.4, x: 0, y: 0, w: 1, h: 1, a: refOf(a[0]), b: refOf(b[0]), seed: 3 }], { also: [...a, ...b] }); return made.length && called(a) === called(b) ? `${wish.kind === "arrow" ? "An arrow" : "A line"} joins them now.` : made.length ? `${wish.kind === "arrow" ? "An arrow" : "A line"} goes from ${called(a)} to ${called(b)} now.` : "The board is full. Start a new one.";
    }
    const own = find(wish.what, wish.all); if (!own.length) return missing(/^(?:it|them|all)$/.test(wish.what) ? "such thing" : wish.what);
    if (wish.do === "ink") { const ink = wish.ink || NEXT[own[0].ink]; change(own.map(i => ({ ...i, ink }))); const word = INK_WORDS[ink]; return wish.near ? `There is no ${wish.color} pen here, so I took ${word}.` : `${It(own)} ${are(own)} ${wish.color && wish.color !== "black" ? wish.color : word} now.`; }
    if (wish.do === "fill") { const can = own.filter(i => SHAPES.includes(i.kind)); if (!can.length && wish.on && own.length === 1 && closed(own[0])) { const [one] = own, ink = wish.ink ?? one.ink, lines = hatched(one); if (wish.ink) change([{ ...one, ink }]); const shown = await hand.reveal(lines.map(points => ({ kind: "pen", look: "marker", ink, size: FILL, g: one.g ?? one.id, points, seed: 2 })), { also: own }); return shown.length ? `${It(own)} is filled${wish.color ? ` with ${wish.color}` : ""} now.` : "The board is full. Start a new one."; } if (!can.length) return wish.ink ? (change(own.map(i => ({ ...i, ink: wish.ink }))), `I can't fill a drawing, so I made its lines ${wish.color}.`) : "I can fill a circle, a box, a triangle or a diamond, but not a drawing."; change(can.map(({ fill: _, ...i }) => ({ ...i, ...(wish.on && { fill: true }), ...(wish.ink && { ink: wish.ink }) }))); return wish.on ? `${It(can)} ${are(can)} filled${wish.color ? ` with ${wish.color}` : ""} now.` : "Only the outline is left."; }
    if (wish.do === "size") { change(scaled(own, wish.by)); hand.show(own); return `${It(own)} ${are(own)} ${wish.by > 1 ? "larger" : "smaller"} now.`; }
    if (wish.do === "thick") { change(own.map(i => i.kind === "pen" ? { ...i, size: Math.max(1.5, Math.min(40, i.size * wish.by)) } : i.kind === "text" ? i : { ...i, line: Math.max(1.2, Math.min(16, (i.line ?? 2.6) * wish.by)) })); return wish.by > 1 ? "The lines are thicker now." : "The lines are thinner now."; }
    if (wish.do === "shape") { const one = own.find(i => holds(i) && SHAPES.includes(i.kind)); if (own.length !== 1 || !one || !FORM[wish.shape]) return `I can only turn a circle, a box, a triangle or a diamond into another shape. Say “draw a ${wish.name}” for a new one.`; const [kind, w, h] = FORM[wish.shape], side = Math.min(one.w, one.h), x = one.x + one.w / 2, y = one.y + one.h / 2; change([{ ...one, kind, w: side * w, h: side * h, x: x - side * w / 2, y: y - side * h / 2 }]); names.set(refOf(one), wish.name); return `It is a ${wish.name} now.`; }
    if (wish.do === "move") {
      const b = boundsOfAll(own), rest = hand.board.items.filter(i => !own.includes(i)); let by;
      if (wish.side) { const near = wish.side === "middle" ? rest : find(wish.of).filter(i => !own.includes(i)); if (!near.length) return wish.side === "middle" ? (hand.show(own), `${It(own)} ${are(own)} in the middle now.`) : missing(wish.of); by = beside(b, boundsOfAll(near), wish.side); const k = wish.side === "inside" ? Math.min(1, .58 * boundsOfAll(near).w / b.w, .58 * boundsOfAll(near).h / b.h) : 1; change(shift(k < 1 ? scaled(own, k) : own, by)); hand.show(hand.board.items); return wish.side === "middle" ? `${It(own)} ${are(own)} in the middle now.` : `${It(own)} ${are(own)} ${{ below: "under", above: "above", left: "to the left of", right: "next to", inside: "inside", on: "on" }[wish.side]} ${called(near)} now.`; }
      const step = Math.max(70, Math.max(b.w, b.h) * .6) * (wish.far ?? 1), [dx, dy] = { up: [0, -step], down: [0, step], left: [-step, 0], right: [step, 0] }[wish.way]; change(shift(own, [dx, dy])); hand.show(hand.board.items); return `I moved ${called(own)} ${/up|down/.test(wish.way) ? wish.way : `to the ${wish.way}`}.`;
    }
    if (wish.do === "twin") { const b = boundsOfAll(own); let all = []; for (let n = 1; n <= wish.n; n++) all.push(...shift(own, [n * (b.w + GAP), 0]).map(i => ({ ...i, id: undefined, ...(i.g && { g: `${i.g.slice(0, 9)}c${n}` }) }))); const name = names.get(refOf(own[0])), made = await hand.reveal(all.map(({ id: _, ...i }) => i), { also: own }); for (const ref of refs(made)) if (name) names.set(ref, name); return made.length ? wish.n > 1 ? `Here are ${wish.n} more.` : "Here is another one." : "The board is full. Start a new one."; }
    if (wish.do === "drop") { const word = called(own); hand.remove(own); return `I took ${word} off. Say “undo” and ${word === "them" ? "they are" : "it is"} back.`; }
    return "";
  };
}
