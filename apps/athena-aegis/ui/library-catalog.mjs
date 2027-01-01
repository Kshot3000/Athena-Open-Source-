/**
 * LIBRARY-1: the list of free books. It ships with Athena (ui/vendor/library, made
 * by release/build_library.mjs), so looking for a book sends nothing anywhere. A
 * line is a book: number, title, author, languages, kinds, subjects. The most
 * read come first. The textbooks lie in a list of their own, with where they are.
 */
import { plain } from "./book-source.mjs";

/** The kinds of books there are: `code` is what stands in the list, `words` how people say it. */
export const KINDS = Object.freeze([
  { id: "novels", code: "n", group: "fiction", label: "Novels", hue: 215, words: "novels?|classic novels?|classics?" },
  { id: "mystery", code: "m", group: "fiction", label: "Mystery and crime", hue: 268, words: "myster(?:y|ies)|crime|detective|thrillers?|whodunits?" },
  { id: "scifi", code: "f", group: "fiction", label: "Science fiction and fantasy", hue: 190, words: "sci-?fi|science[- ]fiction|fantasy" },
  { id: "adventure", code: "v", group: "fiction", label: "Adventure", hue: 150, words: "adventures?|westerns?|sea stor(?:y|ies)|war stor(?:y|ies)" },
  { id: "romance", code: "r", group: "fiction", label: "Romance", hue: 335, words: "romances?|romantic|love stor(?:y|ies)" },
  { id: "horror", code: "x", group: "fiction", label: "Horror and ghosts", hue: 5, words: "horror|ghost stor(?:y|ies)|ghosts?|scary|gothic" },
  { id: "humor", code: "u", group: "fiction", label: "Humor", hue: 45, words: "humou?r|funny|comedy|comic" },
  { id: "stories", code: "s", group: "fiction", label: "Short stories", hue: 235, words: "short stor(?:y|ies)|story collections?" },
  { id: "children", code: "k", group: "fiction", label: "For children", hue: 95, words: "children'?s|kids?'?|fairy ?tales?|picture" },
  { id: "myths", code: "y", group: "fiction", label: "Myths and legends", hue: 28, words: "myths?|mythology|legends?|folk ?(?:tales?|lore)|greek mythology" },
  { id: "poetry", code: "p", group: "fiction", label: "Poetry", hue: 300, words: "poetry|poems?|verse" },
  { id: "plays", code: "d", group: "fiction", label: "Plays", hue: 350, words: "plays?|drama|theat(?:er|re)" },
  { id: "textbooks", code: "t", group: "nonfiction", label: "Textbooks", hue: 200, words: "text ?books?|school|college|course" },
  { id: "history", code: "h", group: "nonfiction", label: "History", hue: 32, words: "history|historical" },
  { id: "lives", code: "b", group: "nonfiction", label: "Lives and memoirs", hue: 20, words: "biograph(?:y|ies)|autobiograph(?:y|ies)|memoirs?" },
  { id: "science", code: "c", group: "nonfiction", label: "Science and nature", hue: 165, words: "science|nature|math(?:s|ematics)?|biology|physics|chemistry|astronomy|animals?" },
  { id: "making", code: "e", group: "nonfiction", label: "Technology and making", hue: 210, words: "technology|engineering|crafts?|woodworking|inventions?" },
  { id: "thought", code: "o", group: "nonfiction", label: "Philosophy and mind", hue: 255, words: "philosophy|philosophical|psychology|ethics" },
  { id: "religion", code: "g", group: "nonfiction", label: "Religion", hue: 50, words: "religio(?:n|us)|spiritual|theology" },
  { id: "society", code: "l", group: "nonfiction", label: "Society, law and money", hue: 225, words: "politics|political|law|economics|business|society|finance" },
  { id: "arts", code: "a", group: "nonfiction", label: "Art and music", hue: 315, words: "art|music|architecture|painting" },
  { id: "home", code: "q", group: "nonfiction", label: "Cooking, home and health", hue: 18, words: "cook(?:ing|ery|book)?s?|gardening|health|medicine|housekeeping" },
  { id: "travel", code: "j", group: "nonfiction", label: "Travel", hue: 175, words: "travel|exploration" },
  { id: "words", code: "w", group: "nonfiction", label: "Language and reference", hue: 240, words: "language|reference|grammar|essays?" },
].map(Object.freeze));
export const GROUPS = Object.freeze([{ id: "fiction", label: "Fiction" }, { id: "nonfiction", label: "Nonfiction" }]);
const CODES = Object.fromEntries(GROUPS.map(({ id }) => [id, KINDS.filter(kind => kind.group === id).map(kind => kind.code)]));
const codesOf = kind => CODES[kind] ?? KINDS.filter(each => each.id === kind).map(each => each.code);

