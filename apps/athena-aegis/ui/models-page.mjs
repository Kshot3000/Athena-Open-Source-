// MODEL-CHOICE-1: one place to choose the brain she thinks with. What suits
// this PC, what is here already, and one button for each: download it, use it,
// or remove it.
//
// This page only shows and asks. What may be used is decided in
// model-catalog.mjs and model-manage.mjs, what may be downloaded in the native
// list (src-tauri/packs.json) and its search of Hugging Face (hub-models.mjs).
import { BRAINS, OWN_MODEL_ID, PC_MODEL_IDS, bestBrain, fitOf, isUncensored } from "./model-catalog.mjs";
import { askOnCard, brainThing, deleteQuestion, packReady, percent, sizeText } from "./packs.mjs";
import { memoryText } from "./first-run.mjs";
import { mountHub, warnings } from "./hub-models.mjs";

const FIT_ORDER = ["card", "shared", "near", "slow", "", "big"];

/** What the page knows about this PC, in one line; "" when it could not be asked. */
export function pcLine(pc) {
  return [
    pc?.card ? `${pc.card.name}${pc.card.dedicated ? `, ${memoryText(pc.card.bytes)}` : ""}` : pc?.asked ? "No graphics card found" : "",
    pc?.memory ? `${memoryText(pc.memory)} of memory` : "",
    pc && pc.free !== null ? `${sizeText(pc.free)} of free space` : "",
  ].filter(Boolean);
}

/** How well one brain suits this PC, in a sentence. */
export function fitText(fit, card) {
  switch (fit) {
    case "card": return "Fits your graphics card, so she should answer quickly.";
    case "near": return "A little too big for your graphics card, so answers take longer.";
    case "shared": return "Your graphics card and memory share the work. Slower than one that fits the card.";
    case "slow": return card ? "Too big for your graphics card, so she answers slowly." : "Runs on the processor, so longer answers take a while.";
    case "big": return "Too big for this PC.";
    default: return "";
  }
}

/** UNCENSORED-1: asked once, before one of them is downloaded. */
export const GROWN_UP = "This version refuses almost nothing, even when something is dangerous, illegal or only for adults, and it can be wrong about it. Download it only if you are 18 or older.";

/** What is said about a brain that was added from Hugging Face. */
const fromHub = hub => hub && { name: hub.name, maker: hub.maker, hub, note: ["Added by you. Nobody has tried it with Athena, so it may answer oddly.", ...warnings(hub)] };

/**
 * The rows in their groups, in the order they are shown.
 * `ids`: the brains this device may have. `model`: { id, state } of the one she
 * uses, state "ready", "waking" or "off". `fresh`: one that has just arrived.
 */
export function brainRows({ ids = PC_MODEL_IDS, packs = [], pcModels = [], pc = null, model = {}, fresh = null, phone = false }) {
  const best = phone ? null : bestBrain(pc);
  const about = id => BRAINS[id] ?? fromHub(pcModels.find(m => m.id === id)?.hub);
  const rows = ids.filter(about).map(id => {
    const pack = packs.find(p => p.kind === "model" && p.model === id) ?? packs.find(p => p.id === id);
    const eyes = packs.find(p => p.kind === "vision" && p.model === id) ?? null;
    const file = pcModels.find(m => m.id === id);
    // The app names her first brain before its file is here, so its download
    // counts first; where there is none to ask, the app's word does.
    const picked = file?.picked === true, running = model.id === id && model.state !== "off";
    const here = running || picked || (pack ? packReady(pack) || file?.source === "owner_file" : file ? file.source !== "missing" : phone || model.id === id);
    const active = here && model.id === id;
    const bytes = (pack?.total ?? 0) + (eyes?.total ?? 0), done = (pack?.done ?? 0) + (eyes?.done ?? 0);
    return {
      id, ...about(id), note: phone && BRAINS[id].phone || about(id).note, here, active, picked, file: file?.file ?? "", state: active ? model.state ?? "ready" : here ? "here" : done ? "partial" : "missing",
      bytes, done, pack, eyes, photos: Boolean(eyes), free: isUncensored(id),
      fit: phone || id === OWN_MODEL_ID ? "" : fitOf(id, bytes, pc), best: id === best, fresh: id === fresh && !active,
    };
  }).filter(row => row.here || row.pack);
  const place = row => ids.indexOf(row.id);
  const mine = rows.filter(r => r.here).sort((a, b) => b.active - a.active || b.best - a.best || place(a) - place(b));
  const missing = rows.filter(r => !r.here).sort((a, b) => b.best - a.best || FIT_ORDER.indexOf(a.fit) - FIT_ORDER.indexOf(b.fit) || place(a) - place(b));
  // One gold button on the page: the one that has just arrived, or the best one for this PC.
  // While hers is switched off, switching it on comes first.
  const gold = rows.find(r => r.active && r.state === "off") ?? rows.find(r => r.fresh) ?? rows.find(r => r.best && !r.active && r.fit !== "big");
  // Her own line-up first, with the best one for this PC; what else can be used stands below it.
  return { mine, found: missing.filter(r => r.hub), more: missing.filter(r => r.hers || r.best), other: missing.filter(r => !r.hub && !r.hers && !r.best && !r.free), free: missing.filter(r => r.free), gold: gold?.id ?? null };
}

