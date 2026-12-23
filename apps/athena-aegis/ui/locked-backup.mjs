/**
 * BACKUP-1: everything she keeps for the owner in one locked file, and back.
 *
 * The lock is native (src-tauri/src/backup.rs). This side knows what belongs
 * in a backup: the lists in privacy.mjs, minus what only fits this device.
 */
import { MEMORY_STORAGE_KEY, newId } from "./athena-memory.mjs";
import { restoredLists } from "./lists-share.mjs";
import { loadForgotten } from "./memory-share.mjs";
import { KEPT, SETTINGS, countKept } from "./privacy.mjs";

export const BACKUP_KEY = "athena.backup.v1";
export const BACKUP_ACCEPT = ".athena-backup";
const MIN_PASSWORD = 8, MAX_FILE = 80 * 1024 * 1024;

/** Left out: permissions are given again on a new device, and the rest describes this one. */
export const STAYS_HERE = Object.freeze([
  "athena.tool.permissions.v1", "athena.connections.v1", "athena.license.token.v1", "athena.reasoning.phone-speed.v1", "athena.updates.check.v1", BACKUP_KEY,
]);
const CARRIED = Object.freeze([...KEPT.flatMap(kind => kind.keys), ...SETTINGS].filter(key => !STAYS_HERE.includes(key)));

const boxOf = items => ({ getItem: key => Object.hasOwn(items, key) ? items[key] : null });

export function collect(storage) {
  const items = {};
  for (const key of CARRIED) { const value = storage?.getItem(key) ?? null; if (value !== null) items[key] = value; }
  return items;
}

/** What native code unlocked, checked; keys this version does not know are left out. */
export function admitBackup(raw) {
  if (!raw || typeof raw.items !== "object" || raw.items === null || !Number.isFinite(raw.made_at)) return null;
  const items = {};
  for (const key of CARRIED) if (Object.hasOwn(raw.items, key) && typeof raw.items[key] === "string") items[key] = raw.items[key];
  return Object.keys(items).length ? { madeAt: raw.made_at, items } : null;
}

/** One line per kind of thing in the backup, with what it would replace here. */
export function describeBackup(items, storage) {
  const lines = KEPT.flatMap(kind => {
    if (kind.id === "visits") return [];
    const inside = countKept(kind, boxOf(items)), here = countKept(kind, storage);
    if (!inside) return [];
    return [{ id: kind.id, label: kind.label, inside: `${inside} ${inside === 1 ? kind.one : kind.many}`, replaces: here ? `replaces ${here} here` : "" }];
  });
  if (SETTINGS.some(key => Object.hasOwn(items, key))) lines.push({ id: "settings", label: "Your settings", inside: "", replaces: "" });
  return lines;
}

/**
 * A note deleted since the backup has its id on the forgotten list, and the
 * next meeting with a connected device would delete it again there and here.
 * The owner has just asked for it back, so it returns as a new note.
 */
function asNew(storage, items) {
  try {
    const gone = new Set(loadForgotten(storage).map(each => each.id)), kept = JSON.parse(items[MEMORY_STORAGE_KEY]);
    if (!gone.size || !kept.notes.some(note => gone.has(note.id))) return items;
    const notes = kept.notes.map(note => gone.has(note.id) ? { ...note, id: newId(Date.now()) } : note);
    return { ...items, [MEMORY_STORAGE_KEY]: JSON.stringify({ ...kept, notes }) };
  } catch { return items; }
}

/** All of it or none of it: a full or refusing storage puts everything back as it was. */
export function putBack(storage, backup) {
  const items = restoredLists(asNew(storage, backup), storage);
  const before = Object.fromEntries(Object.keys(items).map(key => [key, storage.getItem(key)]));
  const write = (key, value) => { if (value === null) storage.removeItem(key); else storage.setItem(key, value); };
  try {
    // Room first, so an old copy and its replacement never have to fit together.
    for (const key of Object.keys(items)) storage.removeItem(key);
    for (const [key, value] of Object.entries(items)) storage.setItem(key, value);
  } catch {
    for (const key of Object.keys(items)) storage.removeItem(key);
    for (const [key, value] of Object.entries(before)) write(key, value);
    return "This device has no room for that backup. Nothing was changed.";
  }
  return "";
}

