/**
 * ROOM-PLAN-1: the page. The plan is drawn to scale and everything on it is
 * moved by finger, mouse or keys; the look in 3D is only loaded when it is
 * asked for. Rooms are kept on this device.
 */
import { GROUPS, KINDS, LARGEST, MOST_ROOMS, MOST_THINGS, SMALLEST, THINGS, addThing, boxOf, cleanRooms, findSpot, fitsIn, furnish, forget, isMetric, keep, kindIn, load, make, newRoom, readLength, sampleFor, settle, showArea, showLength, standsBy, titleOf, troubles, wallLong } from "./roomplan-logic.mjs";
import { drawPlan, planFile } from "./roomplan-draw.mjs";
import { doReal, packs, usualSize } from "./roomplan-does.mjs";
import { hearRoomplan, roomTalkAnswer, roomplanAnswer } from "./roomplan-source.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";

/**
 * @param host.save(name, bytes) resolves to the file's name, or null when the owner changed their mind
 * @param host.region such as "en-US", which says feet or meters  @param host.motion() whether things may move
 * @param host.scene(canvas, options) makes the look in 3D; the proofs hand in their own
 */
export function createRoomplanView(root, host) {
  const document = root.ownerDocument, view = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-rp]")].map(node => [node.dataset.rp, node])), words = host.translate ?? (text => text), locale = host.locale ?? "en-US";
  let kept = load(host.storage), picked = null, look = "plan", group = "living", past = [], drag = null, dot = 1, scene = null, pending = null, saying = 0, starting = false, trial = false, fresh = false, evening = false, sample = new Set(), swap = {};
  const metric = () => kept.metric ?? isMetric(host.region), long = cm => showLength(cm, { metric: metric(), signs: true, locale }), room = () => kept.rooms[kept.at] ?? null, thing = () => room()?.items.find(({ id }) => id === picked) ?? null, hole = () => room()?.holes.find(({ id }) => id === picked) ?? null;
  const nameOf = item => item.name ?? words(THINGS[item.kind].name), button = (text, act, about = {}) => { const node = document.createElement("button"); node.type = "button"; node.textContent = text; for (const [key, value] of Object.entries(about)) node.dataset[key] = value; node.addEventListener("click", act); return node; };
  const say = (text = "", tone = "") => { clearTimeout(saying); ui.said.textContent = text; ui.said.dataset.tone = tone; if (text) saying = view.setTimeout(() => { ui.said.textContent = ""; status(); }, 7000); else status(); };
  // A room that only answered "will it fit" is kept once something on it is changed.
  const store = () => { if (!keep(host.storage, trial ? { ...kept, rooms: kept.rooms.filter(one => one !== room()), at: 0 } : kept)) say("There is no room left on this device to keep this.", "error"); };
  const mark = () => { sample.delete(picked); past.push(JSON.stringify({ at: kept.at, rooms: kept.rooms })); if (past.length > 60) past.shift(); }, touch = () => { trial = fresh = false; store(); };

  /* ---- Showing it ---- */
  function status() {
    if (ui.said.textContent && saying && ui.said.dataset.tone !== "status") return; const here = room(); if (!here || starting) { ui.said.textContent = ""; return; } const [first] = troubles(here), used = here.items.filter(({ kind }) => !THINGS[kind].flat).reduce((sum, { w, d }) => sum + w * d, 0), how = { metric: metric(), locale };
    ui.said.dataset.tone = "status"; ui.said.dataset.trouble = String(!!first && first.kind !== "window");
    ui.said.textContent = !first ? words(`Floor ${showArea(here.w * here.d, how)}, still free ${showArea(Math.max(0, here.w * here.d - used), how)}`) : first.kind === "over" ? words(`${nameOf(first.a)} and ${nameOf(first.b)} are in the same place.`) : words(first.kind === "door" ? `${nameOf(first.a)} stands where the door opens.` : `${nameOf(first.a)} covers part of the window.`);
  }
  function plan() {
    const here = room(); if (!here || !root.open || look !== "plan" || starting) return; const box = ui.stage.getBoundingClientRect(); if (!box.width || !box.height) return;
    // Lines and letters keep their size on the screen, so the scale is found first.
    for (let turn = 0, guess = 1; turn < 3; turn++) { const { view: [, , w, h] } = drawPlan({ ...here, items: [], holes: [] }, { dot: guess }); guess = dot = Math.max(w / box.width, h / box.height); }
    const bad = new Set(troubles(here).filter(({ kind }) => kind !== "window").flatMap(({ kind, a, b }) => kind === "over" ? [a.id, b.id] : [a.id])), had = document.activeElement?.closest?.("[data-rp=plan] [data-id]")?.dataset.id;
    const { view: frame, body } = drawPlan(here, { dot, words, long, picked, bad, grid: metric() ? 50 : 30.48, focus: true }); ui.plan.setAttribute("viewBox", frame.join(" ")); ui.plan.innerHTML = body; if (had) ui.plan.querySelector(`[data-id="${had}"]`)?.focus({ preventScroll: true });
  }
  const setValue = (field, cm) => { if (document.activeElement !== field) field.value = long(cm); };
  function render() {
    const here = room(); starting = starting || !here; root.dataset.state = starting ? "new" : "room"; root.dataset.look = look; ui.setup.hidden = !starting; ui.main.hidden = ui.side.hidden = ui.acts.hidden = starting;  for (const unit of ["feet", "meters"]) for (const node of root.querySelectorAll(`[data-unit=${unit}]`)) node.setAttribute("aria-pressed", String((unit === "meters") === metric()));
    if (starting) { ui.stay.hidden = !kept.rooms.length && !past.length; return status(); }
    ui.which.replaceChildren(...kept.rooms.map((one, at) => { const option = document.createElement("option"); option.value = String(at); option.textContent = titleOf(kept.rooms, one, words); return option; })); ui.which.value = String(kept.at); setValue(ui.wide, here.w); setValue(ui.deep, here.d);
    const item = thing(), gap = hole(); ui.chosen.hidden = !item && !gap; if (item || gap) { ui.name.textContent = item ? nameOf(item) : words(gap.kind === "door" ? "Door" : "Window"); setValue(ui.itemWide, (item ?? gap).w); ui.deepBox.hidden = !item; if (item) setValue(ui.itemDeep, item.d); ui.turn.hidden = ui.slant.hidden = ui.copy.hidden = !item; ui.hinge.hidden = gap?.kind !== "door"; }
    for (const node of ui.groups.children) node.setAttribute("aria-pressed", String(node.dataset.group === group)); ui.things.replaceChildren(...Object.entries(THINGS).filter(([, one]) => one.group === group).map(([kind, one]) => { const node = button("", () => put(kind), { kind }), size = document.createElement("small"), look = new Image(192, 144), name = document.createElement("span"); look.src = `./assets/furniture/${kind}.webp`; look.alt = ""; look.decoding = "async"; look.draggable = false; name.textContent = words(one.name); size.textContent = `${long(one.w)} × ${long(one.d)}`; node.append(look, name, size); return node; }));
    for (const node of ui.looks.querySelectorAll("[data-look]")) node.setAttribute("aria-pressed", String(node.dataset.look === look)); ui.light.hidden = look === "plan"; ui.light.setAttribute("aria-pressed", String(evening)); ui.see.textContent = look === "plan" ? "See it in 3D" : "Back to the plan"; ui.undo.disabled = !past.length; ui.plan.toggleAttribute("hidden", look !== "plan"); ui.canvas.hidden = look === "plan"; ui.hint.hidden = look === "plan"; ui.hint.textContent = look === "plan" ? "" : look === "inside" ? host.phone ? "Drag to look around. Pinch to walk." : "Drag to look around. Roll the wheel to walk." : host.phone ? "Drag to turn the room. Pinch to come closer." : "Drag to turn the room. Roll the wheel to come closer.";
    plan(); status();
  }
  /** Everything after a change: kept, drawn, and the room in 3D built anew. */
  function changed() { touch(); render(); if (look !== "plan") scene?.show(room()); }

  /* ---- In 3D ---- */
  async function openLook(next) {
    look = next; picked = null; render(); root.scrollTop = 0; if (next === "plan") { scene?.stop(); return; }
    root.toggleAttribute("data-busy", !scene); try {
      pending ??= takeBack(ui.canvas).then(() => host.scene ? host.scene(ui.canvas, {}) : import("./roomplan-scene.mjs").then(({ createRoomScene }) => createRoomScene(ui.canvas, { phone: host.phone, motion: host.motion }))).then(made => { scene = made; return made; }); await pending; if (!root.open || look === "plan") return;
      scene.start(); scene.look(look); scene.evening = evening; scene.show(room());
    } catch (error) { console.warn("room in 3D", error); pending = null; look = "plan"; render(); say("The look in 3D could not be opened on this device. The plan works as before.", "error"); } finally { root.removeAttribute("data-busy"); }
  }

  /* ---- Changing it ---- */
  function choose(id) { picked = id; render(); }
  function put(kind, more = {}, marked = false) {
    const here = room(); if (!here) return null; if (here.items.length >= MOST_THINGS) { say(`Up to ${MOST_THINGS} things fit on one plan.`); return null; } if (!marked) mark(); if (look !== "plan") void openLook("plan"); const { item, fits } = addThing(here, kind, more); here.items.sort((a, b) => Number(THINGS[b.kind].flat === true) - Number(THINGS[a.kind].flat === true)); picked = item.id; changed();
    say(fits ? "" : words(`There is no free place for this: ${nameOf(item)}. It stands in the middle for now.`), fits ? "" : "error"); return item;
  }
  function turnBy(by) { const item = thing(); if (!item) return; mark(); Object.assign(item, settle(room(), { ...item, turn: (item.turn + by + 360) % 360 }, item.x, item.y)); changed(); }
  function away() { const here = room(); if (!here || picked === null) return; mark(); here.items = here.items.filter(({ id }) => id !== picked); here.holes = here.holes.filter(({ id }) => id !== picked); picked = null; changed(); }
  /** START-OVER-1: the room stays, what stood in it goes. */
  function empty() { const here = room(); if (!here?.items.length) return false; if (!root.open) root.showModal(); if (look !== "plan") void openLook("plan"); mark(); here.items = []; picked = null; changed(); return true; }
  function undo() { const was = past.pop(); if (!was) return; const { at, rooms } = JSON.parse(was); kept.rooms = cleanRooms(rooms); kept.at = Math.min(at, Math.max(0, kept.rooms.length - 1)); starting = false; if (!room()?.items.concat(room().holes).some(({ id }) => id === picked)) picked = null; changed(); }
  function resize(w, d) {
    const here = room(); if ([w, d].some(n => !n || n < SMALLEST || n > LARGEST)) { say(`A room can be from ${long(SMALLEST)} to ${long(LARGEST)} wide.`, "error"); ui.wide.value = long(here.w); ui.deep.value = long(here.d); return false; } if (Math.abs(w - here.w) < .6 && Math.abs(d - here.d) < .6) return true; mark();
    // Untouched, it is furnished anew for its size. Else everything keeps its place, and what stood at a wall that moved goes with it.
    if (fresh && !trial) { const next = furnish(newRoom(here.kind, w, d)); Object.assign(here, next); fresh = true; picked = null; store(); render(); if (look !== "plan") scene?.show(here); return true; }
    const old = { w: here.w, d: here.d }; here.w = w; here.d = d; for (const item of here.items) { const { right, bottom } = boxOf(item); Object.assign(item, settle(here, item, old.w - right < 3 ? item.x + w - old.w : item.x, old.d - bottom < 3 ? item.y + d - old.d : item.y)); }
    for (const gap of here.holes) { const wall = wallLong(here, gap.wall); gap.w = Math.min(gap.w, wall); gap.at = Math.max(gap.w / 2, Math.min(wall - gap.w / 2, gap.at)); } changed(); return true;
  }
  function measure(field, act) { const value = readLength(field.value, { metric: metric(), small: field === ui.itemWide || field === ui.itemDeep }); if (!value) { say(metric() ? "Write a length like 3.5 m or 80 cm." : "Write a length like 12 ft 6 in.", "error"); render(); return; } act(value); if (document.activeElement === field) field.value = long(value); render(); }
  function resizeThing(key, value) { const target = thing() ?? hole(); if (!target) return; const size = Math.max(10, Math.min(hole() ? Math.min(600, wallLong(room(), target.wall)) : 1000, value)); if (Math.abs(size - target[key]) < .6) return; mark(); target[key] = size; if (hole()) { const wall = wallLong(room(), target.wall); target.at = Math.max(size / 2, Math.min(wall - size / 2, target.at)); } else Object.assign(target, settle(room(), target, target.x, target.y)); changed(); }
  function opening(kind) { const here = room(), wide = kind === "door" ? 81 : 122, taken = wall => here.holes.filter(one => one.wall === wall), wall = [0, 3, 1, 2].sort((a, b) => taken(a).length - taken(b).length)[0], wallWide = wallLong(here, wall); if (here.holes.length >= 12) return; mark(); const w = Math.min(wide, wallWide - 10), id = Math.max(0, ...here.items.concat(here.holes).map(one => one.id)) + 1; here.holes.push({ id, kind, wall, w, at: wallWide / 2, ...(kind === "door" && { hinge: "start" }) }); picked = id; if (look !== "plan") void openLook("plan"); changed(); say("Drag it along the wall, or to another one."); }

  /** Puts a room on the page. `wish` as from parseRoomplanRequest. */
  function begin(next, { asTrial = false } = {}) {
    // One that nobody touched is replaced, so asking twice doesn't fill the list.
    if (kept.rooms.length && (trial || fresh && room()?.kind === next.kind)) kept.rooms.splice(kept.at, 1); else if (kept.rooms.length >= MOST_ROOMS) { starting = false; render(); say(`${MOST_ROOMS} rooms are kept here. Delete one, then start another.`, "error"); return false; }
    kept.rooms.push(next); kept.at = kept.rooms.length - 1; past = []; picked = null; starting = false; trial = asTrial; fresh = !asTrial; store(); if (look !== "plan") void openLook("plan"); else render(); return true;
  }
  const sizeAsked = () => { const w = readLength(ui.newWide.value, { metric: metric() }), d = readLength(ui.newDeep.value, { metric: metric() }); return w && d && [w, d].every(n => n >= SMALLEST && n <= LARGEST) ? [w, d] : ui.newWide.value.trim() || ui.newDeep.value.trim() ? null : []; };
  function startWith(kind) { const size = sizeAsked(); if (!size) { ui.oddSize.hidden = false; ui.oddSize.textContent = metric() ? "Write both sizes, like 3.5 and 4." : "Write both sizes, like 12 and 14."; ui.newWide.focus(); return; } ui.oddSize.hidden = true; if (begin(furnish(newRoom(kind, ...size)))) { group = KINDS[kind].group; render(); ui.see.focus({ preventScroll: true }); } }

  for (const [kind, one] of Object.entries(KINDS)) {
    // ROOM-FACES-1: each kind shows the room she will make of it (release/room_pictures.mjs).
    const pick = button(kind === "empty" ? "An empty room" : one.name, () => startWith(kind), { room: kind }), face = document.createElement("img"); face.src = `./assets/rooms/${kind}.webp`; face.alt = ""; face.loading = "lazy"; face.decoding = "async"; pick.prepend(face); ui.kinds.append(pick);
  }
  for (const [id, name] of Object.entries(GROUPS)) ui.groups.append(button(name, () => { group = id; render(); ui.groups.querySelector(`[data-group=${id}]`)?.focus({ preventScroll: true }); }, { group: id }));
  for (const node of root.querySelectorAll("[data-unit]")) node.addEventListener("click", () => { kept.metric = node.dataset.unit === "meters"; for (const field of [ui.wide, ui.deep, ui.itemWide, ui.itemDeep]) if (document.activeElement === field) field.blur(); store(); hints(); render(); });
  const hints = () => { ui.newWide.placeholder = metric() ? "3.5 m" : "12 ft"; ui.newDeep.placeholder = metric() ? "4 m" : "14 ft"; }; hints();
  ui.wide.addEventListener("change", () => measure(ui.wide, value => resize(value, room().d))); ui.deep.addEventListener("change", () => measure(ui.deep, value => resize(room().w, value))); ui.itemWide.addEventListener("change", () => measure(ui.itemWide, value => resizeThing("w", value))); ui.itemDeep.addEventListener("change", () => measure(ui.itemDeep, value => resizeThing("d", value)));
  for (const field of [ui.wide, ui.deep, ui.itemWide, ui.itemDeep]) field.addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); field.blur(); } }); for (const field of [ui.newWide, ui.newDeep]) field.addEventListener("input", () => { ui.oddSize.hidden = true; });
  ui.turn.addEventListener("click", () => turnBy(90)); ui.slant.addEventListener("click", () => turnBy(15)); ui.away.addEventListener("click", () => { away(); ui.see.focus({ preventScroll: true }); }); ui.copy.addEventListener("click", () => { const item = thing(); if (item) put(item.kind, { w: item.w, d: item.d, h: item.h }); }); ui.hinge.addEventListener("click", () => { const gap = hole(); if (!gap) return; mark(); gap.hinge = gap.hinge === "end" ? "start" : "end"; changed(); }); ui.done.addEventListener("click", () => { choose(null); ui.see.focus({ preventScroll: true }); });
  ui.door.addEventListener("click", () => opening("door")); ui.window.addEventListener("click", () => opening("window")); ui.undo.addEventListener("click", undo); ui.which.addEventListener("change", () => { kept.at = Number(ui.which.value); picked = null; trial = fresh = false; past = []; store(); render(); if (look !== "plan") scene?.show(room()); });
  ui.more.addEventListener("click", () => { starting = true; ui.newWide.value = ui.newDeep.value = ""; render(); root.querySelector("h2").focus({ preventScroll: true }); }); 
  // Also the way back from deleting the only room.
  ui.cancel.addEventListener("click", () => { if (!room()) return undo(); starting = false; render(); });
  ui.drop.addEventListener("click", () => { mark(); kept.rooms.splice(kept.at, 1); kept.at = Math.max(0, kept.at - 1); picked = null; trial = fresh = false; store(); if (!kept.rooms.length) { if (look !== "plan") void openLook("plan"); } render(); if (kept.rooms.length) say("The room is deleted. Undo brings it back."); });
  ui.see.addEventListener("click", () => void openLook(look === "plan" ? "above" : "plan")); for (const node of ui.looks.querySelectorAll("[data-look]")) node.addEventListener("click", () => void openLook(node.dataset.look)); ui.light.addEventListener("click", () => { evening = !evening; if (scene) scene.evening = evening; render(); });
  ui.close.addEventListener("click", () => root.close()); root.addEventListener("close", () => { scene?.stop(); drag = null; });

  /* ---- By finger and mouse ---- */
  const spot = event => { const at = new view.DOMPoint(event.clientX, event.clientY).matrixTransform(ui.plan.getScreenCTM().inverse()); return [at.x, at.y]; };
  ui.plan.addEventListener("pointerdown", event => {
    if (event.button || drag) return; const node = event.target.closest("[data-id]"), id = node ? Number(node.dataset.id) : null, [x, y] = spot(event); if (!id) { drag = { empty: true }; return; }
    const item = room().items.find(one => one.id === id); drag = { id, dx: item ? item.x - x : 0, dy: item ? item.y - y : 0, x: event.clientX, y: event.clientY, moved: false }; ui.plan.setPointerCapture?.(event.pointerId); if (picked !== id) choose(id);
  });
  ui.plan.addEventListener("pointermove", event => {
    if (!drag?.id) return; if (!drag.moved) { if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 4) return; drag.moved = true; mark(); } const here = room(), [x, y] = spot(event), item = here.items.find(({ id }) => id === drag.id);
    if (item) Object.assign(item, settle(here, item, x + drag.dx, y + drag.dy, 9 * dot)); else { const gap = here.holes.find(({ id }) => id === drag.id); if (!gap) return; const [wall] = [[0, y], [1, here.w - x], [2, here.d - y], [3, x]].map(([nr, far]) => [nr, Math.abs(far)]).sort((a, b) => a[1] - b[1])[0], wide = wallLong(here, wall); if (gap.w <= wide) { gap.wall = wall; gap.at = Math.round(Math.max(gap.w / 2, Math.min(wide - gap.w / 2, wall % 2 ? y : x)) * 10) / 10; } }
    plan(); status();
  });
  const drop = () => { const was = drag; drag = null; if (was?.moved) changed(); else if (was?.empty && picked !== null) choose(null); }; ui.plan.addEventListener("pointerup", drop); ui.plan.addEventListener("pointercancel", () => { const was = drag; drag = null; if (was?.moved) changed(); });
  // A finger on a thing moves the thing; beside it, it scrolls the page.
  ui.plan.addEventListener("touchmove", event => { if (drag?.id && event.cancelable) event.preventDefault(); }, { passive: false });
  let nudged = 0;
  ui.plan.addEventListener("keydown", event => {
    const node = event.target.closest?.("[data-id]"); if (!node) return; const id = Number(node.dataset.id), step = event.shiftKey ? (metric() ? 50 : 30.48) : metric() ? 5 : 2.54, way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); choose(id); return; } if (picked !== id && (way || /^(?:Delete|Backspace|[rR])$/.test(event.key))) picked = id;
    if (way) { event.preventDefault(); if (event.timeStamp - nudged > 900) mark(); nudged = event.timeStamp; const item = thing(), gap = hole(); if (item) Object.assign(item, settle(room(), item, item.x + way[0] * step, item.y + way[1] * step)); else if (gap) { const wide = wallLong(room(), gap.wall), by = gap.wall % 2 ? way[1] : way[0]; gap.at = Math.max(gap.w / 2, Math.min(wide - gap.w / 2, gap.at + by * step)); } changed(); }
    else if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); away(); ui.see.focus({ preventScroll: true }); } else if (event.key === "r" || event.key === "R") { if (thing()) turnBy(event.shiftKey ? 15 : 90); }
  });
  root.addEventListener("keydown", event => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z" && !/^(?:INPUT|TEXTAREA)$/.test(event.target.tagName)) { event.preventDefault(); undo(); } });

  /* ---- Saving a picture ---- */
  async function file() {
    if (look !== "plan" && scene) return scene.picture();
    const { svg, wide, high } = planFile(kept.rooms, room(), { words, long, grid: metric() ? 50 : 30.48 }), image = new view.Image(); image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; await image.decode(); const canvas = document.createElement("canvas"); canvas.width = wide; canvas.height = high; canvas.getContext("2d").drawImage(image, 0, 0, wide, high); return new Promise(done => canvas.toBlob(done, "image/png"));
  }
  ui.save.addEventListener("click", async () => { if (ui.save.disabled) return; ui.save.disabled = true; try { const blob = await file(); if (!blob) throw new Error("no picture"); const name = await host.save(`${titleOf(kept.rooms, room(), words)}.png`, new Uint8Array(await blob.arrayBuffer())); if (name) say(`Saved as ${name}.`); } catch (error) { console.warn("room picture", error); say("The picture could not be saved. Please try again.", "error"); } finally { ui.save.disabled = false; } });

  /** What was said of "the bed" is about the bed that is there. */
  const meant = wish => { const here = room(); return !here || !wish.things?.some(({ near }) => near) ? wish : { ...wish, ...(wish.things && { things: wish.things.map(one => one.near ? { ...one, near: kindIn(here, one.near) } : one) }) }; };
  /**
   * ROOM-REAL-1: sizes, walls, doors, swaps and questions in plain words. It is
   * tried on a copy, so what can't be done leaves the plan as it was.
   * @returns {{ text, kind, ok }} what came of it
   */
  function real(wish) {
    const how = { metric: metric(), locale }, here = room(), other = kept.rooms.length - 1, show = () => { starting = false; picked = null; trial = fresh = false; past = []; store(); render(); if (look !== "plan") scene?.show(room()); return { ok: true, text: `Here is your ${titleOf(kept.rooms, room()).toLowerCase()}, ${showLength(room().w, how)} by ${showLength(room().d, how)}.` }; };
    if (wish.real === "unit") { kept.metric = wish.metric; store(); hints(); render(); return { ok: true, text: wish.metric ? "Every measure is in meters now." : "Every measure is in feet and inches now." }; }
    if (wish.real === "fresh") { ui.more.click(); return { ok: true, text: "Choose the next room and its size. The others are kept." }; }
    if (!here) return { text: roomTalkAnswer(wish, { room: null }, how) };
    if (wish.real === "go") { if (!other) return { text: "This is the only room so far. Press New room, or say “plan a bedroom, 12 by 14 feet”." }; kept.at = wish.to === "first" ? 0 : wish.to === "last" ? other : (kept.at + (wish.to === "previous" ? other : 1)) % (other + 1); return show(); }
    if (wish.real === "drop") { const name = titleOf(kept.rooms, here).toLowerCase(); ui.drop.click(); return { ok: true, text: `Your ${name} is deleted. “Undo that” brings it back.` }; }
    if (wish.real === "light") { evening = wish.evening; if (scene) scene.evening = evening; starting = false; if (look === "plan") void openLook("above"); else render(); return { ok: true, text: evening ? "Here is the room in the evening, in 3D." : "Here is the room by day, in 3D." }; }
    const copy = JSON.parse(JSON.stringify(here)), { resize: size, changed: did, picked: on, ...told } = doReal(copy, wish, { ...how, picked, sample });
    if (size) { starting = false; fresh = false; if (!resize(...size)) return { ok: false, text: ui.said.textContent }; } else if (did) { starting = false; if (look !== "plan") void openLook("plan"); mark(); Object.assign(here, copy); picked = on ?? null; changed(); } return told;
  }
  function carry(said) {
    const wish = meant(said);
    if (wish.wrong) { if (room()) say(`A room can be from ${long(SMALLEST)} to ${long(LARGEST)} wide.`, "error"); return room(); }
    if (wish.real) { const { text, ok } = real(wish); if (text) say(text, ok ? "" : "error"); return room(); }
    if (wish.look) { if (room()) { starting = false; void openLook(wish.look); } } else if (wish.undo) undo();
    else if (wish.add) { if (!room()) return null; starting = false; swap = {};
      for (const { many, kind, w, d, h, name, wall, near, extra } of wish.things) for (let at = 0; at < many; at++) {
        // ROOM-SAMPLE-1: the bed that only came with the room makes way for the one that was asked for.
        const old = many === 1 && !extra ? sampleFor(room(), kind, sample) : null;
        if (old?.kind === kind && !w && !d && !near) { picked = old.id; swap = { kept: kind }; changed(); sample.add(old.id); say(words(`${nameOf(old)} is in the room already.`)); continue; }
        if (old) { mark(); room().items = room().items.filter(one => one !== old); sample.delete(old.id); if (old.kind !== kind) swap = { out: old.kind }; }
        put(kind, { ...(w && { w }), ...(d && { d }), ...(h && { h }), ...(name && { name, wall }), ...(near && { near }), ...(old && !near && { at: [old.x, old.y] }) }, !!old);
      } }
    else if (!wish.kind && wish.w && room()) resize(wish.w, wish.d);
    else if (wish.again && kept.rooms.some(({ kind }) => kind === wish.kind)) { const at = room()?.kind === wish.kind ? kept.at : kept.rooms.findLastIndex(({ kind }) => kind === wish.kind); if (at !== kept.at) { kept.at = at; picked = null; trial = fresh = false; past = []; store(); } starting = false; render(); }
    else if (wish.kind) {
      const next = newRoom(wish.kind, wish.w, wish.d); group = KINDS[wish.kind].group; if (!wish.things && !wish.fit) furnish(next); sample = new Set(next.items.map(({ id }) => id)); if (wish.all) Object.assign(next, packs(next, wish.all).room); if (!begin(next, { asTrial: !!wish.fit })) return room();
      let tight = false; for (const { many, kind, w, d, h, name, wall, near } of wish.all ? [] : wish.fit ? [wish.fit] : wish.things ?? []) for (let at = 0; at < many && next.items.length < MOST_THINGS; at++) tight = !addThing(next, kind, { ...(w && { w }), ...(d && { d }), ...(h && { h }), ...(name && { name, wall }), ...(near && { near }) }).fits || tight; next.items.sort((a, b) => Number(THINGS[b.kind].flat === true) - Number(THINGS[a.kind].flat === true)); store(); render(); if (tight) say("Not everything has a free place. What is in the way is outlined in red.", "error");
    }
    return room();
  }
  new view.ResizeObserver(() => plan()).observe(ui.stage); restWhenClosed(root, ui.canvas, () => { if (!scene) return false; scene.dispose(); scene = pending = null; if (look !== "plan") look = "plan"; return true; });
  return {
    get isOpen() { return root.open; }, get look() { return look; }, get scene() { return scene; }, get how() { return { metric: metric(), locale }; },
    get room() { return room(); },
    /** What an ask in the chat comes to, before the page opens: a kept bedroom gives its size to "will it fit in my bedroom". */
    plan(asked) { if (asked.again && !kept.rooms.some(({ kind }) => kind === asked.kind)) asked = { kind: asked.kind }; const mine = asked.fit && !asked.w && !asked.wrong ? kept.rooms.find(({ kind }) => kind === asked.kind) : null, wish = mine ? { ...asked, w: mine.w, d: mine.d } : asked, none = wish.wrong || wish.fit && !wish.w || wish.add && !room(); const bare = none ? null : wish.kind && !wish.again ? newRoom(wish.kind, wish.w, wish.d) : room(); return { wish, room: bare, opens: !none, ...(bare && wish.all && { packed: packs(bare, wish.all) }) }; },
    forget() { kept = forget(host.storage); past = []; picked = null; trial = fresh = false; look = "plan"; if (root.open) render(); },
    empty, undo,
    open(wish = {}) { if (!root.open) root.showModal(); starting = !kept.rooms.length; if (look !== "plan") look = "plan"; scene?.stop(); clearTimeout(saying); saying = 0; ui.said.textContent = ""; render(); root.scrollTop = 0; ui.side.scrollTop = 0; root.querySelector("h2").focus({ preventScroll: true }); return carry(wish); },
    /** ROOM-TALK-1: does what was said in the chat. Questions are answered there, a change is shown on the page. @returns {{ text, kind }} */
    talk(said) { const told = this.answer(said); return { ...told, on: picked !== null }; },
    answer(said) {
      const wish = meant(said), here = room(); if (picked === null && here?.items.length === 1) picked = here.items[0].id;
      const before = here && JSON.stringify(here), had = past.length, how = { metric: metric(), locale }, named = here && titleOf(kept.rooms, here).toLowerCase(), asked = one => ({ w: one.w ?? THINGS[one.kind].w, d: one.d ?? THINGS[one.kind].d });
      if (!here && wish.w && !wish.kind) { if (!root.open) this.open(); const made = carry({ kind: "empty", w: wish.w, d: wish.d }); return { text: made ? `I started a room, ${long(made.w)} by ${long(made.d)}. Say what stands in it, like “add a bed and a desk”.` : roomTalkAnswer(wish, { room: null }, how) }; }
      if (wish.real) {
        // What can't be done is said in the chat, and the page doesn't open over it.
        const ask = wish.real === "ask", tried = !here && wish.real !== "fresh" || ask || root.open || ["unit", "fresh", "drop", "light"].includes(wish.real) ? { ok: !ask } : wish.real === "go" ? { ok: kept.rooms.length > 1 } : doReal(JSON.parse(JSON.stringify(here)), wish, { ...how, picked, sample });
        if (tried.ok && !root.open && (here || wish.real === "fresh")) { const pick = picked; this.open(); picked = pick; } if (tried.ok === false && tried.text) return { kind: tried.kind ?? "", text: tried.text };
        const done = real(wish); if (!ask && done.text) say(done.text, done.ok ? "" : "error"); return { kind: done.kind ?? "", text: done.text };
      }
      if (!here || wish.tell || wish.size || wish.wrong) return { text: roomTalkAnswer(wish, { room: here, named, ...(wish.size && { thing: thing() }) }, how) };
      // Furniture that only came with the room is nobody's own yet, so it is not in the way. Nor is what was only asked about, unless it is to fit beside it.
      const bare = fresh || trial && !wish.too;
      if (wish.all) { const tried = bare ? packs({ ...here, items: [] }, wish.all) : (() => { const copy = JSON.parse(JSON.stringify(here)), left = []; for (const { many, kind, ...more } of wish.all) for (let at = 0; at < many; at++) { const { item, fits } = addThing(copy, kind, more); if (!fits) { copy.items = copy.items.filter(one => one !== item); left.push({ kind, ...more }); } } return { left }; })(); return { kind: "", text: bare ? roomplanAnswer(wish, here, how, { packed: tried }).replace(/ Here is the room to scale.*$/, "") : roomTalkAnswer(wish, { room: here, named, fits: !tried.left.length, left: tried.left }, how) }; }
      if (wish.fit && bare) return { kind: wish.fit.kind, text: roomplanAnswer(wish, here, how).replace(" Here is the room to scale.", "") };
      if (wish.fit) { const item = make(here, wish.fit.kind, asked(wish.fit)); return { kind: wish.fit.kind, text: roomTalkAnswer(wish, { room: here, named, fits: THINGS[item.kind].flat ? !!fitsIn(here, item) : !!findSpot(here, item), bare: !!fitsIn(here, item) }, how) }; }
      if (wish.undo && !had) return { text: roomTalkAnswer(wish, { room: here, named, done: false }, how) };
      const pick = picked; if (!root.open) this.open(); picked = pick; carry(wish); if (wish.save) ui.save.click();
      const after = room(), put = after?.items.find(({ id }) => id === picked), near = wish.things?.[0]?.near, there = !!near && !!put && standsBy(after, put, near), first = after && troubles(after).find(({ kind }) => kind !== "window"), trouble = !first ? "" : first.kind === "over" ? `${nameOf(first.a)} and ${nameOf(first.b).toLowerCase()} are in the same place, outlined in red.` : `${nameOf(first.a)} stands where the door opens.`;
      return { kind: wish.things?.at(-1)?.kind.replace("box", "") ?? "", text: roomTalkAnswer(wish, { room: after, named: after ? titleOf(kept.rooms, after).toLowerCase() : "", trouble, there, ...(wish.add && swap), ...(wish.things?.[0].name && put && { usual: usualSize(put, how) }), done: JSON.stringify(after) !== before }, how) };
    },
    /** Words spoken while the page is open. @returns whether they were for the plan */
    hear(text) { if (!root.open) return false; const wish = hearRoomplan(text, { region: host.region, kind: thing()?.kind }); if (!wish || wish.fit || wish.real === "ask") return false; carry(wish); return true; },
  };
}
