/**
 * PDF-PAGES-1: the work on the files themselves, with no DOM. A list of pages
 * goes in, one new PDF comes out. The files that were opened are never changed.
 *
 * Writing is done by pdf-lib (ui/vendor/pdf-lib), loaded when the page is first
 * used. A photo becomes a PDF of one page, so everything after that is a page.
 */
import { fillForm } from "./pdf-form.mjs";
export const PDF_LIMITS = Object.freeze({ bytes: 80 * 1024 * 1024, pages: 500, side: 842 });

let library;
export const pdfLibrary = () => library ??= import("./vendor/pdf-lib/pdf-lib.min.mjs").catch(error => { library = undefined; throw error; });

const turned = angle => ((Math.round(angle / 90) * 90) % 360 + 360) % 360;
let next = 0;
/** One page in the list. `turn` is what the owner added to how the page stood. */
export const newPage = (source, index) => Object.freeze({ id: `p${++next}`, source, index, turn: 0, marks: Object.freeze([]) });
const change = (page, what) => Object.freeze({ ...page, ...what });

// ── The list of pages. Each of these gives a new list. ───────
export const turnPages = (pages, ids, by = 90) => pages.map(page => ids.has(page.id) ? change(page, { turn: turned(page.turn + by) }) : page);
export const withoutPages = (pages, ids) => pages.filter(page => !ids.has(page.id));
export const markPage = (pages, id, marks) => pages.map(page => page.id === id ? change(page, { marks: Object.freeze([...marks]) }) : page);
/** The chosen pages one place earlier (-1) or later (1), together, stopping at the ends. */
export function shiftPages(pages, ids, way) {
  const list = [...pages], order = list.map((_, at) => at); if (way > 0) order.reverse();
  for (const at of order) { const to = at + way; if (ids.has(list[at].id) && list[to] && !ids.has(list[to].id)) [list[at], list[to]] = [list[to], list[at]]; }
  return list;
}
/** The chosen pages, in their order, put before the page `before` (or at the end). */
export function movePages(pages, ids, before) {
  if (before && ids.has(before)) return pages;
  const moved = pages.filter(page => ids.has(page.id)), rest = withoutPages(pages, ids), at = before ? rest.findIndex(page => page.id === before) : rest.length;
  return [...rest.slice(0, at < 0 ? rest.length : at), ...moved, ...rest.slice(at < 0 ? rest.length : at)];
}

/** A file name Windows and Android both take: the first file's name, and that it is a new one. */
export function newName(name, how = "new") {
  // eslint-disable-next-line no-control-regex
  const stem = String(name ?? "").replace(/\.[a-z\d]{2,4}$/i, "").replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, " ").replace(/\s+/g, " ").replace(/^[. ]+|[. ]+$/g, "").slice(0, 90).trim();
  return `${stem || "PDF"} (${how}).pdf`;
}

// ── Page numbers (PDF-LOCK-1) ─────────────────────────────────
/** How the pages are numbered now, or null: {place: "middle"|"right"|"top", of, skip}. The pages carry it, so Undo does too. */
export const numbersOf = pages => pages.find(page => page.number)?.number.style ?? null;
/**
 * The list with each page's number where it now belongs, or without any. A
 * page whose number stays the same stays the same page.
 * @param put (page, text, style) => {x, y, w, h, size, up}, in the page's own measure
 */
export function numberPages(pages, style, put) {
  return pages.map((page, at) => {
    const text = !style || style.skip && at === 0 ? "" : style.of ? `${at + 1} / ${pages.length}` : String(at + 1);
    const number = text ? Object.freeze({ kind: "text", ink: "#333333", text, style, ...put(page, text, style) }) : null;
    return JSON.stringify(number) === JSON.stringify(page.number ?? null) ? page : change(page, { number });
  });
}