export function passwordProblem(password, again) {
  if ([...password].length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters for the password.`;
  return password === again ? "" : "The two passwords are not the same.";
}

/** "Back up my data", "make a backup", "restore my backup". Whole sentences only. */
export function parseBackupRequest(content) {
  const text = String(content).trim().toLowerCase().replace(/[.!?]+$/, "").replace(/^(?:hey |ok(?:ay)? )?athena,? /, "").replace(/^(?:please |can you |could you |i want to |help me )+/, "").replace(/ please$/, "");
  if (/^(?:make|create|save) (?:a|my|me a) (?:new )?backup$|^back ?up (?:everything|my (?:data|chats|memories|stuff)|yourself|athena)$|^(?:open|show)(?: me)?(?: the| my)? backups?(?: page| screen)?$|^\/backup$/.test(text)) return { action: "make" };
  if (/^restore (?:everything|a backup|my (?:backup|data|chats|memories))(?: from (?:a|my) backup)?$|^put (?:my|the) backup back$|^(?:open|load|use) (?:a|my) backup file$/.test(text)) return { action: "restore" };
  return null;
}

const base64 = bytes => { let text = ""; for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(text); };
const dayOf = at => new Date(at).toLocaleDateString("en-CA");

export function createBackup(root, host) {
  const ui = Object.fromEntries([...root.querySelectorAll("[data-backup]")].map(node => [node.dataset.backup, node]));
  let working = false, opened = null, sure = 0;
  const say = (text, tone = "") => { ui.status.textContent = text; ui.status.dataset.tone = tone; };
  const nice = at => new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeStyle: "short" }).format(at);
  function draw() {
    const last = Number(host.storage()?.getItem(BACKUP_KEY));
    ui.last.textContent = last > 0 ? `Last backup from this device: ${nice(last)}.` : "No backup made on this device yet.";
    ui.chats.hidden = host.keepsChats();
    for (const node of [ui.save, ui.open, ui.restore]) node.disabled = working || !host.available;
    ui.found.hidden = !opened;
    if (opened) {
      ui.when.textContent = `Backup from ${nice(opened.madeAt)}`;
      ui.list.replaceChildren(...describeBackup(opened.items, host.storage()).map(line => {
        const row = document.createElement("li"), name = document.createElement("strong"), rest = document.createElement("span");
        name.textContent = line.label; rest.textContent = [line.inside, line.replaces].filter(Boolean).join(", "); row.append(name, rest); return row;
      }));
      ui.restore.textContent = sure ? "Replace what is here now?" : "Put it back";
    }
  }
  function forgetPasswords() { for (const node of [ui.password, ui.again, ui.key]) node.value = ""; }
  function reset() { opened = null; clearTimeout(sure); sure = 0; }
  async function work(words, job) {
    if (working) return;
    working = true; say(words); draw();
    try { await job(); } catch (error) { say(String(error?.message ?? error), "error"); }
    working = false; draw();
  }

  ui.show.addEventListener("change", () => { for (const node of [ui.password, ui.again, ui.key]) node.type = ui.show.checked ? "text" : "password"; });
  ui.make.addEventListener("submit", event => {
    event.preventDefault();
    const password = ui.password.value, problem = passwordProblem(password, ui.again.value) || host.busy();
    if (problem) return say(problem, "error");
    void work("Locking your backup…", async () => {
      host.settle();
      const at = Date.now(), name = await host.call("backup_save", { name: `Athena ${dayOf(at)}.athena-backup`, password, items: collect(host.storage()) });
      if (!name) return say("Nothing was saved.");
      try { host.storage()?.setItem(BACKUP_KEY, String(at)); } catch { /* Only the date is lost. */ }
      forgetPasswords(); say(`Saved ${name}. Keep it somewhere other than this device, and keep the password.`);
    });
  });
  ui.unlock.addEventListener("submit", event => {
    event.preventDefault();
    const file = ui.file.files[0]; reset(); draw();
    if (!file) return say("Choose your backup file first.", "error");
    if (file.size > MAX_FILE) return say("This is not a backup Athena can read.", "error");
    if (!ui.key.value) return say("Type the password of that backup.", "error");
    void work("Opening your backup…", async () => {
      const found = admitBackup(await host.call("backup_open", { data: base64(new Uint8Array(await file.arrayBuffer())), password: ui.key.value }));
      if (!found) return say("There is nothing in that backup this Athena can use.", "error");
      opened = found; forgetPasswords(); say("Your backup is open. Nothing has been changed yet."); draw(); ui.when.focus();
    });
  });
  ui.file.addEventListener("change", () => { reset(); say(""); draw(); });
  ui.restore.addEventListener("click", () => {
    if (!opened) return;
    if (!sure) { sure = setTimeout(() => { sure = 0; draw(); }, 5000); return draw(); }
    clearTimeout(sure); sure = 0;
    const problem = host.busy() || putBack(host.storage(), opened.items);
    if (problem) { say(problem, "error"); return draw(); }
    host.restart();
  });
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { if (!working) { forgetPasswords(); reset(); say(""); } });

  return Object.freeze({
    open(part = "make") {
      if (!root.open) root.showModal();
      say(host.available ? "" : "Backups need the installed Athena app."); draw();
      (part === "restore" ? ui.file : ui.password).focus();
    },
    /** The window has reloaded with what came back. */
    restored() { if (!root.open) root.showModal(); draw(); say("Your backup is back in place."); ui.close.focus(); },
  });
}
