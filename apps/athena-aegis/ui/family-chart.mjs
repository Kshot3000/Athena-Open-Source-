/**
 * FAMILY-TREE-1: the drawing. Topola (ui/vendor/topola, Apache-2.0) decides
 * where everybody stands and moves them there; the cards, and going about in
 * the tree with fingers, a mouse or the keys, are made here.
 */
import { lifeYears } from "./family-dates.mjs";
import { modelOf, readTree } from "./family-tree.mjs";
import { WOOD, growBoughs, sprout, sproutRoom } from "./family-boughs.mjs";

const SVG = "http://www.w3.org/2000/svg", WIDE = 136, TALL = 77, FACE = 27, NEAR = 1.6, NAMES = .62, FACES = .3;
/** How many are drawn at once. The rest is reached by putting somebody else in the middle. */
const MOST_CARDS = 500, GENERATIONS = 7;
export const NIGHT = Object.freeze({ card: "#12305f", line: "#e9bd6280", ink: "#f4f9ff", quiet: "#cfdef1", face: "#1c4a94", link: "#d9b267", gold: "#f1cc74", light: "#8fe0ff", ring: "#e9bd62", me: "#8fe0ff" });
/** A saved picture of the tree is lit as the page is. */
export const PICTURE = Object.freeze({ ...NIGHT, card: "url(#fam-enamel)", line: "#e9bd62b0", face: "url(#fam-marble)", light: "#ffffff" });
export const PAPER = Object.freeze({ card: "#ffffff", line: "#8a99ad", ink: "#111820", quiet: "#3c4a5c", face: "#e4ebf4", link: "#5b6b80", gold: "#a67c12", light: "#2d6fa8", ring: "#2d6fa8", me: "#a67c12" });
let engine; const topola = () => engine ??= import("./vendor/topola/topola.min.js").catch(error => { engine = undefined; throw error; });
/** Reads a file of another family tree program. */
export const readGedcom = async text => (await topola()).gedcomToModel(text);

const make = (document, name, attributes = {}, text) => { const node = document.createElementNS(SVG, name); for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value); if (text !== undefined) node.textContent = text; return node; };
export const initials = person => [person.first, person.last].map(part => [...(part ?? "").replace(/^(?:of|de|von|van|di|da) /i, "")][0] ?? "").join("").toUpperCase();
/** A name on at most two lines, with a sign where it goes on. */
function linesOf(text, fits, most = 2) {
  const lines = [], words = text.split(" "); let line = "";
  const cut = word => { if (fits(word)) return word; let short = [...word]; while (short.length > 1 && !fits(`${short.join("")}…`)) short.pop(); return `${short.join("")}…`; };
  while (words.length) { const word = words.shift(), next = line ? `${line} ${word}` : word; if (!line || fits(next)) { line = next; continue; } if (lines.length === most - 1) { line = cut(`${line} ${word}…`); words.length = 0; } else { lines.push(line); line = word; } }
  if (line) lines.push(line); return lines.map(cut);
}

/** TREE-LOOK-1: a name as large as its card allows, for a tree seen from far away: on two lines only where that makes it clearly larger. @returns [size, lines] */
function largeName(name, width, most) {
  const size = (lines, top) => Math.min(top, ...lines.map(line => 15 * (WIDE - 10) / Math.max(1, width(line)))), words = name.split(" "), one = [size([name], 30), [name]]; if (words.length < 2 || most < 2) return one;
  return words.slice(1).map((_, at) => [words.slice(0, at + 1).join(" "), words.slice(at + 1).join(" ")]).reduce((best, lines) => size(lines, 27) > Math.max(best[0], one[0] * 1.2) ? [size(lines, 27), lines] : best, one);
}

