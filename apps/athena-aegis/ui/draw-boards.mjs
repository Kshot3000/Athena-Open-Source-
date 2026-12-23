/**
 * DRAW-2: the owner's boards, kept on this device. One is open; each has its own
 * things, look and name. No drawing, no page.
 */
import { readItem } from "./draw-board.mjs";
export const BOARDS_KEY = "athena.boards.v1", FIRST_KEY = "athena.board.v1", LOOK_NAMES = Object.freeze(["night", "slate", "paper"]);
const ROOM = 2_600_000, MOST = 60;
/** What a board is about, when the owner gave it no name: its largest words, else its first. */
export function nameOf({ name = "", items = [] }) { if (name) return name; const words = items.filter(i => i.text), head = words.filter(i => i.kind === "text" && (i.size ?? 0) >= 40).sort((a, b) => b.size - a.size)[0] ?? words[0], text = head?.text.replace(/\s+/g, " ").trim() ?? ""; return text.length > 40 ? `${text.slice(0, 38).trimEnd()}…` : text; }

/** `clock` gives the time, `mark` a fresh id. */
export function createShelf(storage, { clock = Date.now, mark = () => Math.random().toString(36).slice(2, 10) } = {}) {
  let boards = [], now = null; const kept = new WeakMap(), blank = (look = "night") => ({ id: mark(), name: "", look, at: clock(), items: [] });
  const read = raw => { const items = (Array.isArray(raw?.items) ? raw.items : []).map(readItem).filter(Boolean); return items.length ? { id: typeof raw.id === "string" && /^[a-z0-9]{1,16}$/.test(raw.id) ? raw.id : mark(), name: typeof raw.name === "string" ? raw.name.slice(0, 60) : "", look: LOOK_NAMES.includes(raw.look) ? raw.look : "night", at: Number.isFinite(raw.at) ? raw.at : clock(), items } : null; };
  const open = key => { try { return JSON.parse(storage()?.getItem(key) ?? "null"); } catch { return null; } };
  function load() { const all = open(BOARDS_KEY), first = open(FIRST_KEY); boards = (Array.isArray(all?.boards) ? all.boards : []).map(read).filter(Boolean).slice(0, MOST); if (Array.isArray(first)) { const old = read({ items: first }); if (old) boards.push(old); } now = boards.find(b => b.id === all?.now) ?? boards[0] ?? blank(); if (!boards.includes(now)) boards.push(now); }
  const words = board => { let text = kept.get(board.items); if (!text) { text = JSON.stringify(board.items); kept.set(board.items, text); } return text; };
  load();
  return Object.freeze({
    get now() { return now; }, get full() { return boards.length >= MOST; },
    /** Newest first; an empty board shows only while it is open. */
    get list() { return boards.filter(b => b.items.length || b === now).sort((a, b) => b.at - a.at); },
    keep(items) { now.items = items; now.at = clock(); },
    /** Puts all boards away. Returns "" or what went wrong: "full" or "room". */
    save() {
      const parts = boards.filter(b => b.items.length).map(b => `{"id":"${b.id}","name":${JSON.stringify(b.name)},"look":"${b.look}","at":${b.at},"items":${words(b)}}`), text = `{"now":"${now.id}","boards":[${parts.join(",")}]}`; if (text.length > ROOM) return "full";
      try { const own = storage(); if (parts.length) own?.setItem(BOARDS_KEY, text); else own?.removeItem(BOARDS_KEY); own?.removeItem(FIRST_KEY); return ""; } catch { return "room"; }
    },
    fresh(look = now.look) { if (now.items.length) { now = blank(look); boards.push(now); } return now; },
    open(id) { const next = boards.find(b => b.id === id); if (next) { if (!now.items.length && next !== now) boards = boards.filter(b => b !== now); now = next; } return now; },
    find: words => { const key = String(words).toLowerCase().trim(); return key ? boards.find(b => b.items.length && nameOf(b).toLowerCase() === key) ?? boards.find(b => b.items.length && nameOf(b).toLowerCase().includes(key)) ?? null : null; },
    rename(id, name) { const own = boards.find(b => b.id === id); if (own) own.name = String(name).replace(/\s+/g, " ").trim().slice(0, 60); }, look(name) { if (LOOK_NAMES.includes(name)) now.look = name; },
    /** Takes a board away; the newest of the rest opens when it was the open one. */
    remove(id) { boards = boards.filter(b => b.id !== id); if (now.id === id) { now = boards.toSorted((a, b) => b.at - a.at)[0] ?? blank(); if (!boards.includes(now)) boards.push(now); } return now; },
    forget() { boards = []; now = blank(); boards.push(now); },
  });
}
