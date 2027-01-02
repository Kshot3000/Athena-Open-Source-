/**
 * LISTS-1: a shopping list, a to-do list and any list of the owner's own.
 * Pure logic, no DOM and no model.
 *
 * - What is kept is what the owner said or typed, or lines of her answer they
 *   asked her to keep. Nothing is put on a list by itself.
 * - Everything said about a list is read here by fixed rules and answered at
 *   once. The model has no lists: whatever slips past it could only pretend to
 *   keep. It sees one when the question is about it (listsForModel).
 * - Each thing has its own id and the time of its last change, and what is
 *   gone leaves its id behind, so two copies of a list can become one
 *   (lists-share.mjs).
 * - The last change can be taken back.
 */
import { RegExp } from "./kept-pattern.mjs";
import { isFirstName } from "./proper.mjs";
import { asksDevices } from "./app-asks.mjs";
import { looksSecret } from "./athena-memory.mjs";
import { AISLES, aisleOf, apart, isGrocery } from "./list-aisles.mjs";
import { THAT, fromPaper, linesOf, readBefore, toBuy } from "./list-from-answer.mjs";
import { capital, flat, inWords, isPast, noAmount, sameThing, several, splitItems as split, stems, tidyItem } from "./list-words.mjs";
import { CHORE, IT, NOT_THE_THING, answerOffer, countChange, listTalk, takesIt, thatIsAll, undoes, withAmount } from "./list-talk.mjs";
import { NO_THING, listNext } from "./list-next.mjs";
import { listMend } from "./list-mend.mjs";
import { SMALL, parseClock } from "./reminder-times.mjs";
import { parseReminderCommand } from "./athena-reminders.mjs";

/** "Milk eggs and bread" said without a pause is three things from a shop. */
const splitItems = (text, shop) => shop ? split(text, true).flatMap(apart) : split(text);

export const LISTS_KEY = "athena.lists.v1";
/** Numbers and times of what is gone, never the words. It outlives the lists, or a connected device would hand them back. */
export const LISTS_GONE_KEY = "athena.lists.gone.v1";
export const LIST_LIMITS = Object.freeze({ lists: 40, items: 300, text: 160, name: 40, gone: 2000, atOnce: 60, cleared: 20, said: 40, shelves: 300 });
/** These two are always there. */
export const SHOPPING = "shopping", TODO = "todo";
const OWN = Object.freeze({ [SHOPPING]: "Shopping", [TODO]: "To do" });

