/**
 * DOCS-READ-1: the text of a PDF or Word file, read on this device.
 *
 * PDF pages are read by PDF.js (ui/vendor/pdfjs) in its own worker, which is
 * stopped if a file takes too long. A .docx is a zip of XML, read here. Only
 * text comes out: no script, macro, link or picture in a file is ever run or
 * opened. Pages without text are listed, never guessed.
 *
 * READ-TEXT-1: a scanned page is a picture. Where the caller hands over a
 * reader (ui/text-reader.mjs), such pages are drawn and read by it.
 */
import { readyWords } from "./document-passages.mjs";
import { NOT_READ, decodeText, fileKind, otherFile, rtfText } from "./document-source.mjs";

export const DOCUMENT_LIMITS = Object.freeze({ bytes: 25 * 1024 * 1024, pages: 500, chars: 2_000_000, unzipped: 30 * 1024 * 1024, ms: 60_000, scans: 60 });
export const DOCUMENT_ACCEPT = ".pdf,.docx,.xlsx,.xls,.txt,.md,.csv,.tsv,.rtf,.json,.log,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export const isDocumentPath = path => /\.(?:pdf|docx?|rtf)$/i.test(String(path ?? "").trim());

// eslint-disable-next-line no-control-regex
const tidy = text => text.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u00ad\u200b\ufeff]/g, "")
  // Joined letters (the fi in "office", Arabic print shapes) become plain ones.
  .replace(/[\ufb00-\ufdff\ufe70-\ufefc]+/g, shapes => shapes.normalize("NFKC"))
  .replace(/[\u202a-\u202e\u2066-\u2069]/g, "").replace(/[ \t\u00a0]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

/**
 * @returns {Promise<{name:string, kind:"pdf"|"word"|"text", total:number,
 *   parts:{page:number|null, heading:string, text:string}[], unread:number[], scanned?:number[], partial:boolean}>}
 *   `scanned` are the pages whose text was read from a picture.
 *   `total` is the page count of a PDF and 0 otherwise. `unread` are pages with
 *   no text in them. `partial` says a limit cut the document short.
 */
export async function readDocument(name, bytes, options = {}) {
  if (!bytes?.length) throw new Error("This file is empty.");
  if (bytes.length > DOCUMENT_LIMITS.bytes) throw new Error("This file is over 25 MB. Choose a smaller one, or save the pages you need as a new file.");
  await readyWords();
  const kind = fileKind(bytes);
  if (kind === "ole") throw new Error(otherFile(/\.docx?$/i.test(name) ? "" : name) || "This is an old .doc file, or a Word file with a password. Open it in Word, remove any password and save it as .docx.");
  const read = kind === "pdf" ? await readPdf(bytes, options) : kind === "zip" ? await readWord(bytes, name) : readPlain(name, bytes, kind);
  read.parts = read.parts.filter(part => part.text);
  if (!read.parts.length) throw new Error(kind === "pdf"
    ? options.scans ? "Athena found no text she can read in this PDF, not even in its pictures." : "Athena found no readable text in this PDF. Its pages may be scanned pictures, which she cannot read here." : "There is no text in this file.");
  return { name: String(name || "Document").split(/[\\/]/).pop().replace(/[\p{Cc}\p{Cf}"]/gu, "").slice(0, 120) || "Document", ...read };
}

/** FILES-AS-THEY-ARE-1: text in any of the ways Windows writes it, and WordPad files without their codes. */
function readPlain(name, bytes, kind) {
  const text = ["text", "rtf"].includes(kind) ? decodeText(bytes) : null;
  if (text === null) throw new Error(otherFile(name, kind) || NOT_READ);
  const words = tidy(kind === "rtf" ? rtfText(text) : text);
  return { kind: "text", total: 0, unread: [], partial: words.length > DOCUMENT_LIMITS.chars, parts: [{ page: null, heading: "", text: words.slice(0, DOCUMENT_LIMITS.chars) }] };
}

// ── PDF ───────────────────────────────────────────────────────
let library;
export function loadPdf() {
  return library ??= import("./vendor/pdfjs/pdf.min.mjs").then(pdfjs => {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdfjs/pdf.worker.min.mjs", import.meta.url).href;
    return pdfjs;
  }, error => { library = undefined; throw error; });
}

async function readPdf(bytes, { ms = DOCUMENT_LIMITS.ms, onPage, scans = null, most = DOCUMENT_LIMITS.scans, onScan, signal } = {}) {
  const pdfjs = await loadPdf(), worker = new pdfjs.PDFWorker();
  let timer;
  const late = new Promise((_, stop) => { timer = setTimeout(() => stop(new Error("This PDF took too long to read, so Athena stopped. Try saving the pages you need as a new file.")), ms); });
  // The written pages are read by then. A scanned page has its own time.
  const work = pdfPages(pdfjs, worker, bytes, onPage, scans && { make: scans, most, onScan, signal, ms, begin: () => clearTimeout(timer) });
  // Losing the race must not leave an unhandled rejection behind.
  work.catch(() => {});
  try { return await Promise.race([work, late]); }
  catch (error) {
    if (error?.name === "PasswordException") throw new Error("This PDF has a password. Open it under PDF pages, type the password and save it there. Then choose that copy.");
    if (["InvalidPDFException", "FormatError", "UnknownErrorException", "MissingPDFException"].includes(error?.name)) throw new Error("This PDF is damaged and could not be opened.");
    throw error;
  } finally { clearTimeout(timer); worker.destroy(); }
}

async function pdfPages(pdfjs, worker, bytes, onPage, scans) {
  const assets = new URL("./vendor/pdfjs/", import.meta.url);
  const pdf = await pdfjs.getDocument({
    // PDF.js hands the bytes to its worker, which empties the caller's copy.
    data: bytes.slice(), worker, verbosity: 0, enableXfa: false, disableFontFace: true, useWasm: !!scans, useSystemFonts: false,
    cMapUrl: assets.protocol === "file:" ? decodeURIComponent(assets.pathname) + "cmaps/" : assets.href + "cmaps/", cMapPacked: true,
    ...(scans && { standardFontDataUrl: `${assets.href}standard_fonts/`, wasmUrl: `${assets.href}wasm/` }),
  }).promise;
  const parts = [], unread = [];
  let chars = 0, number = 1;
  for (; number <= Math.min(pdf.numPages, DOCUMENT_LIMITS.pages) && chars < DOCUMENT_LIMITS.chars; number++) {
    onPage?.(number, pdf.numPages);
    let text = "";
    // One broken page should not lose the others.
    try {
      const page = await pdf.getPage(number);
      text = tidy([pageLines((await page.getTextContent()).items), fieldLines(await page.getAnnotations())].filter(Boolean).join("\n\n"));
      page.cleanup();
    } catch (error) { if (worker.destroyed) throw error; }
    if (/[\p{L}\p{N}]/u.test(text) && !scrambled(text)) { parts.push({ page: number, heading: "", text }); chars += text.length; }
    else unread.push(number);
  }
  withoutRunningHeads(parts);
  const scanned = scans && unread.length ? await readScans(pdf, scans, parts, unread) : [];
  return { kind: "pdf", total: pdf.numPages, parts, unread, scanned, partial: number <= pdf.numPages };
}

/** The longest side a scanned page is drawn at: small print stays readable, and a page fits in a phone's memory. */
const SCAN_SIDE = 2200;
/**
 * Read the pages that are pictures. What was read moves from `unread` to
 * `parts`. "Stop", or a page that takes too long, ends it with what is there.
 */
async function readScans(pdf, { make, most, onScan, signal, ms, begin }, parts, unread) {
  const reader = make(), scanned = [], list = unread.slice(0, most);
  begin();
  const read = async number => {
    const page = await pdf.getPage(number), whole = page.getViewport({ scale: 1 }), viewport = page.getViewport({ scale: Math.min(4, SCAN_SIDE / Math.max(whole.width, whole.height)) });
    const canvas = document.createElement("canvas"); canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
    await page.render({ canvas, viewport }).promise; page.cleanup();
    const picture = await createImageBitmap(canvas); canvas.width = canvas.height = 0;
    return tidy((await reader.read(picture)).text);
  };
  let timer, stop;
  const ended = new Promise(done => { stop = () => done(null); });
  signal?.addEventListener("abort", stop, { once: true });
  try {
    for (const [at, number] of list.entries()) {
      if (signal?.aborted) break;
      onScan?.(at + 1, list.length);
      clearTimeout(timer); timer = setTimeout(stop, ms);
      // One page that cannot be drawn or read does not lose the others.
      const text = await Promise.race([read(number).catch(() => ""), ended]);
      if (text === null) break;
      if (/[\p{L}\p{N}]/u.test(text)) { parts.push({ page: number, heading: "", text }); scanned.push(number); }
    }
  } finally { clearTimeout(timer); signal?.removeEventListener("abort", stop); reader.end(); }
  parts.sort((a, b) => a.page - b.page);
  unread.splice(0, unread.length, ...unread.filter(number => !scanned.includes(number)));
  return scanned;
}

const SCRIPTS = ["Latin", "Greek", "Cyrillic", "Arabic", "Hebrew", "Devanagari", "Thai", "Hangul", "Han"].map(name => new RegExp(`\\p{Script=${name}}`, "gu"));
/**
 * Some PDFs print well but store the wrong letters. Such a page is mostly
 * symbols, or a mix of many alphabets. It counts as unreadable.
 */
export function scrambled(text) {
  const marks = text.replace(/\s/g, ""), letters = (marks.match(/\p{L}/gu) ?? []).length;
  if (marks.length < 120) return false;
  if ((marks.match(/[^\p{L}\p{M}\p{N}.,:;$€£%/()_|•·…-]/gu) ?? []).length > marks.length * .3) return true;
  const shares = SCRIPTS.map(script => (marks.match(script) ?? []).length / (letters || 1));
  return shares.filter(share => share > .02).length >= 4;
}

/** "ACME Handbook, page 12 of 200" stands on every page. It stays on the first one only, so that it takes no room and no question finds it. */
export function withoutRunningHeads(parts) {
  if (parts.length < 5) return parts;
  // Only the edges of a page, and no line with an amount: those of a statement are all alike.
  const key = line => { const text = line.trim(); return !text || text.length > 120 || /\d[.,]\d\d\b/.test(text) ? "" : /^\W*\d+\W*$|\b(?:page|seite|p[aá]gina|pagina|pag|p)\b\.? ?\d+/i.test(text) ? text.replace(/\d+/g, "#") : text; }, edge = (at, count) => at < 6 || at >= count - 6;
  const times = new Map(); for (const { text } of parts) { const lines = text.split("\n"); for (const name of new Set(lines.filter((_, at) => edge(at, lines.length)).map(key))) if (name) times.set(name, (times.get(name) ?? 0) + 1); }
  parts.forEach((part, at) => { if (!at) return; const lines = part.text.split("\n"), text = lines.filter((line, nr) => !edge(nr, lines.length) || (times.get(key(line)) ?? 0) < Math.max(4, parts.length * .6)).join("\n").replace(/\n{3,}/g, "\n\n").trim(); if (/[\p{L}\p{N}]/u.test(text)) part.text = text; });
  return parts;
}
/** Lines as printed, with a blank line where the page leaves a gap. */
function pageLines(items) {
  let out = "", last = null;
  for (const { str, hasEOL, transform, height } of items) {
    if (str?.trim()) {
      const y = transform[5], gap = last === null ? 0 : Math.abs(last.y - y);
      if (out && last && gap > 1.7 * Math.max(last.height, height || 0)) out = out.replace(/\s*$/, "\n\n");
      last = { y, height: height || last?.height || 10 };
    }
    out += str ?? "";
    if (hasEOL) out += "\n";
  }
  // A word cut by the margin is one word.
  return out.replace(/(\p{Ll})-\n(?=\p{Ll})/gu, "$1");
}

/** What was typed into a form is not part of the page's own text. */
function fieldLines(annotations) {
  const lines = [];
  for (const { subtype, fieldType, fieldName, alternativeText, fieldValue, checkBox, radioButton, password } of annotations) {
    if (subtype !== "Widget" || password || fieldType === "Sig") continue;
    const value = [fieldValue].flat().filter(v => typeof v === "string").join(", ").trim();
    if (!value || value === "Off") continue;
    const label = String(alternativeText || fieldName || "Field").replace(/\s+/g, " ").slice(0, 120);
    lines.push(`${label}: ${checkBox || radioButton ? `selected (${value})` : value}`);
  }
  return lines.length ? "Filled in on this page:\n" + [...new Set(lines)].join("\n") : "";
}

// ── Word ──────────────────────────────────────────────────────
const badZip = () => new Error("This Word file is damaged and could not be opened.");

/** The names in a zip and a reader for each, within one shared size limit. */
function openZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  for (const stop = Math.max(0, end - 65_535); end >= stop && view.getUint32(end, true) !== 0x06054b50; end--);
  if (end < 0 || view.getUint32(end, true) !== 0x06054b50) throw badZip();
  const entries = new Map(), utf8 = new TextDecoder();
  let at = view.getUint32(end + 16, true), room = DOCUMENT_LIMITS.unzipped;
  for (let i = view.getUint16(end + 10, true); i > 0; i--) {
    if (view.getUint32(at, true) !== 0x02014b50) throw badZip();
    const nameLength = view.getUint16(at + 28, true);
    entries.set(utf8.decode(bytes.subarray(at + 46, at + 46 + nameLength)).replace(/^\//, ""),
      { method: view.getUint16(at + 10, true), size: view.getUint32(at + 20, true), from: view.getUint32(at + 42, true) });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  const text = async name => {
    const entry = entries.get(name);
    if (!entry) return "";
    if (view.getUint32(entry.from, true) !== 0x04034b50) throw badZip();
    const start = entry.from + 30 + view.getUint16(entry.from + 26, true) + view.getUint16(entry.from + 28, true);
    const packed = bytes.subarray(start, start + entry.size);
    if (entry.method !== 0 && entry.method !== 8) throw badZip();
    const stream = entry.method ? new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate-raw")) : new Blob([packed]).stream();
    const reader = stream.getReader(), decoder = new TextDecoder();
    let out = "";
    // A tiny file can unpack to gigabytes, so count as it opens.
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return out + decoder.decode();
      if ((room -= value.length) < 0) { await reader.cancel(); throw new Error("This Word file is too large to read once opened."); }
      out += decoder.decode(value, { stream: true });
    }
  };
  return { names: [...entries.keys()], text };
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = text => text.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(\w+));/gi, (whole, hex, dec, name) => {
  if (name) return ENTITIES[name] ?? whole;
  const code = hex ? parseInt(hex, 16) : Number(dec);
  return code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff) ? String.fromCodePoint(code) : "\ufffd";
});

/** Paragraphs of a WordprocessingML part: {heading, text}. Deleted text stays out. */
export function wordParagraphs(xml) {
  const out = [];
  let paragraph = "", heading = false, listed = false, inText = false, skip = 0, cells = 0, row = [];
  const flush = () => {
    const text = paragraph.replace(/[ \t]+/g, " ").trim();
    if (text) cells ? row.push(text) : out.push({ heading, text: (listed && !heading ? "- " : "") + text });
    paragraph = ""; heading = listed = false;
  };
  for (const [, close, name, attributes, empty, text] of xml.matchAll(/<(\/?)(?:[\w.-]+:)?([\w.-]+)((?:[^<>"']|"[^"]*"|'[^']*')*?)(\/?)>|([^<]+)/g)) {
    if (text !== undefined) { if (inText && !skip) paragraph += decode(text); continue; }
    // Word writes a text box twice; the second copy is for old versions.
    if (name === "Fallback") { if (!empty) skip += close ? -1 : 1; continue; }
    if (skip) continue;
    if (name === "t") inText = !close && !empty;
    else if (name === "tab" && !close && !/\bval\s*=/.test(attributes) || name === "br" || name === "cr") paragraph += name === "tab" ? " " : "\n";
    else if (name === "noBreakHyphen") paragraph += "-";
    else if (name === "pStyle") heading ||= /val\s*=\s*["'](?:heading|title)/i.test(attributes);
    else if (name === "numPr" && !close) listed = true;
    else if (name === "p" && close) flush();
    else if (name === "tc" && !empty) { if (!close) cells++; else { cells = Math.max(0, cells - 1); if (!cells) row.push("\u0000"); } }
    else if (name === "tr" && close && !cells) {
      const line = row.join(" ").split("\u0000").map(cell => cell.trim()).slice(0, -1);
      if (line.some(Boolean)) out.push({ heading: false, text: line.join(" | ") });
      row = [];
    }
  }
  flush();
  return out;
}

async function readWord(bytes, name = "") {
  let zip;
  try { zip = openZip(bytes); } catch (error) { throw error instanceof RangeError ? badZip() : error; }
  const main = "word/document.xml";
  if (!zip.names.includes(main)) throw new Error(zip.names.some(one => one.startsWith("xl/")) ? otherFile(".xlsx") : zip.names.some(one => one.startsWith("ppt/")) ? otherFile(".pptx") : otherFile(/\.docx$/i.test(name) ? "" : name) || NOT_READ);
  let body;
  try { body = await zip.text(main); } catch (error) { throw error instanceof RangeError || error instanceof TypeError ? badZip() : error; }
  const parts = [];
  let part = { page: null, heading: "", text: "" }, chars = 0, partial = false;
  for (const { heading, text } of wordParagraphs(body)) {
    if (chars > DOCUMENT_LIMITS.chars) { partial = true; break; }
    if (heading) { parts.push(part); part = { page: null, heading: tidy(text).replace(/\n/g, " ").slice(0, 120), text: "" }; }
    part.text += text + "\n"; chars += text.length;
  }
  parts.push(part);
  const extra = async (label, pattern) => {
    const seen = new Set();
    for (const name of zip.names.filter(name => pattern.test(name)))
      for (const { text } of wordParagraphs(await zip.text(name).catch(() => ""))) seen.add(text);
    if (seen.size) parts.push({ page: null, heading: label, text: [...seen].join("\n") });
  };
  await extra("Page header and footer", /^word\/(?:header|footer)\d*\.xml$/);
  await extra("Notes", /^word\/(?:footnotes|endnotes)\.xml$/);
  for (const each of parts) each.text = tidy(each.text);
  return { kind: "word", total: 0, parts, unread: [], partial };
}
