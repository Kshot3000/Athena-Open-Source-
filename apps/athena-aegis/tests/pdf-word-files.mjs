// Made PDFs for the proofs of PDF-WORD-1, written with the app's own pdf-lib. A PDF
// only says where words stand, so these say nothing of paragraphs, lists or tables.
import { PDFDocument, StandardFonts, rgb } from "../ui/vendor/pdf-lib/pdf-lib.min.mjs";

export const LONG = "The tenant keeps the home clean and in good order, and tells the landlord about any damage within three days after it was found. The landlord repairs what wears out by itself, such as the boiler, the roof and the pipes, and may enter the home only after a notice of one full day.";
const linesOf = (text, { width, size, font }) => text.split(" ").reduce((lines, word) => { const next = `${lines.at(-1)} ${word}`; if (!lines.length || font.widthOfTextAtSize(next, size) > width) lines.push(word); else lines[lines.length - 1] = next; return lines; }, []);
/** Words set in lines as a printer sets them. @returns the height after them */
function set(sheet, text, { x, y, width, size, font, step = size * 1.35 }) { for (const line of Array.isArray(text) ? text : linesOf(text, { width, size, font })) { sheet.drawText(line, { x, y, size, font }); y -= step; } return y; }
async function begin() { const made = await PDFDocument.create(); return { made, words: await made.embedFont(StandardFonts.TimesRoman), bold: await made.embedFont(StandardFonts.TimesRomanBold) }; }

/** Three pages: a title, paragraphs, lists, a drawn table with a wide box, a picture, a colored heading and "Page 1 of 3". */
export async function reportPdf({ png = null, lock = null } = {}) {
  const { made, words, bold } = await begin(), at = { x: 72, width: 468, size: 11 }; let y, over;
  for (let page = 1; page <= 3; page++) {
    const sheet = made.addPage([612, 792]); sheet.drawText("Garden club report", { x: 72, y: 750, size: 9, font: words }); sheet.drawText(`Page ${page} of 3`, { x: 280, y: 40, size: 9, font: words });
    if (page === 1) {
      sheet.drawText("The garden in spring", { x: 72, y: 700, size: 24, font: bold }); y = set(sheet, LONG, { ...at, y: 664, font: words }); y = set(sheet, LONG, { ...at, y: y - 10, font: words });
      sheet.drawText("What we need", { x: 72, y: y - 20, size: 15, font: bold, color: rgb(.12, .3, .62) }); y -= 44;
      for (const item of ["Twenty bags of soil, delivered to the back gate and not to the front, since the front gate is too narrow for the truck", "Six spades"]) { sheet.drawText("\u2022", { x: 80, y, size: 11, font: words }); y = set(sheet, item, { ...at, x: 98, width: 430, y, font: words }); }
      y -= 8; for (const [n, item] of ["Order the soil", "Paint the fence", "Invite the neighbors"].entries()) { sheet.drawText(`${n + 1}.`, { x: 80, y, size: 11, font: words }); y = set(sheet, item, { ...at, x: 98, width: 430, y, font: words }); }
    }
    if (page === 2) {
      const xs = [72, 300, 420, 540], ys = [700, 676, 640, 616, 592], line = (a, b) => sheet.drawLine({ start: { x: a[0], y: a[1] }, end: { x: b[0], y: b[1] }, thickness: .7 });
      ys.forEach(y => line([72, y], [540, y])); xs.forEach((x, k) => line([x, 700], [x, k === 1 ? 616 : 592]));
      const cell = (text, x, y, font = words) => sheet.drawText(text, { x: x + 5, y, size: 11, font });
      [["Item", "How many", "Price"], ["Soil from the shop near the old railway station", "20", "$140.00"], ["Spades", "6", "$89.40"], ["Total", "", "$229.40"]].forEach((row, r) => row.forEach((text, c) => text && cell(text, xs[c], [684, 663, 624, 600][r], r ? words : bold))); cell("that also delivers", 72, 648);
      y = set(sheet, LONG, { ...at, y: 560, font: words }); if (png) sheet.drawImage(await made.embedPng(png), { x: 256, y: y - 110, width: 100, height: 100 });
      sheet.drawText("Olive Park", { x: 72, y: 330, size: 11, font: bold }); const right = "June 4, 2026"; sheet.drawText(right, { x: 540 - words.widthOfTextAtSize(right, 11), y: 330, size: 11, font: words });
      // A page that is full, and whose last sentence goes on on the next one.
      over = linesOf(`${LONG} ${LONG} ${LONG} ${LONG} The club meets again when the days are longer and the first of the roses behind the library are open.`, { ...at, font: words }); set(sheet, over.splice(0, over.length - 1), { ...at, y: 300, font: words });
    }
    if (page === 3) set(sheet, over, { ...at, y: 700, font: words });
  }
  if (lock) made.encrypt(lock); return made.save();
}
/** A heading across the page and two columns under it, set line beside line. */
export async function columnsPdf() {
  const { made, words, bold } = await begin(), sheet = made.addPage([612, 792]); sheet.drawText("On the growth of roses near the water of a river", { x: 100, y: 720, size: 18, font: bold });
  for (const [k, x] of [72, 318].entries()) { let y = 680; for (let part = 1; part < 4; part++) y = set(sheet, `Part ${part} of column ${k + 1}. ${LONG}`, { x, y, width: 222, size: 10, font: words }) - 8; } return made.save();
}
/** Names, jobs and numbers side by side without any lines. */
export async function listPdf() {
  const { made, words } = await begin(), sheet = made.addPage([612, 792]); [["Sam Reed", "Owner of the bakery", "555-0101"], ["Ana Cole", "Manager", "555-0102"], ["Joe Hill", "Teacher", "555-0103"]].forEach((row, r) => row.forEach((text, c) => sheet.drawText(text, { x: [72, 230, 400][c], y: 700 - r * 18, size: 11, font: words })));
  return made.save();
}
/** One page that is only a picture (JPEG bytes). */
export async function scanPdf(jpeg) { const made = await PDFDocument.create(), sheet = made.addPage([612, 792]); sheet.drawImage(await made.embedJpg(jpeg), { x: 0, y: 0, width: 612, height: 792 }); return made.save(); }
