/**
 * BOOKS-1: the books on this device. What was read, and how far, is a short list
 * in the person's own storage. The files are too large for that and lie in a
 * database of the window, each under the person it belongs to.
 */
export const BOOKS_KEY = "athena.books.v1";
/** They come with Athena: Standard Ebooks' editions, dedicated to the public domain (ui/vendor/books). */
export const CLASSICS = Object.freeze([
  { id: "christmas-carol", title: "A Christmas Carol", author: "Charles Dickens" },
  { id: "alice", title: "Alice’s Adventures in Wonderland", author: "Lewis Carroll" },
  { id: "wizard-of-oz", title: "The Wonderful Wizard of Oz", author: "L. Frank Baum" },
  { id: "sherlock-holmes", title: "The Adventures of Sherlock Holmes", author: "Arthur Conan Doyle" },
].map(Object.freeze));
export const SIZES = Object.freeze([.9, 1, 1.15, 1.3, 1.5, 1.75]);
const MOST = 300, whole = (value, most = 1e7) => Number.isSafeInteger(value) && value >= 0 && value <= most ? value : 0;

/** What is stored, or an empty shelf when it is damaged. */
export function readShelf(raw) {
  let value; try { value = JSON.parse(raw ?? "null"); } catch { value = null; }
  const books = (Array.isArray(value?.books) ? value.books : []).filter(book => typeof book?.id === "string" && /^[\w-]{1,64}$/.test(book.id)).slice(0, MOST).map(book => ({
    id: book.id, own: book.own === true, title: String(book.title ?? "Book").slice(0, 200), author: String(book.author ?? "").slice(0, 200), ...(/^[gt]\d{1,8}$/.test(book.from) && { from: book.from }), part: whole(book.part), line: whole(book.line),
    done: Number.isFinite(book.done) ? Math.min(1, Math.max(0, book.done)) : 0, read: whole(book.read, 1e14),
  })).filter((book, at, all) => (book.own || CLASSICS.some(classic => classic.id === book.id)) && all.findIndex(other => other.id === book.id) === at);
  return { v: 1, size: SIZES.includes(value?.size) ? value.size : 1, ...(value?.light === true && { light: true }), books };
}
/** How far a place is into the whole book, from 0 to 1. */
export function howFar(sizes, part, line, lines) {
  const all = sizes.reduce((sum, size) => sum + size, 0); if (!all) return 0;
  return Math.min(1, (sizes.slice(0, part).reduce((sum, size) => sum + size, 0) + (sizes[part] ?? 0) * (lines > 0 ? Math.min(1, line / lines) : 0)) / all);
}

const asked = request => new Promise((done, failed) => { request.onsuccess = () => done(request.result); request.onerror = () => failed(request.error); });
/** The files. `person` is who they belong to; nobody else's are read or removed here. */
export function createBookFiles(person, base = globalThis.indexedDB) {
  let opening = null;
  const open = () => opening ??= new Promise((done, failed) => {
    if (!base) return failed(new Error("This device keeps no files here."));
    const request = base.open("athena-books", 1); request.onupgradeneeded = () => request.result.createObjectStore("files"); request.onsuccess = () => done(request.result); request.onerror = () => failed(request.error);
  }).catch(error => { opening = null; throw error; });
  const run = async (mode, act) => { const files = (await open()).transaction("files", mode).objectStore("files"); return act(files); };
  const removeAll = (whose, keep = () => []) => run("readwrite", async files => { for (const key of await asked(files.getAllKeys())) if (String(key).startsWith(`${whose}/`) && !keep().includes(String(key).slice(whose.length + 1))) files.delete(key); });
  return {
    put: (id, file) => run("readwrite", files => asked(files.put(file, `${person}/${id}`))),
    get: id => run("readonly", files => asked(files.get(`${person}/${id}`))),
    remove: id => run("readwrite", files => asked(files.delete(`${person}/${id}`))),
    /** Files no list names any more, such as after "delete everything". `keep()` is asked at the last moment: a book may be on its way in. */
    tidy: keep => removeAll(person, keep),
    erase: whose => removeAll(whose),
  };
}

/** @param storage of the person  @param files createBookFiles */
export function createShelf({ storage, files, now = () => Date.now() }) {
  let state = null; const coming = new Set();
  const load = () => { if (!state) { let raw = null; try { raw = storage?.getItem(BOOKS_KEY) ?? null; } catch { /* an empty shelf */ } state = readShelf(raw); } return state; };
  const save = () => { try { storage?.setItem(BOOKS_KEY, JSON.stringify(state)); return true; } catch { return false; } };
  const known = id => load().books.find(book => book.id === id);
  return {
    get size() { return load().size; }, set size(size) { load().size = SIZES.includes(size) ? size : 1; save(); },
    /** Dark words on a light page, instead of light ones in the dark. */
    get light() { return load().light === true; }, set light(on) { if (on) load().light = true; else delete load().light; save(); },
    find: id => known(id) ?? CLASSICS.find(classic => classic.id === id) ?? null,
    /** Everything there is to read, what was read last first. */
    all() { const read = [...load().books].sort((a, b) => b.read - a.read); return [...read, ...CLASSICS.filter(classic => !known(classic.id))]; },
    last: () => load().books.filter(book => book.read > 0 && book.done < 1).sort((a, b) => b.read - a.read)[0] ?? null,
    /** The book that came from the library under this number. */
    from: free => load().books.find(book => book.from === free) ?? null,
    async add({ id, title, author, file, cover, from }) {
      if (!known(id) && load().books.length >= MOST) throw new Error("The shelf is full. Remove a book first.");
      coming.add(id);
      try { await files.put(id, { file, cover }); } catch { coming.delete(id); throw new Error("There was no room on this device to keep this book."); }
      if (from && known(id)) known(id).from = from;
      if (!known(id)) state.books.push({ id, own: true, title, author, ...(from && { from }), part: 0, line: 0, done: 0, read: 0 });
      coming.delete(id);
      if (!save()) { state.books = state.books.filter(book => book.id !== id); await files.remove(id).catch(() => {}); throw new Error("There was no room on this device to keep this book."); }
    },
    file: async id => (await files.get(id)) ?? null,
    /** The place in a book. A classic comes onto the list when it is first read. */
    keep(id, { part, line, done }) {
      let book = known(id); if (!book) { const classic = CLASSICS.find(each => each.id === id); if (!classic) return; book = { ...classic, own: false }; load().books.push(book); }
      Object.assign(book, { part, line, done, read: now() }); save();
    },
    async remove(id) { load().books = state.books.filter(book => book.id !== id); save(); await files.remove(id).catch(() => {}); },
    tidy: () => files.tidy(() => [...load().books.filter(book => book.own).map(book => book.id), ...coming]),
    forget() { state = null; try { storage?.removeItem(BOOKS_KEY); } catch { /* the caller removes it too */ } void files.tidy().catch(() => {}); },
  };
}
