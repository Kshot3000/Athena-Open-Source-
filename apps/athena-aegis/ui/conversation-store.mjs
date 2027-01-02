import { chatName, wholeCharacters } from "./chat-title.mjs";
import { deviceStorage } from "./device-storage.mjs";
import { SOURCE_LIMITS, cleanSource } from "./web-sources.mjs";
import { MOST_ANSWERS } from "./answer-takes.mjs";

// ATHENA-ALIVE-1: versioned conversation persistence — pure logic plus
// a thin storage adapter. Until now every chat vanished when the window
// closed (README: "Versioned persistent storage and migrations must be
// developed before the commercial launch"). Without it she cannot pick
// up where you left off, so she cannot feel continuous.
//
// Rules:
// - Opt-in setting (KEEP_KEY). Off = the old behaviour, nothing written,
//   and turning it off erases what was kept. The README's "no raw prompts
//   stored persistently by default" stays true until Kyle decides the
//   default.
// - Local only: the webview's own storage on this device. No sync, no
//   upload.
// - Bounded: thread/message/byte caps; retention is a newest-first
//   prefix — the oldest threads go first, and a thread that no longer
//   fits the byte budget takes every older thread with it (never skip
//   a newer thread and keep an older one). The result says how many
//   were left out so the UI can be honest.
// - Versioned envelope with a migration hook; unreadable data loads as
//   empty with a reason, never a crash.
// - Only finished messages are kept: role user/assistant, non-empty
//   string content.
// - COMPOSER-DRAFT-PERSIST-1 (Kyle, 2026-12-18: "Make Athena drafts
//   survive a reload"): each thread's unsent composer draft is kept
//   with its conversation and restored on reload, replacing the old
//   session-only rule above. A draft is capped at the composer's own
//   length limit and counts toward the byte budget like any message;
//   a thread with no finished messages is kept only when it carries a
//   draft, so the fresh empty conversation the app opens with never
//   lands on disk. The field is optional in the v1 envelope: older
//   builds reading a store written by this one keep the messages and
//   simply see no drafts.

export const CONVERSATION_STORAGE_KEY = "athena.conversations.v1";
export const KEEP_KEY = "athena.keepConversations";
export const CONVERSATION_VERSION = 1;
export const STORE_LIMITS = Object.freeze({
  // Months of everyday chats. A webview's store holds 5 million characters, and
  // the lists, notes and Studio works need the other half of it.
  maxThreads: 500,
  // KEEP-WHOLE-1: someone who never starts a new chat has months in one. At 200
  // the start of such a chat was gone after the next launch, without a word. A
  // chat of 2,000 messages still opens in two seconds; the bytes are the real bound.
  maxMessagesPerThread: 2_000,
  maxBytes: 2_500_000,
  maxTitleChars: 80,
  maxDraftChars: 12_000,
});

const utf8 = new TextEncoder();
const MODES = new Set(["athena", "aegis"]);
const ROLES = new Set(["user", "assistant"]);

