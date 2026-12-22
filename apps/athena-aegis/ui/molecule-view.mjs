/**
 * MOLECULE-1: the "Molecules" view. A list to choose from, the shape in
 * the middle, and what is known about it. Works offline, uses no model.
 */
import { ELEMENTS, GROUPS, atomWords, countAtoms, distance, elementName, findMolecule, molecularTour, moleculeAnswer, moleculeById, provenance } from "./molecule-source.mjs";
import { createMoleculeScene } from "./molecule-scene.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";

const readingTime = text => Math.max(2800, text.split(/\s+/).length * 330);
const LOOKS = [["sticks", "Ball and stick"], ["full", "Space filling"], ["cloud", "See-through"]];

export function createMolecules(root, host) {
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act) => { const node = make("button", "", text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["canvas", "labels", "form", "find", "names", "status", "list", "detail", "caption", "line", "looks", "tour", "browse", "close"].map(name => [name, root.querySelector(`[data-mol="${name}"]`)]));
  let molecule = null, scene = null, pending = null, look = "sticks", part = null, picked = [], tour = 0, touring = false;

  ui.names.replaceChildren(...GROUPS.flatMap(group => group.items).map(m => { const o = make("option"); o.value = m.name; return o; }));
  ui.list.replaceChildren(...GROUPS.flatMap(({ kind, items }) => {
    const heading = make("h3", "sky-section", kind), list = make("ul", "pulse-list");
    list.append(...items.map(m => { const row = make("li"), pick = button("", () => show(m, { byOwner: true })); pick.className = "pulse-story mol-row"; pick.dataset.id = m.id; pick.append(make("strong", "", m.name), formula(m.formula)); row.append(pick); return row; }));
    return [heading, list];
  }));
  ui.looks.replaceChildren(...LOOKS.map(([id, name]) => { const node = button(name, () => { look = id; scene?.setLook(id); renderBar(); }); node.dataset.look = id; return node; }));

  /** H2O with the 2 set low. */
  function formula(text) {
    const node = make("small", "mol-formula");
    node.append(...text.split(/(\d+)/).filter(Boolean).map(bit => /\d/.test(bit) ? make("sub", "", bit) : document.createTextNode(bit)));
    return node;
  }
  /** On a phone the list and the details share one place. */
  function browse(on) { root.toggleAttribute("data-browse", on); ui.browse.textContent = on ? "Back" : "Browse"; ui.browse.setAttribute("aria-pressed", String(on)); }
  function openScene() {
    pending ??= takeBack(ui.canvas).then(() => createMoleculeScene(ui.canvas, { labels: ui.labels, phone: host.phone, onPick: pickAtom }))
      .then(made => { scene = made; scene.setLook(look); panels(); if (molecule) scene.show(molecule, { arriving: host.motion() }); if (part) focus(part); wake(); })
      .catch(() => { root.dataset.scene = "off"; });
  }
  function wake() { if (scene && root.open) scene.start({ motion: host.motion, voice: host.voiceLevel }); }
  /** Keep the shape clear of the panels on a wide window. */
  function panels() {
    const wide = root.clientWidth > 760, side = root.querySelector(".pulse-side");
    scene?.setPanels(wide ? { left: side.offsetWidth + 18, right: ui.detail.offsetWidth + 18 } : { left: 0, right: 0 });
  }
  function show(next, { byOwner = false } = {}) {
    if (byOwner) endTour();
    browse(false); molecule = next; part = null; picked = [];
    for (const node of ui.list.querySelectorAll("button")) { const on = node.dataset.id === next.id; node.setAttribute("aria-pressed", String(on)); if (on) node.scrollIntoView({ block: "center" }); }
    ui.status.textContent = `${next.name}. ${next.atoms.length} atoms shown.`;
    renderDetail(); panels(); scene?.show(next, { arriving: host.motion() }); scene?.light(null); renderBar(); ui.detail.scrollTop = 0;
  }
  function focus(next) {
    part = next; picked = []; scene?.mark([]); scene?.light(next?.atoms ?? null, next?.title);
    for (const node of ui.detail.querySelectorAll("[data-part]")) node.setAttribute("aria-pressed", String(node.dataset.part === next?.kind));
  }
  function pickAtom(i) {
    endTour(); focus(null);
    picked = i === null ? [] : picked.length === 1 && picked[0] !== i ? [picked[0], i] : [i];
    scene.mark(picked);
    if (picked.length === 2) scene.light(null);
    renderDetail();
  }
  const facts = rows => { const table = make("dl", "sky-facts"); for (const [name, value] of rows) table.append(make("dt", "", name), make("dd", "", value)); return table; };
  function renderDetail() {
    const m = molecule, parts = [make("h3", "", m.name)];
    if (m.formula) { const line = make("p", "mol-line"); line.append(formula(m.formula)); if (m.mass) line.append(` · ${m.mass} g/mol`); parts.push(line); }
    parts.push(make("p", "", m.about));
    const key = make("ul", "mol-key"); for (const [symbol, n] of countAtoms(m)) { const item = make("li", "", m.repeats ? elementName(symbol) : `${n} ${elementName(symbol)}`); item.style.setProperty("--source", ELEMENTS[symbol][1]); key.append(item); } parts.push(key);
    if (picked.length === 1) {
      const words = atomWords(m, m.atoms[picked[0]]), box = make("div", "mol-atom");
      box.append(make("h4", "", words.title), facts([...words.near, ...(words.angle ? [["angle", words.angle]] : [])]), make("p", "pulse-note", "Tap another atom to measure between them.")); parts.push(box);
    } else if (picked.length === 2) {
      const [a, b] = picked.map(i => m.atoms[i]), box = make("div", "mol-atom");
      box.append(make("h4", "", `${elementName(a.symbol)} to ${elementName(b.symbol)}`), make("p", "mol-span", `${distance(a, b).toFixed(2)} Å`), make("p", "pulse-note", "An ångström is a ten-billionth of a metre.")); parts.push(box);
    } else if (m.parts.length) {
      const group = make("div", "mol-parts"); group.append(make("h4", "", "Point out"));
      for (const p of m.parts) { const node = button(p.title, () => { endTour(); focus(part === p ? null : p); say(part ? p.text : ""); }); node.dataset.part = p.kind; node.setAttribute("aria-pressed", String(part === p)); group.append(node); } parts.push(group);
    }
    parts.push(make("p", "pulse-note", provenance(m)));
    const actions = make("div", "pulse-actions"); actions.append(button("Ask Athena about this", () => { close(); host.draft(`Tell me about ${m.id === "dna" ? "DNA" : m.name.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase())}${m.repeats ? "" : " as a molecule"}.`); })); parts.push(actions);
    ui.detail.replaceChildren(...parts);
  }
  function renderBar() { for (const node of ui.looks.children) node.setAttribute("aria-pressed", String(node.dataset.look === look)); ui.tour.textContent = touring ? "Stop" : "Talk me through it"; }
  const caption = text => { ui.caption.hidden = !text; ui.line.textContent = text; };
  // Words for one part, shown but not spoken: the owner is exploring.
  let quiet = 0;
  function say(text) { caption(text); clearTimeout(quiet); if (text) quiet = setTimeout(() => { if (!touring) caption(""); }, readingTime(text) + 1500); }

  function endTour() { clearTimeout(quiet); if (!touring) { caption(""); return; } tour++; touring = false; host.hush(); caption(""); focus(null); renderBar(); }
  async function startTour({ aloud }) {
    endTour(); picked = []; renderDetail(); focus(null);
    const mine = ++tour; touring = true; renderBar(); let speaking = aloud;
    for (const stop of molecularTour(molecule)) {
      focus(stop.part); caption(stop.text);
      const spoken = speaking ? await host.speak(stop.text) : "silent";
      if (mine !== tour) return;
      if (spoken === "stopped") break;
      if (spoken === "silent") { speaking = false; await host.wait(readingTime(stop.text)); if (mine !== tour) return; }
    }
    touring = false; caption(""); focus(null); renderBar();
  }
  /** Open on a request from parseMoleculeRequest; returns the words that
   * stay in the conversation. */
  function open(request = { id: null }, { tell = false, aloud = host.autoSpeak() } = {}) {
    if (!root.open) root.showModal();
    endTour(); openScene(); show(moleculeById(request.id) ?? molecule ?? moleculeById("caffeine")); wake();
    const words = moleculeAnswer(request);
    if (request.unknown) ui.status.textContent = words; else if (tell && request.id) void startTour({ aloud });
    return words;
  }
  function close() { if (root.open) root.close(); }

  ui.form.addEventListener("submit", e => {
    e.preventDefault(); const next = findMolecule(ui.find.value);
    if (!next) { ui.status.textContent = moleculeAnswer({ unknown: `"${ui.find.value.slice(0, 40)}"` }); return; }
    ui.find.value = ""; ui.find.blur(); show(next, { byOwner: true });
  });
  ui.tour.addEventListener("click", () => touring ? endTour() : void startTour({ aloud: true }));
  ui.browse.addEventListener("click", () => { const on = !root.hasAttribute("data-browse"); browse(on); if (on) ui.list.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "center" }); });
  ui.close.addEventListener("click", close);
  root.addEventListener("cancel", e => { if (touring || part || picked.length) { e.preventDefault(); endTour(); focus(null); renderDetail(); } });
  root.addEventListener("keydown", e => {
    if (/^(?:INPUT|TEXTAREA)$/.test(e.target.tagName) || !scene) return;
    const by = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, -0.2], ArrowDown: [0, 0.2] }[e.key];
    if (by) { scene.swing(...by); e.preventDefault(); } else if (e.key === "+" || e.key === "=") scene.zoomBy(1.2); else if (e.key === "-") scene.zoomBy(1 / 1.2);
  });
  root.addEventListener("close", () => { endTour(); scene?.stop(); });
  addEventListener("resize", panels);
  restWhenClosed(root, ui.canvas, () => { if (!scene) return false; scene.dispose(); scene = pending = null; return true; });
  return Object.freeze({ open, close, pickAtom, get isOpen() { return root.open; }, get molecule() { return molecule; }, get scene() { return scene; } });
}
