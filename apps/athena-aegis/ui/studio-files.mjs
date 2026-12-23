/**
 * MAKE-1: turns a finished work into a real PowerPoint, Word or Excel file.
 * The writers (ui/vendor/studio) load only when a file is wanted. Everything
 * happens here on the device, and the result is bytes for the save window.
 */
import { pngUrl } from "./picture-source.mjs";
import { FONTS, PAGE, pieceSlide, titleSlide } from "./studio-layout.mjs";
import { sheetCells, workMarkdown } from "./studio-source.mjs";

export const ready = work => work.pieces.filter(piece => piece.state === "done");

/** `picture(id)` gives the bytes of a picture that sits on a slide. */
export async function makePptx(work, picture) {
  const { default: Pptx } = await import("./vendor/studio/pptx.min.js");
  const deck = new Pptx(), done = ready(work), clean = { ...work, pieces: done };
  deck.defineLayout({ name: "WIDE", width: PAGE.w, height: PAGE.h }); deck.layout = "WIDE";
  deck.title = work.title; deck.author = "Athena"; deck.company = ""; deck.subject = "";
  deck.theme = { headFontFace: FONTS.head, bodyFontFace: FONTS.body };
  const pictures = new Map();
  for (const { picture: id } of done) if (id && picture && !pictures.has(id)) { const bytes = await picture(id).catch(() => null); if (bytes) pictures.set(id, bytes); }
  const draw = ({ bg, boxes }, notes) => {
    const slide = deck.addSlide(); slide.background = { color: bg };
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
        fill: b.fill ? { color: b.fill } : { type: "none" }, line: b.line ? { color: b.line, width: b.width, transparency: b.alpha ?? 0 } : { type: "none" } });
    }
    if (notes) slide.addNotes(notes);
  };
  draw(titleSlide(clean), "");
  done.forEach((piece, i) => draw(pieceSlide(clean, i), piece.notes));
  return deck.write({ outputType: "uint8array" });
}

export async function makeDocx(work) {
  const D = await import("./vendor/studio/docx.min.js");
  const run = (text, more = {}) => new D.TextRun({ text, ...more });
  const grid = rows => new D.Table({ width: { size: 9360, type: D.WidthType.DXA }, columnWidths: rows[0].map(() => Math.floor(9360 / rows[0].length)),
    rows: rows.map((row, r) => new D.TableRow({ tableHeader: r === 0, cantSplit: true, children: row.map(cell => new D.TableCell({
      width: { size: Math.floor(9360 / row.length), type: D.WidthType.DXA }, margins: { top: 80, bottom: 80, left: 120, right: 120 },
      ...(r ? {} : { shading: { type: D.ShadingType.CLEAR, color: "auto", fill: "EEE8D8" } }), children: [new D.Paragraph({ children: [run(String(cell), { bold: !r })] })] })) })) });
  let numbered = 0;
  const body = ready(work).flatMap(piece => {
    let was = "";
    return [...(piece.heading ? [new D.Paragraph({ heading: D.HeadingLevel.HEADING_1, children: [run(piece.heading)] })] : []), ...piece.blocks.flatMap(block => {
      const last = was; was = block.type;
      if (block.type === "table") return [...(last ? [new D.Paragraph({ spacing: { line: 120, lineRule: "auto" }, children: [] })] : []), grid(block.rows), new D.Paragraph({ children: [] })];
      if (block.type === "h") return [new D.Paragraph({ heading: D.HeadingLevel.HEADING_2, children: [run(block.text)] })];
      if (block.type === "ul") return [new D.Paragraph({ numbering: { reference: "dots", level: 0 }, children: [run(block.text)] })];
      if (block.type === "ol") { if (last !== "ol") numbered++; return [new D.Paragraph({ numbering: { reference: "numbers", level: 0, instance: numbered }, children: [run(block.text)] })]; }
      return [new D.Paragraph({ spacing: { after: 160 }, children: [run(block.text)] })];
    })];
  });
  const level = (format, text) => [{ level: 0, format, text, alignment: D.AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 }, spacing: { after: 80 } } } }];
  const style = (size, before, after, color = "1B2733") => ({ run: { font: FONTS.head, size, color }, paragraph: { spacing: { before, after, line: 240, lineRule: "auto" }, keepNext: true } });
  const doc = new D.Document({
    title: work.title, creator: "Athena", description: "",
    styles: { default: { document: { run: { font: FONTS.body, size: 23 }, paragraph: { spacing: { line: 276, lineRule: "auto" } } }, title: style(56, 0, 80), heading1: style(34, 360, 140), heading2: style(26, 240, 100, "7A5C1E") } },
    numbering: { config: [{ reference: "dots", levels: level(D.LevelFormat.BULLET, "•") }, { reference: "numbers", levels: level(D.LevelFormat.DECIMAL, "%1.") }] },
    sections: [{ properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
      footers: { default: new D.Footer({ children: [new D.Paragraph({ alignment: D.AlignmentType.RIGHT, children: [new D.TextRun({ children: [D.PageNumber.CURRENT], size: 18, color: "51606C" })] })] }) },
      children: [new D.Paragraph({ heading: D.HeadingLevel.TITLE, children: [run(work.title)] }),
        ...(work.subtitle ? [new D.Paragraph({ spacing: { after: 300 }, border: { bottom: { style: D.BorderStyle.SINGLE, size: 8, space: 10, color: "B08D3E" } }, children: [run(work.subtitle, { size: 26, color: "51606C" })] })] : []), ...body] }],
  });
  return new Uint8Array(await (await D.Packer.toBlob(doc)).arrayBuffer());
}

export async function makeXlsx(work) {
  const { default: write } = await import("./vendor/studio/xlsx.min.js");
  const { head, cells, total } = sheetCells(ready(work)[0].sheet);
  const whole = cells.flat().every(c => typeof c.value !== "number" || Number.isInteger(c.value));
  const cell = ({ value, formula }, more = {}) => formula ? { type: "Formula", value: formula, format: whole ? "#,##0" : "#,##0.00", ...more }
    : value === "" ? { value: null, ...more } : typeof value === "number" ? { type: Number, value, format: Number.isInteger(value) ? "0" : "#,##0.00", ...more } : { type: String, value, wrap: true, ...more };
  const widths = head.map((name, c) => ({ width: Math.min(44, Math.max(12, name.length + 4, ...cells.map(row => String(row[c].value).length + 3))) }));
  const line = { topBorderStyle: "thin", topBorderColor: "#1B2733" };
  const file = write([head.map(value => ({ type: String, value, fontWeight: "bold", backgroundColor: "#EEE8D8", bottomBorderStyle: "thin", bottomBorderColor: "#B08D3E", wrap: true })),
    ...cells.map(row => row.map(c => cell(c))), ...(total ? [total.map(c => cell(c, { fontWeight: "bold", ...line }))] : [])],
  { columns: widths, stickyRowsCount: 1, sheet: (work.title || "Sheet").replace(/[[\]:*?/\\']/g, " ").trim().slice(0, 31) || "Sheet" }, { fontFamily: FONTS.body, fontSize: 11 });
  return new Uint8Array(await (await file.toBlob()).arrayBuffer());
}
export const makeFile = (work, ext, picture) => work.kind === "picture" ? picture(work.pieces.at(-1).id) : ext === "md" ? Promise.resolve(new TextEncoder().encode(workMarkdown(work))) : { slides: makePptx, document: makeDocx, sheet: makeXlsx }[work.kind](work, picture);
