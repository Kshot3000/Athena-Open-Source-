import { deviceStorage } from "./device-storage.mjs";
import { MEMORY_LIMITS, looksSecret } from "./athena-memory.mjs";

// MEMORY-SHARE-1: one memory on the owner's own devices — pure logic,
// no DOM. src-tauri/src/memory_share.rs carries one document each way
// over an encrypted link; this file decides what is in it and how two
// copies become one. The rules:
//
// - A note never changes after it is made, so two copies merge by
//   keeping every note either side holds, minus every note either side
//   forgot. The order devices meet in does not matter.
// - Forgetting travels. What is kept about a forgotten note is its id
//   and the time, never its words.
// - A note from another device meets the same Aegis screen and secret
//   check as a typed one, and is refused the same way.
// - Memory being full never pushes a note out. Notes that do not fit
//   stay on the other device, and the owner is told how many.

export const FORGOTTEN_STORAGE_KEY = "athena.memory.forgotten.v1";
export const SHARE_VERSION = 1;
// Forget records are small; the oldest go first once there are this many.
export const MAX_FORGOTTEN = 2000;

const validId = id => typeof id === "string" && id.length > 0 && id.length <= 40;
const validTime = ts => typeof ts === "string" && ts.length <= 40 && !Number.isNaN(Date.parse(ts));
const byAge = (a, b) => Date.parse(a.ts) - Date.parse(b.ts) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const sameText = text => text.trim().toLowerCase();

function cleanForgotten(list) {
  const out = new Map();
  for (const entry of Array.isArray(list) ? list : []) {
    if (validId(entry?.id) && validTime(entry?.at) && !out.has(entry.id)) out.set(entry.id, { id: entry.id, at: entry.at });
  }
  return [...out.values()].sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || (a.id < b.id ? -1 : 1)).slice(-MAX_FORGOTTEN);
}

export function loadForgotten(storage = deviceStorage()) {
  try {
    const data = JSON.parse(storage?.getItem(FORGOTTEN_STORAGE_KEY) ?? "null");
    return data?.v === SHARE_VERSION ? cleanForgotten(data.forgotten) : [];
  } catch { return []; }
}

export function saveForgotten(forgotten, storage = deviceStorage()) {
  try { storage.setItem(FORGOTTEN_STORAGE_KEY, JSON.stringify({ v: SHARE_VERSION, forgotten })); return true; }
  catch { return false; }
}

/** The forget records after the owner's notes went from `before` to `after`. */
export function recordForgotten(forgotten, before, after, now = new Date()) {
  const held = new Set(after.map(n => n.id));
  const gone = before.filter(n => !held.has(n.id));
  return gone.length ? cleanForgotten([...forgotten, ...gone.map(n => ({ id: n.id, at: now.toISOString() }))]) : forgotten;
}

/** The link carries at most this much, as JSON inside JSON (MAX_DOCUMENT_BYTES in memory_share.rs). */
const MAX_BYTES = 1_000_000;
/** What this device hands to the owner's other devices. */
export function shareDocument(notes, forgotten, lists = null) {
  const document = {
    v: SHARE_VERSION,
    notes: notes.map(({ id, text, ts }) => ({ id, text, ts })),
    forgotten: forgotten.map(({ id, at }) => ({ id, at })),
  };
  if (!lists) return JSON.stringify(document);
  // An Athena from before LISTS-2 reads the notes and leaves this alone.
  const whole = JSON.stringify({ ...document, lists: { items: lists.items, lists: lists.lists, gone: lists.gone, ...(lists.shelves && { shelves: lists.shelves }) } });
  return new TextEncoder().encode(JSON.stringify(whole)).length > MAX_BYTES ? JSON.stringify(document) : whole;
}
/** The lists in a document, undefined when it has none. */
export function sharedLists(raw) { try { return JSON.parse(raw).lists; } catch { return undefined; } }

/**
 * Merge another device's document into this one's notes. Returns the
 * new notes and forget records and what happened: how many notes were
 * added, how many were forgotten there, how many wait because memory is
 * full, and how many Aegis refused. Merging the same thing twice, or in
 * another order, ends in the same place.
 */
