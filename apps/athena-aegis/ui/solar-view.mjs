/**
 * SOLAR-1 and UNIVERSE-1: the "Universe" view. Choose a world, fly to it, and
 * let time run; or go on, past the last planet, to the stars, the galaxies and
 * the edge of what can be seen. Works offline, uses no model.
 */
import { LOCALE, setWords } from "./language.mjs";
import { BODIES, FIRST_DAY, LAST_DAY, SIZES_LINE, TOUR, bodyById, factsOf, findBody, moonsOf, overview, solarAnswer, tellOf, the, tourLine } from "./solar-source.mjs";
import { JOURNEY, PLACES, SCALES, factsOfPlace, farWords, findPlace, journeyLine, placeById, placesOf, sayName, scaleById, tellOfPlace, universeAnswer } from "./universe-source.mjs";
import { createSolarScene } from "./solar-scene.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";
import { beside, wordsAside } from "./view-frame.mjs";

const readingTime = text => Math.max(2800, text.split(/\s+/).length * 330), HOUR = 3600000;
const RATES = [["now", "Now", 0], ["hour", "Hour a second", HOUR], ["day", "Day a second", 24 * HOUR], ["month", "Month a second", 30 * 24 * HOUR]];
const TINT = { sun: "#ffc46b", mercury: "#a89a8c", venus: "#e8c98a", earth: "#4f9fe0", moon: "#c9c9c4", mars: "#d9814f", jupiter: "#d8b28a", io: "#e6d36a", europa: "#d9cdb8", ganymede: "#a39a8d", callisto: "#7f766c", saturn: "#e6cf9c", uranus: "#a4dfe4", neptune: "#6da4e0", pluto: "#cdb8a4" };