/** The other answers to the same question: their words, when, and the pages they came from. */
function cleanTakes(takes) {
  const others = Array.isArray(takes?.others) ? takes.others.slice(0, MOST_ANSWERS - 1).map(other => cleanMessage({ ...other, takes: null, role: "assistant" })).filter(Boolean).map(({ role: _, ...other }) => other) : [];
  return others.length ? { at: Number.isInteger(takes.at) && takes.at >= 0 && takes.at <= others.length ? takes.at : others.length, others } : null;
}
function cleanMessage(m) {
  if (!m || !ROLES.has(m.role) || typeof m.content !== "string" || !m.content.trim()) return null;
  const ts = m.ts instanceof Date ? m.ts : new Date(m.ts);
  if (Number.isNaN(ts.getTime())) return null;
  const out = { role: m.role, content: m.content, mode: MODES.has(m.mode) ? m.mode : "athena", ts };
  if (["exact", "sayin", "ticks", "clock", "chance", "memory", "reminder", "routine", "world", "last30", "sky", "now", "odds", "markets", "law", "molecule", "music", "graph", "chess", "studio", "meeting", "translate", "calendar", "list", "track", "habits", "bills", "prompter", "practice", "movie", "programs", "workout", "reps", "tuner", "metronome", "recorder", "cards", "songbook", "qr", "password", "guess", "sudoku", "crossword", "scores", "wheel", "resume", "invoice", "flash", "solitaire", "jigsaw", "collage", "poster", "wallcal", "roomplan", "beats", "near", "sheet", "writer", "family", "kids", "coding", "books", "words", "pdf", "scan", "photos", "mail", "lesson", "solar", "places", "body", "water", "physics", "play", "pc", "cook", "wiki", "map", "draw", "room", "hands", "task", "privacy", "access", "backup", "profile", "packs", "job", "watch", "siteread", "site", "workshop", "connection", "addon", "home", "skill"].includes(m.source)) out.source = m.source;
  // The text from another program it was about, and a changed text that is shown as it is.
  if (typeof m.about?.text === "string" && m.about.text.trim() && m.role === "user") out.about = { text: m.about.text.slice(0, STORE_LIMITS.maxDraftChars), change: m.about.change === true, ...(m.about.reply === true ? { reply: true } : {}) };
  if (m.plain === true && m.role === "assistant") out.plain = true;
  // An answer that ended before its end (Stop, or the length of one answer) says so
  // after a restart too, and can still be gone on with (KEEP-WHOLE-1).
  if (m.cut === true && m.role === "assistant") { out.cut = true; if (m.stopped === true) out.stopped = true; }
  // The way of working it was answered in.
  if (typeof m.skill === "string" && m.skill.trim()) out.skill = m.skill.slice(0, 80);
  // Which list it was about, so "and eggs" still works tomorrow.
  if (m.source === "list" && typeof m.list === "string" && /^[\w-]{1,40}$/.test(m.list)) out.list = m.list;
  // Which long job it was about, for its button and "what did you find".
  if (m.source === "job" && typeof m.job === "string" && /^[\w-]{1,40}$/.test(m.job)) out.job = m.job;
  // Which watched page it was about, for its button and "how is it now".
  if (m.source === "watch" && typeof m.watch === "string" && /^[\w-]{1,40}$/.test(m.watch)) out.watch = m.watch;
  // The pages on the web an answer came from.
  if (m.role === "assistant" && Array.isArray(m.web)) { const web = m.web.map(cleanSource).filter(Boolean).slice(0, SOURCE_LIMITS.most); if (web.length) out.web = web; }
  if (m.role === "assistant" && m.takes) { const takes = cleanTakes(m.takes); if (takes) out.takes = takes; }
  if (m.source === "connection" && typeof m.connection === "string") out.connection = m.connection.slice(0, 40);
  return out;
}

/** A kept draft is the composer's own text, capped at the composer's
 *  length limit on a whole character, exactly like a kept title. A
 *  non-string draft is no draft; a bad draft never condemns the
 *  thread's finished messages. */
function cleanDraft(d) {
  if (typeof d !== "string" || !d) return "";
  return wholeCharacters(d.slice(0, STORE_LIMITS.maxDraftChars));
}

/** `note.cut`: how many of its oldest messages are not kept (KEEP-WHOLE-1). */
function cleanThread(t, note = {}) {
  if (!t || typeof t.id !== "string" || !t.id || t.id.length > 64 || !Array.isArray(t.messages)) return null;
  const all = t.messages.map(cleanMessage).filter(Boolean);
  let messages = all.slice(-STORE_LIMITS.maxMessagesPerThread);
  // What is left begins with a question, not with the answer to one that is gone.
  if (messages.length < all.length) { const first = messages.findIndex(m => m.role === "user"); if (first > 0) messages = messages.slice(first); }
  note.cut = all.length - messages.length;
  const draft = cleanDraft(t.draft);
  // A thread is kept for its finished messages, or — since
  // COMPOSER-DRAFT-PERSIST-1 — for a draft alone, so a half-written
  // first message survives a reload too. A thread with neither is the
  // fresh empty conversation and is never written.
  if (!messages.length && !draft) return null;
  const title = typeof t.title === "string" && t.title.trim()
    ? wholeCharacters(t.title.slice(0, STORE_LIMITS.maxTitleChars)) || "Conversation" : "Conversation";
  return { id: t.id, title, messages, draft, ...(t.pinned === true ? { pinned: true } : {}) };
}

