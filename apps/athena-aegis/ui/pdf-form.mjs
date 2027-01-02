/**
 * PDF-FORM-1: the boxes of a PDF form, filled in where they stand.
 *
 * What is filled in belongs to the whole file, by the name of the field: {name:
 * text}. A tick and a choice are text too, the name the file itself gives to
 * them, and "" when nothing is chosen. PDF.js draws it with the letters the form
 * asks for, and pdf-lib writes it, so the new file looks as the page did here.
 */
const LONGEST = 4000;

/**
 * The boxes of a page that can be filled in, in the form's own order.
 * @param notes what PDF.js knows of the page's annotations
 */
export function boxesOf(notes) {
  return notes.flatMap(note => {
    if (note.subtype !== "Widget" || note.readOnly || note.hidden || note.noView || !note.fieldName || !(note.rect?.[2] - note.rect?.[0] > 2 && note.rect[3] - note.rect[1] > 2)) return [];
    const box = { id: note.id, name: note.fieldName, rect: note.rect, label: String(note.alternativeText || "").trim() || note.fieldName.split(".").pop().replace(/\[\d+\]/g, "").replace(/_+/g, " ") };
    if (note.fieldType === "Sig") return [{ ...box, kind: "sign" }];
    if (note.fieldType === "Tx" && !note.fileSelect) return [{ ...box, kind: "text", value: textOf(note.fieldValue), long: !!note.multiLine, secret: !!note.password, most: note.maxLen > 0 ? note.maxLen : LONGEST, size: note.defaultAppearanceData?.fontSize || 0, side: ["left", "center", "right"][note.textAlignment] ?? "left" }];
    if (note.fieldType === "Ch" && note.options?.length) return [{ ...box, kind: "pick", value: textOf(note.fieldValue), options: note.options.map(({ exportValue, displayValue }) => ({ value: textOf(exportValue), words: textOf(displayValue) || textOf(exportValue) })) }];
    const on = note.checkBox ? note.exportValue : note.radioButton ? note.buttonValue : null;
    return on ? [{ ...box, label: note.checkBox ? box.label : `${box.label}: ${on}`, kind: note.checkBox ? "tick" : "one", on, value: String(note.fieldValue).toLowerCase() === on.toLowerCase() ? on : "" }] : [];
  });
}
const textOf = value => Array.isArray(value) ? textOf(value[0]) : typeof value === "string" ? value.replace(/\r\n?/g, "\n") : "";

/** What PDF.js needs to draw the boxes as they are filled in: pairs of an id and its value. */
export const drawnAs = (boxes, answers) => boxes.filter(box => box.kind !== "sign" && box.name in answers).map(box => [box.id, { value: box.on ? answers[box.name] === box.on : answers[box.name] }]);

/** The pages of one file with a field filled in. */
export const answerPages = (pages, source, name, value) => { const found = pages.find(page => page.source === source), answers = Object.freeze({ ...found?.answers, [name]: value }); return pages.map(page => page.source === source ? Object.freeze({ ...page, answers }) : page); };

/**
 * Writes the answers into the form of a file that is open for writing, and makes
 * the whole form part of its pages.
 * @returns the numbers of the pages that hold words the form's letters cannot write (Greek, Chinese)
 */
export function fillForm(file, answers, lib) {
  const { PDFTextField, PDFCheckBox, PDFRadioGroup, PDFDropdown, PDFOptionList, PDFSignature, PDFName, PDFDict } = lib, form = file.getForm(), fields = form.getFields(), hard = new Set(); if (!fields.length) return hard;
  const nameOf = state => state?.decodeText?.() ?? "", off = PDFName.of("Off"); let empty, known;
  const none = () => empty ??= file.context.register(file.context.formXObject([])), fits = text => { known ??= new Set(form.getDefaultFont().getCharacterSet()); return [...text.replace(/\n/g, "")].every(letter => known.has(letter.codePointAt(0))); };
  const sheets = field => { const dicts = new Set(field.acroField.getWidgets().map(widget => widget.dict)); file.getPages().forEach((page, at) => { const notes = page.node.Annots(); for (const each of notes?.asArray() ?? []) if (dicts.has(file.context.lookup(each))) hard.add(at); }); };
  for (const field of fields) {
    const value = answers?.[field.getName()];
    if (field instanceof PDFCheckBox || field instanceof PDFRadioGroup) {
      // The state of a box can be a mere number, and its real name stands in a list of the field. PDF.js says the name.
      const list = field.acroField.getExportValues?.(); let chosen = off;
      for (const [at, widget] of field.acroField.getWidgets().entries()) {
        // Many forms say nothing about how an empty box looks. Without a picture for it the form could not become part of the page.
        const normal = widget.getAppearances()?.normal; if (normal instanceof PDFDict && !normal.has(off)) normal.set(off, none());
        if (value !== undefined) { const on = value && (nameOf(list?.[at]) || nameOf(widget.getOnValue())) === value ? widget.getOnValue() : off; widget.setAppearanceState(on); if (on !== off) chosen = on; }
        else if (normal instanceof PDFDict && !normal.has(widget.getAppearanceState() ?? off)) widget.setAppearanceState(off);
      }
      if (value !== undefined) field.acroField.dict.set(PDFName.of("V"), chosen);
      continue;
    }
    if (value !== undefined) try {
      if (!fits(value)) throw new Error("letters");
      if (field instanceof PDFTextField) { if (field.isRichFormatted()) field.disableRichFormatting(); field.setText(value || undefined); }
      else if (field instanceof PDFDropdown || field instanceof PDFOptionList) { const chosen = field.acroField.getOptions().find(each => (each.value.decodeText?.() ?? "") === value); if (chosen) field.select((chosen.display ?? chosen.value).decodeText()); else field.clear(); }
      if (field.defaultUpdateAppearances && !(field instanceof PDFSignature)) field.defaultUpdateAppearances(form.getDefaultFont());
    } catch { sheets(field); try { if (field instanceof PDFTextField) { field.setText(undefined); field.defaultUpdateAppearances(form.getDefaultFont()); } } catch { /* its page becomes a picture, so nothing of this is seen */ } }
    // A box for a signature that nobody signed has no picture at all.
    for (const widget of field.acroField.getWidgets()) if (!widget.getAppearances()?.normal) widget.setNormalAppearance(none());
  }
  form.flatten(); return hard;
}