/** The look of one person, or of two who belong together, on one card. */
function cards(tree, colours, { unknown = "", mine = "" } = {}) {
  // As high as the most that is known of anybody needs: a tree of first names has no empty half cards.
  const read = readTree(tree), long = (text, most) => !text ? 0 : text.length > most ? 2 : 1, rows = Math.min(4, Math.max(1, ...tree.people.map(person => Math.max(1, long(person.first, 13)) + long(person.last, 15) + !!lifeYears(person)))), HALF = TALL - (4 - rows) * 8.5, FACE_AT = -HALF + 14 + FACE;
  const shape = (indi, spouse) => { const many = indi && spouse ? 2 : 1, left = -WIDE * many / 2; return [indi || spouse, many === 2 ? spouse : ""].filter(Boolean).map((id, at) => ({ id, x: left + at * WIDE })); };
  return {
    getCss: scope => `${scope} .fam-card { fill: ${colours.card}; stroke: ${colours.line}; stroke-width: 1px; } ${scope} .fam-first { font-size: 15px; font-weight: 600; fill: ${colours.ink}; } ${scope} .fam-last { font-size: 13px; fill: ${colours.quiet}; } ${scope} .fam-years { font-size: 13px; fill: ${colours.quiet}; } ${scope} text { text-anchor: middle; }
${scope} .fam-face { fill: ${colours.face}; stroke: ${colours.ring}; stroke-width: 2px; } ${scope} .fam-me .fam-face { stroke: ${colours.me}; stroke-width: 3.5px; } ${scope} .fam-letters { font-size: 19px; font-weight: 500; fill: ${colours.light}; } ${scope} .fam-tie { stroke: ${colours.link}; stroke-width: 1.5px; } ${scope} .fam-lit { fill: transparent; stroke: none; } ${scope} .fam-large { display: none; font-weight: 600; fill: ${colours.ink}; } ${scope} .fam-open .fam-lit { fill: ${colours.light}; fill-opacity: .1; stroke: ${colours.light}; stroke-width: 2px; }
${scope} .person-region:hover .fam-lit { fill: ${colours.light}; fill-opacity: .07; } ${scope} .person-region:focus-visible { outline: none; } ${scope} .person-region:focus-visible .fam-lit { stroke: ${colours.gold}; stroke-width: 3px; }`,
    sizeNodes: nodes => new Map(nodes.map(({ nodeId, indiId, spouseId }) => {
      const spots = shape(indiId, spouseId), across = spots.length * WIDE / 2, middle = id => (spots.find(spot => spot.id === id)?.x ?? -WIDE / 2) + WIDE / 2, box = ({ id, x }) => ({ kind: "person", id, x, y: -HALF, width: WIDE, height: HALF * 2 });
      return [nodeId, { extents: { alongBefore: HALF, alongAfter: HALF, acrossBefore: across, acrossAfter: across }, anchors: { indiParents: { along: -HALF, across: middle(indiId) }, spouseParents: { along: -HALF, across: middle(spouseId) }, children: { along: HALF, across: 0 } }, regions: spots.map(box) }];
    })),
    drawNode(group, { indiId, spouseId }, { helpers, measurer, theme }) {
      const document = group.ownerDocument, spots = shape(indiId, spouseId), put = (into, name, attributes, text) => into.appendChild(make(document, name, attributes, text)); put(group, "rect", { class: "fam-card", x: spots[0].x, y: -HALF, width: WIDE * spots.length, height: HALF * 2, rx: 16 });
      if (spots.length === 2) put(group, "path", { class: "fam-tie", d: `M${-WIDE / 2 + FACE + 5} ${FACE_AT}H${WIDE / 2 - FACE - 5}` });
      for (const { id, x } of spots) {
        const person = read.person(id), own = put(group, "g", { "data-person": id, ...id === mine ? { class: "fam-me" } : {} }), at = x + WIDE / 2, fits = size => text => measurer.measureWidth(text, { fontFamily: theme.fontFamily, fontSize: size, fontWeight: size > 14 ? 600 : 400 }) <= WIDE - 16;
        put(own, "rect", { class: "fam-lit", x: x + 3, y: -HALF + 3, width: WIDE - 6, height: HALF * 2 - 6, rx: 13 }); const pic = put(own, "g", { class: "fam-pic", style: `--x:${at}px;--y:${FACE_AT}px;--large:${((HALF - 7) / FACE).toFixed(2)}` }); put(pic, "circle", { class: "fam-face", cx: at, cy: FACE_AT, r: FACE });
        if (person.photo) put(pic, "image", { href: person.photo, x: at - FACE + 1, y: FACE_AT - FACE + 1, width: FACE * 2 - 2, height: FACE * 2 - 2, style: "clip-path:circle(50%)" }); else put(pic, "text", { class: "fam-letters", x: at, y: FACE_AT + 7 }, initials(person) || "?");
        const years = lifeYears(person), last = person.last ? linesOf(person.last, fits(13), Math.max(1, Math.min(2, rows - 1 - !!years))) : [], first = linesOf(person.first || (person.last ? "" : unknown), fits(15), Math.max(1, Math.min(2, rows - last.length - !!years))); let y = FACE_AT + FACE + 20;
        for (const [name, lines, step] of [["fam-first", first, 18], ["fam-last", last, 17], ["fam-years", years ? [years] : [], 17]]) for (const line of lines) { put(own, "text", { class: name, x: at, y }, line); y += step; }
        const [size, large] = largeName(person.first || person.last || unknown, text => measurer.measureWidth(text, { fontFamily: theme.fontFamily, fontSize: 15, fontWeight: 600 }), rows - 1); for (const [row, line] of large.entries()) put(own, "text", { class: "fam-large", x: at, y: (FACE_AT + FACE + HALF) / 2 + size * (.36 + (row - (large.length - 1) / 2) * 1.02), style: `font-size:${size.toFixed(1)}px` }, line);
        helpers.markPerson(own, id);
      }
    },
  };
}
const FONT = '"DM Sans", system-ui, sans-serif';
const themeOf = colours => ({ fontFamily: FONT, siblingSpacing: 22, generationSpacing: 52, margin: 24, linkColor: colours.link, linkStrokeWidth: 2, additionalMarriageDash: "5 5" });
/**
 * From whom everybody round `root` can be drawn with each generation on one line, or "" when nobody is such.
 * The drawing of all relatives puts brothers and sisters a line above the one in the middle. The drawing from one
 * person, their own parents above and their children below, does not, but it leaves out aunts and uncles. So it is
 * taken where it leaves out nobody.
 */
