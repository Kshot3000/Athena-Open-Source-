/**
 * DIAGRAM-1: draws the diagrams in Athena's answers.
 *
 * markdown.mjs marks a finished diagram block; this module swaps the code
 * for the drawing, wherever in the app the answer appears. The drawing is
 * Mermaid's (MIT, vendored, no network, strict mode), then rebuilt from an
 * allowlist of plain shapes, so nothing a model writes can run, load or
 * link anywhere. If it cannot be drawn the code stays, with the reason.
 */
import { cleanDiagram, repairDiagram, turnDiagram } from "./diagram-source.mjs";

const THEME = Object.freeze({
  darkMode: true, background: "#071321", fontFamily: '"DM Sans", system-ui, sans-serif', fontSize: "15px",
  primaryColor: "#1c4c98", primaryTextColor: "#f2f8fc", primaryBorderColor: "#8fc4ff", secondaryColor: "#5c4214", secondaryBorderColor: "#f1cc74", secondaryTextColor: "#f7ead0",
  tertiaryColor: "#0e2653", tertiaryBorderColor: "#4b74b8", tertiaryTextColor: "#dce8f0", lineColor: "#a5cbff", textColor: "#dce8f0", edgeLabelBackground: "#0b1f47",
  clusterBkg: "#10295acc", clusterBorder: "#4b74b8", titleColor: "#f3e3c0", noteBkgColor: "#5c4214", noteBorderColor: "#f1cc74", noteTextColor: "#f7ead0",
  actorBkg: "#1c4c98", actorBorder: "#8fc4ff", actorTextColor: "#f2f8fc", actorLineColor: "#4b74b8", signalColor: "#a5cbff", signalTextColor: "#f2f8fc",
  pieTitleTextColor: "#f3e3c0", pieLegendTextColor: "#dce8f0", pieSectionTextColor: "#04101e", pieStrokeColor: "#0a1c40", pieOuterStrokeColor: "#b98a35", pieOpacity: "1",
  ...Object.fromEntries(["#6fb0ff", "#f3c661", "#7fdcb4", "#bca4ff", "#ff9f8c", "#7fe0ee", "#e6dd86", "#a9c2e6"].flatMap((color, i) => [[`pie${i + 1}`, color], [`cScale${i}`, ["#1f5cb0", "#80591a", "#1b6f59", "#5843a6", "#9a4138", "#1a6c7d", "#67641c", "#465d84"][i]], [`cScaleLabel${i}`, "#f5fafc"], [`cScaleInv${i}`, color]])),
});

// The look comes with the engine: nothing of a diagram is read at the start.
let engine = null, serial = 0, lightDiagram = null;
const load = () => engine ??= import("./vendor/mermaid/mermaid.min.js").then(async module => {
  await module.ready; ({ lightDiagram } = await import("./diagram-light.mjs"));
  module.default.initialize({ startOnLoad: false, securityLevel: "strict", theme: "base", themeVariables: THEME });
  return module.default;
}).catch(error => { engine = null; throw error; });

/** Diagram text to SVG text. One repair, then the plain reason. */
export async function renderDiagram(source) {
  const mermaid = await load(), clean = cleanDiagram(source), tries = [...new Set([clean, repairDiagram(source)])];
  let first;
  for (const text of tries) {
    try { return { ok: true, svg: (await mermaid.render(`diagram-${++serial}`, text)).svg, text }; }
    catch (error) { first ??= error; }
  }
  return { ok: false, reason: String(first?.message ?? "It could not be read.").split("\n")[0].slice(0, 160) };
}

