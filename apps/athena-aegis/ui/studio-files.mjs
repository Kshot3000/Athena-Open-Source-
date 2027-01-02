/**
 * MAKE-1: turns a finished work into a real PowerPoint, Word or Excel file.
 * The writers (ui/vendor/studio) load only when a file is wanted. Everything
 * happens here on the device, and the result is bytes for the save window.
 */
import { pngUrl } from "./picture-source.mjs";
import { FONTS, PAGE, pieceSlide, titleSlide } from "./studio-layout.mjs";
import { moneySigns, painted, sheetCells, workMarkdown } from "./studio-source.mjs";
import { runsOf, sourceLine } from "./studio-text.mjs";

/** PAPER-LOOK-1: what every saved table looks like: a deep blue head, pale lines, every second row tinted. */
const DEEP = "12305F", PALE = "F3F7FC", THIN = "C9D5E6", GOLD = "B08D3E";
export const ready = work => work.pieces.filter(piece => piece.state === "done");

/** The picture a slide stands in, as PowerPoint takes it. Without it the slide has the plain color of its theme. */
async function readPlace(name) {
  const answer = await fetch(new URL(`./assets/slides/${name}.jpg`, import.meta.url)), bytes = new Uint8Array(await answer.arrayBuffer()); if (!answer.ok) return "";
  let all = ""; for (let i = 0; i < bytes.length; i += 32768) all += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return `image/jpeg;base64,${btoa(all)}`;
}
/** `picture(id)` gives the bytes of a picture that sits on a slide. */
export async function makePptx(work, picture, place = readPlace) {
  const { default: Pptx } = await import("./vendor/studio/pptx.min.js");
  const deck = new Pptx(), done = ready(work), clean = { ...work, pieces: done };
  deck.defineLayout({ name: "WIDE", width: PAGE.w, height: PAGE.h }); deck.layout = "WIDE";
  deck.title = work.title; deck.author = "Athena"; deck.company = ""; deck.subject = "";
  deck.theme = { headFontFace: FONTS.head, bodyFontFace: FONTS.body };
  const pictures = new Map();
  for (const { picture: id } of done) if (id && picture && !pictures.has(id)) { const bytes = await picture(id).catch(() => null); if (bytes) pictures.set(id, bytes); }
  const slides = [titleSlide(clean), ...done.map((_, i) => pieceSlide(clean, i))], places = new Map();
  for (const name of new Set(slides.map(slide => slide.place).filter(Boolean))) places.set(name, await place(name).catch(() => ""));
  const draw = ({ bg, place, boxes }, notes) => {
    const slide = deck.addSlide(), behind = places.get(place); slide.background = behind ? { data: behind, path: "place.jpg" } : { color: bg };
    for (const b of boxes) {
      const place = { x: b.x, y: b.y, w: b.w, h: b.h };
      if (b.t === "image") {
        const bytes = pictures.get(b.id); if (!bytes) continue;
        const view = new DataView(bytes.buffer, bytes.byteOffset), shape = view.getUint32(16) / view.getUint32(20), box = b.w / b.h;
        // Cropped to cover, like the preview: the full picture's size, then the part that shows.
        const w = shape > box ? b.h * shape : b.w, h = shape > box ? b.h : b.w / shape;
        slide.addImage({ data: pngUrl(bytes), x: b.x, y: b.y, w, h, altText: "Picture painted by Athena", sizing: { type: "crop", x: (w - b.w) / 2, y: (h - b.h) / 2, w: b.w, h: b.h } });
      } else if (b.t === "text") { if (b.text) slide.addText(b.text, { ...place, fontFace: FONTS[b.font], fontSize: b.size, color: b.color, bold: !!b.bold, align: b.align, valign: b.valign, margin: 0, fit: "shrink", lineSpacingMultiple: b.font === "head" ? .95 : 1 }); }
      else slide.addShape(b.t === "oval" ? "ellipse" : b.radius ? "roundRect" : "rect", { ...place, ...(b.radius ? { rectRadius: b.radius } : {}),
        fill: b.fill ? { color: b.fill, transparency: b.see ?? 0 } : { type: "none" }, line: b.line ? { color: b.line, width: b.width, transparency: b.alpha ?? 0 } : { type: "none" } });
    }
    if (notes) slide.addNotes(notes);
  };
  slides.forEach((slide, i) => draw(slide, i ? done[i - 1].notes : ""));
  return deck.write({ outputType: "uint8array" });
}

