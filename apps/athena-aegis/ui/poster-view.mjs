/**
 * POSTER-1: the page. Konva (ui/vendor/konva, MIT) moves, resizes and turns
 * what lies on the sheet, with a mouse or a finger; every thing is painted by
 * poster-logic.mjs, so the saved poster is the one on the screen. The poster
 * that is being made stays on the device (KEEP-WORK-1); nothing of it is sent.
 */
import { openPicture, pictureWords } from "./document-source.mjs";
import { openLights, paintGround } from "./poster-light.mjs";
import { DESIGNS, DRAWINGS, FONTS, PALETTES, SHAPES, WIDE, asPoster, colorOf, fitting, fontOf, forgetWidths, freeSpot, isEmpty, layWords, newId, newPoster, paintPoster, paintThing, redesign, reshape, resized, roomFor, ruler, snap, writtenOn } from "./poster-logic.mjs";
import { whenWith } from "./page-next.mjs";
import { pdfLibrary } from "./pdf-library.mjs";

const GOLD = "#f1cc74", STEPS = 60, MARGIN = 22, PAGES = Object.freeze({ letter: [612, 792], a4: [595.28, 841.89] });
/** A file's name from the biggest words on the poster. */
export const fileName = (title, fallback) => String(title ?? "").replace(/[<>:"/\\|?*\p{C}]/gu, " ").replace(/\s+/g, " ").replace(/^[\s.]+|[\s.]+$/g, "").slice(0, 50).trim() || fallback;

/**
 * @param host.save(name, bytes) resolves to the file's name, or null when the owner changed their mind
 * @param host.work createKeptWork: where the poster stays when the app is closed
 * @param host.translate a text into the app's language  @param host.paper "letter" or "a4"  @param host.phone keeps pictures smaller
 */
export function createPosterView(root, host) {
  const document = root.ownerDocument, view = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-ps]")].map(node => [node.dataset.ps, node])), { translate, paper } = host, photos = new Map(), ruling = document.createElement("canvas").getContext("2d");
  let poster = null, wanted, chosen = null, before = [], lately = { kind: "", at: 0 }, saying = 0, saving = false, frame = 0, stage = null, sheet = null, handles = null, nodes = new Map(), lines = [], scale = 1, lettered = false, lights = new Map(), ground = null, held = null, asked = null, engine = null, fields = "";
  const copy = () => structuredClone(poster), thingOf = id => poster?.things.find(thing => thing.id === id) ?? null, one = () => thingOf(chosen);
  const say = (text = "", tone = "") => { clearTimeout(saying); ui.said.textContent = text; ui.said.dataset.tone = tone; if (text) saying = setTimeout(() => say(""), 9000); };
  /** What was there before a change, for Undo. The same kind of change again within a second is one change. */
  function remember(kind = "", was = copy()) { const now = view.performance.now(), same = kind && kind === lately.kind && now - lately.at < 1000; lately = { kind, at: now }; if (!same && was) { before.push(was); if (before.length > STEPS) before.shift(); } ui.undo.disabled = !before.length; }
  function change(kind, how, options) { remember(kind); how(); render(options); }

  /* ── The sheet ─────────────────────────────────────────────── */
  const paints = () => ({ palette: poster.palette, photos, lights, ghosts: "faint", translate });
  /** The paper, painted once and used while things are dragged over it. */
  function groundOf() {
    const wide = Math.round(WIDE * scale * Math.min(2, view.devicePixelRatio || 1)), key = [poster.design, poster.palette, poster.high, wide].join(); if (ground?.key === key) return ground.canvas;
    const canvas = ground?.canvas ?? document.createElement("canvas"); canvas.width = wide; canvas.height = Math.round(wide * poster.high / WIDE); const c = canvas.getContext("2d"); c.scale(wide / WIDE, wide / WIDE); paintGround(c, poster.design, poster.palette, PALETTES[poster.palette], WIDE, poster.high); ground = { key, canvas }; return canvas;
  }
  /** Handles in the look of the app: light, round, large enough for a finger. */
  const touch = () => view.matchMedia("(pointer:coarse)").matches;
  async function build() {
    engine ??= import("./vendor/konva/konva.min.mjs"); const { Konva, Transformer } = await engine; if (stage) return;
    Konva.pixelRatio = Math.min(2, view.devicePixelRatio || 1); Konva.hitOnDragEnabled = false;
    stage = new Konva.Stage({ container: ui.sheet, width: 10, height: 10 }); sheet = new Konva.Layer(); const above = new Konva.Layer(); stage.add(sheet, above);
    const size = touch() ? 20 : 13;
    handles = new Transformer({ anchorSize: size, anchorCornerRadius: size / 2, anchorFill: "#fdfaf0", anchorStroke: "#8a6a1f", anchorStrokeWidth: 1.5, borderStroke: GOLD, borderStrokeWidth: 2, rotateAnchorOffset: touch() ? 34 : 28, rotationSnaps: [0, 90, 180, 270], rotationSnapTolerance: 4, flipEnabled: false, ignoreStroke: true, boundBoxFunc: (was, next) => next.width < 22 || next.height < 14 ? was : next });
    above.add(new Konva.Shape({ listening: false, name: "guides", sceneFunc(c) { c.setAttr("strokeStyle", "#e0439a"); c.setAttr("lineWidth", 1.5); c.setLineDash([6, 5]); c.beginPath(); for (const [way, at] of lines) if (way === "x") { c.moveTo(sheet.x() + at * scale, sheet.y()); c.lineTo(sheet.x() + at * scale, sheet.y() + poster.high * scale); } else { c.moveTo(sheet.x(), sheet.y() + at * scale); c.lineTo(sheet.x() + WIDE * scale, sheet.y() + at * scale); } c.stroke(); } }), handles);
    // Pressed beside everything, nothing is chosen any more.
    stage.on("click tap", event => { if (event.target === stage || event.target.name() === "paper") choose(null); });
    stage.on("dblclick dbltap", event => { const thing = thingOf(event.target.id()); if (!thing) return; if (thing.type === "photo") pick(); else if ("text" in thing) ui.words.querySelector(`[data-of="${thing.id}"]`)?.focus(); });
    stage.on("mouseover mouseout", event => { ui.sheet.style.cursor = event.type === "mouseover" && thingOf(event.target.id()) ? "move" : ""; });
    handles.on("transformstart", () => { held = copy(); }); handles.on("transformend", () => { remember("", held); held = null; settle(one()); render(); });
    sheet.add(new Konva.Shape({ name: "paper", sceneFunc(c) { if (!poster) return; c._context.drawImage(groundOf(), 0, 0, WIDE, poster.high); }, hitFunc(c, node) { c.beginPath(); c.rect(0, 0, WIDE, poster?.high ?? 0); c.closePath(); c.fillStrokeShape(node); }, fill: "#fff" }));
    nodes.make = thing => {
      const node = new Konva.Shape({ id: thing.id, sceneFunc(c, self) { const now = thingOf(self.id()); if (now) paintThing(c._context, now, paints()); }, hitFunc(c, self) {
        const now = thingOf(self.id()); if (!now) return; const grow = Math.max(0, (touch() ? 24 : 14) / scale - Math.min(now.w, now.h)) / 2; c.beginPath(); c.rect(-grow, -grow, now.w + 2 * grow, now.h + 2 * grow); if (now.type === "frame") { const line = now.line + 14; c.rect(now.w - line, line, 2 * line - now.w, now.h - 2 * line); } c.closePath(); c.fillStrokeShape(self); }, fill: "#fff" });
      node.on("mousedown touchstart", () => { if (chosen !== node.id()) choose(node.id()); });
      node.on("dragstart", () => { held = copy(); }); node.on("dragmove", () => { const now = thingOf(node.id()), place = snap({ ...now, x: node.x(), y: node.y() }, poster, 8 / scale); now.x = place.x; now.y = place.y; lines = place.lines; node.position({ x: now.x, y: now.y }); });
      node.on("dragend", () => { lines = []; const now = thingOf(node.id()); now.x = Math.min(WIDE, Math.max(0, now.x)); now.y = Math.min(poster.high, Math.max(0, now.y)); remember("", held); held = null; render({ words: false }); });
      node.on("transform", () => { const now = thingOf(node.id()), byX = node.scaleX(), byY = node.scaleY(), side = /middle/.test(handles.getActiveAnchor() ?? ""); now.turn = Math.round(node.rotation() * 10) / 10; now.x = node.x(); now.y = node.y(); now.w = Math.max(24, now.w * byX); now.h = Math.max(12, now.h * byY); if (now.size && !side) now.size *= byX; node.scale({ x: 1, y: 1 }); place(node, now); });
      return node;
    };
  }
  function place(node, thing) { node.setAttrs({ x: thing.x, y: thing.y, width: thing.w, height: thing.h, offsetX: thing.w / 2, offsetY: thing.h / 2, rotation: thing.turn, draggable: !thing.fixed || thing.id === chosen && thing.type !== "photo" }); }
  function draw() {
    frame = 0; if (!root.open || !poster || ui.work.hidden || !stage) return; const wide = ui.stage.clientWidth, high = ui.stage.clientHeight; if (!wide || !high) return;
    // WALL-3D-1: the rail and its clips need the room above the sheet that the page gives as padding.
    const margin = touch() ? 14 : MARGIN, rail = Math.max(margin, parseFloat(view.getComputedStyle(ui.stage).paddingTop) || 0); scale = Math.min((wide - 2 * margin) / WIDE, (high - rail - margin) / poster.high); stage.size({ width: wide, height: high }); const x = Math.round((wide - WIDE * scale) / 2), y = Math.round(rail + (high - rail - margin - poster.high * scale) / 2); ui.stage.style.setProperty("--sheet-w", `${Math.round(WIDE * scale)}px`); ui.stage.style.setProperty("--sheet-top", `${y}px`); sheet.setAttrs({ x, y, scaleX: scale, scaleY: scale, clipX: 0, clipY: 0, clipWidth: WIDE, clipHeight: poster.high });
    const now = new Set(poster.things.map(({ id }) => id)); for (const [id, node] of nodes) if (!now.has(id)) { node.destroy(); nodes.delete(id); }
    poster.things.forEach((thing, at) => { let node = nodes.get(thing.id); if (!node) { node = nodes.make(thing); nodes.set(thing.id, node); sheet.add(node); } place(node, thing); node.zIndex(at + 1); });
    const thing = one(), node = thing && nodes.get(thing.id); handles.nodes(node ? [node] : []);
    if (thing) { const corners = ["top-left", "top-right", "bottom-left", "bottom-right"], plain = thing.type === "photo" || thing.type === "band" || thing.type === "frame", thin = thing.h * scale < (touch() ? 52 : 34); handles.setAttrs({ keepRatio: true, rotateEnabled: thing.type !== "strip" && !(thing.type === "photo" && thing.fixed), enabledAnchors: thing.type === "strip" ? ["top-center"] : thing.type === "drawing" ? corners : plain ? [...corners, "middle-left", "middle-right", "top-center", "bottom-center"] : thin ? ["middle-left", "bottom-right"] : [...corners, "middle-left", "middle-right"] }); }
    stage.batchDraw();
    // Where the things lie, for the proof in tests/poster-browser.mjs.
    ui.sheet.dataset.things = JSON.stringify(poster.things.map(({ id, role, type, x: left, y: top, w, h, turn }) => ({ id, role, type, turn, x: Math.round(x + left * scale), y: Math.round(y + top * scale), w: Math.round(w * scale), h: Math.round(h * scale) })));
  }
  /** An empty design is nothing to keep: the next time begins with the choice again. */
  const worth = () => poster && (Object.keys(writtenOn(poster)).length || poster.things.some(({ photo, added }) => photo || added)) ? poster : null, keepIt = () => host.work?.changed(worth);
  const later = () => { keepIt(); frame ||= view.requestAnimationFrame(draw); };
  /** Long words get a larger box, which grows downwards. */
  function settle(thing) { if (thing?.type !== "words" || !thing.text.trim() || !lettered) return; const h = roomFor(thing, thing.caps ? thing.text.trim().toLocaleUpperCase() : thing.text.trim(), ruler(ruling, thing.font), poster.high * .6); if (h > thing.h) { const top = Math.min(thing.y - thing.h / 2, poster.high - h); thing.y = Math.max(0, top) + h / 2; thing.h = h; } }

  /* ── The controls ──────────────────────────────────────────── */
  const swatch = (color, at) => { const button = document.createElement("button"); button.type = "button"; button.dataset.color = color; button.style.setProperty("--swatch", colorOf(color, poster.palette)); button.setAttribute("aria-label", `Color ${at + 1}`); return button; };
  function drawFields() {
    const list = poster.things.filter(thing => "text" in thing), key = list.map(({ id }) => id).join();
    if (key !== fields) { fields = key; ui.words.replaceChildren(...list.map(thing => { const label = document.createElement("label"), name = document.createElement("span"), area = document.createElement("textarea"); name.textContent = thing.label; area.rows = 1; area.dataset.of = thing.id; area.maxLength = thing.type === "strip" ? 60 : 600; area.translate = false; area.autocomplete = "off"; label.append(name, area); return label; })); }
    for (const area of ui.words.querySelectorAll("textarea")) { const thing = thingOf(area.dataset.of); if (area.value !== thing.text) area.value = thing.text; area.style.height = "auto"; area.style.height = `${area.scrollHeight + 2}px`; }
  }
  function render({ words = true } = {}) {
    keepIt(); const on = !!poster && ui.start.hidden; ui.work.hidden = !on; ui.back.hidden = !poster; ui.clear.hidden = !poster || !Object.keys(writtenOn(poster)).length; ui.undo.disabled = !before.length; if (!on) return; if (!one()) chosen = null; const thing = one(), text = thing && "text" in thing;
    ui.one.dataset.idle = String(!thing); for (const button of ui.one.querySelectorAll("button")) button.disabled = !thing; const still = thing?.type === "strip" || thing?.fixed && thing.type === "photo"; ui.larger.disabled = ui.smaller.disabled = ui.turn.disabled = !thing || still; ui.copy.disabled = !thing || still;
    ui.front.disabled = !thing || poster.things.at(-1) === thing;
    ui.this.hidden = !thing; ui.fonts.hidden = thing?.type !== "words"; ui.picture.hidden = thing?.type !== "photo"; ui.colors.hidden = !thing || thing.type === "photo"; ui.thisName.textContent = !thing ? "" : text ? "These words" : thing.type === "photo" ? "This photo" : "This drawing"; ui.pickWords.textContent = thing?.photo ? "Another photo" : "Choose a photo";
    for (const button of ui.fonts.children) button.setAttribute("aria-pressed", String(button.dataset.font === thing?.font));
    if (thing && thing.type !== "photo") { const roles = ["ink", "accent", "on", "paper", "soft", "#ffffff", "#111111"].filter((color, at, all) => all.findIndex(other => colorOf(other, poster.palette) === colorOf(color, poster.palette)) === at), own = roles.some(color => colorOf(color, poster.palette) === colorOf(thing.color, poster.palette)); if (ui.swatches.dataset.of !== poster.palette) { ui.swatches.replaceChildren(...roles.map(swatch)); ui.swatches.dataset.of = poster.palette; } for (const button of ui.swatches.children) button.setAttribute("aria-pressed", String(colorOf(button.dataset.color, poster.palette) === colorOf(thing.color, poster.palette))); ui.own.value = colorOf(thing.color, poster.palette); ui.own.dataset.on = String(!own); }
    for (const button of ui.palettes.children) button.setAttribute("aria-pressed", String(button.dataset.palette === poster.palette)); for (const button of ui.shapes.children) button.setAttribute("aria-pressed", String(button.dataset.shape === poster.shape));
    if (words) drawFields(); for (const area of ui.words.querySelectorAll("textarea")) area.parentElement.dataset.on = String(area.dataset.of === chosen); later();
  }
  function choose(id) { if (chosen === id) return; chosen = id; if (id) ui.sheet.focus({ preventScroll: true }); render({ words: false }); if (id) ui.this.scrollIntoView({ block: "nearest" }); if (id) ui.words.querySelector(`[data-of="${id}"]`)?.scrollIntoView({ block: "nearest" }); }
  function show(page) { ui.start.hidden = page !== "start"; if (page === "start") { chosen = null; paintList(); } render(); }
  function begin(next) { if (poster) remember(); poster = next; wanted = undefined; chosen = null; for (const thing of poster.things) settle(thing); lately = { kind: "", at: 0 }; show("work"); }

  /** The small pictures of the designs, with the words the owner has already written. */
  function paintList() {
    for (const button of ui.designs.children) { const id = button.dataset.design, canvas = button.querySelector("canvas"), sample = poster ? redesign(poster, id, { paper, translate }) : newPoster(id, { paper, translate }), wide = 300; canvas.width = wide; canvas.height = Math.round(wide * sample.high / WIDE); const c = canvas.getContext("2d"); c.scale(wide / WIDE, wide / WIDE); paintPoster(c, sample, { photos, lights, ghosts: "full", translate }); }
  }
  /** The signs on their buttons, solid like those on the sheet. */
  function signs() { for (const button of ui.drawings.children) { const art = button.dataset.art; if (!lights.has(art)) continue; const canvas = document.createElement("canvas"); canvas.width = canvas.height = 96; canvas.setAttribute("aria-hidden", "true"); canvas.getContext("2d").scale(.96, .96); paintThing(canvas.getContext("2d"), { type: "drawing", art, w: 100, h: 100, color: "accent" }, { palette: "night", lights }); button.replaceChildren(canvas); } }
  async function letters() { if (lettered) return; await Promise.race([Promise.all([openLights(document, Object.keys(DRAWINGS)).then(all => { lights = all; signs(); }), ...Object.keys(FONTS).map(font => document.fonts.load(fontOf(font, 60)))]), new Promise(done => setTimeout(done, 2500))]).catch(() => {}); forgetWidths(); lettered = true; }

  /* ── Photos ────────────────────────────────────────────────── */
  const pick = () => ui.file.click();
  async function opened(file) {
    const side = host.phone ? 1800 : 2600; let image = await openPicture(file, view); const long = Math.max(image.width, image.height); if (long > side) { const small = await view.createImageBitmap(image, { resizeWidth: Math.max(1, Math.round(image.width * side / long)), resizeHeight: Math.max(1, Math.round(image.height * side / long)), resizeQuality: "high" }); image.close(); image = small; }
    return image;
  }
  /** KEEP-WORK-1: the poster from before the app was closed. Its words are there at once, its photos one by one. */
  async function restore() {
    poster = asPoster(host.work?.read(work => work.things.map(({ photo }) => photo).filter(Boolean))); const mine = poster; if (!mine) return;
    for (const id of new Set(mine.things.map(({ photo }) => photo).filter(Boolean))) {
      try { const file = await host.work.file(id); if (!file) throw Error("gone"); photos.set(id, await opened(file)); }
      catch { if (poster === mine) { mine.things = mine.things.filter(thing => thing.photo !== id || !thing.added); for (const thing of mine.things) if (thing.photo === id) thing.photo = null; } }
      if (root.open && ui.start.hidden) render(); else if (root.open) paintList();
    }
  }
  async function take(file, { into = null, big = false } = {}) {
    try {
      const image = await opened(file), id = newId(); photos.set(id, image); void host.work?.photo(id, file); if (!poster) { asked = id; return paintList(); } remember();
      const place = into ?? (one()?.type === "photo" ? one() : poster.things.find(thing => thing.type === "photo" && !thing.photo));
      if (place) { place.photo = id; if (poster.design === "caption" && place.fixed && place.w === WIDE) { const things = poster.things; poster = reshape(poster, "square", { high: Math.round(WIDE * Math.min(1.8, Math.max(.5, image.height / image.width))) }); poster.shape = "own"; if (things.length !== poster.things.length) poster.things = things; } }
      else { const w = big ? 720 : 460, h = Math.min(poster.high * (big ? .62 : .5), w * image.height / image.width), thing = { type: "photo", id: newId(), x: 500, y: big ? poster.high * .62 : poster.high / 2, w, h, turn: 0, photo: id, added: true }; poster.things.push(thing); chosen = thing.id; }
      say(""); render();
    } catch (error) { say(pictureWords(error), "error"); }
  }

  /* ── The buttons ───────────────────────────────────────────── */
  const chip = (text, data, value) => { const button = document.createElement("button"); button.type = "button"; button.dataset[data] = value; button.textContent = text; return button; };
  for (const [id, { name }] of Object.entries(DESIGNS)) { const button = document.createElement("button"), frame = document.createElement("span"), words = document.createElement("strong"); button.type = "button"; button.className = "ps-design"; button.dataset.design = id; words.textContent = name; frame.append(document.createElement("canvas")); button.append(frame, words); ui.designs.append(button); }
  for (const [id, { name }] of Object.entries(FONTS)) ui.fonts.append(chip(name, "font", id));
  for (const [id, { name }] of Object.entries(SHAPES)) ui.shapes.append(chip(name, "shape", id));
  for (const [id, { name, paper: back, accent, ink }] of Object.entries(PALETTES)) { const button = chip("", "palette", id); button.title = name; button.setAttribute("aria-label", name); button.style.background = `linear-gradient(135deg,${back} 0 50%,${accent} 50% 76%,${ink} 76%)`; ui.palettes.append(button); }
  for (const [id, { name, parts }] of Object.entries(DRAWINGS)) { const button = chip("", "art", id), svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); button.title = name; button.setAttribute("aria-label", name); svg.setAttribute("viewBox", "0 0 100 100"); svg.setAttribute("aria-hidden", "true"); for (const [path, as] of parts) if (as !== "shine") { const node = document.createElementNS("http://www.w3.org/2000/svg", "path"); node.setAttribute("d", path); node.setAttribute("class", as === "line" ? "ps-line" : as ? "ps-second" : "ps-fill"); svg.append(node); } button.append(svg); ui.drawings.append(button); }
  ui.designs.addEventListener("click", event => { const id = event.target.closest("button")?.dataset.design; if (!id) return; begin(poster ? redesign(poster, id, { paper, translate }) : newPoster(id, { paper, translate, photo: asked, palette: wanted })); asked = null; if (id === "caption" && !poster.things[0].photo) pick(); });
  ui.words.addEventListener("focusin", event => { const id = event.target.dataset.of; if (id && id !== chosen) { chosen = id; render({ words: false }); } });
  ui.words.addEventListener("input", event => { const thing = thingOf(event.target.dataset.of); if (!thing) return; change(`words ${thing.id}`, () => { thing.text = event.target.value; settle(thing); }); });
  ui.fonts.addEventListener("click", event => { const font = event.target.closest("button")?.dataset.font; if (font && one()) change("", () => { one().font = font; settle(one()); }); });
  ui.swatches.addEventListener("click", event => { const color = event.target.closest("button")?.dataset.color; if (color && one()) change("", () => { one().color = color; }); });
  ui.own.addEventListener("input", () => { if (one()) change("color", () => { one().color = ui.own.value; }); });
  ui.palettes.addEventListener("click", event => { const id = event.target.closest("button")?.dataset.palette; if (id && id !== poster.palette) change("", () => { poster.palette = id; }); });
  ui.shapes.addEventListener("click", event => { const id = event.target.closest("button")?.dataset.shape; if (id && id !== poster.shape) change("", () => { poster = reshape(poster, id, { paper }); }); });
  const add = thing => change("", () => { const full = { id: newId(), turn: 0, added: true, ...thing }; poster.things.push(full); chosen = full.id; });
  ui.addWords.addEventListener("click", () => { add({ type: "words", label: "More words", text: "", x: 500, y: poster.high * .5, w: 600, h: 110, size: 74, font: "bold", color: "ink", align: "center" }); ui.words.querySelector(`[data-of="${chosen}"]`)?.focus(); });
  ui.addPhoto.addEventListener("click", () => { chosen = null; render({ words: false }); pick(); }); ui.pick.addEventListener("click", pick);
  ui.drawings.addEventListener("click", event => { const art = event.target.closest("button")?.dataset.art; if (art) add({ type: "drawing", art, x: 500, y: poster.high * .5, w: 200, h: 200, color: "accent" }); });
  function grow(by) { const thing = one(); if (!thing || ui.larger.disabled) return; change("size", () => { const most = Math.min(by, 1600 / thing.w, poster.high * 1.6 / thing.h), least = Math.max(most, 30 / thing.w, 14 / thing.h); thing.w *= least; thing.h *= least; if (thing.size) thing.size *= least; }); }
  function out() { if (!one()) return; change("", () => { const { role } = one(); if (role) delete poster.rest[role]; poster.things = poster.things.filter(({ id }) => id !== chosen); chosen = null; }); say("It is off the poster. Undo brings it back."); ui.sheet.focus({ preventScroll: true }); }
  function undo() { const was = before.pop(); if (!was) return; poster = was; lately = { kind: "", at: 0 }; chosen = null; say(""); if (ui.start.hidden) render(); else show("start"); }
  ui.larger.addEventListener("click", () => grow(1.12)); ui.smaller.addEventListener("click", () => grow(1 / 1.12)); ui.turn.addEventListener("click", () => change("", () => { one().turn = (one().turn + 15) % 360; }));
  ui.copy.addEventListener("click", () => { const thing = structuredClone(one()); delete thing.role; add({ ...thing, id: newId(), fixed: false, x: Math.min(WIDE - 40, thing.x + 50), y: Math.min(poster.high - 40, thing.y + 50) }); });
  ui.front.addEventListener("click", () => change("", () => { const thing = one(); poster.things = [...poster.things.filter(other => other !== thing), thing]; })); ui.out.addEventListener("click", out); ui.undo.addEventListener("click", undo);
  ui.another.addEventListener("click", () => { say(""); show("start"); ui.start.scrollTop = 0; root.querySelector("h2").focus({ preventScroll: true }); }); ui.back.addEventListener("click", () => show("work"));
  ui.clear.addEventListener("click", () => { remember(); poster = null; asked = null; show("start"); });
  ui.file.addEventListener("change", () => { const [file] = ui.file.files ?? []; ui.file.value = ""; if (file) void take(file); });
  ui.sheet.addEventListener("keydown", event => {
    const way = { ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowUp: [0, -1] }[event.key], list = poster?.things ?? []; if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "PageDown" || event.key === "PageUp" || way && !one()) { event.preventDefault(); const at = list.findIndex(({ id }) => id === chosen), by = event.key === "PageUp" ? -1 : 1; choose(list[(at + by + list.length) % list.length]?.id ?? null); const thing = one(); if (thing) say(thing.text?.trim() || thing.label || (thing.art ? DRAWINGS[thing.art].name : thing.type === "photo" ? "Photo" : "Shape")); }
    else if (way) { event.preventDefault(); if (one().type === "strip") return; const by = event.shiftKey ? 40 : 6; change("move", () => { const thing = one(); thing.x = Math.min(WIDE, Math.max(0, thing.x + way[0] * by)); thing.y = Math.min(poster.high, Math.max(0, thing.y + way[1] * by)); }, { words: false }); }
    else if (event.key === "+" || event.key === "=") grow(1.06); else if (event.key === "-") grow(1 / 1.06); else if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); out(); }
  });
  root.addEventListener("keydown", event => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z" && !event.target.closest("textarea,input")) { event.preventDefault(); undo(); } });

  /* ── Saving ────────────────────────────────────────────────── */
  async function jpeg(wide) { const canvas = document.createElement("canvas"), by = wide / WIDE; canvas.width = wide; canvas.height = Math.round(poster.high * by); const c = canvas.getContext("2d"); c.scale(by, by); paintPoster(c, poster, { photos, lights, translate }); const blob = await new Promise(done => canvas.toBlob(done, "image/jpeg", .94)); canvas.width = canvas.height = 0; if (!blob) throw Error("no picture"); return new Uint8Array(await blob.arrayBuffer()); }
  async function keep(end, make, done) {
    if (saving || !poster) return; if (poster.things.every(thing => ["band", "frame", "drawing"].includes(thing.type) || isEmpty(thing))) return say("The poster is still empty. Write something on it first."); saving = true; ui.save.disabled = ui.saveImage.disabled = true; const empty = poster.things.some(isEmpty);
    try { await letters(); const title = poster.things.find(({ role }) => role === "title")?.text, bytes = await make(); if (await host.save(`${fileName(title, translate("Poster"))}.${end}`, bytes)) say(empty ? "Saved. The places you left empty are not on it." : done); } catch { say("That could not be saved.", "error"); } finally { saving = false; ui.save.disabled = ui.saveImage.disabled = false; }
  }
  ui.save.addEventListener("click", () => keep("pdf", async () => {
    // A page at 300 points to the inch; other shapes are 8 inches wide or 10 high.
    const picture = await jpeg(host.phone ? 1900 : 2550), { PDFDocument } = await pdfLibrary(), made = await PDFDocument.create(), [short, long] = PAGES[paper], ratio = poster.high / WIDE, [width, height] = poster.shape === "tall" ? [short, long] : poster.shape === "wide" ? [long, short] : ratio > 1.25 ? [720 / ratio, 720] : [576, 576 * ratio];
    made.addPage([width, height]).drawImage(await made.embedJpg(picture), { x: 0, y: 0, width, height }); made.setProducer("Athena"); made.setCreator("Athena"); return made.save();
  }, "Saved. Open it to print it, or send it to somebody."));
  ui.saveImage.addEventListener("click", () => keep("jpg", () => jpeg(host.phone ? 1600 : 2160), "Saved as a picture. You can send it or print it now."));

  const pictures = list => [...list ?? []].filter(file => /^image\/(?!svg)/.test(file.type));
  root.addEventListener("paste", event => { const [file] = pictures(event.clipboardData?.files); if (file) { event.preventDefault(); void take(file); } });
  root.addEventListener("dragover", event => { if ([...event.dataTransfer?.types ?? []].includes("Files")) { event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = "copy"; } });
  root.addEventListener("drop", event => { event.preventDefault(); event.stopPropagation(); const [file] = pictures(event.dataTransfer?.files); if (file) void take(file); else say("That is not a picture.", "error"); });
  ui.close.addEventListener("click", () => root.close());
  // Escape first lets go of what is chosen.
  root.addEventListener("cancel", event => { if (one()) { event.preventDefault(); choose(null); } });
  root.addEventListener("close", () => { say(""); chosen = null; host.work?.save(); });
  new view.ResizeObserver(() => { if (root.open) later(); }).observe(ui.stage);

  /** PAGE-NEXT-1: what was said about this poster in the chat. @returns her words, "" for something it does not hold, or null when there is none */
  /* asked in English only */
  async function change2(wish) {
    if (!poster && wish.undo && before.length) { await api.open(); undo(); if (poster) show("work"); return "Taken back."; }
    if (wish.palette === "none") return "A poster can be yellow, blue, red, green, dark or white. Which one do you want?";
    // Said before a design was chosen: it waits for that.
    if (!poster && wish.palette) { wanted = wish.palette; await api.open(); return "It will be in that color. Choose a design."; }
    if (!poster) return null; const at = role => poster.things.find(thing => thing.role === role && "text" in thing); let told = "", do_ = null;
    if (wish.says) {
      // "2 dollars" on "Cookies 1 dollar" changes the price alone.
      const title = at("title"), money = /^[$€£]?\d+(?:[.,]\d+)?(?: (\p{L}{3,}?)s?)?$/iu.exec(wish.says), part = money && title && (money[1] ? new RegExp(`\\d+(?:[.,]\\d+)? ${money[1]}s?(?!\\p{L})`, "iu") : /[$€£]?\d+(?:[.,]\d+)?/).exec(title.text); if (!title) return "";
      const text = part && part[0].length < title.text.trim().length ? title.text.replace(part[0], () => wish.says) : wish.says; do_ = () => { title.text = text; settle(title); }; told = `It says now: ${text}.`;
    } else if (wish.set) {
      const { more, ...said } = wish.set; if (wish.part) said.when = whenWith(at("when")?.text, said.when, wish.part); const fit = fitting(poster.design, said); if (more) fit.details = [fit.details ?? (writtenOn(poster).details || ""), more].filter(Boolean).join("\n"); if (!Object.keys(fit).every(at)) return "This design has no place for that. Press “Words” on the page to add it.";
      if (Object.hasOwn(fit, "details") && !Object.hasOwn(said, "details") && !more) fit.details = [writtenOn(poster).details, fit.details].filter(Boolean).join("\n");
      do_ = () => { for (const [role, text] of Object.entries(fit)) { const thing = at(role); thing.text = text; settle(thing); } }; told = `It says now: ${Object.values(fit).join(", ").replace(/\n/g, ", ")}.`;
    } else if (wish.swap) {
      const [from, to] = wish.swap, form = new RegExp(`(?<![\\p{L}\\d])${from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\d])`, "giu"), hits = poster.things.filter(thing => "text" in thing && thing.text.search(form) >= 0); if (!hits.length) return "";
      const like = found => /^\p{Lu}/u.test(found) ? to.replace(/^\p{Ll}/u, letter => letter.toLocaleUpperCase()) : to; do_ = () => { for (const thing of hits) { thing.text = thing.text.replace(form, like); settle(thing); } }; told = `It says ${like(from.replace(/^\p{Ll}/u, letter => letter.toLocaleUpperCase()))} now.`;
    } else if (wish.size) {
      const thing = poster.things.find(one => one.role === wish.size[0] && one.font) ?? (at(wish.size[0]) ? null : at("title")); if (!thing && at(wish.size[0])) return "That stands on the strips at the bottom, as large as they allow. Say “another design” for one without them."; if (!thing?.text.trim()) return "That is not on it."; await api.open(); const by = wish.size[1], shown = one => layWords(one, one.caps ? one.text.trim().toLocaleUpperCase() : one.text.trim(), ruler(ruling, one.font)).size, now = shown(thing), next = resized(thing, poster, by, now * by);
      if (by > 1 && shown(next) < now * 1.04) return "There is no more room for it here. Make the words shorter, or press them on the poster to move them.";
      do_ = () => Object.assign(thing, next); told = by > 1 ? "It is bigger now." : "It is smaller now.";
    }
    else if (wish.ink) {
      const light = color => { const [r, g, b] = [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16) / 255).map(one => one <= .04045 ? one / 12.92 : ((one + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b + .05; };
      const own = PALETTES[poster.palette], words = poster.things.filter(thing => "text" in thing && (!wish.of || thing.role === wish.of)); if (!words.some(thing => thing.text.trim())) return "That is not on it.";
      // What stands on a colored band is read against the band, the rest against the paper.
      const seen = words.filter(thing => { const under = light(thing.color === "on" ? own.accent : own.paper), ink = light(wish.ink); return Math.max(under, ink) / Math.min(under, ink) >= 2.2; }); if (!seen.some(thing => thing.text.trim())) return "Nobody could read that color on this background. Tell me another one, or change the background first.";
      do_ = () => { for (const thing of seen) thing.color = wish.ink; }; told = `The letters are ${wish.named} now.${seen.length < words.filter(thing => thing.text.trim()).length ? " The ones on the colored band stay as they are, so they can be read." : ""}`;
    }
    else if (wish.palette) { do_ = () => { poster.palette = wish.palette; }; told = `The colors are ${translate(PALETTES[wish.palette].name)} now.`; }
    else if (wish.shape) { do_ = () => { poster = reshape(poster, wish.shape, { paper }); for (const thing of poster.things) settle(thing); }; told = `Its shape now: ${translate(SHAPES[wish.shape].name)}.`; }
    else if (wish.drop) { const thing = at(wish.drop); if (!thing?.text.trim()) return "That is not on it."; do_ = () => { thing.text = ""; delete poster.rest[wish.drop]; }; told = "It is off the poster."; }
    else if (wish.aim) { const turn = { right: 0, down: 90, left: 180, up: 270 }[wish.aim], arrow = poster.things.find(({ art }) => art === "arrow"), { x, y, s } = freeSpot(poster); do_ = () => { if (arrow) arrow.turn = turn; else poster.things.push({ type: "drawing", art: "arrow", id: newId(), x, y, w: s, h: s, turn, color: "accent", added: true }); }; told = `The arrow points ${wish.aim} now.`; }
    else if (wish.put?.art === "arrow" && poster.things.some(thing => thing.type === "drawing" && thing.art === "arrow")) return "There is an arrow on it already. Say “point it left” to turn it, or press the arrow under Add to it for one more.";
    else if (wish.put) { const { x, y, s } = freeSpot(poster), { art, sign } = wish.put, thing = art ? { type: "drawing", art, x, y, w: s, h: s, color: "accent" } : { type: "words", label: "More words", text: sign, x, y, w: s * 1.1, h: s, size: s * .8, font: "simple", color: "ink", align: "center" }; do_ = () => { poster.things.push({ id: newId(), turn: 0, added: true, ...thing }); }; told = `I put ${sign ? wish.put.name : `the ${DRAWINGS[art].name.toLowerCase()}`} on it. Drag it where you want it.`; }
    else if (wish.dropArt) { const left = poster.things.filter(({ art, text }) => art !== wish.dropArt && text?.trim() !== wish.dropArt); if (left.length === poster.things.length) return "That is not on it."; do_ = () => { poster.things = left; }; told = "It is off the poster."; }
    else if (wish.dropPhoto) { const held = poster.things.filter(({ type, photo }) => type === "photo" && photo); if (!held.length) return "There is no photo on it."; do_ = () => { for (const thing of held) thing.photo = null; poster.things = poster.things.filter(thing => !(held.includes(thing) && thing.added)); }; told = "The photo is off the poster."; }
    else if (wish.photo) { await api.open(); if (ui.start.hidden) { chosen = null; render({ words: false }); } pick(); return "Choose the photo. If nothing opens, press “A photo” on the page."; }
    else if (wish.font) { const title = at("title") ?? poster.things.find(({ type }) => type === "words"), all = Object.keys(FONTS), font = wish.font === "next" ? all[(all.indexOf(title?.font) + 1) % all.length] : wish.font; do_ = () => { for (const thing of poster.things) if (thing.type === "words" && (wish.font !== "next" || thing === title || thing.font === title?.font)) { thing.font = font; settle(thing); } }; told = `${translate(FONTS[font].name)} now.`; }
    else if (wish.move) { const [what, way] = wish.move, role = /time|date/.test(what) ? "when" : /address|place/.test(what) ? "where" : /number/.test(what) ? "phone" : /heading|words|text|^it$/.test(what) ? "title" : what, thing = /photo|picture/.test(role) ? poster.things.find(({ type }) => type === "photo") : at(role); if (!thing || thing.type === "strip") return "That is not on it, or it has its fixed place."; const by = poster.high * .06, [dx, dy] = { up: [0, -by], down: [0, by], left: [-60, 0], right: [60, 0] }[way]; do_ = () => { thing.x = Math.min(WIDE - 40, Math.max(40, thing.x + dx)); thing.y = Math.min(poster.high - 30, Math.max(30, thing.y + dy)); }; told = `I moved it ${way}. Say it again to move it further.`; }
    else if (wish.over) { await api.open(); ui.clear.click(); return "The poster is gone. Pick one to begin with, or tell me what it is for."; }
    else if (wish.undo) { if (!before.length) return ""; await api.open(); undo(); if (poster) show("work"); return "Taken back."; }
    else if (wish.save || wish.print) { await api.open(); (wish.save === "picture" ? ui.saveImage : ui.save).click(); return wish.print ? "I'm making a page of it. Open the file to print it." : "Saving it."; }
    await api.open(); change("", do_); return told;
  }
  /* for every language */
  const api = {
    change: change2, get isOpen() { return root.open; },
    /** MAKE-REAL-1: what stands on it, for what is said about it. */
    get stands() { if (!poster) return null; const words = poster.things.filter(thing => thing.role && "text" in thing); return { arts: poster.things.flatMap(({ type, art, text }) => type === "drawing" ? [art] : text && !/[\p{L}\d]/u.test(text) ? [text.trim()] : []), design: poster.design, palette: poster.palette, shape: poster.shape, texts: Object.fromEntries(words.map(({ role, text }) => [role, text])), empty: [...words.filter(isEmpty).map(({ role }) => role), ...(poster.things.some(({ type, photo }) => type === "photo" && !photo) ? ["photo"] : [])] }; }, get begun() { return !!poster; },
    /** Deleted on the Privacy page. */
    forget() { host.work?.forget(); poster = null; asked = null; before = []; photos.clear(); if (root.open) show("start"); },
    /** @param wish what parsePosterRequest found, and the photo of the chat as `file` */
    async open({ design, texts = {}, file = null, palette, big = false } = {}) {
      if (!root.open) root.showModal(); say("");
      const start = () => { wanted = palette ?? wanted; if (design) begin(newPoster(design, { paper, translate, palette: wanted, texts: fitting(design, texts) })); else show(poster && !file ? "work" : "start"); };
      start(); if (file) void take(file, { big });
      try { await Promise.all([letters(), build()]); } catch { engine = null; return say("The poster page could not be loaded. Close it and open it again.", "error"); }
      if (!root.open) return; if (ui.start.hidden) { for (const thing of poster.things) settle(thing); render(); } else paintList();
    },
  };
  void restore();
  return api;
}
