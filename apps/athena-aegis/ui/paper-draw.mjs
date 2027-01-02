/**
 * Pages planned as lists of { t: "text" | "rect", ... } in points from the top
 * left, drawn twice from the same plan: on the screen as SVG and into a PDF with
 * real text. The resume (RESUME-1) and the invoices (INVOICE-1) use it.
 */
import { pdfLibrary } from "./pdf-library.mjs";

const FACES = Object.freeze({ sans: { regular: "Helvetica", bold: "HelveticaBold", italic: "HelveticaOblique" }, serif: { regular: "TimesRoman", bold: "TimesRomanBold", italic: "TimesRomanItalic" } });
/** The letters every PDF reader knows without a font in the file: those of western Europe. */
const UNKNOWN = /[^\n\t\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/gu;
/** A text without the signs a keyboard puts in unseen. */
export const settled = text => String(text ?? "").normalize("NFC").replace(/[\u2000-\u200a\u202f]/g, " ").replace(/[\u200b-\u200f\u2060\ufeff]/g, "").replace(/[\u2010\u2011]/g, "-").replace(/\u2212/g, "–");
/** Letters of these texts that a PDF made here cannot hold, each once. The library would leave them out without a word. */
export const strangeLetters = texts => [...new Set(texts.flatMap(text => settled(text).match(UNKNOWN) ?? []))];

async function withFaces(family) {
  const { PDFDocument, StandardFonts } = await pdfLibrary(), made = await PDFDocument.create(), fonts = {};
  for (const [name, face] of Object.entries(FACES[family])) fonts[name] = await made.embedFont(StandardFonts[face]);
  return { made, fonts, measure: (text, font, size) => fonts[font].widthOfTextAtSize(text.replace(UNKNOWN, "n"), size) };
}
const rulers = new Map();
/** `measure(text, font, size)` as the PDF will be, in points. */
export function faceRuler(family) {
  if (!rulers.has(family)) rulers.set(family, withFaces(family).then(({ measure }) => { const known = new Map(); return (text, font, size) => { const key = `${font} ${text}`; if (known.size > 6000) known.clear(); if (!known.has(key)) known.set(key, measure(text, font, 100)); return known.get(key) * size / 100; }; }).catch(error => { rulers.delete(family); throw error; }));
  return rulers.get(family);
}
const part = (hex, at) => parseInt(hex.slice(at, at + 2), 16) / 255;

/** The bytes of a PDF with these pages. */
export async function paintPdf(pages, { family = "sans", size: [width, height], title = "" }) {
  const { rgb } = await pdfLibrary(), { made, fonts } = await withFaces(family), color = hex => rgb(part(hex, 1), part(hex, 3), part(hex, 5));
  for (const ops of pages) {
    const page = made.addPage([width, height]);
    for (const op of ops) if (op.t === "rect") page.drawRectangle({ x: op.x, y: height - op.y - op.h, width: op.w, height: op.h, color: color(op.color) }); else page.drawText(op.text, { x: op.x, y: height - op.y, size: op.size, font: fonts[op.font], color: color(op.color) });
  }
  if (title) made.setTitle(title); made.setProducer("Athena"); made.setCreator("Athena");
  return made.save();
}

/** DESK-3D-1: the top of a page, small and for the eye only, as a button or a row shows it. */
export function smallPage(document, ops, { family = "sans", size: [width], part: shown = 1, name }) {
  const frame = document.createElement("span"), page = pagePicture(document, ops, { family, size: [width, Math.round(width * shown)] }); frame.className = name; frame.translate = false; frame.setAttribute("aria-hidden", "true"); frame.append(page); return frame;
}

const SVG = "http://www.w3.org/2000/svg";
const FAMILY = { sans: "Helvetica, Arial, 'Liberation Sans', sans-serif", serif: "'Times New Roman', Times, 'Liberation Serif', serif" };
/** One page as a picture with real text. */
export function pagePicture(document, ops, { family = "sans", size: [width, height], label = "" }) {
  const page = document.createElementNS(SVG, "svg"); page.setAttribute("viewBox", `0 0 ${width} ${height}`); page.setAttribute("role", "img"); page.setAttribute("aria-label", label); page.setAttribute("font-family", FAMILY[family]);
  for (const op of ops) {
    const node = document.createElementNS(SVG, op.t); if (op.t === "rect") for (const [name, value] of Object.entries({ x: op.x, y: op.y, width: op.w, height: op.h, fill: op.color })) node.setAttribute(name, value);
    else { for (const [name, value] of Object.entries({ x: op.x, y: op.y, "font-size": op.size, fill: op.color, textLength: op.w, lengthAdjust: "spacingAndGlyphs", ...(op.font === "bold" ? { "font-weight": 700 } : op.font === "italic" ? { "font-style": "italic" } : {}) })) node.setAttribute(name, value); node.textContent = op.text; }
    // PALE-1: what nobody has written yet, for the screen only.
    if (op.pale) node.setAttribute("opacity", ".58");
    page.append(node);
  }
  return page;
}