export function evenFrom(tree, root) {
  const read = readTree(tree); if (!read.person(root)) return "";
  const down = id => { const seen = new Set([id]); for (const next of seen) for (const child of read.childrenOf(next)) seen.add(child); for (const next of [...seen]) for (const partner of read.partnersOf(next)) seen.add(partner); return seen; };
  const partner = id => read.couplesOf(id).length === 1 ? read.partnersOf(id)[0] : undefined, up = id => [...read.above(id).keys()], lines = [...up(root), ...read.couplesOf(root).length ? up(read.partnersOf(root)[0] ?? root) : []];
  const all = new Set(lines.flatMap(id => [...down(id)]));
  return up(root).find(id => { if (read.couplesOf(id).length > 1) return false; const with_ = partner(id), seen = new Set([...up(id), ...with_ ? up(with_) : [], ...down(id)]); return [...all].every(one => seen.has(one)); }) ?? "";
}
const configOf = (made, tree, colours, words, even) => ({ graph: made.createModelGraph(modelOf(tree)), chart: even ? "hourglass" : "relatives", maxAncestorGenerations: GENERATIONS, maxDescendantGenerations: GENERATIONS, maxNodes: MOST_CARDS, nodePlugin: cards(tree, colours, words), theme: themeOf(colours) });

/** TREE-3D-1: on the page a card is blue enamel lit from above left, and a letter stands on a marble. family.css and a saved picture paint with these, paper has plain colors. */
function enamel(document) {
  const defs = make(document, "defs"), fade = (name, id, shape, stops) => { const node = defs.appendChild(make(document, name, { id, ...shape })); for (const [offset, color] of stops) node.append(make(document, "stop", { offset, "stop-color": color })); };
  fade("linearGradient", "fam-enamel", { x1: 0, y1: 0, x2: .5, y2: 1 }, [[0, "#2a5aa6"], [.28, "#173c7a"], [1, "#0c2250"]]);
  fade("radialGradient", "fam-marble", { cx: .5, cy: .5, r: .5, fx: .34, fy: .26 }, [[0, "#a9d2ff"], [.16, "#4f8fe8"], [.55, "#1d55b4"], [1, "#0a2358"]]); return defs;
}
/**
 * The tree on the page.
 * @param host.press(id) somebody was pressed, `host.label(id)` what a screen reader says, `host.still()` nothing glides
 */
