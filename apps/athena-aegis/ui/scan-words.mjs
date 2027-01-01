/**
 * SCAN-WORDS-1: the words on a scanned page, laid unseen over their picture, so
 * that every PDF program can find, mark and copy them. The text reader
 * (ui/text-reader.mjs) tells the lines and where each letter stands. Sums and
 * bytes only, no DOM.
 */
/** How a line's box divides: the size of its letters, and how far its foot is from where they stand. */
const SIZE = .76, FOOT = .23;
/** Every letter of the unseen font is half as wide as it is high. Each word is then stretched to its place. */
const WIDE = .5;
/** Lines that lean less than this, about two degrees, are set straight. */
const LEAN = .04;
/** About half of a letter's width in most typefaces, as a share of its size: the reader only tells where its middle is. */
const halfOf = sign => /[mwMW@%—]/.test(sign) ? .42 : /[ijltfrI.,:;'’"!|()[\]/-]/.test(sign) ? .16 : /\p{Lu}/u.test(sign) ? .34 : .25;

/**
 * The words of a page with their places, in points from its bottom left.
 * @param lines {spots: [letter, middle][], corners}[] from the text reader, as shares of the picture
 * @returns {{x: number, y: number, angle: number, size: number, words: {text: string, from: number, to: number}[]}[]}
 */
export function placeWords(lines, width, height) {
  const rows = lines.flatMap(({ spots = [], corners }) => {
    const [start, end, , foot] = corners.map(([x, y]) => [x * width, (1 - y) * height]), far = Math.hypot(end[0] - start[0], end[1] - start[1]), tall = Math.hypot(start[0] - foot[0], start[1] - foot[1]); if (!(far > 0 && tall > 0)) return [];
    const words = []; let word = null;
    spots.forEach(([sign, share]) => { if (!sign.trim()) { word = null; return; } if (!word) words.push(word = { text: "", at: [] }); word.text += sign; word.at.push(share * far); });
    if (!words.length) return [];
    const sides = words.map(({ text, at }) => [at[0] - halfOf([...text][0]) * tall * SIZE, at.at(-1) + halfOf([...text].at(-1)) * tall * SIZE]);
    // A hidden space is made room for: without one "will be" is read as one word.
    for (let at = 1; at < sides.length; at++) { const gap = tall * SIZE * .2, lack = gap - (sides[at][0] - sides[at - 1][1]); if (lack > 0) { sides[at][0] += lack / 2; sides[at - 1][1] -= lack / 2; } }
    return [{ x: foot[0] + (start[0] - foot[0]) * FOOT, y: foot[1] + (start[1] - foot[1]) * FOOT, angle: Math.atan2(end[1] - start[1], end[0] - start[0]), tall, words: words.map(({ text }, at) => ({ text, from: Math.max(0, sides[at][0]), to: Math.max(Math.max(0, sides[at][0]) + .01, Math.min(far, sides[at][1])) })) }];
  });
  // The lines of one text differ by a hair, and a program that reads them should still take them for one size.
  const usual = rows.map(({ tall }) => tall).sort((a, b) => a - b)[rows.length >> 1];
  return rows.map(({ tall, ...row }) => ({ ...row, size: SIZE * (Math.abs(tall / usual - 1) < .28 ? usual : tall) }));
}

/** A TrueType font with one shape, number 1, for every letter: a plain block, so that a word that is found or marked is as high as its line. */
export function blockFont() {
  const shorts = (...list) => { const out = new Uint8Array(list.length * 2), view = new DataView(out.buffer); list.forEach((value, at) => view.setInt16(at * 2, value)); return out; };
  const tables = [
    ["glyf", shorts(1, 0, -250, 500, 950, 3, 0, 0x0101, 0x0101, 0, 500, 0, -500, -250, 0, 1200, 0, 0)],
    // Version 1.0, its magic number, 1000 units to a letter's height, the box they are in, long places for the letters.
    ["head", shorts(1, 0, 1, 0, 0, 0, 0x5F0F, 0x3CF5, 3, 1000, 0, 0, 0, 0, 0, 0, 0, 0, 0, -250, 500, 950, 0, 8, 2, 1, 0)],
    ["hhea", shorts(1, 0, 950, -250, 0, 500, 0, 0, 500, 1, 0, 0, 0, 0, 0, 0, 0, 2)],
    ["hmtx", shorts(500, 0, 500, 0)],
    ["loca", shorts(0, 0, 0, 0, 0, 36)],
    ["maxp", shorts(1, 0, 2, 4, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0)],
  ];
  const padded = length => Math.ceil(length / 4) * 4, head = 12 + tables.length * 16, out = new Uint8Array(tables.reduce((sum, [, data]) => sum + padded(data.length), head)), view = new DataView(out.buffer);
  const sum = (from, length) => { let all = 0; for (let at = from; at < from + padded(length); at += 4) all = (all + view.getUint32(at)) >>> 0; return all; };
  [1, 0, tables.length, 64, 2, tables.length * 16 - 64].forEach((value, at) => view.setUint16(at * 2, value)); let place = head, whole = 0;
  tables.forEach(([name, data], at) => { const row = 12 + at * 16; if (name === "head") whole = place + 8; out.set(data, place); [...name].forEach((sign, n) => { out[row + n] = sign.charCodeAt(0); }); view.setUint32(row + 4, sum(place, data.length)); view.setUint32(row + 8, place); view.setUint32(row + 12, data.length); place += padded(data.length); });
  view.setUint32(whole, (0xB1B0AFBA - sum(0, out.length)) >>> 0); return out;
}

const hex = (value, digits = 4) => value.toString(16).toUpperCase().padStart(digits, "0");
const inUtf16 = sign => Array.from({ length: sign.length }, (_, at) => hex(sign.charCodeAt(at))).join("");
const short = value => String(Number(value.toFixed(3)));
/** The sentences a PDF is drawn with. `code` gives each letter its number in the font. "3 Tr" draws nothing. */
export function wordsDrawn(rows, name, code) {
  const out = ["q BT 3 Tr"];
  for (const { x, y, angle, size, words } of rows) {
    const cos = Math.cos(angle), sin = Math.sin(angle), quarter = Math.round(angle / (Math.PI / 2)) * (Math.PI / 2), straight = Math.abs(angle - quarter) < LEAN, way = straight ? quarter : angle, c = Math.cos(way), s = Math.sin(way);
    out.push(`/${name} ${short(size)} Tf`);
    words.forEach(({ text, from, to }, each) => {
      // A line that leans by a hair is set straight, each word at its own height: otherwise readers take every word for a line.
      const signs = [...text], middle = (from + to) / 2, [px, py] = straight ? [x + cos * middle - c * (to - from) / 2, y + sin * middle - s * (to - from) / 2] : [x + cos * from, y + sin * from];
      const show = (list, wide) => out.push(`${short(Math.max(.01, wide / (list.length * WIDE * size)) * 100)} Tz <${list.map(sign => hex(code(sign))).join("")}> Tj`);
      out.push(`${[c, s, -s, c, px, py].map(short).join(" ")} Tm`); show(signs, to - from);
      // The space is stretched too, so a line is one band when it is marked.
      if (words[each + 1]) show([" "], words[each + 1].from - to);
    });
  }
  out.push("ET Q"); return out.join("\n");
}

/**
 * Lays the words over the pages.
 * @param lib pdf-lib  @param doc its PDFDocument  @param pages [{page, lines}]  @returns how many words there are
 */
export function addWords({ PDFName, PDFString }, doc, pages) {
  const laid = pages.map(({ page, lines }) => ({ page, rows: placeWords(lines ?? [], page.getWidth(), page.getHeight()) })).filter(({ rows }) => rows.length); if (!laid.length) return 0;
  const { context } = doc, codes = new Map(), code = sign => { if (!codes.has(sign)) codes.set(sign, codes.size + 1); return codes.get(sign); }, font = context.nextRef(), name = "AthenaWords";
  for (const { page, rows } of laid) { page.node.normalize(); page.node.setFontDictionary(PDFName.of(name), font); page.node.addContentStream(context.register(context.flateStream(wordsDrawn(rows, name, code)))); }
  const signs = [...codes], file = blockFont(), lists = Array.from({ length: Math.ceil(signs.length / 100) }, (_, at) => signs.slice(at * 100, at * 100 + 100));
  const map = `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${lists.map(list => `${list.length} beginbfchar\n${list.map(([sign, number]) => `<${hex(number)}> <${inUtf16(sign)}>`).join("\n")}\nendbfchar\n`).join("")}endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`;
  const glyphs = new Uint8Array((signs.length + 1) * 2); for (let at = 1; at <= signs.length; at++) glyphs[at * 2 + 1] = 1;
  const shape = context.register(context.obj({ Type: "FontDescriptor", FontName: name, Flags: 4, FontBBox: [0, -250, 500, 950], ItalicAngle: 0, Ascent: 950, Descent: -250, CapHeight: 700, StemV: 80, FontFile2: context.register(context.flateStream(file, { Length1: file.length })) }));
  const inner = context.register(context.obj({ Type: "Font", Subtype: "CIDFontType2", BaseFont: name, CIDSystemInfo: { Registry: PDFString.of("Adobe"), Ordering: PDFString.of("Identity"), Supplement: 0 }, DW: WIDE * 1000, CIDToGIDMap: context.register(context.flateStream(glyphs)), FontDescriptor: shape }));
  context.assign(font, context.obj({ Type: "Font", Subtype: "Type0", BaseFont: name, Encoding: "Identity-H", DescendantFonts: [inner], ToUnicode: context.register(context.flateStream(map)) }));
  return laid.reduce((sum, { rows }) => sum + rows.reduce((all, { words }) => all + words.length, 0), 0);
}
