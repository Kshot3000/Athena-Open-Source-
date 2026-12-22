/**
 * SOLAR-1: the "Solar system" view. Choose a world, fly to it, and let time
 * run. Works offline, uses no model.
 */
import { LOCALE, setWords } from "./language.mjs";
import { BODIES, SIZES_LINE, TOUR, bodyById, factsOf, findBody, moonsOf, overview, solarAnswer, tellOf, the, tourLine } from "./solar-source.mjs";
import { createSolarScene } from "./solar-scene.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";

const readingTime = text => Math.max(2800, text.split(/\s+/).length * 330), HOUR = 3600000;
const RATES = [["now", "Now", 0], ["hour", "Hour a second", HOUR], ["day", "Day a second", 24 * HOUR], ["month", "Month a second", 30 * 24 * HOUR]];
const LAST = Date.UTC(2200, 0, 1); // astronomy-engine is good far past this
const TINT = { sun: "#ffc46b", mercury: "#a89a8c", venus: "#e8c98a", earth: "#4f9fe0", moon: "#c9c9c4", mars: "#d9814f", jupiter: "#d8b28a", io: "#e6d36a", europa: "#d9cdb8", ganymede: "#a39a8d", callisto: "#7f766c", saturn: "#e6cf9c", uranus: "#a4dfe4", neptune: "#6da4e0", pluto: "#cdb8a4" };

