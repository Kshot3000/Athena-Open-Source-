const encoder = new TextEncoder();
const excerptBudget = 3600;
export const fileBudget = 512 * 1024;

/* ── FILES-AS-THEY-ARE-1: what a file is, and the words in it ──────── */
// The signs Windows-1252 has where Unicode has none: a text holding one of them, or a control sign, is no text.
// eslint-disable-next-line no-control-regex
const NO_TEXT = /[\u0000-\u0008\u000b\u000e-\u001a\u001c-\u001f\u0081\u008d\u008f\u0090\u009d]/u;
const starts = (bytes, text, from = 0) => [...text].every((letter, at) => bytes[from + at] === letter.charCodeAt(0));

/** What a file is, by its first bytes: a name can be wrong. */
export function fileKind(bytes) {
  if (!bytes?.length) return "empty";
  if (starts(bytes, "\xff\xd8\xff")) return "jpeg";
  if (starts(bytes, "\x89PNG")) return "png";
  if (starts(bytes, "GIF8")) return "gif";
  if (starts(bytes, "RIFF")) return starts(bytes, "WEBP", 8) ? "webp" : starts(bytes, "WAVE", 8) ? "sound" : "video";
  if (starts(bytes, "BM") && bytes[15] === 0 && bytes[16] === 0 && bytes[17] === 0) return "bmp";
  if (starts(bytes, "II*\0") || starts(bytes, "MM\0*")) return "tiff";
  if (starts(bytes, "ftyp", 4)) return starts(bytes, "avi", 8) ? "avif" : /^(?:he[iv]|m[is]f1)/.test(String.fromCharCode(...bytes.subarray(8, 12))) ? "heic" : starts(bytes, "M4A", 8) ? "sound" : "video";
  if (starts(bytes, "\x1a\x45\xdf\xa3")) return "video";
  if (starts(bytes, "ID3") || starts(bytes, "OggS") || starts(bytes, "fLaC") || bytes[0] === 0xff && (bytes[1] & 0xe6) === 0xe2) return "sound";
  if (starts(bytes, "PK")) return "zip";
  if (starts(bytes, "\xd0\xcf\x11\xe0")) return "ole";
  if (starts(bytes, "{\\rtf")) return "rtf";
  return new TextDecoder("latin1").decode(bytes.subarray(0, 1024)).includes("%PDF-") ? "pdf" : "text";
}

/**
 * The words of a text file, however Windows wrote it: UTF-8, UTF-16 (Notepad's
 * "Unicode", Excel's "Unicode text") or the old Windows letters (Excel's CSV).
 * Null when it is no text.
 */
export function decodeText(bytes) {
  const big = bytes[0] === 0xfe && bytes[1] === 0xff; let text = null;
  const wide = big || bytes[0] === 0xff && bytes[1] === 0xfe || bytes.length > 7 && bytes.subarray(0, 400).every((byte, at) => at % 2 ? !byte : byte);
  if (wide) text = new TextDecoder(big ? "utf-16be" : "utf-16le").decode(bytes);
  else try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
    catch { if (bytes.reduce((sum, byte) => sum + (byte < 128), 0) * 2 > bytes.length) text = new TextDecoder("windows-1252").decode(bytes); }
  return text === null || NO_TEXT.test(text) ? null : text;
}

