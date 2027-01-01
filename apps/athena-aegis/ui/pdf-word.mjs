/**
 * PDF-WORD-1: a PDF as a Word document that can be changed. PDF.js reads the
 * pages, ui/pdf-layout.mjs finds the paragraphs, lists and tables in them, and
 * the Studio's docx library writes the file. Everything happens on this device
 * and the PDF is never changed.
 *
 * A scanned page is read by the text reader; one she cannot read, and a drawing,
 * come along as a picture, so nothing of the PDF is silently missing.
 */
import { loadPdf, scrambled } from "./document-text.mjs";
import { unseen } from "./pdf-hide.mjs";
import { furniture, goesOn, join, most, partsOf, readPage } from "./pdf-layout.mjs";

export const WORD_LIMITS = Object.freeze({ pages: 200, scans: 60, pictures: 200, side: 2200 });
const plainly = text => Object.assign(new Error(text), { plain: text });
const times = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const place = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const boxOf = points => ({ x0: Math.min(...points.map(([x]) => x)), x1: Math.max(...points.map(([x]) => x)), top: Math.min(...points.map(([, y]) => y)), bottom: Math.max(...points.map(([, y]) => y)) });
const boxAt = (m, [a, b, c, d]) => boxOf([place(m, a, b), place(m, c, b), place(m, a, d), place(m, c, d)]);
// eslint-disable-next-line no-control-regex
const clean = text => text.normalize("NFC").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u00ad\u200b\ufeff\ufffe\uffff]/g, "").replace(/[\ufb00-\ufb06]/g, one => one.normalize("NFKC")).replace(/[\s\u00a0]/g, " ");

const FAMILIES = [[/courier/i, "Courier New"], [/times|nimbusrom|cmr\d|cmb|cmti|lmroman|liberationserif/i, "Times New Roman"], [/arial|helvet|nimbussan|liberationsans/i, "Arial"], [/calibri|carlito/i, "Calibri"], [/cambria|caladea/i, "Cambria"], [/georgia/i, "Georgia"], [/verdana/i, "Verdana"], [/tahoma/i, "Tahoma"], [/garamond/i, "Garamond"], [/consolas/i, "Consolas"], [/segoe/i, "Segoe UI"], [/aptos/i, "Aptos"], [/trebuchet/i, "Trebuchet MS"]];
/** A typeface Word has. Any other keeps its kind: with feet, without, or all letters the same width. */
export const fontFor = (name, family = "") => FAMILIES.find(([form]) => form.test(name))?.[1] ?? (/mono/i.test(family + name) ? "Courier New" : /sans/i.test(family) ? "Arial" : /serif/i.test(family) ? "Times New Roman" : "Arial");

/** How tall Word makes one line of a typeface, for letters of size 1. */
const tallOf = font => /Calibri|Verdana|Tahoma|Segoe|Aptos/.test(font) ? 1.22 : 1.15;

