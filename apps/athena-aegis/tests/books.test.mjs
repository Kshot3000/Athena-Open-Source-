// BOOKS-1: which sentences open a book, which files are locked, and what the shelf keeps.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { LOCKED, isBook, kindOfBook, lockedBy, openBook, plainName, spokenHeading } from "../ui/book-file.mjs";
import { BOOKS_KEY, CLASSICS, createShelf, howFar, readShelf } from "../ui/book-shelf.mjs";
import { bookAnswer, parseBookRequest } from "../ui/book-source.mjs";
import { kindOf, planDrop } from "../ui/drop.mjs";

const at = path => new URL(path, import.meta.url), MINE = { id: "abc", own: true, title: "The Long Winter: A Novel", author: "Ann Example" }, SHELF = [MINE, { id: "cal", own: true, title: "Calendar", author: "" }, ...CLASSICS];
const ask = said => parseBookRequest(said, SHELF);

test("the shelf opens in ordinary words", () => {
  for (const said of ["open my books", "Show me my books.", "Athena, open the library", "read me a book", "Can you read me a book please?", "what books do you have", "let's read a book together", "Add a book", "open an epub", "okay so, show my bookshelf"]) assert.deepEqual(ask(said), { action: "shelf" }, said);
});
test("a book is opened by its name, and read aloud when that is what was asked", () => {
  for (const [said, id, aloud, fresh] of [["read me A Christmas Carol", "christmas-carol", true, false], ["Read Alice in Wonderland to me", "alice", true, false], ["open the wizard of oz", "wizard-of-oz", false, false], ["I want to read Sherlock Holmes", "sherlock-holmes", false, false],
    ["can you read The Adventures of Sherlock Holmes aloud?", "sherlock-holmes", true, false], ["read us the wonderful wizard of oz from the beginning", "wizard-of-oz", true, true], ["read Alice’s Adventures in Wonderland from the start to me", "alice", true, true], ["keep reading a christmas carol", "christmas-carol", false, false],
    ["read The Long Winter", "abc", false, false], ["read me the book the long winter: a novel", "abc", true, false], ["read calendar", "cal", false, false]])
    assert.deepEqual((({ id, aloud, fresh }) => [id, aloud, fresh])(ask(said) ?? {}), [id, aloud, fresh], said);
});
test("going on with the book that is open", () => {
  for (const [said, aloud] of [["keep reading my book", false], ["go on with the book", false], ["read my book to me", true], ["read me my book", true], ["continue reading our book aloud", true], ["read me more of my book", true]]) assert.deepEqual(ask(said), { action: "go on", aloud }, said);
});
test("everything else goes on as it was said", () => {
  for (const said of ["read me the news", "read me my email", "read me Moby Dick", "open my calendar", "open calendar", "who wrote a christmas carol", "what is alice in wonderland about", "book a table for two", "recommend me a good book", "read me a story", "open the world", "take me to the library", "go to the library", "keep reading", "sing a christmas carol", "write a book about winter", "read me the last chapter of my thesis"]) assert.equal(ask(said), null, said);
  assert.equal(parseBookRequest("read me the long winter"), null, "a title counts only when it is on the shelf");
});
test("what she says fits what happens", () => {
  assert.match(bookAnswer({ action: "go on", aloud: true }), /no book open yet/); assert.match(bookAnswer({ action: "go on", aloud: true }, MINE), /Long Winter.*read it to you/);
  assert.equal(bookAnswer(ask("open the wizard of oz")), "Here is “The Wonderful Wizard of Oz”.");
});

const mobi = (code, sign = "BOOKMOBI") => { const bytes = new Uint8Array(200); bytes.set([...sign].map(letter => letter.charCodeAt(0)), 60); bytes[81] = 100; bytes[113] = code; return bytes; };
test("a locked book is told from an open one, and from what is no book", async () => {
  assert.deepEqual([kindOfBook(new Uint8Array([0x50, 0x4b, 3, 4])), kindOfBook(mobi(0)), kindOfBook(mobi(2)), kindOfBook(mobi(0, "TPZ3TPZ0")), kindOfBook(new TextEncoder().encode("%PDF-1.7")), kindOfBook(new Uint8Array())], ["epub", "mobi", "locked", "locked", "", ""]);
  await assert.rejects(openBook(mobi(2).buffer), { message: LOCKED }); await assert.rejects(openBook(new TextEncoder().encode("hello").buffer), /something else/);
  const reference = uri => `<encryption xmlns:enc="x"><enc:EncryptedData><enc:CipherData><enc:CipherReference URI="${uri}"/></enc:CipherData></enc:EncryptedData></encryption>`;
  assert.equal(lockedBy(reference("OEBPS/chapter1.xhtml"), []), true); assert.equal(lockedBy(reference("fonts/a.otf"), ["META-INF/encryption.xml"]), false, "scrambled fonts are no lock"); assert.equal(lockedBy(null, ["META-INF/license.lcpl"]), true); assert.equal(lockedBy(null, []), false);
});
test("names come out as words however a book writes them", () => {
  assert.deepEqual([plainName("  A\n Book "), plainName({ en: "One", de: "Eins" }), plainName([{ name: { en: "Ann" } }, { name: "Bo" }]), plainName(null), plainName({ name: "Cy" })], ["A Book", "One", "Ann, Bo", "", "Cy"]);
});
test("the number of a chapter is said as a number", () => {
  assert.deepEqual(["I", "XIV", "XL.", "Stave IV", "Chapter IX: The Sea", "The Lamp", "I Am Born", "Mix", "Book One"].map(text => spokenHeading(text)), ["Chapter 1", "Chapter 14", "Chapter 40", "Stave 4", "Chapter 9: The Sea", "The Lamp", "I Am Born", "Mix", "Book One"]);
  assert.equal(spokenHeading("III", "de"), "3");
});
test("a dropped book goes to the books", () => {
  assert.equal(kindOf({ name: "Dune.EPUB" }), "book"); assert.equal(planDrop([{ name: "a.azw3" }]).to, "book"); assert.equal(planDrop([{ name: "a.epub" }, { name: "b.mobi" }]).to, "nowhere"); assert.equal(isBook("notes.txt"), false);
});

