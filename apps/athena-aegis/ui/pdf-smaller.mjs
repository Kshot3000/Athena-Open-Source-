/**
 * PDF-SMALLER-1: the same PDF in fewer bytes, with no DOM. Nearly all of a large
 * PDF is its pictures, such as a page from a scanner, so only those are drawn
 * anew with fewer dots. Words and lines stay what they were: sharp at any size,
 * and still words that can be searched and copied.
 */
import { pdfLibrary } from "./pdf-library.mjs";

/** From the clearest to the smallest. `side` is the most dots a picture keeps on its long side. */
export const SIZES = Object.freeze([{ id: "clear", side: 2200, quality: .8 }, { id: "email", side: 1600, quality: .66 }, { id: "small", side: 1000, quality: .45 }].map(Object.freeze));
/** A picture under this many bytes is not worth touching, and one over this many dots does not fit in memory. */
const LEAST = 24 * 1024, MOST_DOTS = 60e6;
/** A picture is only replaced when that saves a fifth of it: drawing one anew always costs a little. */
const WORTH = .8;

/**
 * A JPEG without its notes: which way up the camera was, and its colour profile.
 * A PDF reads neither from there, so the drawing must not either.
 */
export function bareJpeg(bytes) {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const parts = [bytes.subarray(0, 2)]; let at = 2;
  while (at + 4 <= bytes.length && bytes[at] === 0xff) {
    const mark = bytes[at + 1]; if (mark === 0xff) { at++; continue; }
    if (mark === 0xda) break;
    const end = at + 2 + (bytes[at + 2] << 8 | bytes[at + 3]); if (mark !== 0xe1 && mark !== 0xe2) parts.push(bytes.subarray(at, end)); at = end;
  }
  parts.push(bytes.subarray(at));
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0)); let to = 0;
  for (const part of parts) { out.set(part, to); to += part.length; } return out;
}

/** Undoes the row filters of PNG, which many programs use inside a PDF as well. */
export function unfiltered(data, width, height, colors) {
  const row = width * colors, out = new Uint8Array(row * height); if (data.length < (row + 1) * height) return null;
  for (let y = 0; y < height; y++) {
    const from = y * (row + 1), kind = data[from], to = y * row; if (kind > 4) return null;
    for (let x = 0; x < row; x++) {
      const left = x >= colors ? out[to + x - colors] : 0, up = y ? out[to + x - row] : 0, corner = y && x >= colors ? out[to + x - row - colors] : 0; let add = 0;
      if (kind === 1) add = left; else if (kind === 2) add = up; else if (kind === 3) add = left + up >> 1;
      else if (kind === 4) { const p = left + up - corner, a = Math.abs(p - left), b = Math.abs(p - up), c = Math.abs(p - corner); add = a <= b && a <= c ? left : b <= c ? up : corner; }
      out[to + x] = data[from + 1 + x] + add;
    }
  }
  return out;
}

/** What a picture in the file is made of, or null when it is of a kind that is left as it is. */
function pictureIn(stream, lib) {
  const { PDFName, PDFNumber, PDFArray, PDFRawStream, decodePDFRawStream } = lib, dict = stream.dict, get = name => dict.lookup(PDFName.of(name));
  const number = name => { const value = get(name); return value instanceof PDFNumber ? value.asNumber() : 0; };
  const width = number("Width"), height = number("Height"), dots = width * height;
  if (stream.contents.length < LEAST || !dots || dots > MOST_DOTS || number("BitsPerComponent") !== 8 || get("Decode") || String(get("ImageMask")) === "true") return null;
  // One colour that is see-through, or edges already mixed with it: new dots would show there.
  if (get("Mask") instanceof PDFArray || get("SMask")?.dict?.get(PDFName.of("Matte"))) return null;
  const space = get("ColorSpace"), family = String(space instanceof PDFArray ? space.lookup(0) : space);
  const colors = { "/DeviceRGB": 3, "/CalRGB": 3, "/DeviceGray": 1, "/CalGray": 1 }[family] ?? (family === "/ICCBased" ? Number(String(space.lookup(1)?.dict?.lookup(PDFName.of("N")))) : 0);
  if (colors !== 1 && colors !== 3) return null;
  let filter = get("Filter"), settings = get("DecodeParms");
  if (filter instanceof PDFArray) { if (filter.size() !== 1) return null; filter = filter.lookup(0); if (settings instanceof PDFArray) settings = settings.lookup(0); }
  if (String(filter) === "/DCTDecode") { const jpeg = bareJpeg(stream.contents); return jpeg && { width, height, colors, jpeg: () => jpeg }; }
  if (String(filter) !== "/FlateDecode") return null;
  const set = name => { const value = settings?.lookup?.(PDFName.of(name)); return value instanceof PDFNumber ? value.asNumber() : 0; }, filtered = set("Predictor") >= 10;
  if (set("Predictor") > 1 && !(filtered && set("Columns") === width && (set("Colors") || 1) === colors)) return null;
  return { width, height, colors, dots: () => {
    // The library knows no row filters, so it is given the packed bytes alone.
    const alone = dict.clone(); alone.delete(PDFName.of("DecodeParms")); alone.set(PDFName.of("Filter"), PDFName.of("FlateDecode"));
    const data = decodePDFRawStream(PDFRawStream.of(alone, stream.contents)).decode(), plain = filtered ? unfiltered(data, width, height, colors) : data;
    if (!plain || plain.length < dots * colors) return null;
    const rgba = new Uint8ClampedArray(dots * 4); for (let at = 0; at < dots; at++) { for (let c = 0; c < 3; c++) rgba[at * 4 + c] = plain[at * colors + (colors === 3 ? c : 0)]; rgba[at * 4 + 3] = 255; } return rgba;
  } };
}

