/**
 * MOLECULE-1, MOLECULES-2: the "Molecules" view. A list to choose from, the
 * shape in the middle, and what is known about it. Works offline, uses no
 * model. The shape of a protein is a file of its own, read when it is chosen.
 */
import { SHAPES } from "./vendor/molecules/molecule-shapes.mjs";
import { ELEMENTS, GROUPS, LIBRARY, atomWords, chainWords, countAtoms, distance, elementName, elementTitle, findMolecule, giveShapes, isProtein, linkWords, molecularTour, moleculeAnswer, moleculeById, namesOf, partColour, provenance, sizeWords, unfoldProtein, colourOf } from "./molecule-source.mjs";
import { PICTURES } from "./molecule-pictures.mjs";
import { createMoleculeScene, outline } from "./molecule-scene.mjs";
import { inLanguage, language, LOCALE } from "./language.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";
import { beneath, beside, wordsAside } from "./view-frame.mjs";

const readingTime = text => Math.max(2800, text.split(/\s+/).length * 330);
giveShapes(SHAPES);
/** How each kind of shape can be drawn. */
const looksOf = molecule => isProtein(molecule) ? [["sticks", "Ribbons"], ["full", "All atoms"]] : [["sticks", "Ball and stick"], ["full", "Space filling"], ...(molecule.charged && !molecule.repeats ? [["charge", "Charge"]] : [])];
const plain = text => text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");