/** Lines and pictures drawn on a page. */
function drawings({ fnArray, argsArray }, OPS, start) {
  const across = [], uprights = [], pictures = [], shapes = [], frames = []; let at = start; const kept = [];
  const line = (a, b) => {
    const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])], [y0, y1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
    if (y1 - y0 < 1 && x1 - x0 > 6) across.push({ y: (y0 + y1) / 2, x0, x1 }); else if (x1 - x0 < 1 && y1 - y0 > 4) uprights.push({ x: (x0 + x1) / 2, y0, y1 }); else return x1 - x0 < 1 && y1 - y0 < 1; return true;
  };
  fnArray.forEach((fn, k) => {
    const args = argsArray[k];
    if (fn === OPS.save) kept.push(at); else if (fn === OPS.restore) at = kept.pop() ?? at; else if (fn === OPS.transform) at = times(at, args);
    else if (fn === OPS.paintFormXObjectBegin) { kept.push(at); if (args?.[0]) at = times(at, args[0]); } else if (fn === OPS.paintFormXObjectEnd) at = kept.pop() ?? at;
    else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) pictures.push({ ...boxAt(at, [0, 0, 1, 1]), wide: fn === OPS.paintImageXObject ? args[1] : args[0]?.width });
    else if (fn === OPS.paintImageMaskXObject) shapes.push(boxAt(at, [0, 0, 1, 1]));
    else if (fn === OPS.constructPath && args[0] !== OPS.endPath && args[2]) {
      const data = args[1]?.[0], box = boxAt(at, args[2]), wide = box.x1 - box.x0, tall = box.bottom - box.top, filled = ![OPS.stroke, OPS.closeStroke].includes(args[0]);
      // A filled strip as thin as a line is one: this is how Word draws them.
      if (filled && (wide < 3 || tall < 3)) { const { x0, x1, top, bottom } = box; if (tall < 3 && wide > 6) across.push({ y: (top + bottom) / 2, x0, x1 }); else if (wide < 3 && tall > 4) uprights.push({ x: (x0 + x1) / 2, y0: top, y1: bottom }); return; }
      if (!data || typeof data === "object" && !("length" in data)) { shapes.push(box); return; }
      let from = null, first = null, straight = true;
      for (let i = 0; i < data.length;) {
        const step = data[i++];
        if (step === 0) from = first = place(at, data[i++], data[i++]); else if (step === 1) { const to = place(at, data[i++], data[i++]); if (filled ? Math.abs(to[0] - from[0]) > 1 && Math.abs(to[1] - from[1]) > 1 : !line(from, to)) straight = false; from = to; }
        else if (step === 4) { if (!filled && from && first) line(from, first); from = first; } else { i += step === 2 ? 6 : 4; straight = false; from = place(at, data[i - 2], data[i - 1]); }
      }
      if (straight) frames.push(box); else shapes.push(box);
    }
  });
  return { across, uprights, pictures, shapes, frames };
}
/** Which color the words that start at a place have, as six digits. Black, and what is too light to read on paper, is "". */
function inks({ fnArray, argsArray }, OPS, start) {
  const found = [], kept = []; let at = start, ink = "", line = [1, 0, 0, 1, 0, 0], lead = 0; const move = (x, y) => { line = times(line, [1, 0, 0, 1, x, y]); };
  fnArray.forEach((fn, k) => {
    const args = argsArray[k];
    if (fn === OPS.save) kept.push([at, ink]); else if (fn === OPS.restore) [at, ink] = kept.pop() ?? [at, ink]; else if (fn === OPS.transform) at = times(at, args);
    else if (fn === OPS.paintFormXObjectBegin) { kept.push([at, ink]); if (args?.[0]) at = times(at, args[0]); } else if (fn === OPS.paintFormXObjectEnd) [at, ink] = kept.pop() ?? [at, ink];
    else if (fn === OPS.setFillRGBColor) { const hex = /^#([\da-f]{6})$/i.exec(args[0])?.[1] ?? "", [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)); ink = hex && Math.max(r, g, b) > 40 && .3 * r + .59 * g + .11 * b < 150 ? hex.toUpperCase() : ""; }
    else if (fn === OPS.setFillColorN || fn === OPS.setFillTransparent) ink = "";
    else if (fn === OPS.beginText) line = [1, 0, 0, 1, 0, 0]; else if (fn === OPS.setTextMatrix) line = [...(args[0]?.length ? args[0] : args)]; else if (fn === OPS.setLeading) lead = args[0];
    else if (fn === OPS.moveText || fn === OPS.setLeadingMoveText) { if (fn === OPS.setLeadingMoveText) lead = args[1]; move(args[0], args[1]); } else if (fn === OPS.nextLine) move(0, lead);
    else if (fn === OPS.showText) { const [x, y] = place(times(at, line), 0, 0); found.push({ x, y, ink }); }
  });
  // Pieces of a line start where the words were put or after it.
  const rows = new Map(); for (const one of found) for (const key of [Math.floor(one.y / 4), Math.floor(one.y / 4) + 1]) rows.set(key, [...(rows.get(key) ?? []), one]);
  return (x, y) => { let best = null; for (const key of [Math.floor(y / 4), Math.floor(y / 4) + 1]) for (const one of rows.get(key) ?? []) if (Math.abs(one.y - y) < 2 && one.x < x + 1 && (!best || one.x >= best.x)) best = one; return best?.ink ?? ""; };
}
const touching = (a, b, room = 6) => a.x0 <= b.x1 + room && b.x0 <= a.x1 + room && a.top <= b.bottom + room && b.top <= a.bottom + room;
const around = (a, b) => ({ x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), top: Math.min(a.top, b.top), bottom: Math.max(a.bottom, b.bottom) });
const within = (box, part) => (part.x0 + part.x1) / 2 > box.x0 && (part.x0 + part.x1) / 2 < box.x1 && (part.top + part.bottom) / 2 > box.top && (part.top + part.bottom) / 2 < box.bottom;
/** Round and slanted shapes near each other are a drawing: a logo, a chart. With sentences in it, it is only a background. */
function figures({ shapes, frames, across, uprights }, parts, { width, height }) {
  let groups = shapes.filter(box => (box.x1 - box.x0) * (box.bottom - box.top) < .6 * width * height).slice(0, 4000).map(box => ({ ...box, many: 1 }));
  for (let again = true; again;) {
    again = false; const next = [];
    for (const box of groups) { const other = next.findIndex(one => touching(one, box)); if (other < 0) next.push(box); else { next[other] = { ...around(next[other], box), many: next[other].many + box.many }; again = true; } }
    groups = next;
  }
  const straight = [...frames, ...across.map(({ x0, x1, y }) => ({ x0, x1, top: y, bottom: y })), ...uprights.map(({ x, y0, y1 }) => ({ x0: x, x1: x, top: y0, bottom: y1 }))];
  return groups.filter(box => box.many > 1).flatMap(box => {
    for (const one of straight) if (touching(box, one, 2) && (one.x1 - one.x0) * (one.bottom - one.top) < .5 * width * height) box = { ...around(box, one), many: box.many };
    // The numbers along the edge of a chart are part of it.
    for (const part of parts) if (touching(box, part, 9) && part.text.length < 14) box = { ...around(box, part), many: box.many };
    const held = parts.filter(part => within(box, part)); if (box.x1 - box.x0 < 14 || box.bottom - box.top < 14 || held.some(part => part.text.split(/\s+/).length > 8)) return [];
    return [{ x0: Math.max(0, box.x0 - 1), x1: Math.min(width, box.x1 + 1), top: Math.max(0, box.top - 1), bottom: Math.min(height, box.bottom + 1), held: new Set(held) }];
  });
}

