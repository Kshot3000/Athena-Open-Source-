/**
 * BOOKS-1: what is inside a book. foliate-js (MIT, ui/vendor/foliate) finds the
 * chapters of an EPUB or a Kindle file. Nothing of the book is put on the page
 * as it is: every chapter is built anew out of plain paragraphs, headings and
 * pictures, so scripts, styles, frames and addresses in a book never run or load.
 */
export const BOOK_ACCEPT = ".epub,.mobi,.azw3,.azw,.prc,application/epub+zip,application/x-mobipocket-ebook,application/vnd.amazon.ebook,application/octet-stream";
export const isBook = name => /\.(?:epub|mobi|azw3?|prc)$/i.test(String(name ?? ""));
export const BOOK_BYTES = 150 * 1024 * 1024;
const TEXT_BYTES = 24 * 1024 * 1024, PICTURE_BYTES = 16 * 1024 * 1024;
export const LOCKED = "This book is locked by the shop it came from, so only the shop's own app can open it.";
/** Project Gutenberg puts its own words before and after a book. These name the first line behind the one and the first of the other. */
export const BEFORE = "#before", AFTER = "#after";
const NOT_A_BOOK = "I can open EPUB, MOBI and AZW3 books. This file is something else, or it is damaged.";

/** "epub", "mobi", "locked" or "" from the first bytes of a file. */
export function kindOfBook(bytes) {
  const word = (from, to) => String.fromCharCode(...bytes.subarray(from, to)), long = at => (bytes[at] << 24 | bytes[at + 1] << 16 | bytes[at + 2] << 8 | bytes[at + 3]) >>> 0;
  if (word(0, 4) === "PK\x03\x04") return "epub";
  if (word(60, 68) === "TPZ3TPZ0" || word(0, 3) === "TPZ" || /^\xeaDRMION/.test(word(0, 7))) return "locked";
  if (word(60, 68) !== "BOOKMOBI") return "";
  // The first record says whether the words are encrypted.
  const first = long(78); return first + 14 <= bytes.length && (bytes[first + 12] << 8 | bytes[first + 13]) !== 0 ? "locked" : "mobi";
}
/** Fonts may be scrambled in any book. When its pages are, a shop has locked it. */
export const lockedBy = (encryption, names) => names.some(name => /^META-INF\/(?:rights\.xml|license\.lcpl)$/i.test(name)) || /<(?:\w+:)?CipherReference\b[^>]*\bURI\s*=\s*["'][^"']+\.(?:x?html?|xml|opf|ncx)["']/i.test(encryption ?? "");

/** A name in a book is a word, a list, or one word for each language. */
export function plainName(value) {
  if (typeof value === "string") return value.replace(/\s+/g, " ").trim();
  if (Array.isArray(value)) return value.map(plainName).filter(Boolean).slice(0, 3).join(", ");
  if (value && typeof value === "object") return plainName(value.name ?? Object.values(value).find(each => typeof each === "string") ?? "");
  return "";
}

const ROMAN = /^(?=[IVXLC])(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})$/, VALUE = { I: 1, V: 5, X: 10, L: 50, C: 100 };
const count = roman => [...roman].reduce((sum, letter, at) => sum + (VALUE[letter] < (VALUE[roman[at + 1]] ?? 0) ? -VALUE[letter] : VALUE[letter]), 0);
/** A heading as it is said: "I" is a number there, not a person. */
export function spokenHeading(text, language = "en") {
  const said = text.trim().replace(/[.:]$/, "");
  if (ROMAN.test(said)) return /^en\b|^$/i.test(language) ? `Chapter ${count(said)}` : String(count(said));
  return text.replace(/^(\p{L}+ )([IVXLC]+)(?=$|[.:, ])/u, (whole, word, roman) => ROMAN.test(roman) && /^(?:chapter|stave|part|book|act|scene|volume|canto|letter|section|kapitel|teil|chapitre|partie|livre|capítulo|parte|libro|capitolo) $/i.test(word) ? word + count(roman) : whole);
}

