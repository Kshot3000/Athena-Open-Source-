/**
 * WRITER-1: what the page for Word files needs and is not drawing: which files it
 * takes, how large a page is shown, the ready pages, and what she is asked about
 * chosen words. The engine itself is ui/vendor/docxedit.
 */
export const MOST_BYTES = 25 * 1024 * 1024, KEEP_BYTES = 400 * 1024, MOST_WORDS = 3000, MOST_SWAPS = 2000;
export const bareName = name => String(name ?? "").replace(/\.[a-z]{2,5}$/i, "").trim().slice(0, 80);
/** "word" opens here, "pdf" is made into one first; "old" is a text file of another program, that has to be saved as .docx first. */
export function writerKind(name) { const end = /\.([a-z]+)$/i.exec(String(name ?? ""))?.[1].toLowerCase(); return end === "docx" ? "word" : end === "pdf" ? "pdf" : ["doc", "docm", "dot", "dotx", "dotm", "odt", "rtf", "pages", "wps"].includes(end) ? "old" : null; }
/** The start of a file that is locked with a password, or is a .doc under another name. */
export const isLocked = bytes => bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;
export const isZip = bytes => bytes[0] === 0x50 && bytes[1] === 0x4b;

export const ZOOMS = Object.freeze([.4, .5, .6, .7, .8, .9, 1, 1.15, 1.3, 1.5, 1.75, 2, 2.5, 3]);
export const nextZoom = (now, way) => way > 0 ? ZOOMS.find(one => one > now + .02) ?? ZOOMS.at(-1) : ZOOMS.findLast(one => one < now - .02) ?? ZOOMS[0];
/**
 * How large a page is at first: whole, and as large as the app's own letters. On a
 * narrow screen the empty edges are left out, so the words fill it.
 * @param page,content widths in CSS pixels at 100 percent
 */
export function firstZoom({ room, page, content, scale = 1, narrow = false }) {
  const wide = narrow ? content + 24 : page + 32; return Math.max(ZOOMS[0], Math.min(ZOOMS.at(-1), Math.floor(Math.min(room / wide, narrow ? 1 : Math.max(1, scale)) * 100) / 100));
}
/** A picture as wide as the words at most, in points. */
export function pictureSize(width, height, contentPoints) { const w = Math.min(width * .75, contentPoints), h = w * height / width, most = contentPoints * 1.2; return h > most ? { widthPoints: Math.round(most * width / height), heightPoints: Math.round(most) } : { widthPoints: Math.round(w), heightPoints: Math.round(h) }; }