/** One page as pieces of text with their places, and what is drawn on it. */
async function lookAt(page, OPS) {
  const view = page.getViewport({ scale: 1 }), content = await page.getTextContent(), ops = await page.getOperatorList(), notes = await page.getAnnotations(), turn = view.transform, inkAt = inks(ops, OPS, turn);
  const fonts = new Map(), font = name => { if (!fonts.has(name)) { let own = null; try { own = page.commonObjs.get(name); } catch { /* not loaded: its kind is known all the same */ } const called = String(own?.name ?? ""), family = content.styles[name]?.fontFamily ?? "";
    fonts.set(name, { font: fontFor(called, family), bold: !!(own?.bold || own?.black) || /bold|black|heavy|demi|medi(?!um)|cmbx/i.test(called), italic: !!own?.italic || /ital|obli|slant|cmti|cmsl/i.test(called) }); } return fonts.get(name); };
  const links = notes.filter(({ subtype, url }) => subtype === "Link" && /^(?:https?|mailto):/i.test(url ?? "")).map(({ rect, url }) => ({ url, ...boxAt(turn, rect) })), pieces = [], slanted = [];
  for (const { str, transform, width, fontName } of content.items) {
    const text = clean(str ?? ""); if (!text.trim()) continue;
    const m = times(turn, transform), size = Math.hypot(m[2], m[3]) || Math.hypot(m[0], m[1]) || 10, x = m[4], base = m[5], angle = Math.atan2(m[1], m[0]);
    if (Math.abs(angle) > .06) { slanted.push({ text, ...font(fontName), size: Math.min(size, 14) }); continue; }
    const link = links.find(box => x + width / 2 > box.x0 && x + width / 2 < box.x1 && base - size * .3 > box.top && base - size * .3 < box.bottom)?.url ?? "";
    pieces.push({ text, x0: x, x1: x + width, base, size: Math.round(size * 2) / 2, ...font(fontName), color: inkAt(x, base), link });
  }
  // What was typed or ticked in a form is not part of the page's own text.
  for (const { subtype, fieldType, fieldValue, rect, password, checkBox, radioButton, exportValue, buttonValue } of notes) {
    if (subtype !== "Widget" || password || fieldType === "Sig") continue; const box = boxAt(turn, rect), tall = box.bottom - box.top;
    const value = checkBox || radioButton ? fieldValue && fieldValue !== "Off" && [exportValue, buttonValue].includes(fieldValue) ? "☒" : "☐" : clean([fieldValue].flat().filter(one => typeof one === "string").join(", ").replace(/\r\n?|\n/g, "\u2028"));
    const rows = value.split("\u2028").filter(row => row.trim()), size = Math.max(7, Math.min(11, Math.round(tall / Math.max(1, rows.length) * 1.4) / 2));
    rows.forEach((text, at) => pieces.push({ text, x0: box.x0 + 2, x1: box.x0 + 2 + text.length * size * .5, base: box.top + (at + .5) * tall / rows.length + .32 * size, size, font: "Arial", bold: false, italic: false, link: "" }));
  }
  return { width: view.width, height: view.height, hidden: unseen(ops, OPS) > .5, pieces, slanted, ...drawings(ops, OPS, turn) };
}

