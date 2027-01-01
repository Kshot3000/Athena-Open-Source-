/**
 * BACKUP-1: everything she keeps for the owner in one locked file, and back.
 *
 * The lock is native (src-tauri/src/backup.rs). This side knows what belongs
 * in a backup: the lists in privacy.mjs, minus what only fits this device.
 */
import { MEMORY_STORAGE_KEY, newId } from "./athena-memory.mjs";
import { restoredLists } from "./lists-share.mjs";
import { loadForgotten } from "./memory-share.mjs";
import { LOCALE } from "./language.mjs";
import { KEPT, SETTINGS, countKept } from "./privacy.mjs";

export const BACKUP_KEY = "athena.backup.v1";
export const BACKUP_ACCEPT = ".athena-backup";
const MIN_PASSWORD = 8, MAX_FILE = 80 * 1024 * 1024;

/** Left out: permissions are given again on a new device, and the rest describes this one. */
export const STAYS_HERE = Object.freeze([
  "athena.tool.permissions.v1", "athena.connections.v1", "athena.license.token.v1", "athena.reasoning.phone-speed.v1", "athena.updates.check.v1", BACKUP_KEY,
  // Only the list of them: the sounds are too large for a backup file.
  "athena.recordings.v1",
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

// The small picture each kind's own page has in the menu; the rest have no page there.
const ICONS = Object.freeze({ chats: "sessions", tasks: "skills", places: "places" });
export const iconOf = kind => ICONS[kind.id] ?? kind.open?.replace("nav-", "") ?? "backup";

/** One line per kind of thing in the backup, with what it would replace here. */
export function describeBackup(items, storage) {
  const lines = KEPT.flatMap(kind => {
    if (kind.id === "visits") return [];
    const inside = countKept(kind, boxOf(items)), here = countKept(kind, storage);
    if (!inside) return [];
    return [{ id: kind.id, icon: iconOf(kind), label: kind.label, count: inside, inside: `${inside} ${inside === 1 ? kind.one : kind.many}`, replaces: here ? `replaces ${here} here` : "" }];
  });
  if (SETTINGS.some(key => Object.hasOwn(items, key))) lines.push({ id: "settings", icon: "settings", label: "Your settings", count: 0, inside: "", replaces: "" });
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

/** What stands under the two fields while they are filled in. A half typed second one is not a mistake yet. */
export function passwordHint(password, again) {
  const short = passwordProblem(password, password);
  if (short) return { text: short, tone: "" };
  if (password === again) return { text: "The two passwords match.", tone: "good" };
  return password.startsWith(again) ? { text: "Now type it once more.", tone: "" } : { text: passwordProblem(password, again), tone: "error" };
}

const DAY = 86_400_000, OLD = 30;
/**
 * What stands first in the window: whether there is a backup, and how old it
 * is. Only the day is known here, so it never says that the file still exists.
 */
export function backupAnswer(last, now, saidWhen) {
  if (!(last > 0)) return { sign: "none", verdict: "You have no backup yet", more: "One file with everything she keeps for you. It is locked on this device before it is saved." };
  const midnight = at => new Date(at).setHours(0, 0, 0, 0), days = Math.round((midnight(now) - midnight(last)) / DAY);
  const more = `The last one was saved on ${saidWhen(last)}. What is new since then is not in it.`;
  // A day still to come means a clock was wrong, so its age is not known.
  if (days < 0 || days >= OLD) return { sign: "old", verdict: "Time for a new backup", more };
  return { sign: "good", verdict: days === 0 ? "Backed up today" : days === 1 ? "Backed up yesterday" : `Backed up ${days} days ago`, more };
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

const FEW = 4;
const sizeOf = bytes => new Intl.NumberFormat(LOCALE, { style: "unit", unit: bytes < 1e6 ? "kilobyte" : "megabyte", maximumFractionDigits: bytes < 1e6 ? 0 : 1 }).format(Math.max(1, bytes / 1000) / (bytes < 1e6 ? 1 : 1000));

export function createBackup(root, host) {
  const ui = Object.fromEntries([...root.querySelectorAll("[data-backup]")].map(node => [node.dataset.backup, node]));
  const ways = [...ui.which.querySelectorAll("input")];
  let working = false, opened = null, saved = false, sure = 0, all = false;
  // The words stand under the button that was pressed, and come into sight on a small screen.
  const say = (text, tone = "") => { ui.status.textContent = text; ui.status.dataset.tone = tone; show(); };
  const show = () => { if (ui.status.textContent) ui.status.scrollIntoView({ block: "nearest" }); };
  const day = at => new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "long", ...(new Date(at).getFullYear() !== new Date().getFullYear() && { year: "numeric" }) }).format(at);
  const nice = at => new Intl.DateTimeFormat(LOCALE, { dateStyle: "long", timeStyle: "short" }).format(at);
  const way = () => ways.find(input => input.checked).value;
  function row(line, replaces) {
    const item = document.createElement("li"), sign = document.createElement("i"), name = document.createElement("span"), count = document.createElement("strong");
    sign.className = "oly-glyph"; sign.ariaHidden = "true"; sign.style.setProperty("--icon", `url(./assets/olympus/app-${line.icon}.svg)`);
    name.textContent = line.label; count.textContent = line.count ? line.count.toLocaleString(LOCALE) : "";
    item.append(sign, name, count);
    if (replaces && line.replaces) { const over = document.createElement("small"); over.textContent = line.replaces; item.append(over); }
    return item;
  }
  function draw() {
    root.dataset.state = opened ? "found" : saved ? "saved" : way();
    const answer = saved ? { sign: "good", verdict: "Your backup is saved", more: "" } : backupAnswer(Number(host.storage()?.getItem(BACKUP_KEY)), Date.now(), day), inside = describeBackup(collect(host.storage()), null);
    ui.answer.dataset.sign = answer.sign; ui.verdict.textContent = answer.verdict; ui.last.textContent = answer.more;
    ui.inside.replaceChildren(...(all ? inside : inside.slice(0, FEW)).map(line => row(line)));
    ui.more.hidden = inside.length <= FEW; ui.more.ariaExpanded = String(all);
    ui.more.textContent = all ? "Show fewer" : `Show all ${inside.length}`;
    ui.chats.hidden = host.keepsChats();
    for (const node of [ui.save, ui.open, ui.restore]) node.disabled = working || !host.available;
    for (const node of [...ways, ui.file, ui.other]) node.disabled = working;
    ui.found.hidden = !opened;
    if (opened) {
      ui.when.textContent = `Backup from ${nice(opened.madeAt)}`;
      ui.list.replaceChildren(...describeBackup(opened.items, host.storage()).map(line => row(line, true)));
      ui.restore.textContent = sure ? "Replace what is here now?" : "Put it back";
    }
  }
  function hint() { const now = passwordHint(ui.password.value, ui.again.value); ui.hint.textContent = now.text; ui.hint.dataset.tone = now.tone; }
  function file() {
    const chosen = ui.file.files[0];
    ui.name.textContent = chosen ? chosen.name : "Choose your backup file"; ui.name.translate = !chosen;
    ui.size.textContent = chosen ? sizeOf(chosen.size) : "or drop it here"; ui.size.dataset.chosen = String(Boolean(chosen));
  }
  function forgetPasswords() {
    for (const node of [ui.password, ui.again, ui.key]) { node.value = ""; node.type = "password"; }
    ui.show.checked = ui.peek.checked = false; hint();
  }
  function reset() { opened = null; saved = false; clearTimeout(sure); sure = 0; }
  async function work(words, job) {
    if (working) return;
    working = true; say(words); draw();
    try { await job(); } catch (error) { say(String(error?.message ?? error), "error"); }
    working = false; draw(); show();
  }

  ui.which.addEventListener("change", () => { reset(); say(""); draw(); });
  ui.more.addEventListener("click", () => { all = !all; draw(); });
  ui.show.addEventListener("change", () => { for (const node of [ui.password, ui.again]) node.type = ui.show.checked ? "text" : "password"; });
  ui.peek.addEventListener("change", () => { ui.key.type = ui.peek.checked ? "text" : "password"; });
  for (const node of [ui.password, ui.again]) node.addEventListener("input", () => { hint(); if (ui.status.dataset.tone === "error") say(""); });
  ui.make.addEventListener("submit", event => {
    event.preventDefault();
    const password = ui.password.value, wrong = passwordProblem(password, ui.again.value), problem = wrong || host.busy();
    if (wrong) (passwordProblem(password, password) ? ui.password : ui.again).focus();
    if (problem) return say(problem, "error");
    void work("Locking your backup…", async () => {
      host.settle();
      const at = Date.now(), name = await host.call("backup_save", { name: `Athena ${dayOf(at)}.athena-backup`, password, items: collect(host.storage()) });
      if (!name) return say("Nothing was saved.");
      try { host.storage()?.setItem(BACKUP_KEY, String(at)); } catch { /* Only the date is lost. */ }
      forgetPasswords(); saved = true; draw(); if (root.open) { root.scrollTop = 0; ui.done.focus({ preventScroll: true }); } say(`Saved ${name}. Keep it somewhere other than this device, and keep the password.`, "good");
    });
  });
  ui.unlock.addEventListener("submit", event => {
    event.preventDefault();
    const file = ui.file.files[0]; reset(); draw();
    if (!file) return say("Choose your backup file first.", "error");
    if (file.size > MAX_FILE) return say("This is not a backup Athena can read.", "error");
    if (!ui.key.value) { ui.key.focus(); return say("Type the password of that backup.", "error"); }
    void work("Opening your backup…", async () => {
      const found = admitBackup(await host.call("backup_open", { data: base64(new Uint8Array(await file.arrayBuffer())), password: ui.key.value }));
      if (!found) return say("There is nothing in that backup this Athena can use.", "error");
      opened = found; forgetPasswords(); say(""); draw(); root.scrollTop = 0; ui.when.focus({ preventScroll: true });
    });
  });
  ui.file.addEventListener("change", async () => {
    reset(); say(""); file(); draw(); const chosen = ui.file.files[0]; if (!chosen) return; ui.key.focus();
    // FILES-AS-THEY-ARE-1: another file is told at once, not after its password was typed.
    const mark = await chosen.slice(0, 9).text().catch(() => "ATHBACKUP"); if (mark !== "ATHBACKUP" && ui.file.files[0] === chosen) say("This is not a backup Athena can read. Its name ends in .athena-backup.", "error");
  });
  for (const [name, on] of [["dragenter", true], ["dragleave", false], ["drop", false]]) ui.file.addEventListener(name, () => { ui.file.parentElement.toggleAttribute("data-over", on); });
  ui.other.addEventListener("click", () => { reset(); say(""); ui.file.value = ""; file(); draw(); ui.file.focus(); });
  ui.restore.addEventListener("click", () => {
    if (!opened) return;
    if (!sure) { sure = setTimeout(() => { sure = 0; draw(); }, 5000); return draw(); }
    clearTimeout(sure); sure = 0;
    const problem = host.busy() || putBack(host.storage(), opened.items);
    if (problem) { say(problem, "error"); return draw(); }
    host.restart();
  });
  for (const node of [ui.close, ui.done]) node.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { if (!working) { forgetPasswords(); reset(); ui.file.value = ""; file(); say(""); } });
  hint();

  return Object.freeze({
    open(part = "make") {
      if (working) { if (!root.open) root.showModal(); return; }
      ways.find(input => input.value === part).checked = true; reset(); all = false;
      if (!root.open) root.showModal();
      draw(); say(host.available ? "" : "Backups need the installed Athena app.");
      // On a phone a field in use brings up the keyboard, and in a narrow window it scrolls the start of this page away.
      (matchMedia("(pointer:coarse),(max-width:600px)").matches ? root.querySelector("h2") : part === "restore" ? ui.file : ui.password).focus();
    },
    /** The window has reloaded with what came back. */
    restored() { if (!root.open) root.showModal(); draw(); root.dataset.state = "back"; say("Your backup is back in place.", "good"); ui.done.focus(); },
  });
}
