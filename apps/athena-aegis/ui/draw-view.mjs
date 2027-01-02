/**
 * DRAW-1, DRAW-2: the whiteboard. The owner draws with a pen, a finger or the
 * mouse, and Athena draws on it too, line by line. Every board stays on this device.
 */
import { openPicture, pictureWords } from "./document-source.mjs";
import { SHAPES, TOOLS, boundsOf, boundsOfAll, createBoard, describeBoard, doodleItems, holds, isLink, moved, pullOf, refOf, settle, sized, sketchItems, touches, writes } from "./draw-board.mjs";
import { LOOK_NAMES, createShelf, nameOf } from "./draw-boards.mjs";
import { LOOKS, drawItem, drawTime, fitWords, textBox, textLines, whenPicture, wordsAt } from "./draw-ink.mjs";
import { button, fillLooks, fillStart, fillTools, showBoards, showStyle } from "./draw-panels.mjs";
import { createPainter } from "./draw-paint.mjs";
import { cleanShape } from "./draw-shapes.mjs";
import { doodleFor, readSketch, sketchPrompt } from "./draw-source.mjs";
import { branchItems, branchPrompt, readBranches, startItems } from "./draw-starts.mjs";
import { LOCALE, inLanguage } from "./language.mjs";
import { plainTrouble } from "./trouble.mjs";

const PEN = [3, 5, 10], MARKER = [4, 6, 9], LINE = [1.8, 2.6, 5], TEXT = [22, 30, 46], REST = 480, SIDES = { right: [1, 0], left: [-1, 0], below: [0, 1], above: [0, -1] };
const KEYS = { h: "hand", v: "move", p: "pen", m: "marker", e: "erase", s: "shape", a: "arrow", t: "text", n: "note" }, SHAPE_KEYS = { b: "box", o: "oval", d: "diamond" };
const fromMonday = () => Array.from({ length: 7 }, (_, i) => new Date(2024, 0, i + 1).toLocaleDateString(LOCALE, { weekday: "long" })).map(day => day[0].toUpperCase() + day.slice(1));

