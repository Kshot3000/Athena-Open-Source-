/**
 * PHOTO-WORDS-1: the day a photo was taken. A camera writes it into the file
 * (EXIF), and where a messenger took that out, phones often leave it in the
 * name: "IMG-20261224-WA0007.jpg". The date of the file itself is never used:
 * it is the day it was copied or downloaded. Read on this device only.
 */
const TAKEN = 0x9003, SCANNED = 0x9004, EXIF = 0x8769, HEAD = 512 * 1024;
const letters = (view, at, many) => { let out = ""; for (let i = at; i < at + many && i < view.byteLength; i++) out += String.fromCharCode(view.getUint8(i)); return out; };

/** A real day, not after tomorrow. @returns {{date: Date, time: boolean} | null} */
function day([, year, month, date, hour, minute], now) {
  const at = new Date(+year, month - 1, +date, +(hour ?? 12), +(minute ?? 0));
  return +year >= 1900 && at.getMonth() === month - 1 && at.getDate() === +date && at - now < 864e5 ? { date: at, time: hour !== undefined } : null;
}
/** The date inside a TIFF block, which is what EXIF is. */
function inTiff(view, now) {
  const order = letters(view, 0, 2), little = order === "II"; if (!little && order !== "MM") return null;
  const short = at => view.getUint16(at, little), long = at => view.getUint32(at, little);
  /** The entry of a list with this number, as the place of its value. */
  const entry = (list, tag) => { const many = short(list); for (let i = 0; i < many; i++) { const at = list + 2 + i * 12; if (short(at) === tag) return at; } return 0; };
  const more = entry(long(4), EXIF); if (!more) return null;
  for (const tag of [TAKEN, SCANNED]) {
    const at = entry(long(more + 8), tag), text = at ? letters(view, long(at + 8), 19) : "", hit = /^(\d{4})[:\-/](\d\d)[:\-/](\d\d)(?:[ T](\d\d):(\d\d):\d\d)?/.exec(text), found = hit && day(hit, now);
    if (found) return found;
  }
  return null;
}
/** Where the EXIF block of a JPEG, PNG or WebP begins, or -1. */
function exifAt(view) {
  const skip = at => letters(view, at, 4) === "Exif" ? at + 6 : at;
  if (view.byteLength > 12 && view.getUint16(0) === 0xffd8) {
    for (let at = 2; at + 10 < view.byteLength && view.getUint8(at) === 0xff; at += 2 + view.getUint16(at + 2)) {
      const mark = view.getUint8(at + 1); if (mark === 0xda) return -1;
      if (mark === 0xe1 && letters(view, at + 4, 4) === "Exif") return at + 10;
    }
  } else if (letters(view, 1, 3) === "PNG") {
    for (let at = 8; at + 12 < view.byteLength; at += 12 + view.getUint32(at)) if (letters(view, at + 4, 4) === "eXIf") return skip(at + 8);
  } else if (letters(view, 0, 4) === "RIFF" && letters(view, 8, 4) === "WEBP") {
    for (let at = 12; at + 8 < view.byteLength; at += 8 + view.getUint32(at + 4, true) + view.getUint32(at + 4, true) % 2) if (letters(view, at, 4) === "EXIF") return skip(at + 8);
  }
  return -1;
}
/** @param bytes the file, or its beginning */
export function dateIn(bytes, now = new Date()) {
  // A file that is cut off or odd says nothing, and that is all.
  try { const view = new DataView(bytes), at = exifAt(view); return at < 0 ? null : inTiff(new DataView(bytes, at), now); } catch { return null; }
}
/** "PXL_20261224_153012345.jpg", "Screenshot 2026-12-24 at 15.30.12.png". */
export function dateInName(name, now = new Date()) {
  const hit = /(?:^|\D)((?:19|20)\d\d)([-_.]?)(0[1-9]|1[0-2])\2(0[1-9]|[12]\d|3[01])(?:(?:[-_ T.]| at )([01]\d|2[0-3])([-_.:]?)([0-5]\d)\6[0-5]\d\d{0,3})?(?!\d)/.exec(String(name ?? ""));
  return hit && day([0, hit[1], hit[3], hit[4], hit[5], hit[7]], now);
}
/** @returns {Promise<{date: Date, time: boolean, from: "photo" | "name"} | null>} */
export async function takenOn(file, now = new Date()) {
  // A JPEG has it at its beginning; the others may have it at their end.
  let bytes = null; try { bytes = await (/\.(?:png|webp)$/i.test(file.name) ? file : file.slice(0, HEAD)).arrayBuffer(); } catch { /* the name may still say it */ }
  const inside = bytes && dateIn(bytes, now); if (inside) return { ...inside, from: "photo" };
  const named = dateInName(file.name, now); return named && { ...named, from: "name" };
}
/** "Jul 14, 2026", in the owner's own way; with the time when that was asked for and is known. */
export const dateWords = (date, locale, time = false) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", ...(time && { timeStyle: "short" }) }).format(date);