export async function makeDocx(work) {
  const D = await import("./vendor/studio/docx.min.js");
  const run = (text, more = {}) => new D.TextRun({ text, ...more });
  // A line break inside a paragraph stays one: a poem, or the end of a letter.
  const words = (block, more = {}) => runsOf(block).flatMap(({ text, b, i, s, c, a }) => {
    const look = { ...more, ...(b ? { bold: true } : {}), ...(i ? { italics: true } : {}), ...(s ? { strike: true } : {}), ...(c ? { font: "Consolas" } : {}) };
    const made = text.split("\n").map((line, n) => run(line, { ...look, ...(n ? { break: 1 } : {}), ...(a ? { style: "Hyperlink" } : {}) }));
    return a ? [new D.ExternalHyperlink({ link: a, children: made })] : made;
  });
  /** A column of prices is not as wide as the one with the notes. */
  const columns = rows => { const parts = rows[0].map((_, c) => Math.min(44, Math.max(9, ...rows.map(row => Math.max(String(row[c] ?? "").length, ...String(row[c] ?? "").split(/\s+/).map(word => word.length * 1.25)))))), all = parts.reduce((sum, part) => sum + part, 0); return parts.map(part => Math.floor(9360 * part / all)); };
  const grid = (rows, aligns = [], widths = columns(rows)) => new D.Table({ width: { size: 9360, type: D.WidthType.DXA }, borders: Object.fromEntries(["top", "bottom", "insideHorizontal"].map(at => [at, { style: D.BorderStyle.SINGLE, size: 4, color: THIN }]).concat(["left", "right", "insideVertical"].map(at => [at, { style: D.BorderStyle.NONE, size: 0, color: "auto" }]))), columnWidths: widths,
    rows: rows.map((row, r) => new D.TableRow({ tableHeader: r === 0, cantSplit: true, children: row.map((cell, c) => new D.TableCell({
      width: { size: widths[c] ?? 900, type: D.WidthType.DXA }, margins: { top: 90, bottom: 90, left: 140, right: 140 }, verticalAlign: "center",
      ...(r && !(r % 2) ? {} : { shading: { type: D.ShadingType.CLEAR, color: "auto", fill: r ? PALE : DEEP } }), children: [new D.Paragraph({ ...(aligns[c] ? { alignment: aligns[c] } : {}), children: [run(String(cell), r ? { bold: c === 0 && row.length > 1 } : { bold: true, color: "FFFFFF" })] })] })) })) });
  // Every numbered list is its own, one inside another too, and starts at the number it starts with here.
  let numbered = 0; const lists = [], starts = new Set([1]);
  const numbers = (block, last) => {
    const level = block.level ?? 0, goesOn = lists[level] && (block.n === undefined ? last === "ol" : block.n === lists[level].n + 1);
    if (!goesOn) { lists[level] = { start: block.n ?? 1, instance: ++numbered }; starts.add(lists[level].start); }
    lists.length = level + 1; lists[level].n = block.n;
    return { reference: `numbers-${lists[level].start}`, level, instance: lists[level].instance };
  };
  const inside = level => 720 * level;
  const body = ready(work).flatMap(piece => {
    let was = "";
    return [...(piece.heading ? [new D.Paragraph({ heading: D.HeadingLevel.HEADING_1, children: [run(piece.heading)] })] : []), ...piece.blocks.flatMap(block => {
      const last = was; was = block.type;
      if (block.type === "table") return [...(last ? [new D.Paragraph({ spacing: { line: 120, lineRule: "auto" }, children: [] })] : []), grid(block.rows, block.aligns), new D.Paragraph({ children: [] })];
      if (block.type === "h") return [new D.Paragraph({ heading: D.HeadingLevel.HEADING_2, children: words(block) })];
      if (block.type === "ul") return [new D.Paragraph({ numbering: { reference: block.box === undefined ? "dots" : block.box ? "done" : "open", level: block.level ?? 0 }, children: words(block) })];
      if (block.type === "ol") return [new D.Paragraph({ numbering: numbers(block, last), children: words(block) })];
      const indent = block.level ? { indent: { left: inside(block.level) } } : {};
      if (block.type === "code") return [new D.Paragraph({ ...indent, spacing: { before: 60, after: 200, line: 250, lineRule: "auto" }, shading: { type: D.ShadingType.CLEAR, color: "auto", fill: "F3F1EA" }, children: words(block, { font: "Consolas", size: 20 }) })];
      return [new D.Paragraph({ ...indent, spacing: { after: 160, ...(!block.level && /^[uo]l$/.test(last) ? { before: 160 } : {}) }, children: words(block) })];
    })];
  });
  const levels = (format, text, more = {}) => [0, 1, 2, 3].map(level => ({ level, format, text: text(level), alignment: D.AlignmentType.LEFT, ...(more.start === undefined ? {} : { start: more.start }), style: { paragraph: { indent: { left: inside(level + 1), hanging: 360 }, spacing: { after: 80 } }, ...(more.run ? { run: more.run } : {}) } }));
  const sign = (reference, text, more) => ({ reference, levels: levels(D.LevelFormat.BULLET, () => text, more) }), box = { run: { font: "Segoe UI Symbol" } };
  const style = (size, before, after, color = DEEP) => ({ run: { font: FONTS.head, size, color }, paragraph: { spacing: { before, after, line: 240, lineRule: "auto" }, keepNext: true } });
  const doc = new D.Document({
    title: work.title, creator: "Athena", description: "",
    styles: { default: { document: { run: { font: FONTS.body, size: 23 }, paragraph: { spacing: { line: 276, lineRule: "auto" } } }, title: style(56, 0, 80), heading1: style(34, 360, 140), heading2: style(26, 240, 100, "7A5C1E") } },
    numbering: { config: [sign("dots", "•"), sign("open", "☐", box), sign("done", "☑", box), ...[...starts].map(start => ({ reference: `numbers-${start}`, levels: levels(D.LevelFormat.DECIMAL, level => `%${level + 1}.`, { start }) }))] },
    sections: [{ properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
      footers: { default: new D.Footer({ children: [new D.Paragraph({ alignment: D.AlignmentType.RIGHT, children: [new D.TextRun({ children: [D.PageNumber.CURRENT], size: 18, color: "51606C" })] })] }) },
      children: [new D.Paragraph({ heading: D.HeadingLevel.TITLE, children: [run(work.title)] }),
        ...(work.subtitle ? [new D.Paragraph({ spacing: { after: 300 }, border: { bottom: { style: D.BorderStyle.SINGLE, size: 8, space: 10, color: "B08D3E" } }, children: [run(work.subtitle, { size: 26, color: "51606C" })] })] : []), ...body,
        ...(sourceLine(work) ? [new D.Paragraph({ spacing: { before: 360 }, children: [run(sourceLine(work), { size: 19, color: "51606C" })] })] : [])] }],
  });
  return new Uint8Array(await (await D.Packer.toBlob(doc)).arrayBuffer());
}