export function createFamilyChart(svg, host) {
  const document = svg.ownerDocument, view = document.defaultView; svg.append(enamel(document)); const stage = svg.appendChild(make(document, "g", { class: "fam-stage" })); let chart = null, layout = null, look = { x: 0, y: 0, k: 1 }, lit = "", tree = null, root = "", dragged = false, ticket = 0, kin = new Set();
  const size = () => ({ w: svg.clientWidth || 1, h: svg.clientHeight || 1 });
  /** From far away a card says only the name, large; from farther still it is a face. */
  function hang(glide = false, wait = 0) { const far = look.k < FACES ? "faces" : look.k < NAMES ? "names" : ""; if (svg.dataset.far !== far) svg.dataset.far = far; stage.style.transition = glide && !host.still() ? `transform .5s ease-in-out ${wait}s` : "none"; stage.style.transform = `translate(${look.x}px,${look.y}px) scale(${look.k})`; }
  /** The tree never leaves the window altogether. */
  function hold() { if (!layout) return; const { w, h } = size(), [wide, high] = layout.size, room = Math.min(120, w / 3, h / 3); look.x = Math.max(room - wide * look.k, Math.min(w - room, look.x)); look.y = Math.max(room - high * look.k, Math.min(h - room, look.y)); }
  const farthest = () => Math.min(.5, wholeScale()), wholeScale = () => { const { w, h } = size(); const room = alone() ? sproutRoom : 0; return Math.min(w / Math.max(layout.size[0], room && 272), h / (layout.size[1] + room), 1.15); }, alone = () => !!host.plant && api.people.size === 1;
  const spotOf = id => { const node = layout?.nodes.find(node => node.isRoot && (node.indiId === id || node.spouseId === id)) ?? layout?.nodes.find(node => node.indiId === id || node.spouseId === id); if (!node) return null; const box = node.regions.find(region => region.id === id); return [layout.origin[0] + node.x + box.x + box.width / 2, layout.origin[1] + node.y]; };
  /** The upper edge of the one card there is. */
  const cardTop = spot => { const card = stage.querySelector(".fam-card"); return spot[1] + (Number(card?.getAttribute("y")) || -TALL); };
  const api = {
    get people() { return new Set(layout?.nodes.flatMap(({ indiId, spouseId }) => [indiId, spouseId].filter(Boolean))); }, get look() { return look; },
    /** Draws the tree round one person. @returns false when the page has moved on */
    async draw(next, middle, { glide = false, words = {} } = {}) {
      const mine = ++ticket, made = await topola(), even = evenFrom(next, middle); if (mine !== ticket) return false; const moved = root !== middle, first = !chart; tree = next; root = middle;
      const config = { ...configOf(made, tree, NIGHT, { ...words, mine: tree.me }, even), keyboard: true, updateSvgSize: false, personLabel: ({ personId }) => host.label(personId), onPersonClick: ({ id }) => host.press(id), onLayout: next => { layout = next; } };
      const before = !moved && spotOf(root); if (first) chart = made.createChart({ svg: stage, config, scopeId: "family" }); else chart.setConfig(config);
      if (glide && !host.still()) stage.querySelector(".fam-boughs")?.remove(); const drawn = chart.update({ startIndi: even || root }, { animate: glide && !host.still() }); layout = drawn.layout;
      if (first || moved) api.middle(root, { glide: glide && !first, wait: .2, fit: true }); else if (before) { const now = spotOf(root); if (now) { look.x += (before[0] - now[0]) * look.k; look.y += (before[1] - now[1]) * look.k; hang(glide, .2); } }
      api.light(lit); const grow = () => { growBoughs(stage, WOOD.night); const spot = alone() && spotOf(root); if (spot) sprout(stage, [spot[0], cardTop(spot)], WOOD.night, words.parent ?? ""); else stage.querySelector(".fam-sprout")?.remove(); }; if (!glide || host.still()) grow(); drawn.finished.then(() => { if (mine !== ticket) return; grow(); api.light(lit); }); return true;
    },
    /** All of it when it can still be read, else one person in the middle. */
    middle(id, { glide = true, wait = 0, fit = false } = {}) {
      const spot = spotOf(id); if (!spot) return; const { w, h } = size(), whole = wholeScale(); if (fit && whole >= .78) return api.whole({ glide, wait }); look.k = Math.max(look.k < .7 ? 0 : look.k, fit ? w < 700 ? .86 : 1 : .8); look.x = w / 2 - spot[0] * look.k; look.y = h / 2 - spot[1] * look.k; hang(glide, wait);
    },
    whole({ glide = true, wait = 0 } = {}) { if (!layout) return; const { w, h } = size(); look.k = wholeScale(); look.x = (w - layout.size[0] * look.k) / 2; look.y = (h - (layout.size[1] - (alone() ? sproutRoom : 0)) * look.k) / 2; hang(glide, wait); },
    zoom(by, x = size().w / 2, y = size().h / 2, glide = false) { if (!layout) return; const k = Math.max(farthest(), Math.min(NEAR, look.k * by)); look.x = x - (x - look.x) * k / look.k; look.y = y - (y - look.y) * k / look.k; look.k = k; hold(); hang(glide); },
    /** Comes close when the names are too small to read, and else moves only as far as needed. */
    near(id) { if (look.k >= .6) return api.see(id); const spot = spotOf(id); if (!spot) return; const { w, h } = size(); look.k = .9; look.x = w / 2 - spot[0] * look.k; look.y = h / 2 - spot[1] * look.k; hang(true); },
    /** Moves just enough that somebody can be seen. */
    see(id, { glide = true } = {}) { const spot = spotOf(id); if (!spot) return; const { w, h } = size(), x = spot[0] * look.k + look.x, y = spot[1] * look.k + look.y, ex = Math.min(WIDE / 2 * look.k + 16, w / 2), ey = Math.min(TALL * look.k + 16, h / 2), nx = Math.max(ex, Math.min(w - ex, x)), ny = Math.max(ey, Math.min(h - ey, y)); if (nx === x && ny === y) return; look.x += nx - x; look.y += ny - y; hang(glide); },
    /** Lights somebody, and faintly those who belong closest to them. */
    light(id, close = kin) { lit = id; kin = new Set(id ? close : []); for (const node of stage.querySelectorAll("[data-person]")) { node.classList.toggle("fam-open", !!id && node.dataset.person === id); node.classList.toggle("fam-close", kin.has(node.dataset.person)); } },
    /** The tree on its own, for a picture or for paper. */
    async sheet(colours) {
      const made = await topola(), even = evenFrom(tree, root), alone = document.createElementNS(SVG, "svg"); alone.setAttribute("style", "position:absolute;left:-99999px;top:0"); svg.parentNode.append(alone);
      const drawing = made.createChart({ svg: alone, config: configOf(made, tree, colours, host.words(), even), scopeId: "sheet" });
      try { const { layout: { size: [wide, high] } } = drawing.update({ startIndi: even || root }); growBoughs(alone, colours === PAPER ? WOOD.paper : WOOD.night); if (colours !== PAPER) alone.append(enamel(document)); return { wide, high, text: made.serializeStandaloneSvg(alone).replace(/^(<svg[^>]*?) style="[^"]*"/, "$1") }; } finally { drawing.dispose(); alone.remove(); }
    },
    clear() { ticket++; chart?.dispose(); chart = null; layout = null; root = ""; lit = ""; kin = new Set(); look = { x: 0, y: 0, k: 1 }; },
    resized() { if (layout) { hold(); hang(); } },
  };

  /* One finger or the mouse moves it, two fingers or the wheel make it larger. */
  const touches = new Map(), spot = event => { const box = svg.getBoundingClientRect(); return [event.clientX - box.left, event.clientY - box.top]; };
  svg.addEventListener("pointerdown", event => { if (event.button) return; touches.set(event.pointerId, spot(event)); if (touches.size === 1) dragged = false; });
  view.addEventListener("pointermove", event => {
    const was = touches.get(event.pointerId); if (!was || !layout) return; const now = spot(event), others = [...touches].filter(([id]) => id !== event.pointerId).map(([, at]) => at);
    if (!dragged && !others.length && Math.hypot(now[0] - was[0], now[1] - was[1]) < 7) return; if (!dragged) { dragged = true; svg.dataset.moving = ""; }
    if (others.length) { const [other] = others, far = (a, b) => Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])); api.zoom(far(now, other) / far(was, other), other[0], other[1]); } else { look.x += now[0] - was[0]; look.y += now[1] - was[1]; hold(); hang(); }
    touches.set(event.pointerId, now);
  });
  for (const end of ["pointerup", "pointercancel"]) view.addEventListener(end, event => { touches.delete(event.pointerId); if (!touches.size) delete svg.dataset.moving; });
  // The press that ends a drag is no press on the card under it.
  svg.addEventListener("click", event => { if (dragged) { event.stopPropagation(); event.preventDefault(); dragged = false; } else if (event.target.closest(".fam-seat")) host.plant?.(); else if (!event.target.closest("[data-person]")) host.press(""); }, true);
  svg.addEventListener("wheel", event => { event.preventDefault(); const [x, y] = spot(event); api.zoom(Math.exp(-Math.max(-120, Math.min(120, event.deltaY)) * .0022), x, y); }, { passive: false });
  svg.addEventListener("keydown", event => {
    const step = { ArrowLeft: [70, 0], ArrowRight: [-70, 0], ArrowUp: [0, 70], ArrowDown: [0, -70] }[event.key]; if (step) { event.preventDefault(); look.x += step[0]; look.y += step[1]; hold(); hang(); } else if (event.key === "+" || event.key === "=") api.zoom(1.2); else if (event.key === "-") api.zoom(1 / 1.2); else if (event.key === "0") api.whole();
  });
  svg.addEventListener("focusin", event => { const id = event.target.closest?.("[data-person]")?.dataset.person; if (id && event.target.matches(":focus-visible")) api.see(id); });
  return api;
}
