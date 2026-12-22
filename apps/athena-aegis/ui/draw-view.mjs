/**
 * DRAW-1: the whiteboard. The owner draws with a pen, a finger or the mouse,
 * and Athena draws on it too, line by line. Kept on this device.
 */
import { INKS, TOOLS, boundsOf, boundsOfAll, createBoard, describeBoard, doodleItems, moved, sketchItems, touches } from "./draw-board.mjs";
import { doodleFor, readSketch, sketchPrompt } from "./draw-source.mjs";
import { drawItem, drawTime, textBox } from "./draw-ink.mjs";

const KEY = "athena.board.v1", ROOM = 1_500_000;
const LOOKS = { hand: ["Move the board", "M7 11V6.500a1.500 1.500 0 0 1 3 0V11m0-5.500V4.500a1.500 1.500 0 0 1 3 0V11m0-5a1.500 1.500 0 0 1 3 0v6m0-3a1.500 1.500 0 0 1 3 0v5c0 4-2.500 7-6.500 7-3.500 0-5-1.500-7-5L4 13.500c-.8-1.500 1-2.500 2-1.500l1 1.500"], move: ["Pick and move", "M5 3l14 7.500-6.200 1.800L10 19z"], pen: ["Pen", "M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM14 6.500l3.500 3.500"], line: ["Line", "M5 19L19 5"], arrow: ["Arrow", "M5 19L19 5M11 5h8v8"], box: ["Rectangle", "M4 6h16v12H4z"], oval: ["Oval", "M12 5c5 0 8.500 3 8.500 7S17 19 12 19s-8.500-3-8.500-7S7 5 12 5z"], diamond: ["Diamond", "M12 3l9 9-9 9-9-9z"], text: ["Text", "M5 6V4.500h14V6M12 4.500v15M9 19.500h6"], note: ["Sticky note", "M4 4h16v10l-6 6H4zM20 14h-6v6"], erase: ["Eraser", "M9 20l-5-5L14 5l6 6-9 9zM9 10l6 6M9 20h11"] };
const INK_NAMES = { chalk: "White ink", light: "Blue ink", gold: "Gold ink", leaf: "Green ink", coral: "Coral ink" }, KEYS = { h: "hand", v: "move", p: "pen", l: "line", a: "arrow", b: "box", o: "oval", d: "diamond", t: "text", n: "note", e: "erase" };