const RTF_SIGNS = { par: "\n", line: "\n", sect: "\n\n", page: "\n\n", row: "\n", tab: "\t", cell: " | ", emdash: "\u2014", endash: "\u2013", lquote: "\u2018", rquote: "\u2019", ldblquote: "\u201c", rdblquote: "\u201d", bullet: "\u2022" };
const RTF_ASIDE = /^(?:fonttbl|colortbl|stylesheet|info|pict|object|themedata|colorschememapping|datastore|latentstyles|listtable|listoverridetable|rsidtbl|generator|xmlnstbl|fldinst|header[lrf]?|footer[lrf]?)$/;
/** The words of a WordPad file. Fonts, colours and pictures stay behind. */
export function rtfText(source) {
  let out = "", aside = false, width = 1, leave = 0; const held = [];
  for (const [whole, hex, word, number, sign, brace, text] of source.matchAll(/\\'([0-9a-f]{2})|\\([a-z]+)(-?\d+)? ?|\\([^a-z])|([{}])|([^\\{}]+)/gi)) {
    if (brace === "{") { held.push([aside, width]); continue; }
    if (brace) { [aside, width] = held.pop() ?? [false, 1]; continue; }
    if (sign === "*" || word && RTF_ASIDE.test(word)) { aside = true; continue; }
    if (aside) continue;
    if (word === "uc") width = Number(number); else if (word === "u") { out += String.fromCharCode((Number(number) + 65536) % 65536); leave = width; }
    else if (word) out += RTF_SIGNS[word] ?? "";
    else if (hex) leave ? leave-- : out += new TextDecoder("windows-1252").decode(Uint8Array.of(parseInt(hex, 16)));
    else if (sign) out += sign === "~" ? " " : sign === "_" ? "-" : "{}\\".includes(sign) ? sign : sign === "\n" || sign === "\r" ? "\n" : "";
    else { const words = (text ?? whole).replace(/[\r\n]+/g, ""), cut = Math.min(leave, words.length); leave -= cut; out += words.slice(cut); }
  }
  return out.replace(/ \| \n/g, "\n");
}

export const NOT_READ = "Athena reads PDF, Word (.docx) and plain text files. This is something else.";
/** Why she cannot read a file, and what helps. "" when only the usual words fit. */
export function otherFile(name, kind = "") {
  const end = /\.([a-z0-9]+)$/i.exec(String(name ?? ""))?.[1]?.toLowerCase() ?? "";
  if (/^(?:pptx?|odp|key)$/.test(end)) return "This is a presentation. Save it as a PDF in the program that made it, and I can read that.";
  if (/^(?:odt|pages|wpd|wps)$/.test(end)) return "This is a document from another program than Word. Save it there as .docx or PDF, and I can read that.";
  if (/^(?:xls[xmb]?|ods|numbers)$/.test(end)) return "This is a spreadsheet. Open it under Spreadsheets.";
  if (/^(?:zip|rar|7z|gz)$/.test(end)) return "This is a packed folder. Unpack it first, then choose the file inside.";
  if (["jpeg", "png", "gif", "webp", "bmp", "avif", "heic", "tiff"].includes(kind)) return "This is a picture, not a text. Under Photos I can read the words in it.";
  if (kind === "sound") return "This is a sound file, not a text.";
  return kind === "video" ? "This is a video, not a text." : "";
}

export const SVG_FILE = "This is a drawing made of lines (SVG). Save it as PNG, and choose that one.";
/** Why a picture does not open, and what helps. */
export async function pictureTrouble(file) {
  const bytes = new Uint8Array(await file.slice(0, 1024).arrayBuffer()), kind = fileKind(bytes);
  if (kind === "empty") return "This file is empty.";
  if (kind === "heic") return "This photo is a HEIC file, which cannot be opened here yet. Open it in your photo app, save it as JPG, and choose that one.";
  if (kind === "tiff") return "This picture is a TIFF file, which cannot be opened here yet. Open it in Paint or your photo app, save it as PNG, and choose that one.";
  if (["jpeg", "png", "gif", "webp", "bmp", "avif"].includes(kind)) return "This picture is damaged, or only a part of it arrived. Copy or download it again.";
  if (kind === "text" && /<svg[\s>]/i.test(new TextDecoder().decode(bytes))) return SVG_FILE;
  return kind === "pdf" ? "This is a PDF, not a picture." : kind === "video" ? "This is a video, not a picture." : "This is not a picture, whatever its name says.";
}

/** A picture from a file, the right way up. What goes wrong is said in plain words. */
export async function openPicture(file, view = globalThis, options = {}) {
  try { return await view.createImageBitmap(file, { imageOrientation: "from-image", ...options }); }
  catch { throw Object.assign(new Error(await pictureTrouble(file).catch(() => "This file was moved or changed. Choose it again.")), { plain: true }); }
}
/** What to say when a picture could not be used. */
export const pictureWords = error => error?.plain ? error.message : "That picture could not be opened. Try a JPG or a PNG.";

export function readUtf8(bytes) {
  if (!bytes.length) throw new Error("This file is empty.");
  if (bytes.length > fileBudget) throw new Error("This text is too long for this place. Add it to the chat instead, where it can be up to 25 MB.");
  const text = decodeText(bytes);
  if (text === null) throw new Error("This is not a plain text file.");
  return text;
}

export function makeExcerpt(name, text, start) {
  if (!text.trim()) throw new Error("Choose a file or paste some text.");
  if (encoder.encode(text).length > fileBudget) throw new Error("This text is too long for this place. Add it to the chat instead, where it can be up to 25 MB.");
  const lines = text.replace(/\r\n?/g,"\n").split("\n");
  if (!Number.isSafeInteger(start) || start < 1 || start > lines.length) {
    throw new Error("Choose a starting line from 1 to " + lines.length + ".");
  }
  const label = (name || "Pasted text").split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,"").slice(0,120) || "Document";
  const header = "Document excerpt from " + JSON.stringify(label) + " (source material)\n";
  let excerpt = header, count = 0;
  for (let i = start-1; i < lines.length && count < 40; i++) {
    const next = excerpt + "L" + (i+1) + " | " + lines[i] + "\n";
    if (encoder.encode(next).length > excerptBudget) break;
    excerpt = next;
    count++;
  }
  if (!count) { const error = new Error("That line is too long. Paste a shorter passage or choose another line."); error.tooLongLine = true; error.total = lines.length; throw error; }
  return {excerpt:excerpt.trimEnd(), first:start, last:start+count-1, total:lines.length};
}

export function addToDraft(draft, excerpt) {
  const next = [draft,excerpt].filter(Boolean).join("\n\n");
  if (encoder.encode(next).length > 12000) throw new Error("Shorten the current draft before adding this excerpt.");
  return next;
}
