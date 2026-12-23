/**
 * LISTS-2: the same lists on the owner's own devices. Pure logic, no DOM.
 *
 * The lists travel inside the document that carries the notes
 * (memory-share.mjs), over the same encrypted link. This file makes one set of
 * lists out of two:
 *
 * - The last change wins, for what a thing says and for whether it is done
 *   apart: "12 eggs" written at the PC survives crossing off eggs in the shop.
 * - Where a thing stands is a third such value: moved to the top at the PC, it is
 *   first in the shop too. So is the shelf the owner taught her for a word.
 * - What was removed stays removed. Only its number and the time are kept.
 * - The same words written on both devices are one thing, and two lists of the
 *   owner's own with the same name are one list. The older one stays, and `into`
 *   tells a third device where the things of the other one belong now.
 * - What arrives meets the same Aegis screen and secret check as something typed.
 * - A full list pushes nothing out. What does not fit stays on the other device.
 *
 * Every step takes the later of two times or adds to what is gone, so the order
 * in which devices meet does not matter.
 */
import { LISTS_KEY, LIST_LIMITS, SHOPPING, TODO, createLists, keyOf, makeId, readLists, refusal } from "./lists.mjs";

/** A clock further ahead than this is wrong, and would win every change from then on. */
const AHEAD = 366 * 86_400_000;
const byAge = (a, b) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** The later of two values, each with its time. A tie is settled the same way everywhere. */
const later = (a, at, b, bt) => (at !== bt ? at > bt : a >= b) ? a : b;
const oneName = (a, b) => ({ id: a.id, name: later(a.name, a.changed, b.name, b.changed), at: a.at, changed: Math.max(a.changed, b.changed) });
const oneThing = (a, b) => ({ id: a.id, list: a.list, text: later(a.text, a.changed, b.text, b.changed), at: a.at, done: later(a.done, a.ticked, b.done, b.ticked), changed: Math.max(a.changed, b.changed), ticked: Math.max(a.ticked, b.ticked), ...spotOf(a, b) });
const spotOf = (a, b) => { const words = row => JSON.stringify([row.place ?? 0, row.shelf ?? ""]), won = (a.placed ?? 0) !== (b.placed ?? 0) ? (a.placed ?? 0) > (b.placed ?? 0) ? a : b : words(a) >= words(b) ? a : b; return won.placed ? { place: won.place, placed: won.placed, ...(won.shelf && { shelf: won.shelf }) } : {}; };
const oneShelf = (a, b) => a.at !== b.at ? a.at > b.at ? a : b : a.shelf >= b.shelf ? a : b;
const wordsOf = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() || text;

/** By number: every row either side holds, one for each number. */
function join(mine, theirs, one) {
  const rows = new Map(mine.map(row => [row.id, row]));
  for (const row of theirs) rows.set(row.id, rows.has(row.id) ? one(rows.get(row.id), row) : row);
  return rows;
}
/** Rows that say the same become the oldest of them; `folded` hears which went where. */
function fold(rows, keyFor, one, folded) {
  const oldest = new Map();
  for (const row of [...rows.values()].sort(byAge)) {
    const key = keyFor(row), first = oldest.get(key); if (!first) { oldest.set(key, row); continue; }
    const kept = one(first, row); oldest.set(key, kept); rows.set(kept.id, kept); rows.delete(row.id); folded(row, kept);
  }
}

/**
 * The lists of another device and the ones here as one set, or null when that
 * device sent none (an older Athena). Doing it twice changes nothing.
 * @param {{items:object[], lists:object[], gone:object[]}} mine as createLists().whole() gives them
 */