/**
 * @param bytes the finished PDF
 * @param draw async ({width, height, jpeg?, dots?}, sizes) => for each size {bytes, width, height}, a JPEG in colour
 * @param onStep (done, of) before each picture; false stops the work
 * @returns {Promise<Uint8Array[] | null>} one PDF for each of SIZES, or null when it was stopped
 */
export async function smallerPdfs(bytes, draw, onStep = () => true) {
  const lib = await pdfLibrary(), { PDFDocument, PDFName, PDFNumber, PDFRawStream } = lib;
  const file = await PDFDocument.load(bytes, { updateMetadata: false }), context = file.context, pictures = [];
  for (const [ref, object] of context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream)) continue;
    // Some programs write a page's words and lines without packing them.
    if (!object.dict.has(PDFName.of("Filter")) && object.contents.length > 400) {
      const packed = context.flateStream(object.contents); if (packed.contents.length < object.contents.length) { const dict = object.dict.clone(); dict.set(PDFName.of("Filter"), PDFName.of("FlateDecode")); dict.delete(PDFName.of("DecodeParms")); dict.set(PDFName.of("Length"), PDFNumber.of(packed.contents.length)); context.assign(ref, PDFRawStream.of(dict, packed.contents)); }
      continue;
    }
    if (String(object.dict.lookup(PDFName.of("Subtype"))) !== "/Image") continue;
    const picture = pictureIn(object, lib); if (picture) pictures.push({ ref, object, picture });
  }
  for (const [at, each] of pictures.entries()) {
    if (onStep(at + 1, pictures.length) === false) return null;
    const { width, height, jpeg, dots } = each.picture; let made = null;
    try { const what = jpeg ? { jpeg: jpeg() } : { dots: dots() }; if (what.jpeg || what.dots) made = await draw({ width, height, ...what }, SIZES); } catch { /* one that will not open stays as it is */ }
    let best = each.object;
    each.made = SIZES.map((_, size) => {
      const next = made?.[size]; if (!next || next.bytes.length > best.contents.length * WORTH) return best;
      const dict = each.object.dict.clone(), put = (name, value) => dict.set(PDFName.of(name), value);
      put("Filter", PDFName.of("DCTDecode")); dict.delete(PDFName.of("DecodeParms")); put("Width", PDFNumber.of(next.width)); put("Height", PDFNumber.of(next.height)); put("Length", PDFNumber.of(next.bytes.length));
      // What is drawn anew is always in colour, also when it was grey.
      if (each.picture.colors === 1) put("ColorSpace", PDFName.of("DeviceRGB"));
      return best = PDFRawStream.of(dict, next.bytes);
    });
  }
  if (onStep(pictures.length, pictures.length) === false) return null;
  const out = []; for (const size of SIZES.keys()) { for (const { ref, made } of pictures) context.assign(ref, made[size]); out.push(await file.save()); }
  return out;
}

/** The choices worth showing: each one clearly smaller than the one before, the first than the file now. */
export function choicesOf(now, sizes) {
  const out = []; let last = now;
  for (const [at, size] of sizes.entries()) if (size <= last * .95) { out.push(at); last = size; }
  return out;
}
/** The one that is marked at first: the clearest that fits, or the smallest there is. Without a limit, the one for email. */
export function firstChoice(choices, sizes, under = 0) {
  if (!choices.length) return -1;
  if (under) return choices.find(at => sizes[at] <= under) ?? choices.at(-1);
  return choices.includes(1) ? 1 : choices[0];
}