export function createMolecules(root, host) {
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act) => { const node = make("button", "", text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["canvas", "labels", "form", "find", "status", "list", "detail", "caption", "line", "looks", "tour", "browse", "close"].map(name => [name, root.querySelector(`[data-mol="${name}"]`)]));
  let molecule = null, shape = null, scene = null, pending = null, look = "sticks", part = null, picked = [], tour = 0, touring = false, asked = 0;

  // --- The list: a small picture of each shape, its name and its formula.
  const rows = [], groups = GROUPS.map(({ kind, items }) => {
    const group = make("section"), list = make("ul", "pulse-list"); group.append(make("h3", "sky-section", kind), list);
    list.append(...items.map(m => {
      const row = make("li"), pick = button("", () => show(m, { byOwner: true })), face = make("span", "mol-face"), n = PICTURES.ids.indexOf(m.id); pick.className = "pulse-story mol-row"; pick.dataset.id = m.id;
      face.style.backgroundPosition = `${n % PICTURES.across / (PICTURES.across - 1) * 100}% ${Math.floor(n / PICTURES.across) / (PICTURES.down - 1) * 100}%`;
      pick.append(face, make("strong", "", m.name), formula(m.formula)); row.append(pick); rows.push({ row, group, names: namesOf(m).map(plain) }); return row;
    })); return group;
  }), none = make("p", "mol-none", "Nothing by that name is here."); none.hidden = true;
  ui.list.replaceChildren(...groups, none);
  /** Shows only what has these letters in its name, in any language on screen. */
  function sift(text) {
    const want = plain(text.trim()); let found = 0; for (const { row, names } of rows) { row.hidden = Boolean(want) && !names.some(name => name.includes(want)) && !plain(row.textContent).includes(want); if (!row.hidden) found++; }
    for (const group of groups) group.hidden = rows.every(r => r.group !== group || r.row.hidden); none.hidden = found > 0; ui.list.scrollTop = 0; return rows.find(r => !r.row.hidden)?.row.firstElementChild.dataset.id;
  }

  /** H2O with the 2 set low. */
  function formula(text) {
    const node = make("small", "mol-formula");
    node.append(...text.split(/(\d+)/).filter(Boolean).map(bit => /\d/.test(bit) ? make("sub", "", bit) : document.createTextNode(bit)));
    return node;
  }
  /** On a phone the list and the details share one place. */
  function browse(on) { root.toggleAttribute("data-browse", on); ui.browse.textContent = on ? "Back" : "Browse"; ui.browse.setAttribute("aria-pressed", String(on)); }
  function openScene() {
    pending ??= takeBack(ui.canvas).then(() => createMoleculeScene(ui.canvas, { labels: ui.labels, phone: host.phone, onPick: pick, onHover: hover, colourOf }))
      .then(made => { scene = made; panels(); wake(); if (shape) void draw(); })
      .catch(() => { root.dataset.scene = "off"; });
  }
  function wake() { if (scene && root.open) scene.start({ motion: host.motion, voice: host.voiceLevel }); }
  /** Keep the shape clear of the panels on a wide window. */
  function panels() {
    const wide = root.clientWidth > 760, side = root.querySelector(".pulse-side"), foot = root.querySelector(".pulse-foot"), bar = root.querySelector(".pulse-bar"), left = side.offsetWidth ? side.offsetWidth + 18 : 0, aside = wordsAside(root, ui.caption), right = Math.max(beside(root, ui.detail), aside) + 18, low = ui.caption.hidden || aside ? foot : ui.caption;
    root.style.setProperty("--foot", `${foot.offsetHeight}px`); root.style.setProperty("--free-left", `${left + 18}px`); root.style.setProperty("--free-right", `${right + 18}px`);
    const under = beneath(root, side, ui.detail, ui.caption); if (under) { root.style.setProperty("--free-left", "18px"); root.style.setProperty("--free-right", "18px"); }
    scene?.setPanels(under ? { left: 0, right: 0, top: bar.offsetTop + bar.offsetHeight + 6, bottom: under } : wide ? { left, right, top: bar.offsetTop + bar.offsetHeight + 6, bottom: root.clientHeight - low.offsetTop + 8 } : { left: 0, right: 0, top: 0, bottom: 0 });
  }

  /** The whole shape. A protein is unpacked the first time and then kept. */
  const kept = new Map();
  function whole(m) {
    if (!isProtein(m)) return Promise.resolve(m);
    if (!kept.has(m.id)) { const ready = fetch(new URL(`./vendor/molecules/proteins/${m.id}.bin`, import.meta.url)).then(answer => { if (!answer.ok) throw new Error(`Missing ${m.id}`); return answer.arrayBuffer(); }).then(buffer => unfoldProtein(m, buffer)); kept.set(m.id, ready); ready.catch(() => kept.delete(m.id)); }
    return kept.get(m.id);
  }
  async function draw() { const now = shape; scene.setLook(lookNow()); if (await scene.show(now, { arriving: host.motion() }) && shape === now) point(); }
  const lookNow = () => looksOf(molecule).some(([id]) => id === look) ? look : "sticks";
  async function show(next, { byOwner = false } = {}) {
    if (byOwner) endTour();
    const mine = ++asked; browse(false); molecule = next; shape = null; part = null; picked = [];
    for (const node of ui.list.querySelectorAll("button")) { const on = node.dataset.id === next.id; node.setAttribute("aria-pressed", String(on)); if (on) node.scrollIntoView({ block: "nearest" }); }
    ui.status.textContent = isProtein(next) ? `${next.name}. ${chainWords(next)}` : `${next.name}. ${next.atoms.length} atoms shown.`; ui.detail.scrollTop = 0;
    root.toggleAttribute("data-busy", isProtein(next)); renderDetail(); renderBar();
    try { const made = await whole(next); if (mine !== asked) return; shape = made; root.removeAttribute("data-busy"); renderDetail(); panels(); if (scene) await draw(); }
    catch { if (mine === asked) { root.removeAttribute("data-busy"); ui.status.textContent = "This shape could not be opened. Please choose another."; } }
  }

  // --- Pointing at a part, touching an atom, measuring between two.
  /** Light the chosen part, or the two atoms that are being measured. */
  function point() {
    if (!scene || !shape) return; const own = part && shape.parts.find(p => p.kind === part.kind);
    scene.mark(isProtein(shape) ? picked.map(scene.pieceOf) : picked); scene.light(own?.atoms ?? null, isProtein(shape) ? "" : own?.title);
  }
  function focus(next) {
    part = next; picked = []; point();
    for (const node of ui.detail.querySelectorAll("[data-part]")) node.setAttribute("aria-pressed", String(node.dataset.part === next?.kind));
  }
  const wordsAt = i => isProtein(shape) ? linkName(linkWords(shape, scene.pieceOf(i))) : inLanguage(elementTitle(shape.atoms[i].symbol));
  const linkName = ({ title, number }) => [inLanguage(title), number].filter(Boolean).join(" ");
  function hover(i) { if (!scene || !shape || touring) return; if (i === null) point(); else scene.name(i, wordsAt(i)); }
  function pick(i) {
    if (!shape) return; endTour(); if (isProtein(shape)) { const keep = part; picked = i === null ? [] : [i]; part = i === null ? null : keep; point(); if (i !== null) scene.name(i, wordsAt(i)); renderDetail(); return; }
    focus(null); picked = i === null ? [] : picked.length === 1 && picked[0] !== i ? [picked[0], i] : [i];
    point(); renderDetail();
  }
    let sized = new Map();
  /** How big it is, from the shape itself. */
  function size() {
    if (!shape || shape.repeats) return null; if (!sized.has(shape.id)) { const at = isProtein(shape) ? shape.copies.flatMap(m => outline(shape.protein.at).map(([x, y, z]) => [0, 1, 2].map(k => m[k * 3] * x + m[k * 3 + 1] * y + m[k * 3 + 2] * z + m[9 + k]))) : shape.atoms.map(a => a.at); sized.set(shape.id, sizeWords(at, isProtein(shape) ? 3.4 : 2.4)); }
    const { nm, hair } = sized.get(shape.id); return make("p", "mol-size", `${nm} nanometres across. About ${hair.toLocaleString(LOCALE)} side by side would span a human hair.`);
  }
  function touched() {
    const m = shape, box = make("div", "mol-atom"); if (!m || !picked.length) return null;
    if (isProtein(m)) { const words = linkWords(m, scene.pieceOf(picked[0])), { note } = words; box.append(make("h4", "", linkName(words))); if (note) box.append(make("p", "pulse-note", note)); return box; }
    if (picked.length === 1) { const words = atomWords(m, m.atoms[picked[0]]); const table = make("dl", "sky-facts mol-bonds"); for (const { to, bond, far } of words.near) { const row = make("dt"); row.append(make("span", "", to), make("small", "", bond)); table.append(row, make("dd", "", far)); } if (words.angle) table.append(make("dt", "", "Angle between them"), make("dd", "", words.angle)); box.append(make("h4", "", words.title), table, make("p", "pulse-note", "Tap another atom to measure between them.")); return box; }
    const [a, b] = picked.map(i => m.atoms[i]); const pair = make("h4"); pair.append(make("span", "", elementTitle(a.symbol)), " – ", make("span", "", elementTitle(b.symbol))); box.append(pair, make("p", "mol-span", `${distance(a, b).toFixed(2)} Å`), make("p", "pulse-note", "An ångström is a ten-billionth of a metre.")); return box;
  }
  function renderDetail() {
    const m = molecule, parts = [make("h3", "", m.name)], charge = lookNow() === "charge";
    if (m.formula) { const line = make("p", "mol-line"); line.append(formula(m.formula)); if (m.mass) line.append(` · ${m.mass} g/mol`); parts.push(line); }
    parts.push(make("p", "", m.about)); const across = size(); if (across) parts.push(across);
    if (charge) { const scale = make("div", "mol-scale"); scale.append(make("span", "", "Slightly negative"), make("span", "", "Slightly positive")); parts.push(scale, make("p", "pulse-note", "An estimate of where the electrons sit. The red side of one molecule pulls on the blue side of the next.")); }
    else if (!isProtein(m)) { const key = make("ul", "mol-key"); for (const [symbol, n] of countAtoms(m)) { const item = make("li"); if (!m.repeats) item.append(make("b", "", String(n))); item.append(make("span", "", elementName(symbol))); item.style.setProperty("--source", ELEMENTS[symbol][1]); key.append(item); } parts.push(key); }
    const box = touched(); if (box) parts.push(box); else if (!isProtein(m) && !m.repeats && !charge && m.atoms.length > 2 && !host.phone) parts.push(make("p", "pulse-note", "Drag an atom and let go. It springs back."));
    if (m.parts.length && picked.length < 1 || isProtein(m)) {
      const group = make("div", "mol-parts"); group.append(make("h4", "", "Point out"));
      for (const p of m.parts) { const node = button(p.title, () => { endTour(); const on = part?.kind !== p.kind; focus(on ? p : null); renderDetail(); say(on ? p.text : ""); }); node.dataset.part = p.kind; if (shape && isProtein(m)) { node.className = "mol-part"; node.style.setProperty("--source", partColour(shape, p.kind)); } node.setAttribute("aria-pressed", String(part?.kind === p.kind)); group.append(node); } parts.push(group);
    }
    parts.push(make("p", "pulse-note", provenance(m)));
    const actions = make("div", "pulse-actions"); actions.append(button("Ask Athena about this", () => { close(); host.draft(`Tell me about ${m.id === "dna" ? "DNA" : m.name.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase())}${m.repeats || isProtein(m) ? "" : " as a molecule"}.`); })); parts.push(actions);
    ui.detail.replaceChildren(...parts);
  }
  function renderBar() {
    const now = lookNow(); ui.looks.replaceChildren(...looksOf(molecule).map(([id, name]) => { const node = button(name, () => { look = id; scene?.setLook(id); renderBar(); renderDetail(); ui.looks.querySelector(`[data-look=${id}]`)?.focus(); }); node.dataset.look = id; node.setAttribute("aria-pressed", String(id === now)); return node; }));
    ui.tour.textContent = touring ? "Stop" : "Talk me through it";
  }
  const caption = text => { ui.caption.hidden = !text; ui.line.textContent = text; panels(); };
  // Words for one part, shown but not spoken: the owner is exploring.
  let quiet = 0;
  function say(text) { caption(text); clearTimeout(quiet); if (text) quiet = setTimeout(() => { if (!touring) caption(""); }, readingTime(text) + 1500); }

  function endTour() { clearTimeout(quiet); if (!touring) { caption(""); return; } tour++; touring = false; host.hush(); caption(""); focus(null); renderBar(); }
  async function startTour({ aloud }) {
    endTour(); picked = []; focus(null); renderDetail();
    const mine = ++tour; touring = true; renderBar(); let speaking = aloud;
    for (const stop of molecularTour(molecule, { brief: language !== "en" })) {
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
    endTour(); ui.find.value = ""; sift(""); openScene(); const next = moleculeById(request.id) ?? molecule ?? moleculeById("hemoglobin"); void show(next); wake();
    root.querySelector(`[data-id="${next.id}"]`)?.scrollIntoView({ block: "center" });
    const words = moleculeAnswer(request);
    if (request.unknown) ui.status.textContent = words; else if (tell && request.id) void startTour({ aloud });
    return words;
  }
  function close() { if (root.open) root.close(); }

  ui.find.addEventListener("input", () => { sift(ui.find.value); if (root.clientWidth <= 760) browse(Boolean(ui.find.value.trim())); });
  ui.form.addEventListener("submit", e => {
    e.preventDefault(); const typed = ui.find.value.trim(); if (!typed) { ui.find.focus(); return; }
    const first = sift(typed), next = findMolecule(typed) ?? moleculeById(first);
    if (!next) { ui.status.textContent = moleculeAnswer({ unknown: `"${typed.slice(0, 40)}"` }); return; }
    ui.find.value = ""; sift(""); ui.find.blur(); void show(next, { byOwner: true }); root.querySelector(`[data-id="${next.id}"]`)?.scrollIntoView({ block: "center" });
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
  addEventListener("resize", panels); new ResizeObserver(panels).observe(root.querySelector(".pulse-foot"));
  restWhenClosed(root, ui.canvas, () => { if (!scene) return false; scene.dispose(); scene = pending = null; kept.clear(); return true; });
  /** LAB-TALK-1: what was asked for in words, as if its button was pressed. False when this one has no such thing. */
  async function does({ do: what, look: wanted, part: named }) {
    if (what === "stop") { endTour(); return true; } if (what === "tour") { void startTour({ aloud: host.autoSpeak() }); return true; }
    if (what === "look") { if (!looksOf(molecule).some(([id]) => id === wanted)) return false; look = wanted; scene?.setLook(wanted); renderBar(); renderDetail(); return true; }
    for (let n = 0; n < 40 && !(shape && (scene || what === "part")); n++) await host.wait(100); if (!shape || !scene && what !== "part") return false;
    if (what === "part") { const words = named.toLowerCase().split(" "), found = shape.parts.find(p => p.title.toLowerCase() === named.toLowerCase()) ?? shape.parts.find(p => words.every(word => `${p.title} ${p.kind}`.toLowerCase().includes(word.replace(/s$/, "")))); if (!found) return false; endTour(); focus(found); renderDetail(); return found.text; }
    if (what === "turn") scene.swing(1.6, 0); else scene.zoomBy(what === "in" ? 1.4 : 1 / 1.4); return true;
  }
  return Object.freeze({ open, close, does, get touring() { return touring; }, get size() { return size()?.textContent ?? ""; }, pickAtom: pick, get isOpen() { return root.open; }, get molecule() { return molecule; }, get shape() { return shape; }, get scene() { return scene; }, get shapes() { return LIBRARY.length; } });
}
