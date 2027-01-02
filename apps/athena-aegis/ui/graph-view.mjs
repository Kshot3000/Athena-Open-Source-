/**
 * GRAPH-1, GRAPH-2: the "Graphs" view. A formula box, a list of things worth
 * seeing, the drawing, and what is true of it. Everyday questions, the owner's
 * own numbers, famous shapes, order in chaos and patterns without an end stand
 * beside the formulas. Works offline, uses no model.
 */
import { JULIAS, PLACES, WHOLE, bigWords, eyeOf, sizeOf } from "./graph-deep.mjs";
import { lifeById, lifeStart } from "./graph-life.mjs";
import { chartTalk } from "./chart-talk.mjs";
import { NUMBERS_EXAMPLE, lineThrough, numberFacts, readNumbers, written } from "./graph-numbers.mjs";
import { GraphError, areaFact, describe, features, frameFor, number, readFormulas, readMath, spoken, startValues, ticks } from "./graph-source.mjs";
import { flowById, shapeById } from "./graph-space.mjs";
import { TABS, THINGS, graphsAnswer, thingById } from "./graph-things.mjs";
import { INKS, createPlane } from "./graph-scene.mjs";
import { LOCALE, inLanguage } from "./language.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";
import { beneath, beside, wordsAside } from "./view-frame.mjs";
import { plainTrouble } from "./trouble.mjs";

await readMath();

const readingTime = text => Math.max(2600, text.split(/\s+/).length * 330), FIRST = "mandelbrot";
const STAGES = { formula: "flat", life: "flat", numbers: "flat", shape: "solid", flow: "solid", mandelbrot: "deep", julia: "deep" };
/** What she says about the two patterns without an end. */
const DEEP_WORDS = {
  mandelbrot: ["Every dot asks the same question: take a number, square it, add the dot, and do that again and again.", "Black dots stay small for ever. For the others the colour says how soon they run away.", "However deep you fly, there is always more, and now and then a small copy of the whole figure."],
  julia: ["This is the same rule, but with one point held fast while the start changes.", "Every point of the Mandelbrot set has its own Julia set. Drag the dot and watch."],
};

