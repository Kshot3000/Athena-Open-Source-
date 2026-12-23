/**
 * GRAPH-1: the "Graphs" view. A formula box, examples, the drawing, and
 * what is true of it. Works offline, uses no model.
 */
import { EXAMPLES, GraphError, describe, features, frameFor, graphAnswer, number, readFormulas, spoken, startValues, ticks } from "./graph-source.mjs";
import { INKS, createPlane, createSurface } from "./graph-scene.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";

const readingTime = text => Math.max(2600, text.split(/\s+/).length * 330);

export function createGraphs(root, host) {
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act) => { const node = make("button", "", text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["flat", "solid", "labels", "reading", "form", "find", "status", "list", "detail", "caption", "line", "wider", "closer", "reset", "tour", "browse", "close"].map(name => [name, root.querySelector(`[data-graph="${name}"]`)]));
  let graphs = [], values = {}, view = null, formula = "", plane = null, surface = null, pending = null, playing = false, clock = 0, settle = 0, tour = 0, touring = false, quick = null;
  const solid = () => graphs[0]?.kind === "surface";

  // Built the first time it is opened: reading every example takes a while.
  let listed = false;
  function fillList() { if (listed) return; listed = true; ui.list.replaceChildren(...EXAMPLES.flatMap(([name, items]) => { const list = make("ul", "pulse-list"); list.append(...items.map(text => { const row = make("li"), pick = button("", () => { ui.find.value = text; draw(text, { byOwner: true }); }); pick.className = "pulse-story graph-row"; pick.dataset.formula = text; pick.append(make("strong", "", readFormulas(text).map(g => g.label.replace(/^y = /, "")).join("  and  "))); row.append(pick); return row; })); return [make("h3", "sky-section", name), list]; })); }

  const browse = on => { root.toggleAttribute("data-browse", on); ui.browse.textContent = on ? "Back" : "Examples"; ui.browse.setAttribute("aria-pressed", String(on)); };
  function panels() {
    const wide = root.clientWidth > 760, free = wide ? { left: root.querySelector(".pulse-side").offsetWidth + 34, right: ui.detail.offsetWidth + 34, top: 84, bottom: 84 } : { left: 0, right: 0, top: 8, bottom: 8 };
    plane?.setPanels(free); surface?.setPanels(free);
  }
  /** Numbers beside the pointer. The text stays in the text colour. */
  function readings(at) {
    ui.reading.hidden = !at; if (!at) return; const rows = [], row = (name, value, ink) => { const line = make("span", "graph-value", `${name} = ${value}`); if (ink) { line.style.setProperty("--source", ink); line.classList.add("graph-swatch"); } rows.push(line); };
    if (at.z !== undefined) { row("x", number(at.x)); row("y", number(at.y)); row("z", number(at.z)); } else if (graphs.some(g => g.kind === "curve")) { row("x", number(at.x)); graphs.forEach((g, i) => { if (g.kind === "curve") row("y", number(g.f(at.x, values)), INKS[i]); }); } else { row("x", number(at.x)); row("y", number(at.y)); }
    ui.reading.replaceChildren(...rows); const right = at.at.x > at.width - 180; ui.reading.style.transform = `translate(${at.at.x + (right ? -14 : 14)}px,${Math.max(10, at.at.y - 20)}px) translate(${right ? "-100%" : "0"},-100%)`;
  }
  function wake() {
    if (!root.open) return; const options = { motion: host.motion, voice: host.voiceLevel, readings };
    if (solid()) { plane?.stop(); surface?.start(options); } else { surface?.stop(); plane?.start(options); }
    if (values.t !== undefined) play(playing);
  }
  function openPlane() { plane ??= createPlane(ui.flat, { phone: host.phone, onView: next => { view = next; later(); } }); }
  function openSurface() { return pending ??= takeBack(ui.solid).then(() => createSurface(ui.solid, { labels: ui.labels, phone: host.phone })).then(made => { surface = made; panels(); return made; }).catch(() => { root.dataset.solid = "off"; ui.status.textContent = "3D drawing is not available here."; }); }
  const later = () => { clearTimeout(settle); settle = setTimeout(() => { mark(); renderFacts(); }, 160); };
  function mark() {
    if (graphs.length !== 1 || graphs[0].kind !== "curve") { plane?.setMarks([]); return; }
    const seen = features(x => graphs[0].f(x, values), view.x0, view.x1); plane.setMarks(["zeros", "highs", "lows"].flatMap(kind => seen[kind].length > 40 ? [] : seen[kind].map(p => ({ ...p, kind }))));
  }

  /** Say why. The bar at the bottom shows on a phone, where the list is hidden. */
  let quiet = 0; function refuse(text) { ui.status.textContent = text; caption(text); clearTimeout(quiet); quiet = setTimeout(() => { if (!touring) caption(""); }, readingTime(text) + 1500); }
  /** Draw what was typed. Returns false, and says why, if it cannot be read. */
  function draw(text, { byOwner = false } = {}) {
    if (byOwner) endTour(); let next; try { next = readFormulas(text); } catch (error) { refuse(error instanceof GraphError ? error.message : "I could not read that."); ui.find.setAttribute("aria-invalid", "true"); return false; }
    ui.find.removeAttribute("aria-invalid"); clearTimeout(quiet); caption(""); browse(false); play(false); graphs = next; formula = text; values = startValues(next); show({ arriving: host.motion() });
    for (const node of ui.list.querySelectorAll("[data-formula]")) node.setAttribute("aria-pressed", String(node.dataset.formula === text));
    ui.status.textContent = `${graphs.map(g => g.label).join(" and ")}`; renderDetail(); ui.detail.scrollTop = 0; playing = "t" in values && host.motion(); wake(); return true;
  }
  function show({ arriving = false, window = null } = {}) {
    view = window ?? frameFor(graphs, values); root.dataset.shape = solid() ? "solid" : "flat"; readings(null); panels();
    if (solid()) { const [graph] = graphs; if (surface) surface.show(graph, values, view, { arriving, turn: !window }); else void openSurface().then(made => { if (made && graphs[0] === graph) { made.show(graph, values, view, { arriving }); wake(); } }); }
    else { openPlane(); panels(); view = plane.show(graphs, values, view, { arriving }); mark(); }
  }
  function range(by) { if (solid()) { const cx = (view.x0 + view.x1) / 2, cy = (view.y0 + view.y1) / 2, half = (view.x1 - view.x0) / 2 / by; if (half < 1e-3 || half > 1e5) return; show({ window: { x0: cx - half, x1: cx + half, y0: cy - half, y1: cy + half } }); renderFacts(); } else plane?.zoom(by); }

  // --- Letters the owner can move, and time.
  function setValue(letter, value, { dragged = true } = {}) {
    values = { ...values, [letter]: value }; if (solid()) surface?.setValues(values, dragged); else plane?.setValues(values);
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
  function renderDetail() {
    const parts = [], key = make("ul", "graph-key"); for (const [i, g] of graphs.entries()) { const item = make("li", "", g.label); if (g.kind !== "surface") { item.classList.add("graph-swatch"); item.style.setProperty("--source", INKS[i]); } key.append(item); } parts.push(key);
    quick = Object.keys(values).length ? sliders() : null; if (quick) parts.push(quick); const facts = make("div", "graph-facts"); parts.push(facts);
    const table = make("details", "graph-table"); table.append(make("summary", "", "Table of values"), make("div")); table.addEventListener("toggle", renderTable); if (graphs.some(g => g.kind === "curve" || g.kind === "surface")) parts.push(table);
    parts.push(make("p", "pulse-note", "Worked out on this device. Peaks and zeros are found by searching the part in view.")); const actions = make("div", "pulse-actions"); actions.append(button("Ask Athena about this", () => { close(); host.draft(`Explain ${graphs.map(g => g.label).join(" and ")} to me.`); })); parts.push(actions); ui.detail.replaceChildren(...parts); renderFacts();
  }
  function renderFacts() {
    const box = ui.detail.querySelector(".graph-facts"); if (!box) return; if (graphs.length > 1) { box.replaceChildren(...meetings()); renderTable(); return; }
    box.replaceChildren(...describe(graphs[0], view, values).map(line => { if (!line.mark || line.mark === "slope") return make("p", "", line.text); const node = button(line.text, () => { endTour(); const on = node.getAttribute("aria-pressed") !== "true"; for (const other of box.querySelectorAll("button")) other.setAttribute("aria-pressed", "false"); node.setAttribute("aria-pressed", String(on)); point(on ? line : null); }); node.className = "graph-fact"; node.setAttribute("aria-pressed", "false"); return node; })); renderTable();
  }
  /** Where two curves cross. */
  function meetings() { if (graphs.length !== 2 || !graphs.every(g => g.kind === "curve")) return []; const [a, b] = graphs, found = features(x => a.f(x, values) - b.f(x, values), view.x0, view.x1).zeros; plane.setMarks(found.slice(0, 40).map(p => ({ x: p.x, y: a.f(p.x, values), kind: "meet" }))); return [make("p", "", found.length ? found.length > 4 ? `They cross ${found.length} times in view.` : `They cross at ${found.map(p => `(${number(p.x)}, ${number(a.f(p.x, values))})`).join(" and ")}.` : "They do not cross in view.")]; }
  function renderTable() {
    const box = ui.detail.querySelector(".graph-table"); if (!box?.open) return; const table = make("table"), head = make("tr"), body = make("tbody"), cell = (tag, text) => make(tag, "", text), xs = ticks(view.x0, view.x1, solid() ? 5 : 10).map(x => Number(x.toPrecision(10)));
    if (solid()) { const ys = ticks(view.y0, view.y1, 4).map(y => Number(y.toPrecision(10))); head.append(cell("th", "x \\ y"), ...ys.map(y => cell("th", number(y)))); for (const x of xs) { const row = make("tr"); row.append(cell("th", number(x)), ...ys.map(y => cell("td", number(graphs[0].f(x, y, values))))); body.append(row); } }
    else { const curves = graphs.filter(g => g.kind === "curve"); head.append(cell("th", "x"), ...curves.map(g => cell("th", g.label.replace(/^y = /, "")))); for (const x of xs) { const row = make("tr"); row.append(cell("th", number(x)), ...curves.map(g => cell("td", number(g.f(x, values))))); body.append(row); } }
    const top = make("thead"); top.append(head); table.append(top, body); box.lastElementChild.replaceChildren(table);
  }
  function point(line) { if (solid()) surface?.pick(line?.top ? line.top.x : null, line?.top?.y); else plane?.light(line?.mark ?? null); }

  const caption = text => { ui.caption.hidden = !text; ui.line.textContent = text; };
  const renderBar = () => { ui.tour.textContent = touring ? "Stop" : "Talk me through it"; };
  function endTour() { if (!touring) return; tour++; touring = false; host.hush(); caption(""); point(null); renderBar(); }
  async function startTour({ aloud }) {
    endTour(); const mine = ++tour; touring = true; renderBar(); let speaking = aloud;
    const stops = [{ text: graphs.length > 1 ? `Here are ${graphs.map(g => g.label).join(" and ")}.` : `Here is ${graphs[0].label}.` }, ...(graphs.length > 1 ? meetings().map(node => ({ mark: "meet", text: node.textContent })) : describe(graphs[0], view, values))];
    for (const stop of stops) {
      point(stop.mark && stop.mark !== "slope" ? stop : null); caption(stop.text); const heard = speaking ? await host.speak(spoken(stop.text)) : "silent"; if (mine !== tour) return; if (heard === "stopped") break;
      if (heard === "silent") { speaking = false; await host.wait(readingTime(stop.text)); if (mine !== tour) return; }
    }
    touring = false; caption(""); point(null); renderBar();
  }
  /** Open on a request from parseGraphRequest; returns the words that stay
   * in the conversation. */
  function open(request = { formula: "" }, { tell = false, aloud = host.autoSpeak() } = {}) {
    fillList(); if (!root.open) root.showModal(); endTour(); browse(false); const wanted = request.formula || formula || "sin(x)"; ui.find.value = wanted;
    if (request.problem) { if (!graphs.length) draw("sin(x)"); ui.find.value = wanted; refuse(request.problem); ui.find.setAttribute("aria-invalid", "true"); wake(); } else if (draw(wanted) && tell && request.formula) void startTour({ aloud });
    return graphAnswer(request);
  }
  function close() { if (root.open) root.close(); }

  ui.form.addEventListener("submit", e => { e.preventDefault(); if (draw(ui.find.value, { byOwner: true })) ui.find.blur(); });
  ui.wider.addEventListener("click", () => range(1 / 1.5)); ui.closer.addEventListener("click", () => range(1.5)); ui.reset.addEventListener("click", () => { endTour(); show(); renderFacts(); });
  ui.tour.addEventListener("click", () => touring ? endTour() : void startTour({ aloud: true })); ui.browse.addEventListener("click", () => browse(!root.hasAttribute("data-browse"))); ui.close.addEventListener("click", close);
  root.addEventListener("cancel", e => { if (touring) { e.preventDefault(); endTour(); } });
  root.addEventListener("keydown", e => {
    if (/^(?:INPUT|TEXTAREA)$/.test(e.target.tagName)) return; const by = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (by) { if (solid()) surface?.swing(-by[0] * 0.15, -by[1] * 0.15); else plane?.pan(by[0] * 40, by[1] * 40); e.preventDefault(); } else if (e.key === "+" || e.key === "=") range(1.25); else if (e.key === "-") range(1 / 1.25);
  });
  root.addEventListener("close", () => { endTour(); cancelAnimationFrame(clock); clearTimeout(settle); clearTimeout(quiet); caption(""); plane?.stop(); surface?.stop(); });
  addEventListener("resize", panels);
  restWhenClosed(root, ui.solid, () => { if (!surface) return false; surface.dispose(); surface = pending = null; return true; });
  return Object.freeze({ open, close, draw, get isOpen() { return root.open; }, get graphs() { return graphs; }, get view() { return view; }, get plane() { return plane; }, get surface() { return surface; } });
}