// ── Words across the pages, and pages as pictures (PDF-PICTURES-1) ──
/** The watermark the pages carry, {text}, or null. Like the numbers it belongs to the pages, so Undo takes it too. */
export const stampOf = pages => pages.find(page => page.stamp)?.stamp.style ?? null;
/** The list with the same words across every page, or without any. @param put (page, text) => {x, y, w, h, size, up} */
export function stampPages(pages, style, put) {
  return pages.map(page => {
    const stamp = style?.text ? Object.freeze({ kind: "text", ink: "#7b8494", clear: .3, text: style.text, style, ...put(page, style.text) }) : null;
    return JSON.stringify(stamp) === JSON.stringify(page.stamp ?? null) ? page : change(page, { stamp });
  });
}
/** How large and how steep words lie from corner to corner. `long` is how long they are at size 1. Short ones do not fill the page. */
export function acrossPage(width, height, long) {
  const at = Math.atan2(height, width), cos = Math.cos(at), sin = Math.sin(at), tall = 1.2;
  return { size: Math.min(.9 * width / (long * cos + tall * sin), .9 * height / (long * sin + tall * cos), Math.min(width, height) / 4), tilt: at * 180 / Math.PI };
}
export const PICTURES = Object.freeze({ jpg: Object.freeze({ mime: "image/jpeg", quality: .9, dots: 200, side: 4000 }), png: Object.freeze({ mime: "image/png", dots: 300, side: 5000 }) });
/** Dots for each point of the page: 200 to the inch to look at, 300 to print. A poster stays at what a phone can still draw. */
export const pictureScale = (width, height, kind) => Math.min(PICTURES[kind].dots / 72, PICTURES[kind].side / Math.max(width, height));
/** "Lease page 03.jpg": with its zero, so that a folder shows the pages in order. */
export const pictureName = (name, at, of, kind) => `${newName(name, "x").slice(0, -8)} page ${String(at).padStart(String(of).length, "0")}.${kind}`;

// ── Files in ─────────────────────────────────────────────────
/** Opens a file for writing. `password` "" also opens one that is only locked against changes. */
export async function openForWriting(bytes, password = "") {
  const { PDFDocument } = await pdfLibrary();
  const file = await PDFDocument.load(bytes, { password, updateMetadata: false, throwOnInvalidObject: false });
  file.getPageCount(); // throws when there is no PDF behind the first line
  return file;
}
/** One photo (JPEG or PNG bytes) as a PDF of one page in the photo's own shape, its long side that of A4. */
export async function photoPdf(bytes, { png = false } = {}) {
  const { PDFDocument } = await pdfLibrary(), made = await PDFDocument.create({ updateMetadata: false }), photo = await (png ? made.embedPng(bytes) : made.embedJpg(bytes));
  const { width, height } = photo.scale(PDF_LIMITS.side / Math.max(photo.width, photo.height));
  made.addPage([width, height]).drawImage(photo, { x: 0, y: 0, width, height });
  return made.save();
}

// ── What is black is gone (PDF-BLACKOUT-1) ─────────────────────
/** Such a page is saved as a picture: there is nothing under its boxes. */
export const isBlacked = page => page.marks.some(mark => mark.kind === "cover");
/** The list with these boxes on its pages. @param found Map: page id → boxes {x, y, w, h, up} */
export const coverPages = (pages, found) => pages.map(page => found.get(page.id)?.length ? change(page, { marks: Object.freeze([...page.marks, ...found.get(page.id).map(box => Object.freeze({ kind: "cover", ...box }))]) }) : page);

/**
 * Empties everything in the opened file that the pages to keep do not show. A
 * PDF holds on to more than can be seen: a link keeps the page it leads to, and
 * many programs give all pages one shared list of pictures. So what the kept
 * pages draw is followed, and only that stays.
 * @param keep the places of the pages that stay
 * @returns false when it cannot be told what a page draws. Nothing is changed then.
 */