// 80,000 books in one go hold a phone still for a second. Read and prepared in short pieces, the page stays alive.
const PIECE = 9;                    // milliseconds of work between two breaths
const breath = () => new Promise(done => { if (!globalThis.MessageChannel || globalThis.document?.hidden) return setTimeout(done); const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); done(); }; port2.postMessage(0); });
/** Does `work` for every item. @returns whether it came to the end, false once `goOn` says no */
async function inPieces(list, work, goOn = () => true) {
  for (let i = 0, since = performance.now(); i < list.length; i++) {
    work(list[i], i);
    if (i % 64 === 63 && performance.now() - since > PIECE) { await breath(); if (!goOn()) return false; since = performance.now(); }
  }
  return true;
}
const linesOf = text => String(text).split("\n").filter(line => line && !line.startsWith("#"));
const bookOf = line => { const [id, title, author = "", languages = "en", kinds = "", subjects = ""] = line.split("\t"); return { id: `g${id}`, title, author, languages, kinds, subjects, plainTitle: undefined, plainAuthor: undefined, plainSubjects: ` ${subjects}` }; };
const textbookOf = line => { const [id, title, author = "", languages = "en", kinds = "t", subjects = "", licence = "", file = "", page = ""] = line.split("\t"); return { id: `t${id}`, title, author, languages, kinds, subjects, licence, file: !!file, page }; };
/** Textbooks have no count of readers. They stand after the best known books, those that open here before those that open as a web page. */
const inOrder = (read, taught) => [...read.slice(0, 400), ...taught.sort((a, b) => b.file - a.file), ...read.slice(400)];
/** @returns the books of the two lists, in the order they are shown when nothing is looked for */
export const readCatalog = (books, textbooks = "") => inOrder(linesOf(books).map(bookOf), linesOf(textbooks).map(textbookOf));

const ready = book => { book.plainTitle ??= ` ${plain(book.title)}`; book.plainAuthor ??= ` ${plain(book.author)}`; book.plainSubjects ??= ` ${plain(book.subjects)}`; };
const prepared = new WeakSet();
/** What the first search needs from every book, made in pieces while the page goes on. */
export async function readyToFind(books, goOn) { if (!prepared.has(books) && await inPieces(books, ready, goOn)) prepared.add(books); }

const LITTLE = new Set("the a an of and or in on to for by with about le la les de der die das und el los las il lo i".split(" "));
/** "volcanoes" finds "volcano", "stories" finds "story". */
const stem = word => word.length > 4 ? word.replace(/ies$/, "").replace(/(?:oes|es|s)$/, match => match === "oes" ? "o" : "") : word;

/**
 * @param books from readCatalog
 * @param wanted.query words of a title, an author or a subject
 * @param wanted.kind  a kind or a group, "" for all
 * @param wanted.language a code, "" for all
 */
export function findBooks(books, { query = "", kind = "", language = "" } = {}) {
  const codes = kind ? codesOf(kind) : null, asked = plain(query).replace(/^(?:world war|ww) ?(?:1|i|one)$|^first world war$|^great war$/, "world war 1914").replace(/^(?:world war|ww) ?(?:2|ii|two)$|^second world war$/, "world war 1939"), all = asked.split(" ").filter(Boolean), told = all.filter(word => !LITTLE.has(word)), words = (told.length ? told : all).map(stem);
  const fits = book => (!language || book.languages.split(" ").includes(language)) && (!codes || codes.some(code => book.kinds.includes(code)));
  if (!words.length) return books.filter(fits);
  let hits = search(words, asked);
  // "investing" finds what is about investments, and nothing about investigations.
  if (!hits.length && words.some(word => /.{4}ing$/.test(word))) hits = search(words.map(word => /.{4}ing$/.test(word) ? new RegExp(` ${word.slice(0, -3)}(?:s|ed|ment|ments|or|ors|er|ers)?(?= |$)`) : word), asked);
  return hits;

  function search(words, asked) {
    const hits = [];
    for (let at = 0; at < books.length; at++) {
      const book = books[at]; if (!fits(book)) continue;
      ready(book); const { plainTitle: title, plainAuthor: author, plainSubjects: subjects } = book;
      let score = 0;
      for (const word of words) { const has = typeof word === "string" ? text => text.includes(` ${word}`) : text => word.test(text), worth = has(title) ? 30 : has(author) ? 28 : has(subjects) ? 12 : 0; if (!worth) { score = -1; break; } score += worth; }
      if (score < 0) continue;
      score /= words.length;
      const name = title.slice(1); if (name === asked) score += 60; else if (name.startsWith(`${asked} `)) score += 22;
      if (author.slice(1) === asked) score += 70; else if (author.endsWith(` ${asked}`)) score += 45;
      // Of two that fit alike, the one more people read.
      hits.push([score - 6 * Math.log10(1 + at / 50), at, book]);
    }
    return hits.sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(([, , book]) => book);
  }
}
/** The languages there are, the most books first. */
export function languagesOf(books) { const count = new Map(); for (const book of books) for (const code of book.languages.split(" ")) count.set(code, (count.get(code) ?? 0) + 1); return [...count].filter(([code, many]) => code && many >= 20).sort((a, b) => b[1] - a[1]).map(([code]) => code); }

async function unpacked(response) {
  const bytes = new Uint8Array(await response.arrayBuffer());
  // Some servers unpack it on the way.
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return new TextDecoder().decode(bytes);
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
}
/** Loads the list once, when it is first needed. */
export function createCatalog(load = path => fetch(path)) {
  let coming = null;
  return { all: () => coming ??= (async () => {
    const got = await Promise.all(["books", "textbooks"].map(async name => { const answer = await load(`./vendor/library/${name}.txt.gz`); if (!answer.ok) throw new Error("missing"); return unpacked(answer); }));
    const [read, taught] = [[], []]; await inPieces(linesOf(got[0]), line => { read.push(bookOf(line)); }); await inPieces(linesOf(got[1]), line => { taught.push(textbookOf(line)); });
    return inOrder(read, taught);
  })().catch(error => { coming = null; console.warn("Library", error); throw new Error("The list of books is missing from this copy of Athena."); }) };
}
