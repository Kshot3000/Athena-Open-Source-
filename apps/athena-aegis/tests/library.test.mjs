// LIBRARY-1: what the list of free books holds, how it is searched, and which sentences look in it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { plain } from "../ui/book-source.mjs";
import { KINDS, createCatalog, findBooks, languagesOf, readCatalog, readyToFind } from "../ui/library-catalog.mjs";
import { libraryAnswer, mayNameBook, parseLibraryRequest, readFamous } from "../ui/library-source.mjs";
import { FAMOUS } from "../ui/library-famous.mjs";
import { parseBookRequest } from "../ui/book-source.mjs";
import { whereTo } from "../ui/where-to.mjs";
import { createShelf, readShelf } from "../ui/book-shelf.mjs";

const at = name => readFileSync(new URL(`../ui/vendor/library/${name}.txt.gz`, import.meta.url)), read = name => gunzipSync(at(name)).toString();
const ALL = readCatalog(read("books"), read("textbooks")), first = wanted => findBooks(ALL, { language: "en", ...wanted })[0];

test("the names of the known books are read when one is asked for, not at the start", async () => {
  for (const ask of ["Read Dracula", "please read me Pride and Prejudice", "Can you open the book Moby Dick?", "read The Time Machine aloud"]) assert.equal(mayNameBook(ask), true, ask);
  for (const ask of ["hello", "what is the weather", "remind me to call Mom at 5"]) assert.equal(mayNameBook(ask), false, ask);
  await readFamous(); assert.equal(mayNameBook("Read Dracula"), false, "once is enough"); assert.equal(parseLibraryRequest("Read Dracula").id, "g345");
});