export function createDrawing(root, host) {
  const document = root.ownerDocument, ui = Object.fromEntries([...root.querySelectorAll("[data-draw]")].map(node => [node.dataset.draw, node])), pen = ui.canvas.getContext("2d");
  const load = () => { try { return JSON.parse(host.storage()?.getItem(KEY) ?? "[]"); } catch { return []; } };
  let board = createBoard(load()), tool = "pen", ink = "chalk", size = 5, eye = { x: 0, y: 0, k: 1 }, live = null, picked = null, erased = new Set(), drawing = null, frame = 0, writing = null, busy = 0, dpr = 1, placed = false; const fingers = new Map();
  const say = (words, tone = "") => { ui.status.textContent = words; ui.status.dataset.tone = tone; };
  const wide = () => ui.canvas.clientWidth, high = () => ui.canvas.clientHeight, narrow = () => wide() < 760;
  const spot = event => { const box = ui.canvas.getBoundingClientRect(); return { x: (event.clientX - box.left - wide() / 2) / eye.k + eye.x, y: (event.clientY - box.top - high() / 2) / eye.k + eye.y }; };

  // --- The picture.
  function paint() {
    frame = 0; if (!root.open) return; const next = Math.min(2, globalThis.devicePixelRatio || 1), w = Math.round(wide() * next), h = Math.round(high() * next); if (ui.canvas.width !== w || ui.canvas.height !== h || dpr !== next) { dpr = next; ui.canvas.width = w; ui.canvas.height = h; }
    pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, w, h); const k = eye.k * dpr; dots(w, h, k); pen.setTransform(k, 0, 0, k, w / 2 - eye.x * k, h / 2 - eye.y * k);
    const x0 = eye.x - wide() / 2 / eye.k - 40, x1 = eye.x + wide() / 2 / eye.k + 40, y0 = eye.y - high() / 2 / eye.k - 40, y1 = eye.y + high() / 2 / eye.k + 40; let tip = null;
    for (const item of board.items) { if (erased.has(item)) continue; const b = boundsOf(item); if (b.x > x1 || b.x + b.w < x0 || b.y > y1 || b.y + b.h < y0) continue; const part = drawing ? drawing.part(item) : 1; if (part <= 0) continue; const own = item === picked && live?.shift ? moved(item, live.shift.x, live.shift.y) : item, end = drawItem(pen, own, { part }); if (part < 1) tip = end; if (item === picked) { const f = boundsOf(own); pen.strokeStyle = "#f0d9a6"; pen.lineWidth = 1.5 / eye.k; pen.setLineDash([6 / eye.k, 5 / eye.k]); pen.strokeRect(f.x - 9, f.y - 9, f.w + 18, f.h + 18); pen.setLineDash([]); } }
    if (live?.item) drawItem(pen, live.item); if (tip) { const glow = pen.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, 26); glow.addColorStop(0, "#fff"); glow.addColorStop(.18, "#dff7ffcc"); glow.addColorStop(1, "#62e5ff00"); pen.fillStyle = glow; pen.fillRect(tip.x - 26, tip.y - 26, 52, 52); }
    if (drawing) { drawing.step(); wake(); }
  }
  function dots(w, h, k) { let gap = 32 * k; while (gap < 18 * dpr) gap *= 2; pen.fillStyle = "#8cc4e233"; const sx = ((w / 2 - eye.x * k) % gap + gap) % gap, sy = ((h / 2 - eye.y * k) % gap + gap) % gap, r = 1.1 * dpr; for (let x = sx; x < w; x += gap) for (let y = sy; y < h; y += gap) pen.fillRect(x - r / 2, y - r / 2, r, r); }
  const wake = () => { frame ||= requestAnimationFrame(paint); };
  function changed() {
    const words = JSON.stringify(board.items); if (words.length < ROOM) { try { host.storage()?.setItem(KEY, words); } catch { say("This device is out of room, so the last change is not kept.", "error"); } } else say("The board is full. Save it as a picture and start a new one.", "error");
    if (picked && !board.items.includes(picked)) picked = null; draw();
  }
  function draw() { ui.undo.disabled = !board.canUndo; ui.redo.disabled = !board.canRedo; ui.clear.disabled = ui.save.disabled = ui.look.disabled = !board.items.length; ui.hint.hidden = board.items.length > 0 || !!live || busy > 0; ui.canvas.setAttribute("aria-label", `Whiteboard. ${describeBoard(board.items)}`); ui.go.textContent = busy ? "Stop" : "Draw it"; wake(); }
  const pick = next => { tool = next; if (next !== "move") picked = null; for (const node of ui.tools.children) node.setAttribute("aria-pressed", String(node.dataset.tool === next)); ui.canvas.dataset.tool = next; wake(); };
  function fit(box, { fly = true } = {}) {
    if (!box) return; const pad = narrow() ? { w: 36, h: 392 } : { w: 230, h: 214 }, to = { x: box.x + box.w / 2, y: box.y + box.h / 2 + (narrow() ? 0 : 6), k: Math.max(.1, Math.min(1.5, (wide() - pad.w) / Math.max(60, box.w), (high() - pad.h) / Math.max(60, box.h))) }; to.y += (narrow() ? 46 : 0) / to.k;
    if (!fly || !host.motion()) { eye = to; wake(); return; } const from = { ...eye }, start = performance.now(), go = now => { const t = Math.min(1, (now - start) / 700), e = t * t * (3 - 2 * t); eye = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, k: from.k * (to.k / from.k) ** e }; wake(); if (t < 1 && root.open) requestAnimationFrame(go); }; requestAnimationFrame(go);
  }
  function zoom(by, x = wide() / 2, y = high() / 2) { const k = Math.max(.1, Math.min(6, eye.k * by)), dx = x - wide() / 2, dy = y - high() / 2; eye = { x: eye.x + dx / eye.k - dx / k, y: eye.y + dy / eye.k - dy / k, k }; wake(); }

  // --- The owner's hand.
  const shape = (at, to) => ({ kind: tool, ink, x: at.x, y: at.y, w: to.x - at.x, h: to.y - at.y, seed: live?.seed ?? 1 });
  function down(event) {
    if (event.button > 1) return; event.preventDefault(); finish(); ui.canvas.focus({ preventScroll: true }); ui.canvas.setPointerCapture(event.pointerId); fingers.set(event.pointerId, { x: event.clientX, y: event.clientY }); if (fingers.size === 2) { live = null; erased.clear(); draw(); return; } if (fingers.size > 2) return;
    const at = spot(event), seed = Math.floor(host.random() * 2 ** 30); if (tool === "hand" || event.button === 1) live = { pan: true }; else if (tool === "pen") live = { item: { kind: "pen", ink, size, seed, points: [[at.x, at.y, pressure(event)]] } };
    else if (tool === "erase") { live = { rub: true }; rub(at); } else if (tool === "move") { picked = board.under(at.x, at.y, 10 / eye.k); live = picked ? { from: at, shift: { x: 0, y: 0 } } : { pan: true }; } else if (tool === "text" || tool === "note") live = { put: at }; else live = { from: at, seed, item: null }; draw();
  }
  const pressure = event => event.pointerType === "pen" && event.pressure > 0 ? Math.min(1, event.pressure) : .5;
  function rub(at) { for (const item of board.items) if (!erased.has(item)) { const slack = 10 / eye.k; if (touches(item, at.x, at.y, slack)) erased.add(item); } wake(); }
  function move(event) {
    const was = fingers.get(event.pointerId); if (!was) return; const now = { x: event.clientX, y: event.clientY };
    if (fingers.size === 2) { const [other] = [...fingers].filter(([id]) => id !== event.pointerId).map(([, p]) => p), box = ui.canvas.getBoundingClientRect(), before = Math.hypot(was.x - other.x, was.y - other.y), after = Math.hypot(now.x - other.x, now.y - other.y); eye.x -= (now.x - was.x) / 2 / eye.k; eye.y -= (now.y - was.y) / 2 / eye.k; if (before > 10) zoom(after / before, (now.x + other.x) / 2 - box.left, (now.y + other.y) / 2 - box.top); fingers.set(event.pointerId, now); wake(); return; }
    fingers.set(event.pointerId, now); if (!live) return; const at = spot(event);
    if (live.pan) { eye = { ...eye, x: eye.x - (now.x - was.x) / eye.k, y: eye.y - (now.y - was.y) / eye.k }; } else if (live.rub) rub(at); else if (live.shift) live.shift = { x: at.x - live.from.x, y: at.y - live.from.y };
    else if (live.item?.kind === "pen") for (const e of event.getCoalescedEvents?.().length ? event.getCoalescedEvents() : [event]) { const p = spot(e), last = live.item.points.at(-1); if (Math.hypot(p.x - last[0], p.y - last[1]) > .8 / eye.k) live.item.points.push([p.x, p.y, pressure(e)]); }
    else if (live.from) live.item = shape(live.from, at); if (live.item) live.item = { ...live.item }; wake();
  }
  function up(event) {
    if (!fingers.delete(event.pointerId)) return; const own = live; live = null; if (!own || event.type === "pointercancel") { erased.clear(); draw(); return; }
    if (own.rub) { board.remove([...erased]); erased.clear(); changed(); } else if (own.shift && picked && Math.hypot(own.shift.x, own.shift.y) > 1) { picked = board.swap(picked, moved(picked, own.shift.x, own.shift.y)); changed(); }
    else if (own.put) write(own.put); else if (own.item?.kind === "pen") { board.add(own.item); changed(); } else if (own.item) { const { w, h } = own.item, solid = !["line", "arrow"].includes(own.item.kind); if (Math.hypot(w, h) > 8) { const b = boundsOf(own.item); const [made] = board.add(solid ? { ...own.item, ...b } : own.item); changed(); if (made && solid) write({ x: b.x + b.w / 2, y: b.y + b.h / 2 }, made); } } draw();
  }

  // --- Words, typed where they will stand.
  function write(at, onto = null) {
    const note = !onto && tool === "note", old = onto?.text ?? "", box = onto ? boundsOf(onto) : { x: at.x, y: at.y, w: note ? 200 : 320, h: note ? 150 : 44 }; writing = { at, onto, note, box }; const area = ui.words; area.value = old; area.hidden = false; area.dataset.on = onto ? "shape" : note ? "note" : "text";
    const k = eye.k, left = (box.x - eye.x) * k + wide() / 2, top = (box.y - eye.y) * k + high() / 2, w = Math.max(120, box.w * k); area.style.cssText = `left:${Math.max(8, Math.min(wide() - w - 8, left))}px;top:${Math.max(70, Math.min(high() - 90, onto ? top + box.h * k / 2 - 24 : top))}px;width:${w}px;font-size:${Math.max(16, 28 * k)}px`; area.focus();
  }
  function finish(keep = true) {
    if (!writing) return; const { at, onto, note } = writing, text = ui.words.value.trim(); writing = null; ui.words.hidden = true; if (!keep) return;
    if (onto) { if (text !== (onto.text ?? "")) { board.swap(onto, { ...onto, text }); changed(); } } else if (text) { board.add(note ? { kind: "note", ink: ink === "chalk" ? "gold" : ink, x: at.x, y: at.y, w: 200, h: 150, text, seed: Math.floor(host.random() * 1000) } : { kind: "text", ink, x: at.x, y: at.y, ...textBox(pen, text, 30), size: 30, text, seed: 1 }); changed(); }
  }

  // --- Her hand.
  /** Add things one after another, as if drawn. Resolves when the last is there. */
  function reveal(items) {
    const good = board.add(...items); if (!good.length) { say("The board is full."); return Promise.resolve(); } changed(); fit(boundsOfAll(good)); if (!host.motion()) return Promise.resolve();
    const total = good.reduce((sum, i) => sum + drawTime(i), 0), pace = Math.min(1, 14000 / total), ends = new Map(); let sum = 500; for (const item of good) { const time = drawTime(item) * pace; ends.set(item, [sum, time]); sum += time; }
    return new Promise(done => { const start = performance.now(); drawing?.end(); drawing = { part: item => { const own = ends.get(item); return own ? Math.max(0, Math.min(1, (performance.now() - start - own[0]) / own[1])) : 1; }, step() { if (performance.now() - start > sum) this.end(); }, end() { drawing = null; wake(); done(); } }; wake(); });
  }
  /** Where new things go: the middle of an empty board, else beside the rest. */
  function beside(items) { const own = boundsOfAll(items), all = boundsOfAll(board.items), dx = all ? all.x + all.w + 160 - own.x : -own.x - own.w / 2, dy = all ? all.y + all.h / 2 - own.y - own.h / 2 : -own.y - own.h / 2; return items.map(i => moved(i, dx, dy)); }
  async function sketch(about) {
    const wish = about.trim(); if (!wish) return "Tell me what to draw."; if (busy) return "I am still drawing."; ui.field.value = wish; const one = doodleFor(wish, { whole: true }); const mine = ++busy;
    try {
      if (one) { say(""); draw(); void host.speak(`Here is ${/^(?:an?|the|my|some) /i.test(wish) ? wish.replace(/^my /i, "your ") : `my ${wish}`}.`); await reveal(beside(doodleItems(one, { x: 0, y: 0 }))); return `I drew ${wish.replace(/^my /i, "your ")} on the whiteboard.`; }
      if (!host.modelReady()) { const words = "I can sketch ideas once my model has started. I can already draw single things, such as a cat or a house."; say(words); return words; }
      draw(); say("Thinking about how to draw it…"); let plan = readSketch(await host.ask(sketchPrompt(wish)), wish); if (busy !== mine || !root.open) return "I stopped drawing."; plan ??= readSketch(await host.ask(sketchPrompt(wish)), wish); if (busy !== mine || !root.open) return "I stopped drawing."; if (!plan) { const words = "I could not turn that into a sketch. Try saying it in other words."; say(words); return words; }
      say(""); void host.speak(plan.title ? `Here is ${plan.title}.` : "Here is my sketch."); await reveal(beside(sketchItems(plan, { x: 0, y: 0 }, { tall: narrow() }))); return `I sketched ${plan.title ? `“${plan.title}”` : wish} on the whiteboard: ${plan.parts.slice(plan.kind === "parts" ? 1 : 0).map(p => p.note ? `${p.name} (${p.note})` : p.name).join(", ")}.`;
    } catch (error) { const words = String(error?.message ?? error); say(words, "error"); return words; } finally { if (busy === mine) busy = 0; draw(); }
  }
  function stop() { if (!busy && !drawing) return; busy = 0; host.stopAsking(); host.hush(); drawing?.end(); say(""); draw(); }

  // --- As a picture.
  function picture({ paper = false, most = 2400 } = {}) {
    const b = boundsOfAll(board.items), pad = 48, k = Math.min(2, most / (Math.max(b.w, b.h) + pad * 2)), sheet = document.createElement("canvas"); sheet.width = Math.ceil((b.w + pad * 2) * k); sheet.height = Math.ceil((b.h + pad * 2) * k); const on = sheet.getContext("2d");
    if (paper) on.fillStyle = "#fff"; else { const deep = on.createRadialGradient(sheet.width / 2, sheet.height * .4, 0, sheet.width / 2, sheet.height * .4, Math.max(sheet.width, sheet.height) * .75); deep.addColorStop(0, "#10304a"); deep.addColorStop(1, "#071321"); on.fillStyle = deep; } on.fillRect(0, 0, sheet.width, sheet.height); on.setTransform(k, 0, 0, k, (pad - b.x) * k, (pad - b.y) * k); for (const item of board.items) drawItem(on, item, { paper }); return sheet;
  }
  async function save() { if (!board.items.length) return; try { const sheet = picture(), blob = await new Promise(done => sheet.toBlob(done, "image/png")); const name = await host.save("whiteboard.png", new Uint8Array(await blob.arrayBuffer())); if (name) say("Saved as a picture."); } catch (error) { say(String(error?.message ?? error), "error"); } }
  function look() { if (!board.items.length) return "There is nothing on the whiteboard yet."; const refusal = host.look(picture({ paper: true, most: 1400 })); if (refusal) { say(refusal); return refusal; } root.close(); host.draft("What do you see on my whiteboard?"); return ""; }
  function clear() { const had = board.items.length; picked = null; board.clear(); changed(); if (had) say("Cleared. Undo brings it back."); return had ? "The whiteboard is clear. Undo brings it back." : "The whiteboard is empty already."; }

  for (const name of TOOLS) { const [words, path] = LOOKS[name], node = document.createElement("button"); node.type = "button"; node.dataset.tool = name; node.title = words; node.setAttribute("aria-label", words); const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), line = document.createElementNS("http://www.w3.org/2000/svg", "path"); svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); line.setAttribute("d", path); svg.append(line); node.append(svg); node.addEventListener("click", () => { finish(); pick(name); }); ui.tools.append(node); }
  for (const [name, color] of Object.entries(INKS)) { const node = document.createElement("button"); node.type = "button"; node.style.setProperty("--ink", color); node.title = INK_NAMES[name]; node.setAttribute("aria-label", `${INK_NAMES[name]} ink`); node.setAttribute("aria-pressed", String(name === ink)); node.addEventListener("click", () => { ink = name; for (const other of ui.inks.children) other.setAttribute("aria-pressed", String(other === node)); if (picked) { picked = board.swap(picked, { ...picked, ink }); changed(); } }); ui.inks.append(node); }
  ui.canvas.addEventListener("pointerdown", down); ui.canvas.addEventListener("pointermove", move); for (const end of ["pointerup", "pointercancel"]) ui.canvas.addEventListener(end, up);
  ui.canvas.addEventListener("dblclick", event => { const at = spot(event), hit = board.under(at.x, at.y, 8 / eye.k); if (tool === "move" && hit && hit.kind !== "pen" && !["line", "arrow"].includes(hit.kind)) write(at, hit); });
  ui.canvas.addEventListener("wheel", event => { event.preventDefault(); if (event.ctrlKey || event.metaKey || Math.abs(event.deltaY) >= 100 && !event.deltaX) { const box = ui.canvas.getBoundingClientRect(); zoom(Math.exp(-Math.max(-120, Math.min(120, event.deltaY)) * .0022), event.clientX - box.left, event.clientY - box.top); } else { eye = { ...eye, x: eye.x + event.deltaX / eye.k, y: eye.y + event.deltaY / eye.k }; wake(); } }, { passive: false });
  ui.words.addEventListener("keydown", event => { event.stopPropagation(); if (event.key === "Escape") { event.preventDefault(); finish(false); ui.canvas.focus(); } else if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); finish(); ui.canvas.focus(); } }); ui.words.addEventListener("blur", () => finish());
  ui.canvas.addEventListener("keydown", event => {
    const key = event.key.toLowerCase(), far = event.shiftKey ? 40 : 10, way = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key];
    if (event.ctrlKey || event.metaKey) { if (key === "z") { event.preventDefault(); if (event.shiftKey) board.redo(); else board.undo(); changed(); } else if (key === "y") { event.preventDefault(); board.redo(); changed(); } return; } if (event.altKey) return;
    if (way) { event.preventDefault(); if (picked) { picked = board.swap(picked, moved(picked, way[0] * far, way[1] * far)); changed(); } else { eye = { ...eye, x: eye.x + way[0] * 60 / eye.k, y: eye.y + way[1] * 60 / eye.k }; wake(); } } else if (picked && ["delete", "backspace"].includes(key)) { event.preventDefault(); board.remove([picked]); changed(); } else if (key === "+" || key === "=") zoom(1.25); else if (key === "-") zoom(.8);
    else if (key === "enter" && tool === "move" && board.items.length) { const at = board.items.indexOf(picked); picked = board.items[(at + 1) % board.items.length]; say(picked.text ? `Picked “${picked.text.slice(0, 60)}”.` : `Picked ${LOOKS[picked.kind][0].toLowerCase()} ${board.items.indexOf(picked) + 1}.`); wake(); } else if (KEYS[key]) { finish(); pick(KEYS[key]); }
  });
  ui.form.addEventListener("submit", event => { event.preventDefault(); if (busy) { stop(); return; } finish(); void sketch(ui.field.value); }); ui.undo.addEventListener("click", () => { board.undo(); changed(); }); ui.redo.addEventListener("click", () => { board.redo(); changed(); });
  ui.fit.addEventListener("click", () => board.items.length ? fit(boundsOfAll(board.items)) : (eye = { x: 0, y: 0, k: 1 }, wake())); ui.clear.addEventListener("click", clear); ui.save.addEventListener("click", () => void save()); ui.look.addEventListener("click", look); ui.close.addEventListener("click", () => root.close());
  ui.size.addEventListener("input", () => { size = Number(ui.size.value); }); for (const node of ui.ideas.querySelectorAll("button")) node.addEventListener("click", () => void sketch(node.textContent));
  root.addEventListener("close", () => { finish(); stop(); live = null; erased.clear(); fingers.clear(); }); new ResizeObserver(wake).observe(ui.canvas);

  /** Opens the board. Returns the words that stay in the conversation. */
  async function open({ action = "open", about = "" } = {}) {
    if (action === "look") { const refusal = look(); return refusal || "I have your whiteboard in front of me. Send the question, or ask your own."; }
    if (!root.open) root.showModal(); say(""); draw(); await document.fonts?.load("600 28px Caveat").catch(() => {}); if (!placed && board.items.length) fit(boundsOfAll(board.items), { fly: false }); placed = true; wake();
    if (action === "clear") return clear(); if (action === "sketch") return sketch(about); return "The whiteboard is open. Draw on it, or tell me what to draw.";
  }
  pick("pen"); draw(); return Object.freeze({ open, sketch, forget() { stop(); board = createBoard(); picked = null; changed(); }, get items() { return board.items; } });
}
