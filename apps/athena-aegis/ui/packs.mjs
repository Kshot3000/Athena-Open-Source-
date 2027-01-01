// PACKS-1: Athena's large files (brain, voice, hearing) from the screen's side.
//
// The native core owns the list, the addresses, the checks and the disk
// (src-tauri/src/packs.rs). This module only names a pack by its id, reads
// what comes back strictly, and turns it into words for the owner.

const STATES = ["installed", "ready", "found", "partial", "missing"];
const PHASES = ["downloading", "checking", "waiting"];
const count = value => Number.isSafeInteger(value) && value >= 0;

export function readPack(row) {
  if (!row || typeof row !== "object" || typeof row.id !== "string" || typeof row.title !== "string"
    || typeof row.kind !== "string" || !STATES.includes(row.state)
    || !count(row.bytes_done) || !count(row.bytes_total) || !row.bytes_total) return null;
  return Object.freeze({
    id: row.id, kind: row.kind, title: row.title, state: row.state,
    model: typeof row.model === "string" ? row.model : null,
    license: typeof row.license === "string" ? row.license : "",
    starter: row.starter === true, active: row.active === true,
    done: Math.min(row.bytes_done, row.bytes_total), total: row.bytes_total, room: count(row.room) ? row.room : 0,
  });
}

/** Installed with the app, downloaded and checked, or already here from another app. */
import { lossWords } from "./now-reach.mjs";

/**
 * BRAIN-3D-1: the picture of a brain, a crystal cluster in a gold setting. The
 * more it holds, the more crystals: its size is read from the name (9B is nine
 * thousand million numbers), else from the file. Red is an uncensored one.
 */
export function brainThing({ id = "", name = "", bytes = 0, free = false }) {
  const red = free || /uncensored|abliterated/i.test(name);
  if (id === "own-model") return "./assets/brain/own.webp";
  const size = Number(/(?:^|[^a-z\d.]|\be)(\d+(?:\.\d+)?)\s?b(?![a-z])/i.exec(name)?.[1] ?? bytes / 0.65e9) || 3;
  return `./assets/brain/${red ? "free" : ""}${[1, 2.5, 5, 10, 21].findIndex(top => size <= top) + 1 || 6}.webp`;
}

const PACK_THINGS = { voice: "signs/voice", hearing: "signs/wake", meaning: "shelves/memory-owl", vision: "near/picture", languages: "signs/translate", editor: "near/film", blender: "make/scene", pictures: "signs/programs", videos: "signs/movie", encyclopedia: "signs/books" };
/** The picture of anything that can be downloaded. */
export const packThing = pack => pack.kind === "model" ? brainThing({ name: pack.title, bytes: pack.total }) : `./assets/${PACK_THINGS[pack.kind] ?? "near/box"}.webp`;
export const packReady = pack => ["installed", "ready", "found"].includes(pack?.state);

export function sizeText(bytes) {
  return bytes >= 1e9 ? `${(bytes / 1e9).toFixed(bytes < 1e11 ? 1 : 0)} GB` : `${Math.max(1, Math.round(bytes / 1e6))} MB`;
}

export function percent(done, total) {
  return total > 0 ? Math.min(100, Math.floor(done * 100 / total)) : 0;
}

/** Bytes a new installation still has to download. */
export function starterLeft(packs) {
  return packs.filter(p => p.starter && !packReady(p)).reduce((sum, p) => sum + p.total - p.done, 0);
}

/**
 * Seconds left, from the last half minute of real progress; null until
 * there is enough of it to say.
 */
export function createEta(now = () => Date.now()) {
  let marks = [];
  return ({ done, total, phase }) => {
    const at = now();
    if (phase !== "downloading" || (marks.length && done < marks.at(-1).done)) { marks = []; return null; }
    marks.push({ at, done });
    marks = marks.filter(m => at - m.at <= 30_000);
    const seconds = (at - marks[0].at) / 1000;
    const moved = done - marks[0].done;
    return seconds >= 3 && moved > 0 ? Math.round((total - done) / (moved / seconds)) : null;
  };
}

export function timeText(seconds) {
  if (seconds === null || !Number.isFinite(seconds)) return "";
  if (seconds < 60) return "less than a minute left";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `about ${minutes} minute${minutes === 1 ? "" : "s"} left`;
  const hours = Math.round(minutes / 60);
  return `about ${hours} hour${hours === 1 ? "" : "s"} left`;
}

export function progressText({ done, total, phase }, seconds = null) {
  if (phase === "checking") return "Checking that the file is exactly right…";
  const amount = `${sizeText(done)} of ${sizeText(total)}`;
  if (phase === "waiting") return `The connection dropped at ${amount}. Trying again…`;
  return [`${percent(done, total)}%`, amount, timeText(seconds)].filter(Boolean).join(" · ");
}

export function packText(pack, place = "PC") {
  switch (pack.state) {
    case "installed": return "Came with Athena.";
    case "ready": return `On this ${place} · ${sizeText(pack.total)}`;
    case "found": return "Already on this PC from another app. Athena uses that copy.";
    case "partial": return `Paused at ${percent(pack.done, pack.total)}% of ${sizeText(pack.total)}`;
    default: return pack.room ? `Not on this ${place} yet · ${sizeText(pack.total)} to download, ${sizeText(pack.total + pack.room)} on the drive` : `Not on this ${place} yet · ${sizeText(pack.total)} to download`;
  }
}

