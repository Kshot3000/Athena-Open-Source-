/**
 * BODY-1: the "Human body" view. Every piece can be tapped for its name,
 * shown alone, or pulled apart from the rest. Works offline, uses no model.
 */
import { CREDIT, LAYER_NAMES, LOOKS, SCOPE, STOPS, belongsTo, bodyAnswer, bodyTour, findInBody, layName, lookById, partsOf, readBody, sizeOf } from "./body-source.mjs";
import { createBodyScene } from "./body-scene.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";

const readingTime = text => Math.max(2800, text.split(/\s+/).length * 330);
/** The two files of the model, unpacked by the browser itself. */
async function load() {
  const get = async name => { const answer = await fetch(new URL(`./vendor/body/${name}`, import.meta.url)); if (!answer.ok) throw new Error(`Missing ${name}`); return answer; };
  const [book, packed] = await Promise.all([get("body.json").then(r => r.json()), get("body.bin").then(r => r.blob())]);
  return readBody(book, new Uint8Array(await new Response(packed.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()));
}

export function createBody(root, host) {
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act) => { const node = make("button", "", text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["canvas", "form", "find", "names", "status", "list", "detail", "caption", "line", "looks", "apart", "tour", "browse", "close"].map(name => [name, root.querySelector(`[data-body="${name}"]`)]));
  let body = null, scene = null, pending = null, look = "whole", only = null, picked = null, asked = null, tour = 0, touring = false;

  ui.looks.replaceChildren(...LOOKS.map(l => { const node = button(l.name, () => { endTour(); setLook(l.id); }); node.dataset.look = l.id; return node; }));
  ui.list.replaceChildren(...STOPS.map(s => { const row = make("li"), pick = button("", () => { endTour(); go({ stop: s.id }); }); pick.className = "pulse-story"; pick.dataset.id = s.id; pick.append(make("strong", "", s.name)); row.append(pick); return row; }));

  function browse(on) { root.toggleAttribute("data-browse", on); ui.browse.textContent = on ? "Back" : "Browse"; ui.browse.setAttribute("aria-pressed", String(on)); }
  function ready() {
    pending ??= load().then(async read => {
      await takeBack(ui.canvas); const made = await createBodyScene(ui.canvas, read, { phone: host.phone, onPick: tap }); body = read; scene = made;
      ui.names.replaceChildren(...[...new Set([...STOPS.map(s => s.name), ...body.parts.filter(p => /^(?:left|right) /i.test(p.name) ? /^left /i.test(p.name) && p.layer !== "arteries" && p.layer !== "veins" : p.layer === "bones").map(p => p.name.replace(/^Left (\w)/, (_, c) => c.toUpperCase()))])].map(name => { const o = make("option"); o.value = name; return o; }));
      delete root.dataset.busy;
    });
    return pending;
  }
  /** Keep the body clear of the panels on a wide window. */
  function panels() { const wide = root.clientWidth > 760, side = root.querySelector(".pulse-side"); scene?.setPanels(wide ? { left: side.offsetWidth + 18, right: ui.detail.offsetWidth + 18, top: 66, bottom: 74 } : { left: 0, right: 0, top: 0, bottom: 0 }); }
  const skin = () => body.parts.filter(p => p.layer === "skin").map(p => p.id), bones = () => body.parts.filter(p => p.layer === "bones").map(p => p.id);
  function setApart(value) { ui.apart.value = value; scene?.setApart(value / 100); }

  function setLook(id, { apart = false } = {}) {
    look = id; only = picked = null; browse(false); status(lookById(id).name); if (!scene) return;
    const layers = new Set(lookById(id).layers), pulled = Number(ui.apart.value) > 0 && apart || apart; setApart(pulled ? 70 : 0);
    scene.show({ items: body.parts.filter(p => layers.has(p.layer)).map(p => p.id), ghosts: pulled ? [] : skin() }); draw();
  }
  /** Show some pieces alone, with the rest as a glass outline around them. */
  function single(found) {
    only = found; picked = found.items.length === 1 ? found.items[0] : null; browse(false); setApart(0);
    const own = new Set(found.items), wide = Math.max(...found.items.map(i => body.parts[i].to[1])) - Math.min(...found.items.map(i => body.parts[i].from[1]));
    scene.show({ items: found.items, ghosts: [...skin(), ...(wide > 0.05 ? bones().filter(i => !own.has(i)) : [])], focus: found.items, turn: 0.35 }); status(found.name); draw();
  }
  function tap(id) {
    if (id === null) return; endTour(); picked = id; scene.mark([id]); browse(false); status(body.parts[id].name); draw();
  }
  const status = text => { ui.status.textContent = text; };
  const facts = rows => { const table = make("dl", "sky-facts"); for (const [name, value] of rows) table.append(make("dt", "", name), make("dd", "", value)); return table; };
  function draw() {
    for (const node of ui.looks.children) node.setAttribute("aria-pressed", String(!only && node.dataset.look === look));
    for (const node of ui.list.querySelectorAll("button")) node.setAttribute("aria-pressed", String(node.dataset.id === only?.id));
    ui.tour.textContent = touring ? "Stop" : "Talk me through it";
    if (!body) return; const parts = [], actions = make("div", "pulse-actions"), ask = name => button("Ask Athena about this", () => { close(); host.draft(`Tell me about the ${name.toLowerCase()} in the human body.`); });
    if (picked !== null) {
      const p = body.parts[picked], lay = layName(p), rows = [["kind", LAYER_NAMES[p.layer]], ["size", sizeOf(body, [p.id])], ...belongsTo(body, p.id).map((name, i) => [i ? "" : "part of", name])];
      parts.push(make("h3", "", p.name), ...(lay ? [make("p", "", `Also called the ${lay}.`)] : []), ...(only?.about && only.items.length === 1 ? [make("p", "", only.about)] : []), facts(rows));
      if (!only || only.items.length > 1) actions.append(button("Show only this", () => single({ id: null, name: p.name, about: "", items: [p.id] })));
      actions.append(ask(p.name));
    } else if (only) { parts.push(make("h3", "", only.name), ...(only.about ? [make("p", "", only.about)] : []), facts([["pieces", String(only.items.length)], ["size", sizeOf(body, only.items)]])); actions.append(ask(only.name)); }
    else parts.push(make("h3", "", lookById(look).name), make("p", "", lookById(look).tell), make("p", "", "Tap any piece for its name."));
    if (only) actions.append(button("Show the whole body", () => { endTour(); setLook(look); }));
    if (actions.children.length) parts.push(actions); parts.push(make("p", "pulse-note", `${SCOPE} ${CREDIT}`)); ui.detail.replaceChildren(...parts); ui.detail.scrollTop = 0;
  }
  const caption = text => { ui.caption.hidden = !text; ui.line.textContent = text; };
  function endTour() { tour++; if (touring) { host.hush(); touring = false; } caption(""); draw(); }
  async function tell(steps, aloud) {
    endTour(); const mine = tour; touring = true; draw(); let speaking = aloud;
    for (const step of steps) {
      if (step.look) setLook(step.look); caption(step.text); const spoken = speaking ? await host.speak(step.text) : "silent"; if (mine !== tour) return; if (spoken === "stopped") break;
      if (spoken === "silent") { speaking = false; await host.wait(readingTime(step.text)); if (mine !== tour) return; }
    }
    touring = false; caption(""); draw();
  }
  /** Go to what a request asks for. False when the body has no such thing. */
  function go(request) {
    asked = request; if (!scene) return true;
    const stop = STOPS.find(s => s.id === request.stop), found = stop ? { id: stop.id, name: stop.name, about: stop.about, items: partsOf(body, stop) } : request.name ? findInBody(body, request.name, { loose: true }) : null;
    if (request.name && !found) { if (!only) setLook(look); status(bodyAnswer({ unknown: request.name })); return false; }
    if (found) single(found); else setLook(request.look ?? look, { apart: Boolean(request.apart) }); return true;
  }
  /** Open on a request from parseBodyRequest; returns the words that stay
   * in the conversation. */
  function open(request = {}, { tell: aside = false, aloud = host.autoSpeak() } = {}) {
    if (!root.open) root.showModal(); endTour(); asked = request; const words = bodyAnswer(request);
    if (!scene) { root.dataset.busy = ""; status("Opening the body…"); }
    ready().then(() => { if (!root.open) return; panels(); scene.start({ motion: host.motion, voice: host.voiceLevel }); const there = go(asked); if (aside && there && !request.name) void tell([{ text: words }], aloud); })
      .catch(() => { root.dataset.scene = "off"; pending = null; delete root.dataset.busy; status("This device could not draw the body."); });
    return words;
  }
  function close() { if (root.open) root.close(); }

  ui.form.addEventListener("submit", e => { e.preventDefault(); const name = ui.find.value.trim().slice(0, 60); if (!name) return; endTour(); if (go({ name })) { ui.find.value = ""; ui.find.blur(); } });
  ui.apart.addEventListener("input", () => { if (Number(ui.apart.value) > 0 && !only && scene && !root.hasAttribute("data-apart")) { const layers = new Set(lookById(look).layers); scene.show({ items: body.parts.filter(p => layers.has(p.layer)).map(p => p.id) }); } root.toggleAttribute("data-apart", Number(ui.apart.value) > 0); scene?.setApart(Number(ui.apart.value) / 100); });
  ui.tour.addEventListener("click", () => touring ? endTour() : void tell(only?.about ? [{ text: only.about }] : bodyTour(), true));
  ui.browse.addEventListener("click", () => browse(!root.hasAttribute("data-browse")));
  ui.close.addEventListener("click", close);
  root.addEventListener("cancel", e => { if (touring || picked !== null || only) { e.preventDefault(); if (touring) endTour(); else setLook(look); } });
  root.addEventListener("keydown", e => {
    if (/^(?:INPUT|TEXTAREA)$/.test(e.target.tagName) || !scene) return; const by = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, -0.15], ArrowDown: [0, 0.15] }[e.key];
    if (by) { scene.swing(...by); e.preventDefault(); } else if (e.key === "+" || e.key === "=") scene.zoomBy(1.2); else if (e.key === "-") scene.zoomBy(1 / 1.2);
  });
  root.addEventListener("close", () => { endTour(); scene?.stop(); });
  addEventListener("resize", panels);
  restWhenClosed(root, ui.canvas, () => { if (!scene) return false; scene.dispose(); scene = pending = null; return true; });
  return Object.freeze({ open, close, go, tap, get isOpen() { return root.open; }, get only() { return only; }, get body() { return body; }, get scene() { return scene; } });
}