const INLINE = new Map(Object.entries({ em: "em", i: "i", cite: "i", dfn: "i", var: "i", b: "b", strong: "strong", small: "small", sup: "sup", sub: "sub", u: "u", s: "s", del: "s", code: "code", q: "q", a: "", span: "", font: "", abbr: "", time: "", bdo: "", bdi: "", big: "", label: "", kbd: "code", samp: "code", tt: "code", ins: "", mark: "", ruby: "", rb: "", wbr: "", nobr: "", acronym: "", strike: "s" }));
const GONE = new Set("script style template noscript iframe frame frameset object embed applet audio video source track canvas form input button select textarea option head title link meta base map area math rt rp param dialog portal".split(" "));
const KEPT = new Set(["blockquote", "ul", "ol", "li", "table", "tbody", "thead", "tfoot", "tr"]);
const nameOf = node => node.localName?.toLowerCase().replace(/^.*:/, "") ?? "";
const elementsIn = node => [...node.childNodes].filter(child => child.nodeType === 1);
const isPicture = name => name === "img" || name === "image" || name === "svg";
const flat = node => { const name = nameOf(node); return GONE.has(name) || name === "br" || isPicture(name) || INLINE.has(name) && elementsIn(node).every(flat); };

/**
 * One chapter, built anew in `document`.
 * @param from the chapter as the book has it, never put on the page
 * @param wanted elements of it that the contents lead to, each with the names they go by
 * @returns {{ body: DocumentFragment, lines: HTMLElement[], pictures: {node: HTMLImageElement, source: Element}[], found: Map<string, HTMLElement> }}
 */
export function buildChapter(from, document, wanted = new Map()) {
  const body = document.createDocumentFragment(), pictures = [], make = tag => document.createElement(tag);
  let waiting = []; const found = new Map();
  // What the contents lead to is the line it stands in, or the next one.
  const reach = (node, line) => { const names = wanted.get(node); if (!names) return; if (line) for (const name of names) found.set(name, line); else waiting.push(...names); };
  const line = (tag, into) => { const node = make(tag); node.className = "book-line"; into.append(node); for (const name of waiting) found.set(name, node); waiting = []; return node; };
  function picture(source, into) {
    const name = nameOf(source), inside = name === "svg" ? [...source.getElementsByTagName("*")].find(node => nameOf(node) === "image") : source;
    if (!inside) return;
    const node = make("img"); node.alt = (source.getAttribute("alt") ?? "").trim().slice(0, 400); node.hidden = true; into.append(node); pictures.push({ node, source: inside });
  }
  function inline(node, into) {
    for (const child of node.childNodes) {
      if (child.nodeType === 3 || child.nodeType === 4) { into.append(child.data); continue; }
      if (child.nodeType !== 1) continue;
      reach(child, into.closest?.(".book-line"));
      const name = nameOf(child);
      if (GONE.has(name) || child.hasAttribute("hidden")) continue;
      if (name === "br") into.append(make("br"));
      else if (isPicture(name)) picture(child, into);
      else { const tag = INLINE.get(name); if (tag) { const next = make(tag); into.append(next); inline(child, next); } else inline(child, into); }
    }
  }
  function blocks(node, into) {
    let loose = null; const open = () => loose ??= line("p", into);
    for (const child of node.childNodes) {
      if (child.nodeType === 3 || child.nodeType === 4) { if (loose || child.data.trim()) open().append(child.data); continue; }
      if (child.nodeType !== 1) continue;
      if (!(INLINE.has(nameOf(child)) && flat(child))) reach(child);
      const name = nameOf(child);
      if (GONE.has(name) || child.hasAttribute("hidden")) continue;
      if (name === "br") { loose?.append(make("br")); continue; }
      if (isPicture(name) && !loose) { const box = make("figure"); into.append(box); picture(child, box); continue; }
      if (INLINE.has(name) && flat(child) || isPicture(name)) { const holder = { childNodes: [child] }; inline(holder, open()); continue; }
      loose = null;
      if (name === "hr") into.append(make("hr"));
      else if (/^h[1-6]$/.test(name)) inline(child, line(name < "h3" ? "h3" : "h4", into));
      else if (name === "td" || name === "th") { const cell = make(name); into.append(cell); blocks(child, cell); }
      else if (KEPT.has(name)) { const next = make(name); into.append(next); blocks(child, next); }
      else if (elementsIn(child).every(flat)) {
        // A paragraph that is only a picture is that picture.
        const plain = line(name === "pre" ? "pre" : "p", into); if (nameOf(node) === "hgroup" || name === "figcaption") plain.classList.add("book-under"); inline(child, plain);
      } else blocks(child, into);
    }
  }
  const start = [...from.getElementsByTagName("*")].find(node => nameOf(node) === "body") ?? from.documentElement;
  reach(start);
  if (start) blocks(start, body);
  const lines = [], empty = new Set();
  for (const node of body.querySelectorAll(".book-line")) {
    const words = node.textContent.replace(/[\s\u00a0\u200b]+/g, "");
    if (words) {
      // What led to an empty line leads to this one.
      if (empty.size) { for (const [name, to] of found) if (empty.has(to)) found.set(name, node); empty.clear(); }
      lines.push(node); continue;
    }
    empty.add(node);
    const drawn = node.querySelectorAll("img");
    if (drawn.length) { const box = make("figure"); box.append(...drawn); node.replaceWith(box); } else node.remove();
  }
  for (const node of [...body.querySelectorAll("li,blockquote,ul,ol,table")].reverse()) if (!node.textContent.trim() && !node.querySelector("img")) node.remove();
  for (const [at, node] of lines.entries()) { node.dataset.line = at; node.dir = "auto"; }
  // Nothing came after it.
  for (const [name, node] of found) if (!node.isConnected && !body.contains(node)) found.delete(name);
  return { body, lines, pictures, found };
}