export function createSolarSystem(root, host) {
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act) => { const node = make("button", "", text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["canvas", "labels", "form", "find", "names", "status", "list", "detail", "caption", "line", "when", "date", "rates", "whole", "sizes", "tour", "browse", "close", "scales", "far", "journey"].map(name => [name, root.querySelector(`[data-solar="${name}"]`)]));
  let scene = null, pending = null, chosen = null, rate = "now", held = false, date = new Date(), spin = date, sizes = false, tour = 0, touring = false, told = 0, counted = 0, scale = "planets";

  ui.names.replaceChildren(...[...BODIES, ...PLACES].map(b => { const o = make("option"); o.value = b.name; return o; }));
  const row = b => { const item = make("li"), pick = button("", () => show(b.id, { byOwner: true })); pick.className = "pulse-story solar-row"; pick.dataset.id = b.id; pick.style.setProperty("--source", TINT[b.id]); if (b.of) { pick.dataset.moon = ""; item.dataset.of = b.of; } const disc = make("i", "solar-disc"); disc.dataset.id = b.id; disc.style.setProperty("--world", `url("./vendor/planets/${b.id}.webp")`); pick.append(disc, make("strong", "", b.name), make("small", "", b.kind === "planet" ? "" : b.kind)); item.append(pick); return item; };
  const spot = p => { const item = make("li"), pick = button("", () => show(p.id, { byOwner: true })); item.dataset.scale = p.scale; pick.className = "pulse-story solar-row"; pick.dataset.id = p.id; const dot = make("i", "solar-dot"); dot.dataset.look = p.look.hole ? "hole" : p.look.swarm ? "swarm" : p.look.tilt !== undefined ? "galaxy" : p.look.tint ? "star" : "cloud"; dot.style.setProperty("--one", p.look.tint ?? p.look.deep ?? "#8fb4ff"); dot.style.setProperty("--two", p.look.near ?? "#ffd9a0"); pick.append(dot, make("strong", "", p.name)); item.append(pick); return item; };
  ui.list.append(...BODIES.map(row), ...PLACES.map(spot));
  ui.scales.replaceChildren(...SCALES.map(s => { const node = button(s.name, () => widen(s.id, { byOwner: true })); node.dataset.scale = s.id; return node; }));
  ui.rates.replaceChildren(...RATES.map(([id, name]) => { const node = button(name, () => setRate(id)); node.dataset.rate = id; return node; }));

  function browse(on) { root.toggleAttribute("data-browse", on); ui.browse.textContent = on ? "Back" : "Browse"; ui.browse.setAttribute("aria-pressed", String(on)); }
  function openScene() {
    pending ??= takeBack(ui.canvas).then(() => createSolarScene(ui.canvas, { labels: ui.labels, phone: host.phone, onPick: id => show(id, { byOwner: true }), onScale: id => { endTour(); scale = id; chosen = null; sizes = false; describe(); } }))
      .then(made => { scene = made; panels(); if (sizes) scene.setSizes(true, { moving: false }); travel(); wake(); })
      .catch(() => { root.dataset.scene = "off"; });
  }
  /** To what is chosen, or to the whole of the scale. */
  function travel() {
    if (!scene) return; const to = scale === "planets" ? null : chosen ?? scale, opts = { moving: host.motion() }; if (!to) { scene.fly(chosen, opts); return; }
    root.toggleAttribute("data-loading", !scene.deep); scene.visit(to, opts).catch(() => { if (scale !== "planets") { ui.status.textContent = "The stars did not load. Close this page and open it again."; root.toggleAttribute("data-lost", true); scale = "planets"; chosen = null; describe(); } }).finally(() => root.removeAttribute("data-loading"));
  }
  function wake() { if (scene && root.open) scene.start({ motion: host.motion, voice: host.voiceLevel, tick }); }
  function panels() { const wide = root.clientWidth > 760, side = root.querySelector(".pulse-side"); const foot = root.querySelector(".pulse-foot"), bar = root.querySelector(".pulse-bar");
    // With nothing chosen the words stand above the picture, without a card.
    scene?.setPanels(wide ? { left: side.offsetWidth + 18, right: wordsAside(root, ui.caption) ? wordsAside(root, ui.caption) + 18 : chosen ? beside(root, ui.detail) + 18 : 0, top: chosen ? bar.offsetTop + bar.offsetHeight : ui.detail.offsetTop + ui.detail.offsetHeight, bottom: root.clientHeight - foot.offsetTop } : { left: 0, right: 0, top: 0, bottom: 0 }); }

  // --- Time.
  function tick(seconds) {
    if (scene?.outside) { const now = performance.now(); if (now - counted > 90) { counted = now; const words = farWords(scene.deep.away()), whole = scale === "universe" && !chosen && scene.deep.look.far > 6e10 ? "93 billion light years across" : ""; if ((whole || words) !== ui.far.dataset.far) { ui.far.dataset.far = whole || words; setWords(ui.far, whole || `${words} from home`); } } }
    if (root.toggleAttribute("data-outside", Boolean(scene?.outside)) && scale !== "planets") return null;
    // Somebody works in another window: the planets wait, like every other picture.
    if (!document.hasFocus()) return null;
    const step = RATES.find(([id]) => id === rate)[2];
    if (!step) { if (!held) date = spin = new Date(); }
    else {
      const next = date.getTime() + step * seconds; if (next >= LAST_DAY) { setRate("now"); return { date, spin }; } date = new Date(next);
      spin = rate === "month" ? new Date(spin.getTime() + 6 * HOUR * seconds) : date; // thirty turns a second would only flicker
    }
    held &&= !step; const now = performance.now(); if (now - told > (step ? 200 : 1000)) { told = now; clock(); }
    return { date, spin };
  }
  function clock() {
    ui.when.textContent = new Intl.DateTimeFormat(LOCALE, { dateStyle: "long", ...(held ? { timeZone: "UTC" } : {}), ...(!held && (rate === "now" || rate === "hour") ? { timeStyle: "short" } : {}) }).format(date);
    const table = ui.detail.querySelector("dl"); if (table && bodyById(chosen)) { const cells = table.querySelectorAll("dd"); factsOf(chosen, date).forEach(([, value], i) => { if (cells[i]) setWords(cells[i], value); }); }
  }
  function setRate(id) { const moving = rate !== "now" && rate === id; rate = moving ? "now" : id; held = moving; if (id === "now") date = spin = new Date(); else spin = date; marked(); }
  /** Stand still on a day the owner chose. */
  function goTo(day) { rate = "now"; held = true; date = spin = day; marked(); renderDetail(); }
  function marked() { for (const node of ui.rates.children) node.setAttribute("aria-pressed", String(node.dataset.rate === rate && !held)); clock(); }

  // --- What is chosen.
  const fact = (name, value) => [make("dt", "", name[0].toUpperCase() + name.slice(1)), make("dd", "", value)];
  function renderDetail() {
    if (scale !== "planets") return renderFar();
    if (!chosen) {
      const parts = sizes ? [make("h3", "", "True sizes"), make("p", "", SIZES_LINE), make("p", "pulse-note", "Sizes match each other here. The gaps between them do not.")]
        : [make("h3", "", "The solar system"), make("p", "", overview(date, held)), make("p", "pulse-note", "Every planet is in its real direction for the time shown. Distances and sizes are squeezed so you can see them all.")];
      ui.detail.replaceChildren(...parts); ui.detail.dataset.brief = ""; return;
    }
    delete ui.detail.dataset.brief; const b = bodyById(chosen), facts = make("dl", "sky-facts"); for (const [name, value] of factsOf(b.id, date)) facts.append(...fact(name, value));
    const parts = [make("h3", "", b.name), make("p", "", b.tell), facts], moons = moonsOf(b.id), near = b.of ? [bodyById(b.of)] : moons;
    if (near.length) { const group = make("div", "pulse-actions"); group.append(...near.map(m => button(b.of ? `Back to ${m.name}` : m.name, () => show(m.id, { byOwner: true })))); parts.push(group); }
    const ask = make("div", "pulse-actions"); ask.append(button("Ask Athena about this", () => { close(); host.draft(`Tell me more about ${the(b)}.`); })); parts.push(ask);
    parts.push(make("p", "pulse-note", `Picture: ${b.map}.${b.painted ? " Parts no spacecraft has photographed well were filled in by an image model." : ""}`)); ui.detail.replaceChildren(...parts);
  }
  function renderFar() {
    const p = placeById(chosen), s = scaleById(scale); if (!p) { ui.detail.replaceChildren(make("h3", "", s.title), make("p", "", s.tell), make("p", "pulse-note", { stars: "Star places: Hipparcos and Gaia, through the Big Sky Catalogue. The rings are 10 and 25 light years from the Sun.", galaxy: "Nobody has seen it from outside. This is drawn by rule from what has been measured: its size, its bar and its arms.", galaxies: "The galaxies stand where they really are. They are drawn larger than they are, so you can see them.", universe: "The dots near the middle are real. The threads farther out are drawn by rule, larger than life, because no map reaches that far." }[scale])); ui.detail.dataset.brief = ""; return; }
    delete ui.detail.dataset.brief; const facts = make("dl", "sky-facts"); for (const [name, value] of factsOfPlace(p.id)) facts.append(...fact(name, value));
    const ask = make("div", "pulse-actions"); ask.append(button("Ask Athena about this", () => { close(); host.draft(p.id === "mapped" ? "Tell me more about how galaxies are spread through the universe." : `Tell me more about ${sayName(p)}.`); }));
    ui.detail.replaceChildren(make("h3", "", p.name), make("p", "", p.tell), facts, ask, make("p", "pulse-note", p.look.swarm ? "Places and redshifts: OpenNGC, CC BY-SA 4.0." : p.look.hole ? "Drawn from the way gravity bends light around a black hole. The gas is colored so you can see it." : "Drawn by rule, not a photo. Its place, size and distance are real."));
  }
  function mark() {
    root.dataset.scale = scale; for (const node of ui.scales.children) node.setAttribute("aria-pressed", String(node.dataset.scale === scale)); for (const item of ui.list.children) item.hidden = (item.dataset.scale ?? "planets") !== scale;
    const far = scale !== "planets"; for (const part of [ui.rates, ui.sizes, ui.when.parentElement]) part.hidden = far; ui.far.hidden = !far; ui.journey.hidden = touring;
    const family = bodyById(chosen)?.of ?? chosen; for (const item of ui.list.querySelectorAll("li[data-of]")) item.toggleAttribute("data-shown", item.dataset.of === family);
    for (const node of ui.list.querySelectorAll("button")) { const on = node.dataset.id === chosen; node.setAttribute("aria-pressed", String(on)); if (on) node.scrollIntoView({ block: "nearest" }); }
    ui.whole.disabled = !chosen && !sizes; ui.sizes.setAttribute("aria-pressed", String(sizes)); ui.tour.textContent = touring ? "Stop" : "Talk me through it";
  }
  /** Say and mark what is now in sight, without a flight. */
  function describe() { root.removeAttribute("data-lost"); browse(false); renderDetail(); panels(); mark(); clock(); ui.detail.scrollTop = 0; ui.status.textContent = scale === "planets" ? "The Sun, the planets and five of their moons." : `${placeById(chosen)?.name ?? scaleById(scale).title}.`; }
  /** To a whole scale. */
  function widen(id, { byOwner = false } = {}) { if (byOwner) endTour(); scale = id; chosen = null; if (id === "planets") { show(null); return; } sizes = false; describe(); travel(); }
  function show(id, { byOwner = false } = {}) {
    if (byOwner) endTour(); const place = placeById(id); if (place) { scale = place.scale; chosen = id; sizes = false; describe(); travel(); return; } if (scaleById(id)) { widen(id); return; }
    if (id === null && scale !== "planets") { if (chosen) widen(scale); else widen("planets"); return; } scale = "planets"; browse(false); chosen = id; if (id && sizes && bodyById(id).of === "jupiter") sizes = false; // too small to stand in the line
    root.removeAttribute("data-lost"); ui.status.textContent = id ? `${bodyById(id).name}.` : sizes ? "Side by side, at true size." : "The Sun, the planets and five of their moons."; renderDetail(); panels(); mark(); clock(); travel(); ui.detail.scrollTop = 0;
  }
  function lineUp(on) { scale = "planets"; sizes = on; scene?.setSizes(on, { moving: host.motion() }); show(null); }
  const caption = text => { const was = wordsAside(root, ui.caption); ui.caption.hidden = !text; ui.line.textContent = text; if (was !== wordsAside(root, ui.caption)) panels(); };

  function endTour() { if (!touring) return; tour++; touring = false; host.hush(); caption(""); mark(); }
  async function talk(stops, aloud) {
    endTour(); const mine = ++tour; touring = true; let speaking = aloud;
    for (const stop of stops) {
      if (stop.id !== undefined && stop.id !== (chosen ?? (scale === "planets" ? null : scale))) show(stop.id); mark(); caption(stop.text);
      const spoken = speaking ? await host.speak(stop.text) : "silent"; if (mine !== tour) return; if (spoken === "stopped") break;
      if (spoken === "silent") { speaking = false; await host.wait(readingTime(stop.text)); if (mine !== tour) return; }
    }
    touring = false; caption(""); mark();
  }
  function startTour(aloud) {
    if (scale !== "planets") return talk(chosen ? [{ text: tellOfPlace(chosen) }] : [{ text: scaleById(scale).tell }, ...placesOf(scale).map(p => ({ id: p.id, text: tellOfPlace(p.id) }))], aloud);
    if (sizes && !chosen) return talk([{ text: SIZES_LINE }], aloud);
    if (chosen) return talk([{ text: tellOf(chosen, date) }, ...moonsOf(chosen).map(m => ({ id: m.id, text: tourLine(m.id, date) }))], aloud);
    return talk([{ text: overview(date, held) }, ...TOUR.map(id => ({ id, text: tourLine(id, date) })), { id: null, text: "And that is home, and its neighbours." }], aloud);
  }
  /** Open on a request from parseSolarRequest; returns the words that stay
   * in the conversation. */
  /** From the front door to the edge of everything. */
  const journey = aloud => talk([{ id: "earth", text: "We start at home. Every step from here is far larger than the one before." }, ...JOURNEY.map(id => ({ id, text: journeyLine(id) })), { id: "earth", text: "And back home, to the one place we know of where somebody looks up." }], aloud);
  function open(request = { body: null, sizes: false }, { tell = false, aloud = host.autoSpeak() } = {}) {
    if (!root.open) root.showModal(); endTour(); setRate("now");
    if (request.place || request.scale) { if (request.scale === "planets") return open(undefined, { tell, aloud }); if (request.place) show(request.place); else widen(request.scale); openScene(); wake(); const words = universeAnswer(request); if (tell) void talk([{ text: words }], aloud); return words; }
    scale = "planets"; openScene();
    const was = sizes; sizes = request.sizes; if (was !== sizes || sizes) scene?.setSizes(sizes, { moving: host.motion() }); if (request.day) goTo(request.day); show(request.body); wake();
    const words = solarAnswer(request, request.day ?? date); if (tell) void talk([{ text: words }], aloud); return words;
  }
  function close() { if (root.open) root.close(); }

  ui.form.addEventListener("submit", e => { e.preventDefault(); if (!ui.find.value.trim()) return; const typed = ui.find.value, next = findBody(typed), far = next && next.name.toLowerCase() === typed.trim().toLowerCase() ? null : findPlace(typed); if (far) { ui.find.value = ""; ui.find.blur(); if (far.place) show(far.place, { byOwner: true }); else widen(far.scale, { byOwner: true }); return; } if (!next) { root.toggleAttribute("data-lost", true); ui.status.textContent = `I don't have ${typed.trim().slice(0, 40)} here. Try a planet, the Moon, Sirius, Andromeda or the black hole.`; if (root.clientWidth <= 760) browse(true); return; } ui.find.value = ""; ui.find.blur(); show(next.id, { byOwner: true }); });
  // The day as it is written beside it: a chosen day is one everywhere, now is the owner's own.
  const dayOf = when => new Intl.DateTimeFormat("en-CA", { ...(held ? { timeZone: "UTC" } : {}), year: "numeric", month: "2-digit", day: "2-digit" }).format(when);
  ui.when.addEventListener("click", () => { ui.date.value = dayOf(date); try { ui.date.showPicker(); } catch { ui.date.focus(); } });
  ui.date.min = new Date(FIRST_DAY).toISOString().slice(0, 10); ui.date.max = new Date(LAST_DAY - 1).toISOString().slice(0, 10);
  ui.date.addEventListener("change", () => { const day = new Date(`${ui.date.value}T12:00:00Z`); if (day >= FIRST_DAY && day < LAST_DAY) { endTour(); goTo(day); } });
  ui.whole.addEventListener("click", () => { endTour(); if (sizes && !chosen) lineUp(false); else show(null); });
  ui.sizes.addEventListener("click", () => { endTour(); lineUp(!sizes); });
  ui.tour.addEventListener("click", () => touring ? endTour() : void startTour(true)); ui.journey.addEventListener("click", () => void journey(true));
  ui.browse.addEventListener("click", () => browse(!root.hasAttribute("data-browse")));
  ui.close.addEventListener("click", close);
  root.addEventListener("cancel", e => { if (touring || chosen || sizes || scale !== "planets") { e.preventDefault(); if (touring) endTour(); else if (chosen) show(null); else if (scale !== "planets") widen("planets"); else lineUp(false); } });
  root.addEventListener("keydown", e => {
    if (/^(?:INPUT|TEXTAREA)$/.test(e.target.tagName) || !scene) return;
    const by = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[e.key];
    if (by) { scene.swing(...by); e.preventDefault(); } else if (e.key === "+" || e.key === "=") scene.zoomBy(1.2); else if (e.key === "-") scene.zoomBy(1 / 1.2);
  });
  root.addEventListener("close", () => { endTour(); scene?.stop(); });
  addEventListener("resize", panels);
  restWhenClosed(root, ui.canvas, () => { if (!scene) return false; scene.dispose(); scene = pending = null; return true; });
  /** PLANET-TALK-1: nearer, farther, and how fast time runs, said instead of pressed. @returns what she says */
  function move({ zoom = 0, rate: way = "", tour: led = false, body = null }) {
    const shut = !root.open; if (shut) open({ body, sizes: false }); if (led) { void startTour(host.autoSpeak()); return "Here is the way around, from the Sun outward."; }
    if (zoom) { void pending?.then(() => host.wait(shut ? 1800 : 0)).then(() => root.open && scene?.zoomBy(zoom)); return zoom > 1 ? "Closer." : "Farther out."; }
    const at = RATES.findIndex(([id]) => id === rate), to = way === "up" ? Math.min(RATES.length - 1, at + 1) : way === "down" ? Math.max(0, at - 1) : 0;
    if (to === at && way) return way === "up" ? "That is as fast as it goes: a month every second." : way === "down" ? "It runs at real speed now. Slower would be standing still." : "It runs at real speed."; setRate(RATES[to][0]); return ["Now it runs at real speed again.", "Now an hour goes by every second.", "Now a day goes by every second.", "Now a month goes by every second."][to];
  }
  return Object.freeze({ open, close, show, move, get isOpen() { return root.open; }, widen, get chosen() { return chosen; }, get scale() { return scale; }, get scene() { return scene; }, get date() { return date; } });
}
