/**
 * FAMILY-TREE-1: the letters of a GEDCOM file. New files are UTF-8; old
 * programs wrote ANSEL, where an accent stands before its letter, or the
 * alphabet of Windows.
 */
const SIGNS = { 0xA1: "Ł", 0xA2: "Ø", 0xA3: "Đ", 0xA4: "Þ", 0xA5: "Æ", 0xA6: "Œ", 0xB1: "ł", 0xB2: "ø", 0xB3: "đ", 0xB4: "þ", 0xB5: "æ", 0xB6: "œ", 0xB8: "ı", 0xBA: "ð", 0xC0: "°", 0xC3: "©", 0xC5: "¿", 0xC6: "¡", 0xC7: "ß", 0xCF: "ß" };
const ACCENTS = { 0xE0: "\u0309", 0xE1: "\u0300", 0xE2: "\u0301", 0xE3: "\u0302", 0xE4: "\u0303", 0xE5: "\u0304", 0xE6: "\u0306", 0xE7: "\u0307", 0xE8: "\u0308", 0xE9: "\u030C", 0xEA: "\u030A", 0xED: "\u0315", 0xEE: "\u030B", 0xEF: "\u0310", 0xF0: "\u0327", 0xF1: "\u0328", 0xF2: "\u0323", 0xF3: "\u0324", 0xF4: "\u0325", 0xF5: "\u0333", 0xF6: "\u0332", 0xF7: "\u0326", 0xF8: "\u031C", 0xF9: "\u032E" };
function ansel(bytes) {
  const out = []; let held = "";
  for (const byte of bytes) { if (ACCENTS[byte]) { held = ACCENTS[byte] + held; continue; } out.push(byte < 0x80 ? String.fromCharCode(byte) : SIGNS[byte] ?? "", held); held = ""; } return out.join("").normalize("NFC");
}
/** The text of a family tree file, or null when it is none. */
export function gedcomText(bytes) {
  const two = bytes[0] << 8 | bytes[1]; let text;
  if (two === 0xFFFE || two === 0xFEFF) text = new TextDecoder(two === 0xFFFE ? "utf-16le" : "utf-16be").decode(bytes);
  else {
    const head = String.fromCharCode(...bytes.subarray(0, 3000)), said = /^\s*1 CHAR\s+(\S+)/m.exec(head)?.[1]?.toUpperCase() ?? "";
    // Many files say ANSEL or ANSI and are UTF-8 all the same.
    try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { text = said === "ANSEL" ? ansel(bytes) : new TextDecoder("windows-1252").decode(bytes); }
  }
  text = text.replace(/^\uFEFF/, ""); return /^\s*0 +HEAD\b/.test(text) ? text : null;
}