/** What the text reader found in a picture of the page, as pieces with places. */
export function readerPieces(found, width, height) {
  const tall = found.map(({ corners }) => Math.hypot((corners[3][0] - corners[0][0]) * width, (corners[3][1] - corners[0][1]) * height)), usual = [...tall].sort((a, b) => a - b)[tall.length >> 1] ?? 12;
  return found.flatMap(({ text, corners }, at) => {
    if (!text.trim()) return []; const box = boxOf(corners.map(([x, y]) => [x * width, y * height])), size = Math.round((Math.abs(tall[at] / usual - 1) < .28 ? usual : tall[at]) * .72 * 2) / 2;
    return [{ text: clean(text), x0: box.x0, x1: box.x1, base: box.bottom - .24 * tall[at], size: Math.max(6, size), font: "Arial", bold: false, italic: false, link: "" }];
  });
}

/** A part of a page drawn as a picture. */
async function drawPart(page, box, wide = 0) {
  const w = box.x1 - box.x0, h = box.bottom - box.top, scale = Math.min(Math.max(1.5, Math.min(3, (wide || 3 * w) / w)), WORD_LIMITS.side / Math.max(w, h));
  const canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(w * scale)); canvas.height = Math.max(1, Math.round(h * scale));
  await page.render({ canvas, viewport: page.getViewport({ scale, offsetX: -box.x0 * scale, offsetY: -box.top * scale }), background: "#ffffff" }).promise; return canvas;
}
const asFile = async canvas => { const small = canvas.width * canvas.height < 250_000, blob = await new Promise(done => canvas.toBlob(done, small ? "image/png" : "image/jpeg", .88)); canvas.width = canvas.height = 0; return { type: small ? "png" : "jpg", bytes: new Uint8Array(await blob.arrayBuffer()) }; };

/**
 * The PDF as pages of blocks.
 * @param o.scans makes a reader of pictures (ui/text-reader.mjs)  @param o.told ({page, total, scan}) while it works  @param o.alive () => false stops it
 * @param o.draw,o.pack how a part of a page becomes a picture; without them pictures are left out
 */