const SHAPES = new Set(["svg", "g", "path", "rect", "circle", "ellipse", "line", "polygon", "polyline", "text", "tspan", "title", "desc", "defs", "marker", "clippath", "lineargradient", "radialgradient", "stop"]);
const DROP = new Set(["script", "style", "foreignobject", "image", "use", "iframe", "animate", "set", "animatetransform", "animatemotion"]);
/** Keep plain shapes only. A link keeps its picture and loses the link. */
export function admitDrawing(root) {
  for (const node of [...root.querySelectorAll("*")]) {
    const name = node.localName.toLowerCase();
    if (DROP.has(name)) { node.remove(); continue; }
    if (!SHAPES.has(name)) { node.replaceWith(...node.childNodes); continue; }
  }
  for (const node of [root, ...root.querySelectorAll("*")]) for (const { name, value } of [...node.attributes]) {
    if (/^on/i.test(name) || /href$/i.test(name) || /url\(\s*(?!["']?#)/i.test(value) || /javascript:/i.test(value)) node.removeAttribute(name);
  }
  return root;
}

const LOOKS = ["fill", "fill-opacity", "stroke", "stroke-width", "stroke-dasharray", "stroke-linecap", "stroke-linejoin", "stroke-opacity", "opacity", "font-family", "font-size", "font-weight", "font-style", "text-anchor", "dominant-baseline", "visibility", "display"];
/** DIAGRAM-SAVE-1: the drawing as a picture file, sharper than on the screen. Its colors come from the app's styles, so each part takes along what it looks like here. */
async function pngOf(drawing, page) {
  const place = page.createElement("div"), view = page.defaultView; place.className = "dg-frame"; place.style.cssText = "position:fixed;left:-9999px;top:0;width:900px;visibility:visible;pointer-events:none"; place.setAttribute("aria-hidden", "true"); place.append(drawing); page.body.append(place);
  try { for (const node of [drawing, ...drawing.querySelectorAll("*")]) { const looks = view.getComputedStyle(node), round = node.localName === "rect" ? ["rx", "ry"] : []; const held = [...LOOKS, ...round].map(name => [name, looks.getPropertyValue(name)]); node.held = held; } for (const node of [drawing, ...drawing.querySelectorAll("*")]) { for (const [name, value] of node.held) if (value && value !== "auto") node.setAttribute(name, value); delete node.held; node.removeAttribute("style"); node.removeAttribute("class"); } }
  finally { place.remove(); }
  const [x, y, w, h] = drawing.getAttribute("viewBox").split(/\s+/).map(Number), edge = 28, by = Math.min(3, 4000 / (Math.max(w, h) + 2 * edge));
  drawing.setAttribute("viewBox", `${x - edge} ${y - edge} ${w + 2 * edge} ${h + 2 * edge}`); drawing.setAttribute("width", w + 2 * edge); drawing.setAttribute("height", h + 2 * edge);
  const image = new view.Image(); image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(drawing))}`; await image.decode();
  const canvas = page.createElement("canvas"); canvas.width = Math.round((w + 2 * edge) * by); canvas.height = Math.round((h + 2 * edge) * by); const pen = canvas.getContext("2d"); const night = pen.createRadialGradient(canvas.width / 2, canvas.height * .36, 0, canvas.width / 2, canvas.height * .36, Math.hypot(canvas.width, canvas.height) * .6); night.addColorStop(0, "#15377a"); night.addColorStop(.55, "#0a1d47"); night.addColorStop(1, "#050d24"); pen.fillStyle = night; pen.fillRect(0, 0, canvas.width, canvas.height); pen.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise(done => canvas.toBlob(done, "image/png")); canvas.width = 0; if (!blob) throw new Error("no picture"); return new Uint8Array(await blob.arrayBuffer());
}

const stop = text => /[?!.]$/.test(text) ? text : `${text}.`;
const words = node => [...node.querySelectorAll("text")].map(text => [...(text.querySelector("tspan") ? text.querySelectorAll("tspan") : [text])].filter(part => !part.querySelector("tspan")).map(part => part.textContent.trim()).join(" ")).join(" ").replace(/\s+/g, " ").trim();
/** The boxes of a drawing, with the words on them. */
export const boxes = svg => [...svg.querySelectorAll('[data-ast^="n:"],[data-ast^="p:"]')].map(node => ({ node, id: node.dataset.ast.slice(2), label: node.dataset.ast.startsWith("p:") ? words(node.querySelector(".actor-top") ?? node) : words(node) })).filter(box => box.label);

/** What she says when she walks through it, read off the drawing itself:
 * [{ text, nodes }]. Empty for kinds that have no order. */
export function walkStops(svg) {
  const known = new Map(boxes(svg).map(box => [box.id, box])), stops = [];
  const messages = [...svg.querySelectorAll('[data-ast^="m:"]')];
  if (messages.length) return messages.slice(0, 16).map(node => {
    const [from, to] = node.dataset.ast.slice(2).replace(/#\d+$/, "").split(">"), a = known.get(from), b = known.get(to), said = words(node);
    return { text: from === to ? `${a?.label ?? from}: ${stop(said)}` : `${a?.label ?? from} to ${b?.label ?? to}: ${stop(said)}`, nodes: [a?.node, b?.node, node].filter(Boolean) };
  });
  const links = [...svg.querySelectorAll('[data-ast^="e:"]')].map(node => {
    const [from, to] = node.dataset.ast.slice(2).replace(/#\d+$/, "").split(">"), label = [...svg.querySelectorAll(".edgeLabel")].find(l => l.dataset.id === node.dataset.id);
    return { node, from, to, label: label ? words(label) : "" };
  }).filter(link => link.from !== link.to || known.has(link.from));
  if (!links.length) return [];
  const seen = new Set(), entered = new Set(links.map(link => link.to)), queue = [...new Set([...links.map(link => link.from).filter(id => !entered.has(id)), links[0].from])];
  while (queue.length && stops.length < 14) {
    const id = queue.shift(); if (seen.has(id)) continue; seen.add(id);
    const out = links.filter(link => link.from === id), box = known.get(id);
    queue.push(...out.map(link => link.to));
    const label = other => known.get(other)?.label;
    const next = out.filter(link => label(link.to)), nodes = [box?.node, ...next.flatMap(link => [link.node, known.get(link.to).node])].filter(Boolean);
    if (!next.length) continue;
    const plain = next.filter(link => !link.label).map(link => label(link.to)), named = next.filter(link => link.label);
    const list = plain.length > 1 ? `${plain.slice(0, -1).join(", ")} and ${plain.at(-1)}` : plain[0];
    const says = [...(list ? [box ? `Next: ${stop(list)}` : `It starts with ${stop(list)}`] : []), ...named.map(link => `\u201c${link.label}\u201d leads to: ${stop(label(link.to))}`)];
    stops.push({ text: `${box ? `${stop(box.label)} ` : ""}${says.join(" ")}`, nodes });
  }
  return stops;
}

/** Lines draw themselves in, boxes follow, in the order they flow. */
function animate(svg) {
  const parts = svg.querySelectorAll('[data-ast^="n:"],[data-ast^="p:"],[data-ast^="e:"],[data-ast^="m:"],.edge,.cluster,.edgeLabel');
  [...parts].map(node => ({ node, box: node.getBoundingClientRect() })).sort((a, b) => a.box.top - b.box.top || a.box.left - b.box.left)
    .forEach(({ node }, i) => { node.classList.add("dg-in"); node.style.setProperty("--i", String(Math.min(i, 40))); });
  for (const line of svg.querySelectorAll(".edge path:not(.marker):not([stroke-dasharray]),.transition path:not(.marker):not([stroke-dasharray]),path.edge:not([stroke-dasharray])")) { line.setAttribute("pathLength", "1"); line.classList.add("dg-line"); }
}

const cache = new Map();
export function createDiagrams(host) {
  const doc = host.document, make = (tag, className, text) => { const node = doc.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act) => { const node = make("button", "", text); node.type = "button"; node.addEventListener("click", act); return node; };
  const picture = svg => lightDiagram(doc.importNode(admitDrawing(new DOMParser().parseFromString(svg, "image/svg+xml").documentElement), true));

  /** @param node the button, which says how it went  @returns whether there is a file now */
  async function keep(source, node = null) {
    const word = node?.textContent, tell = text => { if (node) { node.textContent = text; setTimeout(() => { node.textContent = word; }, 2600); } };
    if (node?.disabled) return false; if (node) node.disabled = true;
    try { const known = await (cache.get(source) ?? renderDiagram(source)); if (!known.ok) return false; const name = /^\s*(?:title|pie(?: showData)? title)\s+(.{2,50})$/m.exec(source)?.[1].replace(/[<>:"/\\|?*]/g, " ").trim() || (/^\s*pie\b/.test(source) ? "Chart" : "Diagram"), done = await host.save(`${name}.png`, await pngOf(picture(known.svg), doc)); if (done) tell("Saved"); return !!done; }
    catch (error) { console.warn("diagram:", error); tell("Not saved"); return false; } finally { if (node) node.disabled = false; }
  }
  const saver = text => host.save ? [button("Save picture", event => void keep(text(), event.currentTarget))] : [];

  /** Swap one marked code block for its drawing. */
  function dress(block) {
    if (block.dataset.diagram) return;
    const source = block.querySelector("code").textContent, known = cache.get(source);
    if (known && !known.then) { show(block, source, known, false); return; }
    block.dataset.diagram = "drawing";
    const work = known ?? renderDiagram(source).catch(() => ({ ok: false, reason: "The drawing part of the app did not load." }));
    if (!known) { if (cache.size > 60) cache.delete(cache.keys().next().value); cache.set(source, work); work.then(result => cache.set(source, result)); }
    void work.then(result => { if (block.isConnected) show(block, source, result, true); });
  }
  /** The drawing is taller than its text: a reader at the end stays there. */
  function show(block, source, result, fresh) {
    let page = block.parentElement;
    while (page && !(page.scrollHeight > page.clientHeight && /auto|scroll/.test(host.getComputedStyle(page).overflowY))) page = page.parentElement;
    const atEnd = fresh && page && page.scrollHeight - page.clientHeight - page.scrollTop <= 40;
    fill(block, source, result, fresh);
    if (atEnd) page.scrollTop = page.scrollHeight;
  }
  function fill(block, source, result, fresh) {
    if (!result.ok) {
      block.dataset.diagram = "failed";
      const note = make("p", "dg-note", `This diagram has a mistake in it, so here is its text. ${result.reason}`);
      note.append(" ", button("Ask Athena to fix it", () => host.draft(`Your diagram did not draw: ${result.reason} Draw me the diagram again, corrected.`)));
      block.append(note); return;
    }
    block.dataset.diagram = "drawn";
    const svg = picture(result.svg), frame = make("div", "dg-frame");
    frame.append(svg);
    const names = boxes(svg).map(box => box.label);
    svg.setAttribute("aria-label", names.length ? `Diagram: ${names.join(", ")}`.slice(0, 400) : "Diagram");
    const bar = make("div", "dg-tools");
    bar.append(button("Open", () => view.open(source, result)), ...saver(() => source), button("Copy text", event => host.copy(source, event.currentTarget)));
    frame.addEventListener("click", () => view.open(source, result));
    block.replaceChildren(frame, bar);
    if (fresh && host.motion()) animate(svg);
  }

  // --- The full screen view, built on first use.
  const view = (() => {
    let root = null, stage, svg, title, line, caption, walk, ask, picked = null, at = { x: 0, y: 0, k: 1 }, size = { w: 1, h: 1 }, tour = 0, touring = false, source = "";
    const place = () => { svg.style.transform = `translate(${at.x}px,${at.y}px) scale(${at.k})`; };
    function fit() {
      const box = stage.getBoundingClientRect(), k = Math.min(2.2, (box.width - 48) / size.w, (box.height - 48) / size.h);
      at = { k, x: (box.width - size.w * k) / 2, y: (box.height - size.h * k) / 2 }; place();
    }
    function zoom(by, x, y) {
      const box = stage.getBoundingClientRect(), px = (x ?? box.left + box.width / 2) - box.left, py = (y ?? box.top + box.height / 2) - box.top, k = Math.min(6, Math.max(0.15, at.k * by));
      at = { k, x: px - (px - at.x) * k / at.k, y: py - (py - at.y) * k / at.k }; place();
    }
    const light = nodes => { svg.toggleAttribute("data-lit", !!nodes); for (const node of svg.querySelectorAll("[data-ast]")) node.toggleAttribute("data-on", !!nodes?.includes(node)); };
    function pick(box) { picked = box; ask.hidden = !box; ask.textContent = box ? `Ask about ${box.label.length > 32 ? `${box.label.slice(0, 31)}…` : box.label}` : ""; light(box ? [box.node] : null); }
    function stopWalk() { if (!touring) return; tour++; touring = false; host.hush(); caption.hidden = true; walk.textContent = "Walk me through it"; light(null); }
    async function startWalk() {
      const stops = walkStops(svg), mine = ++tour; pick(null); touring = true; walk.textContent = "Stop";
      let aloud = true;
      for (const stop of stops) {
        light(stop.nodes); line.textContent = stop.text; caption.hidden = false;
        const spoken = aloud ? await host.speak(stop.text) : "silent";
        if (mine !== tour) return;
        if (spoken === "stopped") break;
        if (spoken === "silent") { aloud = false; await host.wait(Math.max(2600, stop.text.split(/\s+/).length * 330)); if (mine !== tour) return; }
      }
      touring = true; stopWalk();
    }
    function build() {
      root = make("dialog", "pulse diagram"); root.setAttribute("aria-label", "Diagram");
      const bar = make("header", "pulse-bar"), shut = button("×", () => root.close()); shut.className = "pulse-close"; shut.setAttribute("aria-label", "Close diagram");
      title = make("h2", "", "Diagram"); title.tabIndex = -1; title.autofocus = true; bar.append(title, make("span", "dg-gap"), shut);
      stage = make("div", "dg-stage"); caption = make("div", "pulse-panel pulse-caption"); caption.hidden = true;
      const face = make("img"); face.src = "./assets/orb-small.webp"; face.alt = ""; line = make("p"); caption.append(face, line);
      const foot = make("footer", "pulse-foot dg-foot"), tools = make("div", "pulse-tools");
      ask = button("", () => { const label = picked.label; root.close(); host.draft(`In that diagram, tell me more about "${label}".`); }); ask.className = "dg-ask"; ask.hidden = true;
      walk = button("Walk me through it", () => touring ? stopWalk() : void startWalk());
      const less = button("−", () => zoom(1 / 1.3)), more = button("+", () => zoom(1.3)); less.setAttribute("aria-label", "Zoom out"); more.setAttribute("aria-label", "Zoom in");
      tools.append(ask, less, more, button("Fit", fit), button("Change it", () => { root.close(); host.draft("Change the diagram: "); }), ...saver(() => source), button("Copy text", event => host.copy(source, event.currentTarget)), walk);
      foot.append(tools); root.append(bar, stage, caption, foot); doc.body.append(root);
      const fingers = new Map(); let moved = 0, apart = 0, down = null;
      const gap = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
      stage.addEventListener("pointerdown", event => { down = event.target; stage.setPointerCapture(event.pointerId); fingers.set(event.pointerId, { x: event.clientX, y: event.clientY }); if (fingers.size === 1) moved = 0; else { apart = gap().d; moved = 99; } });
      stage.addEventListener("pointermove", event => {
        const was = fingers.get(event.pointerId); if (!was) return;
        const dx = event.clientX - was.x, dy = event.clientY - was.y; fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (fingers.size === 2) { const now = gap(); if (apart && now.d) zoom(now.d / apart, now.x, now.y); apart = now.d; return; }
        moved += Math.abs(dx) + Math.abs(dy); if (moved > 5) { at.x += dx; at.y += dy; place(); }
      });
      const lift = event => { fingers.delete(event.pointerId); if (event.type === "pointerup" && moved <= 5) { stopWalk(); const hit = down?.closest?.('[data-ast^="n:"],[data-ast^="p:"]'); pick(hit ? boxes(svg).find(box => box.node === hit) ?? null : null); } };
      stage.addEventListener("pointerup", lift); stage.addEventListener("pointercancel", lift);
      stage.addEventListener("wheel", event => { event.preventDefault(); zoom(Math.exp(-Math.max(-60, Math.min(60, event.deltaY)) * 0.004), event.clientX, event.clientY); }, { passive: false });
      root.addEventListener("cancel", event => { if (touring || picked) { event.preventDefault(); stopWalk(); pick(null); } });
      root.addEventListener("close", () => { stopWalk(); stage.replaceChildren(); });
      new ResizeObserver(() => { if (root.open && svg) fit(); }).observe(stage);
    }
    return {
      async open(text, result) {
        if (!root) build();
        source = text; stopWalk();
        if (!root.open) root.showModal();
        // A tall flowchart on a wide screen reads better on its side.
        const room = stage.getBoundingClientRect(), [, , wide, high] = /viewBox="([^"]+)"/.exec(result.svg)[1].split(/\s+/).map(Number);
        const side = (wide > high) === (room.width > room.height) ? "" : turnDiagram(result.text, room.width > room.height);
        const other = side ? await renderDiagram(side).catch(() => null) : null;
        if (!root.open || source !== text) return;
        svg = picture(other?.ok ? other.svg : result.svg);
        const [, , w, h] = svg.getAttribute("viewBox").split(/\s+/).map(Number); size = { w, h };
        svg.setAttribute("width", w); svg.setAttribute("height", h); svg.style.maxWidth = "none";
        stage.replaceChildren(svg); caption.hidden = true;
        pick(null); walk.hidden = !walkStops(svg).length; walk.textContent = "Walk me through it"; fit();
        if (host.motion()) animate(svg);
      },
      get isOpen() { return !!root?.open; },
    };
  })();

  const waiting = ".md-diagram:not([data-diagram])";
  function scan(node) { if (node.nodeType !== 1) return; if (node.matches(waiting)) dress(node); for (const block of node.querySelectorAll(waiting)) dress(block); }
  // Answers are rebuilt in several places; watching covers them all.
  const watcher = new MutationObserver(changes => { for (const change of changes) for (const node of change.addedNodes) scan(node); });
  watcher.observe(doc.body, { childList: true, subtree: true }); scan(doc.body);
  return Object.freeze({ view, save: keep, stop: () => watcher.disconnect() });
}