// Every answer and every pause in typing saves, and nearly all chats are as they
// were the last time. A chat is written out again only when something that is
// kept of it has changed.
const written = new WeakMap();
const KEPT = ["role", "content", "mode", "ts", "source", "skill", "list", "connection", "web", "takes", "cut", "stopped"];
const same = (before, t) => before.id === t.id && before.title === t.title && before.draft === t.draft && before.pinned === t.pinned && before.told.length === t.messages.length
  && before.told.every((told, i) => KEPT.every((field, k) => told[k] === t.messages[i]?.[field]));
/** { id, json, size } of one chat as it is stored, or null when nothing of it is kept. */
function encoded(t) {
  const before = t && Array.isArray(t.messages) && written.get(t);
  if (before && same(before, t)) return before.entry;
  const note = {}, clean = cleanThread(t, note);
  let entry = null;
  if (clean) {
    const wire = { ...clean, messages: clean.messages.map(m => ({ ...m, ts: m.ts.toISOString() })) };
    // An empty draft writes no field at all, so a store holding no
    // drafts keeps the exact shape it had before drafts persisted.
    if (!wire.draft) delete wire.draft;
    const json = JSON.stringify(wire);
    entry = { id: clean.id, json, size: utf8.encode(json).length + 1, cut: note.cut };
  }
  if (t && Array.isArray(t.messages)) written.set(t, { id: t.id, title: t.title, draft: t.draft, pinned: t.pinned, told: t.messages.map(m => KEPT.map(field => m?.[field])), entry });
  return entry;
}

/**
 * Serialise threads (newest first, as the app holds them) within the
 * caps. `memoryOnlyIds` are the owner's session-only exclusions: those
 * threads are left out of the encoding entirely and the exclusion
 * itself is never stored. Returns {json, kept, omitted, oversized,
 * oversizedIds, shortenedIds}: an oversized thread exceeds the whole budget by
 * itself, wherever it sits — including behind an ordinary byte stop,
 * where the prefix alone would never see it — so no snapshot
 * containing it can ever be written and `json` must not be committed.
 */
export function encodeConversations(threads, now = Date.now(), memoryOnlyIds = []) {
  const excluded = new Set(memoryOnlyIds || []);
  const entries = threads.map(encoded).filter(entry => entry && !excluded.has(entry.id));
  const oversizedIds = entries
    .filter(entry => 64 + entry.size > STORE_LIMITS.maxBytes)
    .map(entry => entry.id);
  const kept = [], shortenedIds = [];
  let omitted = 0;
  let bytes = 64;
  for (const { id, json, size, cut } of entries) {
    if (kept.length >= STORE_LIMITS.maxThreads) { omitted++; continue; }
    if (bytes + size > STORE_LIMITS.maxBytes) {
      // Newest-first prefix: this thread and every older one are left
      // out. Skipping it and keeping a smaller older thread would drop
      // a newer conversation while an older one survives.
      omitted = entries.length - kept.length;
      break;
    }
    kept.push(json);
    bytes += size;
    if (cut) shortenedIds.push(id);
  }
  return {
    json: `{"v":${CONVERSATION_VERSION},"savedAt":${JSON.stringify(new Date(now).toISOString())},"threads":[${kept.join(",")}]}`,
    kept: kept.length,
    omitted,
    oversized: oversizedIds.length > 0,
    oversizedIds,
    // Chats that are kept without their oldest messages, so the app can say so.
    shortenedIds,
  };
}

// Future versions migrate here, one step at a time.
const MIGRATIONS = Object.freeze({});

export function decodeConversations(raw) {
  if (raw == null) return { threads: [], savedAt: null, problem: null };
  let data;
  try { data = JSON.parse(raw); } catch { return { threads: [], savedAt: null, problem: "unreadable" }; }
  while (data && typeof data.v === "number" && data.v < CONVERSATION_VERSION && MIGRATIONS[data.v]) {
    data = MIGRATIONS[data.v](data);
  }
  if (!data || data.v !== CONVERSATION_VERSION || !Array.isArray(data.threads)) {
    return { threads: [], savedAt: null, problem: "unreadable" };
  }
  let incomplete = false;
  const threads = data.threads.map(rawThread => {
    const thread = cleanThread(rawThread);
    if (!thread || thread.messages.length !== rawThread.messages.length) incomplete = true;
    // A chat an older version named after its raw first words is named again.
    return thread && { ...thread, title: chatName(thread.title, thread.messages) };
  }).filter(Boolean).slice(0, STORE_LIMITS.maxThreads);
  const savedAt = typeof data.savedAt === "string" && !Number.isNaN(Date.parse(data.savedAt))
    ? new Date(data.savedAt) : null;
  return { threads, savedAt, problem: !incomplete && threads.length === data.threads.length ? null : "partly_unreadable" };
}