export async function readPdfPages(bytes, { scans = null, told = () => {}, alive = () => true, draw = typeof document === "undefined" ? null : drawPart, pack = asFile } = {}) {
  const pdfjs = await loadPdf(), worker = new pdfjs.PDFWorker(), assets = new URL("./vendor/pdfjs/", import.meta.url), folder = assets.protocol === "file:" ? decodeURIComponent(assets.pathname) : assets.href; let reader = null;
  const check = () => { if (!alive()) throw Object.assign(new Error("stopped"), { stopped: true }); };
  try {
    const pdf = await pdfjs.getDocument({ data: bytes.slice(), worker, verbosity: 0, enableXfa: false, disableFontFace: true, fontExtraProperties: true, useSystemFonts: false, useWasm: typeof document !== "undefined", cMapUrl: `${folder}cmaps/`, cMapPacked: true, standardFontDataUrl: `${folder}standard_fonts/`, wasmUrl: `${folder}wasm/` }).promise;
    // The page for PDFs keeps to its maker's lock, so this does too.
    const rights = await pdf.getPermissions(); if (rights && !(rights.includes?.(pdfjs.PermissionFlag.MODIFY_CONTENTS) ?? rights.has(pdfjs.PermissionFlag.MODIFY_CONTENTS))) throw plainly("This PDF is locked against changes by the one who made it. Open it under PDF pages with their password and save it there. That copy can become a Word file.");
    const total = pdf.numPages, pages = [], scanned = [], pictured = []; let read = 0, drawn = 0;
    for (let number = 1; number <= Math.min(total, WORD_LIMITS.pages); number++) {
      check(); told({ page: number, total }); const page = await pdf.getPage(number); let seen = null;
      try { seen = await lookAt(page, pdfjs.OPS); } catch (error) { if (worker.destroyed) throw error; console.warn("pdf to word:", error); }
      const { width, height } = page.getViewport({ scale: 1 }), whole = { x0: 0, x1: width, top: 0, bottom: height }, text = seen?.pieces.map(piece => piece.text).join(" ") ?? "";
      const made = { width, height, pictures: [], across: [], uprights: [], parts: [], slanted: [] };
      if (seen && /[\p{L}\p{N}]/u.test(text) && !scrambled(text)) {
        const { across, uprights, slanted } = seen, parts = partsOf(seen), shown = figures(seen, parts, seen); Object.assign(made, { across, uprights, slanted });
        const inFigure = new Set(shown.flatMap(({ held }) => [...held])); made.parts = parts.filter(part => !inFigure.has(part));
        // SCAN-WORDS-1: words a scanner laid under its picture were read from it.
        if (seen.hidden) { made.scanned = true; scanned.push(number); }
        for (const box of [...seen.pictures.map(one => ({ ...one, x0: Math.max(0, one.x0), x1: Math.min(width, one.x1), top: Math.max(0, one.top), bottom: Math.min(height, one.bottom) })).filter(one => one.x1 - one.x0 > 10 && one.bottom - one.top > 10
          // Behind the words it is a background, and in a drawing it is drawn already.
          && !parts.some(part => within(one, part)) && !shown.some(other => touching(one, other, 0))), ...shown]) {
          if (!draw || drawn >= WORD_LIMITS.pictures) break; check(); drawn++; const { x0, x1, top, bottom } = box; made.pictures.push({ x0, x1, top, bottom, ...await pack(await draw(page, box, box.wide)) });
        }
      } else if (draw && (!seen || seen.pieces.length || seen.pictures.length || seen.shapes.length || seen.across.length || seen.frames.length)) {
        const canvas = await draw(page, whole); let found = [];
        if (scans && read < WORD_LIMITS.scans) { told({ page: number, total, scan: true }); reader ??= scans(); read++; found = (await reader.read(await createImageBitmap(canvas)).catch(() => ({ lines: [] }))).lines; check(); }
        const pieces = readerPieces(found, width, height);
        if (/[\p{L}\p{N}]{2}/u.test(pieces.map(piece => piece.text).join(" "))) { made.parts = partsOf({ pieces }); made.scanned = true; scanned.push(number); canvas.width = canvas.height = 0; }
        else { made.pictures.push({ ...whole, ...await pack(canvas), whole: true }); pictured.push(number); }
      }
      page.cleanup(); pages.push(made);
    }
    return { pages, total, scanned, pictured, partial: total > WORD_LIMITS.pages };
  } catch (error) {
    if (error?.name === "PasswordException") throw plainly("This PDF has a password. Open it under PDF pages, type the password and save it there. That copy can become a Word file.");
    if (["InvalidPDFException", "FormatError", "UnknownErrorException", "MissingPDFException"].includes(error?.name)) throw plainly("This PDF is damaged and could not be opened."); throw error;
  } finally { reader?.end(); worker.destroy(); }
}

