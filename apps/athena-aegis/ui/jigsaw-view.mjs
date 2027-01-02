/**
 * JIGSAW-1: the page. The whole table is one canvas that is painted only when
 * something changes. Pieces wait in a tray, beside the picture on a wide window
 * and under it on a phone. A piece is dragged, or pressed and then put down with
 * a second press; the keys do the same.
 */
import { pictureWords } from "./document-source.mjs";
import { createJigsaw } from "./jigsaw-game.mjs";
import { COUNTS, KNOB, cutPieces, trace } from "./jigsaw-logic.mjs";
import { PICTURES, openPhoto, paintPicture, readPhoto } from "./jigsaw-pictures.mjs";
import { nearestCount } from "./jigsaw-source.mjs";
import { winRain } from "./win.mjs";

const GOLD = "#f1cc74", BLUE = "#45c4ff", clamp = (value, low, high) => Math.max(low, Math.min(Math.max(low, high), value));

/** @param host.storage where the puzzle is kept  @param host.tone(name) a soft sound */
export function createJigsawView(root, host) {
  const document = root.ownerDocument, view = document.defaultView ?? globalThis, ui = Object.fromEntries([...root.querySelectorAll("[data-jig]")].map(node => [node.dataset.jig, node])), sizes = [...root.querySelectorAll("[data-jig-count]")];
  const c = ui.board.getContext("2d"), layer = document.createElement("canvas"), onLayer = layer.getContext("2d");
  let play = null, picture = null, shapes = [], paths = [], sprites = new Map(), at = null, count = 24, asked = 0, waiting = null, busy = 0;
  let drag = null, chosen = null, carried = false, hint = null, rims = false, look = false, roll = 0, speed = 0, tops = new Map(), top = 0, frame = 0, finale = 0;
  const flashes = new Map(), still = () => !!view.matchMedia?.("(prefers-reduced-motion:reduce)").matches || document.documentElement.dataset.motion !== "running";
  const most = () => view.innerWidth >= 1000 ? 150 : view.innerWidth >= 700 ? 96 : 48;
  const say = (text = "") => { ui.said.textContent = text; ui.rule.hidden = !!text; }, flag = (node, name, on) => { if (on) node.dataset[name] = ""; else delete node.dataset[name]; };
  const game = () => play.game, piece = id => play.game.pieces[id], waitingPieces = () => rims ? game().tray.filter(play.isRim) : game().tray;

  /* Measures: `F` is how many pixels the picture is wide. */
  function measure() {
    const W = ui.table.clientWidth, H = ui.table.clientHeight; if (!W || !H || !play?.game || !picture) return false;
    const { cols, rows, tall } = game(), sharp = Math.min(view.devicePixelRatio || 1, 2), wide = W > H * 1.1, gap = wide ? 18 : 10, w = 1 / cols, h = tall / rows, pad = KNOB * Math.min(w, h);
    const thick = wide ? clamp(W * .26, 170, 380) : clamp(H * .29, 118, 210), tray = wide ? { x: W - thick, y: 0, w: thick, h: H } : { x: 0, y: H - thick, w: W, h: thick }, area = wide ? { w: W - thick - gap, h: H } : { w: W, h: H - thick - gap };
    const F = Math.floor(Math.min(area.w * (wide ? .94 : .98), area.h * .94 / tall)), box = (Math.max(w, h) + 2 * pad) * F, target = clamp(box * .84, 60, wide ? 118 : 92), lanes = Math.max(1, Math.round((thick - 12) / target)), cell = (thick - 12) / lanes;
    const old = at; at = { W, H, sharp, wide, tray, area, F, w, h, pad, x: Math.round((area.w - F) / 2), y: Math.round((area.h - F * tall) / 2), high: F * tall, lanes, cell, small: Math.min(1, (cell - 6) / box), long: wide ? H : W };
    ui.board.width = Math.round(W * sharp); ui.board.height = Math.round(H * sharp);
    if (old?.F !== F || old.sharp !== sharp || !paths.length) { sprites.clear(); paths = shapes.map(sides => trace(new view.Path2D(), sides, F)); }
    layer.width = Math.round((F + 2) * sharp); layer.height = Math.round((at.high + 2) * sharp); for (const one of game().pieces) if (one.where === "home") lay(one.id);
    for (const one of game().pieces) if (one.where === "table") keepOnTable(one.group);
    return true;
  }
  const middle = id => { const { cols } = game(), one = piece(id); return [at.x + ((id % cols + .5) * at.w + one.x) * at.F, at.y + ((Math.floor(id / cols) + .5) * at.h + one.y) * at.F]; };
  /** One piece as its own small picture: the cut, the photo in it, and a lit and a dark edge. */
  function sprite(id) {
    let made = sprites.get(id); if (made) return made; const { F, w, h, pad, sharp } = at, { cols } = game(), left = (id % cols * w - pad) * F, up = (Math.floor(id / cols) * h - pad) * F; made = document.createElement("canvas");
    made.width = Math.ceil((w + 2 * pad) * F * sharp); made.height = Math.ceil((h + 2 * pad) * F * sharp); const s = made.getContext("2d"), path = trace(new view.Path2D(), shapes[id], F, pad * F, pad * F); s.scale(sharp, sharp); s.clip(path);
    s.imageSmoothingQuality = "high"; s.drawImage(picture, -left, -up, F, at.high); s.lineWidth = 2; s.lineJoin = "round";
    s.translate(.9, .9); s.strokeStyle = "rgb(255 255 255/.5)"; s.stroke(path); s.translate(-1.8, -1.8); s.strokeStyle = "rgb(4 10 24/.55)"; s.stroke(path); sprites.set(id, made); return made;
  }
  /** What makes a piece thick: its cut in gray board under the picture, with the shadow it throws. Drawn before the pictures of all that hang together. */
  const DEEP = () => Math.max(1.5, Math.min(4.5, at.w * at.F * .035));
  function side(id, x, y, { scale = 1, lifted = false } = {}) {
    const deep = DEEP() * scale, { sharp } = at; c.save(); c.shadowColor = lifted ? "rgb(0 0 0/.6)" : "rgb(0 0 0/.62)"; c.shadowBlur = (lifted ? 20 : 5) * sharp; c.shadowOffsetX = (lifted ? 5 : 1.5) * sharp; c.shadowOffsetY = (lifted ? 13 : 3) * sharp;
    c.translate(x - at.w * at.F * scale / 2, y - at.h * at.F * scale / 2 + deep); c.scale(scale, scale); c.fillStyle = "#6f5b42"; c.fill(paths[id]); c.shadowColor = "transparent"; c.translate(0, -deep / scale / 2); c.fillStyle = "#a08a68"; c.fill(paths[id]); c.restore();
  }
  const stamp = (on, id, x, y, scale = 1) => { const made = sprite(id), wide = made.width / at.sharp * scale, high = made.height / at.sharp * scale; on.drawImage(made, x - wide / 2, y - high / 2, wide, high); };
  function lay(id) { const { cols } = game(); onLayer.setTransform(at.sharp, 0, 0, at.sharp, 0, 0); stamp(onLayer, id, (id % cols + .5) * at.w * at.F, (Math.floor(id / cols) + .5) * at.h * at.F); }
  const cellAt = index => { const lane = index % at.lanes, step = Math.floor(index / at.lanes), across = 6 + (lane + .5) * at.cell, along = 6 + (step + .5) * at.cell - roll; return at.wide ? [at.tray.x + across, along] : [along, at.tray.y + across]; };
  const farthest = () => Math.max(0, Math.ceil(waitingPieces().length / at.lanes) * at.cell + 12 - at.long);
  function outline(id, x, y, color, scale = 1) { c.save(); c.translate(x - at.w * at.F * scale / 2, y - at.h * at.F * scale / 2); c.scale(scale, scale); c.lineWidth = 3 / scale; c.lineJoin = "round"; c.strokeStyle = color; c.stroke(paths[id]); c.restore(); }

  /** A place let into the wood: lined with felt, dark under its upper edge, lit at its lower one. */
  function well(x, y, w, h, r, felt) {
    c.save(); c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = felt; c.fill(); c.clip(); c.shadowColor = "rgb(0 0 0/.85)"; c.shadowBlur = 12 * at.sharp; c.shadowOffsetY = 4 * at.sharp; c.shadowOffsetX = 2 * at.sharp; c.beginPath(); c.rect(x - 40, y - 40, w + 80, h + 80); c.roundRect(x, y, w, h, r); c.fillStyle = "#000"; c.fill("evenodd"); c.restore();
    c.beginPath(); c.roundRect(x, y, w, h, r); c.lineWidth = 1.5; c.strokeStyle = "rgb(233 189 98/.75)"; c.stroke();
  }

  function later() { frame ||= view.requestAnimationFrame(now => { frame = 0; paint(now); }); }
  function paint(now) {
    if (!root.open || !play?.game || !at || root.dataset.choosing !== undefined) return; const { sharp, W, H, tray, F, high } = at, { cols, pieces } = game(); let more = false;
    if (!drag && Math.abs(speed) > .02) { roll += speed * 16; speed *= .94; more = true; } else if (!drag) speed = 0; roll = clamp(roll, 0, farthest());
    // Where things are drawn, for the proof in tests/jigsaw-browser.mjs.
    ui.board.dataset.spots = JSON.stringify({ x: at.x, y: at.y, F, wide: at.wide, tray: at.wide ? tray.x : tray.y, lanes: at.lanes, cell: at.cell, roll });
    c.setTransform(sharp, 0, 0, sharp, 0, 0); c.clearRect(0, 0, W, H);
    if (finale) {
      // WHOLE-1: the finished picture comes to the middle of the table and grows until it fills it. Its tray is empty and gone.
      const part = Math.min(1, (now - finale) / 1700), way = 1 - (1 - Math.min(1, part * 1.5)) ** 3, tall = high / F, full = Math.min(W * .94, H * .92 / tall), wide = F + (full - F) * way, up = wide * tall, x = at.x + ((W - full) / 2 - at.x) * way, y = at.y + ((H - full * tall) / 2 - at.y) * way;
      well(x - 5, y - 5, wide + 10, up + 10, 7, "rgb(13 32 74)"); c.imageSmoothingQuality = "high"; if (part < .7) c.drawImage(layer, x, y, wide, up); c.globalAlpha = Math.min(1, part * 1.6); c.drawImage(picture, x, y, wide, up); c.globalAlpha = 1;
      if (part < 1) { c.save(); c.beginPath(); c.rect(x, y, wide, up); c.clip(); const spot = x - up + (wide + up * 2) * part, light = c.createLinearGradient(spot, 0, spot + wide * .3, wide * .12); light.addColorStop(0, "rgb(255 255 255/0)"); light.addColorStop(.5, "rgb(255 250 230/.55)"); light.addColorStop(1, "rgb(255 255 255/0)"); c.fillStyle = light; c.fillRect(x, y, wide, up); c.restore(); more = true; }
      c.lineWidth = 3; c.strokeStyle = GOLD; c.strokeRect(x - 1.5, y - 1.5, wide + 3, up + 3); if (more) later(); return;
    }
    well(at.x - 5, at.y - 5, F + 10, high + 10, 7, "rgb(13 32 74)"); c.globalAlpha = look ? .55 : .13; c.drawImage(picture, at.x, at.y, F, high); c.globalAlpha = 1;
    c.save(); c.shadowColor = "rgb(0 0 0/.7)"; c.shadowBlur = 4 * sharp; c.shadowOffsetX = sharp; c.shadowOffsetY = 2.5 * sharp; c.drawImage(layer, at.x, at.y, layer.width / sharp, layer.height / sharp); c.restore();
    for (const [id, since] of flashes) { const part = (now - since) / 420; if (part >= 1) { flashes.delete(id); continue; } const [x, y] = middle(id); c.save(); c.translate(x - at.w * F / 2, y - at.h * F / 2); c.fillStyle = `rgb(255 246 214/${.6 * (1 - Math.max(0, part))})`; c.fill(paths[id]); c.restore(); more = true; }
    if (hint !== null) { const w = at.w * F, h = at.h * F; outline(hint, at.x + (hint % cols + .5) * w, at.y + (Math.floor(hint / cols) + .5) * h, GOLD); }
    // The tray, and what waits in it.
    well(tray.x, tray.y, tray.w, tray.h, 14, "rgb(9 24 57)");
    c.save(); c.beginPath(); c.roundRect(tray.x, tray.y, tray.w, tray.h, 14); c.clip(); const list = waitingPieces();
    for (const [index, id] of list.entries()) { const [x, y] = cellAt(index); if (x < -at.cell || y < -at.cell || x > W + at.cell || y > H + at.cell) continue; side(id, x, y, { scale: at.small }); stamp(c, id, x, y, at.small); if (id === hint) outline(id, x, y, BLUE, at.small); if (id === chosen) outline(id, x, y, "#fff", at.small); }
    const far = farthest(); if (far) { const thumb = Math.max(36, at.long * at.long / (far + at.long)), along = 6 + (at.long - thumb - 12) * roll / far; c.beginPath(); if (at.wide) c.roundRect(W - 6, along, 3, thumb, 2); else c.roundRect(along, H - 6, thumb, 3, 2); c.fillStyle = "rgb(190 222 255/.6)"; c.fill(); }
    c.restore();
    // What lies on the table, the last one touched on top.
    const lifted = drag?.group ?? (carried ? piece(chosen).group : null);
    const lying = new Map(); for (const one of pieces.filter(({ where }) => where === "table").sort((a, b) => (tops.get(a.group) ?? 0) - (tops.get(b.group) ?? 0))) lying.set(one.group, [...lying.get(one.group) ?? [], one]);
    for (const [group, held] of lying) {
      for (const { id } of held) side(id, ...middle(id), { lifted: group === lifted }); for (const { id } of held) stamp(c, id, ...middle(id));
    }
    for (const id of new Set([hint, chosen])) if (id !== null && piece(id).where === "table") outline(id, ...middle(id), id === hint ? BLUE : "#fff");
    if (more) later();
  }
  function show() {
    const begun = !!play?.begun, choosing = root.dataset.choosing !== undefined; ui.keys.hidden = choosing || play.done; ui.end.hidden = choosing || !play.done; flag(root, "done", !choosing && play.done);
    ui.hint.lastElementChild.textContent = hint === null ? "Hint" : "Place it"; ui.rims.setAttribute("aria-pressed", String(rims)); ui.look.setAttribute("aria-pressed", String(look));
    ui.stop.hidden = !begun; ui.start.hidden = !waiting; ui.unfinished.textContent = waiting ? "You have a puzzle that is not finished. The new one takes its place." : "You have a puzzle that is not finished. Another one takes its place.";
    for (const button of sizes) { const many = Number(button.dataset.jigCount); button.hidden = many > most(); button.setAttribute("aria-pressed", String(many === count)); }
    if (play.done && !choosing) { const { hints } = game(), many = game().pieces.length; ui.stats.textContent = [`All ${many} pieces are home.`, hints === 1 ? "You used one hint." : hints ? `You used ${hints} hints.` : "You did it without a hint.", play.won > 1 ? `You have finished ${play.won} puzzles.` : ""].filter(Boolean).join(" "); }
    later();
  }
  const raise = group => tops.set(group, ++top);
  /** Nothing is lost past the edge, nor under the tray. */
  function keepOnTable(group) {
    const spots = play.held(group).map(({ id }) => middle(id)); if (!spots.length) return; const xs = spots.map(([x]) => x), ys = spots.map(([, y]) => y), left = Math.min(...xs), right = Math.max(...xs), up = Math.min(...ys), down = Math.max(...ys), inset = Math.min(at.w, at.h) * at.F * .3;
    const nudge = (low, high, max) => low < inset ? inset - low : high > max - inset ? Math.max(max - inset - high, inset - low) : 0; play.move(group, nudge(left, right, at.area.w) / at.F, nudge(up, down, at.area.h) / at.F);
  }
  const inTray = (x, y) => x >= at.tray.x && x <= at.tray.x + at.tray.w && y >= at.tray.y;
  /** Out of the tray with its middle under the pointer. */
  function takeOut(id, x, y) { const { cols } = game(); play.take(id, (x - at.x) / at.F - (id % cols + .5) * at.w, (y - at.y) / at.F - (Math.floor(id / cols) + .5) * at.h); raise(id); }
  function letGo(group, x, y) {
    if (inTray(x, y) && play.held(group).length === 1) { const along = (at.wide ? y : x) + roll - 6, list = waitingPieces(), before = list[Math.max(0, Math.floor(along / at.cell)) * at.lanes]; play.putBack(play.held(group)[0].id, before === undefined ? undefined : game().tray.indexOf(before)); }
    else {
      keepOnTable(group); const mine = play.held(group).map(({ id }) => id), landed = play.drop(group, Math.max(Math.min(at.w, at.h) * .24, 11 / at.F));
      if (landed) { host.tone?.("place"); if (landed === "home") arrived(mine); else { const whole = play.held(group).map(({ id }) => id); raise(group); light(whole); } }
    }
    finish();
  }
  const light = ids => { if (!still()) for (const id of ids) flashes.set(id, view.performance.now()); };
  function arrived(ids) { for (const id of ids) lay(id); light(ids); if (ids.includes(hint)) hint = null; if (ids.includes(chosen)) { chosen = null; carried = false; } }
  /** After every change: it is kept, and the last piece ends it. */
  function finish() {
    const was = play.kept; if (!play.save() && was) noRoom();
    if (play.done) { chosen = hint = null; carried = false; finale = still() ? 1 : view.performance.now(); host.tone?.("answer"); say(""); show(); ui.another.focus({ preventScroll: true }); winRain(root, ui.board); return; } show();
  }
  const noRoom = () => say("There is no room to keep this puzzle. It is gone when you close Athena.");

  /* Finger and mouse. In the tray a finger that goes along it scrolls, and one that leaves it takes the piece. */
  const spot = event => { const box = ui.board.getBoundingClientRect(); return [event.clientX - box.left, event.clientY - box.top]; };
  function pieceAt(x, y, finger) {
    if (inTray(x, y)) { const across = (at.wide ? x - at.tray.x : y - at.tray.y) - 6, along = (at.wide ? y : x) + roll - 6, lane = Math.floor(across / at.cell); if (lane < 0 || lane >= at.lanes || along < 0) return null; return waitingPieces()[Math.floor(along / at.cell) * at.lanes + lane] ?? null; }
    const lying = game().pieces.filter(({ where }) => where === "table").sort((a, b) => (tops.get(b.group) ?? 0) - (tops.get(a.group) ?? 0)); c.setTransform(1, 0, 0, 1, 0, 0);
    for (const { id } of lying) { const [mx, my] = middle(id); if (c.isPointInPath(paths[id], x - mx + at.w * at.F / 2, y - my + at.h * at.F / 2)) return id; }
    if (!finger) return null; let best = null, off = 26 + Math.min(at.w, at.h) * at.F / 2; for (const { id } of lying) { const [mx, my] = middle(id), far = Math.hypot(mx - x, my - y); if (far < off) { off = far; best = id; } } return best;
  }
  ui.board.addEventListener("pointerdown", event => {
    if (event.button || drag || !at || play.done) return; const [x, y] = spot(event), finger = event.pointerType === "touch", id = pieceAt(x, y, finger && !carried); speed = 0;
    drag = { pointer: event.pointerId, x, y, lastX: x, lastY: y, when: event.timeStamp, id, finger, tray: inTray(x, y), group: null, scrolls: false, moved: false }; ui.board.setPointerCapture?.(event.pointerId);
    if (id !== null && !drag.tray) { drag.group = piece(id).group; raise(drag.group); later(); }
  });
  ui.board.addEventListener("pointermove", event => {
    if (event.pointerId !== drag?.pointer) { if (!drag && at && event.pointerType === "mouse") { const over = pieceAt(...spot(event), false); ui.board.style.cursor = over === null || play.done ? "" : "grab"; } return; }
    const [x, y] = spot(event), right = x - drag.x, down = y - drag.y;
    if (!drag.moved) { if (Math.hypot(right, down) < (drag.finger ? 8 : 4)) return; drag.moved = true; chosen = null; carried = false; ui.board.style.cursor = "grabbing"; const along = at.wide ? down : right, out = at.wide ? -right : -down; if (drag.tray && (drag.id === null || drag.finger && Math.abs(along) > out * 1.7 && farthest())) drag.scrolls = true; if (ui.said.textContent && hint === null) say(""); }
    // A finger that scrolls and then leaves the tray wanted the piece after all.
    if (drag.scrolls && drag.id !== null && (at.wide ? x < at.tray.x : y < at.tray.y)) { drag.scrolls = false; speed = 0; }
    if (drag.scrolls) { const by = at.wide ? drag.lastY - y : drag.lastX - x, took = Math.max(1, event.timeStamp - drag.when); roll = clamp(roll + by, 0, farthest()); speed = speed * .5 + clamp(by / took, -3, 3) * .5; drag.when = event.timeStamp; }
    // Lifted a little above the finger, so that it can be seen.
    else if (drag.tray && drag.id !== null && drag.group === null) { drag.lift = drag.finger ? 34 : 0; takeOut(drag.id, x, y - drag.lift); drag.group = piece(drag.id).group; host.tone?.("take"); }
    else if (drag.group !== null) play.move(drag.group, (x - drag.lastX) / at.F, (y - drag.lastY) / at.F);
    drag.lastX = x; drag.lastY = y; later();
  });
  function end(event, cancelled) {
    if (event.pointerId !== drag?.pointer) return; const { group, moved, scrolls, id, tray, lastX, lastY, when } = drag; drag = null; ui.board.style.cursor = "";
    if (scrolls) { if (event.timeStamp - when > 80 || still()) speed = 0; return later(); }
    if (group !== null && moved) return letGo(group, lastX, lastY); if (cancelled || moved) return later();
    // A press: this piece is chosen, or the chosen one is put here.
    if (chosen !== null && !tray && (id === null || carried)) { place(chosen, lastX, lastY); return; }
    chosen = id === chosen ? null : id; carried = false; if (chosen !== null) say("Now press where it goes."); else if (hint === null) say(""); later();
  }
  ui.board.addEventListener("pointerup", event => end(event, false)); ui.board.addEventListener("pointercancel", event => end(event, true));
  // Or the browser takes the end of a drag for a flick, and eats the next press (solitaire.md).
  ui.board.addEventListener("touchmove", event => { if (event.cancelable) event.preventDefault(); }, { passive: false });
  ui.board.addEventListener("wheel", event => { if (!at || !farthest()) return; event.preventDefault(); const by = Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX; roll = clamp(roll + (event.deltaMode ? by * 30 : by), 0, farthest()); later(); }, { passive: false });
  function place(id, x, y) { const one = piece(id); if (one.where === "tray") takeOut(id, x, y); else { const [mx, my] = middle(id); play.move(one.group, (x - mx) / at.F, (y - my) / at.F); raise(one.group); } chosen = null; carried = false; if (hint === null) say(""); letGo(piece(id).group, x, y); }

  /* The keys. */
  function intoSight(id) { const index = waitingPieces().indexOf(id); if (index < 0) return; const along = 6 + Math.floor(index / at.lanes) * at.cell; if (along < roll || along + at.cell > roll + at.long) roll = clamp(along - (at.long - at.cell) / 2, 0, farthest()); }
  function choose(step) { const all = [...waitingPieces(), ...game().pieces.filter(({ where }) => where === "table").map(({ id }) => id)]; if (!all.length) return; const now = all.indexOf(chosen); chosen = all[(now < 0 ? step > 0 ? 0 : all.length - 1 : now + step + all.length) % all.length]; intoSight(chosen); say("Enter picks this piece up."); later(); }
  function lift() { const one = piece(chosen); if (one.where === "tray") takeOut(chosen, at.area.w / 2, at.area.h / 2); raise(piece(chosen).group); carried = true; say("The arrows move it. Enter puts it down, Escape puts it back."); later(); }
  root.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing || !at || root.dataset.choosing !== undefined || play.done) return; const { key } = event, side = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key], here = event.target === ui.board;
    if (side && here) { if (carried) { const part = event.shiftKey ? .1 : .4, { group } = piece(chosen); play.move(group, side[0] * at.w * part, side[1] * at.h * part); keepOnTable(group); later(); } else choose(side[0] + side[1]); }
    else if ((key === "Enter" || key === " ") && here) { if (event.repeat) return; if (carried) { const id = chosen, [x, y] = middle(id); chosen = null; carried = false; say(""); letGo(piece(id).group, x, y); if (!play.done && piece(id).where !== "home") chosen = id; } else if (chosen !== null) lift(); else choose(1); }
    else if (key === "Escape" && (carried || chosen !== null)) { if (carried) { play.putBack(chosen); finish(); } carried = false; chosen = null; say(""); later(); }
    else if (/^h$/i.test(key)) help(); else return;
    event.preventDefault(); event.stopPropagation();
  });

  function help() {
    if (hint !== null) { const ids = play.solve(hint); hint = null; say(""); host.tone?.("place"); arrived(ids); return finish(); }
    hint = play.next(); if (hint === null) return; if (rims && piece(hint).where === "tray" && !play.isRim(hint)) rims = false; chosen = null; carried = false; intoSight(hint); if (piece(hint).where === "table") raise(piece(hint).group); say("The piece with the blue edge belongs in the gold place."); show();
  }

  /* Choosing a picture. */
  function pick(on) { flag(root, "choosing", on); ui.choose.hidden = !on; ui.table.hidden = ui.side.hidden = on; if (on) { ui.trouble.textContent = ""; paintList(); } show(); }
  for (const [id, { name }] of Object.entries(PICTURES)) { const button = document.createElement("button"), small = document.createElement("canvas"), words = document.createElement("span"); button.type = "button"; button.className = "jig-picture"; button.dataset.picture = id; words.textContent = name; button.append(small, words); button.addEventListener("click", () => void begin({ picture: id })); ui.pictures.append(button); }
  /** The small pictures, one after another, so the page opens at once. */
  async function paintList() {
    const next = [...ui.pictures.children].find(button => !button.dataset.painted); if (!next || !root.open) return; next.dataset.painted = "true";
    try { const made = await paintPicture(document, next.dataset.picture, 420), small = next.firstChild; small.width = made.width; small.height = made.height; small.getContext("2d").drawImage(made, 0, 0); } catch { next.hidden = true; } view.requestAnimationFrame(() => void paintList());
  }
  /** @param wish {picture} one of hers, or {file} a photo */
  async function begin({ picture: id, file }) {
    const mine = ++busy; waiting = null; let made, src = "";
    try { if (file) ({ canvas: made, src } = await readPhoto(view, file)); else made = await paintPicture(document, id); }
    catch (error) { if (mine === busy) { pick(true); ui.trouble.textContent = pictureWords(error); } return; }
    if (mine !== busy || !root.open) return; clean(); picture = made; play.start({ picture: file ? "own" : id, count: count > most() ? nearestCount(count, most()) : count, tall: made.height / made.width, src }); table(); if (!play.kept) noRoom();
  }
  function clean() { drag = chosen = hint = null; carried = rims = look = false; roll = speed = finale = 0; tops = new Map(); flashes.clear(); at = null; paths = []; sprites = new Map(); say(""); }
  /** The table with the open puzzle. */
  function table() { shapes = cutPieces(game()); pick(false); measure(); show(); ui.board.focus({ preventScroll: true }); }
  async function goOn() {
    const mine = ++busy; waiting = null; if (picture && shapes.length && at) { pick(false); measure(); return show(); }
    try { picture = game().picture === "own" ? await openPhoto(document, play.photo) : await paintPicture(document, game().picture); } catch { picture = null; }
    if (mine !== busy || !root.open) return; if (!picture) { play.abandon(); return pick(true); } clean(); table();
  }

  for (const button of sizes) button.addEventListener("click", () => { count = Number(button.dataset.jigCount); show(); });
  ui.hint.addEventListener("click", help); ui.rims.addEventListener("click", () => { rims = !rims; roll = 0; if (rims && !waitingPieces().length) { rims = false; say("No edge pieces are left in the tray."); } show(); }); ui.look.addEventListener("click", () => { look = !look; show(); });
  for (const button of [ui.fresh, ui.another]) button.addEventListener("click", () => { waiting = null; pick(true); ui.own.focus({ preventScroll: true }); });
  ui.on.addEventListener("click", () => void goOn()); ui.start.addEventListener("click", () => { if (waiting) void begin(waiting); });
  ui.own.addEventListener("click", () => ui.file.click()); ui.file.addEventListener("change", () => { const file = ui.file.files?.[0]; ui.file.value = ""; if (file) void begin({ file }); });
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { if (drag?.group != null && drag.moved) { play.drop(drag.group, 0); play.save(); } if (carried) play.save(); drag = chosen = hint = null; carried = false; busy += 1; waiting = null; speed = 0; say(""); });
  if (view.ResizeObserver) new view.ResizeObserver(() => { if (root.open && root.dataset.choosing === undefined && !drag && measure()) later(); }).observe(ui.table);

  const ready = () => play ??= createJigsaw({ storage: host.storage, random: host.random });
  return {
    get isOpen() { return root.open; }, get begun() { return ready().begun; }, get most() { return most(); }, get count() { return count; }, get sizes() { return COUNTS.filter(size => size <= most()); },
    /** Privacy deleted the puzzles. */
    forget() { if (root.open) root.close(); ready().forget(); play = null; picture = null; },
    /* asked in English only */
    /** GAMES-REAL-1: what was said about the puzzle in the chat: {do, picture}. @returns {string} what she says to it */
    does({ do: what, picture: id, count: many }) {
      if (!root.open) this.open(); const choosing = root.dataset.choosing !== undefined, { left } = play, all = play.game?.pieces.length ?? 0;
      if (what === "picture") { if (play.begun && !choosing) { waiting = { picture: id }; pick(true); return `Your puzzle is still open. Press Start the new one for ${PICTURES[id].name}, or Go on with it.`; } pick(true); void begin({ picture: id }); return `${PICTURES[id].name}, in ${count} pieces.`; }
      if (what === "own") { waiting = null; pick(true); ui.own.focus({ preventScroll: true }); return "Press Your photo and choose one. It stays on this device."; }
      if (what === "count") {
        const wanted = nearestCount(many, most()); count = wanted; if (choosing || !play.game) { show(); return `${count} pieces. Now choose a picture.`; }
        const { game: open, photo } = play; if (open.pieces.length === wanted) return `It has ${wanted} pieces already.`; if (play.begun && !play.done && left < all) { waiting = open.picture in PICTURES ? { picture: open.picture } : null; pick(true); show(); return waiting ? `Your puzzle is still open. Press Start the new one for ${wanted} pieces, or Go on with it.` : `${count} pieces. Now choose a picture.`; }
        play.start({ picture: open.picture, count: wanted, tall: open.tall, src: photo }); clean(); table(); if (!play.kept) noRoom(); return `The same picture, now in ${play.game.pieces.length} pieces.`;
      }
      if (choosing || !play.game) return "Choose a picture first.";
      if (what === "left") return play.done ? "None. The picture is whole." : `${left === 1 ? "One piece is" : `${left} of the ${all} pieces are`} still to place.`;
      if (play.done) return "This one is done. Say “another picture” for the next.";
      if (what === "place") { if (hint === null) help(); help(); return play.done ? "That was the last piece. The picture is whole." : "I put one in its place. Say it again for the next one."; }
      if (what === "again") { const { game: open, photo } = play; play.start({ picture: open.picture, count: open.pieces.length, tall: open.tall, src: photo }); clean(); table(); if (!play.kept) noRoom(); return "All the pieces are back in the tray."; }
      return null;
    },
    /* for every language */
    /** @param wish from parseJigsawRequest  @param wish.file the photo in the chat */
    open({ count: many, picture: id, file, own, unknown } = {}) {
      ready(); if (!root.open) root.showModal(); count = nearestCount(many ?? count, most()); const wanted = file ? { file } : id ? { picture: id } : null;
      if (wanted && play.begun) { waiting = wanted; pick(true); return; } if (wanted) { pick(true); void begin(wanted); return; }
      if (play.game && !play.done && !own && !unknown) { void goOn(); return; } pick(true);
    },
  };
}
