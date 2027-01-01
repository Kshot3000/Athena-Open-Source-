/**
 * MAKE-1: where everything sits on a slide. Pure: no DOM, no files.
 *
 * A slide is a list of boxes in inches on a 13.333 x 7.5 page. The preview
 * and the PowerPoint file are both drawn from this one list, so what the
 * owner sees is what opens in PowerPoint. Text boxes carry the `path` of the
 * words they show, which is how an edit finds its way back.
 */
import { sourceLine } from "./studio-text.mjs";

export const PAGE = Object.freeze({ w: 13.333, h: 7.5 });
export const THEMES = Object.freeze({
  olympus: Object.freeze({ name: "Olympus", bg: "07111F", panel: "10253A", ink: "F6F1E4", soft: "B7C9D6", accent: "D9BC7E", glow: "62E5FF", rule: "2A4A63" }),
  marble: Object.freeze({ name: "Marble", bg: "F5F2EA", panel: "FFFFFF", ink: "1B2733", soft: "51606C", accent: "96732A", glow: "2A7F9C", rule: "D8D0BD" }),
  aegean: Object.freeze({ name: "Aegean", bg: "0C4A63", panel: "125A77", ink: "FFFFFF", soft: "CDE4EC", accent: "FFD58A", glow: "8FE3F5", rule: "3B7D96" }),
  plain: Object.freeze({ name: "Plain", bg: "FFFFFF", panel: "F3F5F8", ink: "17202A", soft: "4C5965", accent: "1F5FA8", glow: "1F5FA8", rule: "D5DBE2" }),
});
export const FONTS = Object.freeze({ head: "Georgia", body: "Calibri" });
export const themeOf = work => THEMES[work.theme] ?? THEMES.olympus;

/** The largest size, in points, at which the words should fit the box. */
export function fitSize(text, w, h, most, least = 12, font = "body") {
  const wide = font === "head" ? .56 : .5, words = String(text ?? "");
  for (let size = most; size > least; size--) {
    const room = Math.max(4, w * 72 / (size * wide));
    let rows = 1, used = 0;
    for (const word of words.split(/\s+/)) { if (used && used + word.length > room) { rows++; used = 0; } used += word.length + 1; }
    if (rows * size * 1.22 <= h * 72) return size;
  }
  return least;
}
const text = (x, y, w, h, words, size, color, more = {}) => ({ t: "text", x, y, w, h, text: String(words ?? ""), size, color, font: "body", align: "left", valign: "top", ...more });

/** Orbits with a few stars on them, the Constellation's own mark. */
function orbits(theme, cx, cy, sizes, turn = 0) {
  const out = [];
  sizes.forEach(([rx, ry], ring) => {
    out.push({ t: "oval", x: cx - rx, y: cy - ry, w: rx * 2, h: ry * 2, line: ring % 2 ? theme.accent : theme.glow, width: ring % 2 ? .75 : 1, alpha: 62 });
    for (let star = 0; star < 3 - ring % 2; star++) {
      const angle = turn + ring * 1.9 + star * 2.3, r = star ? .045 : .085;
      out.push({ t: "oval", x: cx + Math.cos(angle) * rx - r, y: cy + Math.sin(angle) * ry - r, w: r * 2, h: r * 2, fill: star % 2 ? theme.accent : theme.glow });
    }
  });
  return out.filter(o => o.fill === undefined || o.x > .1 && o.x + o.w < PAGE.w - .1 && o.y > .1 && o.y + o.h < PAGE.h - .1);
}
/** A slide with a picture gives it the right side and keeps the words left. */
const PICTURE = Object.freeze({ x: 7.95, y: 0, w: 5.383, h: 7.5 });
export const canHoldPicture = piece => piece.layout === "points" || piece.layout === "idea";
const split = point => { const at = /^(.{2,42}?)\s*(?::|–|—| - )\s*(.+)$/.exec(point); return at ? [at[1], at[2]] : ["", point]; };