// ---- what is kept ----
const isTime = value => Number.isFinite(value) && value > 0 && value < 8e15, isId = value => typeof value === "string" && /^[\w-]{1,40}$/.test(value);
const byAge = (a, b) => a.at - b.at || (a.id < b.id ? -1 : 1);
// LISTS-6: a thing stands where it was written, until the owner puts it elsewhere.
const placeOf = row => row.place ?? row.at, byPlace = (a, b) => placeOf(a) - placeOf(b) || byAge(a, b), STEP = 1000;
/** Before the first shelf and behind the last one, for "put batteries first". The rest are the numbers of AISLES, or -1. */
export const FIRST = -2, LAST = AISLES.length;
const ENDS = { first: FIRST, last: LAST }, wordsKey = text => stems(noAmount(text)).join(" ").slice(0, 60);
const readShelves = rows => { const taught = new Map(); for (const row of rows) if (typeof row?.id === "string" && row.id && row.id.length <= 60 && (row.shelf === "" || AISLES.some(each => each.name === row.shelf)) && isTime(row.at)) taught.set(row.id, { id: row.id, shelf: row.shelf, at: row.at }); return [...taught.values()].sort(byAge).slice(-LIST_LIMITS.shelves); };
/** Whatever was stored, as whole lists and things, or empty. */
export function readLists(raw) {
  let data; try { data = JSON.parse(raw ?? "null"); } catch { data = null; }
  const rows = value => Array.isArray(value) ? value : [], once = list => [...new Map(list.map(row => [row.id, row])).values()].sort(byAge);
  if (data?.v !== 1) data = null;
  const lists = once(rows(data?.lists).filter(l => isId(l?.id) && !OWN[l.id] && isTime(l.at) && flat(l.name)).map(l => ({ id: l.id, name: flat(l.name).slice(0, LIST_LIMITS.name), at: l.at, changed: isTime(l.changed) ? l.changed : l.at }))).slice(0, LIST_LIMITS.lists);
  const held = new Set([SHOPPING, TODO, ...lists.map(l => l.id)]);
  const items = once(rows(data?.items).filter(i => isId(i?.id) && held.has(i.list) && isTime(i.at) && typeof i.text === "string" && flat(i.text)).map(i => ({ id: i.id, list: i.list, text: flat(i.text).slice(0, LIST_LIMITS.text), at: i.at, done: isTime(i.done) ? i.done : 0, changed: isTime(i.changed) ? i.changed : i.at, ticked: isTime(i.ticked) ? i.ticked : isTime(i.changed) ? i.changed : i.at, ...(isTime(i.placed) && { place: isTime(i.place) ? i.place : i.at, placed: i.placed, ...(Object.hasOwn(ENDS, i.shelf) && { shelf: i.shelf }) }) }))).sort(byPlace), shelves = readShelves(rows(data?.shelves));
  return { v: 1, items, lists, ...(shelves.length && { shelves }), gone: once(rows(data?.gone).filter(g => isId(g?.id) && isTime(g.at)).map(({ id, at, into }) => ({ id, at, ...(isId(into) && { into }) }))).slice(-LIST_LIMITS.gone) };
}
/** What was removed on this device, or on one it is connected to. */
export function loadGone(storage) { try { return readLists(storage?.getItem(LISTS_GONE_KEY)).gone; } catch { return []; } }
export const makeId = () => [...globalThis.crypto.getRandomValues(new Uint8Array(8))].map(byte => byte.toString(16).padStart(2, "0")).join("");
export const keyOf = name => flat(name).toLowerCase().replace(/[’]/g, "'").replace(/^(?:my|our|the) /, "").replace(/ ?(?:check)?lists?$/, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const ALIASES = { [SHOPPING]: /^(?:shopping|grocer(?:y|ies)|grocery shopping|food shopping|supermarket)$/, [TODO]: /^(?:to ?dos?|tasks?|things to do)$/ };

export function createLists({ storage = () => null, now = () => Date.now(), id = makeId, changed = () => {} } = {}) {
  let data = readLists(read()), back = null, saved = true, last = 0, written = null;
  function read() { try { return storage()?.getItem(LISTS_KEY) ?? null; } catch { return null; } }
  data = readLists(JSON.stringify({ ...data, gone: [...data.gone, ...loadGone(shelf())] })); sync();
  function shelf() { try { return storage(); } catch { return null; } }
  // Never behind what is here already, or a change made now could lose to an older one.
  function sync() { for (const row of [...data.items, ...data.lists, ...data.gone, ...data.shelves ?? []]) last = Math.max(last, row.at, row.changed ?? 0, row.ticked ?? 0, row.placed ?? 0, row.done || 0); }
  // Two changes in one moment still have an order.
  const time = () => (last = Math.max(now(), last + 1));
  function keep(undo) {
    back = undo;
    try { const { gone: left, ...rest } = data; keepGone(left); storage().setItem(LISTS_KEY, JSON.stringify(rest)); saved = true; } catch { saved = false; }
    changed();
  }
  // First, so nothing that is gone here can come back from another device.
  function keepGone(left) { if (left === written || !left.length) return; storage().setItem(LISTS_GONE_KEY, JSON.stringify({ v: 1, gone: left })); written = left; }
  const gone = ids => { const at = time(); data.gone = [...data.gone, ...ids.map(each => ({ id: each, at }))].slice(-LIST_LIMITS.gone); };
  const nameOf = list => OWN[list] ?? data.lists.find(l => l.id === list)?.name ?? "";
  // LISTS-QUICK-1: every question looks through all lists, so what is on which stands ready. A thing never changes its list; `data.items` is a new array or a longer one when something comes or goes.
  let onList = new Map(), from = null, many = -1;
  function rowsOf(list) {
    if (from !== data.items || many !== data.items.length) { onList = new Map(); for (const item of data.items) onList.get(item.list)?.push(item) ?? onList.set(item.list, [item]); from = data.items; many = from.length; }
    return onList.get(list) ?? [];
  }
  const things = list => [...rowsOf(list)], open = list => rowsOf(list).filter(i => !i.done);
  const names = () => [...Object.keys(OWN), ...data.lists.map(l => l.id)].map(list => { const left = open(list).length; return { id: list, name: nameOf(list), own: !OWN[list], left, done: rowsOf(list).length - left }; });

  const taught = text => data.shelves?.find(row => row.id === wordsKey(text));
  /** Where a thing is in the owner's shop: a number of AISLES, -1 when nobody knows, FIRST or LAST. */
  const aisle = item => ENDS[item.shelf] ?? (taught(item.text) ? AISLES.findIndex(each => each.name === taught(item.text).shelf) : aisleOf(item.text));
  /** As the owner walks it: the shopping list by shelves, every other list in its own order. */
  const walk = (list, rows = open(list)) => list !== SHOPPING ? rows : rows.map(row => [aisle(row), row]).sort(([a, x], [b, y]) => way(a) - way(b) || byPlace(x, y)).map(([, row]) => row), way = shelf => shelf === FIRST ? -1 : shelf === LAST ? LAST + 2 : shelf < 0 ? LAST + 1 : shelf;
  function teach(text, shelf) { const id = wordsKey(text); if (id) data.shelves = readShelves([...(data.shelves ?? []).filter(row => row.id !== id), { id, shelf: AISLES[shelf]?.name ?? "", at: time() }]); }

  /** Those things, in the order they were named. */
  const named = ids => [...new Set(ids)].map(each => data.items.find(i => i.id === each)).filter(Boolean);

  /** The list called that, or null. "Camping" finds "Camping trip" when only one fits. */
  function find(name) {
    const key = keyOf(name); if (!key) return null;
    for (const list of Object.keys(OWN)) if (ALIASES[list].test(key)) return list;
    const exact = data.lists.find(l => keyOf(l.name) === key); if (exact) return exact.id;
    const near = data.lists.filter(l => ` ${keyOf(l.name)} `.includes(` ${key} `)); if (near.length) return near.length === 1 ? near[0].id : null;
    // "My gift list" is the one called "Christmas gifts".
    const one = key.replace(/(?:s|(?<=\w{3})ing)$/, ""), alike = one.length > 2 && !/ /.test(one) ? data.lists.filter(l => keyOf(l.name).split(" ").some(word => word.replace(/s$/, "") === one)) : []; return alike.length === 1 ? alike[0].id : null;
  }
  /**
   * Puts things on a list. What is already there is not put there twice, and
   * "eggs" become "2 large eggs" once a recipe says how many.
   */
  function add(list, texts) {
    const added = [], again = [], reopened = []; let full = false, cleared = [];
    for (const text of texts) {
      const plain = tidyItem(text, list === SHOPPING).slice(0, LIST_LIMITS.text), held = things(list).find(i => sameThing(i.text, plain)) ?? (list === SHOPPING ? things(list).find(i => sameThing(noAmount(i.text), noAmount(plain)) && (noAmount(i.text) === flat(i.text) || noAmount(plain) === plain)) : undefined);
      const more = held && noAmount(held.text) === flat(held.text) && noAmount(plain) !== plain;
      if (held && !held.done && !more) { again.push(plain); continue; }
      if (held) { reopened.push([held.id, { text: held.text, done: held.done }]); const at = time(); Object.assign(held, { done: 0, ticked: at, ...(more && { text: capital(plain), changed: at }) }); if (held.shelf) { delete held.shelf; held.placed = at; } added.push(plain); continue; }
      // NEVER-FULL-1: what was crossed off longest ago makes room; what is still open never does.
      if (things(list).length >= LIST_LIMITS.items) { const old = things(list).filter(i => i.done && !reopened.some(([each]) => each === i.id)).sort((a, b) => a.done - b.done).slice(0, LIST_LIMITS.cleared); if (!old.length) { full = true; break; } take(old.map(i => i.id)); cleared.push(...old); }
      const at = time(), end = Math.max(0, ...things(list).map(placeOf)), item = { id: id(), list, text: capital(plain), at, done: 0, changed: at, ticked: at, ...(end >= at && { place: end + STEP, placed: at }) }; data.items.push(item); added.push(plain); reopened.push([item.id, null]);
    }
    if (added.length) keep(() => { const fresh = reopened.filter(([, was]) => was === null).map(([each]) => each); take(fresh); if (cleared.length) comeBack(cleared); for (const [each, was] of reopened) if (was) { const at = time(); Object.assign(data.items.find(i => i.id === each) ?? {}, { ...was, changed: at, ticked: at }); } return { list, words: `I took ${inWords(added)} off again.` }; });
    return { list, added, again, full };
  }
  function take(ids) { const out = new Set(ids); data.items = data.items.filter(i => !out.has(i.id)); gone(ids); }
  // What was gone stays gone everywhere, so what comes back is new.
  const comeBack = rows => again(rows), again = rows => { data.items = [...data.items, ...rows.map(row => { const at = time(); return { ...row, id: id(), changed: at, ticked: at }; })].sort(byPlace); };

  return {
    names, find, nameOf, things, open, add, aisle, walk,
    get saved() { return saved; },
    get canUndo() { return !!back; },
    /** Starts a list, or finds the one that is already called that. */
    start(name, texts = []) {
      const held = find(name); if (held) return { ...add(held, texts), fresh: false };
      if (data.lists.length >= LIST_LIMITS.lists) return { list: null, added: [], again: [], full: true };
      const at = time(), list = { id: id(), name: capital(flat(name)).slice(0, LIST_LIMITS.name), at, changed: at };
      data.lists.push(list); const put = add(list.id, texts); keep(() => { const words = `The ${list.name} list is gone again.`; dropRows(list.id); return { list: null, words }; });
      return { ...put, list: list.id, fresh: true };
    },
    rename(list, name) {
      const held = data.lists.find(l => l.id === list), was = held?.name, next = capital(flat(name)).slice(0, LIST_LIMITS.name); if (!held || !next || next === was) return false;
      Object.assign(held, { name: next, changed: time() }); keep(() => { Object.assign(data.lists.find(l => l.id === list) ?? {}, { name: was, changed: time() }); return { list, words: `It is called ${was} again.` }; }); return true;
    },
    edit(item, text) {
      const held = data.items.find(i => i.id === item), was = held?.text, next = capital(flat(text)).slice(0, LIST_LIMITS.text); if (!held || !next || next === was) return false;
      Object.assign(held, { text: next, changed: time() }); keep(() => { Object.assign(data.items.find(i => i.id === item) ?? {}, { text: was, changed: time() }); return { list: held.list, words: `It says “${was}” again.` }; }); return true;
    },
    /** Crosses things off, or puts them back among the open ones. */
    done(ids, yes = true) {
      const rows = named(ids).filter(i => !!i.done !== yes); if (!rows.length) return [];
      const was = rows.map(row => [row.id, row.done]), at = time(); for (const row of rows) Object.assign(row, { done: yes ? at : 0, ticked: at });
      keep(() => { for (const [each, before] of was) Object.assign(data.items.find(i => i.id === each) ?? {}, { done: before, ticked: time() }); return { list: rows[0].list, words: yes ? `${capital(inWords(rows.map(r => lower(r.text))))}: open again.` : `${capital(inWords(rows.map(r => lower(r.text))))}: done again.` }; }); return rows;
    },
    /** Onto another list; what is there already is not there twice. */
    move(ids, to) {
      const rows = named(ids).filter(i => i.list !== to), had = things(to).map(i => i.id); if (!rows.length) return false;
      // All of them, or none: a list with no room left keeps what it had.
      const room = LIST_LIMITS.items - open(to).length; if (rows.length > room || add(to, rows.map(r => r.text)).full) return false;
      const put = things(to).map(i => i.id).filter(each => !had.includes(each)); take(rows.map(r => r.id)); keep(() => { take(put); again(rows); return { list: rows[0].list, words: `${rows.length === 1 ? rows[0].text : capital(`${rows.length} things`)}: back on ${called(rows[0].list)}.` }; }); return true;
    },
    /**
     * Puts things of one list where the owner wants them, in the order given.
     * @param {{before?:string, after?:string, end?:"first"|"last", aisle?:number}} spot
     *   beside another thing or at an end. On the shopping list `aisle` is the
     *   shelf of their shop, and she keeps that for next time.
     */
    place(ids, { before, after, end, aisle: shelf, quiet = false } = {}) {
      const rows = named(ids), list = rows[0]?.list, beside = data.items.find(i => i.id === (before ?? after)), shop = list === SHOPPING, out = new Set(ids);
      if (!list || rows.some(row => row.list !== list) || (before ?? after) && (beside?.list !== list || out.has(beside.id))) return false;
      const to = !shop ? null : beside ? aisle(beside) : shelf ?? ENDS[end] ?? aisle(rows[0]), looks = () => JSON.stringify(walk(list).map(row => [row.id, shop && aisle(row)])), was = looks();
      const near = walk(list).filter(row => !out.has(row.id) && (!shop || aisle(row) === to)), at = beside ? near.findIndex(row => row.id === beside.id) + (before ? 0 : 1) : end === "first" ? 0 : near.length;
      const kept = [...new Set([...rows, ...near])].map(({ id, place, placed, shelf }) => ({ id, place, placed, shelf })), shelves = data.shelves, stamp = time(), put = (row, place) => Object.assign(row, { place, placed: stamp });
      const low = near[at - 1] && placeOf(near[at - 1]), high = near[at] && placeOf(near[at]), gap = low && high ? (high - low) / (rows.length + 1) : STEP;
      // Halved too often: the whole shelf gets new numbers.
      if (gap < .01) { const from = placeOf(near[0]); [...near.slice(0, at), ...rows, ...near.slice(at)].forEach((row, i) => put(row, from + i * STEP)); }
      else { const from = low ?? (high ? high - STEP * (rows.length + 1) : Math.min(...rows.map(placeOf)) - STEP); rows.forEach((row, i) => put(row, from + gap * (i + 1))); }
      if (shop) for (const row of rows) { if (to === FIRST || to === LAST) row.shelf = to === FIRST ? "first" : "last"; else { delete row.shelf; if (aisle(row) !== to) teach(row.text, to); } }
      data.items = [...data.items].sort(byPlace);
      const restore = stampOf => { for (const { id, place, placed, shelf } of kept) { const row = data.items.find(i => i.id === id); if (!row) continue; delete row.shelf; if (!stampOf) { delete row.place; delete row.placed; Object.assign(row, placed && { place, placed, ...(shelf && { shelf }) }); } else Object.assign(row, { place: place ?? row.at, placed: stampOf() }, shelf && { shelf }); } data.items = [...data.items].sort(byPlace); };
      if (looks() === was) { data.shelves = shelves; restore(null); return false; }
      const learned = shop ? rows.filter(row => taught(row.text) && !shelves?.some(each => each.id === wordsKey(row.text) && each.shelf === taught(row.text).shelf)).map(row => row.text) : [];
      keep(quiet ? back : () => { for (const text of learned) { const old = shelves?.find(each => each.id === wordsKey(text)); teach(text, old ? AISLES.findIndex(each => each.name === old.shelf) : aisleOf(text)); } restore(time); return { list, words: rows.length === 1 ? `${rows[0].text}: back where it was.` : "Everything is back where it was." }; });
      return true;
    },
    remove(ids) {
      const rows = named(ids); if (!rows.length) return [];
      take(rows.map(r => r.id)); keep(() => { again(rows); return { list: rows[0].list, words: `${rows.length === 1 ? rows[0].text : capital(`${rows.length} things`)}: back on ${called(rows[0].list)}.` }; }); return rows;
    },
    /** Takes a whole list away. The two that are always there are only emptied. */
    drop(list) {
      const name = nameOf(list), rows = things(list), own = data.lists.find(l => l.id === list); if (!name) return null;
      if (!own) return this.remove(rows.map(r => r.id));
      dropRows(list); keep(() => { const at = time(), fresh = { ...own, id: id(), changed: at }; data.lists = [...data.lists, fresh].sort(byAge); again(rows.map(row => ({ ...row, list: fresh.id }))); return { list: fresh.id, words: `Your ${name} list is back.` }; }); return rows;
    },
    /** Takes the last change back and says what happened, or null. */
    undo() { if (!back) return null; const step = back; back = null; const said = step(); keep(null); return said; },
    /** Everything, for good: nothing is left to take back. */
    forget() {
      gone([...data.items, ...data.lists].map(row => row.id));
      // Where things are in the shop goes as well, here and on a connected device.
      if (data.shelves) { data.gone = data.gone.filter(row => row.id !== "shelves"); gone(["shelves"]); }
      data = { v: 1, items: [], lists: [], gone: data.gone };
      try { keepGone(data.gone); storage().removeItem(LISTS_KEY); } catch { /* There was no storage to forget. */ } back = null; changed();
    },
    /** All of it, for a device the owner connected. */
    whole: () => data,
    /** A time after every change there is. */
    next: time,
    /** One set made of these and those of another device (lists-share.mjs). */
    adopt(whole) {
      // Undo stays while what it would touch is still here.
      if (data.items.some(i => !whole.items.some(each => each.id === i.id)) || data.lists.some(l => !whole.lists.some(each => each.id === l.id))) back = null;
      data = whole; sync(); keep(back); return saved;
    },
    called,
  };
  function dropRows(list) { take(things(list).map(i => i.id)); data.lists = data.lists.filter(l => l.id !== list); gone([list]); }
  function called(list) { return list === SHOPPING ? "your shopping list" : list === TODO ? "your to-do list" : `your ${nameOf(list)}${/\blist$/i.test(nameOf(list)) ? "" : " list"}`; }
}
/** "Call Sam" inside a sentence, but "I" and "DVD" as they are. */
const PERSON = /^(\p{Lu}\p{L}+)(?: plus (?:one|two|\d)| and \p{Lu}\p{L}+| \p{Lu}\p{L}+)?$/u;
export const lower = text => globalThis.document?.documentElement?.lang === "de" /* nouns keep theirs */ || isFirstName(PERSON.exec(text)?.[1] ?? "") && !isGrocery(text) || /^(?:I\b|\p{Lu}{2}|\p{Lu}\p{L}*\p{Lu}|(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day)/u.test(text) ? text : text.replace(/^\p{Lu}/u, letter => letter.toLowerCase());

// ---- what the owner says ----
const LEAD = /^(?:(?:hey|hi|ok|okay|oh|um+|uh+|erm?|so|well|yeah|yes|yep|sure|alright|all right|great|perfect|cool|nice|awesome|thanks|thank you|and then|then|now|just|nvm|never ?mind|actually|wait)[, ]+)*(?:athena[,:]? +)?(?:(?:(?:can|could|would|will) (?:you|u)|i(?:'d| would) like (?:you )?to|i want (?:you )?to|don't forget to|remember to) )?(?:please |just |also (?=add|put)|maybe )*/i;
const TAIL = /(?:,? (?:please|for me|thanks|thank you|now|right now|too|as well|then|again|ok|okay))+$/i;
// A name does not go over "to my": in "fix the faucet in the bathroom to my to-do list" the bathroom is where the faucet is.
const NAME = String.raw`[\p{L}\p{N}][\p{L}\p{N}&'-]*(?: (?!(?:to|on|onto|into|from|off) (?:(?:my|our) |the (?:shopping|grocer|to-do|task)))[\p{L}\p{N}&'-]+){0,4}?`;
/** A name that is given on purpose may hold anything: "a list called things on my mind". */
const TITLE = String.raw`[\p{L}\p{N}][\p{L}\p{N}&'-]*(?: [\p{L}\p{N}&'-]+){0,4}?`;
// "Camping trip with the cousins", "dinner with Dana": who comes along is part of the name, not a thing on the list.
const COMPANY = /^(?:(?:the|my|our) )?(?:cousins?|kids|children|grandkids|famil(?:y|ies)|in-laws|parents|grandparents|girls|boys|guys|friends?|team|neighbou?rs?|class|scouts|mom|mum|dad|grandma|grandpa|sister|brother|husband|wife)$/i, GOING = /\b(?:trip|travel|vacation|holiday|visit|dinner|lunch|brunch|breakfast|party|picnic|weekend|day|hike|barbecue|bbq|date|night|evening|getaway|camping)$/i;
/** Which list: "my camping list", "the list", "our groceries", "it". Four groups. */
const PLACE = String.raw`(?:(my|our|the|a|that|this) )?(?:(${NAME}) )?(?:check)?list|(?:my|our|the) (shopping|grocer(?:y|ies)|to-dos?|tasks)|(it|there)`;
const rule = source => new RegExp(`^(?:${source.replaceAll("PLACE", PLACE).replaceAll("NAME", NAME).replaceAll("TITLE", TITLE)})$`, "iu");
// Lists that are not the owner's to write on.
const NOT_OURS = /^(?:(?:e-?)?mail(?:ing)?|wait(?:ing)?|play|set|price|wine|black|white|block|friends?|contacts?|class|short|long|full|whole|complete|entire|best ?seller|top|first|last|next|same|bulleted?|numbered|drop-?down|linked|python|email|do-not-call|a-)$/i;

// LISTS-6: "move call Sam to the top", "put milk last", "put the tent before the lamp".
const TOP = "top|front|start|beginning|bottom|end|back", END = "(?:very |absolute )?";
const TO_END = rule(`(?:move|put|bring|drag|get|push|add|stick)(?: back)? (.+?)(?: (?:up|down|back))? (?:to|at|on|in) the ${END}(${TOP})(?: (?:of|on|in) (?:PLACE))?`), AS_END = rule("(?:put|make|move|have|do) (.+?) (?:the )?(?:very )?(first|last)(?: (?:thing|item|task|one|priority))?(?: (?:on|of|in) (?:PLACE))?"), BESIDE = rule("(?:move|put|bring|drag)(?: back)? (.+?) (?:right |directly |just )?(before|above|over|ahead of|in front of|after|below|under|underneath|behind) (.+?)(?: (?:on|in) (?:PLACE))?"), ONE_STEP = rule("(?:move|bring|push|drag) (.+?) (up|down)(?: (?:one|a|by one)(?: (?:place|spot|step|line|notch))?)?(?: (?:on|in) (?:PLACE))?"), BY_NAME = rule("(?:sort|order|alphabeti[sz]e|arrange|put) (?:PLACE)(?: (?:alphabetically|by name|from a to z|a to z|a-z|in alphabetical order|in abc order))?");
const ADD = rule("(?:add|put|stick|throw|pop|write|jot|note|get(?! rid)|include|bring)(?: down)? (.+?)(?: back)? (?:to|on|onto|in|into) (?:PLACE)");
const ADD_TO = rule("(?:add|put|write) (?:to|on|onto|in) (?:PLACE)[:,]? (.+)"), ADD_LIST = rule("(?:(?:my|our|the) )?(NAME) list ?: ?(.+)");
const ADD_TASK = rule("(?:add|create|make|set)(?: me)?(?: up)? (?:an? |another )?(?:new )?(?:to-do|task)(?: item)?(?:: ?| to | called | that says | (?!lists?\\b))(.+)|(?:new )?(?:to-dos?|task): ?(.+)");
const OUT_OF = rule("(?:i'm|i am|we're|we are|we've|i've)(?: all| almost| nearly| completely| just| about to)* (?:out of|run out of|running out of|(?:running |getting )?low on) (?!(?:my )?battery$)(.+)");
const TO_BUY = rule("(?:(?:(?:i|we)(?: still| also| really)* (?:(?:need|have|got) to|must|should|gotta) )(?:buy|get|pick up|grab)|buy|pick up|grab)(?: some)? (.+?)(?: (?:from|at) the (?:store|shop|supermarket|market|grocery store))?"), WE_NEED = rule("(?:we(?: still| also)* need(?: some)?(?: more)? (.+)|i(?: still| also)* need(?: some)?(?: more)? (.+) from the (?:store|shop|supermarket|market|grocery store))");
const FROM_ANSWER = "(?:it all|(?:all )?(?:of )?(?:(?:that|this|it|these|those|them|everything|the (?:list|steps|items|things|stuff|lot))(?: list| items| things| stuff| steps)?|(?:the|all the|those|these) ingredients))";
const TAKE = rule(`(?:add|put|stick|throw|write|copy|get)(?: down)? (${FROM_ANSWER}) (?:to|on|onto|in|into) (?:PLACE)`);
// LISTS-3: what a recipe or a plan needs. Her model writes that first, unless her last answer has it.
const NEEDS = "(?:(?:everything|anything|whatever|what|all|(?:all )?(?:of )?the (?:things|stuff|items|food|groceries|products|ingredients))(?: else)?(?: that)? (?:i|we|you)(?:'ll| will| would|'d| might)?(?: still| also)? (?:need|require|(?:have|want|ought) to (?:buy|get)|(?:should|must) (?:buy|get)|mentioned|listed)(?: to (?:buy|get|make|cook|do|pack|bring|have))*|(?:all )?(?:of )?(?:(?:the|those|these|its|their) )?(?:ingredients|groceries)|(?:everything|all|(?:all )?(?:the )?(?:things|stuff|items)|what goes)(?= (?:for|in|into|to make|to cook) ))(?:(?: (?:for|of|from|in|into|to make|to cook))? (.{2,60}?))?";
const PUT_NEEDS = rule(`(?:add|put|stick|throw|write|copy|get)(?: down)? (${NEEDS}) (?:to|on|onto|in|into) (?:PLACE)`);
// "The stuff from the receipt" is what she can read on a photo or a file, not a thing called that.
const PAPER = "receipt|bill|photo|picture|pic|image|screenshot|scan|document|pdf|file|flyer|leaflet|cookbook page";
const FROM_PAPER = rule(`(?:add|put|stick|throw|write|copy|get)(?: down)? (?:(?:only |just )?(?:all )?(?:of )?(?:the |those |these )?(?:stuff|things|items|food(?: items| stuff| and drinks?)?|groceries|products|ingredients|list)|everything|all|whatever|what(?:'?s)?)(?: (?:i|we) (?:bought|got|buy))?(?: (?:that(?:'s| is| are)|which (?:is|are)|is|are))?(?: written| listed)? (?:on|from|in|off|off of) (?:(?:the|this|that|my|our|your) )?(?:(?:new|old|last|grocery|shopping|store|supermarket) )?(${PAPER})(?:(?: that)? (?:i|we) (?:just )?(?:added|attached|sent(?: you)?|uploaded|took|gave you|showed you))? (?:to|on|onto|in|into) (?:PLACE)`);
const THEN = "(?:[,.;:!?]+ ?(?:(?:and|then|also|please|now|just|ok|can you|could you|would you|will you) )*|(?: (?:and|then|also|please|just|now))+ )";
const AND_PUT = rule(`(.{6,}?)${THEN}(?:add|put|stick|throw|write|copy|get|save)(?: down)? (?:(${NEEDS})|${FROM_ANSWER}) (?:to|on|onto|in|into) (?:PLACE)`), AND_KEEP = rule(`(.{6,}?)${THEN}(?:save|keep|store|make|turn) (?:it|that|them|this|those)(?: all)? (?:(?:as|into|in) (?:an?|my) (?:new )?(?:(NAME) )?(?:check)?list(?: (?:called|named) (NAME))?|(?:to|in|with|under) my lists)`);
const LIST_FOR = /^(?:make|write|create|build|do|give|get)(?: me| us)? (an?|my|our|the) (?:shopping|grocery|groceries)(?: list)? (?:for|from|with|out of|of|based on) (.{2,60})$/i;
/** Something her model answers, and what only the app does. */
const FOR_HER = /^(?:what|which|how|give|tell|suggest|recommend|find|plan|make|write|create|come up|think of|show|pick|choose|list|help|figure|look up|search|get me|work out|name|do you (?:know|have)|is there|are there|any)\b/i, FOR_APP = /^(?:add|put|remind|set|cancel|remove|delete|open|play|call|text|email|cross|check|tick|take|move)\b/i;
const KEEP = rule(`(?:save|keep|store|turn|make) (${FROM_ANSWER}) (?:as|into|to|in) (?:a|an|my|the|our) (?:new )?(?:(NAME) )?(?:check)?list(?: (?:called|named) (NAME))?`), KEEP_IT = rule("(?:save|keep) (?:that|this|the) (?:check)?list"), KEEP_AS = rule("(?:make|turn) (?:it|that|this) (?:into )?(?:a|my) (?:check)?list");
const READ = rule("(?:what(?:'s| is| do i have| do we have| have i got)?(?: left| still| else| all| currently| next| first)* on|(?:read|tell|give)(?: me)?(?: out)?(?: what's on)?|what(?:'s| is)(?: in| left on|(?= (?:my|our) ))|how many (?:things|items)(?: are)?(?: left| still)*(?: on| do i have on)|how long is|check what's on) (?:PLACE)(?: (?:today|now|right now|so far|for today|to me|again|out loud|aloud|out))*");
const READ_BUY = /^what(?: else)? do (?:i|we)(?: still| also)* need (?:from|at) the (?:store|shop|supermarket|market|grocery store)$|^what(?: else)? (?:do|did|should) (?:i|we)(?: still| also)* (?:need|have|want)?(?: ?to)? ?(?:buy|get|pick up)(?: (?:at|from) the (?:store|shop|supermarket|market|grocery store))?(?: today| tomorrow)?$/i;
const READ_TODO = /^(?:what(?: else| all)? (?:do|should) (?:i|we)(?: still)?(?: need| have)?(?: to)? (?:do|get done)(?: today| now| next| tomorrow| this week)*|what(?:'s| is| are)(?: left on| on)? my (?:to-dos?|tasks)(?: for today| today| for tomorrow)?|(?:do i have|are there|have i got) any(?:thing)?(?: left)? (?:to-dos?|tasks|to do)(?: today| left)*)$/i;
const OPEN = rule("(?:open|show|bring up|pull up|see|go to|look at|let me see|display)(?: me)?(?: up)? (?:PLACE)"), NAMES = /^(?:(?:what|which|how many) lists (?:do i have|have i got|are there|do you have|have i made)|(?:show|open|list|read|see|what are)(?: me)?(?: all)?(?: of)? ?(?:my|our|the)? ?lists)$/i;
const HAS = rule("(?:is|are|do i have|do we have|have i got|did i put|did i add|have i put)(?: there)?(?: any)? (.+?)(?: already)? (?:on|to|in) (?:PLACE)(?: already| yet)?"), NEED_ANY = /^do (?:i|we)(?: still)? need(?: to (?:buy|get))?(?: any| some| more)* (.+)$/i;
const ALL = /^(?:everything|all|all (?:the |of the )?(?:things|items)|all of (?:it|them)|it all|the (?:whole|entire) (?:list|thing))$/i;
const NTH = /^(?:the )?(first|second|third|fourth|fifth|last|\d{1,2}(?:st|nd|rd|th))(?: one| item| thing| task)?$/i, ORDER = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5 };
const RENAME = rule("(?:rename|call) (?:my|the|our) (NAME) list (?:to |as |into )?(.{1,60})");
const DONE = rule("(?:check|tick|cross|mark|strike|scratch)(?: off)? (.+?)(?: off)?(?: (?:on|from|off|off of|of|in) (?:PLACE))?"), MARK = rule("mark (.+?) (?:as |off as |off )?(?:done|bought|finished|completed?|ticked|checked)(?: (?:on|from|off|in) (?:PLACE))?"), UNDONE = rule("(?:uncheck|untick|uncross|un-?mark|reopen) (.+?)(?: (?:on|from|in) (?:PLACE))?");
const REMOVE = rule("(?:remove|delete|take|drop|erase|cut|strike|get rid of)(?: off)? (.+?)(?: off| out)? (?:from|off|off of|out of|on) (?:PLACE)"), REMOVE_IT = /^(?:remove|delete|take|cancel|undo)(?: it| that| them| those)?(?: off| out| back)?(?: again)?$|^put (?:it|that|them|those|everything)(?: all)? back(?: on)?$|^bring (?:it|that|them|those) back$/i, OFF = /^(?:(?:remove|delete|take|drop|scratch|skip|lose|leave|get rid of)(?: off| out)? (.+?)(?: off| out)?|no(?: more)? (.+?))$/i, CHANGE = rule("(?:make (?:it|that|those) (AMOUNT.+)|(?:i|we) (?:need|want) (AMOUNT.+) instead|(AMOUNT.+) instead|(?:change|swap|replace|switch) (?:the )?(.+?) (?:to|for|with|into) (.+?)|(.+) instead of (?:the )?(.+?))(?: (?:on|in) (?:PLACE))?".replaceAll("AMOUNT", "(?:\\d|an? |one |two |three |four |five |six |half )")), MOVE = rule("(?:move|shift|transfer) (.+?)(?: (?:from|off) (?:my|the|our) (?:NAME )?list)? (?:to|on|onto|over to) (?:PLACE)"), NOT_NEEDED = /^(?:i|we) (?:don't|do not|no longer) need (?:any (?:more )?|the )?(.+?)(?: any ?more)?$/i;
const CLEAR = rule("(?:clear|empty|wipe|reset|erase|clean)(?: out| off| up)? (?!(?:everything|all)\\b)(?:PLACE)|(?:clear|delete|remove|erase|take) (?:everything|all(?: of it)?|all (?:the )?(?:things|items))(?: that's)?(?: on| from| off| in)+ (?:PLACE)|start (?:PLACE) over"), CLEAR_DONE = rule("(?:clear|remove|delete|hide)(?: out| away)? (?:all )?(?:the )?(?:done|finished|checked|crossed|ticked|completed)(?:[ -]off)?(?: ones| things| items| tasks)?(?: (?:from|on|off|in) (?:PLACE))?");
const DROP = rule("(?:delete|remove|throw away|get rid of|trash|bin) (?:(?:my|the|our) )?(?:list (?:called |named )?(NAME)|(NAME) list)");
/** "A camping list with tent, stove and rope": what goes on it was said. A name for something to be written, or people to go with, are not things. */
const ownThings = (name, about, items, text) => (name || /\blist for\b/i.test(text)) && items.length > (/^(?:packing|camping|travel|beach|party|moving|hospital|school|chores?|gear|supply|supplies)$/i.test(name) || /\b(?:trip|party|vacation|beach|picnic|potluck|bbq|barbecue|camping|weekend|move|shower|wedding|hospital|holiday)$/i.test(about) ? 1 : 2) && items.every(one => one.split(" ").length < 4 && !isFirstName(one.split(" ")[0]) && !NO_ITEM.test(one)) && !/^(?:top|best|word|words|vocabulary|spelling|reading|movie|song|book|recipe|meal|menu|price|contact|phone|check|pros?|workout|exercise|numbered|bulleted|bullet|sorted|long|ranked|country|name)$/i.test(name) && !/\b(?:person|people|someone|man|woman|friend|family|kids?|child(?:ren)?|dog|cat|mom|dad)$/i.test(about);
const NO_ITEM = /\b(?:mom|mum|dad|parents|kids?|children|wife|husband|family|friends?|people|guests|everyone|me|us|him|her|them|my|pros|cons|names?|dates?|prices?|costs?|amounts?|times|sets|reps|steps|links?|examples?|ideas?|tips?|recipes?|ingredients|columns?|categories|checkboxes|boxes|bullets|numbers|definitions?|answers?|questions?|facts?|words|sentences|descriptions?|explanations?|sources?|emojis?|diabetes|allerg\w+)\b/i;
const GIVEN = rule("(?:(?:please )?(?:start|create|make|begin|write|set up)(?: me| us)?(?: up)? )?(?:an? |another |my |our |the )?(?:new |quick |short |little )*(?:((?!(?:to (?:my|our|the)|add|put|on|for|in|from)\\b)NAME) )?(?:check)?list(?: (?:for|of) ([^,:]{2,40}?))?(:| with) ?(.+)");
const START_CALLED = rule("(?:start|create|make|begin|set up|add|open)(?: me)?(?: up)? (?:a|an|another)(?: new| empty| blank| fresh)? (?:check)?list (?:called|named|titled) (TITLE)(?:,? (?:with|and (?:add|put)(?: on it)?|containing)[: ](.+))?|(?:a )?new (?:check)?list (?:called|named|titled)?:? ?(TITLE)"), START = rule("(?:(?:start|begin|set up|open)(?: me)?(?: up)? (?:an? |another )(?:new |empty |blank |fresh )?|(?:create|make|add)(?: me)? (?:an? |another )(?:new|empty|blank|fresh) |new )(?:(NAME) )?(?:check)?list(?: for (?!you\\b|me$|us$)([^,:]{2,60}?))?(?: with (.+))?"), START_OWN = /^(?:start|create|make|begin|write)(?: me)? (?:a|my|our|the)(?: new)? (shopping|grocery|to-do) list$/i;
const FOLLOW = /^(?:(?:oh )?(?:and|also|plus)(?: also)?,? (?:add|put|we need|i need|get)|oh and|and|also|plus|add|put|throw in|chuck in)(?: also)?,? (?:some )?(.+?)(?: (?:to|on) (?:it|that|there|the list))?$/i;
const BARE_ON = rule("(.+) (?:on|onto|to|for) (?:PLACE)"), NOT_THING = /^(?:and|also|plus|add|i|i'm|i've|you|we|he|she|they|it|there|here|no|not|never|don't|remove|delete|take|cross|check|tick|mark|scratch|strike|uncheck|get|forget|skip|cancel|change|replace|swap|move|share|send|put|count|has|have|had|any|only|got)\b/i;
// "Do I have anything on my list" asks for the list, not for a thing called anything.
const ANYTHING = /^(?:any|some)(?:thing| ?things?| stuff| items?)(?: (?:else|left|at all|written(?: down)?))?$|^(?:things?|stuff|items?|much)$/i;
const AND_NOW = /^(?:(?:and )?what(?:'s| is)?(?: still)? (?:left|else(?: is)?(?: left)?(?: on (?:there|it|the list|my list))?|on (?:there|it)(?: now)?)|anything (?:else|left)(?: on (?:there|it|the list|my list))?|(?:read|show)(?: me)? (?:it|that)(?: back| again)?(?: to me)?)$/i;
const BUY_THESE = /^(?:make|create|write|start|build)(?: me)? (?:an?|my|the) (?:new )?(?:shopping|grocery) list (?:from|for|out of|with|of) (?:this|these|the|my|the following|following)(?: (?:recipe|ingredients?|things|items|stuff|list))?: ?(.+)$/iu;
const THESE_TO = rule("(?:add|put) (?:the |these |the following )(?:ingredients|items|things|groceries)[:,]? (\\d.+|.+,.+) (?:to|on|onto) (?:PLACE)");
const OWN_KNOWS = /^(?:(?:can you )?(?:make|create|write|start|begin|set up)(?: me| us)? |i (?:need|want) )(?:an? |my |our |the )(?:new )?(?:((?:(?:christmas|birthday|wedding|party|xmas|holiday|baby shower) )?(?:gift|present|guest|invite|invitation|wish)|christmas|birthday) list|list of (?:gifts|presents|guests)|list (?:for|of things to (?:buy|get) (?:at|from)) (?:the )?(hardware store|pharmacy|drug ?store|home depot|costco|walmart|target|ikea|pet store|garden center|butcher|bakery|farmers market))(?: for ((?:my |our |the )?[^:,]{2,40}?))?(?:(?::| with) (.+))?$/iu;
// "Email Ann my shopping list", "text my wife the grocery list", "send my list to ann@example.com".
const WHO = "(?:my|our) (?:wife|husband|mom|mum|mother|dad|father|sister|brother|son|daughter|partner|friend|boss|roommate|girlfriend|boyfriend|neighbou?r|grandma|grandpa)|(?!(?:my|our|the|a|an|that|this|it|me|you|for|from|about|with|in|on|to|by|off|at|of|and|or|everything|all|what|milk)\\b)[\\p{L}\\d][\\p{L}\\d@._'+-]*(?: (?!(?:my|our|the|a|that|this)\\b)\\p{L}[\\p{L}'-]*)?";
const SEND = rule(`(e-?mail|mail|send|text|message|share)(?: (?:me|myself|(${WHO})))? (?:a copy of )?(?:PLACE)(?: (?:to|with) (?:me|myself|(${WHO})))?( (?:by|in an?|as an?|via) e-?mail)?`);
const COPY = rule("(?:copy|share|send|text)(?: me)? (?:PLACE)(?: (?:to|with) .{2,40})?"), ONLY_NAME = rule("(?:PLACE)");
const OTHER_ASK = /^(?:what|how|who|whose|when|where|why|which|is|are|am|was|can|could|would|will|do|does|did|should|tell|show|read|play|open|set|remind|give|find|make|write|turn|start|stop|call me|the weather|then|now|if|that|this|it|a (?:note|reminder|joke|meeting|event|comma|picture|photo|line|column|row|slide|page|chart|file))\b/i;
const LOOSE = /^(?:i|we|i've|we've|i have|we have)(?: just| already| finally| now| also)* (.+)$/i, FINISHED = /^(?:i'm |i am |we're |we are )?(?:all )?(?:done|finished) (?:with )?(.+)$|^(.+?) (?:is|are)(?: all| now| already)* (?:done|finished|bought|sorted|taken care of)$/i, GOT = /^(?:got|bought|picked up|grabbed)(?: the| some| my| our)? (.+)$/i, ERRAND = /^(?:buy|get|pick up|grab|fetch|order|purchase)(?: the| some| my| our| more| new)? /i;

/** NOTE-SAY-1: "add a note: the car needs oil" is for her notes, though oil can be bought. A note pad can too. */
const A_NOTE = /^(?:add|put|make|write)(?: down)? (?:a|another|one more) (?:new |quick )*(?:note|memo)(?! (?:pads?|books?|cards?|paper)\b)\b/i;

/** Said the plain way: "to do list" is "to-do list". */
function plain(content) {
  return flat(String(content ?? "").replace(/[’]/g, "'").replace(/\r?\n+/g, "\n").replace(/:\s*\n\s*/g, ": ").replace(/\n\s*(?:[-*•]\s+)?/g, ", ")).replace(LEAD, "").replace(/[.?!\s]+$/, "").replace(TAIL, "")
    // "Put a shopping list together: caulk, light bulbs", "I need a grocery list: milk and eggs".
    .replace(/^(?:(?:let's |please )*(?:put|get|throw|pull) (?:together )?|(?:i|we) (?:need|want)(?: to (?:make|start))? |(?:let's |please )*(?:build|begin|draw up|write up|put up) )(an?|my|our) ((?:[a-z&'-]+ ){1,3}list)(?: together| going| started| up)?(?=:| with (?!my|the|our|every|all))/i, (all, a, list, at, whole) => `${whole[at + all.length] === ":" ? "make" : "start"} ${a} ${list}`)
    .replace(/\b(my|our|the|an?|new|another) to ?do(s?)\b/gi, "$1 to-do$2").replace(/\bto ?do(?= (?:check)?lists?\b)/gi, "to-do").replace(/\btodo(s?)\b/gi, "to-do$1").replace(/-(?=(?:check)?lists?\b)/gi, " ").replace(/^(what|how)s\b/i, "$1's");
}

/**
 * What a message asks of the lists, or null for everything else.
 * @param {ReturnType<typeof createLists>} book
 * @param {string|null} last the list her last answer was about, so "and eggs" works
 * @param {string[]|null} named the things that answer named, so "take it off" works; null when nobody knows
 */
export function parseListRequest(content, book = createLists(), last = null, now = new Date(), named = null) {
  if (String(content ?? "").length > 2000) return null;
  // "3 to 4 onions": the "to" in it does not begin the name of a list.
  if (/^(?:please )?(?:add|put|we need|i need|buy|get)\b/i.test(content)) content = String(content).replace(/(?<!\bfrom )\b(\d{1,3}|two|three|four|five|six|seven|eight|nine) (?:to|or) (\d{1,3}|three|four|five|six|seven|eight|nine|ten) (?=(?!(?:am|pm|on|to|for)\b)\p{L})/giu, (all, low, high) => `${SMALL[low.toLowerCase()] ?? low}-${SMALL[high.toLowerCase()] ?? high} `);
  // "Put the glue on my shopping list instead": it goes from one list to the other.
  const other = /^(?:put|add) (.{2,80}?) (?:on|in|to|onto) ((?:my|the|our) .{2,40}? list) instead[.! ]*$/i.exec(content), swap = other && parseListRequest(`move ${other[1]} to ${other[2]}`, book, last, now, named); if (swap?.ids?.length) return swap;
  // "Add dinner to my calendar saturday at 6", right under a list, names another place.
  if (/^(?:please )?(?:add|put|write|save)\b.*\b(?:to|on|in|into) (?:my|the|our) (?:calendar|bills|subscriptions|expenses|notes|memory|journal|diary|habits|reminders|routines|resume|invoice|family tree|flash ?cards|budget|scoreboard|wheel)\b(?!.*\blist\b)/i.test(content)) return null;
  // A guest list holds people: "who is on it", "how many guests are on my list".
  const text = plain(content).replace(/^who(?:'s| is| are)(?: all)? (?=(?:on|in) (?:it\b|(?:my|the|our) .*list\b))/i, "what's ").replace(/^how many (?:people|guests|names|friends) (?=are (?:on|in) )/i, "how many "); if (!text || asksDevices(text) || A_NOTE.test(text) && !/ lists?$/i.test(text)) return null;
  const several = /^((?:add|put) .+? (?:to|on) (?:my|our|the) (?:[\p{L}\p{N}&'-]+ ){0,4}?list),? (?:and|also|plus)(?: (?:add|put))? (.+ (?:to|on) (?:my|our|the) (?:[\p{L}\p{N}&'-]+ ){0,4}?list)$/iu.exec(text);
  if (several) { const asks = [several[1], `add ${several[2]}`].map(each => parseListRequest(each, book, last, now, named)); return asks.every(ask => ask?.do === "add") ? { do: "several", asks } : null; }

  /** The list meant by the four groups of PLACE: { list }, { fresh } for one that isn't there yet, or null. */
  const place = ([whose, name, short, it], start = false) => {
    if (it || /^(?:that|this)$/i.test(whose ?? "") && !name) return last ? { list: last } : null;
    // "Add rice to list": said in a hurry, so only for what is surely shopping.
    const said = short ?? name; if (!said) return !whose && start ? { list: last, any: true, sure: true } : whose && !/^an?$/i.test(whose) ? { list: last, any: true } : null;
    const list = book.find(said); if (list) return { list };
    return NOT_OURS.test(said) || /^(?:an?|that|this)$/i.test(whose ?? "") || !whose ? null : /^(?:my|our)$/i.test(whose) || start ? { fresh: capital(said) } : null;
  };
  // "Add a step for sugar" is about the recipe or the drawing she just made, not about the shop.
  const A_PART = /^(?:(?:a|an|the|one|one more) )?(?:(?:new|extra|another|second|third|last) )?(?:step|slide|column|row|page|sentence|paragraph|picture|photo|title|heading|section|chapter|verse|scene|branch|question|line)s? (?:for|about|on|with|of|called|named|that|after|before|between|under)\b/i;
  const shopOf = items => items.every(item => (isGrocery(item) || isGrocery(noAmount(item))) && !A_PART.test(item));
  // "Paper towels, dish soap and a flashlight": one short word she does not know makes it no to-do list.
  const mostlyShop = items => { const odd = items.filter(item => !shopOf([item])); return !odd.length || items.length > 2 && odd.length * 3 <= items.length && odd.every(item => noAmount(item).split(" ").length < 3 && !CHORE.test(item) && !/\b(?:laundry|dishes|homework|trash|garbage|recycling|bills?|taxes|cleaning|ironing|gym|dentist|doctor|rent|car|dog|cat|kids?|mom|mum|dad)$/i.test(item)); };
  /** Things for a list; without a name, what they are tells which one. */
  const put = (words, where, more = {}) => {
    if (!where) return null;
    // "Milk from the store" is milk.
    const bare = words.replace(/ (?:from|at) the (?:store|shop|supermarket|market|grocery store)$/i, ""); if (bare !== words && shopOf(splitItems(bare, true))) words = bare;
    const list = where.list ?? (where.fresh ? null : mostlyShop(splitItems(words, true)) ? SHOPPING : TODO), items = splitItems(words, list === SHOPPING || !!where.fresh || list !== TODO && !CHORE.test(words)).slice(0, LIST_LIMITS.atOnce);
    // "Add 2 and 2" is a sum.
    return items.length && (!where.sure || shopOf(items)) && items.every(item => /\p{L}/u.test(item)) ? { do: "add", ...(list ? { list } : { fresh: where.fresh }), items, ...more } : null;
  };
  // "Remind me by ..." on a to-do: a clock time is also a reminder.
  const withClock = ask => {
    if (ask?.do !== "add" || ask.list !== TODO || ask.items.length !== 1) return ask;
    const set = parseReminderCommand(`remind me to ${ask.items[0].replace(/^to /i, "")}`, now); return set?.due && (parseClock(clockIn(set.phrase)) || /\b(?:minute|min|hour|hr)s?\b/i.test(set.phrase)) ? { ...ask, items: [set.text], remind: { text: set.text, due: set.due, phrase: set.phrase } } : ask;
  };
  let m;
  // "Remove milk from my shopping list" is about the milk, not about a list called "milk from my shopping".
  const off = REMOVE.exec(text), one = !!off && !ALL.test(off[1]);
  if (/^(?:what(?:'s| is| do i have)|what (?:else )?do (?:i|we) need|show me|read(?: me)?|tell me what(?:'s| is)) (?:on |everything on )?(?:all (?:of )?(?:my|our|the)|(?:my|our)|both(?: my| our)?) lists$/i.test(text) && /\bon\b|^read|all|both/i.test(text) && book.names().some(l => l.left)) return { do: "every" };
  if (NAMES.test(text) || /^(?:my |our |the )?lists$/i.test(text)) return { do: "names", open: /^(?:show|open|see)/i.test(text) };
  // "Take it off" is the thing she just named, "undo" the last change.
  const those = last && named ? named.filter(id => book.things(last).some(i => i.id === id)) : [], calledIt = words => IT.test(words) ? book.things(last ?? TODO).find(i => those.includes(i.id))?.text ?? "" : words;
  // SAID-RIGHT-1: "3 more apples" beside 6 of them makes 9, "take 2 off the eggs" leaves the rest.
  const shelf = (last && last !== TODO && !/\b(?:shopping|grocery|groceries)\b/i.test(text) ? last : SHOPPING), step = each => { const rows = book.open(shelf), one = rows.filter(i => those.includes(i.id)), got = (shelf === last || / list$| more\b/i.test(each)) && countChange(each, rows, shelf === last && one.length === 1 ? one[0] : null); return !got ? null : got.none ? { do: "remove", list: shelf, ids: [got.id], lost: [], unsure: [] } : { do: "change", list: shelf, id: got.id, text: got.text }; };
  if (/\b(?:more|another|less|fewer|off|of|from|double|triple|halve|half|twice|times)\b/i.test(text)) {
    const parts = splitItems(text, true); if (parts.length > 1 && parts.every(part => / more /i.test(part))) { const end = / (?:to|on) (?:my|the|our) (?:\S+ )?list$/i.exec(text)?.[0] ?? "", asks = parts.map((part, at) => step(at === parts.length - 1 ? part : `${part}${end}`)); if (asks.every(Boolean)) return { do: "several", asks }; }
    const got = step(text); if (got) return got;
  }
  if (last && named && takesIt(text)) return those.length ? { do: "remove", list: last, ids: those, lost: [], unsure: [] } : { do: "which", list: last, like: "take", off: true };
  if (last && (REMOVE_IT.test(text) || undoes(content)) && (book.canUndo || named && undoes(content))) return { do: "undo", ...(book.canUndo ? {} : { list: last }) };
  // "Make a shopping list from this recipe: 2 eggs, 200 g flour", "add the ingredients 2 eggs, 1 cup milk to my list": they stand right there.
  if ((m = BUY_THESE.exec(text)) && /,|\d/.test(m[1])) return put(m[1], { list: SHOPPING });
  if ((m = THESE_TO.exec(text)) && /,/.test(m[1])) { const where = place(m.slice(2, 6)); if (where) return put(m[1], where.list && where.list !== TODO ? where : { list: SHOPPING }); }
  // What goes on a guest list or a gift list only its owner knows, so nothing is made up for it.
  if (m = OWN_KNOWS.exec(text)) { const [, said = "", shop = "", about = "", given = ""] = m, kind = said || /\blist of (gifts|presents|guests)\b/i.exec(text)?.[1] || "", name = shop ? capital(shop) : (about ? `${capital(kind).replace(/wish$/i, "wishes").replace(/(gift|present|guest|invite|invitation)$/i, "$1s")} for ${about}` : kind).replace(/\b(?:christmas|xmas)\b/gi, "Christmas").slice(0, LIST_LIMITS.name).trim(), had = book.find(name); return had && !given ? { do: "ready", list: had } : { do: "start", name, items: given ? splitItems(given, true) : [] }; }
  // LIST-GIVEN-1: "make a to-do list: call the bank, mow the lawn". What is on it was said, so nothing is left for her model to make up.
  if (m = GIVEN.exec(text)) { const [, name = "", about = "", colon, said] = m, items = splitItems(said, true), own = /^(?:shopping|grocery|groceries)$/i.test(name) ? SHOPPING : /^(?:to-?do|to do|task)s?$/i.test(name) && (!about || /^(?:today|tonight|tomorrow|this (?:week|weekend|morning|afternoon)|the (?:day|week|weekend))$/i.test(about)) ? TODO : null;
    if (items.length && (colon === ":" && (own || /[,;]/.test(said) && items.length > 1 && items.every(one => one.split(" ").length < 7) && !/\b(?:each|every|include|sentences?|words|per|only|short|details?|table|bullets?|no more|at least|at most)\b/i.test(said)) || items.length > 1 && (own === SHOPPING ? shopOf(items) : own === TODO || !own && items.every(one => one.split(" ").length < 4) && (/^(?:guest|invite|invitation|chore|errand|gift)s?$/i.test(name) || items.every(one => isFirstName(one.split(" ")[0])) || colon !== ":" && ownThings(name, about, items, text))))) return own ? { do: "add", list: own, items } : { do: "start", name: about ? nameFor(`a ${name ? `${name} ` : ""}list for ${about}`) : name, items }; }
  if ((m = START_CALLED.exec(text)) && m[2] && / with $/i.test(text.slice(0, -m[2].length))) {
    const [who, ...more] = m[2].split(/,? and (?:add|put) (?:on it:? )?/i);
    if (COMPANY.test(who) || GOING.test(m[1]) && /^\p{Lu}[\p{L}'-]+(?: and \p{Lu}[\p{L}'-]+)?$/u.test(who) && !isGrocery(who)) return { do: "start", name: `${m[1]} with ${who}`, items: more.flatMap(each => splitItems(each, true)) };
  }
  if (m) return { do: "start", name: m[1] ?? m[3], items: m[2] ? splitItems(m[2], true) : [] };
  if (START_OWN.test(text)) return { do: "ready", list: book.find(START_OWN.exec(text)[1]) };
  if (m = START.exec(text)) return m[1] && NOT_OURS.test(m[1]) ? null : { do: "start", name: m[2] ? nameFor(`a ${m[1] ? `${m[1]} ` : ""}list for ${m[1] ? m[2].replace(/^(?:(?:my|our|the|a) )?(?:trip|vacation|holiday|visit) to /i, "") : m[2]}`) : m[1] ?? "", items: m[3] ? splitItems(m[3], true) : [] };
  // "Plan dinners for the week and put what I need on my shopping list."
  if (m = AND_PUT.exec(text)) {
    const where = place(m.slice(4, 8), true), inner = parseListRequest(m[1], book, last, now, named), to = where && (where.list ? { list: where.list } : where.fresh ? { name: where.fresh } : { list: SHOPPING });
    if (to && !m[2] && (inner?.do === "add" || /^(?:i|we) (?:really |also |still )*(?:need|want)\b/i.test(m[1]))) return put(inner?.do === "add" ? inner.items.join(", ") : m[1].replace(/^(?:i|we) (?:really |also |still )*(?:need|want)(?: to (?:buy|get))? /i, ""), to.list ? to : { fresh: to.name });
    if (to && !FOR_APP.test(m[1]) && (m[2] || FOR_HER.test(m[1]))) return { do: "take", which: "asked", ask: m[1], ...to };
  }
  if ((m = AND_KEEP.exec(text)) && FOR_HER.test(m[1]) && (/\blist\b/i.test(m[1]) || m[2] || m[3])) return { do: "take", which: "asked", ask: m[1], name: m[3] ?? m[2] ?? "" };
  if (m = FROM_PAPER.exec(text)) { const where = place(m.slice(2, 6), true); if (where) return { do: "take", which: "asked", from: m[1].toLowerCase(), ...(/^\S+(?: down)?(?: (?:only|just|all|of|the|those|these))* food\b/i.test(text) ? { food: true } : {}), ...(where.list ? { list: where.list } : where.fresh ? { name: where.fresh } : { list: SHOPPING }) }; }
  if (m = KEEP.exec(text)) return { do: "take", which: whichOf(m[1]), name: m[3] ?? m[2] ?? "", ...(/^(?:save|keep|store)/i.test(text) ? {} : { soft: true }) };
  if (KEEP_AS.test(text)) return { do: "take", which: "all", name: "", soft: true };
  if (KEEP_IT.test(text)) return { do: "take", which: "all", name: "" };
  const needs = PUT_NEEDS.exec(text), to = needs && place(needs.slice(3, 7), true);
  // "Groceries" and "stuff for school" are things to do as well.
  if ((m = to?.list === TODO && !/ (?:i|we|you)(?:'ll|'d)? /i.test(needs[1]) ? null : needs) || (m = TAKE.exec(text))) {
    const whole = m !== needs && named && listNext(content, text, { book, last, those }); if (whole) return whole;
    const where = m === needs ? to : place(m.slice(2, 6), true), which = m === needs ? "ingredients" : whichOf(m[1]);
    return where && { do: "take", which, ...(m === needs && m[2] ? { about: m[2] } : {}), ...(where.list ? { list: where.list } : where.fresh ? { name: where.fresh } : { list: which !== "all" ? SHOPPING : null, name: "" }) };
  }
  if ((m = LIST_FOR.exec(text)) && (!/^an?$/i.test(m[1]) || THAT.test(m[2]))) return { do: "take", which: "ingredients", about: m[2], list: SHOPPING };
  if (m = CLEAR_DONE.exec(text)) { const named = m.slice(1, 5).some(Boolean), where = named ? place(m.slice(1, 5)) : { list: last }; return where?.list ? { do: "clear", list: where.list, only: "done" } : named && !where ? null : { do: "clear", list: null, only: "done" }; }
  if (!one && (m = CLEAR.exec(text))) { const where = place([0, 1, 2, 3].map(at => m[1 + at] ?? m[5 + at] ?? m[9 + at])); return where && { do: "clear", list: where.list ?? null, ...(where.fresh && { missing: where.fresh }) }; }
  if (m = RENAME.exec(text)) { const list = book.find(m[1]); return list ? { do: "rename", list, name: m[2] } : null; }
  if (last && /^\S+(?: of| away| out)? (?:the|this|that) (?:whole |entire )?list$/i.test(text)) { const gone = listNext(content, text, { book, last }); if (gone?.do === "drop") return gone; }
  if (!one && (m = DROP.exec(text))) { const name = m[1] ?? m[2], list = book.find(name); return list ? { do: "drop", list } : NOT_OURS.test(name) || !/^\S+ (?:my|our) /i.test(text) ? null : { do: "drop", missing: capital(name) }; }

  const lists = book.names().map(l => l.id);
  /** The things on a list that the words name. */
  const pick = (words, list, done = false) => {
    const pool = (list ? [list] : [last, ...lists].filter(Boolean)).map(each => book.things(each).filter(i => !!i.done === done)), found = [], missing = [], unsure = [];
    const nth = NTH.exec(words); if (nth && (list ?? last)) { const rows = book.walk(list ?? last, pool[0]), row = /^last/i.test(nth[1]) ? rows.at(-1) : rows[(ORDER[nth[1].toLowerCase()] ?? parseInt(nth[1], 10)) - 1]; return { ids: row ? [row.id] : [], missing: row ? [] : [words], unsure }; }
    if (those.length && IT.test(words)) return { ids: pool.flat().filter(i => those.includes(i.id)).map(i => i.id), missing: [], unsure };
    if (ALL.test(words)) return { ids: (list ?? last) ? pool[0].map(i => i.id) : [], missing, unsure };
    for (const word of splitItems(words, true)) {
      let hits = []; for (const held of pool) if ((hits = matching(held, word)).length) break;
      if (hits.length === 1) found.push(hits[0].id); else if (hits.length) unsure.push([word, hits.map(i => i.text), hits.map(i => i.id)]); else missing.push(word);
    }
    // "Clean and vacuum the car" is one thing after all.
    if (missing.length) for (const held of pool) { const whole = held.filter(i => sameThing(i.text, words)); if (whole.length) return { ids: [whole[0].id], missing: [], unsure: [] }; }
    return { ids: found, missing, unsure };
  };
  /** LISTS-6: a thing to another place on its own list, or null. */
  const toItsPlace = () => {
    let hit, spot = null, groups, other = "";
    if (hit = TO_END.exec(text)) { spot = { end: /^(?:top|front|start|beg)/i.test(hit[2]) ? "first" : "last" }; groups = hit.slice(3, 7); }
    else if (hit = AS_END.exec(text)) { spot = { end: hit[2].toLowerCase() }; groups = hit.slice(3, 7); }
    else if (hit = ONE_STEP.exec(text)) { spot = { step: /^up$/i.test(hit[2]) ? -1 : 1 }; groups = hit.slice(3, 7); }
    else if (hit = BESIDE.exec(text)) { spot = { side: /^(?:before|above|over|ahead|in front)/i.test(hit[2]) ? "before" : "after" }; other = hit[3].replace(/^(?:the|my) (?=\S)/i, ""); groups = hit.slice(4, 8); }
    else if ((hit = BY_NAME.exec(text)) && (/^alphabet/i.test(text) || /(?:alphabetical(?:ly)?|by name|a(?: to |-)z|abc order)(?: order)?$/i.test(text))) { const where = place(hit.slice(1, 5)); return where && !where.fresh ? { do: "place", list: where.list ?? last ?? TODO, ids: [], spot: { sort: true }, lost: [], unsure: [] } : null; }
    else return null;
    const named = groups.some(Boolean), where = named ? place(groups) : null; if (named && !where?.list && !where?.any) return null;
    const list = where?.list ?? null, words = hit[1].replace(/^(?:the|my) (?=\S)/i, "");
    // "It" is what was put on that list last.
    const newest = !those.length && /^(?:it|that|this|that one|this one)$/i.test(words) && (list ?? last) ? book.open(list ?? last).reduce((a, b) => !a || b.at > a.at ? b : a, null) : null;
    const got = newest ? { ids: [newest.id], missing: [], unsure: [] } : pick(words, list);
    // "Move the meeting after lunch" is a list's only when the lists say exactly that.
    const same = row => [words, ...splitItems(words, true), other].some(each => each && (sameThing(row.text, each) || sameThing(noAmount(row.text), each)));
    if (!named && !last && !got.ids.every(id => same(lists.flatMap(each => book.things(each)).find(i => i.id === id)))) return null;
    const from = got.ids.length ? book.names().find(l => book.things(l.id).some(i => i.id === got.ids[0])).id : null;
    if (other) { const beside = from && matching(book.open(from).filter(i => !got.ids.includes(i.id)), other); if (!beside?.length || got.missing.length) return null; const row = book.walk(from, beside).at(spot.side === "before" ? 0 : -1); return { do: "place", list: from, ids: got.ids, spot: { [spot.side]: row.id }, lost: [], unsure: got.unsure }; }
    // "Add call Sam to the top of my to-do list" writes it first.
    if (named && !got.ids.length && !got.unsure.length && /^(?:add|put|stick)/i.test(text) && spot.end) { const ask = put(words, where); return ask?.do === "add" ? { ...ask, spot } : null; }
    return got.missing.length || !got.ids.length && !got.unsure.length ? named && !spot.step ? { do: "place", list, ids: got.ids, spot, lost: got.missing, unsure: got.unsure } : null : { do: "place", list: from ?? list, ids: got.ids, spot, lost: [], unsure: got.unsure };
  };
  const moved = toItsPlace(); if (moved) return moved;
  // LIST-MEND-1: crossed off too early, which list, and from one list to another.
  const mended = listMend(text, { book, last, those, pick }); if (mended) return mended;

  // Before "add ... to my list tomorrow at 5" is read as anything else.
  if (m = ADD.exec(text)) return withClock(put(m[1], place(m.slice(2, 6), true)));
  if (m = /^((?:add|put) .+ (?:to|on) (?:my|our|the) (?:[\p{L}\p{N}&'-]+ ){0,4}?list),? (.{2,60})$/iu.exec(text)) {
    const ask = parseListRequest(m[1], book, last, now, named), rest = m[2].replace(/^(?:and|also|plus) /i, "");
    if (ask?.do === "add" && rest !== m[2] && splitItems(rest, true).every(isGrocery)) return { ...ask, items: [...ask.items, ...splitItems(rest, true)] };
    if (ask?.do === "add" && ask.items.length === 1 && rest === m[2]) { const timed = withClock({ ...ask, items: [`${ask.items[0]} ${rest.replace(/^for (?=\S)/i, "")}`] }); if (timed.remind) return timed; if (/^(?:by|for|on|before|next|this|tomorrow|today|tonight)\b/i.test(rest)) return { ...ask, items: [`${ask.items[0]} ${rest}`] }; }
    return null;
  }
  if (m = ADD_TO.exec(text)) return withClock(put(m[5], place(m.slice(1, 5), true)));
  if (m = ADD_LIST.exec(text)) { const list = book.find(m[1]); if (list) return withClock(put(m[2], { list })); }
  if (m = ADD_TASK.exec(text)) return withClock(put(m[1] ?? m[2], { list: TODO }));
  if ((m = OUT_OF.exec(text) ?? TO_BUY.exec(text) ?? WE_NEED.exec(text)) && !NOT_THE_THING.test(m[1] ?? m[2]) && shopOf(splitItems(m[1] ?? m[2], true))) return put(m[1] ?? m[2], { list: SHOPPING });

  if (READ_BUY.test(text)) return { do: "read", list: SHOPPING };
  if (READ_TODO.test(text)) return { do: "read", list: TODO };
  if (m = READ.exec(text)) { const where = place(m.slice(1, 5)); return where && { do: "read", list: where.list ?? null, ...(where.fresh && { missing: where.fresh }), ...(/ (?:out loud|aloud)$/i.test(text) && { loud: true }) }; }
  if (m = OPEN.exec(text)) { const where = place(m.slice(1, 5)); return where && { do: "read", open: true, list: where.list ?? null, ...(where.fresh && { missing: where.fresh }) }; }
  if (m = HAS.exec(text)) { const where = place(m.slice(2, 6)); m[1] = calledIt(m[1]); if (!m[1]) return null; return where && !where.fresh ? ANYTHING.test(m[1]) ? { do: "read", list: where.list ?? null } : { do: "has", list: where.list ?? (isGrocery(m[1]) ? SHOPPING : null), item: m[1] } : null; }
  if ((m = NEED_ANY.exec(text)) && ANYTHING.test(m[1].replace(/ (?:at|from) (?:the )?(?:shops?|stores?|supermarket|market|grocery store)$/i, ""))) return { do: "read", list: SHOPPING };
  if (m && isGrocery(m[1]) && !/^sun ?(?:screen|block|cream)\b/i.test(m[1])) return { do: "has", list: SHOPPING, item: m[1] };

  const cross = (words, groups, verb, done = false) => {
    const named = groups.some(Boolean), where = named ? place(groups) : { list: last }; if (!where || /^(?:me|us|him|her|you)$/i.test(words)) return null;
    if (where.fresh) return { do: verb, missing: where.fresh, ids: [] };
    const got = pick(words, where.list, done); return named || last && !OTHER_ASK.test(words) && got.ids.length + got.unsure.length || got.ids.length && !got.missing.length && !got.unsure.length ? { do: verb, list: where.list ?? null, ids: got.ids, lost: got.missing, unsure: got.unsure } : null;
  };
  if (m = MARK.exec(text)) return cross(m[1], m.slice(2, 6), "done");
  if (m = DONE.exec(text)) return cross(m[1], m.slice(2, 6), "done");
  if (m = UNDONE.exec(text)) {
    const got = cross(m[1], m.slice(2, 6), "undone", true); if (got) return got;
    // It never was crossed off: she says that it is there.
    const there = book.names().find(list => pick(m[1], list.id).ids.length === 1); return there ? { do: "has", list: there.id, item: m[1] } : null;
  }
  if (m = REMOVE.exec(text)) return ALL.test(m[1]) ? null : cross(m[1], m.slice(2, 6), "remove");
  // Right after a list: "take the cod off", "no cod", "make that 2 chickens", "change milk to oat milk".
  if (last && (m = OFF.exec(text)) && !ALL.test(m[1] ?? m[2])) { const got = pick(m[1] ?? m[2], last); if (got.ids.length && !got.missing.length) return { do: "remove", list: last, ids: got.ids, lost: [], unsure: got.unsure }; }
  if (m = CHANGE.exec(text)) {
    const how = m[1] ?? m[2] ?? m[3], old = m[4] ?? m[7], words = how ?? m[5] ?? m[6], where = m.slice(8, 12).some(Boolean) ? place(m.slice(8, 12)) : { list: last }, held = !where?.list ? [] : how ? book.open(where.list).filter(i => sameThing(noAmount(i.text), noAmount(words))) : IT.test(old) && those.length ? book.open(where.list).filter(i => those.includes(i.id)) : matching(book.open(where.list), old);
    if (held.length === 1) return { do: "change", list: where.list, id: held[0].id, text: withAmount(words, held[0].text) || words };
    if (last && named && IT.test(old ?? "")) return { do: "which", list: last, ids: those, like: `to ${words}` };
    // Not on it: better said than answered by her model, which would claim it was changed.
    if (last === SHOPPING && named && !held.length && isGrocery(words) && (how || isGrocery(old))) return how ? put(words, { list: SHOPPING }) : { do: "lost", list: SHOPPING, lost: [old] };
  }
  if (m = MOVE.exec(text)) { const where = place(m.slice(2, 6), true), got = pick(m[1], null); if ((where?.list || where?.fresh) && (got.ids.length || m[3])) return { do: "move", ids: got.ids, lost: got.missing, unsure: got.unsure, ...(where.list ? { list: where.list } : { fresh: where.fresh }) }; }
  if (last && AND_NOW.test(text)) return { do: "read", list: last };
  if (m = SEND.exec(text)) { const where = place(m.slice(3, 7)), to = m[2] ?? m[7] ?? (/mail (?:me|myself)\b| to (?:me|myself)$/i.test(text) ? "me" : ""); return where?.list || where?.any ? { do: "read", open: true, copy: true, list: where.list ?? null, ...((/mail/i.test(m[1]) || m[8] || to.includes("@")) && { mail: true }), ...(to && { to }) } : null; }
  if (m = COPY.exec(text)) { const where = place(m.slice(1, 5)); return where?.list || where?.any ? { do: "read", open: true, copy: true, list: where.list ?? null } : null; }
  // Only its name: "shopping list".
  if ((m = ONLY_NAME.exec(text)) && (m[2] || m[3]) && !/^(?:an?|that|this)$/i.test(m[1] ?? "")) { const list = book.find(m[2] ?? m[3]); if (list) return { do: "read", list }; }
  if (m = NOT_NEEDED.exec(text)) { const got = pick(m[1], SHOPPING); return got.ids.length && !got.missing.length ? { do: "remove", list: SHOPPING, ids: got.ids, lost: [], unsure: got.unsure } : null; }

  // LIST-CHORE-1: "I weeded the garden", "did I water the garden" and "what's left in the garden", with a list for the garden.
  const root = word => word.toLowerCase().replace(/^swept$/, "sweep").replace(/(?<=.{3})(?:ed|ing|e)$/, ""), whose = words => { const end = words.toLowerCase().replace(/^(?:the|my|our) /, ""), hits = book.names().filter(l => new RegExp(`(?:^| )${end.replace(/[^\p{L}\p{N} ]/gu, "")}$`, "i").test(l.name)); return hits.length === 1 ? hits[0].id : null; };
  if ((m = /^(?:so )?(?:what(?:'s| is)|what do i have|is anything|anything) (?:left|still)(?: to do)? (?:in|for|on|with) ((?:the |my |our )?[\p{L}]{3,20}(?: [\p{L}]{3,20})?)$|^(?:did|have) (?:i|we) (?:finish|finished|done|do) (?:everything |all )?(?:on |in |for |with )?((?:the |my |our )?[\p{L}]{3,20})(?: list)?$/iu.exec(text)) && whose(m[1] ?? m[2])) return { do: "read", list: whose(m[1] ?? m[2]) };
  if ((m = /^(?:i|we)(?:'ve| have)?(?: just| already| finally)* (\p{L}{3,15}(?:ed|ept|ut)) ((?:the |my |our )?[\p{L}]{3,20})$|^(?:did|have) (?:i|we) (?:already )?(\p{L}{3,15}) ((?:the |my |our )?[\p{L}]{3,20})(?: already| yet)?$/iu.exec(text))) {
    const list = whose(m[2] ?? m[4]), item = list && book.things(list).filter(i => root(i.text) === root(m[1] ?? m[3])); if (item?.length === 1) { if (m[3]) return { do: "has", list, item: item[0].text, packed: true }; if (!item[0].done) return { do: "done", list, ids: [item[0].id], lost: [], unsure: [] }; }
  }
  // "What am I getting Tom": "bike for Tom" on one of the lists.
  if ((m = /^what (?:am|are|did) (?:i|we) (?:getting|get|buying|buy|giving|give)(?: for)? (?:my )?(\p{L}[\p{L}'-]{1,20})(?: for (?:christmas|(?:his|her|their) birthday))?$/iu.exec(text))) { const ends = new RegExp(` for (?:my )?${m[1]}$`, "i"), on = book.names().find(l => book.things(l.id).some(i => ends.test(i.text))); if (on) return { do: "gifts", list: on.id, who: m[1] }; }
  // LIST-PACKED-1: "I packed the towels" and "what do I still need to pack" are about the packing list.
  const packing = /\bpack/i.test(text) ? last && /pack|trip|travel|vacation|suitcase/i.test(book.names().find(l => l.id === last)?.name ?? "") ? last : book.names().filter(l => /\bpack/i.test(l.name)).at(-1)?.id : null;
  if (packing) {
    if (/^(?:so |and |ok |okay )*what(?:'s| is| else| do| have| haven't| still| should| am)* ?(?:(?:i|we|to|left|still|else|need|have|not|yet|there) )*(?:to )?(?:pack(?:ed)?|be packed)(?: yet| still| left)?$/i.test(text)) return { do: "read", list: packing };
    const asked = /^(?:did|have|has) (?:i|we) (?:already )?pack(?:ed)? (?:the |my |our |any |some |an? )?(.+?)(?: already| yet)?$/i.exec(text), held = asked && !/\b(?:list|bags?|suitcases?|everything|enough)$/i.test(asked[1]) && pick(asked[1], packing); if (held) return { do: "has", list: packing, item: asked[1], packed: true };
    const packed = /^(?:i|we)(?:'ve| have)?(?: just| already| finally| now| also)* packed (.+?)(?: already| too| now)?$/i.exec(text) ?? /^(.+?) (?:is|are)(?: all| now| already)* packed(?: now| already)?$/i.exec(text), got = packed && pick(packed[1], packing); if (got?.ids.length || got?.unsure.length) return { do: "done", list: packing, ids: got.ids, lost: got.missing, unsure: got.unsure };
  }

  // Told in passing: only when it is exactly what a list says.
  const said = LOOSE.exec(text)?.[1] ?? text, over = FINISHED.exec(text), bought = GOT.exec(said);
  const exact = (words, only, bare = text => text) => { const names = splitItems(words, true), ids = [names.length > 1 && /[,;]/.test(words) ? names.join(" and ") : words, ...names].map(each => (only ? [only] : lists).flatMap(list => book.open(list)).find(i => sameThing(i.text, each) || sameThing(bare(i.text), each) || i.list === SHOPPING && sameThing(noAmount(i.text), noAmount(each)))?.id); return ids[0] ? [ids[0]] : names.length && ids.slice(1).every(Boolean) ? ids.slice(1) : null; };
  const ids = over ? exact(over[1] ?? over[2]) : bought ? exact(bought[1], SHOPPING) ?? exact(bought[1], null, text => text.replace(ERRAND, "")) ?? (said !== text ? exact(said) : null) : said !== text ? exact(said) : null;
  // LISTS-DID-1: "I fixed the faucet" is "Fix the dripping faucet in the upstairs bathroom", when there is one thing that begins so, holds every word and says no more
  // than what it is and where. "I emailed Sam" is not yet "Email Sam about the trip".
  if (!ids && !bought && said !== text && isPast(said.split(" ")[0])) {
    const own = stems(said.replace(/,? (?:just now|today|yesterday|already|this (?:morning|afternoon|evening)|last night|earlier)$/i, "")), fits = own.length < 2 ? [] : lists.filter(list => list !== SHOPPING).flatMap(list => book.open(list)).filter(i => { const its = stems(i.text); const [what, where = ""] = i.text.split(/ (?=(?:in|at|on|from|near|under|behind|outside) )/i), head = stems(what); return its[0] === own[0] && own.every(each => its.includes(each)) && !/ (?:about|for|with|to|and|or|before|after|until|by|if|when) /i.test(` ${i.text} `) && (own.includes(head.at(-1)) || where && own.includes(its.at(-1))); });
    if (fits.length === 1) return { do: "done", list: null, ids: [fits[0].id], lost: [], unsure: [] };
  }
  // "I'm done with the lawn", with one thing about the lawn on the list just talked of.
  if (!ids && last && over) { const got = pick(over[1] ?? over[2], null); if (got.ids.length === 1 && !got.missing.length && !got.unsure.length) return { do: "done", list: last, ids: got.ids, lost: [], unsure: [] }; }
  if (ids && !/^(?:i|we) (?:need|want|have|must|should|will)\b/i.test(text)) return { do: "done", list: null, ids, lost: [], unsure: [] };

  // "Put the kettle on" is not about a list.
  if (last && named && (m = FOLLOW.exec(text)) && IT.test(m[1])) return { do: "which", list: last, like: "add" };
  if (last && (m = FOLLOW.exec(text)) && !OTHER_ASK.test(m[1]) && !/^put .+ (?:on|off|out|away|down|up|back)$/i.test(text)) { const items = splitItems(m[1], true); if (/^(?:add|put|also add|and add)\b/i.test(text) || shopOf(items)) return withClock(put(m[1], { list: last === TODO && shopOf(items) && !ERRAND.test(m[1]) && !/ (?:to|on) (?:it|that|there|the list)$/i.test(text) ? SHOPPING : last })); }
  // "Rice and beans on my shopping list" has no verb at all.
  if ((m = BARE_ON.exec(text)) && !OTHER_ASK.test(m[1]) && !NOT_THING.test(m[1]) && shopOf(splitItems(m[1], true))) { const where = place(m.slice(2, 6)); if (where?.list === SHOPPING) return put(m[1], where); }
  if (m = /^add (.+)$/i.exec(text)) { const items = splitItems(m[1], true); if (shopOf(items)) return put(m[1], { list: SHOPPING }); }
  const next = listNext(content, text, { book, last, those }); if (next) return next;
  // LIST-TALK-1: everything else people say about a list.
  return listTalk(content, text, { book, last, those, now, known: named !== null, calledIt, put, pick, parse: words => parseListRequest(words, book, last, now) });
}
/**
 * Everything a message can ask of the lists, with her last answer in mind.
 * @param {object} [said] her last message: what list it was about, what it named and what it asked
 * @param {(text: string) => unknown} [taken] true for an order to another part of the app, which is no thing for a list
 */
export function parseListAsk(content, said = null, book = createLists(), { now = new Date(), taken = () => false } = {}) {
  const last = said?.source === "list" && said.list && book.nameOf(said.list) ? said.list : null, asking = said?.asking;
  const plainly = () => { const got = parseListRequest(content, book, last, now, last ? said.named ?? null : null); return got?.loose && taken(content) ? null : got; };
  if (asking?.offer !== "fill") return answerWhich(content, asking, book) ?? plainly();
  // While a list is being filled, everything she already understands comes first.
  const all = thatIsAll(plain(content), asking), known = all ?? plainly();
  return known?.do === "add" && known.list === asking.list ? { ...known, filling: true } : known ?? (taken(content) ? null : answerWhich(content, asking, book));
}
/**
 * "The oat milk", right after she asked "Which one is “milk”: 4 cups milk, or
 * Oat milk?". `asking` is what she could not tell apart: { do, list, ids }.
 */
export function answerWhich(content, asking, book) {
  if (!asking || String(content ?? "").length > 80) return null;
  // "Yes" after "Shall I put it there?", and the name after "What shall I call it?".
  if (asking.offer) return answerOffer(plain(content), asking, words => parseListRequest(words, book));
  const words = plain(content).replace(/^(?:(?:i (?:mean|meant)|it's|it is|that's|make it) )+/i, "").replace(/^(?:(?:remove|delete|take|drop|cross|check|tick|scratch|move)(?: off)?|just) (?=\S)/i, "").replace(/ off$/i, "").replace(/^(?:the|my) (?=\S)/i, ""), left = asking.ids.map(id => book.names().flatMap(l => book.things(l.id)).find(i => i.id === id)).filter(Boolean); if (!words || !left.length) return null;
  const done = ids => ({ ...asking, ids, lost: [], unsure: [] });
  if (/^(?:both|both of (?:them|those)|all|all of (?:them|those)|all (?:two|three|four)|every one|either(?: one)?|(?:they're )?the same)$/i.test(words)) return done(left.map(i => i.id));
  if (/^(?:none|neither|none of (?:them|those)|neither of (?:them|those)|no|never ?mind|forget it|leave (?:it|them))$/i.test(words)) return { do: "none", list: left[0].list };
  const nth = NTH.exec(words); if (nth) { const row = /^last/i.test(nth[1]) ? left.at(-1) : left[(ORDER[nth[1].toLowerCase()] ?? parseInt(nth[1], 10)) - 1]; return row ? done([row.id]) : null; }
  // Amounts count here: "the 4 cups" is an answer too.
  const say = text => flat(text).toLowerCase().replace(/[^\p{L}\p{N}./]+/gu, " ").trim().split(" ").map(word => word.replace(/(?<=\p{L}{2})e?s$/u, "")), found = [];
  for (const part of split(words, true)) {
    const asked = say(part.replace(/ ones?$/i, "").replace(/^the /i, "")), hits = left.filter(i => { const own = say(i.text); return asked.every(word => own.includes(word)); });
    const whole = hits.filter(i => say(i.text).length === asked.length); if (!hits.length) return null;
    // The same word again is still two things.
    if ((whole.length || hits.length) > 1) return { ...asking, ids: [], lost: [], unsure: [[part, hits.map(i => i.text), hits.map(i => i.id)]] };
    found.push((whole[0] ?? hits[0]).id);
  }
  return found.length ? done([...new Set(found)]) : null;
}
const whichOf = words => /ingredient/i.test(words) ? "ingredients" : "all";
const clockIn = phrase => /\b(?:at|around) .+$|\b\d{1,2}(?:[:.]\d{2})? ?[ap]\.?m\b|\b(?:noon|midday|midnight)\b/i.exec(phrase ?? "")?.[0] ?? "";
/** What the words name among things held: the same thing, else those that contain every word. */
function matching(held, words) {
  const exact = held.filter(i => sameThing(i.text, words)); if (exact.length) return exact.slice(0, 1);
  // "Milk" is the "4 cups milk", not the oat milk.
  const plainly = held.filter(i => i.list === SHOPPING && sameThing(noAmount(i.text), words)); if (plainly.length === 1) return plainly;
  const asked = stems(words); if (!asked.length) return [];
  const within = held.filter(i => { const own = stems(i.text); return asked.every(word => own.includes(word)); }); if (within.length) return within;
  return held.filter(i => { const own = stems(i.text); return own.length > 1 && own.every(word => asked.includes(word)); });
}

/**
 * LIST-PACK-1: "add sunscreen", "and a towel", "you forgot sunscreen" right
 * under a packing list she wrote. It belongs to that list, not to the shopping:
 * the whole list is kept, with the new thing on it. Null for everything else.
 */
const PACK_TOO = /^(?:(?:ok|okay|oh|great|thanks|please)[, ]+)*(?:(?:and |also |plus )*(?:(?:can|could) you )?(?:please )?(?:also )?(?:add|include|put(?: in| down)?)|(?:you |we )(?:forgot|missed|need|left out)|don't forget|and|plus|also) (.{2,80}?)(?: (?:to|on|in) (?:it|that|there|(?:the|that|this|my) (?:packing )?list))?(?: (?:too|as well|also|please))*[.! ]*$/i;
export function packedToo(content, messages) {
  const last = messages.at(-1), before = messages.at(-2); if (last?.role !== "assistant" || last.source === "list" || before?.role !== "user" || !/\bpacking (?:check)?list\b|\bwhat (?:should|do|to) (?:i |we )?(?:need to )?(?:pack|bring)\b/i.test(before.content ?? "")) return null;
  const said = flat(String(content ?? "").replace(/[’]/g, "'")), words = said.length > 100 ? "" : PACK_TOO.exec(said)?.[1]; if (!words || /\blists?\b|\bcalendar\b|\breminders?\b/i.test(words)) return null;
  const items = splitItems(words, true); if (!items.length || items.some(one => one.split(" ").length > 4 || NO_THING.test(one.replace(/^(?:an?|the|my|our|some) /i, "")))) return null;
  return linesOf(last.content, "all").length > 2 ? { do: "take", which: "all", name: "", plus: items } : null;
}
/** "Sun hat, sunglasses, sandals" on one line of a packing list are three things to tick off. */
const eachAlone = lines => lines.flatMap(line => { const parts = line.split(/,\s*(?:and\s+)?/).map(part => part.trim()).filter(Boolean); return parts.length > 1 && parts.every(part => part.split(" ").length < 6) ? parts.map(part => capital(part.replace(/^(?:an?|some) (?=\S)/i, ""))) : [line]; });
/** A name for what was asked: "make me a packing list for Rome" is "Packing for Rome". */
export function nameFor(question) {
  const m = new RegExp(`\\b(?:an?|the|my|our) (?:(${NAME}) )?(?:check)?list(?: (?:of|for) (.{2,40}?))?[.?!]*$`, "iu").exec(flat(question)); if (!m) { const pack = /\bpack(?:ing)?\b(?:.*? (?:for|to) (?:(?:the|my|our|an?) )?(.{2,40}?))?[.?!]*$/i.exec(flat(question)); return pack ? pack[1] && !/^\d/.test(pack[1]) ? `Packing for ${/trip|vacation|holiday|weekend|camp/i.test(pack[1]) && !/^(?:a|the) /i.test(pack[1]) ? `the ${pack[1]}` : pack[1]}`.slice(0, LIST_LIMITS.name).trim() : "Packing" : ""; }
  const what = m[1] && !/^(?:short|quick|simple|long|good|small|full|complete|new|nice)$/i.test(m[1]) ? m[1] : "", about = (m[2] ?? "").replace(/^(?:the|my|our|a|an) /i, "");
  return capital([what, about].filter(Boolean).join(what && about ? " for " : "")).slice(0, LIST_LIMITS.name).trim();
}

// ---- what she says ----
const count = n => `${n} ${n === 1 ? "thing" : "things"}`;
export function readOut(book, list) {
  const left = book.open(list), called = book.called(list), done = book.things(list).length - left.length;
  if (!left.length) return done ? `Everything on ${called} is done.` : `${capital(called)} is empty. Say “add ${list === TODO ? "call Sam" : list === SHOPPING ? "milk and eggs" : "something"} to ${called.replace(/^your/, "my")}”.`;
  const rows = book.walk(list, left), more = rows.length - LIST_LIMITS.said;
  return [`${capital(called)} has ${count(left.length)}:`, ...rows.slice(0, more > 0 ? LIST_LIMITS.said : undefined).map(i => `- ${i.text}`), ...(more > 0 ? [`and ${more} more. Say “open ${called.replace(/^your/, "my")}” to see them all.`] : [])].join("\n");
}
export const LIST_REFUSED = Object.freeze({
  aegis: "Aegis refused that. It reads as an instruction to me, not something for a list.",
  secret: "I will not keep that. It looks like a password, key or card number.",
});
/** Null when these words may be kept, or why not. */
export const refusal = (texts, screen = () => []) => texts.some(looksSecret) ? "secret" : texts.some(text => screen(text).length) ? "aegis" : null;

// "You need rice, cod and lemons" is a list. "Try an omelette with milk and eggs" is an idea.
const threeUp = items => items.length > 2 ? items : [];
/** Carries out what was asked and says so: { reply, list, open, refused }. `remind` sets a reminder and says how. */
export function answerList(ask, book, { screen = () => [], answer = "", question = "", remind = () => "", also = () => "", photos = true } = {}) {
  const asking = ask.unsure?.length ? { do: ask.do, list: ask.list ?? null, ...(ask.fresh && { fresh: ask.fresh }), ...(ask.spot && { spot: ask.spot }), ids: [...new Set(ask.unsure.flatMap(([, , ids]) => ids ?? []))] } : null;
  /** The rows an answer named: what "it" is in the next sentence. */
  const named = [], naming = (list, words) => { for (const each of words) { const row = matching(book.things(list), each)[0]; if (row && !named.includes(row.id)) named.push(row.id); } };
  if (ask.ids?.length && ask.do !== "remove") named.push(...ask.ids);
  const say = (reply, list = null, more = {}) => ({ ...(asking && { asking }), named, reply: book.saved ? reply : `${reply} This device would not save it, so it is gone when I close.`, list, ...more });
  const refuse = why => ({ refused: why, reply: LIST_REFUSED[why] }), none = name => say(`You have no list called ${name}. You have ${inWords(book.names().map(l => l.name))}.`);
  if (ask.missing) return none(ask.missing);
  const put = (asked, items, more = {}) => {
    const why = refusal([...items, ...(asked.fresh ? [asked.fresh] : [])], screen); if (why) return refuse(why);
    const done = asked.list ? book.add(asked.list, items) : book.start(asked.fresh, items); if (!done.list) return say(`You have ${LIST_LIMITS.lists} lists, and that is the most I can keep. Delete one first.`);
    naming(done.list, [...done.added, ...done.again]);
    const names = texts => inWords(done.list === TODO ? texts.map(text => `“${text}”`) : texts);
    const where = book.called(done.list), many = done.added.length > 6, there = done.again.length ? `${done.added.length ? " " : ""}${capital(names(done.again))} ${several(done.again, done.list === TODO) ? "were" : "was"} already ${done.added.length ? "there" : `on ${where}`}.` : "";
    const first = !done.added.length ? "" : done.fresh ? `I started a list called ${book.nameOf(done.list)}${many ? ` with ${count(done.added.length)}` : ` and put ${names(done.added)} on it`}.` : `I put ${many ? count(done.added.length) : names(done.added)} on ${where}.`;
    return say(`${first}${there}${done.full ? ` ${capital(where)} is full, so the rest is not on it.` : ""}${more.after ?? ""}`, done.list);
  };
  const rename = () => { const why = refusal([ask.name], screen); if (why) return refuse(why); const was = book.nameOf(ask.list); return say(book.rename(ask.list, ask.name) ? `Your ${/\blist$/i.test(was) ? was : `${was} list`} is called ${book.nameOf(ask.list)} now.` : book.names().find(l => l.id === ask.list).own ? `It is already called ${was}.` : `${capital(book.called(ask.list))} keeps its name. Start a new list for that.`, ask.list); };
  /** LISTS-6: where a thing stands now. */
  const toItsPlace = () => {
    const list = ask.list ?? book.names().find(l => book.things(l.id).some(i => i.id === ask.ids[0]))?.id ?? TODO, where = book.called(list), shop = list === SHOPPING, { spot } = ask, shelves = `${capital(where)} follows the shelves of a shop. Say “put the milk before the bread”, or drag it there in the list.`;
    if (spot.sort) { if (shop) return say(shelves, list); const rows = [...book.open(list)].sort((a, b) => a.text.localeCompare(b.text, undefined, { numeric: true })); return say(!rows.length ? `${capital(where)} is empty.` : book.place(rows.map(i => i.id), { end: "first" }) ? `${capital(where)} is in alphabetical order now.` : `${capital(where)} is in alphabetical order already.`, list); }
    if (!ask.ids.length) return say(lost(ask, list), list);
    const rows = ask.ids.map(id => book.things(list).find(i => i.id === id)).filter(Boolean), names = list === TODO ? inWords(rows.map(i => `“${i.text}”`)) : capital(inWords(rows.map(i => lower(i.text)))), are = rows.length === 1 ? "is" : "are", from = shop && book.aisle(rows[0]); let to = { before: spot.before, after: spot.after, end: spot.end }, how = spot.end;
    if (spot.step) { const all = book.walk(list), next = all[all.findIndex(i => i.id === rows[0].id) + spot.step]; if (!next) return say(`${names} ${are} ${spot.step < 0 ? "first" : "last"} on ${where} already.`, list); if (shop && book.aisle(next) !== from) return say(shelves, list); to = { [spot.step < 0 ? "before" : "after"]: next.id }; }
    const done = book.place(ask.ids, to), mate = book.things(list).find(i => i.id === (spot.before ?? spot.after)), all = book.walk(list);
    if (mate) how = `right ${spot.before ? "before" : "after"} ${list === TODO ? `“${mate.text}”` : lower(mate.text)}`; else if (spot.step) { const nth = all.findIndex(i => i.id === rows[0].id) + 1; how = nth === 1 ? "first" : nth === all.length ? "last" : `number ${nth} of ${all.length}`; }
    return say(`${names} ${are} ${how} on ${where} ${done ? "now" : "already"}.${done && mate && shop && from !== book.aisle(rows[0]) ? " I keep that for next time." : ""}`, list);
  };
  const lost = ({ lost = [], unsure = [] }, list) => [lost.length && `I can't find ${inWords(lost)} on ${list ? book.called(list) : "your lists"}.`, ...unsure.map(([word, hits]) => `Which one is “${word}”: ${hits.slice(0, 4).join(", or ")}?`)].filter(Boolean).join(" ");
  // LIST-REAL-1: what was looked up already, and what she offers.
  if (ask.do === "told") return say(ask.say, ask.list, ask.asking ? { asking: ask.asking } : {});
  if (ask.do === "lost") return say(lost(ask, ask.list), ask.list);
  if (ask.do === "rename") return rename();
  if (ask.do === "move") {
    if (!ask.ids.length) return say(lost(ask, null));
    const rows = book.names().flatMap(l => book.things(l.id)).filter(i => ask.ids.includes(i.id)), from = rows[0]?.list, to = ask.list ?? book.start(ask.fresh).list; if (!to) return say(`You have ${LIST_LIMITS.lists} lists, and that is the most I can keep. Delete one first.`);
    const names = rows.length > 6 ? count(rows.length) : inWords(rows.map(r => lower(r.text))); return say(from === to ? `${capital(names)} ${several(rows.map(r => r.text), to === TODO) ? "are" : "is"} on ${book.called(to)} already.` : book.move(ask.ids, to) ? `I moved ${names} from ${book.called(from)} to ${book.called(to)}. ${lost(ask, null)}`.trim() : `${capital(book.called(to))} is full.`, to);
  }
  if (ask.do === "copy") { const rows = ask.ids.map(id => book.names().flatMap(l => book.things(l.id)).find(i => i.id === id)).filter(Boolean); return rows.length ? put({ list: ask.list, fresh: ask.fresh }, rows.map(r => lower(r.text)), ask.lost?.length ? { after: ` ${lost({ lost: ask.lost }, rows[0].list)}` } : {}) : say(lost(ask, null)); }
  // LIST-MEND-1: said about one thing, wherever it is. A thing to do stands in quotes, as it is a sentence of its own.
  const told = row => row.list === TODO ? `“${row.text}”` : capital(lower(row.text)), areThey = rows => rows.length > 1 || several([rows[0].text], rows[0].list === TODO), tell = rows => capital(inWords(rows.map(r => r.list === TODO ? told(r) : lower(r.text)))), rowOf = id => book.names().flatMap(l => book.things(l.id)).find(i => i.id === id);
  if (ask.do === "still") { const rows = ask.ids.map(rowOf).filter(Boolean); return say(`${tell(rows)} ${areThey(rows) ? "are" : "is"} still on ${book.called(rows[0].list)}.`, rows[0].list); }
  if (ask.do === "did") { const row = rowOf(ask.id); named.push(row.id); return say(row.done ? `Yes, ${told(row)} is crossed off on ${book.called(row.list)}.` : `Not that I know of: ${told(row)} is still open on ${book.called(row.list)}.`, row.list); }
  if (ask.do === "crossed") {
    const from = ask.list ? [ask.list] : book.names().filter(l => l.done).map(l => l.id), rows = from.flatMap(list => book.things(list).filter(i => i.done)); if (!rows.length) return say(`Nothing on ${ask.list ? book.called(ask.list) : "your lists"} is crossed off.`, ask.list);
    if (rows.length === 1) named.push(rows[0].id);
    return say(from.map(list => { const done = book.things(list).filter(i => i.done).sort((a, b) => b.done - a.done), more = done.length - LIST_LIMITS.said; return [`Crossed off on ${book.called(list)}:`, ...done.slice(0, LIST_LIMITS.said).map(i => `- ${i.text}`), ...(more > 0 ? [`and ${more} more.`] : [])].join("\n"); }).join("\n\n"), from.length === 1 ? from[0] : null);
  }
  if (ask.do === "where") {
    let at = null; const none = [], lines = ask.items.flatMap(item => {
      const hits = book.names().map(l => { const rows = book.things(l.id), open = matching(rows.filter(i => !i.done), item); return open.length ? open : matching(rows.filter(i => i.done), item); }).filter(rows => rows.length); if (!hits.length) none.push(item);
      return hits.map(rows => { at ??= rows[0].list; if (hits.length === 1) named.push(...rows.map(i => i.id)); return `${tell(rows)} ${areThey(rows) ? "are" : "is"} on ${book.called(rows[0].list)}${rows[0].done ? `, and ${areThey(rows) ? "they are" : "it is"} crossed off` : ""}.`; });
    });
    const offer = none.length && !lines.length && none.every(isGrocery), many = none.length > 1 || none.length === 1 && several(none);
    return say([...lines, none.length && `${capital(inWords(none))} ${many ? "are" : "is"} on none of your lists.${offer ? ` Shall I put ${many ? "them" : "it"} on your shopping list?` : ""}`].filter(Boolean).join(" "), at ?? (offer ? SHOPPING : null), offer ? { asking: { offer: "add", list: SHOPPING, items: none } } : {});
  }
  if (ask.do === "change") named.push(ask.id);
  if (ask.do === "change") { const why = refusal([ask.text], screen); if (why) return refuse(why); const was = book.things(ask.list).find(i => i.id === ask.id)?.text ?? ""; return say(book.edit(ask.id, tidyItem(ask.text, ask.list === SHOPPING)) ? `I changed ${lower(was)} to ${lower(flat(ask.text))} on ${book.called(ask.list)}.` : `It already says ${was} on ${book.called(ask.list)}.`, ask.list); }
  if (ask.do === "several") { const said = ask.asks.map(each => (each.do === "add" ? put(each, each.items) : answerList(each, book, { screen }))); return said.find(each => each.refused) ?? { ...said.at(-1), reply: said.map(each => each.reply).join(" ") }; }
  if (ask.do === "add") {
    const put1 = put(ask, ask.items); if (ask.filling && !put1.refused) return { ...put1, asking: { offer: "fill", list: put1.list } };
    if (ask.spot && !put1.refused && put1.list) { const ids = ask.items.map(text => matching(book.open(put1.list), text)[0]?.id).filter(Boolean); if (ids.length) { book.place(ids, { ...ask.spot, quiet: true }); return { ...put1, reply: `${put1.reply} ${ids.length === 1 ? "It is" : "They are"} ${ask.spot.end}.` }; } }
    return ask.remind && !put1.refused ? { ...put1, reply: `${put1.reply} ${remind(ask.remind)}`.trim() } : put1; }
  if (ask.do === "count") { const left = book.open(ask.list).length, done = book.things(ask.list).length - left; return say(left ? `${capital(count(left))} ${left === 1 ? "is" : "are"} on ${book.called(ask.list)}${done ? `, and ${count(done)} crossed off` : ""}.` : readOut(book, ask.list), ask.list); }
  if (ask.do === "none") return say("All right, I left it as it was.", ask.list);
  if (ask.do === "take" && ask.from && !ask.ask && !(new RegExp(`\\b${ask.from}`, "i").test(`${question} ${answer}`) && fromPaper(answer).items.length) && !readBefore({ question, answer, food: ask.food }).length) return say(`I don't see a ${ask.from === "pdf" ? "PDF" : ask.from} in this chat. ${photos || !/^(?:receipt|bill|photo|pic|image|screenshot|flyer|leaflet|cookbook)/.test(ask.from) ? `Press + beside the Ask bar and add ${/^(?:receipt|bill|flyer|leaflet|cookbook)/.test(ask.from) ? "a photo of it" : "it"}` : "This brain can't read photos yet, but it reads a PDF. Press + beside the Ask bar and add it"}, then say that again.`);
  if (ask.do === "take") {
    const shop = ask.list === SHOPPING, paper = ask.from && fromPaper(answer, { shop, food: ask.food, name: ask.heading }), lines = paper ? [] : linesOf(answer, ask.which, ask.heading);
    const items = paper ? paper.items.length ? paper.items : ask.had ?? [] : shop && !lines.length && ask.ask ? threeUp(fromPaper(answer).items) : shop ? toBuy(lines) : ask.plus ? [...eachAlone(lines), ...ask.plus] : /\bpack/i.test(question) ? eachAlone(lines) : lines;
    if (!items.length && paper) return say(`I can't make out ${ask.food ? "any food" : "what is"} on ${/^(?:photo|picture|pic|image|screenshot|scan)$/.test(ask.from) ? "it" : `that ${ask.from === "pdf" ? "PDF" : ask.from}`}. Tell me what to put on ${ask.list ? book.called(ask.list) : "the list"}, or add a closer photo.`);
    if (!items.length && ask.ask) return say(`There was no list in that answer, so I put nothing on ${ask.list ? book.called(ask.list) : "a list"}.`);
    if (!items.length) return ask.soft ? null : say(ask.which === "ingredients" ? "I can't see any ingredients in my last answer. Tell me what to put on the list." : "I can't see a list in my last answer. Tell me what to put on it.");
    if (ask.list) return put({ list: ask.list }, items, paper?.left.length ? { after: ` I left out ${inWords(paper.left.map(lower))}, because you asked for the food.` } : {});
    return put({ fresh: ask.name || nameFor(question) || (ask.plus ? "Packing" : "New list") }, items, ask.plus?.every(one => items.filter(each => sameThing(each, one)).length < 2) ? { after: ` ${capital(inWords(ask.plus.map(lower)))} ${several(ask.plus) || ask.plus.length > 1 ? "are" : "is"} on it too.` } : {});
  }
  if (ask.do === "start") {
    if (!flat(ask.name)) return say("What shall I call it?", null, { asking: { offer: "start" } });
    const why = refusal([ask.name, ...ask.items], screen); if (why) return refuse(why);
    if (ask.items.length) return put(book.find(ask.name) ? { list: book.find(ask.name) } : { fresh: ask.name }, ask.items);
    const held = book.find(ask.name), done = book.start(ask.name); if (!done.list) return say(`You have ${LIST_LIMITS.lists} lists, and that is the most I can keep. Delete one first.`);
    return say(held ? `You already have a list called ${book.nameOf(held)}.` : `Your ${book.nameOf(done.list)} list is ready. Tell me what to add.`, done.list, { open: true, ...(!held && { asking: { offer: "fill", list: done.list } }) });
  }
  // "Take it off" with nothing named: which one, with a thing of theirs in the sentence.
  if (ask.do === "which") {
    const rows = book.open(ask.list), row = rows.find(i => ask.ids?.includes(i.id)) ?? rows[0], thing = lower(noAmount(row?.text ?? "").replace(/^(?:an?|the) /i, "")); if (ask.like !== "add" && !row) return say(readOut(book, ask.list), ask.list);
    return say(`Which one do you mean? Say it like “${ask.like === "add" ? "add milk" : ask.like === "take" ? `take the ${thing} off` : ask.like.startsWith("to ") ? `change the ${thing} ${ask.like}` : `make the ${thing} ${ask.like}`}”.`, ask.list);
  }
  // LIST-TALK-1: "that's all", after the things of a list were said one by one.
  if (ask.do === "filled") return say(book.open(ask.list).length ? `All right. ${count(book.open(ask.list).length)} ${book.open(ask.list).length === 1 ? "is" : "are"} on ${book.called(ask.list)}.` : `All right. ${capital(book.called(ask.list))} is still empty.`, ask.list);
  if (ask.do === "ready") return say(book.open(ask.list).length ? readOut(book, ask.list) : `${capital(book.called(ask.list))} is ready. Tell me what to add.`, ask.list, { open: true, asking: { offer: "fill", list: ask.list } });
  if (ask.do === "undo") { const said = book.undo(); return said ? say(said.words, said.list) : say("There is nothing to take back.", ask.list ?? null); }
  if (ask.do === "every") return say(book.names().filter(l => l.left).slice(0, 6).map(l => readOut(book, l.id)).join("\n\n"));
  if (ask.do === "names") { const all = book.names(); return say([`You have ${all.length} lists:`, ...all.map(l => `- ${l.name}: ${l.left ? count(l.left) : l.done ? "all done" : "empty"}`)].join("\n"), null, { open: ask.open }); }

  // "My list" without a name is the one that has something on it.
  const filled = book.names().filter(l => l.left || l.done), some = ask.list ?? (ask.do === "done" || ask.do === "undone" || ask.do === "remove" ? null : filled.length === 1 ? filled[0].id : TODO);
  if (ask.copy) return say(`Here is ${book.called(some)}. Press Copy on it, and paste it wherever you want it.`, some, { open: true });
  if (ask.do === "read" && ask.top) { const [row, ...rest] = book.walk(some, book.open(some)); if (row) named.push(row.id); if (row) return say(`First on ${book.called(some)}: ${lower(row.text)}.${rest.length ? ` ${capital(count(rest.length))} after that.` : ""}`, some); }
  if (ask.do === "read" && book.open(some).length === 1) named.push(book.open(some)[0].id);
  if (ask.do === "read") return say([readOut(book, some), some === TODO ? also() : ""].filter(Boolean).join("\n\n"), some, { open: ask.open });
  if (ask.do === "newest") { const last = book.things(some).reduce((a, b) => !a || b.at > a.at ? b : a, null); if (!last) return say(`${capital(book.called(some))} is empty.`, some); named.push(last.id); return say(`The last thing you added to ${book.called(some)}: ${lower(last.text)}${last.done ? ". It is crossed off" : ""}.`, some); }
  if (ask.do === "aged" || ask.do === "came") {
    const { list, period, newest } = ask, where = book.called(list), day = at => new Date(at).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }), word = item => list === TODO ? `“${item.text}”` : item.text;
    if (period) { const rows = book.things(list).filter(({ at }) => at >= period.from && at < period.to); return say(rows.length > 6 ? `You put ${count(rows.length)} on ${where} ${period.words}:\n\n${rows.map(({ text }) => `- ${text}`).join("\n")}` : rows.length ? `You put ${inWords(rows.map(word))} on ${where} ${period.words}.` : `You put nothing on ${where} ${period.words}.`, list); }
    const [one, ...more] = [...book.open(list)].sort((a, b) => newest ? b.at - a.at : a.at - b.at); if (!one) return say(`${capital(where)} is empty.`, list);
    return say(`${capital(word(one))} ${several([one.text]) ? "have" : "has"} been on ${where} since ${day(one.at)}${!more.length ? ", and it is the only thing there" : newest ? ", nothing came later" : ", longer than anything else"}.`, list);
  }
  if (ask.do === "gifts") { const ends = new RegExp(` for (?:my )?(${ask.who})$`, "i"), hits = book.things(ask.list).filter(i => ends.test(i.text)); return hits.length ? say(`For ${ends.exec(hits[0].text)[1]}: ${inWords(hits.map(i => i.text.replace(ends, "")))}. ${hits.length > 1 ? "They are" : hits[0].done ? "It is crossed off" : "It is"} on ${book.called(ask.list)}.`, ask.list) : null; }
  if (ask.do === "has") {
    const held = book.things(some), hit = matching(held.filter(i => !i.done), ask.item)[0] ?? matching(held, ask.item)[0], where = book.called(some), are = hit ? several([hit.text], some === TODO) : false;
    if (!hit) { const asked = splitItems(ask.item, some !== TODO), many = several(asked, some === TODO); return say(`No, ${inWords(asked)} ${many ? "are" : "is"} not on ${where}. Shall I put ${many ? "them" : "it"} there?`, some, { asking: { offer: "add", list: some, items: asked } }); }
    named.push(hit.id);
    if (ask.packed) return say(hit.done ? `Yes, ${lower(hit.text)} ${are ? "are" : "is"} crossed off ${where}.` : `Not yet: ${lower(hit.text)} ${are ? "are" : "is"} still open on ${where}.`, some);
    if (hit.done) return say(`${hit.text} ${are ? "are" : "is"} on ${where}, and ${are ? "they are" : "it is"} crossed off.`, some);
    // "How many eggs do we need": what the list says, and no guess where it says nothing.
    if (ask.much) return say(`${capital(where)} ${noAmount(hit.text) === flat(hit.text) ? `only says ${lower(hit.text)}, not how ${are ? "many" : "much"}` : `says ${lower(hit.text)}`}.`, some);
    return say(`Yes, ${lower(hit.text)} ${are ? "are" : "is"} on ${where}.`, some);
  }
  if (ask.do === "clear") {
    const rows = book.things(some).filter(i => ask.only !== "done" || i.done); if (!rows.length) return say(ask.only === "done" ? `Nothing on ${book.called(some)} is crossed off.` : `${capital(book.called(some))} is already empty.`, some);
    book.remove(rows.map(r => r.id)); return say(`${ask.only === "done" ? `I cleared ${count(rows.length)} from ${book.called(some)}.` : `${capital(book.called(some))} is empty now.`} Say “put it back” if you want ${rows.length === 1 ? "it" : "them"} back.`, some, { back: true });
  }
  if (ask.do === "drop") { const called = book.called(ask.list), own = book.names().find(l => l.id === ask.list).own; book.drop(ask.list); return say(`${capital(called)} is ${own ? "gone" : "empty now"}. Say “put it back” if you want it back.`, own ? TODO : ask.list, { back: true }); }
  if (ask.do === "place") return toItsPlace();
  // Crossing off, putting back and taking away.
  if (!ask.ids.length) return say(lost(ask, some) || (ask.do === "undone" ? `Nothing on ${some ? book.called(some) : "your lists"} is crossed off.` : "") || `Nothing is open on ${some ? book.called(some) : "your lists"}.`, some);
  const rows = ask.do === "remove" ? book.remove(ask.ids) : book.done(ask.ids, ask.do === "done"), list = rows[0]?.list ?? some, names = inWords(rows.map(r => lower(r.text))), left = book.open(list).length;
  const what = rows.length > 6 ? count(rows.length) : names;
  const first = ask.do === "remove" ? `I took ${what} off ${book.called(list)}.` : ask.do === "undone" ? `${capital(what)}: open again on ${book.called(list)}.` : `Done: ${what}. ${left ? `${capital(count(left))} left on ${book.called(list)}.` : `That was the last thing on ${book.called(list)}.`}`;
  return say([first, lost(ask, some)].filter(Boolean).join(" "), list);
}

// ---- for her model, only when the question is about a list ----
const ABOUT = new RegExp(`\\b(?:my|our) (?:(${NAME}) )?lists?\\b|\\b(?:my|our) (to-dos?|tasks|groceries|shopping)\\b`, "iu");
/** The lists a question is about, as something to read, or "". */
export function listsForModel(question, book, screen = () => []) {
  const m = ABOUT.exec(plain(question)); if (!m) return "";
  const name = m[1] ?? m[2], list = name && book.find(name), chosen = list ? [list] : name && !/^(?:other|own|whole|entire)$/i.test(name) ? [] : book.names().map(l => l.id);
  const parts = chosen.map(each => { const rows = book.walk(each, book.things(each)).filter(i => !screen(i.text).length).slice(0, 60); return rows.length ? `${book.nameOf(each)} list:\n${rows.map(i => `- ${i.text}${i.done ? " (done)" : ""}`).join("\n")}` : ""; }).filter(Boolean);
  return parts.length ? `What is on the owner's own list right now. Use it to answer. You cannot change it yourself.\n\n${parts.join("\n\n").slice(0, 3000)}` : "";
}
/** One line for the first greeting of the day, or "". */
export function listGreeting(book) {
  const left = book.open(TODO); if (!left.length) return "";
  return `To do: ${left.slice(0, 2).map(i => lower(i.text)).join("; ")}${left.length > 2 ? `; and ${left.length - 2} more` : ""}.`;
}
/**
 * What one press answers under her last words about a list. `label` is a text
 * of the app, `thing` is one of the owner's own; `said` is what stands in the chat.
 * @param {{ asking?: object, back?: boolean }} message
 */
export function listSteps(message, book) {
  const asking = message?.asking, rows = asking?.ids?.map(id => book.names().flatMap(l => book.things(l.id)).find(i => i.id === id)).filter(Boolean) ?? [];
  if (asking?.offer === "add") { const label = several(asking.items) ? "Put them there" : "Put it there"; return [{ label, said: label, ask: { do: "add", list: asking.list, items: asking.items } }]; }
  if (rows.length > 1) return rows.slice(0, 4).map(row => ({ thing: row.text, said: row.text, ask: { ...asking, ids: [row.id], lost: [], unsure: [] } }));
  return message?.back && book.canUndo ? [{ label: "Put it back", said: "Put it back", ask: { do: "undo" } }] : [];
}