/** The calls, over a Tauri core ({ invoke, Channel }). */
export function createPacks(core = globalThis.__TAURI__?.core) {
  const available = typeof core?.invoke === "function" && typeof core?.Channel === "function";
  const need = () => { if (!available) throw new Error("Downloads need the installed Athena app."); };
  const one = raw => { const pack = readPack(raw); if (!pack) throw new Error("The downloader gave an answer Athena could not read."); return pack; };
  return Object.freeze({
    available,
    async list() {
      if (!available) return [];
      const rows = await core.invoke("pack_list");
      return Array.isArray(rows) ? rows.map(readPack).filter(Boolean) : [];
    },
    /** Resolves with the pack: ready, or partial after a pause. */
    async download(id, onProgress = () => {}) {
      need();
      const channel = new core.Channel();
      channel.onmessage = event => {
        if (event?.id !== id || !PHASES.includes(event.phase) || !count(event.bytes_done) || !count(event.bytes_total)) return;
        onProgress({ phase: event.phase, done: Math.min(event.bytes_done, event.bytes_total), total: event.bytes_total });
      };
      return one(await core.invoke("pack_download", { id, onProgress: channel }));
    },
    async pause() { need(); await core.invoke("pack_pause"); },
    async remove(id) { need(); return one(await core.invoke("pack_remove", { id })); },
  });
}

/**
 * MODEL-CHOICE-1: the downloads as one thing, so that every list on the page
 * shows the same one running. `changed` runs when a pack became ready or was
 * removed. A watcher hears "list" when rows changed and "step" on progress.
 */
export function createDesk({ api = createPacks(), changed = () => {} } = {}) {
  let packs = [], running = null, line = "", done = 0, failure = null;
  const watchers = new Set(), tell = what => { for (const watcher of watchers) watcher(what); };
  const find = id => packs.find(pack => pack.id === id);
  async function refresh() { try { packs = await api.list(); } catch { packs = []; } tell("list"); }
  /** One after the other. Ends early when one is paused or fails: true when all of them are here. */
  async function run(...ids) {
    if (running) return false;
    for (const id of ids) {
      if (packReady(find(id))) continue;
      const eta = createEta();
      let here = false;
      running = id; failure = null; line = "Connecting…"; done = find(id)?.done ?? 0; tell("list");
      try {
        const pack = await api.download(id, event => { line = progressText(event, eta(event)); done = event.done; tell("step"); });
        here = packReady(pack);
        if (here) changed(pack);
      } catch (error) { failure = { id, text: lossWords(error) }; }
      running = null;
      await refresh();
      if (!here) return false;
    }
    return true;
  }
  async function remove(...ids) {
    failure = null;
    for (const id of ids) {
      try { changed(await api.remove(id)); }
      catch (error) { failure = { id, text: lossWords(error) }; break; }
    }
    await refresh();
  }
  return Object.freeze({
    refresh, run, remove, find, pause: () => void api.pause(),
    watch(watcher) { watchers.add(watcher); return () => watchers.delete(watcher); },
    get packs() { return packs; }, get running() { return running; }, get line() { return line; }, get done() { return done; }, get failure() { return failure; },
  });
}

/** ASK-CARD-1: her own card asks; it is read when the first question comes. */
export const askOnCard = async (text, how) => (await import("./ask-card.mjs")).askCard(text, how);
export const deleteQuestion = (name, bytes) => `Delete ${name}? This frees ${sizeText(bytes)}. You can download it again.`;

/** The packs `only` lets through, with their buttons, drawn into `box`. */
export function mountPacks(box, { desk = createDesk(), only = () => true, confirm = askOnCard, place = "PC" } = {}) {
  const make = (tag, className, text) => {
    const node = box.ownerDocument.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (label, name, act) => {
    const node = make("button", "model-action", label);
    node.type = "button";
    node.setAttribute("aria-label", `${label}: ${name}`);
    node.addEventListener("click", act);
    return node;
  };
  let bar = null, words = null;
  function draw() {
    const { running, failure, line } = desk;
    box.replaceChildren();
    bar = words = null;
    for (const pack of desk.packs.filter(only)) {
      const row = make("div", "reasoning-row pack-row"), does = make("div", "model-does");
      row.style.setProperty("--thing", `url("${packThing(pack)}")`);
      const text = make("small", "", running === pack.id ? line : packText(pack, place));
      row.append(make("strong", "", pack.title), text);
      if (running === pack.id) {
        words = text;
        bar = make("progress"); bar.max = pack.total; bar.value = desk.done;
        bar.setAttribute("aria-label", `Downloading ${pack.title}`);
        row.append(bar);
        does.append(button("Pause", pack.title, desk.pause));
      } else if (!packReady(pack)) {
        const start = button(pack.state === "partial" ? "Carry on" : "Download", pack.title, () => void desk.run(pack.id));
        start.disabled = running !== null;
        does.append(start);
        if (pack.state === "partial") does.append(button("Delete", pack.title, () => drop(pack)));
      } else if (pack.state === "ready") does.append(button("Delete", pack.title, () => drop(pack)));
      if (does.childElementCount) row.append(does);
      if (failure?.id === pack.id) { const note = make("small", "pack-failure", failure.text); note.setAttribute("role", "alert"); row.append(note); }
      box.append(row);
    }
  }
  async function drop(pack) { if (await confirm(deleteQuestion(pack.title, pack.done), { thing: packThing(pack) })) void desk.remove(pack.id); }
  desk.watch(what => {
    if (what === "list") return draw();
    if (words) words.textContent = desk.line;
    if (bar) bar.value = desk.done;
  });
  draw();
}