export function titleSlide(work) {
  const theme = themeOf(work), size = fitSize(work.title, 6.1, 2.7, 54, 26, "head");
  return { bg: theme.bg, boxes: [
    ...orbits(theme, 10.7, 3.7, [[.95, .95], [1.65, 1.65], [2.45, 2.45], [3.4, 3.4]], .7),
    { t: "oval", x: 10.32, y: 3.32, w: .76, h: .76, fill: theme.accent },
    text(.95, 1.5, 6.1, 2.8, work.title, size, theme.ink, { font: "head", valign: "bottom", path: ["title"], label: "Title" }),
    { t: "rect", x: .95, y: 4.52, w: 1.5, h: .05, fill: theme.accent },
    text(.95, 4.78, 5.9, 1.1, work.subtitle, 22, theme.soft, { path: ["subtitle"], label: "Subtitle" }),
    ...(sourceLine(work) ? [text(.95, 6.78, 8.4, .32, sourceLine(work), 12, theme.soft)] : []),
  ] };
}

function heading(piece, theme, w = 11.4) {
  const size = fitSize(piece.heading, w, .62, 34, 20, "head");
  return [text(.95, .6, w, .78, piece.heading, size, theme.ink, { font: "head", valign: "middle", path: ["heading"], label: "Heading" }),
    { t: "rect", x: .95, y: 1.46, w: .9, h: .045, fill: theme.accent }];
}
const BODY = {
  points(piece, theme) {
    const n = piece.points.length, top = 1.95, room = 4.75, row = Math.min(1.25, room / Math.max(n, 1)), w = piece.picture ? 6.1 : 8.2;
    const size = Math.min(...piece.points.map(p => fitSize(p, w, row - .22, 24, 13)));
    return [...(piece.picture ? [{ t: "image", ...PICTURE, id: piece.picture }] : orbits(theme, 12.6, 5.9, [[1.3, 1.3], [2.1, 2.1], [3, 3]], n)), ...piece.points.flatMap((p, i) => [
      { t: "oval", x: .98, y: top + i * row + row / 2 - .055, w: .11, h: .11, fill: theme.accent },
      text(1.35, top + i * row, w, row, p, size, theme.ink, { valign: "middle", path: ["points", i], label: `Point ${i + 1}` }),
      ...(i ? [{ t: "rect", x: 1.35, y: top + i * row, w, h: .01, fill: theme.rule }] : []),
    ])];
  },
  steps(piece, theme) {
    const n = piece.points.length, gap = .35, w = (11.43 - gap * (n - 1)) / n, parts = piece.points.map(split);
    const small = Math.min(...parts.map(([, rest]) => fitSize(rest, w, 2.3, 20, 12))), big = Math.min(...parts.map(([name]) => fitSize(name || "Step", w, .8, 22, 13)));
    return [{ t: "rect", x: .95 + .31, y: 2.86, w: 11.43 - w, h: .025, fill: theme.accent }, ...parts.flatMap(([name, rest], i) => {
      const x = .95 + i * (w + gap);
      return [{ t: "oval", x, y: 2.56, w: .62, h: .62, fill: theme.bg, line: theme.accent, width: 1.75 },
        text(x, 2.56, .62, .62, String(i + 1), 18, theme.accent, { align: "center", valign: "middle", font: "head" }),
        ...(name ? [text(x, 3.4, w, .85, name, big, theme.ink, { bold: true, valign: "bottom", path: ["points", i, "name"], label: `Step ${i + 1} name` })] : []),
        text(x, name ? 4.35 : 3.5, w, 2.3, rest, small, name ? theme.soft : theme.ink, { path: name ? ["points", i, "rest"] : ["points", i], label: `Step ${i + 1}` })];
    })];
  },
  compare(piece, theme) {
    return [piece.left, piece.right].flatMap((side, s) => {
      const x = .95 + s * 5.85, w = 5.58, key = s ? "right" : "left", n = side.points.length, row = Math.min(1.05, 3.55 / Math.max(n, 1));
      const size = Math.min(...side.points.map(p => fitSize(p, w - 1, row - .14, 21, 12)));
      return [{ t: "rect", x, y: 1.9, w, h: 4.8, fill: theme.panel, line: theme.rule, width: .75, radius: .14 },
        { t: "rect", x: x + .4, y: 2.86, w: w - .8, h: .025, fill: s ? theme.glow : theme.accent },
        text(x + .4, 2.08, w - .8, .7, side.name, fitSize(side.name, w - .8, .6, 25, 14, "head"), s ? theme.glow : theme.accent, { font: "head", valign: "middle", path: [key, "name"], label: `Side ${s + 1} name` }),
        ...side.points.map((p, i) => text(x + .4, 3.02 + i * row, w - .8, row, p, size, theme.ink, { valign: "middle", path: [key, "points", i], label: `${side.name}, point ${i + 1}` }))];
    });
  },
  table(piece, theme) {
    const rows = piece.rows.length, cols = piece.rows[0].length, h = Math.min(.82, 4.8 / rows), w = 11.43 / cols;
    const size = Math.min(...piece.rows.flat().map(cell => fitSize(cell, w - .3, h - .14, 19, 11)));
    return piece.rows.flatMap((row, r) => [
      ...(r === 0 ? [{ t: "rect", x: .95, y: 1.95, w: 11.43, h, fill: theme.panel }] : []),
      { t: "rect", x: .95, y: 1.95 + (r + 1) * h, w: 11.43, h: r ? .01 : .03, fill: r ? theme.rule : theme.accent },
      ...row.map((cell, c) => text(1.1 + c * w, 1.95 + r * h, w - .2, h, cell, size, r === 0 ? theme.accent : c ? theme.soft : theme.ink, { bold: r === 0 || c === 0, valign: "middle", path: ["rows", r, c], label: `Row ${r + 1}, column ${c + 1}` })),
    ]);
  },
  idea(piece, theme) {
    if (piece.picture) return [{ t: "image", ...PICTURE, id: piece.picture },
      text(.95, 1.9, 6.4, 4.4, piece.line, fitSize(piece.line, 6.4, 4.2, 40, 20, "head"), theme.ink, { font: "head", valign: "middle", path: ["line"], label: "Idea" })];
    return [...orbits(theme, 6.67, 10.6, [[4.4, 4.4], [5, 5], [5.6, 5.6]], 4.2),
      text(1.6, 1.9, 10.13, 3.1, piece.line, fitSize(piece.line, 10.1, 2.9, 44, 22, "head"), theme.ink, { font: "head", align: "center", valign: "middle", path: ["line"], label: "Idea" })];
  },
};
/** One slide of the deck, as boxes. */
export function pieceSlide(work, index) {
  const theme = themeOf(work), piece = work.pieces[index];
  const pictured = piece.state === "done" && piece.picture && canHoldPicture(piece);
  const body = piece.state === "done" ? BODY[piece.layout](piece, theme) : [];
  return { bg: theme.bg, boxes: [...body.filter(b => b.t === "oval" && !b.fill || b.t === "oval" && b.w < .2 && piece.layout === "idea"), ...heading(piece, theme, pictured ? 6.5 : 11.4),
    ...body.filter(b => !(b.t === "oval" && !b.fill || b.t === "oval" && b.w < .2 && piece.layout === "idea")),
    text(.95, 6.98, pictured ? 5.4 : 9, .32, work.title, 11, theme.soft), text(pictured ? 6.4 : 11.38, 6.98, 1, .32, String(index + 2), 11, theme.soft, { align: "right" })] };
}

/** Put edited words back where they came from. `target` is the work or a piece. */
export function setWords(target, path, value) {
  const words = String(value ?? "").replace(/\s+/g, " ").trim();
  const [key, i, part] = path;
  if (key === "points" && part) {
    const [name, rest] = split(target.points[i]);
    target.points[i] = part === "name" ? words ? `${words.replace(/:/g, "")}: ${rest}` : rest : `${name}: ${words}`;
    return;
  }
  let at = target;
  for (const step of path.slice(0, -1)) at = at[step];
  at[path.at(-1)] = words;
}