export function keepConversationsEnabled(storage = deviceStorage()) {
  try { return storage?.getItem(KEEP_KEY) === "on"; } catch { return false; }
}

/** Turning keep off erases what was kept: off means nothing on disk. */
export function setKeepConversations(on, storage = deviceStorage()) {
  try {
    if (on) storage.setItem(KEEP_KEY, "on");
    else {
      // History goes first, so a failure never reports "off" with chats
      // still on disk. If the flag then refuses to clear, put the
      // snapshot back: a failed switch must not erase it either.
      const saved = storage.getItem(CONVERSATION_STORAGE_KEY);
      storage.removeItem(CONVERSATION_STORAGE_KEY);
      try { storage.removeItem(KEEP_KEY); }
      catch (error) {
        if (saved != null) { try { storage.setItem(CONVERSATION_STORAGE_KEY, saved); } catch {} }
        throw error;
      }
    }
    return true;
  } catch { return false; }
}

export function loadConversations(storage = deviceStorage()) {
  if (!keepConversationsEnabled(storage)) return { threads: [], savedAt: null, problem: null };
  try { return decodeConversations(storage.getItem(CONVERSATION_STORAGE_KEY)); }
  catch { return { threads: [], savedAt: null, problem: "unavailable" }; }
}

/**
 * Why a session that did not load the saved store must not write over
 * it: the store's own read problem, "existing" for readable chats this
 * session never adopted (an orphan left by a failed switch-off), or
 * null when there is nothing to protect. Call after turning keep on.
 */
export function savedHistoryBlocker(storage = deviceStorage()) {
  const restored = loadConversations(storage);
  return restored.problem || (restored.threads.length ? "existing" : null);
}

let lastWritten = null;
export function saveConversations(threads, storage = deviceStorage(), now = Date.now(), memoryOnlyIds = []) {
  if (!keepConversationsEnabled(storage)) return { saved: false, kept: 0, omitted: 0, oversizedIds: [] };
  // A store this build cannot fully read — damaged, partly unreadable
  // or from a newer version — is never overwritten here, whatever the
  // caller believes or the owner excluded. The app already pauses on
  // its load problem; this keeps a store damaged mid-session safe too.
  let existing;
  try { existing = storage.getItem(CONVERSATION_STORAGE_KEY); }
  catch { return { saved: false, kept: 0, omitted: 0, oversizedIds: [], problem: "unavailable" }; }
  // What this session wrote last needs no second reading.
  const problem = existing == null || existing === lastWritten ? null : decodeConversations(existing).problem;
  if (problem) return { saved: false, kept: 0, omitted: 0, oversizedIds: [], problem };
  const plan = encodeConversations(threads, now, memoryOnlyIds);
  // A thread larger than the whole budget can never be saved, wherever
  // it sits: committing the prefix before it would erase every saved
  // chat behind it (the next small chat included). Keep the previous
  // snapshot instead and name the blocking threads, so the owner can
  // keep one in memory only for this session. Ordinary trimming of
  // the oldest chats, where every thread would fit on its own, still
  // saves.
  if (plan.oversized) {
    return { saved: false, kept: 0, omitted: plan.omitted, oversizedIds: plan.oversizedIds, problem: "oversized" };
  }
  try { storage.setItem(CONVERSATION_STORAGE_KEY, plan.json); lastWritten = plan.json; return { saved: true, kept: plan.kept, omitted: plan.omitted, oversizedIds: [], shortenedIds: plan.shortenedIds }; }
  catch { return { saved: false, kept: 0, omitted: plan.kept + plan.omitted, oversizedIds: [] }; }
}