/** Pages of blocks as one text: what belongs together over a page break is joined, and headings are known. */
export function wholeText({ pages }) {
  const every = furniture(pages), sizes = pages.flatMap(({ parts }) => parts.filter(part => !every.drop.has(part)).map(part => [Math.round(part.size * 2) / 2, part.text.length])), body = most(sizes) ?? 11, out = [];
  // Pages of one size share their edges, so that a short page does not get wide ones.
  const sets = []; for (const page of pages) { const last = sets.at(-1); if (last && Math.abs(last.width - page.width) < 3 && Math.abs(last.height - page.height) < 3) last.pages.push(page); else sets.push({ width: page.width, height: page.height, pages: [page] }); }
  for (const set of sets) {
    const boxes = set.pages.flatMap(({ parts, pictures }) => [...parts.filter(part => !every.drop.has(part)), ...pictures.filter(({ whole }) => !whole)]), edge = (value, most) => Math.round(Math.max(28, Math.min(most, value)));
    const at = (list, share) => { const sorted = list.sort((a, b) => a - b); return sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))]; };
    const starts = boxes.map(({ x0 }) => x0).sort((a, b) => a - b), shared = starts.find(x => starts.filter(other => Math.abs(other - x) < 2).length >= Math.max(2, .06 * starts.length));
    const left = boxes.length ? edge(shared ?? starts[0], set.width * .22) : 72, right = boxes.length ? edge(set.width - at(boxes.map(({ x1 }) => x1), .98), set.width * .22) : 72, limits = { x0: left, x1: set.width - right };
    const tops = set.pages.map(({ parts, pictures }) => Math.min(...parts.filter(part => !every.drop.has(part)).map(({ top }) => top), ...pictures.map(({ top }) => top))).filter(Number.isFinite), ends = set.pages.map(({ parts, pictures }) => Math.max(...parts.filter(part => !every.drop.has(part)).map(({ bottom }) => bottom), ...pictures.map(({ bottom }) => bottom))).filter(Number.isFinite);
    const top = edge(Math.min(...tops, 72), 100), bottom = edge(set.height - Math.max(...ends, set.height - 90), 90), section = { width: set.width, height: set.height, left, right, top, bottom, blocks: [] };
    for (const page of set.pages) {
      const blocks = readPage({ ...page, parts: page.parts.filter(part => !every.drop.has(part)) }, { ...limits, body });
      for (const piece of page.slanted ?? []) blocks.push({ kind: "text", runs: [{ text: piece.text, bold: piece.bold, italic: piece.italic, size: piece.size, font: piece.font, raised: "", link: "" }], size: piece.size, align: "left", indent: 0, first: 0, before: 0, pitch: 1.2 * piece.size, lines: 1 });
      const last = section.blocks.at(-1), [next] = blocks; if (!next) continue;
      if (last && goesOn(last, next)) { join(last, next); blocks.shift(); }
      // A page that ended early was ended on purpose. A picture of a whole page stands alone.
      else if (last) { next.newPage = last.whole || next.whole || (last.bottom ?? 0) < set.height - bottom - .16 * set.height || next.kind === "text" && next.size > 1.3 * body && next.top < top + 60; if (!next.newPage && next.kind === "text") next.before = Math.max(next.before, last.kind === "text" && last.full ? 0 : 4); }
      section.blocks.push(...blocks);
    }
    out.push(section);
  }
  const large = [...new Set(out.flatMap(({ blocks }) => blocks.filter(block => isHeading(block, body)).map(({ size }) => size)))].sort((a, b) => b - a), title = out[0]?.blocks.find(block => block.kind === "text");
  for (const { blocks } of out) for (const block of blocks) if (isHeading(block, body)) block.heading = block === title && block.size === large[0] && blocks.filter(one => one.size === large[0] && one.kind === "text").length < 3 ? 0 : Math.min(3, 1 + large.filter(size => size !== title?.size || title.heading !== 0).indexOf(block.size)) || 1;
  return { sections: out, body, font: most(pages.flatMap(({ parts }) => parts.flatMap(part => part.pieces.map(piece => [piece.font, piece.text.length])))) ?? "Arial", head: every.head, foot: every.foot, onFirst: every.first, start: every.start };
}
const isHeading = (block, body) => block.kind === "text" && !block.list && !block.tabs && block.size > 1.12 * body && block.lines < 4 && block.runs.reduce((all, { text }) => all + text.length, 0) < 160;