const PICTURES = [["image/png", [0x89, 0x50, 0x4e, 0x47]], ["image/jpeg", [0xff, 0xd8, 0xff]], ["image/gif", [0x47, 0x49, 0x46]], ["image/bmp", [0x42, 0x4d]], ["image/webp", [0x52, 0x49, 0x46, 0x46]]];
/** A picture as an address the page may show. As an image, an SVG can neither run nor load anything. */
async function pictureAddress(blob) {
  if (!blob || !blob.size || blob.size > PICTURE_BYTES) return "";
  const head = new Uint8Array(await blob.slice(0, 256).arrayBuffer()), type = PICTURES.find(([, marks]) => marks.every((mark, at) => head[at] === mark))?.[0] ?? (/^\s*(?:\ufeff)?<(?:\?xml|svg|!--|!doctype)/i.test(new TextDecoder().decode(head)) ? "image/svg+xml" : "");
  if (!type) return "";
  return new Promise(done => { const reader = new FileReader(); reader.onload = () => done(String(reader.result)); reader.onerror = () => done(""); reader.readAsDataURL(blob.slice(0, blob.size, type)); });
}

async function unzip(blob) {
  const { configure, ZipReader, BlobReader, TextWriter, BlobWriter } = await import("./vendor/foliate/vendor/zip.js");
  configure({ useWebWorkers: false });
  const entries = await new ZipReader(new BlobReader(blob)).getEntries(), all = new Map(entries.map(entry => [entry.filename, entry]));
  // A small file can unpack to more than a phone holds.
  const take = (name, most, writer) => { const entry = all.get(name); if (!entry || entry.directory) return null; if (entry.uncompressedSize > most) throw new Error("A part of this book is too large to open."); return entry.getData(writer()); };
  return { names: [...all.keys()], loadText: name => take(name, TEXT_BYTES, () => new TextWriter()), loadBlob: (name, type) => take(name, PICTURE_BYTES, () => new BlobWriter(type)), getSize: name => all.get(name)?.uncompressedSize ?? 0 };
}

/**
 * Opens a book.
 * @param buffer the file, as an ArrayBuffer
 * @returns title, author, language, `sizes` of its parts, `contents` ({ label, level, part, href }), the part to `start` with,
 *   `cover()` and `chapter(part, document)`, which is what buildChapter gives, with `address(source)` for its pictures
 */
