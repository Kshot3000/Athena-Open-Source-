// Made PDFs for the proofs of the PDF page, written with the app's own pdf-lib.
import { PDFDocument, StandardFonts, degrees } from "../ui/vendor/pdf-lib/pdf-lib.min.mjs";

/** A plain lease of three pages; the last has a line to sign on. */
export async function leasePdf({ pages = 3, turn = 0, title = "Lease", lock = null } = {}) {
  const made = await PDFDocument.create(), words = await made.embedFont(StandardFonts.Helvetica), bold = await made.embedFont(StandardFonts.HelveticaBold); made.setTitle(title);
  for (let at = 1; at <= pages; at++) {
    const sheet = made.addPage([612, 792]); if (turn) sheet.setRotation(degrees(turn)); sheet.drawText(`${title} agreement`, { x: 72, y: 700, size: 22, font: bold });
    for (let line = 0; line < 12; line++) sheet.drawText(`${line + 1}. The tenant looks after the home and pays the rent on the first day.`, { x: 72, y: 660 - line * 22, size: 13, font: words });
    sheet.drawText(`Page ${at} of ${pages}`, { x: 72, y: 60, size: 13, font: words });
    if (at === pages) for (const [x, name] of [[72, "Signature"], [360, "Date"]]) { sheet.drawLine({ start: { x, y: 150 }, end: { x: x + 200, y: 150 } }); sheet.drawText(name, { x, y: 134, size: 11, font: words }); }
  }
  if (lock) made.encrypt(lock); return made.save();
}
export async function formPdf() {
  const made = await PDFDocument.create(), sheet = made.addPage([612, 792]), field = made.getForm().createTextField("name"); sheet.drawText("Name:", { x: 72, y: 700, size: 13 });
  field.setText("Olive Park"); field.addToPage(sheet, { x: 120, y: 690, width: 200, height: 24 }); return made.save();
}
/** One page for each list of lines. */
export async function linesPdf(pages) {
  const made = await PDFDocument.create(), words = await made.embedFont(StandardFonts.Helvetica);
  for (const lines of pages) { const sheet = made.addPage([612, 792]); lines.forEach((line, at) => line && sheet.drawText(line, { x: 50, y: 750 - at * 14, size: 9, font: words })); } return made.save();
}