/** The text as a Word file. */
export async function wordFrom({ sections, body, font, head, foot, onFirst, start }, { title = "" } = {}) {
  const D = await import("./vendor/studio/docx.min.js"), twips = points => Math.round(points * 20), numbering = []; let list = null;
  const text = (run, more = {}) => {
    const one = new D.TextRun({ ...(run.tab ? { children: [new D.Tab(), run.text] } : { text: run.text }), bold: !!run.bold, italics: !!run.italic, ...(Math.abs(run.size - body) > .4 && { size: Math.round(run.size * 2) }), ...(run.font && run.font !== font && { font: run.font }), ...(run.color && !run.link && { color: run.color }), ...(run.raised && { [run.raised === "sup" ? "superScript" : "subScript"]: true }), ...(run.link && { color: "0563C1", underline: {} }), ...more });
    return run.link ? new D.ExternalHyperlink({ link: run.link, children: [one] }) : one;
  };
  /** Numbers that count on are one list, so that a new line in it gets the next one. */
  function listed({ n, form, dot, hang }, indent) {
    const level = Math.max(0, Math.round(indent * 2) / 2), key = `${dot ?? form}|${Math.round(level / 6)}`;
    const open = list?.get(key), same = open && (dot || open.next === n); if (!list) list = new Map();
    if (!same) { const reference = `l${numbering.length + 1}`; numbering.push({ reference, levels: [{ level: 0, format: dot ? D.LevelFormat.BULLET : D.LevelFormat.DECIMAL, text: dot ?? form, start: n ?? 1, alignment: D.AlignmentType.LEFT, style: { paragraph: { indent: { left: twips(level), hanging: twips(hang) } } } }] }); list.set(key, { reference, next: n }); }
    const now = list.get(key); if (n) now.next = n + 1; return { reference: now.reference, level: 0 };
  }
  const HEAD = [D.HeadingLevel.TITLE, D.HeadingLevel.HEADING_1, D.HeadingLevel.HEADING_2, D.HeadingLevel.HEADING_3];
  const paragraph = block => {
    if (!block.list && !(list && block.indent > 8)) list = null;
    return new D.Paragraph({ children: block.runs.map(run => text(run, block.rtl ? { rightToLeft: true } : {})), ...(block.heading !== undefined && { heading: HEAD[block.heading], keepNext: true }), ...(block.align !== "left" && { alignment: { center: D.AlignmentType.CENTER, right: D.AlignmentType.RIGHT, both: D.AlignmentType.BOTH }[block.align] }), ...(block.newPage && { pageBreakBefore: true }), ...(block.rtl && { bidirectional: true }),
      spacing: { before: twips(block.newPage ? 0 : Math.min(60, block.before ?? 0)), after: twips(block.after ?? 0), lineRule: "auto", line: Math.round(240 * Math.max(.9, Math.min(2, block.pitch / (tallOf(block.runs[0]?.font) * block.size)))) },
      ...(block.list ? { numbering: listed(block.list, block.indent), indent: { left: twips(block.indent), hanging: twips(block.list.hang) } } : (block.indent > 2 || Math.abs(block.first) > 2) && { indent: { left: twips(block.indent), ...(block.first < 0 ? { hanging: twips(-block.first) } : block.first > 2 && { firstLine: twips(block.first) }) } }),
      ...(block.tabs && { tabStops: block.tabs.map(tab => tab.right ? { type: "right", position: twips(tab.right) } : { type: "left", position: twips(tab.left) }) }) });
  };
  const picture = (block, room, tall) => {
    const w = block.x1 - block.x0, h = block.bottom - block.top, scale = Math.min(1, room / w, tall / h), middle = Math.abs((block.x0 + block.x1) / 2 - block.middle) < 12; list = null;
    return new D.Paragraph({ children: [new D.ImageRun({ type: block.type, data: block.bytes, transformation: { width: Math.round(w * scale * 4 / 3), height: Math.round(h * scale * 4 / 3) } })], ...(middle && { alignment: D.AlignmentType.CENTER }), ...(block.newPage && { pageBreakBefore: true }), spacing: { before: 120, after: 120 } });
  };
  const none = { style: D.BorderStyle.NONE, size: 0, color: "auto" }, thin = { style: D.BorderStyle.SINGLE, size: 4, color: "808080" }, edges = one => ({ top: one, bottom: one, left: one, right: one });
  const table = (block, indent) => {
    const before = list; list = null; const wide = block.widths.reduce((all, one) => all + one, 0);
    const made = new D.Table({ width: { size: twips(wide), type: D.WidthType.DXA }, columnWidths: block.widths.map(twips), layout: "fixed", ...(Math.abs(indent) > 4 && { indent: { size: twips(indent), type: D.WidthType.DXA } }), borders: { ...edges(block.drawn ? thin : none), insideHorizontal: block.drawn ? thin : none, insideVertical: block.drawn ? thin : none },
      rows: block.rows.filter(row => row.length).map(row => new D.TableRow({ cantSplit: true, children: (() => { let col = 0; return row.map(cell => { const size = block.widths.slice(col, col + cell.wide).reduce((all, one) => all + one, 0); col += cell.wide;
        return new D.TableCell({ width: { size: twips(size), type: D.WidthType.DXA }, ...(cell.wide > 1 && { columnSpan: cell.wide }), ...(cell.tall > 1 && { rowSpan: cell.tall }), margins: { left: block.drawn ? 80 : 0, right: 80, top: block.drawn ? 40 : 0, bottom: block.drawn ? 40 : 0 }, borders: edges(block.drawn ? thin : none), children: cell.blocks.length ? cell.blocks.map(one => one.kind === "text" ? paragraph(one) : one.kind === "picture" ? picture({ ...one, middle: 0 }, size - 8, 400) : table(one, 0)) : [new D.Paragraph({ spacing: { before: 0, after: 0 } })] }); }); })() })) });
    list = before; return made;
  };
  const strip = lines => lines && [...Map.groupBy ? Map.groupBy(lines, ({ part }) => Math.round(part.base / 5)).values() : lines.reduce((map, one) => map.set(Math.round(one.part.base / 5), [...(map.get(Math.round(one.part.base / 5)) ?? []), one]), new Map()).values()].map(row => {
    row.sort((a, b) => a.part.x0 - b.part.x0); const { width, left, right } = sections[0], room = width - left - right, [first] = row, center = row.length === 1 && Math.abs((first.part.x0 + first.part.x1) / 2 - width / 2) < 20, last = row.length === 1 && width - right - first.part.x1 < 12;
    const runs = ({ part, text: words }, tab) => { const look = part.pieces[0], children = words.split(/([\u0001\u0002])/).filter(Boolean).map(one => one === "\u0001" ? D.PageNumber.CURRENT : one === "\u0002" ? D.PageNumber.TOTAL_PAGES : one); return new D.TextRun({ children: [...(tab ? [new D.Tab()] : []), ...children], bold: !!look.bold, italics: !!look.italic, ...(look.color && { color: look.color }), size: Math.round(part.size * 2), font: look.font || font }); };
    return new D.Paragraph({ children: row.map((one, at) => runs(one, at > 0)), spacing: { before: 0, after: 0 }, ...(center && { alignment: D.AlignmentType.CENTER }), ...(last && { alignment: D.AlignmentType.RIGHT }), ...(row.length > 1 && { tabStops: row.slice(1).map(({ part }) => width - right - part.x1 < 12 ? { type: "right", position: twips(room) } : { type: "center", position: twips((part.x0 + part.x1) / 2 - left) }) }) });
  });
  const headers = strip(head), footers = strip(foot), made = sections.map(({ width, height, left, right, top, bottom, blocks }, at) => {
    const room = width - left - right, tall = height - top - bottom, children = []; list = null;
    for (const [k, block] of blocks.entries()) {
      if (block.kind === "table") { if (block.newPage || blocks[k - 1]?.kind === "table" || !k) children.push(new D.Paragraph({ spacing: { before: 0, after: 0, line: 120, lineRule: "auto" }, ...(block.newPage && { pageBreakBefore: true }) })); children.push(table(block, block.x0 - left)); if (k === blocks.length - 1) children.push(new D.Paragraph({ spacing: { before: 0, after: 0, line: 120, lineRule: "auto" } })); }
      else children.push(block.kind === "picture" ? picture({ ...block, middle: width / 2 }, room, tall - 20) : paragraph(block));
    }
    const wide = width > height, page = { size: { width: twips(wide ? height : width), height: twips(wide ? width : height), orientation: wide ? "landscape" : "portrait" }, margin: { top: twips(top), right: twips(right), bottom: twips(bottom), left: twips(left), header: twips(Math.max(18, Math.min(top - 12, head?.[0].part.top ?? 36))), footer: twips(Math.max(18, Math.min(bottom - 12, foot ? height - foot.at(-1).part.bottom : 36))) }, ...(at === 0 && start !== 1 && start >= 0 && { pageNumbers: { start } }) };
    return { properties: { page, ...(at === 0 && !onFirst && (head || foot) && { titlePage: true }) }, ...(headers && { headers: { default: new D.Header({ children: headers }) } }), ...(footers && { footers: { default: new D.Footer({ children: footers }) } }), children: children.length ? children : [new D.Paragraph({})] };
  });
  const headStyle = size => ({ run: { font, size: Math.round(size * 2), color: "000000" }, paragraph: { spacing: { before: 120, after: 60 } } });
  const file = new D.Document({ creator: "", title, styles: { default: { document: { run: { font, size: Math.round(body * 2) }, paragraph: { spacing: { before: 0, after: 0 } } }, title: headStyle(body * 2), heading1: headStyle(body * 1.6), heading2: headStyle(body * 1.35), heading3: headStyle(body * 1.18) } }, ...(numbering.length && { numbering: { config: numbering } }), sections: made });
  return new Uint8Array(await (await D.Packer.toBlob(file)).arrayBuffer());
}

/** @returns {Promise<{bytes: Uint8Array, total, scanned: number[], pictured: number[], partial: boolean}>} */
export async function pdfToWord(bytes, options = {}) {
  const read = await readPdfPages(bytes, options); if (!read.pages.some(({ parts, pictures }) => parts.length || pictures.length)) throw plainly("There is nothing on the pages of this PDF.");
  const { total, scanned, pictured, partial } = read; return { bytes: await wordFrom(wholeText(read), options), total, scanned, pictured, partial };
}
/** What she says about the document that was made. Whole sentences, so each has its translation. */
export const wordSaid = ({ scanned, pictured, partial }) => partial ? "This is the start of your PDF as a Word document. It takes the first 200 pages." : scanned.length ? "Here is your PDF as a Word document. Its scanned pages were read from pictures, so check names and amounts that matter."
  : pictured.length ? "Here is your PDF as a Word document. Pages without readable words came along as pictures." : "Here is your PDF as a Word document. The words are yours to change. The look can differ a little.";