test("the list is whole: books of every kind, fiction and nonfiction", () => {
  assert.ok(ALL.length > 75000, String(ALL.length)); assert.equal(new Set(ALL.map(book => book.id)).size, ALL.length); assert.ok(ALL.every(book => /^[gt]\d{1,8}$/.test(book.id) && book.title && !/[\t\n]/.test(book.title)));
  for (const kind of KINDS) assert.ok(findBooks(ALL, { kind: kind.id }).length > 300, kind.id);
  const fiction = findBooks(ALL, { kind: "fiction" }).length, nonfiction = findBooks(ALL, { kind: "nonfiction" }).length; assert.ok(fiction > 30000 && nonfiction > 30000, `${fiction} ${nonfiction}`);
  assert.ok(languagesOf(ALL).includes("es") && languagesOf(ALL)[0] === "en"); const taught = ALL.filter(book => book.id.startsWith("t")); assert.ok(taught.length > 1500 && taught.every(book => book.page.startsWith("https://open.umn.edu/"))); assert.ok(taught.filter(book => book.file).length > 100);
});
test("a title, a writer, a subject and a kind each find their books", () => {
  for (const [query, title, author = /./] of [["dracula", /^Dracula$/, /Stoker/], ["pride and prejudice", /^Pride and Prejudice$/, /Austen/], ["The Art of War", /^The Art of War$/, /^Sunzi$/], ["les miserables", /^Les Misérables$/, /Hugo/], ["volcanoes", /Volcano/], ["jane austen", /./, /Austen/], ["calculus", /Calculus/]]) { const book = first({ query }); assert.match(book.title, title, query); assert.match(book.author, author, query); }
  assert.equal(findBooks(ALL, { query: "mark twain" }).slice(0, 8).filter(book => /Twain/.test(book.author)).length, 8); assert.match(first({ query: "psychology", kind: "textbooks" }).title, /Psychology/); assert.ok(first({ query: "psychology", kind: "textbooks" }).kinds.includes("t"));
  assert.ok(findBooks(ALL, { query: "world war 1" }).length > 300); assert.ok(findBooks(ALL, { query: "investing" }).every(book => !/investigat/i.test(book.title))); assert.deepEqual(findBooks(ALL, { query: "harry potter" }), []); assert.equal(findBooks(ALL).length, ALL.length);
});
test("the library opens, looks and gets a book in ordinary words", () => {
  for (const said of ["open the library", "Take me to the library", "Athena, show me the library please", "what free books do you have", "find me a free book", "find me a good book", "get me something to read"]) assert.deepEqual(parseLibraryRequest(said), { action: "library" }, said);
  for (const [said, query, kind] of [["find me a book about volcanoes", "volcanoes", ""], ["I'm looking for a book about the civil war", "the civil war", ""], ["find books by Mark Twain", "Mark Twain", ""], ["search the library for whales", "whales", ""], ["find Dracula in the library", "Dracula", ""], ["get me a textbook on calculus", "calculus", "textbooks"], ["find me a mystery novel", "", "mystery"],
    ["show me free science fiction books", "", "scifi"], ["show me some history books", "", "history"], ["find me some nonfiction books", "", "nonfiction"], ["show me fiction books", "", "fiction"], ["i want to read a novel", "", "novels"], ["show me children’s books", "", "children"], ["what books do you have about space?", "space", ""]]) assert.deepEqual(parseLibraryRequest(said), { action: "find", query, kind }, said);
  for (const [said, id, aloud] of [["read me Moby Dick", "g2701", true], ["can you read Dracula to me", "g345", true], ["open War and Peace", "g2600", false], ["read the Bible", "g10", false], ["download Treasure Island", "g120", false]]) { const got = parseLibraryRequest(said); assert.deepEqual([got?.action, got?.id, got?.aloud], ["get", id, aloud], said); }
});
test("everything else goes on as it was said", () => {
  for (const said of ["read me the news", "read me my email", "read me a story", "read my book", "buy a book about dogs", "book a table for two", "write a book about winter", "recommend me a good book", "show my notebooks", "where is the library", "nearest library", "find a hotel by the sea", "what is Dracula about", "who wrote Emma", "search for books on amazon", "find me a recipe book", "read the room", "get home", "read it to me", "find my book", "summarize the book Dracula", "return my library book"]) assert.equal(parseLibraryRequest(said), null, said);
  assert.equal(parseBookRequest("open the library"), null); assert.deepEqual(parseLibraryRequest(whereTo("okay so, can you take me to the library?")?.request ?? "take me to the library"), { action: "library" });
});
test("every name she knows leads to a book on the list", () => { const ids = new Set(ALL.map(book => book.id)); assert.ok(Object.keys(FAMOUS).length > 1000); for (const [name, [id, title]] of Object.entries(FAMOUS)) assert.ok(ids.has(`g${id}`) && title, name); });
test("what she says fits what happens", () => {
  assert.match(libraryAnswer({ action: "get", title: "Moby Dick", aloud: true }), /Project Gutenberg and read it to you/); assert.match(libraryAnswer({ action: "find", query: "", kind: "scifi" }), /Science fiction/); assert.match(libraryAnswer({ action: "find", query: "whales", kind: "" }), /whales/); assert.match(libraryAnswer({ action: "library" }), /library/);
});
test("the shelf remembers where a book came from, and reads a shelf from before the library", async () => {
  const kept = new Map(), storage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key) }, files = { put: async () => {}, get: async () => null, remove: async () => {}, tidy: async () => {} };
  const shelf = createShelf({ storage, files }); await shelf.add({ id: "abc", title: "Moby Dick", author: "Herman Melville", file: "x", cover: "", from: "g2701" }); assert.equal(createShelf({ storage, files }).from("g2701").id, "abc"); assert.equal(shelf.from("g1"), null);
  assert.equal(readShelf(JSON.stringify({ books: [{ id: "abc", own: true, title: "Old" }] })).books[0].from, undefined); assert.equal(readShelf(JSON.stringify({ books: [{ id: "abc", own: true, from: "https://x" }] })).books[0].from, undefined);
});
test("the list is loaded once, and a missing one is said plainly", async () => {
  let asked = 0; const catalog = createCatalog(async path => { asked++; return new Response(at(/textbooks/.test(path) ? "textbooks" : "books")); }); assert.equal((await catalog.all()).length, ALL.length); await catalog.all(); assert.equal(asked, 2);
  await assert.rejects(createCatalog(async () => ({ ok: false })).all(), /missing from this copy/);
});
test("the list is read and made ready in pieces, with the same books and the same answers", async () => {
  const catalog = createCatalog(async path => new Response(at(/textbooks/.test(path) ? "textbooks" : "books"))), all = await catalog.all();
  assert.deepEqual(all.map(book => book.id), ALL.map(book => book.id));
  let breaths = 0; await readyToFind(all, () => { breaths++; return true; }); assert.ok(breaths > 2, `${breaths} breaths`);
  assert.ok(all.every(book => book.plainTitle && book.plainAuthor && book.plainSubjects));
  for (const wanted of [{ query: "sherlock holmes" }, { query: "volcanoes", language: "en" }]) assert.deepEqual(findBooks(all, wanted).map(book => book.id), findBooks(ALL, wanted).map(book => book.id));
  // A page that is closed meanwhile stops it, and the next search goes on with the rest.
  const again = readCatalog(read("books")); await readyToFind(again, () => false); assert.ok(!again.at(-1).plainTitle); await readyToFind(again); assert.ok(again.at(-1).plainTitle);
});
test("names without accents are read the short way, to the same words", () => {
  for (const [said, is] of [["The Cat's Cradle & Co.", "cats cradle and co"], ["A  B--C", "b c"], ["Les Misérables: L’été", "les miserables lete"], ["", ""], [null, ""]]) assert.equal(plain(said), is);
});

test("the library in town is not the one with the books", () => {
  for (const ask of ["what's the wifi at the library", "what are the hours at the library", "when is story time at the library", "is there parking at the library"]) assert.equal(parseLibraryRequest(ask), null, ask);
  assert.equal(parseLibraryRequest("find books about dogs in the library")?.query, "dogs"); assert.equal(parseLibraryRequest("dracula in your library")?.query, "dracula");
});