export function createSolarSystem(root, host) {
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act) => { const node = make("button", "", text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["canvas", "labels", "form", "find", "names", "status", "list", "detail", "caption", "line", "when", "rates", "whole", "sizes", "tour", "browse", "close"].map(name => [name, root.querySelector(`[data-solar="${name}"]`)]));
  let scene = null, pending = null, chosen = null, rate = "now", date = new Date(), spin = date, sizes = false, tour = 0, touring = false, told = 0;

  ui.names.replaceChildren(...BODIES.map(b => { const o = make("option"); o.value = b.name; return o; }));
  const row = b => { const item = make("li"), pick = button("", () => show(b.id, { byOwner: true })); pick.className = "pulse-story solar-row"; pick.dataset.id = b.id; pick.style.setProperty("--source", TINT[b.id]); if (b.of) pick.dataset.moon = ""; pick.append(make("strong", "", b.name), make("small", "", b.kind === "planet" ? "" : b.kind)); item.append(pick); return item; };
  ui.list.append(...BODIES.map(row));
  ui.rates.replaceChildren(...RATES.map(([id, name]) => { const node = button(name, () => setRate(id)); node.dataset.rate = id; return node; }));

  function browse(on) { root.toggleAttribute("data-browse", on); ui.browse.textContent = on ? "Back" : "Browse"; ui.browse.setAttribute("aria-pressed", String(on)); }
  function openScene() {
    pending ??= takeBack(ui.canvas).then(() => createSolarScene(ui.canvas, { labels: ui.labels, phone: host.phone, onPick: id => show(id, { byOwner: true }) }))
      .then(made => { scene = made; panels(); if (sizes) scene.setSizes(true, { moving: false }); scene.fly(chosen, { moving: host.motion() }); wake(); })
      .catch(() => { root.dataset.scene = "off"; });
  }
  function wake() { if (scene && root.open) scene.start({ motion: host.motion, voice: host.voiceLevel, tick }); }
  function panels() { const wide = root.clientWidth > 760, side = root.querySelector(".pulse-side"); scene?.setPanels(wide ? { left: side.offsetWidth + 18, right: ui.detail.offsetWidth + 18 } : { left: 0, right: 0 }); }

  // --- Time.
  function tick(seconds) {
    const step = RATES.find(([id]) => id === rate)[2];
    if (!step) date = spin = new Date();
    else {
      const next = date.getTime() + step * seconds; if (next >= LAST) { setRate("now"); return { date, spin }; } date = new Date(next);
      spin = rate === "month" ? new Date(spin.getTime() + 6 * HOUR * seconds) : date; // thirty turns a second would only flicker
    }
    const now = performance.now(); if (now - told > (step ? 200 : 1000)) { told = now; clock(); }
    return { date, spin };
  }
  function clock() {
    ui.when.textContent = new Intl.DateTimeFormat(LOCALE, { dateStyle: "long", ...(rate === "now" || rate === "hour" ? { timeStyle: "short" } : {}) }).format(date);
    const table = ui.detail.querySelector("dl"); if (table && chosen) { const cells = table.querySelectorAll("dd"); factsOf(chosen, date).forEach(([, value], i) => { if (cells[i]) setWords(cells[i], value); }); }
  }
  function setRate(id) { rate = id; if (id === "now") date = spin = new Date(); else spin = date; for (const node of ui.rates.children) node.setAttribute("aria-pressed", String(node.dataset.rate === id)); clock(); }

  // --- What is chosen.
  function renderDetail() {
    if (!chosen) {
      const parts = sizes ? [make("h3", "", "True sizes"), make("p", "", SIZES_LINE), make("p", "pulse-note", "Sizes match each other here. The gaps between them do not.")]
        : [make("h3", "", "The solar system"), make("p", "", overview(date)), make("p", "", "Tap a planet to fly there, or let time run."), make("p", "pulse-note", "Every planet is in its real direction for this moment. Distances and sizes are squeezed so you can see them all.")];
      ui.detail.replaceChildren(...parts); return;
    }
    const b = bodyById(chosen), facts = make("dl", "sky-facts"); for (const [name, value] of factsOf(b.id, date)) facts.append(make("dt", "", name), make("dd", "", value));
    const parts = [make("h3", "", b.name), make("p", "", b.tell), facts], moons = moonsOf(b.id), near = b.of ? [bodyById(b.of)] : moons;
    if (near.length) { const group = make("div", "pulse-actions"); group.append(...near.map(m => button(b.of ? `Back to ${m.name}` : m.name, () => show(m.id, { byOwner: true })))); parts.push(group); }
    const ask = make("div", "pulse-actions"); ask.append(button("Ask Athena about this", () => { close(); host.draft(`Tell me more about ${the(b)}.`); })); parts.push(ask);
    parts.push(make("p", "pulse-note", `Picture: ${b.map}.${b.painted ? " Parts no spacecraft has photographed well were filled in by an image model." : ""}`)); ui.detail.replaceChildren(...parts);
  }
  function mark() {
    for (const node of ui.list.querySelectorAll("button")) { const on = node.dataset.id === chosen; node.setAttribute("aria-pressed", String(on)); if (on) node.scrollIntoView({ block: "nearest" }); }
    ui.whole.disabled = !chosen && !sizes; ui.sizes.setAttribute("aria-pressed", String(sizes)); ui.tour.textContent = touring ? "Stop" : "Talk me through it";
  }
  function show(id, { byOwner = false } = {}) {
    if (byOwner) endTour(); browse(false); chosen = id; if (id && sizes && bodyById(id).of === "jupiter") sizes = false; // too small to stand in the line
    ui.status.textContent = id ? `${bodyById(id).name}.` : sizes ? "Side by side, at true size." : "The Sun, the planets and five of their moons."; renderDetail(); panels(); mark(); scene?.fly(id, { moving: host.motion() }); ui.detail.scrollTop = 0;
  }
  function lineUp(on) { sizes = on; scene?.setSizes(on, { moving: host.motion() }); show(null); }
  const caption = text => { ui.caption.hidden = !text; ui.line.textContent = text; };

  function endTour() { if (!touring) return; tour++; touring = false; host.hush(); caption(""); mark(); }
  async function talk(stops, aloud) {
    endTour(); const mine = ++tour; touring = true; let speaking = aloud;
    for (const stop of stops) {
      if (stop.id !== undefined && stop.id !== chosen) show(stop.id); mark(); caption(stop.text);
      const spoken = speaking ? await host.speak(stop.text) : "silent"; if (mine !== tour) return; if (spoken === "stopped") break;
      if (spoken === "silent") { speaking = false; await host.wait(readingTime(stop.text)); if (mine !== tour) return; }
    }
    touring = false; caption(""); mark();
  }
  function startTour(aloud) {
    if (sizes && !chosen) return talk([{ text: SIZES_LINE }], aloud);
    if (chosen) return talk([{ text: tellOf(chosen, date) }, ...moonsOf(chosen).map(m => ({ id: m.id, text: tourLine(m.id, date) }))], aloud);
    return talk([{ text: overview(date) }, ...TOUR.map(id => ({ id, text: tourLine(id, date) })), { id: null, text: "And that is home, and its neighbours." }], aloud);
  }
  /** Open on a request from parseSolarRequest; returns the words that stay
   * in the conversation. */
  function open(request = { body: null, sizes: false }, { tell = false, aloud = host.autoSpeak() } = {}) {
    if (!root.open) root.showModal(); endTour(); setRate("now"); openScene();
    const was = sizes; sizes = request.sizes; if (was !== sizes || sizes) scene?.setSizes(sizes, { moving: host.motion() }); show(request.body); wake();
    const words = solarAnswer(request, date); if (tell) void talk([{ text: words }], aloud); return words;
  }
  function close() { if (root.open) root.close(); }

  ui.form.addEventListener("submit", e => { e.preventDefault(); const next = findBody(ui.find.value); if (!next) { ui.status.textContent = `I don't have ${ui.find.value.slice(0, 40) || "that"} here. Try a planet, the Moon, or one of Jupiter's four big moons.`; return; } ui.find.value = ""; ui.find.blur(); show(next.id, { byOwner: true }); });
  ui.whole.addEventListener("click", () => { endTour(); if (sizes && !chosen) lineUp(false); else show(null); });
  ui.sizes.addEventListener("click", () => { endTour(); lineUp(!sizes); });
  ui.tour.addEventListener("click", () => touring ? endTour() : void startTour(true));
  ui.browse.addEventListener("click", () => browse(!root.hasAttribute("data-browse")));
  ui.close.addEventListener("click", close);
  root.addEventListener("cancel", e => { if (touring || chosen || sizes) { e.preventDefault(); if (touring) endTour(); else if (chosen) show(null); else lineUp(false); } });
  root.addEventListener("keydown", e => {
    if (/^(?:INPUT|TEXTAREA)$/.test(e.target.tagName) || !scene) return;
    const by = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[e.key];
    if (by) { scene.swing(...by); e.preventDefault(); } else if (e.key === "+" || e.key === "=") scene.zoomBy(1.2); else if (e.key === "-") scene.zoomBy(1 / 1.2);
  });
  root.addEventListener("close", () => { endTour(); scene?.stop(); });
  addEventListener("resize", panels);
  restWhenClosed(root, ui.canvas, () => { if (!scene) return false; scene.dispose(); scene = pending = null; return true; });
  return Object.freeze({ open, close, show, get isOpen() { return root.open; }, get chosen() { return chosen; }, get scene() { return scene; }, get date() { return date; } });
}