const box = (start = {}) => { const all = new Map(Object.entries(start)); return { all, getItem: key => all.get(key) ?? null, setItem: (key, value) => all.set(key, value), removeItem: key => all.delete(key) }; };
const disk = () => { const all = new Map(); return { all, put: async (id, file) => { all.set(id, file); }, get: async id => all.get(id), remove: async id => { all.delete(id); }, tidy: async (keep = () => []) => { for (const id of [...all.keys()]) if (!keep().includes(id)) all.delete(id); } }; };
test("the place in a book is kept, and comes back", async () => {
  let clock = 100; const storage = box(), files = disk(), shelf = createShelf({ storage, files, now: () => clock++ });
  assert.equal(shelf.last(), null); assert.equal(shelf.all().length, CLASSICS.length);
  await shelf.add({ id: "abc", title: "Mine", author: "Me", file: "bytes", cover: "" }); shelf.keep("alice", { part: 3, line: 12, done: .4 }); shelf.keep("abc", { part: 1, line: 2, done: .1 }); shelf.keep("nobody", { part: 1, line: 1, done: 1 });
  const again = createShelf({ storage, files }); assert.deepEqual(again.all().slice(0, 2).map(book => [book.id, book.part, book.line]), [["abc", 1, 2], ["alice", 3, 12]]); assert.equal(again.last().id, "abc"); assert.equal(again.all().length, CLASSICS.length + 1);
  shelf.keep("abc", { part: 9, line: 9, done: 1 }); assert.equal(shelf.last().id, "alice", "a finished book is not the one to go on with");
  files.all.set("left-over", "x"); await shelf.tidy(); assert.deepEqual([...files.all.keys()], ["abc"]); await shelf.remove("abc"); assert.equal(files.all.size, 0); assert.equal(shelf.find("abc"), null);
});
test("a book there is no room for leaves nothing behind", async () => {
  const files = disk(), full = { ...box(), setItem() { throw new Error("full"); } }, shelf = createShelf({ storage: full, files });
  await assert.rejects(shelf.add({ id: "abc", title: "T", author: "", file: "b", cover: "" }), /no room/); assert.equal(files.all.size, 0); assert.equal(shelf.find("abc"), null);
  await assert.rejects(createShelf({ storage: box(), files: { ...files, put: async () => { throw new Error("quota"); } } }).add({ id: "abc", title: "T", author: "", file: "b", cover: "" }), /no room/);
});
test("a damaged list is an empty shelf, and strange entries are left out", () => {
  assert.deepEqual(readShelf("{nonsense"), { v: 1, size: 1, books: [] });
  const read = readShelf(JSON.stringify({ size: 99, books: [{ id: "alice", part: -4, line: 1.5, done: 7 }, { id: "../x", own: true }, { id: "unknown" }, null, { id: "alice" }] })); assert.deepEqual(read.books.map(({ id, part, line, done }) => [id, part, line, done]), [["alice", 0, 0, 1]]); assert.equal(read.size, 1); assert.equal(BOOKS_KEY, "athena.books.v1");
});
test("how far a place is into the book", () => { assert.equal(howFar([10, 30, 60], 1, 5, 10), .25); assert.equal(howFar([10, 30, 60], 2, 10, 10), 1); assert.equal(howFar([], 0, 0, 0), 0); });
test("the books and the reader that ship are the ones that were checked", () => {
  const hash = path => createHash("sha256").update(readFileSync(at(path))).digest("hex"), made = JSON.parse(readFileSync(at("../ui/vendor/books/books.json"), "utf8"));
  assert.deepEqual(made.map(({ id, title, author }) => ({ id, title, author })), CLASSICS.map(book => ({ ...book })));
  for (const book of made) assert.equal(hash(`../ui/vendor/books/${book.id}.epub`), book.sha256, book.id);
  const notices = readFileSync(at("../../../THIRD_PARTY_NOTICES.md"), "utf8"); for (const file of ["epub.js", "epubcfi.js", "mobi.js", "vendor/zip.js", "vendor/fflate.js"]) assert.ok(notices.includes(hash(`../ui/vendor/foliate/${file}`)), file);
});