export async function makeXlsx(work) {
  const { default: write } = await import("./vendor/studio/xlsx.min.js");
  const { sheet } = ready(work)[0], { head, cells, total } = sheetCells(sheet), signs = moneySigns(sheet), used = new Set((sheet.formulas ?? []).flatMap(f => [f.left, f.right]));
  // One look for a whole column: $1,250.00 above $95.50, and 1999 stays 1999.
  const even = head.map((_, c) => cells.every(row => typeof row[c].value !== "number" || Number.isInteger(row[c].value))), whole = even.map((each, c) => each && (sheet.formulas ?? []).every(f => f.column !== c || even[f.left] && even[f.right])), look = (c, plain) => `${signs[c] ? `"${signs[c]}"` : ""}${whole[c] ? signs[c] ? "#,##0" : plain : "#,##0.00"}`;
  const share = (value, c) => !used.has(c) && /^-?\d{1,4}(?:\.\d+)?\s?%$/.test(value);
  const cell = ({ value, formula }, c, more = {}) => formula ? { type: "Formula", value: formula, format: look(c, "#,##0"), ...more }
    : value === "" ? { value: null, ...more } : typeof value === "number" ? { type: Number, value, format: look(c, "0"), ...more }
      : share(value, c) ? { type: Number, value: Number((parseFloat(value) / 100).toFixed(8)), format: value.includes(".") ? "0.0#%" : "0%", ...more } : { type: String, value, wrap: true, ...more };
  const widths = head.map((name, c) => ({ width: Math.min(44, Math.max(12, name.length + 4, ...cells.map(row => String(row[c].value).length + 3))) }));
  const line = { topBorderStyle: "thin", topBorderColor: `#${DEEP}`, backgroundColor: "#E4ECF7" }, side = head.map((_, c) => cells.some(row => typeof row[c].value === "number" || row[c].formula) ? { align: "right" } : {});
  const under = { bottomBorderStyle: "thin", bottomBorderColor: `#${THIN}`, height: 20, alignVertical: "center" };
  const file = write([head.map((value, c) => ({ type: String, value, fontWeight: "bold", textColor: "#FFFFFF", backgroundColor: `#${DEEP}`, bottomBorderStyle: "medium", bottomBorderColor: `#${GOLD}`, height: 26, alignVertical: "center", wrap: true, ...side[c] })),
    ...cells.map((row, r) => row.map((each, c) => cell(each, c, { ...under, ...(r % 2 ? { backgroundColor: `#${PALE}` } : {}) }))), ...(total ? [total.map((each, c) => cell(each, c, { fontWeight: "bold", height: 24, alignVertical: "center", ...line }))] : [])],
  { columns: widths, stickyRowsCount: 1, showGridLines: false, sheet: (work.title || "Sheet").replace(/[[\]:*?/\\']/g, " ").trim().slice(0, 31) || "Sheet" }, { fontFamily: FONTS.body, fontSize: 11 });
  return new Uint8Array(await (await file.toBlob()).arrayBuffer());
}
export const makeFile = (work, ext, picture) => painted(work.kind) ? picture(work.pieces.at(-1).id, work.kind === "video") : ext === "md" ? Promise.resolve(new TextEncoder().encode(workMarkdown(work))) : { slides: makePptx, document: makeDocx, sheet: makeXlsx }[work.kind](work, picture);