export function mergeLists(mine, sent, { screen = () => [], now = Date.now() } = {}) {
  if (sent === undefined) return null;
  const none = { ok: false, whole: mine, added: 0, waiting: 0, refused: 0, changed: false };
  if (!sent || !["items", "lists", "gone"].every(part => Array.isArray(sent[part]))) return none;
  const theirs = readLists(JSON.stringify({ ...sent, v: 1 })), here = readLists(JSON.stringify({ ...mine, v: 1 }));
  if ([...theirs.items, ...theirs.lists, ...theirs.gone, ...theirs.shelves ?? []].some(row => Math.max(row.at, row.changed ?? 0, row.ticked ?? 0, row.placed ?? 0, row.done || 0) > now + AHEAD)) return none;

  // What is gone, and where a list that became part of another one went.
  const gone = new Map();
  for (const row of [...here.gone, ...theirs.gone]) {
    const held = gone.get(row.id), into = [held?.into, row.into].filter(Boolean).sort()[0];
    gone.set(row.id, { id: row.id, at: Math.max(held?.at ?? 0, row.at), ...(into && { into }) });
  }
  const went = (id, at, into) => { if (!gone.has(id)) gone.set(id, { id, at, ...(into && { into }) }); };

  // Words that are already here were checked when they came.
  let refused = 0;
  const known = new Set([...here.items.map(i => i.id + i.text), ...here.lists.map(l => l.id + l.name)]);
  const allowed = words => row => { if (gone.has(row.id) || known.has(row.id + row[words]) || !refusal([row[words]], screen)) return true; refused += 1; return false; };
  const lists = join(here.lists, theirs.lists.filter(allowed("name")), oneName), items = join(here.items, theirs.items.filter(allowed("text")), oneThing);

  for (const id of [...lists.keys()]) if (gone.has(id)) lists.delete(id);
  fold(lists, list => keyOf(list.name) || list.id, oneName, (list, kept) => went(list.id, list.at, kept.id));
  // Lists that arrived last fill the room there is.
  const own = new Set(here.lists.map(l => l.id)), room = LIST_LIMITS.lists - [...lists.keys()].filter(id => own.has(id)).length;
  const late = [...lists.values()].filter(l => !own.has(l.id)).sort(byAge); for (const list of room > 0 ? late.slice(0, -room) : late) lists.delete(list.id);

  const home = list => { for (let step = 0; step < 50 && !lists.has(list) && gone.get(list)?.into; step++) list = gone.get(list).into; return list; };
  let waiting = 0;
  for (const [id, item] of items) {
    const list = home(item.list);
    if (gone.has(id)) items.delete(id);
    else if (list === SHOPPING || list === TODO || lists.has(list)) { if (list !== item.list) items.set(id, { ...item, list }); }
    else { items.delete(id); if (gone.has(list)) went(id, gone.get(list).at); else waiting += 1; }
  }
  fold(items, item => `${item.list} ${wordsOf(item.text)}`, oneThing, item => went(item.id, item.at));

  const held = new Set(here.items.map(i => i.id)), said = new Set(here.items.map(i => `${home(i.list)} ${wordsOf(i.text)}`));
  for (const list of [SHOPPING, TODO, ...lists.keys()]) {
    const all = [...items.values()].filter(i => i.list === list), news = all.filter(i => !held.has(i.id)).sort((a, b) => !!a.done - !!b.done || byAge(b, a));
    for (const item of news.slice(Math.max(0, LIST_LIMITS.items - (all.length - news.length)))) { items.delete(item.id); waiting += 1; }
  }
  // "Delete everything" on one device takes what was taught before it with it.
  const wiped = gone.get("shelves")?.at ?? 0, shelves = [...join(here.shelves ?? [], theirs.shelves ?? [], oneShelf).values()].filter(row => row.at > wiped);
  const whole = readLists(JSON.stringify({ v: 1, items: [...items.values()], lists: [...lists.values()], shelves, gone: [...gone.values()] }));
  const added = whole.items.filter(i => !i.done && !held.has(i.id) && !said.has(`${i.list} ${wordsOf(i.text)}`)).length;
  return { ok: true, whole, added, waiting, refused, changed: !same(whole, here) };
}

/** What a merge did, in plain sentences, or "". Crossing off needs no words: the star shows it. */
export function listsNotice(result, device) {
  const parts = [];
  if (result.added) parts.push(`New on your lists from ${device}: ${result.added}.`);
  if (result.waiting) parts.push(`A list here is full. Left on ${device}: ${result.waiting}.`);
  if (result.refused) parts.push(`Refused by Aegis, from the lists of ${device}: ${result.refused}.`);
  return parts.join(" ");
}

/**
 * Lists out of a backup. The owner asked for them back, so they win over what
 * a connected device says, and what was removed since then returns as new.
 */
export function restoredLists(items, storage) {
  if (typeof items[LISTS_KEY] !== "string") return items;
  const whole = readLists(items[LISTS_KEY]), here = createLists({ storage: () => storage }), now = here.next(), left = new Set(here.whole().gone.map(row => row.id)), fresh = new Map();
  const id = old => { if (!left.has(old)) return old; if (!fresh.has(old)) fresh.set(old, makeId()); return fresh.get(old); };
  return { ...items, [LISTS_KEY]: JSON.stringify({ v: 1,
    items: whole.items.map(item => ({ ...item, id: id(item.id), list: id(item.list), changed: now, ticked: now })),
    lists: whole.lists.map(list => ({ ...list, id: id(list.id), changed: now })), shelves: whole.shelves?.map(row => ({ ...row, at: now })) }) };
}