/** The packs of a brain that are still to come: itself, then its file for photos. */
export const stillToCome = row => [...(row.here ? [] : [row.pack]), row.eyes].filter(p => p && !packReady(p));

/**
 * Draws the page into `box`. `host` holds what the app does: read() gives the
 * arguments of brainRows, and use, off, on, choose, forget and drop act. With
 * host.hub the search of Hugging Face is drawn into `more`.
 */
export function mountModels(box, { desk, host, more: hubBox = null, place = "PC", confirm = askOnCard }) {
  const doc = box.ownerDocument;
  // A download can show in two places: its row, and where it was found.
  let bars = [], known = {}, shownRows = [], freeOpen = false;
  const make = (tag, className, text) => {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (label, row, act, kind = "") => {
    const node = make("button", `oly-button ${kind}`.trim(), label), does = label.replace(/ ·.*/, "");
    node.type = "button";
    node.dataset.key = `${row.id}:${does}`;
    if (row.name) node.setAttribute("aria-label", `${does}: ${row.name}`);
    node.addEventListener("click", act);
    return node;
  };
  const busy = row => [row.pack?.id, row.eyes?.id].includes(desk?.running) && desk?.running != null;
  function brain(row, gold, card) {
    const node = make("article", "brain"), head = make("div", "brain-name"), does = make("div", "brain-does");
    node.dataset.brain = row.id; node.dataset.state = busy(row) ? "loading" : row.state; node.dataset.fit = row.fit;
    node.style.setProperty("--thing", `url("${brainThing(row)}")`);
    head.append(make("h4", "", row.name));
    if (row.hub) head.firstElementChild.setAttribute("translate", "no");
    const chip = row.state === "waking" ? "Waking up" : row.active ? row.state === "off" ? "Switched off" : "In use" : row.best ? "Best for this PC" : "";
    if (chip) head.append(make("span", row.active ? "brain-chip brain-now" : "brain-chip", chip));
    const facts = make("p", "brain-facts");
    facts.append(...[row.bytes ? sizeText(row.bytes) : "", row.id === OWN_MODEL_ID ? row.file : row.hub ? `from ${row.maker}` : row.maker ? `by ${row.maker}` : "", row.from ? `changed by ${row.from}` : "", row.id === OWN_MODEL_ID ? "" : row.photos ? "Sees photos" : "No photos", row.pack?.state === "found" ? "From another app on this PC" : "", row.hub?.quant, row.hub?.license ? `Licence: ${row.hub.license}` : ""].filter(Boolean).map(text => make("span", "", text)));
    if (row.id === OWN_MODEL_ID && row.file) facts.firstElementChild.setAttribute("translate", "no");
    node.append(head, ...[row.note].flat().map(line => make("p", "brain-note", line)));
    const fit = fitText(row.fit, card);
    if (fit) node.append(make("p", "brain-fit", fit));
    node.append(facts, does);
    controls(node, does, row, gold);
    return node;
  }
  /** The buttons of a brain, its progress while it is on its way, and what went wrong. */
  function controls(node, does, row, gold = null) {
    const left = stillToCome(row), size = left.reduce((sum, p) => sum + p.total - p.done, 0), look = row.id === gold ? "oly-gold" : "";
    if (busy(row)) {
      const way = make("div", "brain-way");
      const parts = [row.pack, row.eyes].filter(Boolean), at = parts.findIndex(p => p.id === desk.running);
      // The brain and its file for photos count as one download.
      const before = parts.slice(0, at).reduce((sum, p) => sum + p.done, 0), whole = parts.reduce((sum, p) => sum + p.total, 0);
      const bar = make("progress"), words = make("small", "", desk.line);
      bar.max = whole; bar.value = before + desk.done; bar.setAttribute("aria-label", `Downloading ${row.name}`);
      bars.push({ bar, words, before, whole });
      way.append(bar, words); node.append(way);
      does.append(button("Pause", row, desk.pause));
      return;
    }
    if (row.active) {
      if (row.state === "off" && host.on) does.append(button("Switch on", row, host.on, look));
      else if (row.state === "ready" && host.off) does.append(button("Switch off", row, host.off));
    } else if (row.here) does.append(button("Use", row, () => host.use(row.id), look));
    if (left.length && desk) {
      const get = button(row.here ? `Add photos · ${sizeText(size)}` : row.state === "partial" ? `Carry on · ${sizeText(size)} left` : `Download · ${sizeText(size)}`, row, async () => {
        if (row.free && row.state === "missing" && !await confirm(GROWN_UP, { yes: "Download", no: "Cancel" })) return;
        void host.get(row, left.map(p => p.id));
      }, row.here ? "" : look);
      get.disabled = desk.running != null;
      if (get.disabled) get.title = "One download at a time";
      does.append(get);
    }
    // Only what Athena brought herself can be deleted, and never the brain in use.
    const own = [row.pack, row.eyes].filter(p => p && ["ready", "partial"].includes(p.state));
    const gone = () => row.hub ? void host.drop(row.id) : void desk.remove(...own.map(p => p.id));
    if (row.picked && !row.active) does.append(button("Forget this file", row, () => host.forget(row.id), "brain-quiet"));
    else if (!row.active && own.length && desk) does.append(button("Delete", row, async () => {
      if (await confirm(deleteQuestion(row.name, own.reduce((sum, p) => sum + p.done, 0)), { thing: brainThing(row) })) gone();
    }, "brain-quiet"));
    else if (row.hub && !row.active) does.append(button("Take off the list", row, gone, "brain-quiet"));
    if (row.state === "partial") node.append(make("small", "brain-paused", `Paused at ${percent(row.done, row.bytes)}%`));
    const trouble = desk?.failure && [row.pack?.id, row.eyes?.id].includes(desk.failure.id) ? desk.failure.text : "";
    if (trouble) { const note = make("p", "brain-trouble", trouble); note.setAttribute("role", "alert"); node.append(note); }
  }
  const hub = host.hub && hubBox ? mountHub(hubBox, { host: { ...host.hub, pc: () => known.pc ?? null }, kit: {
    make, button, controls, thing: brainThing, row: id => shownRows.find(row => row.id === id), busy: () => desk?.running != null, fit: fit => fitText(fit, known.pc?.card?.dedicated === true),
  } }) : null;
  function draw() {
    const held = box.contains(doc.activeElement) ? doc.activeElement.dataset.key : null;
    known = host.read();
    const { mine, found, more, other, free, gold } = brainRows(known), card = known.pc?.card?.dedicated === true;
    shownRows = [...mine, ...found, ...more, ...other, ...free]; bars = [];
    box.replaceChildren();
    const facts = known.phone ? [] : pcLine(known.pc);
    if (facts.length) {
      const line = make("p", "brain-pc");
      line.append(make("strong", "", "This PC"), ...facts.map(text => make("span", "", text)));
      box.append(line);
    }
    const group = (title, rows) => {
      if (!rows.length) return;
      const part = make("section", "brain-group");
      part.append(make("h3", "", title), ...rows.map(row => brain(row, gold, card)));
      box.append(part);
    };
    group(place === "phone" ? "On this phone" : "On this PC", mine);
    group("Found on Hugging Face", found);
    group("More to download", more);
    group("Other models she can use", other);
    if (free.length) {
      const part = make("details", "brain-group brain-free"), title = make("summary"), first = make("h3", "", "Uncensored versions");
      title.dataset.key = "free"; title.append(first);
      part.open = freeOpen ||= free.some(row => row.state === "partial" || busy(row));
      part.addEventListener("toggle", () => { freeOpen = part.open; });
      part.append(title, make("p", "brain-note", "The same brains, changed by other people so that they refuse almost nothing. For adults only."), ...free.map(row => brain(row, gold, card)));
      box.append(part);
    }
    if (host.choose) {
      const own = make("section", "brain-own"), text = make("div");
      text.append(make("h3", "", "A model of your own"), make("p", "", "Use any GGUF model file you already have. Aegis protects you with every brain."));
      own.append(text, button(mine.some(r => r.id === OWN_MODEL_ID) ? "Choose another file…" : "Choose a file…", { id: "own" }, host.choose));
      box.append(own);
    }
    if (held) [...box.querySelectorAll("[data-key]")].find(node => node.dataset.key === held)?.focus({ preventScroll: true });
    hub?.draw();
  }
  desk?.watch(what => {
    if (what === "list") return draw();
    for (const { bar, words, before, whole } of bars) { words.textContent = desk.line; bar.value = Math.min(whole, before + desk.done); }
  });
  return Object.freeze({ draw, hub });
}
