// Made PDFs for the proofs of the PDF page, written with the app's own pdf-lib.
import { PDFDocument, PDFName, PDFString, StandardFonts, degrees } from "../ui/vendor/pdf-lib/pdf-lib.min.mjs";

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
/** PDF-FORM-1: a slip with every kind of box. The one to tick says nothing about how it looks when empty, as in many real forms. */
export async function slipPdf() {
  const made = await PDFDocument.create(), sheet = made.addPage([612, 792]), last = made.addPage([612, 792]), form = made.getForm(), words = await made.embedFont(StandardFonts.Helvetica), write = (text, y) => sheet.drawText(text, { x: 60, y, size: 11, font: words });
  write("Field trip permission slip", 730); [["Child", 690], ["Notes", 620], ["May swim", 560], ["Lunch", 530], ["Shirt", 500], ["Signature", 430]].forEach(([text, y]) => write(text, y)); last.drawText("Keep this page.", { x: 60, y: 700, size: 11, font: words });
  form.createTextField("slip.child").addToPage(sheet, { x: 200, y: 684, width: 250, height: 20 }); form.getTextField("slip.child").addToPage(last, { x: 200, y: 640, width: 250, height: 20 });
  const notes = form.createTextField("slip.notes"); notes.enableMultiline(); notes.addToPage(sheet, { x: 200, y: 585, width: 250, height: 60 }); notes.setText("None"); notes.setFontSize(11);
  const swim = form.createCheckBox("slip.swim"); swim.addToPage(sheet, { x: 200, y: 556, width: 16, height: 16 }); swim.acroField.getWidgets()[0].getAppearances().normal.delete(PDFName.of("Off"));
  const lunch = form.createRadioGroup("slip.lunch"); lunch.addOptionToPage("own", sheet, { x: 200, y: 526, width: 14, height: 14 }); lunch.addOptionToPage("school", sheet, { x: 300, y: 526, width: 14, height: 14 });
  const shirt = form.createDropdown("slip.shirt"); shirt.addOptions(["Small", "Medium", "Large"]); shirt.select("Medium"); shirt.addToPage(sheet, { x: 200, y: 494, width: 100, height: 20 });
  const sign = made.context.register(made.context.obj({ Type: "Annot", Subtype: "Widget", FT: "Sig", T: PDFString.of("slip.sign"), F: 4, Rect: [200, 420, 400, 450], P: sheet.ref })); sheet.node.Annots().push(sign); form.acroForm.addField(sign);
  return made.save();
}