export function mergeShared({ notes, forgotten }, raw, { screen = () => [], maxNotes = MEMORY_LIMITS.maxNotes } = {}) {
  const unchanged = { ok: false, notes, forgotten, added: 0, removed: 0, waiting: 0, refused: 0, changed: false };
  let data;
  try { data = JSON.parse(raw); } catch { return unchanged; }
  if (data?.v !== SHARE_VERSION || !Array.isArray(data.notes) || !Array.isArray(data.forgotten)) return unchanged;

  const own = new Set(notes.map(n => n.id));
  const records = new Map(cleanForgotten([...forgotten, ...data.forgotten]).map(f => [f.id, f]));
  const kept = new Map(notes.filter(n => !records.has(n.id)).map(n => [n.id, n]));
  let refused = 0;
  for (const n of data.notes) {
    if (!validId(n?.id) || kept.has(n.id) || records.has(n.id)) continue;
    if (!validTime(n.ts) || typeof n.text !== "string" || !n.text.trim() || n.text.length > MEMORY_LIMITS.maxNoteChars
        || looksSecret(n.text) || screen(n.text).length) { refused += 1; continue; }
    kept.set(n.id, Object.freeze({ id: n.id, text: n.text, ts: n.ts }));
  }

  // The same words told to both devices are one note: the older stays
  // everywhere, and the newer is recorded as forgotten so it cannot
  // return from a third device.
  const oldest = new Map();
  for (const n of [...kept.values()].sort(byAge)) {
    const words = sameText(n.text);
    if (!oldest.has(words)) { oldest.set(words, n); continue; }
    kept.delete(n.id);
    records.set(n.id, { id: n.id, at: n.ts });
  }

  // What this device already holds keeps its place, along with an older
  // copy that replaced one of its notes; the newest arrivals fill the rest.
  const held = new Set(notes.map(n => sameText(n.text)));
  const mine = [], arrivals = [];
  for (const n of kept.values()) (own.has(n.id) || held.has(sameText(n.text)) ? mine : arrivals).push(n);
  arrivals.sort(byAge);
  const room = Math.max(0, maxNotes - mine.length);
  const taken = room ? arrivals.slice(-room) : [];
  const nextNotes = [...mine, ...taken].sort(byAge);
  const nextForgotten = cleanForgotten([...records.values()]);
  // A note replaced by its older copy is still remembered, so it is not "removed".
  const words = new Set([...kept.values()].map(n => sameText(n.text)));
  const removed = notes.filter(n => !words.has(sameText(n.text))).length;
  const same = (a, b) => a.length === b.length && a.every((x, i) => x.id === b[i].id);
  return {
    ok: true, notes: nextNotes, forgotten: nextForgotten,
    added: taken.length, removed, waiting: arrivals.length - taken.length, refused,
    changed: !same(nextNotes, notes) || !same(nextForgotten, forgotten),
  };
}

const count = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;

/** One plain sentence about a merge, or "" when there is nothing to say. */
export function mergeNotice(result, device) {
  const parts = [];
  if (result.added) parts.push(`${count(result.added, "note")} came from ${device}.`);
  if (result.removed) parts.push(`${count(result.removed, "note")} you removed on ${device} ${result.removed === 1 ? "is" : "are"} gone here too.`);
  if (result.waiting) parts.push(`Memory here is full, so ${count(result.waiting, "note")} stayed on ${device}. Forget something to make room.`);
  if (result.refused) parts.push(`Aegis refused ${count(result.refused, "note")} from ${device}.`);
  return parts.join(" ");
}

/** "Shared just now", "Shared 5 minutes ago", or the problem in the way. */
export function deviceLine(device, now = Date.now()) {
  const last = device.last_shared_ms;
  const minutes = Math.floor((now - last) / 60_000);
  const when = !last ? "Not shared yet."
    : minutes < 2 ? "Shared just now."
    : minutes < 60 ? `Shared ${minutes} minutes ago.`
    : `Last shared ${new Date(last).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.`;
  return device.problem ? `${when} ${device.problem}` : when;
}

/** The native status, checked before anything on screen reads it. */
export function readShareStatus(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.devices)) return null;
  const text = value => typeof value === "string" && value ? value : null;
  const code = raw.code && text(raw.code.code) && Number.isFinite(raw.code.seconds_left)
    ? { code: raw.code.code, address: text(raw.code.address), secondsLeft: raw.code.seconds_left } : null;
  return {
    devices: raw.devices.filter(d => text(d?.id) && text(d?.name))
      .map(d => ({ id: d.id, name: d.name, last_shared_ms: Number(d.last_shared_ms) || 0, problem: text(d.problem) })),
    code, problem: text(raw.problem),
    lendsBrain: raw.lends_brain === true, brainFrom: text(raw.brain_from), brainProblem: text(raw.brain_problem),
  };
}
