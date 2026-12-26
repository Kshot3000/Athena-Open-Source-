/**
 * RESUME-1: the resume as files. The PDF holds real text, so a company's program
 * can read it, and the Word file can be changed. Both are made on the device.
 */
import { pdfLibrary } from "./pdf-pages.mjs";
import { LOOKS, PAPERS, PARTS, layoutResume, points } from "./resume-layout.mjs";

const FACES = Object.freeze({ sans: { regular: "Helvetica", bold: "HelveticaBold", italic: "HelveticaOblique" }, serif: { regular: "TimesRoman", bold: "TimesRomanBold", italic: "TimesRomanItalic" } });
/** The letters every PDF reader knows without a font in the file: those of western Europe. */
const UNKNOWN = /[^\n\t\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/gu;
const settled = text => String(text ?? "").normalize("NFC").replace(/[\u2000-\u200a\u202f]/g, " ").replace(/[\u200b-\u200f\u2060\ufeff]/g, "").replace(/[\u2010\u2011]/g, "-").replace(/\u2212/g, "–");
const everyText = resume => Object.values(resume).flatMap(value => Array.isArray(value) ? value.flatMap(Object.values) : [value]);
/** Every text without the signs a keyboard puts in unseen. */
export const settledResume = resume => Object.fromEntries(Object.entries(resume).map(([field, value]) => [field, Array.isArray(value) ? value.map(one => Object.fromEntries(Object.entries(one).map(([key, words]) => [key, settled(words)]))) : settled(value)]));
/** Letters that a PDF made here cannot hold, such as ł or ж, each once. */
export const unknownLetters = resume => [...new Set(everyText(settledResume(resume)).flatMap(text => text.match(UNKNOWN) ?? []))];

async function withFaces(look) {
  const { PDFDocument, StandardFonts } = await pdfLibrary(), made = await PDFDocument.create(), fonts = {};
  for (const [name, face] of Object.entries(FACES[LOOKS[look].family])) fonts[name] = await made.embedFont(StandardFonts[face]);
  return { made, fonts, measure: (text, font, size) => fonts[font].widthOfTextAtSize(text.replace(UNKNOWN, "n"), size) };
}
const rulers = new Map();
/** Measures as the PDF will, for the preview. */
export function rulerFor(look) {
  const { family } = LOOKS[look]; if (!rulers.has(family)) rulers.set(family, withFaces(look).then(({ measure }) => { const known = new Map(); return (text, font, size) => { const key = `${font} ${text}`; if (known.size > 6000) known.clear(); if (!known.has(key)) known.set(key, measure(text, font, 100)); return known.get(key) * size / 100; }; }).catch(error => { rulers.delete(family); throw error; }));
  return rulers.get(family);
}
const part = (hex, at) => parseInt(hex.slice(at, at + 2), 16) / 255;

/** The bytes of the PDF. Refuses the letters of unknownLetters, which the library would leave out without a word. */
export async function makePdf(resume, { paper = "letter", words = text => text, title = "" } = {}) {
  if (unknownLetters(resume).length) throw new Error("letters a PDF cannot hold");
  const { rgb } = await pdfLibrary(), clean = settledResume(resume), { made, fonts, measure } = await withFaces(clean.look), [width, height] = PAPERS[paper], color = hex => rgb(part(hex, 1), part(hex, 3), part(hex, 5));
  for (const ops of layoutResume(clean, { paper, measure, words })) {
    const page = made.addPage([width, height]);
    for (const op of ops) if (op.t === "rect") page.drawRectangle({ x: op.x, y: height - op.y - op.h, width: op.w, height: op.h, color: color(op.color) }); else page.drawText(op.text, { x: op.x, y: height - op.y, size: op.size, font: fonts[op.font], color: color(op.color) });
  }
  if (title) made.setTitle(title); made.setProducer("Athena"); made.setCreator("Athena");
  return made.save();
}

/** The same words as a Word file, with Word's own headings and lists. */
export async function makeWord(resume, { paper = "letter", words = text => text, title = "" } = {}) {
  const D = await import("./vendor/studio/docx.min.js"), style = LOOKS[resume.look], font = style.family === "serif" ? "Times New Roman" : "Arial", clean = settledResume(resume);
  const flat = text => text.replace(/\s+/g, " ").trim(), hex = color => color.slice(1), alignment = style.middle ? D.AlignmentType.CENTER : D.AlignmentType.LEFT, band = style.band ? { shading: { type: D.ShadingType.CLEAR, color: "auto", fill: hex(style.band) } } : {};
  const run = (text, { size = 10.5, color = style.ink, ...more } = {}) => new D.TextRun({ text, font, size: Math.round(size * 2), color: hex(color), ...more });
  const line = (text, look = {}, more = {}) => new D.Paragraph({ spacing: { after: 40 }, ...more, children: [run(text, look)] });
  const body = [], head = { alignment, ...band }, light = style.band ? "#ffffff" : null;
  if (flat(clean.name)) body.push(line(flat(clean.name), { size: style.name, bold: true, color: light ?? style.accent }, { ...head, heading: D.HeadingLevel.TITLE }));
  if (flat(clean.title)) body.push(line(flat(clean.title), { size: 13, color: light ?? style.ink }, head));
  const reach = [clean.email, clean.phone, clean.place, clean.web].map(flat).filter(Boolean); if (reach.length) body.push(line(reach.join("  |  "), { size: 9.5, color: light ?? style.soft }, head));
  const heading = id => body.push(new D.Paragraph({ heading: D.HeadingLevel.HEADING_1, spacing: { before: 240, after: 80 }, keepNext: true, border: { bottom: { style: D.BorderStyle.SINGLE, size: 6, space: 2, color: "B9C9DA" } }, children: [run(words(PARTS[id]).toLocaleUpperCase(), { bold: true, color: style.accent })] }));
  const bullets = text => { for (const point of points(text)) body.push(line(point, {}, { numbering: { reference: "points", level: 0 } })); };
  const entries = (list, field) => { for (const one of list) { const top = flat(one[field]) || flat(one.at), below = [flat(one[field]) && flat(one.at), flat(one.when)].filter(Boolean).join(", "); if (top) body.push(line(top, { size: 11, bold: true }, { spacing: { before: 100, after: 20 }, keepNext: !!below })); if (below) body.push(line(below, { italics: true, color: style.soft })); bullets(one.did ?? ""); } };
  const some = list => list.filter(one => Object.values(one).some(flat)), listed = text => text.split(/[\n,;]+/).map(flat).filter(Boolean).join(", ");
  if (flat(clean.about)) { heading("about"); for (const text of clean.about.split(/\n+/).map(flat).filter(Boolean)) body.push(line(text)); }
  if (some(clean.jobs).length) { heading("jobs"); entries(some(clean.jobs), "role"); }
  if (some(clean.schools).length) { heading("schools"); entries(some(clean.schools), "what"); }
  for (const id of ["skills", "languages"]) if (listed(clean[id])) { heading(id); body.push(line(listed(clean[id]))); }
  if (points(clean.more).length) { heading("more"); bullets(clean.more); }
  const [width, height] = PAPERS[paper].map(side => Math.round(side * 20)), margin = 1080;
  const file = new D.Document({ title, creator: "Athena", styles: { default: { document: { run: { font, size: 21 } } } },
    numbering: { config: [{ reference: "points", levels: [{ level: 0, format: D.LevelFormat.BULLET, text: "•", alignment: D.AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 240 } } } }] }] },
    sections: [{ properties: { page: { size: { width, height }, margin: { top: margin, bottom: margin, left: margin, right: margin } } }, children: body }] });
  return new Uint8Array(await (await D.Packer.toBlob(file)).arrayBuffer());
}