/**
 * The boxes on the page that is open: real fields above its picture, so the
 * keyboard, a screen reader and a phone's own list of choices work as ever.
 * @param does.answer(box, value) something was filled in
 * @param does.sign(box) a box for a signature was pressed
 * @param does.near(node, box) a box is about to be written in
 */
export function createBoxes(layer, does) {
  const document = layer.ownerDocument; let shown = "", nodes = [];
  function make(box) {
    const node = document.createElement(box.kind === "text" && box.long ? "textarea" : box.kind === "pick" ? "select" : "input"); node.className = "pdf-box"; node.dataset.box = box.kind; node.setAttribute("aria-label", box.label);
    if (box.kind === "sign") { node.type = "button"; node.addEventListener("click", () => does.sign(box)); return node; }
    if (box.kind === "tick" || box.kind === "one") { node.type = box.kind === "tick" ? "checkbox" : "radio"; node.name = `pdf ${box.name}`; node.addEventListener("change", () => does.answer(box, node.checked ? box.on : "")); return node; }
    if (box.kind === "pick") { for (const each of box.options.some(({ value }) => !value) ? box.options : [{ value: "", words: "" }, ...box.options]) node.append(new document.defaultView.Option(each.words, each.value)); node.addEventListener("change", () => does.answer(box, node.value)); return node; }
    if (!box.long) { node.type = box.secret ? "password" : "text"; node.enterKeyHint = "next"; }
    node.maxLength = box.most; node.autocomplete = "off"; node.spellcheck = false; node.style.textAlign = box.side;
    node.addEventListener("focus", () => does.near(node, box));
    node.addEventListener("change", () => { node.dataset.fresh = ""; does.answer(box, node.value); });
    node.addEventListener("keydown", event => { if (event.key !== "Enter" || box.long || event.isComposing) return; event.preventDefault(); const next = nodes[nodes.indexOf(node) + 1]; if (next) next.focus(); else node.blur(); });
    return node;
  }
  return {
    /** @param key the page, so that the fields stay the same while it is open */
    show(key, boxes, view, scale, answers = {}) {
      if (shown !== key) { shown = key; nodes = boxes.map(make); layer.replaceChildren(...nodes); }
      boxes.forEach((box, at) => {
        const node = nodes[at], [[ax, ay], [bx, by]] = [[0, 1], [2, 3]].map(([x, y]) => view.convertToViewportPoint(box.rect[x], box.rect[y])), w = Math.abs(bx - ax), h = Math.abs(by - ay), value = answers[box.name] ?? box.value;
        Object.assign(node.style, { left: `${Math.min(ax, bx)}px`, top: `${Math.min(ay, by)}px`, width: `${w}px`, height: `${h}px` });
        if (box.on) node.checked = value === box.on;
        else if (box.kind !== "sign") { if (document.activeElement !== node && node.value !== value) node.value = value; if (box.kind === "text") node.style.setProperty("--letters", `${Math.min(box.size ? box.size * scale : box.long ? 12 * scale : Infinity, h / 1.35)}px`); }
      });
    },
    /** What is being written counts already, before the field is left. */
    flush() { const node = document.activeElement; if (!nodes.includes(node)) return; node.blur(); },
    /** The picture of the page shows what was written. */
    settle() { for (const node of nodes) delete node.dataset.fresh; },
    clear() { shown = ""; nodes = []; layer.replaceChildren(); }, holds: node => nodes.includes(node),
  };
}
