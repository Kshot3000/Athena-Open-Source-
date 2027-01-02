/**
 * PLACES-1: the "Real places" view. Three places that were captured with a
 * camera, and any 3D scan of the owner's. Works offline, uses no model.
 */
import { CREDIT, PLACES, SCANS, placeById, placesAnswer, scanProblem } from "./places-source.mjs";
import { createPlacesScene } from "./places-scene.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";
import { beside } from "./view-frame.mjs";

const readingTime = text => Math.max(2800, text.split(/\s+/).length * 330);
const KEYS = { ArrowUp: "forward", w: "forward", ArrowDown: "back", s: "back", ArrowLeft: "left", a: "left", ArrowRight: "right", d: "right" };

export function createPlaces(root, host) {
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act) => { const node = make("button", "", text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["canvas", "status", "list", "open", "file", "detail", "caption", "line", "pad", "walk", "back", "browse", "close"].map(name => [name, root.querySelector(`[data-places="${name}"]`)]));
  const limit = (host.phone ? 150 : 700) * 1e6;
  let scene = null, pending = null, paths = null, chosen = null, scan = null, tour = 0, asked = 0;

  ui.file.accept = SCANS.map(s => `.${s}`).join(",");
  ui.list.replaceChildren(...PLACES.map(p => { const row = make("li"), pick = button("", () => void show(p.id, { byOwner: true })); pick.className = "pulse-story"; pick.dataset.id = p.id; pick.style.setProperty("--source", p.light); const look = new Image(240, 180); look.src = `./assets/places/${p.id}.webp`; look.alt = ""; look.decoding = "async"; pick.append(look, make("strong", "", p.name), make("small", "", p.about)); row.append(pick); return row; }));

  function browse(on) { root.toggleAttribute("data-browse", on); ui.browse.textContent = on ? "Back" : "Browse"; ui.browse.setAttribute("aria-pressed", String(on)); }
  const status = text => { ui.status.textContent = text; };
  async function ready() {
    pending ??= Promise.all([takeBack(ui.canvas).then(() => createPlacesScene(ui.canvas, { phone: host.phone })), fetch(new URL("./vendor/places/paths.json", import.meta.url)).then(r => r.json())]).then(([made, read]) => { scene = made; paths = read; panels(); });
    await pending; if (root.open) scene?.start({ motion: host.motion });
  }
  function panels() { const wide = root.clientWidth > 760, side = root.querySelector(".pulse-side"); scene?.setPanels(wide ? { left: side.offsetWidth + 18, right: beside(root, ui.detail) + 18 } : { left: 0, right: 0 }); }
  function mark() { for (const node of ui.list.querySelectorAll("button")) node.setAttribute("aria-pressed", String(node.dataset.id === chosen)); const walking = Boolean(scene?.walking); ui.walk.setAttribute("aria-pressed", String(walking)); ui.walk.textContent = walking ? "Stop walking" : "Walk me round"; }
  function renderDetail(info) {
    const p = placeById(chosen), parts = [make("h3", "", p?.name ?? scan ?? "Real places")];
    if (p) parts.push(make("p", "", p.about)); else if (scan) parts.push(make("p", "", "Your own scan. It is only open here: Athena keeps no copy and sends it nowhere."));
    if (info) { const facts = make("dl", "sky-facts"); for (const [name, value] of [["Made of", `${info.count.toLocaleString("en-US")} soft points of colour`], ...(info.photos ? [["Photos", info.photos.toLocaleString("en-US")]] : [])]) facts.append(make("dt", "", name), make("dd", "", value)); parts.push(facts); }
    if (p) parts.push(make("p", "pulse-note", `Everything here is from a real place. It is sharpest near where the photographer walked, and blurs further out. ${CREDIT}`));
    if (scan && !p) { const actions = make("div", "pulse-actions"); actions.append(button("Turn it over", () => scene?.turnOver())); parts.push(actions, make("p", "pulse-note", "If it is lying on its side or upside down, turn it over until it stands up.")); }
    ui.detail.replaceChildren(...parts);
  }
  async function load(next, name) {
    const mine = ++asked; root.dataset.busy = ""; status(`Opening ${name}…`);
    try { await ready(); const info = await scene.show(next); if (mine !== asked || !info) return false; status(name); renderDetail(info); panels(); mark(); return true; }
    catch (error) { if (mine === asked) { if (!scene) { root.dataset.scene = "off"; pending = null; } status(scene ? `That could not be opened. ${next.bytes ? "The file may be damaged, or not a 3D scan." : ""}` : "This device could not start 3D drawing."); } return false; }
    finally { if (mine === asked) delete root.dataset.busy; }
  }
  async function show(id, { byOwner = false } = {}) { if (byOwner) endTour(); browse(false); chosen = id; scan = null; renderDetail(); mark(); await ready().catch(() => {}); return load({ id, ...(paths?.[id] ?? {}) }, placeById(id).name); }
  async function openScan(file) {
    endTour(); const problem = scanProblem(file, limit); if (problem) { status(problem); return false; }
    browse(false); status(`Reading ${file.name}…`); const bytes = await file.arrayBuffer().catch(() => null); if (!bytes) { status("That file could not be read."); return false; }
    const was = { chosen, scan }; chosen = null; scan = file.name; const ok = await load({ name: file.name, bytes: new Uint8Array(bytes) }, file.name); if (!ok && scan === file.name) ({ chosen, scan } = was); mark(); return ok;
  }
  const caption = text => { ui.caption.hidden = !text; ui.line.textContent = text; };
  function endTour() { tour++; if (!ui.caption.hidden) { host.hush(); caption(""); } }
  async function say(text, aloud) { endTour(); const mine = tour; caption(text); const spoken = aloud ? await host.speak(text) : "silent"; if (mine !== tour) return; if (spoken === "silent") await host.wait(readingTime(text)); if (mine === tour) caption(""); }

  /** Open on a request from parsePlacesRequest; returns the words that stay
   * in the conversation. */
  function open(request = {}, { tell = false, aloud = host.autoSpeak() } = {}) {
    if (!root.open) root.showModal(); endTour(); const words = placesAnswer(request);
    if (request.scan) { if (!chosen && !scan) void show(PLACES[0].id); status(words); browse(true); ui.open.focus(); }
    else { const id = request.place ?? chosen ?? PLACES[0].id; if (scan && !request.place) void ready(); else if (id !== chosen || !scene) void show(id).then(ok => { if (ok && root.open && host.motion()) { scene.setWalk(true); mark(); } }); else void ready(); }
    if (tell) void say(words, aloud); return words;
  }
  function close() { if (root.open) root.close(); }

  ui.open.addEventListener("click", () => ui.file.click());
  ui.file.addEventListener("change", () => { const file = ui.file.files[0]; ui.file.value = ""; if (file) void openScan(file); });
  root.addEventListener("dragover", e => { if (e.dataTransfer?.types.includes("Files")) e.preventDefault(); });
  root.addEventListener("drop", e => { const file = e.dataTransfer?.files[0]; if (file) { e.preventDefault(); e.stopPropagation(); void openScan(file); } });
  ui.walk.addEventListener("click", () => { scene?.setWalk(!scene.walking); mark(); });
  ui.back.addEventListener("click", () => { scene?.home({ moving: host.motion() }); mark(); });
  ui.browse.addEventListener("click", () => browse(!root.hasAttribute("data-browse")));
  ui.close.addEventListener("click", close);
  // Steps go on for as long as a button or key is held.
  for (const node of ui.pad.querySelectorAll("button")) {
    const way = node.dataset.way, end = () => scene?.hold(way, false);
    node.addEventListener("pointerdown", e => { node.setPointerCapture(e.pointerId); scene?.hold(way, true); mark(); }); for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) node.addEventListener(name, end); node.addEventListener("contextmenu", e => e.preventDefault());
    node.addEventListener("click", e => { if (e.detail === 0) { scene?.hold(way, true); setTimeout(end, 350); } }); // keyboard and switch users
  }
  ui.canvas.addEventListener("pointerdown", () => queueMicrotask(mark)); ui.canvas.addEventListener("pointermove", e => { if (e.buttons) mark(); });
  root.addEventListener("keydown", e => { const way = KEYS[e.key]; if (!way || e.ctrlKey || e.metaKey || e.altKey || /^(?:INPUT|TEXTAREA)$/.test(e.target.tagName)) { if (e.key === "+" || e.key === "=") scene?.zoomBy(1.2); else if (e.key === "-") scene?.zoomBy(1 / 1.2); return; } e.preventDefault(); scene?.hold(way, true); mark(); });
  root.addEventListener("keyup", e => { const way = KEYS[e.key]; if (way) scene?.hold(way, false); });
  root.addEventListener("cancel", e => { if (scene?.walking) { e.preventDefault(); scene.setWalk(false); mark(); } });
  root.addEventListener("close", () => { endTour(); scene?.stop(); });
  addEventListener("resize", panels);
  // A scan of the owner's own is only in the drawing, so that one stays.
  restWhenClosed(root, ui.canvas, () => { if (!scene || scan) return false; scene.dispose(); scene = pending = null; return true; });
  /** LAB-TALK-1: closer, further, or a few steps one way. */
  function does(way) { if (!scene) return; if (way === "in" || way === "out") scene.zoomBy(way === "in" ? 1.35 : 1 / 1.35); else { scene.hold(way, true); setTimeout(() => scene?.hold(way, false), 900); } mark(); }
  return Object.freeze({ open, close, show, openScan, does, get ownScan() { return Boolean(scan); }, get isOpen() { return root.open; }, get chosen() { return chosen; }, get scene() { return scene; } });
}
