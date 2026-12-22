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
    done: Math.min(row.bytes_done, row.bytes_total), total: row.bytes_total,
  });
}

/** Installed with the app, downloaded and checked, or already here from another app. */
export const packReady = pack => ["installed", "ready", "found"].includes(pack?.state);

export function sizeText(bytes) {
  return bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / 1e6))} MB`;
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
    default: return `Not on this ${place} yet · ${sizeText(pack.total)} to download`;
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
 * The list of packs with their buttons, drawn into `box`. `changed` runs
 * when a pack became ready or was removed.
 */
export function mountPacks(box, { api = createPacks(), changed = () => {}, confirm = text => globalThis.confirm(text), place = "PC" } = {}) {
  let packs = [], running = null, line = "", failure = null;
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
    box.replaceChildren();
    bar = words = null;
    for (const pack of packs) {
      const row = make("div", "reasoning-row pack-row");
      row.append(make("strong", "", pack.title));
      const text = make("small", "", running === pack.id ? line : packText(pack, place));
      row.append(text);
      if (running === pack.id) {
        words = text;
        bar = make("progress"); bar.max = pack.total; bar.value = pack.done;
        bar.setAttribute("aria-label", `Downloading ${pack.title}`);
        row.append(bar, button("Pause", pack.title, () => void api.pause()));
      } else if (!packReady(pack)) {
        const start = button(pack.state === "partial" ? "Carry on" : "Download", pack.title, () => void run(pack.id));
        start.disabled = running !== null;
        row.append(start);
        if (pack.state === "partial") row.append(button("Delete", pack.title, () => void drop(pack)));
      } else if (pack.state === "ready") {
        row.append(button("Delete", pack.title, () => void drop(pack)));
      }
      if (failure?.id === pack.id) { const note = make("small", "pack-failure", failure.text); note.setAttribute("role", "alert"); row.append(note); }
      box.append(row);
    }
  }
  async function refresh() { try { packs = await api.list(); } catch { packs = []; } draw(); }
  async function run(id) {
    if (running) return;
    const eta = createEta();
    running = id; failure = null; line = "Connecting…"; draw();
    try {
      const pack = await api.download(id, event => {
        line = progressText(event, eta(event));
        if (words) words.textContent = line;
        if (bar) bar.value = event.done;
      });
      if (packReady(pack)) changed(pack);
    } catch (error) { failure = { id, text: String(error?.message ?? error) }; }
    running = null;
    await refresh();
  }
  async function drop(pack) {
    if (!confirm(`Delete ${pack.title}? This frees ${sizeText(pack.done)}. You can download it again.`)) return;
    try { await api.remove(pack.id); failure = null; changed(pack); }
    catch (error) { failure = { id: pack.id, text: String(error?.message ?? error) }; }
    await refresh();
  }
  return Object.freeze({ refresh, start: run });
}