export function createGraphs(root, host) {
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["flat", "solid", "deep", "labels", "reading", "form", "find", "status", "tabs", "list", "detail", "caption", "line", "wider", "closer", "reset", "fly", "tour", "save", "browse", "close"].map(name => [name, root.querySelector(`[data-graph="${name}"]`)]));
  let thing = null, tab = "wonders", graphs = [], values = {}, view = null, formula = "", story = null, data = null, look = "bars", typed = NUMBERS_EXAMPLE, own = false, plane = null, space = null, pending = null, deep = null, sinking = null, playing = false, clock = 0, settle = 0, tour = 0, touring = false, quick = null, racing = false, julia = JULIAS[0], twist = 0;
  const kind = () => thing?.kind ?? "formula", stage = () => kind() === "formula" ? graphs[0]?.kind === "surface" ? "solid" : "flat" : STAGES[kind()], solid = () => stage() === "solid";

  // --- What there is to see, each with its picture.
  const face = at => { const node = make("i", "graph-face"); node.style.setProperty("--face", `${at / (THINGS.length - 1) * 100}%`); return node; };
  function fillList() {
    ui.tabs.replaceChildren(...TABS.map(([id, name]) => { const node = button(name, () => { tab = id; fillList(); }); node.setAttribute("aria-pressed", String(id === tab)); return node; }));
    const groups = [...new Set(THINGS.filter(t => t.tab === tab).map(t => t.group))]; ui.list.replaceChildren(...groups.flatMap(group => { const list = make("ul", "pulse-list"); list.append(...THINGS.filter(t => t.tab === tab && t.group === group).map(t => { const row = make("li"), pick = button("", () => { choose(t.id, { byOwner: true }); }, "graph-row"), words = make("span"); pick.dataset.thing = t.id; words.append(make("strong", "", t.name), make("small", "", t.line)); if (t.kind === "formula") words.lastChild.setAttribute("translate", "no"); pick.append(face(THINGS.indexOf(t)), words); row.append(pick); return row; })); return groups.length > 1 ? [make("h3", "sky-section", group), list] : [list]; })); ui.list.scrollTop = 0; mark_();
  }
  function mark_() { for (const node of ui.list.querySelectorAll("[data-thing]")) { const on = node.dataset.thing === thing?.id; node.setAttribute("aria-pressed", String(on)); if (on && ui.list.clientHeight) { const top = node.offsetTop - ui.list.offsetTop, end = top + node.offsetHeight + 12; if (top < ui.list.scrollTop) ui.list.scrollTop = top - 12; else if (end > ui.list.scrollTop + ui.list.clientHeight) ui.list.scrollTop = end - ui.list.clientHeight; } } }

  const browse = on => { root.toggleAttribute("data-browse", on); ui.browse.textContent = on ? "Back" : "Examples"; ui.browse.setAttribute("aria-pressed", String(on)); };
  function panels() {
    const wide = root.clientWidth > 760, under = beneath(root, root.querySelector(".pulse-side"), ui.detail, ui.caption), free = under ? { left: 18, right: 18, top: 84, bottom: under } : wide ? { left: root.querySelector(".pulse-side").offsetWidth + 34, right: Math.max(beside(root, ui.detail), wordsAside(root, ui.caption)) + 34, top: 84, bottom: 84 } : { left: 0, right: 0, top: 8, bottom: 8 };
    root.style.setProperty("--free-left", `${free.left}px`); root.style.setProperty("--free-right", `${free.right}px`);
    plane?.setPanels(free); space?.setPanels({ ...free, bottom: free.bottom + (wide ? 22 : 0) }); /* the numbers at its near corner stand clear of the buttons */ deep?.setPanels(free, { instant: !host.motion() });
  }
  /** Numbers beside the pointer. The text stays in the text colour. */
  function readings(at) {
    ui.reading.hidden = !at; if (!at) return; const rows = [], row = (name, value, ink) => { const line = make("span", "graph-value"); line.append(name ? `${name} = ${value}` : value); if (ink) { line.style.setProperty("--source", ink); line.classList.add("graph-swatch"); } rows.push(line); }, pair = (name, value, ink) => { const line = make("span", "graph-value graph-pair"); line.append(make("span", ink ? "graph-swatch" : "", name), make("b", "", value)); if (ink) line.firstChild.style.setProperty("--source", ink); rows.push(line); };
    if (at.index !== undefined) { const { index } = at; if (data.kind === "pairs") { row("x", number(data.xs[index])); row("y", written(data.ys[index], data.sign)); } else pair(data.names[index], written(data.values[index], data.sign)); }
    else if (kind() === "life") { const seen = story.curves.map(([name, f], i) => [name, f(at.x, values), INKS[i]]).filter(([, y]) => Number.isFinite(y)); if (!seen.length) { ui.reading.hidden = true; return; } pair(story.axes[0], story.x(Math.round(at.x * 10) / 10)); for (const [name, y, ink] of seen) pair(name, story.y(y), ink); }
    else if (at.z !== undefined) { row("x", number(at.x)); row("y", number(at.y)); row("z", number(at.z)); } else if (graphs.some(g => g.kind === "curve")) { row("x", number(at.x)); graphs.forEach((g, i) => { if (g.kind === "curve") row("y", number(g.f(at.x, values)), INKS[i]); }); if (Number.isFinite(at.slope)) pair("Slope here", number(Number(at.slope.toPrecision(4)))); } else { row("x", number(at.x)); row("y", number(at.y)); }
    ui.reading.replaceChildren(...rows); const right = at.at.x > at.width - 380; ui.reading.style.transform = `translate(${at.at.x + (right ? -16 : 16)}px,${Math.max(90, at.at.y - 20)}px) translate(${right ? "-100%" : "0"},-100%)`;
  }

  // --- The three drawings. Each is made when it is first needed.
  function wake() {
    if (!root.open) return; const options = { motion: host.motion, voice: host.voiceLevel, readings }, now = stage();
    if (now !== "flat") plane?.stop(); if (now !== "solid") space?.stop(); if (now !== "deep") deep?.stop();
    if (now === "flat") plane?.start(options); else if (now === "solid") space?.start(options); else deep?.start();
    if (kind() === "formula" && values.t !== undefined) play(playing);
  }
  function openPlane() { plane ??= createPlane(ui.flat, { phone: host.phone, onView: next => { view = next; later(); } }); }
  function openSpace() { return pending ??= Promise.all([takeBack(ui.solid), import("./graph-space-scene.mjs")]).then(([, { createSpace }]) => createSpace(ui.solid, { labels: ui.labels, phone: host.phone })).then(made => { space = made; panels(); return made; }).catch(() => { root.dataset.solid = "off"; ui.status.textContent = "3D drawing is not available here."; }); }
  function openDeep() { return sinking ??= Promise.all([takeBack(ui.deep), import("./graph-deep-scene.mjs")]).then(([, { createDeep }]) => createDeep(ui.deep, { phone: host.phone, onMove: moved, onArrive: arrived })).then(made => { deep = made; panels(); return made; }).catch(() => { root.dataset.deep = "off"; ui.status.textContent = "This pattern cannot be drawn here."; }); }
  const later = () => { clearTimeout(settle); settle = setTimeout(() => { mark(); renderFacts(); }, 160); };
  function mark() {
    if (kind() !== "formula" || graphs.length !== 1 || graphs[0].kind !== "curve") { if (kind() !== "life") plane?.setMarks([]); return; }
    const seen = features(x => graphs[0].f(x, values), view.x0, view.x1); plane.setMarks(["zeros", "highs", "lows"].flatMap(kind => seen[kind].length > 40 ? [] : seen[kind].map(p => ({ ...p, kind }))));
  }

  /** Say why. The bar at the bottom shows on a phone, where the list is hidden. */
  let quiet = 0; function refuse(text) { tell(text); ui.status.textContent = text; } function tell(text, extra = 1500) { caption(text); clearTimeout(quiet); quiet = setTimeout(() => { if (!touring) caption(""); }, readingTime(text) + extra); }

  // --- Showing one thing.
  function choose(id, { byOwner = false, arriving = host.motion(), fly = false } = {}) {
    const next = thingById(id); if (!next) return false; if (next.kind === "formula") { ui.find.value = next.formula; return draw(next.formula, { byOwner, arriving }); }
    if (byOwner) endTour(); begin(next); if (next.kind === "life") { story = lifeById(id); values = lifeStart(story); showLife(arriving); } else if (next.kind === "numbers") showNumbers(arriving);
    else if (next.kind === "shape" || next.kind === "flow") { const what = next.kind === "shape" ? shapeById(id) : flowById(id), put = made => { if (!made || thing !== next) return; made[next.kind === "shape" ? "showShape" : "showFlow"](what, { arriving }); wake(); }; twist = what.bend?.value ?? 0; if (space) put(space); else void openSpace().then(put); }
    else { const put = made => { if (!made || thing !== next) return; made.whole({ point: next.kind === "julia" ? julia : null }); wake(); if (fly) flyTo(PLACES[0]); }; if (deep) put(deep); else void openDeep().then(put); }
    renderDetail(); wake(); return true;
  }
  function begin(next) {
    ui.find.removeAttribute("aria-invalid"); clearTimeout(quiet); caption(""); browse(false); play(false); racing = false; readings(null); graphs = []; story = null; data = null; thing = next; deep?.halt(); if (next && next.tab !== tab) { tab = next.tab; fillList(); } else mark_(); if (next?.kind !== "formula") { ui.find.value = ""; formula = ""; } root.dataset.stage = stage(); ui.status.textContent = next ? next.name : "";
    ui.fly.hidden = stage() !== "deep"; ui.reset.textContent = stage() === "deep" ? "Whole" : "Reset"; ui.detail.scrollTop = 0; renderBar(); panels();
  }
  /** Draw what was typed. Returns false, and says why, if it cannot be read. */
  function draw(text, { byOwner = false, arriving = host.motion() } = {}) {
    if (byOwner) endTour(); let next; const asNumbers = () => { if (!readNumbers(text)) return false; typed = text; own = true; return choose("numbers", { byOwner, arriving }); };
    // "12, 15, 18" can be read as three flat lines too, but the field asks for numbers: they are a chart.
    if (/^[-−+\d.,;\s]+$/.test(text) && readNumbers(text)) return asNumbers();
    try { next = readFormulas(text); } catch (error) { if (readNumbers(text)) return asNumbers(); refuse(error instanceof GraphError ? error.message : "I could not read that."); ui.find.setAttribute("aria-invalid", "true"); return false; }
    begin(thingById(text) ?? { id: text, kind: "formula", tab, formula: text, name: next.map(g => g.label).join(" and ") }); graphs = next; root.dataset.stage = stage(); formula = text; values = startValues(next); show({ arriving });
    ui.status.textContent = `${graphs.map(g => g.label).join(" and ")}`; renderDetail(); playing = "t" in values && host.motion(); wake(); return true;
  }
  function show({ arriving = false, window = null } = {}) {
    view = window ?? frameFor(graphs, values); readings(null); panels();
    if (solid()) { const [graph] = graphs; if (space) space.show(graph, values, view, { arriving, turn: !window }); else void openSpace().then(made => { if (made && graphs[0] === graph) { made.show(graph, values, view, { arriving }); wake(); } }); }
    else { openPlane(); panels(); view = plane.show(graphs, values, view, { arriving }); mark(); }
  }
  /** Room around a graph that starts at zero, for its numbers. */
  const roomy = ({ x0, x1, y0, y1 }, side = 0.1) => ({ x0: x0 - (x1 - x0) * side, x1: x1 + (x1 - x0) * 0.04, y0: y0 - (y1 - y0) * 0.13, y1: y1 + (y1 - y0) * 0.12 });
  function showLife(arriving = false) { openPlane(); panels(); view = plane.show(story.curves.map(([label, f]) => ({ kind: "curve", f, label })), values, roomy(story.frame(values), story.hours ? 0.09 : story.even ? 0.14 : 0.19), { arriving, wear: { names: story.axes.map(inLanguage), x: story.x, y: story.y, even: Boolean(story.even), hours: Boolean(story.hours), between: story.id === "savings" } }); plane.setMarks((story.meet?.(values) ?? []).map(p => ({ ...p, kind: "meet" }))); }
  function showNumbers(arriving = false) {
    data = readNumbers(typed); openPlane(); panels(); if (!data) return; const pairs = data.kind === "pairs", ys = pairs ? data.ys : data.values, n = ys.length, fit = pairs ? lineThrough(data.xs, data.ys) : lineThrough(ys.map((_, i) => i), ys), low = Math.min(...ys, 0), high = Math.max(...ys, 0), x0 = pairs ? Math.min(...data.xs) : -0.6, x1 = pairs ? Math.max(...data.xs) : n - 0.4, spare = pairs ? (x1 - x0) * 0.08 || 1 : 0;
    view = { ...roomy({ x0: x0 - spare, x1: x1 + spare, y0: low, y1: high === low ? low + 1 : high }, pairs || n > 16 ? 0.1 : 0.03) }; plane.showChart({ ...data, look, lines: [{ mark: "line", ...fit }, { mark: "mean", slope: 0, at0: ys.reduce((a, b) => a + b, 0) / n }] }, view, { arriving, wear: { y: v => written(v, data.sign) } }); if (pairs) plane.light("line");
  }
  function range(by) {
    if (stage() === "deep") { deep?.zoom(by); return; } if (kind() === "shape" || kind() === "flow") { space?.scale(by); return; }
    if (solid()) { const cx = (view.x0 + view.x1) / 2, cy = (view.y0 + view.y1) / 2, half = (view.x1 - view.x0) / 2 / by; if (half < 1e-3 || half > 1e5) return; show({ window: { x0: cx - half, x1: cx + half, y0: cy - half, y1: cy + half } }); renderFacts(); } else plane?.zoom(by);
  }
  function again() { endTour(); if (kind() === "formula") { show(); renderFacts(); } else if (kind() === "life") showLife(); else if (kind() === "numbers") showNumbers(); else if (stage() === "deep") deep?.whole({ point: kind() === "julia" ? julia : null, instant: !host.motion() }); else choose(thing.id, { arriving: false }); renderBar(); }

  // --- Flying into a pattern without an end.
  let heard = 0; function moved(at) { const now = performance.now(); if (now - heard < 90) { clearTimeout(moved.last); moved.last = setTimeout(() => { if (deep) moved(deep.view); }, 120); return; } heard = now; const box = ui.detail.querySelector(".graph-depth"); if (!box) return; const zoom = WHOLE.wide / at.w, words = depthWords(zoom); box.firstChild.textContent = words[0]; box.lastChild.textContent = words[1]; }
  function depthWords(zoom) { const { much, name } = bigWords(Math.max(1, zoom)), size = sizeOf(zoom); return [zoom < 1.5 ? "This is the whole figure." : `You are ${much.toLocaleString(LOCALE)}${name ? ` ${name}` : ""} times closer.`, size ? size.times === 1 ? `The whole figure would now be as big as ${size.name}.` : `The whole figure would now be ${size.times.toLocaleString(LOCALE)} times as big as ${size.name}.` : host.phone ? "Pull it apart with two fingers, or press Fly in." : "Roll the mouse wheel, or press Fly in."]; }
  let flown = ""; function flyTo(place) { if (!deep) return; flown = place.id; if (!host.motion()) { deep.at(place); renderBar(); return; } const go = () => { deep.fly(place); renderBar(); }; if (deep.zoomed > 3) { deep.whole({ instant: false }); const wait = () => { if (!root.open || stage() !== "deep") return; if (deep.zoomed <= 1.6) go(); else setTimeout(wait, 60); }; setTimeout(wait, 60); } else go(); for (const node of ui.detail.querySelectorAll("[data-place]")) node.setAttribute("aria-pressed", String(node.dataset.place === place.id)); }
  function arrived(name) { renderBar(); const place = PLACES.find(p => p.name === name); if (!place || touring) return; tell(place.id === "endless" ? "This spiral goes on for ever. Here is where I stop counting." : "And there it is again: a small copy of the whole figure.", 5000); }
  function setJulia(next) { julia = next; for (const node of ui.detail.querySelectorAll("[data-julia]")) node.setAttribute("aria-pressed", String(node.dataset.julia === next.name)); deep?.whole({ point: julia }); placeDot(); }
  /** The Mandelbrot set as a small map; the dot on it is the point held fast. */
  const MAP = { w: 288, h: 216, x0: -2.15, x1: 0.85, y1: 1.125 };
  function mapOf() {
    const box = make("div", "graph-map"), canvas = make("canvas"), dot = make("i"); canvas.width = MAP.w; canvas.height = MAP.h; box.append(canvas, dot); box.tabIndex = 0; box.setAttribute("role", "slider"); box.setAttribute("aria-label", "The point held fast"); const pen = canvas.getContext("2d"), image = pen.createImageData(MAP.w, MAP.h);
    for (let j = 0, k = 0; j < MAP.h; j++) for (let i = 0; i < MAP.w; i++, k += 4) { const cx = MAP.x0 + (MAP.x1 - MAP.x0) * i / MAP.w, cy = MAP.y1 - (MAP.x1 - MAP.x0) * j / MAP.w; let x = 0, y = 0, n = 0; while (n < 90 && x * x + y * y < 16) { const t = x * x - y * y + cx; y = 2 * x * y + cy; x = t; n++; } const s = n === 90 ? 0 : (n / 90) ** 0.45; image.data.set(n === 90 ? [2, 4, 10, 255] : [10 + 235 * s ** 2.2, 26 + 190 * s ** 1.4, 70 + 150 * s, 255], k); } pen.putImageData(image, 0, 0);
    const put = e => { const r = canvas.getBoundingClientRect(), fx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), fy = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); setJulia({ name: "", x: MAP.x0 + (MAP.x1 - MAP.x0) * fx, y: MAP.y1 - (MAP.x1 - MAP.x0) * MAP.h / MAP.w * fy }); };
    box.addEventListener("pointerdown", e => { box.setPointerCapture(e.pointerId); endTour(); put(e); }); box.addEventListener("pointermove", e => { if (e.buttons) put(e); }); box.addEventListener("keydown", e => { const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!by) return; e.preventDefault(); e.stopPropagation(); setJulia({ name: "", x: julia.x + by[0] * 0.01, y: julia.y + by[1] * 0.01 }); }); return box;
  }
  function placeDot() { const box = ui.detail.querySelector(".graph-map"); if (!box) return; const tall = (MAP.x1 - MAP.x0) * MAP.h / MAP.w; box.lastChild.style.left = `${(julia.x - MAP.x0) / (MAP.x1 - MAP.x0) * 100}%`; box.lastChild.style.top = `${(MAP.y1 - julia.y) / tall * 100}%`; box.setAttribute("aria-valuetext", `${number(Number(julia.x.toFixed(3)))}, ${number(Number(julia.y.toFixed(3)))}`); }

  // --- Letters the owner can move, and time.
  function setValue(letter, value, { dragged = true } = {}) {
    values = { ...values, [letter]: value }; if (solid()) space?.setValues(values, dragged); else plane?.setValues(values);
    const row = quick?.querySelector(`[data-letter="${letter}"]`); if (row) { row.querySelector("output").textContent = number(value); if (!dragged) row.querySelector("input").value = value; } if (dragged) later();
  }
  function play(on) {
    playing = on; cancelAnimationFrame(clock); const node = quick?.querySelector("[data-play]"); if (node) node.textContent = on ? "Pause" : "Start"; if (!on || !root.open) return;
    plane?.setMarks([]); let last = performance.now(); const tick = now => { if (!playing || !root.open) return; setValue("t", ((values.t ?? 0) + Math.min(0.1, (now - last) / 1000)) % (Math.PI * 20), { dragged: false }); last = now; clock = requestAnimationFrame(tick); }; clock = requestAnimationFrame(tick);
  }
  function sliders() {
    const box = make("div", "graph-sliders"); for (const letter of Object.keys(values)) {
      const row = make("label", "graph-slider"), input = make("input"), time = letter === "t"; row.dataset.letter = letter; Object.assign(input, { type: "range", min: time ? 0 : -5, max: time ? 62.8 : 5, step: 0.01, value: values[letter] }); input.setAttribute("aria-label", time ? "Time, t" : `Value of ${letter}`);
      input.addEventListener("input", () => { endTour(); if (time) play(false); setValue(letter, Number(input.value)); }); row.append(make("span", "", letter), input, make("output", "", number(values[letter]))); box.append(row);
      if (time) { const node = button(playing ? "Pause" : "Start", () => { const on = !playing; play(on); if (!on) later(); }); node.dataset.play = ""; box.append(node); }
    } return box;
  }
  /** One thing the owner can set, with its name and what it stands at. */
  function setting({ id, name, min, max, step, value, words = number }, act) { const row = make("label", "graph-setting"), input = make("input"), out = make("output", "", words(value)); Object.assign(input, { type: "range", min, max, step, value }); input.dataset.setting = id; input.addEventListener("input", () => { const now = Number(input.value); out.textContent = words(now); act(now); }); row.append(make("span", "", name), out, input); return row; }

  // --- What stands beside the drawing.
  const facts = list => { const box = make("div", "graph-facts"); box.append(...list); return box; }, plain = list => list.map(text => make("p", "", text));
  const askHer = words => { const box = make("div", "pulse-actions"); box.append(button("Ask Athena about this", () => { close(); host.draft(words().map(inLanguage).join(" ")); })); return box; };
  function renderDetail() {
    quick = null; const parts = [], now = kind(), title = text => parts.push(make("h3", "", text));
    if (now === "formula") {
      const key = make("ul", "graph-key"); for (const [i, g] of graphs.entries()) { const item = make("li", "", g.label); if (g.kind !== "surface") { item.classList.add("graph-swatch"); item.style.setProperty("--source", INKS[i]); } key.append(item); } if (thing.tab === "formulas" && thing.name !== graphs[0].label && thingById(thing.id)) title(thing.name); parts.push(key);
      quick = Object.keys(values).length ? sliders() : null; if (quick) parts.push(quick); parts.push(facts([]));
      const table = make("details", "graph-table"); table.append(make("summary", "", "Table of values"), make("div")); table.addEventListener("toggle", renderTable); if (graphs.some(g => g.kind === "curve" || g.kind === "surface")) parts.push(table);
      parts.push(make("p", "pulse-note", "Worked out on this device. Peaks and zeros are found by searching the part in view."), askHer(() => [`Explain ${graphs.map(g => g.label).join(" and ")} to me.`]));
    } else if (now === "life") {
      title(thing.name); const box = make("div", "graph-settings"); box.append(...story.sliders.map(s => setting({ ...s, value: values[s.id] }, next => { endTour(); values = { ...values, [s.id]: next }; showLife(); renderFacts(); }))); parts.push(box, facts([]));
      const key = make("ul", "graph-key graph-names"); key.append(...story.curves.map(([name], i) => { const item = make("li", "graph-swatch", name); item.style.setProperty("--source", INKS[i]); return item; })); if (story.curves.length > 1) parts.push(key); parts.push(make("p", "pulse-note", story.note), askHer(() => [`${inLanguage(thing.name)}:`, ...story.facts(values), "What should I think about?"]));
    } else if (now === "numbers") {
      title(thing.name); const label = make("label", "graph-numbers"), area = make("textarea"); area.value = typed; area.rows = 7; area.spellcheck = false; area.addEventListener("input", () => { typed = area.value; own = true; showNumbers(); renderFacts(); }); label.append(make("span", "", "One line for each: a name and a number"), area); const looks = make("div", "graph-looks"); looks.append(...[["bars", "Bars"], ["line", "Line"]].map(([id, name]) => { const node = button(name, () => { look = id; for (const other of looks.children) other.setAttribute("aria-pressed", String(other === node)); showNumbers(host.motion()); }); node.setAttribute("aria-pressed", String(id === look)); return node; }));
      parts.push(label, looks, facts([]), make("p", "pulse-note", "You can paste rows from a spreadsheet. Your numbers stay on this device."), askHer(() => ["Here are my numbers:", `${typed.trim().split(/\s*\n\s*/).join("; ")}.`, "What do you notice?"]));
    } else if (now === "shape" || now === "flow") {
      const what = now === "shape" ? shapeById(thing.id) : flowById(thing.id); title(thing.name); if (what.bend) { const box = make("div", "graph-settings"); box.append(setting({ ...what.bend, words: v => `${Math.round(v * 100)} %` }, next => { endTour(); twist = next; space?.setBend(next); })); parts.push(box); } parts.push(facts(plain(what.facts)));
      if (now === "flow") { const box = make("div", "graph-race"), apart = make("p", "graph-apart"), go = button("Start two points a hair apart", () => { endTour(); setRace(!racing); }); go.dataset.race = ""; box.append(go, apart); parts.push(box); } parts.push(askHer(() => [`Tell me more about ${{ strip: "the Möbius strip", bottle: "the Klein bottle", knot: "the trefoil knot", ring: "the torus", shell: "spirals in seashells", film: "soap films and minimal surfaces", butterfly: "the butterfly effect", tangle: "the Thomas attractor", apple: "the Aizawa attractor", claws: "the Halvorsen attractor" }[thing.id]}.`]));
    } else {
      title(thing.name); const depth = make("div", "graph-depth"); depth.setAttribute("role", "status"); depth.append(...depthWords(1).map(text => make("p", "", text))); if (now === "mandelbrot") parts.push(depth);
      if (now === "mandelbrot") { const places = make("div", "graph-places"); places.append(...PLACES.map((p, i) => { const node = button("", () => { endTour(); flyTo(p); }), picture = make("i"); picture.style.setProperty("--face", `${i / (PLACES.length - 1) * 100}%`); node.dataset.place = p.id; node.title = p.line; node.setAttribute("aria-pressed", "false"); node.append(picture, make("span", "", p.name)); return node; })); parts.push(make("h4", "", "Places to fly to"), places); }
      else { const names = make("div", "graph-looks graph-julias"); names.append(...JULIAS.map(j => { const node = button(j.name, () => { endTour(); setJulia(j); }); node.dataset.julia = j.name; node.setAttribute("aria-pressed", String(j === julia)); return node; })); parts.push(mapOf(), names); }
      parts.push(facts(plain(DEEP_WORDS[now])), askHer(() => [now === "julia" ? "Tell me more about Julia sets." : "Tell me more about the Mandelbrot set."]));
    }
    ui.detail.replaceChildren(...parts); placeDot(); renderFacts();
  }
  function setRace(on) { racing = on; const box = ui.detail.querySelector(".graph-race"); if (!box) return; box.firstChild.textContent = on ? "Show the whole path" : "Start two points a hair apart"; if (!on) box.lastChild.textContent = ""; let first = 0; space?.race(on, apart => { first ||= apart; box.lastChild.textContent = apart < first * 30 ? "Side by side: nobody could tell them apart." : apart < first * 3000 ? "Still close, but the gap grows and grows." : "Now they have nothing to do with each other."; }); }
  function renderFacts() {
    const box = ui.detail.querySelector(".graph-facts"); if (!box) return; const now = kind(); if (now === "life") { box.replaceChildren(...plain(story.facts(values))); return; }
    if (now === "numbers") { const list = data ? numberFacts(data) : []; box.replaceChildren(...(own || !data ? [] : [make("p", "pulse-note", "These are an example. Put in your own.")]), ...(data ? list.map(line => line.mark ? factButton(box, line) : make("p", "", line.text)) : [make("p", "", "I need at least two numbers.")])); if (data?.short) box.append(make("p", "pulse-note", "Only the first 60 are drawn.")); return; }
    if (now !== "formula") return; if (graphs.length > 1) { box.replaceChildren(...meetings()); renderTable(); return; } const area = areaFact(graphs[0], view, values);
    box.replaceChildren(...[...describe(graphs[0], view, values), ...(area ? [area] : [])].map(line => !line.mark || line.mark === "slope" ? make("p", "", line.text) : factButton(box, line))); renderTable();
  }
  function factButton(box, line) { const node = button(line.text, () => { endTour(); const on = node.getAttribute("aria-pressed") !== "true"; for (const other of box.querySelectorAll("button")) other.setAttribute("aria-pressed", "false"); node.setAttribute("aria-pressed", String(on)); point(on ? line : null); }, "graph-fact"); node.setAttribute("aria-pressed", "false"); return node; }
  /** Where two curves cross. */
  function meetings() { if (graphs.length !== 2 || !graphs.every(g => g.kind === "curve")) return []; const [a, b] = graphs, found = features(x => a.f(x, values) - b.f(x, values), view.x0, view.x1).zeros; plane.setMarks(found.slice(0, 40).map(p => ({ x: p.x, y: a.f(p.x, values), kind: "meet" }))); return [make("p", "", found.length ? found.length > 4 ? `They cross ${found.length} times in view.` : `They cross at ${found.map(p => `(${number(p.x)}, ${number(a.f(p.x, values))})`).join(" and ")}.` : "They do not cross in view.")]; }
  function renderTable() {
    const box = ui.detail.querySelector(".graph-table"); if (!box?.open) return; const table = make("table"), head = make("tr"), body = make("tbody"), cell = (tag, text) => make(tag, "", text), xs = ticks(view.x0, view.x1, solid() ? 5 : 10).map(x => Number(x.toPrecision(10)));
    if (solid()) { const ys = ticks(view.y0, view.y1, 4).map(y => Number(y.toPrecision(10))); head.append(cell("th", "x \\ y"), ...ys.map(y => cell("th", number(y)))); for (const x of xs) { const row = make("tr"); row.append(cell("th", number(x)), ...ys.map(y => cell("td", number(graphs[0].f(x, y, values))))); body.append(row); } }
    else { const curves = graphs.filter(g => g.kind === "curve"); head.append(cell("th", "x"), ...curves.map(g => cell("th", g.label.replace(/^y = /, "")))); for (const x of xs) { const row = make("tr"); row.append(cell("th", number(x)), ...curves.map(g => cell("td", number(g.f(x, values))))); body.append(row); } }
    const top = make("thead"); top.append(head); table.append(top, body); box.lastElementChild.replaceChildren(table);
  }
  function point(line) {
    if (kind() === "numbers") { plane?.light(line?.mark === "line" || line?.mark === "mean" ? line.mark : data?.kind === "pairs" ? "line" : null); plane?.choose(line?.at ?? null); return; } if (kind() !== "formula") return;
    if (solid()) space?.pick(line?.top ? line.top.x : null, line?.top?.y); else { plane?.shade(line?.mark === "area" ? line : null); plane?.light(line?.mark === "area" ? null : line?.mark ?? null); }
  }

  const caption = text => { const was = wordsAside(root, ui.caption); ui.caption.hidden = !text; ui.line.textContent = text; if (was !== wordsAside(root, ui.caption)) panels(); };
  const renderBar = () => { ui.tour.textContent = touring ? "Stop" : "Talk me through it"; ui.fly.textContent = deep?.flying ? "Stop" : "Fly in"; };
  function endTour() { if (!touring) return; tour++; touring = false; host.hush(); caption(""); point(null); renderBar(); }
  /** What she says about the thing on the screen, one sentence after the other. */
  function sayings() {
    const now = kind(); if (now === "life") return [{ text: `${thing.name}.` }, ...story.facts(values).map(text => ({ text }))]; if (now === "numbers") return data ? numberFacts(data) : [{ text: "I need at least two numbers." }]; if (now === "shape") return shapeById(thing.id).facts.map(text => ({ text })); if (now === "flow") return flowById(thing.id).facts.map(text => ({ text })); if (now !== "formula") return DEEP_WORDS[now].map((text, i) => ({ text, fly: now === "mandelbrot" && i === 1 }));
    return [{ text: graphs.length > 1 ? `Here are ${graphs.map(g => g.label).join(" and ")}.` : `Here is ${graphs[0].label}.` }, ...(graphs.length > 1 ? meetings().map(node => ({ mark: "meet", text: node.textContent })) : describe(graphs[0], view, values))];
  }
  async function startTour({ aloud }) {
    endTour(); const mine = ++tour; touring = true; renderBar(); let speaking = aloud;
    for (const stop of sayings()) {
      if (stop.fly) flyTo(PLACES[0]); point(stop.mark && stop.mark !== "slope" ? stop : null); caption(stop.text); const heard = speaking ? await host.speak(kind() === "formula" ? spoken(stop.text) : stop.text) : "silent"; if (mine !== tour) return; if (heard === "stopped") break;
      if (heard === "silent") { speaking = false; await host.wait(readingTime(stop.text)); if (mine !== tour) return; }
    }
    touring = false; caption(""); point(null); renderBar();
  }
  /** What is on the screen as a PNG, on the night blue it stands on. */
  async function save() {
    try {
      const now = stage(), from = now === "deep" ? deep?.still() : now === "solid" ? space?.still() : (plane.setPanels({ left: 40, right: 40, top: 40, bottom: 40 }), plane.still()); if (!from) return; const sheet = make("canvas"); sheet.width = from.width; sheet.height = from.height; const pen = sheet.getContext("2d"), light = pen.createRadialGradient(sheet.width / 2, sheet.height * 0.45, 0, sheet.width / 2, sheet.height * 0.45, Math.max(sheet.width, sheet.height) * 0.6); light.addColorStop(0, "#0c2148"); light.addColorStop(1, "#050b18"); pen.fillStyle = light; pen.fillRect(0, 0, sheet.width, sheet.height); pen.drawImage(from, 0, 0); if (now === "flat") panels();
      const blob = await new Promise(done => sheet.toBlob(done, "image/png")), name = `${(thing?.name ?? "").replace(/\//g, "÷").replace(/[<>:"\\|?*\p{C}]/gu, " ").replace(/\s+/g, " ").replace(/^[\s.]+|[\s.]+$/g, "").slice(0, 60) || "Graph"}.png`; if (await host.save(name, new Uint8Array(await blob.arrayBuffer()))) tell("Saved as a picture.");
    } catch (error) { tell(plainTrouble(error)); }
  }
  /** Open on a request from parseGraphRequest; returns the words that stay in the
   *  conversation. */
  function open(request = { formula: "" }, { tell: talk = false, aloud = host.autoSpeak() } = {}) {
    if (!ui.list.children.length) fillList(); if (!root.open) root.showModal(); endTour(); browse(false);
    if (request.numbers) { typedBefore = null; if (request.look) look = request.look; typed = request.lines || request.numbers.split(/\n|;/).length > 1 ? request.numbers : request.numbers.split(/,\s+(?:and\s+)?|\s+and\s+/).join("\n"); own = true; choose("numbers"); }
    else if (request.thing) { choose(request.thing, { fly: request.fly }); if (talk && !request.fly) void startTour({ aloud }); }
    else if (request.problem) { if (!thing) draw("sin(x)"); ui.find.value = request.formula; refuse(request.problem); ui.find.setAttribute("aria-invalid", "true"); wake(); }
    else if (request.formula) { ui.find.value = request.formula; if (draw(request.formula) && talk) void startTour({ aloud }); }
    else if (thing) { if (kind() === "formula") draw(formula, { arriving: false }); else choose(thing.id, { arriving: false }); } else choose(FIRST);
    return graphsAnswer(request);
  }
  function close() { if (root.open) root.close(); }
  /** CHART-TALK-1: what was said about the numbers that stand there. @returns {{ say: string, look?: string, numbers: string } | null} */
  let typedBefore = null;
  function asked(content) {
    if (kind() !== "numbers" || !own) return null; if (typedBefore !== null && /^\W*(?:please )?(?:undo|(?:take|put) (?:that|it) back)(?: (?:that|it))?\W*$/i.test(content)) { const back = typedBefore; typedBefore = null; look = back.look; open({ numbers: back.typed, lines: true }); return { say: "Taken back.", numbers: back.typed }; }
    const wish = chartTalk(content, { typed, look }); if (!wish) return null; if (wish.look === "pie") return { ...wish, numbers: typed }; const was = { typed, look }; if (wish.look) look = wish.look; if (wish.look || wish.typed) open({ numbers: wish.typed ?? typed, lines: true }); if (wish.typed || look !== was.look) typedBefore = was; return { ...wish, numbers: typed };
  }

  /** GRAPH-TALK-1: the same numbers, changed by what was said. "Undo" brings the old ones back. */
  function retype(next) { const was = { typed, look }; open({ numbers: next, lines: true }); typedBefore = was; }

  /** From one x to another, as high as the curves go there. */
  function windowed(x0, x1) { if (kind() !== "formula" || solid()) return; const ys = graphs.filter(g => g.kind === "curve").flatMap(g => Array.from({ length: 241 }, (_, i) => g.f(x0 + (x1 - x0) * i / 240, values))).filter(y => Number.isFinite(y) && Math.abs(y) < 1e6).sort((a, b) => a - b), low = ys[Math.floor(ys.length * .02)] ?? -(x1 - x0) / 2, high = ys[Math.ceil(ys.length * .98) - 1] ?? (x1 - x0) / 2, pad = (high - low) * .15 || 1; show({ window: { x0, x1, y0: Math.min(low, 0) - pad, y1: Math.max(high, 0) + pad } }); renderFacts(); }

  ui.form.addEventListener("submit", e => { e.preventDefault(); if (draw(ui.find.value, { byOwner: true })) ui.find.blur(); });
  ui.wider.addEventListener("click", () => range(1 / 1.5)); ui.closer.addEventListener("click", () => range(1.5)); ui.reset.addEventListener("click", again); ui.fly.addEventListener("click", () => { if (deep?.flying) { deep.halt(); endTour(); renderBar(); } else if (kind() === "julia") { const eye = eyeOf(julia); deep?.whole({ point: julia }); deep?.fly({ re: eye.x.toFixed(17), im: eye.y.toFixed(17), wide: 1e-11, name: "" }); renderBar(); } else flyTo(PLACES[Math.max(0, PLACES.findIndex(p => p.id === flown) + 1) % PLACES.length]); });
  ui.tour.addEventListener("click", () => touring ? endTour() : void startTour({ aloud: true })); ui.save.addEventListener("click", () => void save()); ui.browse.addEventListener("click", () => browse(!root.hasAttribute("data-browse"))); ui.close.addEventListener("click", close);
  for (const type of ["pointerdown", "wheel"]) ui.deep.addEventListener(type, () => setTimeout(renderBar, 0), { passive: true });
  root.addEventListener("cancel", e => { if (touring) { e.preventDefault(); endTour(); } });
  root.addEventListener("keydown", e => {
    if (/^(?:INPUT|TEXTAREA)$/.test(e.target.tagName)) return; const by = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (by) { if (stage() === "deep") deep?.move(-by[0] * 0.08, by[1] * 0.08); else if (solid()) space?.swing(-by[0] * 0.15, -by[1] * 0.15); else plane?.pan(by[0] * 40, by[1] * 40); e.preventDefault(); } else if (e.key === "+" || e.key === "=") range(1.25); else if (e.key === "-") range(1 / 1.25);
  });
  root.addEventListener("close", () => { endTour(); cancelAnimationFrame(clock); clearTimeout(settle); clearTimeout(quiet); caption(""); deep?.halt(); plane?.stop(); space?.stop(); deep?.stop(); });
  addEventListener("resize", panels);
  restWhenClosed(root, ui.solid, () => { if (!space) return false; space.dispose(); space = pending = null; return true; }); restWhenClosed(root, ui.deep, () => { if (!deep) return false; deep.dispose(); deep = sinking = null; return true; });
  return Object.freeze({ open, asked, close, draw, choose, range, retype, window: windowed, set: (letter, value) => { if (letter in values) setValue(letter, value); renderDetail(); }, get typed() { return own ? typed : ""; }, get isOpen() { return root.open; }, get graphs() { return graphs; }, get view() { return view; }, get plane() { return plane; }, get surface() { return space; }, get deep() { return deep; }, get thing() { return thing; }, get twist() { return twist; } });
}
