/**
 * SPREADSHEET-1: some programs, among them the writer in our own Studio, leave
 * parts of xl/styles.xml out that Excel does without and the engine does not.
 * They are put in before it reads the file. Everything else in the zip is
 * copied as it is.
 */
export const MOST_UNZIPPED = 150 * 1024 * 1024;
const CRC = new Uint32Array(256).map((_, nr) => { let sum = nr; for (let bit = 0; bit < 8; bit++) sum = sum & 1 ? sum >>> 1 ^ 0xedb88320 : sum >>> 1; return sum; });
const crcOf = bytes => { let sum = ~0; for (const byte of bytes) sum = sum >>> 8 ^ CRC[(sum ^ byte) & 255]; return ~sum >>> 0; };
const viewOf = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

/** What lies in a zip, from its list at the end. Null when it is none, or a kind this does not read. */
export function listZip(bytes) {
  const view = viewOf(bytes); let end = bytes.length - 22; while (end >= 0 && end > bytes.length - 65_600 && view.getUint32(end, true) !== 0x06054b50) end--; if (end < 0 || view.getUint32(end, true) !== 0x06054b50) return null;
  const count = view.getUint16(end + 10, true), files = []; let at = view.getUint32(end + 16, true);
  for (let nr = 0; nr < count; nr++) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50) return null; const [names, extra, note] = [28, 30, 32].map(by => view.getUint16(at + by, true)), from = view.getUint32(at + 42, true); if (from + 30 > bytes.length) return null;
    const packed = view.getUint32(at + 20, true), start = from + 30 + view.getUint16(from + 26, true) + view.getUint16(from + 28, true); if (start + packed > bytes.length) return null;
    files.push({ name: new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + names)), method: view.getUint16(at + 10, true), crc: view.getUint32(at + 16, true), size: view.getUint32(at + 24, true), data: bytes.subarray(start, start + packed) }); at += 46 + names + extra + note;
  }
  return files;
}
export function writeZip(files) {
  const parts = [], list = []; let at = 0; const letters = new TextEncoder();
  for (const { name, method, crc, size, data } of files) {
    const title = letters.encode(name), head = new Uint8Array(30 + title.length), entry = new Uint8Array(46 + title.length), h = viewOf(head), e = viewOf(entry);
    h.setUint32(0, 0x04034b50, true); e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); for (const [view, by] of [[h, 4], [e, 6]]) { view.setUint16(by, 20, true); view.setUint16(by + 2, 0x800, true); view.setUint16(by + 4, method, true); view.setUint16(by + 8, 0x21, true); view.setUint32(by + 10, crc, true); view.setUint32(by + 14, data.length, true); view.setUint32(by + 18, size, true); view.setUint16(by + 22, title.length, true); }
    e.setUint32(42, at, true); head.set(title, 30); entry.set(title, 46); parts.push(head, data); list.push(entry); at += head.length + data.length;
  }
  const end = new Uint8Array(22), view = viewOf(end), size = list.reduce((sum, { length }) => sum + length, 0); view.setUint32(0, 0x06054b50, true); view.setUint16(8, files.length, true); view.setUint16(10, files.length, true); view.setUint32(12, size, true); view.setUint32(16, at, true);
  const out = new Uint8Array(at + size + 22); let to = 0; for (const part of [...parts, ...list, end]) { out.set(part, to); to += part.length; } return out;
}
async function unpack({ method, data }) { return new Uint8Array(await new Response(method ? new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw")) : new Blob([data])).arrayBuffer()); }

const SPACE = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
const PLAIN = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet ${SPACE}><fonts count="1"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellXfs></styleSheet>`;
/** The two parts the engine wants, in the places the format gives them. */
export function wholeStyles(xml) {
  const lead = /<(\w+:)?styleSheet\b/.exec(xml)?.[1] ?? "", has = name => new RegExp(`<${lead}${name}[\\s/>]`).test(xml), before = (text, name) => text.replace(new RegExp(`<${lead}${name}[\\s/>]`), hit => `<${lead}cellStyleXfs count="1"><${lead}xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></${lead}cellStyleXfs>${hit}`);
  let out = xml; if (!has("cellStyleXfs")) out = before(out, "cellXfs"); if (!has("cellStyles")) out = out.replace(`</${lead}cellXfs>`, `</${lead}cellXfs><${lead}cellStyles count="1"><${lead}cellStyle name="Normal" xfId="0" builtinId="0"/></${lead}cellStyles>`); return out;
}
/** @returns the same bytes when nothing is missing  @throws with `tooBig` when it unpacks to more than a device can hold */
export async function wholeBook(bytes) {
  const files = listZip(bytes); if (!files) return bytes; if (files.reduce((sum, { size }) => sum + size, 0) > MOST_UNZIPPED) throw Object.assign(new Error("too much"), { tooBig: true });
  const at = files.findIndex(({ name }) => name === "xl/styles.xml"), was = at < 0 ? "" : new TextDecoder().decode(await unpack(files[at])), xml = wholeStyles(was || PLAIN); if (was && xml === was) return bytes;
  const data = new TextEncoder().encode(xml), made = { name: "xl/styles.xml", method: 0, crc: crcOf(data), size: data.length, data }; if (at < 0) files.push(made); else files[at] = made; return writeZip(files);
}