export function createDrawing(root, host) {
  const document = root.ownerDocument, ui = Object.fromEntries([...root.querySelectorAll("[data-draw]")].map(node => [node.dataset.draw, node])), painter = createPainter(ui.canvas, ui.ground), { pen } = painter, shelf = createShelf(host.storage), boards = new WeakMap(), fingers = new Map();
  const boardOf = own => { if (!boards.has(own)) boards.set(own, createBoard(own.items)); return boards.get(own); };
  let board = boardOf(shelf.now), tool = "pen", ink = "chalk", weight = 1, shape = "box", form = "arrow", solid = true, eye = { x: 0, y: 0, k: 1 }, live = null, chosen = [], erased = new Set(), drawing = null, writing = null, hover = null, frame = 0, stamp = 0, busy = 0, clip = null, late = 0, rest = 0, held = "", started = false, lately = []; const eyes = new WeakMap();
  const say = (words, tone = "") => { ui.status.textContent = words; ui.status.dataset.tone = tone; }, look = () => shelf.now.look, seed = () => Math.floor(host.random() * 2 ** 30);
  const wide = () => ui.canvas.clientWidth, high = () => ui.canvas.clientHeight, narrow = () => wide() < 760, small = () => wide() < 860;
  const spot = event => { const box = ui.canvas.getBoundingClientRect(); return { x: (event.clientX - box.left - wide() / 2) / eye.k + eye.x, y: (event.clientY - box.top - high() / 2) / eye.k + eye.y }; }, onScreen = (x, y) => ({ x: (x - eye.x) * eye.k + wide() / 2, y: (y - eye.y) * eye.k + high() / 2 });
  const mark = () => ({ night: "#8fe0ff", slate: "#f4dc96", paper: "#0f6f96" })[look()];

  // --- The picture.
  const wake = () => { frame ||= requestAnimationFrame(paint); };
  function paint() {
    frame = 0; if (!root.open) return; let items = board.items, key = `${stamp}|${erased.size}`; const moving = [];
    if (erased.size) items = items.filter(i => !erased.has(i));
    if (drawing) { const parts = items.map(item => [item, drawing.part(item)]); items = parts.filter(([, part]) => part >= 1).map(([item]) => item); key += `|drawn${items.length}`; for (const [item, part] of parts) if (part > 0 && part < 1) moving.push({ item, part }); }
    if (live?.now) { const own = new Map(live.now.map(i => [i.id, i])), was = new Set(live.ids); key += `|${live.serial}`; items = items.filter(i => !was.has(i.id)); for (const i of board.items) if (was.has(i.id)) moving.push(live.shift && live.ids.has(i.id) && !(i.a || i.b) ? { item: i, dx: live.shift.x, dy: live.shift.y } : { item: own.get(i.id) ?? i }); }
    if (writing?.onto) { key += `|w${writing.onto.id}`; items = items.filter(i => i.id !== writing.onto.id); moving.push({ item: { ...writing.onto, text: " " } }); } else if (writing?.ghost) moving.push({ item: writing.ghost }); if (live?.item) moving.push({ item: live.item });
    painter.paint({ items, stamp: key, moving, eye, look: look() }); marks(); place(); if (writing) placeWords(); if (drawing) { drawing.step(); wake(); }
  }
  const corners = b => [["nwse", b.x, b.y], ["nesw", b.x + b.w, b.y], ["nwse", b.x + b.w, b.y + b.h], ["nesw", b.x, b.y + b.h]], frameOf = items => { const b = boundsOfAll(items), pad = 9 / Math.max(.5, eye.k); return b && { x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h: b.h + pad * 2 }; };
  const onlyLink = () => chosen.length === 1 && isLink(chosen[0]) ? chosen[0] : null, joints = l => { const c = pullOf(l); return [["a", l.x, l.y], ["b", l.x + l.w, l.y + l.h], ["bend", (l.x + l.w / 2 + c.x) / 2, (l.y + l.h / 2 + c.y) / 2]]; };
  /** What is picked, what an arrow would hold on to, and the lines things stand along. */
  function marks() {
    const k = eye.k; pen.lineWidth = 1.5 / k; pen.strokeStyle = mark(); pen.setLineDash([]); const dot = (x, y, r = 5) => { pen.beginPath(); pen.arc(x, y, r / k, 0, 7); pen.fillStyle = look() === "paper" ? "#fff" : "#071321"; pen.fill(); pen.stroke(); };
    const target = live?.over ?? hover; if (target) { const f = frameOf(whole(target)); pen.save(); pen.globalAlpha = .75; pen.lineWidth = 2.5 / k; pen.beginPath(); pen.roundRect(f.x, f.y, f.w, f.h, 10 / k); pen.stroke(); pen.restore(); }
    if (live?.area) { const { x, y, w, h } = live.area; pen.fillStyle = `${mark()}1f`; pen.fillRect(x, y, w, h); pen.strokeRect(x, y, w, h); } for (const [x0, y0, x1, y1] of live?.guides ?? []) { pen.save(); pen.strokeStyle = "#ff8f7a"; pen.lineWidth = 1 / k; pen.beginPath(); pen.moveTo(x0, y0); pen.lineTo(x1, y1); pen.stroke(); pen.restore(); }
    if (!chosen.length || writing || drawing) return; const now = live?.now ? live.now.filter(i => chosen.some(c => c.id === i.id)) : chosen, one = onlyLink(); if (one) { for (const [name, x, y] of joints(now[0])) dot(x, y, name === "bend" ? 4 : 6); return; }
    const f = frameOf(now); if (!f) return; pen.setLineDash([]); pen.strokeRect(f.x, f.y, f.w, f.h); if (!live?.shift) for (const [, x, y] of corners(f)) dot(x, y);
  }
  /** The bar over what is picked, and the four places for a next one. */
  function place() {
    const on = chosen.length > 0 && !live && !writing && !drawing && !busy, f = on ? frameOf(chosen) : null; ui.bar.hidden = !on; const joined = on && !small() && (chosen.length === 1 && holds(chosen[0]) && chosen[0].kind !== "photo" || chosen.length > 1 && new Set(chosen.map(refOf)).size === 1); ui.plus.hidden = !joined; if (!f) return;
    const a = onScreen(f.x, f.y), b = onScreen(f.x + f.w, f.y + f.h), w = ui.bar.offsetWidth, h = ui.bar.offsetHeight, room = joined ? 48 : 14, { top, end: under } = free(), end = high() - under, y = a.y - h - room > top ? a.y - h - room : b.y + room + h < end ? b.y + room : top; ui.bar.style.transform = `translate(${Math.round(Math.max(8, Math.min(wide() - w - 8, (a.x + b.x) / 2 - w / 2)))}px,${Math.round(Math.max(top, Math.min(end, y)))}px)`;
    if (joined) for (const node of ui.plus.children) { const [dx, dy] = SIDES[node.dataset.side], r = node.offsetWidth / 2, x0 = (a.x + b.x) / 2 + dx * ((b.x - a.x) / 2 + r + 8) - r, y0 = (a.y + b.y) / 2 + dy * ((b.y - a.y) / 2 + r + 8) - r; node.style.transform = `translate(${x0}px,${y0}px)`; }
  }

  // --- What is on it.
  const whole = item => board.whole([item]), refresh = () => { stamp += 1; draw(); };
  function changed() { shelf.keep(board.items); chosen = board.now(chosen); clearTimeout(late); late = setTimeout(keep, 250); refresh(); }
  function keep() { clearTimeout(late); late = 0; const wrong = shelf.save(); if (wrong) say(wrong === "full" ? "Your boards are full. Save one as a picture and delete it." : "This device is out of room, so the last change is not kept.", "error"); }
  function draw() {
    const some = board.items.length > 0, name = nameOf(shelf.now); ui.undo.disabled = !board.canUndo; ui.redo.disabled = !board.canRedo; ui.clear.disabled = ui.save.disabled = ui.look.disabled = ui.replay.disabled = !some; ui.hint.hidden = some || !!live || !!writing || busy > 0; ui.title.textContent = name || inLanguage("New board"); ui.canvas.setAttribute("aria-label", `Whiteboard. ${describeBoard(board.items)}`); ui.go.textContent = busy ? "Stop" : "Draw it"; root.dataset.look = look(); ui.canvas.dataset.tool = held || tool;
    ui.percent.textContent = `${Math.round(eye.k * 100)}%`; showStyle(ui, { tool, shape, form, solid: chosen.length ? chosen.some(i => i.fill) : solid, ink: (chosen.find(i => i.kind !== "text") ?? chosen[0])?.ink ?? ink, size: weight, look: look(), chosen }); if (chosen.length) fillBar(); wake();
  }
  function choose(items, { deep = false } = {}) { chosen = deep ? items : board.whole(items); draw(); }
  const pick = next => { finish(); tool = next; hover = null; if (next !== "move") chosen = []; if (next === "photo") { ui.file.click(); tool = "move"; } draw(); };
  const put = (...items) => { const made = board.add(...items); if (!made.length) { say("The board is full. Start a new one."); return []; } lately = made; changed(); return made; };
  const alter = change => { const next = chosen.map(change); if (!next.length) return; const words = chosen; board.change(next); chosen = words; changed(); };
  const drop = () => { if (chosen.length) { board.remove(chosen); chosen = []; changed(); } }, twin = () => { chosen = board.copy(chosen); changed(); };

  function fly(to, { quick = false } = {}) { if (quick || !host.motion()) { eye = to; draw(); return; } const from = { ...eye }, start = performance.now(), mine = fly.turn = (fly.turn ?? 0) + 1, go = now => { if (fly.turn !== mine) return; const t = Math.max(0, Math.min(1, (now - start) / 620)), e = t * t * (3 - 2 * t); eye = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, k: from.k * (to.k / from.k) ** e }; if (t < 1 && root.open) { wake(); requestAnimationFrame(go); } else draw(); }; requestAnimationFrame(go); }
  /** What the bar at the top and the tools at the bottom leave free. */
  const free = () => { const own = ui.canvas.getBoundingClientRect(), low = (small() ? ui.fit.closest(".pulse-panel") : ui.style.hidden ? ui.tools : ui.style).getBoundingClientRect(); return { top: ui.name.getBoundingClientRect().bottom - own.top + 12, end: own.bottom - low.top + 16 }; };
  function fit(box, { quick = false, most = 1.4 } = {}) { if (!box) return; const pad = { w: small() ? 36 : 150, ...free() }, k = Math.max(.1, Math.min(most, (wide() - pad.w) / Math.max(60, box.w), (high() - pad.top - pad.end) / Math.max(60, box.h))); fly({ x: box.x + box.w / 2, y: box.y + box.h / 2 + (pad.end - pad.top) / 2 / k, k }, { quick }); }
  function zoom(by, x = wide() / 2, y = high() / 2) { fly.turn = (fly.turn ?? 0) + 1; const k = Math.max(.08, Math.min(8, eye.k * by)), dx = x - wide() / 2, dy = y - high() / 2; eye = { x: eye.x + dx / eye.k - dx / k, y: eye.y + dy / eye.k - dy / k, k }; ui.percent.textContent = `${Math.round(k * 100)}%`; wake(); }

  // --- The owner's hand.
  const pressure = event => event.pointerType === "pen" && event.pressure > 0 ? Math.min(1, event.pressure) : .5, near = (at, x, y, r = 13) => Math.hypot(at.x - x, at.y - y) < r / eye.k;
  /** Something an arrow can hold on to under a point. */
  const hold = (at, not = "") => { const hit = board.items.findLast(i => (holds(i) || i.g && !isLink(i)) && refOf(i) !== not && touches(i, at.x, at.y, 14 / eye.k)); return hit ?? board.items.findLast(i => i.g && refOf(i) !== not && (f => at.x > f.x && at.x < f.x + f.w && at.y > f.y && at.y < f.y + f.h)(boundsOfAll(whole(i)))) ?? null; };
  const lift = (now, more) => { const was = new Map(board.items.map(i => [i.id, i])), next = settle(now); return { ...more, now: next.filter(i => was.get(i.id) !== i), ids: live.ids, serial: live.serial }; };
  function grab(event, at) {
    const one = onlyLink(); if (one) { const joint = joints(one).find(([, x, y]) => near(at, x, y)); if (joint) return { joint: joint[0], from: at, link: one, ids: new Set([one.id]), serial: seed() }; }
    if (chosen.length && !one) { const f = frameOf(chosen), at2 = corners(f).findIndex(([, x, y]) => near(at, x, y)); if (at2 >= 0) return { size: at2, box: boundsOfAll(chosen), from: at, ids: around(chosen), serial: seed() }; }
    const hit = board.under(at.x, at.y, 10 / eye.k); if (!hit) { if (!event.shiftKey) chosen = []; return event.pointerType === "touch" ? { pan: true } : { area: { x: at.x, y: at.y, w: 0, h: 0 }, from: at, had: chosen }; }
    if (event.shiftKey) { const own = whole(hit), in_ = own.every(i => chosen.includes(i)); chosen = in_ ? chosen.filter(i => !own.includes(i)) : board.now([...chosen, ...own]); return null; }
    if (!chosen.includes(hit)) choose([hit]); return { shift: { x: 0, y: 0 }, from: at, ids: around(chosen), serial: seed(), copy: event.altKey };
  }
  /** The things themselves and the arrows that hold on to them. */
  const around = items => { const refs = new Set(items.flatMap(i => [i.id, i.g])), ids = new Set(items.map(i => i.id)); for (const i of board.items) if (i.a && refs.has(i.a) || i.b && refs.has(i.b)) ids.add(i.id); return ids; };
  function down(event) {
    if (event.button > 1) return; event.preventDefault(); panel(""); finish(); fly.turn = (fly.turn ?? 0) + 1; ui.canvas.focus({ preventScroll: true }); try { ui.canvas.setPointerCapture(event.pointerId); } catch { /* A pen that has already gone. */ } fingers.set(event.pointerId, { x: event.clientX, y: event.clientY }); if (fingers.size === 2) { live = null; erased.clear(); clearTimeout(rest); draw(); return; } if (fingers.size > 2) return;
    const at = spot(event), way = event.button === 1 ? "hand" : held || tool; hover = null; if (busy || drawing) drawing?.end();
    if (way === "hand") live = { pan: true }; else if (way === "pen" || way === "marker") live = { item: { kind: "pen", ink, size: (way === "marker" ? MARKER : PEN)[weight], ...(way === "marker" ? { look: "marker" } : {}), seed: seed(), points: [[at.x, at.y, pressure(event)]] } };
    else if (way === "erase") { live = { rub: true }; rub(at); } else if (way === "move") live = grab(event, at); else if (way === "text" || way === "note") live = { put: at }; else if (way === "arrow") { const over = hold(at); live = { from: at, a: over ? refOf(over) : "", over, seed: seed() }; } else live = { from: at, seed: seed() }; draw();
  }
  function rub(at) { for (const item of board.items) if (!erased.has(item) && touches(item, at.x, at.y, 9 / eye.k)) erased.add(item); wake(); }
  /** Edges and middles that fall together while something is moved. */
  function align(box, not) {
    const slack = 6 / eye.k, guides = []; let dx = 0, dy = 0, nx = slack, ny = slack, vx = null, vy = null; const seen = new Set(); for (const i of board.items) { if (not.has(i.id) || isLink(i) || i.kind === "pen" && !i.g || seen.has(refOf(i))) continue; seen.add(refOf(i)); const b = boundsOfAll(whole(i)); if (Math.abs(b.x - box.x) > wide() / eye.k || Math.abs(b.y - box.y) > high() / eye.k) continue;
      for (const p of [0, .5, 1]) for (const q of [0, .5, 1]) { const x = b.x + b.w * q - box.x - box.w * p, y = b.y + b.h * q - box.y - box.h * p; if (Math.abs(x) < nx) { nx = Math.abs(x); dx = x; vx = [b, b.x + b.w * q]; } if (Math.abs(y) < ny) { ny = Math.abs(y); dy = y; vy = [b, b.y + b.h * q]; } } if (seen.size > 400) break; }
    if (vx) guides.push([vx[1], Math.min(vx[0].y, box.y + dy) - 12, vx[1], Math.max(vx[0].y + vx[0].h, box.y + box.h + dy) + 12]); if (vy) guides.push([Math.min(vy[0].x, box.x + dx) - 12, vy[1], Math.max(vy[0].x + vy[0].w, box.x + box.w + dx) + 12, vy[1]]); return { dx, dy, guides };
  }
  function move(event) {
    const was = fingers.get(event.pointerId); if (!was) { over(event); return; } const now = { x: event.clientX, y: event.clientY };
    if (fingers.size === 2) { const [other] = [...fingers].filter(([id]) => id !== event.pointerId).map(([, p]) => p), box = ui.canvas.getBoundingClientRect(), before = Math.hypot(was.x - other.x, was.y - other.y), after = Math.hypot(now.x - other.x, now.y - other.y); eye = { ...eye, x: eye.x - (now.x - was.x) / 2 / eye.k, y: eye.y - (now.y - was.y) / 2 / eye.k }; if (before > 10) zoom(after / before, (now.x + other.x) / 2 - box.left, (now.y + other.y) / 2 - box.top); fingers.set(event.pointerId, now); wake(); return; }
    fingers.set(event.pointerId, now); if (!live) return; const at = spot(event), dx = at.x - (live.from?.x ?? 0), dy = at.y - (live.from?.y ?? 0);
    if (live.pan) eye = { ...eye, x: eye.x - (now.x - was.x) / eye.k, y: eye.y - (now.y - was.y) / eye.k }; else if (live.rub) rub(at);
    else if (live.shift) { if (!live.gone && Math.hypot(dx, dy) * eye.k < 4) return; const box = boundsOfAll(chosen), own = event.ctrlKey ? { dx: 0, dy: 0, guides: [] } : align({ ...box, x: box.x + dx, y: box.y + dy }, live.ids), shift = { x: dx + own.dx, y: dy + own.dy }, ids = new Set(chosen.map(i => i.id)); live = lift(board.items.map(i => ids.has(i.id) ? moved(i, shift.x, shift.y) : i), { shift, from: live.from, copy: live.copy, guides: own.guides, gone: true }); }
    else if (live.size !== undefined) {
      const { box, size } = live, left = size === 0 || size === 3, top = size < 2, free = chosen.length === 1 && [...SHAPES, "note"].includes(chosen[0].kind) !== event.shiftKey; let w = Math.max(16, box.w + (left ? -dx : dx)), h = Math.max(12, box.h + (top ? -dy : dy)); if (!free) { const k = Math.max(.08, Math.max(w / (box.w || 1), h / (box.h || 1))); w = box.w * k; h = box.h * k; }
      const to = { x: left ? box.x + box.w - w : box.x, y: top ? box.y + box.h - h : box.y, w, h }, ids = new Set(chosen.map(i => i.id)); live = lift(board.items.map(i => ids.has(i.id) ? sized(i, box, to) : i), { size, box, from: live.from });
    } else if (live.joint) {
      const l = live.link; let next; if (live.joint === "bend") { const long = l.w ** 2 + l.h ** 2 || 1, mx = at.x - l.x - l.w / 2, my = at.y - l.y - l.h / 2, bend = Math.max(-1, Math.min(1, (mx * l.h - my * l.w) / long * 2)); next = { ...l, bend: Math.abs(bend) < .04 ? 0 : bend }; } else { const other = live.joint === "a" ? l.b : l.a, hit = hold(at, other ?? ""); next = { ...l }; delete next[live.joint]; if (live.joint === "a") { next.x = at.x; next.y = at.y; next.w = l.x + l.w - at.x; next.h = l.y + l.h - at.y; } else { next.w = at.x - l.x; next.h = at.y - l.y; } if (hit) next[live.joint] = refOf(hit); live.over = hit; }
      live = lift(board.items.map(i => i.id === l.id ? next : i), { joint: live.joint, link: l, over: live.over, from: live.from });
    } else if (live.area) { live.area = { x: Math.min(at.x, live.from.x), y: Math.min(at.y, live.from.y), w: Math.abs(dx), h: Math.abs(dy) }; const f = live.area; chosen = board.now([...live.had, ...board.whole(board.within(f))]); }
    else if (live.item?.kind === "pen") {
      for (const e of event.getCoalescedEvents?.().length ? event.getCoalescedEvents() : [event]) { const p = spot(e), last = live.item.points.at(-1); if (Math.hypot(p.x - last[0], p.y - last[1]) > .8 / eye.k) live.item.points.push([p.x, p.y, pressure(e)]); } live.item = { ...live.item };
      if (event.shiftKey || live.item.look === "marker") { const [a] = live.item.points; if (event.shiftKey) live.item.points = [a, [at.x, at.y, .5]]; } else { clearTimeout(rest); rest = setTimeout(settleStroke, REST); }
    } else if (live.from && !live.clean) {
      const link = live.seed && tool === "arrow"; if (link) { const hit = hold(at, live.a); live.over = hit; const raw = { kind: form, ink, line: LINE[weight], x: live.from.x, y: live.from.y, w: dx, h: dy, seed: live.seed, id: "live", ...(live.a ? { a: live.a } : {}), ...(hit ? { b: refOf(hit) } : {}) }; live.item = live.a || hit ? settle([...board.items, raw]).at(-1) : raw; if (event.shiftKey && !hit) { const turn = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * Math.PI / 12, long = Math.hypot(dx, dy); live.item = { ...live.item, w: Math.cos(turn) * long, h: Math.sin(turn) * long }; } }
      else { let w = dx, h = dy; if (event.shiftKey) { const side = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w) * side; h = Math.sign(h) * side; } live.item = { kind: shape, ink, line: LINE[weight], ...(solid ? { fill: true } : {}), x: live.from.x, y: live.from.y, w, h, seed: live.seed }; }
    } wake();
  }
  /** The pen rests at the end of a stroke: the shape it was meant to be. */
  function settleStroke() { const own = live?.item; if (own?.kind !== "pen" || own.look) return; const clean = cleanShape(own.points.map(p => [p[0], p[1]])); if (!clean) return; const line = LINE[weight] * (own.size > 8 ? 1.3 : 1); live = { item: { ink: own.ink, seed: own.seed, line, ...clean }, clean: true }; wake(); }
  /** With nothing pressed: what is under the pointer. */
  function over(event) {
    if (event.pointerType === "touch" || drawing || writing) return; const at = spot(event), way = held || tool; let hand = "", target = null; if (way === "arrow") target = hold(at); else if (way === "move") { const one = onlyLink(), corner = chosen.length && !one ? corners(frameOf(chosen)).find(([, x, y]) => near(at, x, y)) : null; if (one && joints(one).some(([, x, y]) => near(at, x, y))) hand = "end"; else if (corner) hand = corner[0]; else if (board.under(at.x, at.y, 10 / eye.k)) hand = "on"; } ui.canvas.dataset.hand = hand; if (target !== hover) { hover = target; wake(); }
  }
  function up(event) {
    clearTimeout(rest); if (!fingers.delete(event.pointerId)) return; const own = live, at = spot(event); live = null; if (!own || event.type === "pointercancel") { erased.clear(); draw(); return; }
    if (own.rub) { board.remove([...erased]); erased.clear(); changed(); return; }
    if (own.now?.length) { if (own.copy && own.shift) { chosen = board.copy(chosen, own.shift.x, own.shift.y); changed(); } else { board.change(own.now); changed(); } return; }
    if (own.put) { write(tool === "note" ? { kind: "note", x: own.put.x - 100, y: own.put.y - 75, w: 200, h: 150, ink: ink === "chalk" ? "gold" : ink } : { kind: "text", x: own.put.x, y: own.put.y - TEXT[weight] * .6, size: TEXT[weight], ink }); return; }
    if (own.item?.kind === "pen") { put(own.item); return; }
    if (own.item) {
      const { w, h, id: _id, ...rest_ } = own.item, link = isLink(own.item), b = boundsOf(own.item), flat = own.item.kind !== "triangle"; if (Math.hypot(w, h) * eye.k > 8) { const [made] = put(link || !flat ? { ...rest_, w, h } : { ...rest_, ...b }); if (made && !own.clean) { tool = "move"; choose([made], { deep: true }); if (!link) write(made); } }
      draw(); return;
    }
    if (tool === "shape" && own.from) { const [made] = put({ kind: shape, ink, line: LINE[weight], ...(solid ? { fill: true } : {}), x: at.x - 100, y: at.y - 50, w: 200, h: 100, seed: own.seed }); if (made) { tool = "move"; choose([made], { deep: true }); write(made); } return; } draw();
  }

  // --- Words, typed where they will stand. `onto` is a thing on the board, else the things to be.
  function write(what, { more = [] } = {}) {
    finish(); const onto = board.items.includes(what) ? what : null; writing = { onto, item: { seed: seed(), ...what }, more, ghost: !onto && what.kind === "note" ? { seed: 3, ...what, text: " " } : null }; ui.words.value = onto?.text ?? ""; ui.words.hidden = false; ui.words.dataset.on = what.kind; draw(); placeWords(); ui.words.focus({ preventScroll: true });
  }
  function placeWords() {
    const { item } = writing, area = ui.words, k = eye.k, text = area.value; let x, y, w, size; if (item.kind === "text") { const own = textBox(pen, text || " ", item.size); size = item.size; x = item.x; y = item.y; w = Math.max(size * 2.5, own.w + size * .4); }
    else if (isLink(item)) { size = item.size ?? 23; const c = pullOf(item); w = 220; x = (item.x + item.w / 2 + c.x) / 2 - w / 2; y = (item.y + item.h / 2 + c.y) / 2; } else { const own = fitWords(pen, { ...item, w: Math.abs(item.w) }, text || " "); size = own.size; w = own.inner + 4; x = item.x + item.w / 2 - w / 2; y = wordsAt(item); }
    area.style.width = `${w * k}px`; area.style.fontSize = `calc(${size * k}px/var(--words,1))`; area.style.height = "0"; const tall = Math.max(size * 1.05 * k, area.scrollHeight), at = onScreen(x, y); area.style.height = `${tall}px`; area.style.left = `${at.x}px`; area.style.top = `${item.kind === "text" ? at.y + size * .075 * k : at.y - tall / 2}px`; area.style.setProperty("--ink", item.kind === "note" ? "#13212e" : LOOKS[look()].inks[item.kind === "text" || isLink(item) ? item.ink : "chalk"]);
  }
  function finish(keepIt = true) {
    if (!writing) return null; const { onto, item, more } = writing, text = ui.words.value.replace(/\s+$/, ""); writing = null; ui.words.hidden = true; let made = null;
    if (keepIt && onto) { const now = board.items.find(i => i.id === onto.id); if (now && text !== (now.text ?? "")) { made = board.swap(now, { ...now, text, ...(now.kind === "text" && text ? textBox(pen, text, now.size ?? 30) : {}) }); chosen = made ? [made] : []; changed(); } else made = now ?? null; }
    else if (keepIt && text) { [made] = put({ ...item, text, ...(item.kind === "text" ? textBox(pen, text, item.size) : {}) }, ...more); if (made) { tool = "move"; choose([made], { deep: true }); } } draw(); return made ?? null;
  }
  /** Another one like it beside it, joined by a line, ready for its words. */
  function follow(items, side = "right") {
    const one = items.length === 1 ? items[0] : null, from = one ?? items[0], [dx, dy] = SIDES[side], b = boundsOfAll(items), kind = one && !["photo", "pen"].includes(one.kind) ? one.kind : "box", own = one?.kind === "text" ? { w: 150, h: b.h } : one ? { w: b.w, h: b.h } : { w: 180, h: 74 }, away = 84, taken = board.items.filter(i => !isLink(i) && !items.includes(i)).map(boundsOf);
    let at = null; for (let n = 0; n < 24 && !at; n++) { const along = Math.ceil(n / 2) * (n % 2 ? 1 : -1), x = b.x + b.w / 2 + dx * (b.w / 2 + away + own.w / 2) + (dx ? 0 : along * (own.w + 26)) - own.w / 2, y = b.y + b.h / 2 + dy * (b.h / 2 + away + own.h / 2) + (dy ? 0 : along * (own.h + 26)) - own.h / 2; if (!taken.some(t => x < t.x + t.w + 10 && x + own.w > t.x - 10 && y < t.y + t.h + 10 && y + own.h > t.y - 10)) at = { x, y }; } at ??= { x: b.x + b.w + away, y: b.y };
    const id = board.fresh(), item = { kind, ink: from.ink, id, seed: seed() % 1000, ...own, ...at, ...(one?.size ? { size: one.size } : {}), ...(one?.line ? { line: one.line } : {}), ...(one?.fill || !one ? { fill: true } : {}) }, link = { kind: form, ink: from.ink, line: 2.6, x: 0, y: 0, w: 1, h: 1, a: refOf(from), b: id, seed: seed() % 1000 };
    if (["text", "note"].includes(kind)) { write(item, { more: [link] }); reach(item); } else { const [made] = put(item, link); if (made) { choose([made], { deep: true }); write(made); reach(made); } }
  }
  /** Bring a thing into sight, if it is not. */
  function reach(item) { const b = boundsOf(item), a = onScreen(b.x, b.y), c = onScreen(b.x + b.w, b.y + b.h), side = 60, top = free().top + 60, end = high() - free().end - 10, dx = a.x < side ? a.x - side : c.x > wide() - side ? c.x - wide() + side : 0, dy = a.y < top ? a.y - top : c.y > end ? c.y - end : 0; if (dx || dy) fly({ ...eye, x: eye.x + dx / eye.k, y: eye.y + dy / eye.k }); }

  // --- Her hand.
  /** Show things one after another, as if drawn. Resolves when the last is there. */
  function play(good, { most = 14000, wait = 500 } = {}) {
    if (!host.motion() || !good.length) return Promise.resolve(); const total = good.reduce((sum, i) => sum + drawTime(i), 0), pace = Math.min(1, most / total), ends = new Map(); let sum = wait; for (const item of good) { const time = drawTime(item) * pace; ends.set(item.id, [sum, time]); sum += time; }
    return new Promise(done => { const start = performance.now(); drawing?.end(); drawing = { part: item => { const own = ends.get(item.id); return own ? Math.max(0, Math.min(1, (performance.now() - start - own[0]) / own[1])) : 1; }, step() { if (performance.now() - start > sum) this.end(); }, end() { drawing = null; refresh(); done(); } }; wake(); });
  }
  function reveal(items, { also = [], wait, most, tell } = {}) { const good = put(...items); tell?.(good); if (!good.length) return Promise.resolve(); chosen = []; const all = boundsOfAll(board.items); draw(); fit(also.length && all.w * .72 < wide() - 150 && all.h * .72 < high() - free().top - free().end ? all : boundsOfAll([...good, ...also])); return play(good, { wait, most }); }
  /** Where new things go: the middle of an empty board, else beside the rest. */
  function beside(items) { const own = boundsOfAll(settle(items)), all = boundsOfAll(board.items), dx = all ? all.x + all.w + 160 - own.x : -own.x - own.w / 2, dy = all ? all.y + all.h / 2 - own.y - own.h / 2 : -own.y - own.h / 2; return items.map(i => moved(i, dx, dy)); }
  /** Words planned by their number of letters, now by their real width around the same middle. */
  const exact = i => { if (i.kind !== "text") return i; const b = textBox(pen, i.text, i.size); return { ...i, x: i.x + i.w / 2 - b.w / 2, w: b.w, h: b.h }; };
  const exactly = i => i.kind === "text" ? { ...i, ...(b => ({ x: i.x + i.w / 2 - b.w / 2, y: i.y + i.h / 2 - b.h / 2, w: b.w, h: b.h }))(textBox(pen, i.text, i.size)) } : i;
  const fresh = () => board.fresh("s"), stopped = "I stopped drawing.";
  /** One piece of her work at a time; `work(on)` gives back her words, `on()` says whether to go on. */
  async function work(fn) { const mine = ++busy; chosen = []; panel(""); draw(); try { return await fn(() => busy === mine && root.open); } catch (error) { const words = plainTrouble(error); say(words, "error"); return words; } finally { if (busy === mine) busy = 0; draw(); } }
  async function sketch(about) {
    const wish = about.trim(); if (!wish) return "Tell me what to draw."; if (busy) return "I am still drawing."; finish(); ui.field.value = wish; const one = doodleFor(wish, { whole: true });
    return work(async on => {
      if (one) { say(""); void host.speak(`Here is ${/^(?:an?|the|my|some) /i.test(wish) ? wish.replace(/^my /i, "your ") : `my ${wish}`}.`); await reveal(beside(doodleItems(one, { x: 0, y: 0 }, { mark: fresh(), ink: ink === "chalk" ? "light" : ink }))); return `I drew ${wish.replace(/^my /i, "your ")} on the whiteboard.`; }
      if (!host.modelReady()) { const words = "I can sketch ideas as soon as I am awake. I can already draw single things, such as a cat or a house."; say(words); return words; }
      say("Thinking about how to draw it…"); let plan = readSketch(await host.ask(sketchPrompt(wish)), wish); if (!on()) return stopped; plan ??= readSketch(await host.ask(sketchPrompt(wish)), wish); if (!on()) return stopped; if (!plan) { const words = "I could not turn that into a sketch. Try saying it in other words."; say(words); return words; }
      say(""); void host.speak(plan.title ? `Here is ${plan.title}.` : "Here is my sketch."); await reveal(beside(sketchItems(plan, { x: 0, y: 0 }, { tall: narrow(), mark: fresh() }).map(exact))); return `I sketched ${plan.title ? `“${plan.title}”` : wish} on the whiteboard: ${plan.parts.slice(plan.kind === "parts" ? 1 : 0).map(p => p.note ? `${p.name} (${p.note})` : p.name).join(", ")}.`;
    });
  }
  /** Four more ideas around a thought, from her model. */
  function grow() {
    const own = chosen, item = own.find(i => i.text); if (!item || busy) return; const thought = own.filter(i => i.text).map(i => i.text).join(", "); if (!host.modelReady()) { say("I can think of ideas as soon as I am awake."); return; }
    void work(async on => { say("Thinking of more…"); const known = board.items.filter(i => i.text).map(i => i.text), ideas = readBranches(await host.ask(branchPrompt(thought, nameOf(shelf.now))), known); if (!on()) return stopped; if (!ideas.length) { say("Nothing good came to me. Try it again, or in other words."); return ""; } say(""); const [now] = board.now([item]); if (now) await reveal(branchItems(ideas.slice(0, 4), now, board.items, { mark: fresh() }), { also: board.whole([now]), wait: 250 }); return ""; });
  }
  function stop() { if (!busy && !drawing) return; busy = 0; host.stopAsking(); host.hush(); drawing?.end(); say(""); draw(); }
  function start(id) { finish(); const items = startItems(id, { t: inLanguage, days: fromMonday(), mark: fresh() }).map(exact); if (!items.length) return; const now = beside(items); pick("move"); void reveal(now, { wait: 120, most: 3600 }); }

  // --- Pictures on the board.
  async function shrink(file) { const own = await openPicture(file), k = Math.min(1, 900 / Math.max(own.width, own.height)), sheet = document.createElement("canvas"); let w = Math.max(1, Math.round(own.width * k)), h = Math.max(1, Math.round(own.height * k)), data = ""; for (const quality of [.84, .72, .6, .5, .4]) { sheet.width = w; sheet.height = h; sheet.getContext("2d").drawImage(own, 0, 0, w, h); data = sheet.toDataURL("image/webp", quality); if (data.length < 170_000) break; w = Math.round(w * .84); h = Math.round(h * .84); } own.close(); const side = 360 / Math.max(w, h); return { data, w: w * side, h: h * side }; }
  async function addPictures(files, at = { x: eye.x, y: eye.y }) { const good = [...files].filter(f => /^image\//.test(f.type) || /\.hei[cf]$/i.test(f.name)).slice(0, 8); if (!good.length) { if (files.length) say("Only pictures can go on the board, such as a JPG or a PNG.", "error"); return; } try { const made = []; let x = at.x; for (const file of good) { const own = await shrink(file); made.push({ kind: "photo", ink: "chalk", seed: 1, data: own.data, w: own.w, h: own.h, x: good.length > 1 ? x : at.x - own.w / 2, y: at.y - own.h / 2 }); x += own.w + 24; } const all = put(...made); tool = "move"; choose(all, { deep: true }); } catch (error) { say(pictureWords(error), "error"); } }

  // --- As a picture.
  function picture({ way = look(), most = 2600 } = {}) {
    const b = boundsOfAll(board.items), pad = 56, k = Math.min(2, most / (Math.max(b.w, b.h) + pad * 2)), sheet = document.createElement("canvas"); sheet.width = Math.ceil((b.w + pad * 2) * k); sheet.height = Math.ceil((b.h + pad * 2) * k); const on = sheet.getContext("2d"), [core, edge] = { night: ["#12304c", "#071321"], slate: ["#31443f", "#1a2622"], paper: ["#ffffff", "#ffffff"] }[way], deep = on.createRadialGradient(sheet.width / 2, sheet.height * .4, 0, sheet.width / 2, sheet.height * .4, Math.max(sheet.width, sheet.height) * .75); deep.addColorStop(0, core); deep.addColorStop(1, edge); on.fillStyle = deep; on.fillRect(0, 0, sheet.width, sheet.height);
    const draw = more => { on.setTransform(k, 0, 0, k, (pad - b.x) * k, (pad - b.y) * k); for (const item of board.items) drawItem(on, item, { look: way, ...more }); }; if (LOOKS[way].glow) { on.filter = `blur(${7 * k}px)`; const glow = document.createElement("canvas"); glow.width = sheet.width; glow.height = sheet.height; const g = glow.getContext("2d"); g.setTransform(k, 0, 0, k, (pad - b.x) * k, (pad - b.y) * k); for (const item of board.items) drawItem(g, item, { look: way, light: true }); on.setTransform(1, 0, 0, 1, 0, 0); on.globalAlpha = .8; on.drawImage(glow, 0, 0); on.globalAlpha = 1; on.filter = "none"; } draw(); return sheet;
  }
  async function save() { if (!board.items.length) return; panel(""); try { const sheet = picture(), blob = await new Promise(done => sheet.toBlob(done, "image/png")), name = (nameOf(shelf.now) || "whiteboard").replace(/[^\p{L}\p{N} -]/gu, "").trim().slice(0, 40) || "whiteboard", saved = await host.save(`${name}.png`, new Uint8Array(await blob.arrayBuffer())); if (saved) say("Saved as a picture."); } catch (error) { say(plainTrouble(error), "error"); } }
  function show() { if (!board.items.length) return "There is nothing on the whiteboard yet."; finish(); const refusal = host.look(picture({ way: "paper", most: 1400 })); if (refusal) { say(refusal); return refusal; } root.close(); host.draft(inLanguage("What do you see on my whiteboard?")); return ""; }
  function clear() { finish(); panel(""); const had = board.items.length; chosen = []; board.clear(); changed(); if (had) say("Cleared. Undo brings it back."); return had ? "The whiteboard is clear. Undo brings it back." : "The whiteboard is empty already."; }

  // --- Several boards.
  function panel(name) { for (const [key, by] of [["shelf", "name"], ["menu", "more"]]) { const on = key === name; ui[key].hidden = !on; ui[by].setAttribute("aria-expanded", String(on)); } if (name === "shelf") listBoards(); if (name === "menu") drawLooks(look()); }
  const listBoards = () => { ui.fresh.disabled = !board.items.length && !shelf.now.name; showBoards(ui, shelf, { open: id => turn(() => shelf.open(id)), rename(id, name) { shelf.rename(id, name); keep(); listBoards(); draw(); }, remove(id) { stop(); const open = shelf.now.id === id; if (open) turn(() => shelf.remove(id), { stay: true }); else shelf.remove(id); keep(); listBoards(); } }); };
  /** Another board on the table. */
  function turn(next, { stay = false } = {}) { finish(); stop(); eyes.set(shelf.now, eye); next(); board = boardOf(shelf.now); chosen = []; hover = null; live = null; erased.clear(); if (!stay) panel(""); keep(); fly.turn = (fly.turn ?? 0) + 1; const had = eyes.get(shelf.now); if (had) eye = had; else if (board.items.length) fit(boundsOfAll(board.items), { quick: true }); else eye = { x: 0, y: 0, k: 1 }; say(""); refresh(); }
  function newBoard() { if (shelf.full && board.items.length) { say("Sixty boards are the most. Delete one first."); return; } turn(() => shelf.fresh()); pick("pen"); }

  // --- Its buttons.
  fillTools(ui, TOOLS, SHAPES, { pick, shape(name) { shape = name; draw(); }, form(name) { form = name; draw(); }, fill() { solid = chosen.length ? !chosen.some(i => i.fill) : !solid; alter(i => SHAPES.includes(i.kind) ? { ...i, fill: solid } : i); draw(); }, ink(name) { ink = name; alter(i => ({ ...i, ink })); draw(); }, size(n) { weight = n; alter(i => i.kind === "pen" ? { ...i, size: (i.look === "marker" ? MARKER : PEN)[n] } : i.kind === "text" ? { ...i, size: TEXT[n], ...textBox(pen, i.text, TEXT[n]) } : ["note", "photo"].includes(i.kind) ? i : { ...i, line: LINE[n] }); draw(); } });
  const drawLooks = fillLooks(ui, LOOK_NAMES, name => { shelf.look(name); keep(); drawLooks(name); refresh(); }), drawStart = fillStart(ui, { sketch: words => void sketch(inLanguage(words)), start, days: fromMonday() });
  const act = { ideas: ["More ideas", grow], write: ["Write on it", () => { const one = chosen.find(writes); if (one) write(one); }], copy: ["Copy beside it", twin], front: ["To the front", () => { board.lift(chosen); changed(); }], back: ["To the back", () => { board.lift(chosen, false); changed(); }], gone: ["Delete", drop] };
  for (const [name, [words, press]] of Object.entries(act)) ui.bar.append(button(document, { words, sign: name, label: name === "ideas", press: () => { press(); ui.canvas.focus({ preventScroll: true }); }, data: { act: name } })); for (const side of Object.keys(SIDES)) ui.plus.append(button(document, { words: "Add another one here", sign: "plus", press: () => follow(chosen, side), data: { side } }));
  function fillBar() { const on = name => ui.bar.querySelector(`[data-act=${name}]`); on("ideas").hidden = !chosen.some(i => i.text) || new Set(chosen.map(refOf)).size > 1; on("write").hidden = chosen.length !== 1 || !writes(chosen[0]); }

  ui.canvas.addEventListener("pointerdown", down); ui.canvas.addEventListener("pointermove", move); for (const end of ["pointerup", "pointercancel"]) ui.canvas.addEventListener(end, up); ui.canvas.addEventListener("pointerleave", () => { if (hover) { hover = null; wake(); } });
  ui.canvas.addEventListener("dblclick", event => { const at = spot(event), hit = board.under(at.x, at.y, 8 / eye.k); if (tool !== "move") return; if (hit && writes(hit)) { choose([hit], { deep: true }); write(hit); } else if (!hit) write({ kind: "text", x: at.x, y: at.y - TEXT[weight] * .6, size: TEXT[weight], ink }); else choose([hit], { deep: true }); });
  ui.canvas.addEventListener("wheel", event => { event.preventDefault(); fly.turn = (fly.turn ?? 0) + 1; if (event.ctrlKey || event.metaKey || Math.abs(event.deltaY) >= 100 && !event.deltaX && !event.shiftKey) { const box = ui.canvas.getBoundingClientRect(); zoom(Math.exp(-Math.max(-120, Math.min(120, event.deltaY)) * .0022), event.clientX - box.left, event.clientY - box.top); } else { eye = { ...eye, x: eye.x + (event.shiftKey ? event.deltaY : event.deltaX) / eye.k, y: eye.y + (event.shiftKey ? 0 : event.deltaY) / eye.k }; wake(); } }, { passive: false });
  ui.canvas.addEventListener("dragover", event => { if ([...event.dataTransfer?.types ?? []].includes("Files")) { event.preventDefault(); event.stopPropagation(); } }); ui.canvas.addEventListener("drop", event => { if (!event.dataTransfer?.files.length) return; event.preventDefault(); event.stopPropagation(); void addPictures(event.dataTransfer.files, spot(event)); }); ui.file.addEventListener("change", () => { void addPictures(ui.file.files); ui.file.value = ""; });
  ui.words.addEventListener("input", () => { placeWords(); wake(); }); ui.words.addEventListener("blur", () => finish());
  ui.words.addEventListener("keydown", event => { event.stopPropagation(); if (event.isComposing) return; if (event.key === "Escape") { event.preventDefault(); finish(false); ui.canvas.focus(); } else if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); finish(); ui.canvas.focus(); } else if (event.key === "Tab") { event.preventDefault(); const made = finish(); if (made && !isLink(made)) follow(board.whole([made]), event.shiftKey ? "below" : "right"); else ui.canvas.focus(); } });
  ui.canvas.addEventListener("copy", event => { if (!chosen.length) return; event.preventDefault(); event.stopPropagation(); clip = { items: chosen, words: chosen.filter(i => i.text).map(i => i.text).join("\n") || inLanguage("Whiteboard") }; event.clipboardData.setData("text/plain", clip.words); });
  ui.canvas.addEventListener("cut", event => { if (!chosen.length) return; event.preventDefault(); event.stopPropagation(); clip = { items: chosen, words: chosen.filter(i => i.text).map(i => i.text).join("\n") || inLanguage("Whiteboard") }; event.clipboardData.setData("text/plain", clip.words); drop(); });
  ui.canvas.addEventListener("paste", event => {
    event.preventDefault(); event.stopPropagation(); const files = [...event.clipboardData.files], text = event.clipboardData.getData("text/plain").replace(/\r/g, "").trim(); if (files.some(f => /^image\//.test(f.type))) { void addPictures(files); return; } if (clip && text === clip.words.replace(/\r/g, "").trim()) { const b = boundsOfAll(clip.items), here = b.x + b.w > eye.x - wide() / 2 / eye.k && b.x < eye.x + wide() / 2 / eye.k; tool = "move"; chosen = here ? board.copy(clip.items) : board.copy(clip.items, eye.x - b.x - b.w / 2, eye.y - b.y - b.h / 2); clip = { ...clip, items: chosen }; changed(); return; }
    if (text) { const words = textLines(pen, text.slice(0, 600), 30, 460), size = textBox(pen, words, 30), [made] = put({ kind: "text", ink, text: words, size: 30, x: eye.x - size.w / 2, y: eye.y - size.h / 2, ...size, seed: 1 }); if (made) { tool = "move"; choose([made], { deep: true }); } }
  });
  ui.canvas.addEventListener("keydown", event => {
    const key = event.key.toLowerCase(), far = event.shiftKey ? 40 : 8, way = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key];
    if (event.ctrlKey || event.metaKey) { const does = { z: () => { if (event.shiftKey) board.redo(); else board.undo(); changed(); }, y() { board.redo(); changed(); }, a() { tool = "move"; choose(board.items); }, d: twin }[key]; if (does) { event.preventDefault(); does(); } return; } if (event.altKey) return;
    if (way) { event.preventDefault(); if (chosen.length) alter(i => moved(i, way[0] * far, way[1] * far)); else { eye = { ...eye, x: eye.x + way[0] * 60 / eye.k, y: eye.y + way[1] * 60 / eye.k }; wake(); } } else if (["delete", "backspace"].includes(key)) { event.preventDefault(); drop(); } else if (key === "+" || key === "=") zoom(1.25); else if (key === "-") zoom(.8); else if (key === "escape") { if (chosen.length || !ui.shelf.hidden || !ui.menu.hidden || busy) { event.preventDefault(); if (busy) stop(); panel(""); chosen = []; draw(); } }
    else if (key === " ") { event.preventDefault(); if (!held) { held = "hand"; draw(); } } else if (key === "tab" && !event.shiftKey && chosen.length && new Set(chosen.map(refOf)).size === 1 && !onlyLink()) { event.preventDefault(); follow(chosen); }
    else if (key === "enter" && tool === "move" && board.items.length) { event.preventDefault(); if (chosen.length === 1 && writes(chosen[0]) && !event.shiftKey) { write(chosen[0]); return; } const at = board.items.indexOf(chosen.at(-1)), next = board.items[(at + 1) % board.items.length]; choose([next], { deep: true }); say(next.text ? `Picked “${next.text.slice(0, 60)}”.` : `Picked thing ${board.items.indexOf(next) + 1}.`); }
    else if (SHAPE_KEYS[key]) { shape = SHAPE_KEYS[key]; pick("shape"); } else if (key === "l") { form = "line"; pick("arrow"); } else if (KEYS[key]) { if (key === "a") form = "arrow"; pick(KEYS[key]); event.preventDefault(); }
  }); ui.canvas.addEventListener("keyup", event => { if (event.key === " " && held) { held = ""; draw(); } }); ui.canvas.addEventListener("blur", () => { if (held) { held = ""; draw(); } });
  ui.form.addEventListener("submit", event => { event.preventDefault(); if (busy) { stop(); return; } finish(); void sketch(ui.field.value); }); ui.undo.addEventListener("click", () => { finish(); board.undo(); changed(); }); ui.redo.addEventListener("click", () => { finish(); board.redo(); changed(); });
  ui.fit.addEventListener("click", () => board.items.length ? fit(boundsOfAll(board.items)) : fly({ x: 0, y: 0, k: 1 })); ui.percent.addEventListener("click", () => fly({ ...eye, k: 1 })); ui.in.addEventListener("click", () => fly({ ...eye, k: Math.min(8, eye.k * 1.3) })); ui.out.addEventListener("click", () => fly({ ...eye, k: Math.max(.08, eye.k / 1.3) }));
  ui.clear.addEventListener("click", clear); ui.save.addEventListener("click", () => void save()); ui.look.addEventListener("click", show); ui.close.addEventListener("click", () => root.close()); ui.fresh.addEventListener("click", newBoard); ui.name.addEventListener("click", () => panel(ui.shelf.hidden ? "shelf" : "")); ui.more.addEventListener("click", () => panel(ui.menu.hidden ? "menu" : ""));
  ui.replay.addEventListener("click", () => { panel(""); finish(); chosen = []; if (!host.motion()) { say("Turn motion on in Settings to watch it."); return; } fit(boundsOfAll(board.items)); void play(board.items, { most: 22000 }); });
  for (const side of [ui.shelf, ui.menu]) side.addEventListener("keydown", event => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); const by = side === ui.shelf ? ui.name : ui.more; panel(""); by.focus(); } });
  // Escape shuts an open list first, wherever the focus is, and the whiteboard only after that.
  root.addEventListener("cancel", event => { const by = !ui.shelf.hidden ? ui.name : !ui.menu.hidden ? ui.more : null; if (by) { event.preventDefault(); panel(""); by.focus(); } });
  root.addEventListener("close", () => { finish(); stop(); live = null; hover = null; erased.clear(); fingers.clear(); panel(""); if (late) keep(); }); globalThis.addEventListener?.("pagehide", () => { if (late) keep(); }); new ResizeObserver(wake).observe(ui.canvas); whenPicture(() => { if (root.open) refresh(); });

  /** A note with the owner's words, set down beside the rest. */
  function note(words) { const wish = words.trim().slice(0, 300), all = boundsOfAll(board.items), spot_ = all ? { x: all.x + all.w + 40, y: all.y } : { x: -100, y: -75 }, [made] = put({ kind: "note", ink: "gold", ...spot_, w: 200, h: 150, text: wish[0].toUpperCase() + wish.slice(1), seed: seed() % 1000 }); if (made) { tool = "move"; choose([made]); fit(boundsOfAll(board.items), { most: 1 }); } return `I put a note on the whiteboard: “${wish}”.`; }
  /** Opens the board. Returns the words that stay in the conversation. */
  async function open({ action = "open", about = "" } = {}) {
    if (action === "look") { const refusal = show(); return refusal || "I have your whiteboard in front of me. Send the question, or ask your own."; }
    if (!root.open) root.showModal(); say(""); draw(); await document.fonts?.load("600 28px Caveat").catch(() => {}); if (!started) { started = true; if (board.items.length) fit(boundsOfAll(board.items), { quick: true }); drawStart(); } refresh();
    if (action === "clear") return clear(); if (action === "sketch") return sketch(about); if (action === "note") return note(about); if (action === "new") { if (board.items.length) newBoard(); return "Here is a new whiteboard. The others are kept."; }
    if (action === "start") { if (board.items.length) newBoard(); start(about); return "The board is ready. Press twice on any words to change them."; }
    if (action === "find") { const own = shelf.find(about); if (!own) return "I found no whiteboard with that name. The name at the top left opens the list."; turn(() => shelf.open(own.id)); return `Here is your whiteboard “${nameOf(own)}”.`; }
    return "The whiteboard is open. Draw on it, or tell me what to draw.";
  }
  /** BOARD-TALK-1: what draw-does.mjs may use of this board when something is said. */
  const hands = Object.freeze({
    get board() { return board; }, get lately() { return board.now(lately); }, get ink() { return ink; }, fresh, fitted: exactly, beside, async open() { if (!root.open) await open(); finish(); say(""); panel(""); tool = tool === "erase" ? "move" : tool; }, show: items => fit(boundsOfAll(board.now(items)), { most: 1.4 }),
    /** They appear line by line, and the answer does not wait for the last of them. */
    async reveal(items, { also = [] } = {}) { let made = []; void reveal(items, { also, wait: 120, most: 2600, tell: good => { made = good; } }); return board.now(made); },
    change(next) { board.change(next); lately = next; changed(); }, remove(items) { board.remove(items); lately = []; changed(); },
    clean() { if (board.items.length) newBoard(); }, look(next) { shelf.look(next); keep(); drawLooks(next); refresh(); }, replay() { if (!board.items.length) return false; if (host.motion()) { fit(boundsOfAll(board.items)); void play(board.items, { most: 22000 }); } return true; },
  });
  draw(); return Object.freeze({ open, sketch, hands, forget() { stop(); clearTimeout(late); late = 0; shelf.forget(); board = boardOf(shelf.now); chosen = []; shelf.save(); refresh(); }, get items() { return board.items; } });
}