export async function openBook(buffer, name = "") {
  const bytes = new Uint8Array(buffer), kind = kindOfBook(bytes);
  if (kind === "locked") throw new Error(LOCKED);
  if (!kind) throw new Error(NOT_A_BOOK);
  const blob = new Blob([bytes]); let book;
  try {
    if (kind === "epub") {
      const files = await unzip(blob);
      if (lockedBy(await files.loadText("META-INF/encryption.xml"), files.names)) throw Object.assign(new Error(LOCKED), { told: true });
      const { EPUB } = await import("./vendor/foliate/epub.js"); book = await new EPUB(files).init();
    } else {
      const [{ MOBI }, { unzlibSync }] = await Promise.all([import("./vendor/foliate/mobi.js"), import("./vendor/foliate/vendor/fflate.js")]); book = await new MOBI({ unzlib: unzlibSync }).open(blob);
    }
  } catch (error) { if (error?.told) throw error; console.warn("Book", error); throw new Error(NOT_A_BOOK); }
  const parts = (book.sections ?? []).map((section, part) => ({ section, part })).filter(({ section }) => typeof section.createDocument === "function");
  if (!parts.length) throw new Error(NOT_A_BOOK);
  const place = new Map(parts.map(({ part }, at) => [part, at]));
  const resolve = async href => { try { const to = href ? await book.resolveHref(href) : null, at = to ? place.get(to.index) : undefined; return at === undefined ? null : { part: at, anchor: to.anchor }; } catch { return null; } };
  const contents = [];
  const list = async (items, level) => { for (const item of items ?? []) { if (contents.length >= 1000) return; const label = plainName(item.label), to = await resolve(item.href); if (to && label) contents.push({ label: label.slice(0, 200), level: Math.min(level, 3), part: to.part, href: item.href }); await list(item.subitems, level + 1); } };
  await list(book.toc, 0);
  const begins = (book.landmarks ?? []).find(mark => mark.type?.some?.(type => /^(?:bodymatter|text|start)$/i.test(type))), start = (await resolve(begins?.href))?.part ?? 0;

  async function documentOf({ section }) {
    let from = await section.createDocument();
    // Pages that are not clean XML are read the way a browser reads a web page.
    if (from?.getElementsByTagName("parsererror").length) {
      if (kind === "epub") from = new DOMParser().parseFromString(await book.loadText(section.id) ?? "", "text/html");
      else { await section.load(); from = await section.createDocument(); }
    }
    return from;
  }
  async function address(source, part) {
    try {
      const link = source.getAttribute("src") ?? source.getAttribute("href") ?? source.getAttributeNS("http://www.w3.org/1999/xlink", "href") ?? source.getAttribute("xlink:href") ?? "";
      if (kind === "mobi") {
        const record = source.getAttribute("recindex"); if (record) return await pictureAddress(new Blob([await book.mobi.loadResource(Number(record) - 1)]));
        return /^kindle:embed:/i.test(link) ? await pictureAddress((await book.loadResourceBlob(link))[0]) : "";
      }
      if (/^data:image\//i.test(link)) return link.length < PICTURE_BYTES ? link : "";
      const path = link && !/^\w+:/.test(link) ? parts[part].section.resolveHref(link) : ""; return path ? await pictureAddress(await book.loadBlob(decodeURI(path))) : "";
    } catch { return ""; }
  }
  return {
    title: plainName(book.metadata?.title).slice(0, 200) || String(name).replace(/\.[^.]*$/, "").slice(0, 200) || "Book", author: plainName(book.metadata?.author).slice(0, 200),
    language: String([book.metadata?.language].flat()[0] ?? "").slice(0, 20), sizes: parts.map(({ section }) => Math.max(1, Number(section.size) || 1)), contents, start,
    async cover() { try { return await pictureAddress(await book.getCover?.()); } catch { return ""; } },
    async chapter(part, document) {
      const from = await documentOf(parts[part]), wanted = new Map();
      for (const { href } of contents.filter(item => item.part === part)) { try { const node = (await resolve(href))?.anchor(from); if (node?.nodeType === 1) wanted.set(node, [...wanted.get(node) ?? [], href]); } catch { /* the chapter's own beginning */ } }
      const at = name => [...from.getElementsByTagName("*")].find(node => node.getAttribute("id") === name), mark = (node, name) => { if (node) wanted.set(node, [...wanted.get(node) ?? [], name]); };
      mark(at("pg-header")?.nextElementSibling, BEFORE); mark(at("pg-footer"), AFTER);
      return { ...buildChapter(from, document, wanted), address: source => address(source, part) };
    },
    close() { try { book.destroy?.(); } catch { /* nothing to let go of */ } },
  };
}