export function keepOnly(file, keep, lib) {
  const { PDFName, PDFDict, PDFArray, PDFRef, PDFStream, PDFRawStream, PDFPageLeaf, PDFPageTree, PDFCatalog, PDFNull, decodePDFRawStream } = lib, { context } = file, latin = new TextDecoder("latin1");
  const named = text => text.replace(/#([\da-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16))), names = new Set(), read = new Set(), leaves = file.getPages();
  /** The names a drawing uses: "/Im1 Do". */
  const readNames = stream => {
    if (!(stream instanceof PDFStream) || read.has(stream)) return; read.add(stream);
    const bytes = stream instanceof PDFRawStream ? decodePDFRawStream(stream).decode() : stream.getUnencodedContents(); for (const [, name] of latin.decode(bytes).matchAll(/\/([^\s/<>[\](){}%]+)/g)) names.add(named(name));
  };
  // Where a page or a note on it leads away: another page, the whole of a form, an article, a tree that describes the document.
  // Only there: a font or a letter may well be called /P.
  const AWAY = new Set(["Parent", "P", "Dest", "AA", "B", "IRT", "Popup", "StructParent", "StructParents", "PieceInfo", "Metadata", "Thumb"]);
  let kept;
  const follow = (value, from = "") => {
    if (value instanceof PDFRef) { if (kept.has(value)) return; const there = context.lookup(value); if (there instanceof PDFPageLeaf || there instanceof PDFPageTree || there instanceof PDFCatalog) return; kept.add(value); value = there; }
    if (value instanceof PDFArray) { for (const each of value.asArray()) follow(each, from); return; }
    if (value instanceof PDFStream) {
      // A picture has bytes of its own; anything else that names things is a drawing.
      const kind = String(value.dict.lookup(PDFName.of("Subtype"))); if (kind === "/Form" || value.dict.has(PDFName.of("Resources")) || value.dict.has(PDFName.of("PatternType")) || from === "CharProcs") readNames(value);
      value = value.dict; from = "";
    }
    if (!(value instanceof PDFDict)) return;
    for (const [key, each] of value.entries()) {
      const name = named(String(key).slice(1));
      if (from === "Annots" && (AWAY.has(name) || name === "A" && String(context.lookup(each)?.lookup?.(PDFName.of("S"))) !== "/URI")) continue;
      if (name === "Resources") things(each); else follow(each, name === "CharProcs" || from === "CharProcs" ? "CharProcs" : "");
    }
  };
  /** Fonts and colours stay. Pictures, and notes on the drawing, only when a kept page names them. */
  const things = value => {
    if (value instanceof PDFRef) kept.add(value); const dict = context.lookup(value); if (!(dict instanceof PDFDict)) return;
    for (const [key, each] of dict.entries()) {
      if (!/^\/(?:XObject|Properties)$/.test(String(key))) { follow(each); continue; }
      if (each instanceof PDFRef) kept.add(each); const list = context.lookup(each); if (list instanceof PDFDict) for (const [name, one] of list.entries()) if (names.has(named(String(name).slice(1)))) follow(one);
    }
  };
  try {
    for (const at of keep) { const inside = leaves[at].node.Contents(); for (const each of inside instanceof PDFArray ? inside.asArray() : [inside]) readNames(context.lookup(each)); }
    // A drawing inside a drawing can name more, so it is followed until nothing new comes.
    for (let many = -1; many !== names.size;) { many = names.size; kept = new Set(); for (const at of keep) { const { node } = leaves[at]; things(node.getInheritableAttribute(PDFName.of("Resources"))); for (const size of ["MediaBox", "CropBox", "Rotate"]) follow(node.getInheritableAttribute(PDFName.of(size))); for (const [key, each] of node.entries()) { const name = String(key).slice(1); if (!AWAY.has(name) && name !== "Resources") follow(each, name); } } }
  } catch { return false; }
  const stays = new Set([...keep].map(at => leaves[at].ref));
  for (const [ref, object] of context.enumerateIndirectObjects()) if (!kept.has(ref) && !stays.has(ref) && !(object instanceof PDFPageTree) && !(object instanceof PDFCatalog)) context.assign(ref, PDFNull);
  return true;
}

// ── One new PDF out ──────────────────────────────────────────
/**
 * Where a mark starts. A mark knows its middle in the page's own measure and
 * the way the page stood when it was put there (`up`), so it stays where it
 * is when the page is turned later. pdf-lib turns round the lower left corner.
 */
export function anchorOf({ x, y, w, h, up }) {
  const at = up * Math.PI / 180, exact = up % 90 ? value => value : Math.round, cos = exact(Math.cos(at)), sin = exact(Math.sin(at));
  return { x: x - (cos * w - sin * h) / 2, y: y - (sin * w + cos * h) / 2 };
}
/** From the lower left corner of a line of text to where its letters stand, as a part of its height. */
export const BASELINE = .21;

const OPEN_TO_ALL = Object.freeze({ printing: "highResolution", modifying: true, copying: true, annotating: true, fillingForms: true, contentAccessibility: true, documentAssembly: true });
/**
 * @param pages the list, in order
 * @param sources by name: {bytes, password}
 * @param picture (mark) => PNG bytes, for words the PDF's own letters cannot write
 * @param password when given, the new file opens only with it (AES-256)
 * @param flat (page) => {jpeg, width, height}, the page as it is seen: for pages with black boxes
 */
export async function buildPdf(pages, sources, picture, { password = "", flat = null } = {}) {
  if (!pages.length) throw new Error("There are no pages to save.");
  const lib = await pdfLibrary(), { PDFDocument, StandardFonts, degrees, rgb } = lib, out = await PDFDocument.create(), files = new Map(), pictures = new Map(), flats = new Set(pages.filter(isBlacked).map(page => page.id)), black = flats.size > 0;
  let letters, known, title;
  for (const id of new Set(pages.filter(page => !flats.has(page.id)).map(page => page.source))) {
    const file = await openForWriting(sources.get(id).bytes, sources.get(id).password);
    // What was filled in has to stay when the page leaves its form behind.
    const answers = pages.find(page => page.source === id)?.answers; let hard = null;
    try { hard = fillForm(file, answers, lib); } catch { /* the page keeps the look it has */ }
    // Words the form's own letters cannot write, and a form that will not be written in: those pages go in as they are seen.
    if (answers && flat) for (const page of pages) if (page.source === id && (!hard || hard.has(page.index))) flats.add(page.id);
    title ??= file.getTitle(); files.set(id, file);
    // What was blacked out or taken out must not travel along with the pages that stay. Where that is not certain, those are pictures too.
    const mine = pages.filter(page => page.source === id), keep = new Set(mine.filter(page => !flats.has(page.id)).map(page => page.index));
    if (keep.size < file.getPageCount() && !keepOnly(file, keep, lib) && mine.some(page => flats.has(page.id))) { for (const page of mine) flats.add(page.id); files.delete(id); }
  }
  // Each file is copied in one go, so what its pages share (a font, a logo) is written once.
  const copies = new Map();
  for (const [id, file] of files) {
    const mine = pages.filter(page => page.source === id && !flats.has(page.id)), made = await out.copyPages(file, mine.map(page => page.index));
    mine.forEach((page, at) => copies.set(page.id, made[at]));
  }
  for (const page of pages) {
    if (flats.has(page.id)) { const { jpeg, width, height } = await flat(page); out.addPage([width, height]).drawImage(await out.embedJpg(jpeg), { x: 0, y: 0, width, height }); continue; }
    const sheet = out.addPage(copies.get(page.id)); if (page.turn) sheet.setRotation(degrees(turned(sheet.getRotation().angle + page.turn)));
    for (const mark of [...page.stamp ? [page.stamp] : [], ...page.marks, ...page.number ? [page.number] : []]) {
      const at = anchorOf(mark), rotate = degrees(mark.up), opacity = mark.clear ?? 1; let written = false;
      if (mark.kind === "text") {
        if (!mark.text.trim()) continue;
        letters ??= await out.embedFont(StandardFonts.Helvetica); known ??= new Set(letters.getCharacterSet());
        // A letter this font has not got would come out as a question mark.
        const text = mark.text.normalize("NFC");
        if ([...text].every(letter => known.has(letter.codePointAt(0)))) {
          const rise = mark.h * BASELINE, turn = mark.up * Math.PI / 180;
          sheet.drawText(text, { x: at.x - Math.sin(turn) * rise, y: at.y + Math.cos(turn) * rise, size: mark.size, font: letters, rotate, color: mark === page.number ? rgb(.2, .2, .2) : mark === page.stamp ? rgb(.48, .52, .58) : rgb(.04, .1, .32), ...opacity < 1 && { opacity } }); written = true;
        }
      }
      if (written) continue;
      const png = mark.png ?? await picture(mark);
      if (!pictures.has(png)) pictures.set(png, await out.embedPng(png));
      sheet.drawImage(pictures.get(png), { x: at.x, y: at.y, width: mark.w, height: mark.h, rotate, ...opacity < 1 && { opacity } });
    }
  }
  // The title can hold the very name that was covered.
  if (title && !black) out.setTitle(title); out.setProducer("Athena"); out.setCreator("Athena");
  // One password for everything: who can open the file may also print and copy. Some readers would say no to that otherwise.
  if (password) out.encrypt({ userPassword: password, ownerPassword: password, algorithm: "AES-256", permissions: OPEN_TO_ALL });
  return out.save();
}
