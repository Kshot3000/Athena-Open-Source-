/**
 * COLLAGE-1: the page. Photos are read here, made no larger than the picture
 * needs. The collage that is being made stays on the device with them
 * (KEEP-WORK-1); nothing of it is sent. The collage is one canvas. A photo is dragged to show another part of it, or onto
 * another photo to change places; the buttons and the keys do the same.
 */
import { openPicture, pictureWords } from "./document-source.mjs";
import { BACKS, FONTS, MOST, SHAPES, aspectOf, choices, cropOf, layoutsFor, measure, paintCollage, pan, placesFor, sizeOf, zoomBy } from "./collage-logic.mjs";

const SVG = "http://www.w3.org/2000/svg", GOLD = "#f1cc74", STEPS = 40;
const fresh = () => ({ shape: "square", layout: "fit-rows", gap: 2, round: 2, back: "white", words: "", font: "hand", photos: [] });

/**
 * @param host.save(name, bytes) resolves to the file's name, or null when the owner changed their mind
 * @param host.work createKeptWork: where the collage stays when the app is closed
 * @param host.translate for the file's name  @param host.phone keeps the photos smaller
 */
export function createCollageView(root, host) {
  const document = root.ownerDocument, view = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-clg]")].map(node => [node.dataset.clg, node])), c = ui.board.getContext("2d");
  const side = host.phone ? 1500 : 2200, long = host.phone ? 2400 : 3200;
  let state = fresh(), chosen = -1, swapping = false, drag = null, frame = 0, saying = 0, busy = 0, saving = false, soft = null, softOf = null, before = [], lately = { kind: "", at: 0 }, drawn = "", coming = [], batch = 0;
  const fingers = new Map(), photos = () => state.photos, copy = () => ({ ...state, photos: state.photos.map(photo => ({ ...photo })) });

  function say(text = "", tone = "") { clearTimeout(saying); ui.said.textContent = text; ui.said.dataset.tone = tone; if (text) saying = setTimeout(() => say(""), 9000); }
  /** What was there before a change, for Undo. The same kind of change again within a second is one change. */
  function remember(kind = "", was = copy()) { const now = view.performance.now(), same = kind && kind === lately.kind && now - lately.at < 1000; lately = { kind, at: now }; if (!same) { before.push(was); if (before.length > STEPS) before.shift(); } }

  /* The picture on the screen. */
  function fit() {
    const wide = ui.stage.clientWidth, high = ui.stage.clientHeight; if (!wide || !high) return false; const { ratio } = SHAPES[state.shape], w = Math.floor(Math.min(wide, high * ratio)), h = Math.floor(w / ratio), sharp = Math.min(2, view.devicePixelRatio || 1);
    ui.board.style.width = `${w}px`; ui.board.style.height = `${h}px`; if (ui.board.width !== Math.round(w * sharp) || ui.board.height !== Math.round(h * sharp)) { ui.board.width = Math.round(w * sharp); ui.board.height = Math.round(h * sharp); } return true;
  }
  /** The first photo, tiny and blurred: large again it is only its colours. */
  function softened() {
    const [photo] = photos(), of = photo && `${photo.id} ${photo.turn}`; if (!photo || state.back !== "soft") return null; if (softOf === of) return soft;
    soft = document.createElement("canvas"); const aspect = aspectOf(photo); soft.width = 160; soft.height = Math.max(8, Math.round(160 / aspect)); const s = soft.getContext("2d"); s.filter = "blur(9px)";
    // Painted past the edge, for the blur would let the rim run out into nothing.
    s.translate(soft.width / 2, soft.height / 2); s.scale(1.25, 1.25); s.rotate(photo.turn * Math.PI / 2); const [w, h] = photo.turn % 2 ? [soft.height, soft.width] : [soft.width, soft.height]; s.drawImage(photo.image, -w / 2, -h / 2, w, h); softOf = of; return soft;
  }
  function paint() {
    frame = 0; if (!root.open || !photos().length || !fit()) return; const { width: W, height: H } = ui.board, sharp = W / ui.board.clientWidth, over = drag?.over ?? -1;
    paintCollage(c, state, photos(), W, H, { soft: softened(), hide: over >= 0 ? drag.at : -1 });
    const { boxes, round } = measure(state, photos(), W, H), ring = (at, color) => { const { x, y, w, h } = boxes[at], line = 3 * sharp; c.lineWidth = line * 2; c.strokeStyle = "rgb(4 10 24/.75)"; c.beginPath(); c.roundRect(x + line / 2, y + line / 2, w - line, h - line, Math.min(round, w / 2, h / 2)); c.stroke(); c.lineWidth = line; c.strokeStyle = color; c.stroke(); };
    if (chosen >= 0 && over < 0) ring(chosen, GOLD);
    if (over >= 0) { ring(over, GOLD); const photo = photos()[drag.at], { w, h } = boxes[drag.at], scale = Math.min(1, 120 * sharp / Math.max(w, h)), crop = cropOf(photo, w, h), wide = w * scale, high = h * scale, by = wide / crop.w; c.save(); c.translate(drag.x * sharp - wide / 2, drag.y * sharp - high / 2); c.shadowColor = "rgb(0 0 0/.6)"; c.shadowBlur = 18 * sharp; c.fillStyle = "#fff"; c.fillRect(-2 * sharp, -2 * sharp, wide + 4 * sharp, high + 4 * sharp); c.shadowColor = "transparent"; c.beginPath(); c.rect(0, 0, wide, high); c.clip(); c.translate(-crop.x * by + crop.W * by / 2, -crop.y * by + crop.H * by / 2); c.rotate(photo.turn * Math.PI / 2); c.scale(by, by); c.drawImage(photo.image, -photo.width / 2, -photo.height / 2, photo.width, photo.height); c.restore(); }
    // Where the photos lie, for the proof in tests/collage-browser.mjs.
    ui.board.dataset.boxes = JSON.stringify(boxes.map(({ x, y, w, h }) => [x, y, w, h].map(part => Math.round(part / sharp))));
  }
  const worth = () => photos().length || coming.length ? { ...state, photos: [...photos().map(({ image, ...photo }) => photo), ...coming] } : null, keepIt = () => host.work?.changed(worth);
  const later = () => { keepIt(); frame ||= view.requestAnimationFrame(paint); };

  /* The controls. */
  function drawLayouts() {
    const { ratio } = SHAPES[state.shape], aspects = photos().map(aspectOf), key = `${state.shape} ${state.layout} ${aspects.join()}`; if (key === drawn) return; drawn = key; const [w, h] = ratio >= 1 ? [44, 44 / ratio] : [44 * ratio, 44], held = ui.layouts.contains(document.activeElement);
    ui.layouts.replaceChildren(...choices(aspects, ratio, state.layout).map((layout, at) => {
      const button = document.createElement("button"), svg = document.createElementNS(SVG, "svg"); button.type = "button"; button.dataset.layout = layout; button.setAttribute("aria-label", `Layout ${at + 1}`); button.setAttribute("aria-pressed", String(layout === state.layout)); svg.setAttribute("viewBox", `0 0 ${w} ${h}`); svg.setAttribute("aria-hidden", "true"); svg.style.width = `calc(${w}*var(--a-px))`; svg.style.height = `calc(${h}*var(--a-px))`;
      for (const [x, y, wide, high] of placesFor(layout, aspects, ratio)) { const rect = document.createElementNS(SVG, "rect"); for (const [name, value] of Object.entries({ x: x * w + 1, y: y * h + 1, width: Math.max(1, wide * w - 2), height: Math.max(1, high * h - 2), rx: 1.5 })) rect.setAttribute(name, value.toFixed(2)); svg.append(rect); }
      button.append(svg); return button;
    })); if (held) ui.layouts.querySelector("[aria-pressed=true]")?.focus();
  }
  function render({ fields = true } = {}) {
    keepIt(); const n = photos().length; ui.start.hidden = n > 0; ui.work.hidden = !n; ui.back.hidden = n > 0 || !before.some(({ photos }) => photos.length); if (!n) { chosen = -1; swapping = false; return; }
    if (chosen >= n) chosen = -1; if (chosen < 0) swapping = false;
    ui.one.dataset.idle = String(chosen < 0); for (const button of ui.one.querySelectorAll("button")) button.disabled = chosen < 0; ui.swap.disabled = chosen < 0 || n < 2; ui.swap.setAttribute("aria-pressed", String(swapping)); ui.undo.disabled = !before.length; ui.add.disabled = n >= MOST; ui.mix.hidden = n < 2;
    drawLayouts(); for (const button of ui.shapes.children) button.setAttribute("aria-pressed", String(button.dataset.shape === state.shape)); for (const button of ui.backs.children) button.setAttribute("aria-pressed", String(button.dataset.back === state.back));
    for (const name of Object.keys(FONTS)) ui[name].setAttribute("aria-pressed", String(state.font === name)); ui.fonts.hidden = !state.words.trim();
    if (fields) { ui.gap.value = state.gap; ui.round.value = state.round; ui.words.value = state.words; }
    ui.board.setAttribute("aria-label", chosen < 0 ? "Your collage. The arrows choose a photo." : `Photo ${chosen + 1} of ${n}`); later();
  }
  /** With more or fewer photos a layout made for another number gives way to her own choice. */
  function settle() { const n = photos().length; if (state.side && n === 2) state.layout = "rows-2"; else if (!layoutsFor(n).includes(state.layout)) state.layout = "fit-rows"; }
  function choose(at) { chosen = at; swapping = false; render(); }
  function change(kind, how, options) { remember(kind); how(); render(options); }
  function trade(a, b) { const list = photos(); [list[a], list[b]] = [list[b], list[a]]; for (const at of [a, b]) list[at] = { ...list[at], zoom: 1, x: .5, y: .42 }; swapping = false; chosen = b; }
  const box = at => { const { boxes } = measure(state, photos(), ui.board.clientWidth, ui.board.clientHeight); return boxes[at]; };
  const hit = (x, y) => measure(state, photos(), ui.board.clientWidth, ui.board.clientHeight).boxes.findIndex(place => x >= place.x && y >= place.y && x <= place.x + place.w && y <= place.y + place.h);
  function closer(factor, at = chosen) { if (at < 0) return; change("zoom", () => { const { w, h } = box(at); zoomBy(photos()[at], factor, w, h); }, { fields: false }); }
  function out() { if (chosen < 0) return; change("", () => { photos().splice(chosen, 1); chosen = -1; settle(); }); say("It is out. Undo brings it back."); if (photos().length) ui.board.focus({ preventScroll: true }); else ui.choose.focus({ preventScroll: true }); }
  function undo() { const was = before.pop(); if (!was) return; state = was; lately = { kind: "", at: 0 }; chosen = -1; say(""); render(); }

  async function opened(file) {
    const image = await openPicture(file, view), longest = Math.max(image.width, image.height); if (longest <= side) return image;
    const small = await view.createImageBitmap(image, { resizeWidth: Math.max(1, Math.round(image.width * side / longest)), resizeHeight: Math.max(1, Math.round(image.height * side / longest)), resizeQuality: "high" }); image.close(); return small;
  }
  /** KEEP-WORK-1: the collage from before the app was closed, photo by photo. What is done to it meanwhile waits for them. */
  async function restore() {
    const plain = value => Number.isFinite(value) && value >= 0, was = host.work?.read(({ photos }) => photos.map(({ id }) => id)); if (!was || !SHAPES[was.shape] || !BACKS[was.back] || !FONTS[was.font] || !plain(was.gap) || !plain(was.round) || typeof was.words !== "string") return;
    coming = was.photos.slice(0, MOST).filter(photo => photo.width > 0 && photo.height > 0 && photo.zoom >= 1 && [photo.turn, photo.x, photo.y].every(plain)); if (!coming.length) return;
    const mine = state = { ...fresh(), ...was, photos: [] }, all = coming, found = []; busy++; root.dataset.busy = "true"; if (root.open) say("Opening your photos…");
    for (const photo of all) { try { const file = await host.work.file(photo.id); if (file) found.push({ ...photo, image: await opened(file) }); } catch { /* one that cannot be read stays out */ } }
    coming = []; if (!--busy) delete root.dataset.busy; if (state !== mine) return; state.photos = found; settle(); if (root.open) { say(""); render(); }
  }
  /** Photos from files, read one after the other: twelve large ones at once are too much for a phone. */
  async function add(files) {
    const list = [...files].filter(Boolean); if (!list.length) return; await back; const mine = `p${Date.now().toString(36)}-${++batch}`, room = MOST - photos().length, found = []; let bad = 0, why = ""; busy++; root.dataset.busy = "true"; say("Opening your photos…");
    for (const file of list.slice(0, Math.max(0, room))) {
      try {
        const image = await opened(file), id = `${mine}-${found.length}`; void host.work?.photo(id, file);
        found.push({ id, image, width: image.width, height: image.height, turn: 0, zoom: 1, x: .5, y: .42 });
      } catch (error) { bad++; why = pictureWords(error); }
    }
    if (!--busy) delete root.dataset.busy; const left = MOST - photos().length, came = found.slice(0, left), more = list.length > room || came.length < found.length;
    if (came.length) { remember(""); photos().push(...came); settle(); }
    render(); const wrong = bad === 1 ? why : bad ? `${bad} photos could not be opened. Try a JPG or a PNG.` : "";
    say(wrong || (more ? `A collage holds ${MOST} photos, so the rest stayed out.` : photos().length === 1 ? "Add another photo, and it becomes a collage." : came.length ? "Drag a photo to move it, or onto another one to swap them." : ""), wrong ? "error" : "");
  }

  /* Finger and mouse. */
  const spot = event => { const place = ui.board.getBoundingClientRect(); return [event.clientX - place.left, event.clientY - place.top]; }, apart = () => { const [[ax, ay], [bx, by]] = [...fingers.values()]; return Math.hypot(ax - bx, ay - by); };
  ui.board.addEventListener("pointerdown", event => {
    if (event.button) return; const [x, y] = spot(event); if (fingers.size > 1) return; fingers.set(event.pointerId, [x, y]); ui.board.setPointerCapture?.(event.pointerId);
    if (fingers.size === 2 && drag) { if (drag.over >= 0) drag.over = -1; drag.pinch = apart(); drag.moved = true; return; }
    const at = hit(x, y); drag = { at, x, y, fromX: x, fromY: y, was: copy(), moved: false, over: -1, finger: event.pointerType !== "mouse", pinch: 0 };
  });
  ui.board.addEventListener("pointermove", event => {
    const [x, y] = spot(event); if (!fingers.has(event.pointerId) || !drag) { if (event.pointerType === "mouse") ui.board.style.cursor = hit(x, y) >= 0 ? "grab" : ""; return; }
    fingers.set(event.pointerId, [x, y]); if (drag.at < 0) return; const photo = photos()[drag.at], { w, h } = box(drag.at);
    if (drag.pinch) { if (fingers.size === 2) { const now = apart(); zoomBy(photo, now / drag.pinch, w, h); drag.pinch = now; later(); } return; }
    if (!drag.moved) { if (Math.hypot(x - drag.fromX, y - drag.fromY) < (drag.finger ? 8 : 4)) return; drag.moved = true; ui.board.style.cursor = "grabbing"; }
    const over = hit(x, y); drag.over = over >= 0 && over !== drag.at ? over : -1; if (drag.over < 0) pan(photo, x - drag.x, y - drag.y, w, h); drag.x = x; drag.y = y; later();
  });
  function end(event, cancelled) {
    if (!fingers.delete(event.pointerId) || !drag || fingers.size) return; const { at, over, moved, was, pinch } = drag; drag = null; ui.board.style.cursor = "";
    if (cancelled) { if (moved) state = was; return render(); }
    if (moved && at >= 0) { remember("", was); if (over >= 0 && !pinch) { state = { ...was, photos: was.photos.map(photo => ({ ...photo })) }; trade(at, over); say("Swapped."); } else chosen = at; return render(); }
    if (swapping && at >= 0 && at !== chosen) { const first = chosen; change("", () => trade(first, at)); return say("Swapped."); }
    choose(at === chosen ? -1 : at); if (ui.said.dataset.tone !== "error") say("");
  }
  ui.board.addEventListener("pointerup", event => end(event, false)); ui.board.addEventListener("pointercancel", event => end(event, true));
  // Or the browser takes the end of a drag for a flick, and eats the next press (solitaire.md).
  ui.board.addEventListener("touchmove", event => { if (event.cancelable) event.preventDefault(); }, { passive: false });
  ui.board.addEventListener("wheel", event => { const at = hit(...spot(event)); if (at < 0) return; event.preventDefault(); closer(Math.exp(-Math.max(-120, Math.min(120, event.deltaMode ? event.deltaY * 30 : event.deltaY)) * .0018), at); }, { passive: false });
  ui.board.addEventListener("keydown", event => {
    const n = photos().length, way = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]; if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (way && event.shiftKey && chosen >= 0) { event.preventDefault(); const { w, h } = box(chosen), by = 14; change("move", () => pan(photos()[chosen], event.key === "ArrowRight" ? by : event.key === "ArrowLeft" ? -by : 0, event.key === "ArrowDown" ? by : event.key === "ArrowUp" ? -by : 0, w, h), { fields: false }); }
    else if (way && swapping && n > 1) { event.preventDefault(); const from = chosen, to = (chosen + way + n) % n; change("", () => trade(from, to)); say("Swapped."); }
    else if (way) { event.preventDefault(); choose(chosen < 0 ? way > 0 ? 0 : n - 1 : (chosen + way + n) % n); }
    else if (event.key === "+" || event.key === "=") closer(1.15); else if (event.key === "-") closer(1 / 1.15); else if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); out(); }
  });
  root.addEventListener("keydown", event => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z" && event.target !== ui.words) { event.preventDefault(); undo(); } });

  /* The buttons. */
  for (const [id, { name }] of Object.entries(SHAPES)) { const button = document.createElement("button"); button.type = "button"; button.dataset.shape = id; button.textContent = name; ui.shapes.append(button); }
  for (const [id, { name, fill }] of Object.entries(BACKS)) { const button = document.createElement("button"); button.type = "button"; button.dataset.back = id; button.title = name; button.setAttribute("aria-label", name); if (id !== "soft") button.style.setProperty("--swatch", fill); ui.backs.append(button); }
  ui.layouts.addEventListener("click", event => { const layout = event.target.closest("button")?.dataset.layout; if (layout && layout !== state.layout) change("", () => { state.layout = layout; }); });
  ui.shapes.addEventListener("click", event => { const shape = event.target.closest("button")?.dataset.shape; if (shape && shape !== state.shape) change("", () => { state.shape = shape; }); });
  ui.backs.addEventListener("click", event => { const back = event.target.closest("button")?.dataset.back; if (back && back !== state.back) change("", () => { state.back = back; }); });
  for (const name of ["gap", "round"]) ui[name].addEventListener("input", () => change(name, () => { state[name] = Number(ui[name].value); }, { fields: false }));
  ui.words.addEventListener("input", () => change("words", () => { state.words = ui.words.value; }, { fields: false }));
  for (const name of Object.keys(FONTS)) ui[name].addEventListener("click", () => change("", () => { state.font = name; }));
  ui.mix.addEventListener("click", () => change("", () => { const list = photos(), was = list.map(({ id }) => id).join(); do for (let at = list.length - 1; at > 0; at--) { const other = Math.floor(Math.random() * (at + 1)); [list[at], list[other]] = [list[other], list[at]]; } while (list.map(({ id }) => id).join() === was); chosen = -1; }));
  ui.closer.addEventListener("click", () => closer(1.2)); ui.farther.addEventListener("click", () => closer(1 / 1.2)); ui.turn.addEventListener("click", () => change("", () => { const photo = photos()[chosen]; photo.turn = (photo.turn + 1) % 4; }));
  ui.swap.addEventListener("click", () => { swapping = !swapping; render(); say(swapping ? "Now press the other photo." : ""); }); ui.out.addEventListener("click", out); ui.undo.addEventListener("click", undo); ui.back.addEventListener("click", undo);
  for (const node of [ui.choose, ui.add]) node.addEventListener("click", () => ui.files.click());
  ui.files.addEventListener("change", () => { const files = [...ui.files.files ?? []]; ui.files.value = ""; void add(files); });
  ui.fresh.addEventListener("click", () => { remember(""); state = fresh(); render(); say(""); ui.choose.focus({ preventScroll: true }); });
  ui.save.addEventListener("click", async () => {
    if (saving || !photos().length) return; saving = true; ui.save.disabled = true; const canvas = document.createElement("canvas");
    try {
      [canvas.width, canvas.height] = sizeOf(state.shape, long); paintCollage(canvas.getContext("2d"), state, photos(), canvas.width, canvas.height, { soft: softened() });
      const blob = await new Promise(done => canvas.toBlob(done, "image/jpeg", .93)); if (!blob) throw Error("no picture"); if (await host.save(`${host.translate("Collage").replace(/[<>:"/\\|?*]/g, " ")}.jpg`, new Uint8Array(await blob.arrayBuffer()))) say("Saved as a picture. You can send it or print it now.");
    } catch { say("That could not be saved.", "error"); } finally { canvas.width = canvas.height = 0; saving = false; ui.save.disabled = false; }
  });
  const pictures = files => [...files ?? []].filter(file => /^image\/(?!svg)/.test(file.type));
  root.addEventListener("paste", event => { const files = pictures(event.clipboardData?.files); if (files.length) { event.preventDefault(); void add(files); } });
  root.addEventListener("dragover", event => { if ([...event.dataTransfer?.types ?? []].includes("Files")) { event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = "copy"; } });
  root.addEventListener("drop", event => { event.preventDefault(); event.stopPropagation(); const files = pictures(event.dataTransfer?.files); if (files.length) void add(files); else say("That is not a picture.", "error"); });
  ui.close.addEventListener("click", () => root.close());
  // Escape first lets go of a swap that was begun.
  root.addEventListener("cancel", event => { if (swapping) { event.preventDefault(); swapping = false; say(""); render(); } });
  root.addEventListener("close", () => { say(""); swapping = false; chosen = -1; drag = null; fingers.clear(); host.work?.save(); });
  new view.ResizeObserver(() => { if (root.open) later(); }).observe(ui.stage);

  const back = restore();
  return {
    get isOpen() { return root.open; }, get count() { return photos().length || coming.length; },
    /** Deleted on the Privacy page. */
    forget() { host.work?.forget(); coming = []; state = fresh(); before = []; chosen = -1; if (root.open) render(); }, get look() { const { gap, round, words } = state; return { gap, round, words, backs: Object.keys(BACKS) }; },
    /** PAPER-TALK-1: what was said about the collage. @param wishes from collageNext  @returns what she says */
    /* asked in English only */
    said(wishes) {
      if (!root.open) this.open(); const n = photos().length; let words = "";
      for (const { do: what, value } of [wishes].flat()) {
        if (what === "add") { ui.files.click(); return n >= MOST ? `A collage holds ${MOST} photos, and it is full.` : `Choose the photos. If nothing opens, press ${n ? "Add photos" : "Choose photos"}.`; } if (what === "shape") { if (state.shape !== value) change("", () => { state.shape = value; }); words = `The shape is ${SHAPES[value].name.toLowerCase()} now.`; continue; }
        if (!n && /^(?:words|back|gap|round)$/.test(what)) { state[what] = value; words = what === "words" && value ? `It will say “${value}”. Now choose the photos.` : "I do that as soon as there are photos. Choose some first."; continue; }
        if (!n) return "There are no photos in it yet. Choose some first."; if (what === "save") { ui.save.click(); return "I'm saving it as a picture."; } if (what === "undo") { if (!before.length) return "There is nothing to take back yet."; undo(); return "Taken back."; } if (what === "over") { ui.fresh.click(); return "The page is empty again. Choose the next photos."; }
        // MAKE-REAL-1: one photo of them, by its number.
        if (/^(?:large|swap|out|turn|closer)$/.test(what)) { const { at, to, by } = [wishes].flat()[0]; if (at >= n || to >= n) return `There ${n === 1 ? "is only one photo" : `are only ${n} photos`} in it.`; if (what === "large") { if (n < 4) return n < 2 ? "Add more photos, and one of them can be the large one." : "With four photos or more, one can be the large one."; change("", () => { if (at) { const list = photos(), [one] = list.splice(at, 1); list.unshift(one); } state.layout = "large-left"; chosen = 0; }); return "It is the large one now, with the others beside it."; } if (what === "swap") { change("", () => trade(at, to)); return "Swapped."; } choose(at); (what === "out" ? ui.out : ui.turn)[what === "closer" ? "blur" : "click"](); if (what === "closer") closer(by); return what === "out" ? "It is out. Undo brings it back." : what === "turn" ? "I turned it." : by > 1 ? "Closer now." : "Further away now."; }
        if (what === "mix") { if (n < 2) return "That needs two photos or more."; ui.mix.click(); return "I mixed them."; } if (what === "layout") { const list = [...ui.layouts.children].map(node => node.dataset.layout), next = list[(list.indexOf(state.layout) + 1) % list.length]; if (!next || next === state.layout) return "There is only one layout for this many photos."; change("", () => { state.layout = next; }); return "Here is another layout."; }
        change("", () => { state[what] = value; }); words = what === "gap" ? value ? words || "The border is there now." : "There is no border now." : what === "round" ? value ? "The corners are round now." : "The corners are straight now." : what === "words" ? value ? `It says “${value}” now.` : "The words are gone." : `Behind the photos it is ${BACKS[value].name.toLowerCase()} now.`;
      }
      return words;
    },
    /* for every language */
    /** @param wish what parseCollageRequest found, and the photo of the chat as `file` */
    open({ shape, side: beside, file } = {}) {
      if (shape && shape !== state.shape) { if (photos().length) remember(""); state.shape = shape; } if (beside) { state.side = true; settle(); }
      if (!root.open) root.showModal(); say(""); render(); void Promise.all(Object.values(FONTS).map(({ font, weight }) => document.fonts.load(`${weight} 60px ${font}`))).then(later, () => {}); if (file) void add([file]);
    },
  };
}