/** An empty page or a letter as a Word file. `paper` is "letter" or "a4". */
export async function starter(kind, { paper = "letter", words = text => text, date = "" } = {}) {
  const D = await import("./vendor/studio/docx.min.js"), line = (text = "", more = {}) => new D.Paragraph({ children: text ? [new D.TextRun(text)] : [], ...more }), gap = { spacing: { before: 240, after: 240 } }, tight = { spacing: { after: 0 } };
  const children = kind !== "letter" ? [line()] : [line(words("[Your name]"), tight), line(words("[Your address]"), { spacing: { after: 360 } }), line(words("[Their name]"), tight), line(words("[Their address]"), { spacing: { after: 360 } }), line(date, { spacing: { after: 360 } }), line(words("Dear [name],"), gap), line(words("[What you want to say]")), line(words("Kind regards,"), { spacing: { before: 360, after: 480 } }), line(words("[Your name]"))];
  const head = (size, before) => ({ run: { font: "Calibri", size, color: "1F3864", bold: true }, paragraph: { spacing: { before, after: 120 }, keepNext: true } });
  const file = new D.Document({ creator: "", title: "", styles: { default: { document: { run: { font: "Calibri", size: 22 }, paragraph: { spacing: { after: 160, line: 264 } } }, title: { run: { font: "Calibri", size: 52, color: "1F3864" }, paragraph: { spacing: { after: 240 } } }, heading1: head(32, 360), heading2: head(26, 280), heading3: head(23, 240) } },
    sections: [{ properties: { page: { size: paper === "a4" ? { width: 11906, height: 16838 } : { width: 12240, height: 15840 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } }, children }] });
  return new Uint8Array(await (await D.Packer.toBlob(file)).arrayBuffer());
}

/** The styles a person knows by name. The file calls them by an id of its own. */
const KNOWN = [["normal", "Plain text"], ["title", "Title"], ["heading 1", "Heading"], ["heading 2", "Smaller heading"], ["heading 3", "Smallest heading"]];
/** @returns {{ id: string, label: string, own: boolean }[]} what the file has of them, and up to 12 of its own */
export function stylesOf(list) {
  const usable = list.filter(({ type, hidden }) => type === "paragraph" && !hidden), found = KNOWN.map(([name, label]) => { const one = usable.find(style => style.name.toLowerCase() === name); return one && { id: one.styleId, label, own: false }; }).filter(Boolean);
  const taken = new Set(found.map(({ id }) => id)); return [...found, ...usable.filter(({ styleId, quickStyle, semiHidden, name }) => quickStyle && !semiHidden && !taken.has(styleId) && !/^(?:header|footer|toc|heading [4-9])/i.test(name)).slice(0, 12).map(({ styleId, name }) => ({ id: styleId, label: name, own: true }))];
}

/** The chosen words, or the paragraph the caret is in. Null when they reach over several. */
export function chosenWords(range, paragraph) {
  if (!range || !paragraph || range.anchor.blockId !== range.head.blockId) return null;
  const [start, end] = [range.anchor.offset, range.head.offset].sort((a, b) => a - b), whole = start === end, at = place => { const span = paragraph.acceptedSpans.find(one => place >= one.start && place <= one.start + one.length); return span ? span.acceptedStart + place - span.start : null; };
  let from = whole ? 0 : at(start), to = whole ? paragraph.acceptedText.length : at(end); if (from === null || to === null) return null;
  const text = paragraph.acceptedText; while (from < to && /\s/.test(text[from])) from++; while (to > from && /\s/.test(text[to - 1])) to--;
  return { blockId: paragraph.blockId, start: from, length: to - from, text: text.slice(from, to), whole };
}
export const WAYS = Object.freeze({
  fix: "Correct the spelling, grammar and punctuation. Change nothing else, and keep the wording where it is right.",
  short: "Make it shorter and clearer. Keep every fact, name, date and amount.",
  kind: "Make it friendlier and warmer, without adding anything new.",
  formal: "Make it more formal and polite, without adding anything new.",
});
export function changePrompt(text, way) {
  const wish = WAYS[way] ?? String(way).replace(/\s+/g, " ").trim().slice(0, 300);
  return `Change this part of the owner's document. ${wish} Write in the language of the text${WAYS[way] ? "" : ", unless another one is asked for"}. Answer with the new text alone, in one paragraph: no introduction, no quotation marks around it, no notes.\n\nText:\n${text}`;
}
/** Her wording as it can stand in the page, or null when it is none. */
export function checkChange(answer, from) {
  let text = String(answer ?? "").replace(/\*\*|__|`/g, "").replace(/^\s*(?:text|new text|here(?:'s| is)[^:\n]{0,60})\s*:\s*/i, "").replace(/\s+/g, " ").trim();
  for (const [open, close] of ["\"\"", "“”", "„“", "«»"]) if (text.startsWith(open) && text.endsWith(close) && !from.trim().startsWith(open)) text = text.slice(1, -1).trim();
  return !text || text.length > Math.max(400, from.length * 5) || text === from.trim() || text.includes("\ufffc") ? null : text;
}
export const countWords = texts => texts.reduce((sum, text) => sum + (text.match(/[\p{L}\p{N}]+(?:['’.,-][\p{L}\p{N}]+)*/gu)?.length ?? 0), 0);
