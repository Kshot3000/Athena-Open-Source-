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
/** SLIDES-3D-1: `place` is the picture a slide stands in (ui/assets/slides): itself on the first and the closing slide, far out of focus behind the others. */
export const THEMES = Object.freeze({
  olympus: Object.freeze({ name: "Olympus", place: "olympus", bg: "081634", panel: "12306E", ink: "F8F5EC", soft: "C6D5F0", accent: "F0CB78", glow: "7FD4FF", rule: "3A5FA8" }),
  marble: Object.freeze({ name: "Marble", place: "marble", bg: "F5F2EA", panel: "FFFFFF", ink: "1B2733", soft: "4C5A66", accent: "8A6420", glow: "1F6E88", rule: "DDD3BC" }),
  aegean: Object.freeze({ name: "Aegean", place: "aegean", bg: "0A425A", panel: "0F5876", ink: "FFFFFF", soft: "D6EBF2", accent: "FFD58A", glow: "9BEBFA", rule: "3F8FAC" }),
  plain: Object.freeze({ name: "Plain", place: "", bg: "FFFFFF", panel: "F1F4F9", ink: "17202A", soft: "4C5965", accent: "1F5FA8", glow: "0E7C86", rule: "D5DBE2" }),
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

/** A card that lets a little of the place behind it through. */
const card = (theme, x, y, w, h, more = {}) => ({ t: "rect", x, y, w, h, fill: theme.panel, see: theme.place ? 12 : 0, line: theme.rule, width: .75, radius: .12, ...more });
/** The right side of a first slide that stands in no place: two large rounds on the theme's color. */
const side = theme => theme.place ? [] : [{ t: "rect", x: 8.6, y: 0, w: PAGE.w - 8.6, h: PAGE.h, fill: theme.accent }, { t: "oval", x: 9.35, y: 2.15, w: 3.2, h: 3.2, line: "FFFFFF", width: 2, alpha: 35 }, { t: "oval", x: 10.1, y: 2.9, w: 1.7, h: 1.7, fill: "FFFFFF", see: 12 }];
/** A slide with a picture gives it the right side and keeps the words left. */
const PICTURE = Object.freeze({ x: 7.95, y: 0, w: 5.383, h: 7.5 });
export const canHoldPicture = piece => piece.layout === "points" || piece.layout === "idea";
const split = point => { const at = /^(.{2,42}?)\s*(?::|–|—| - )\s*(.+)$/.exec(point); return at ? [at[1], at[2]] : ["", point]; };

export function titleSlide(work) {
  const theme = themeOf(work), size = fitSize(work.title, 6.3, 3, 60, 26, "head");
  return { bg: theme.bg, place: theme.place, boxes: [...side(theme),
    text(.95, 1.15, 6.3, 3.1, work.title, size, theme.ink, { font: "head", valign: "bottom", path: ["title"], label: "Title" }),
    { t: "rect", x: .95, y: 4.5, w: 1.6, h: .07, fill: theme.accent },
    text(.95, 4.82, 6, 1.3, work.subtitle, 24, theme.soft, { path: ["subtitle"], label: "Subtitle" }),
    ...(sourceLine(work) ? [text(.95, 6.78, 7.2, .32, sourceLine(work), 12, theme.soft)] : []),
  ] };
}

function heading(piece, theme, w = 11.43) {
  return [text(.95, .45, w, .92, piece.heading, fitSize(piece.heading, w, .8, 40, 20, "head"), theme.ink, { font: "head", valign: "middle", path: ["heading"], label: "Heading" }),
    { t: "rect", x: .95, y: 1.46, w: 1.1, h: .06, fill: theme.accent }];
}
const BODY = {
  // Every point has a card. "Name: what about it" stands in two columns when all of them are written so.
  points(piece, theme) {
    const n = piece.points.length, gap = .18, row = Math.min(n < 3 ? 1.6 : 1.36, (4.75 - gap * (n - 1)) / Math.max(n, 1)), w = piece.picture ? 6.55 : 11.43, parts = piece.points.map(split);
    const named = !piece.picture && n > 1 && parts.every(([name]) => name), left = 3.3, room = w - (named ? left + 1.1 : .85);
    const size = Math.min(...parts.map(([, rest], i) => fitSize(named ? rest : piece.points[i], room, row - .2, n > 4 ? 24 : 28, 13))), big = named ? Math.min(size + 2, ...parts.map(([name]) => fitSize(name, left, row - .2, 28, 13))) : 0;
    return [...(piece.picture ? [{ t: "image", ...PICTURE, id: piece.picture }, { t: "rect", x: PICTURE.x, y: 0, w: .05, h: PAGE.h, fill: theme.accent }] : []), ...parts.flatMap(([name, rest], i) => {
      const y = 1.95 + i * (row + gap);
      return [card(theme, .95, y, w, row), { t: "rect", x: 1.13, y: y + row * .24, w: .07, h: row * .52, fill: theme.accent, radius: .035 },
        ...(named ? [text(1.5, y, left, row, name, big, theme.accent, { bold: true, valign: "middle", path: ["points", i, "name"], label: `Point ${i + 1}, name` }), text(1.5 + left + .3, y, room, row, rest, size, theme.ink, { valign: "middle", path: ["points", i, "rest"], label: `Point ${i + 1}` })]
          : [text(1.5, y, room, row, piece.points[i], size, theme.ink, { valign: "middle", path: ["points", i], label: `Point ${i + 1}` })])];
    })];
  },
  // Five or six steps with much to say stand in two rows, where the words can be read.
  stepsTwice(piece, theme, parts, size) {
    const across = Math.ceil(parts.length / 2), gap = .28, w = (11.43 - gap * (across - 1)) / across, h = 2.42, inner = w - .5, big = Math.min(...parts.map(([name]) => fitSize(name || "Step", inner - .85, .7, 24, 13)));
    return parts.flatMap(([name, rest], i) => {
      const x = .95 + (i % across) * (w + gap), y = 1.74 + Math.floor(i / across) * (h + .2);
      return [card(theme, x, y, w, h), { t: "oval", x: x + .25, y: y + .2, w: .66, h: .66, fill: theme.accent }, text(x + .25, y + .2, .66, .66, String(i + 1), 21, theme.bg, { align: "center", valign: "middle", font: "head", bold: true }),
        ...(name ? [text(x + 1.1, y + .18, inner - .85, .7, name, big, theme.ink, { bold: true, valign: "middle", path: ["points", i, "name"], label: `Step ${i + 1} name` })] : []),
        text(x + .25, y + 1, inner, h - 1.1, rest, size, name ? theme.soft : theme.ink, { path: name ? ["points", i, "rest"] : ["points", i], label: `Step ${i + 1}` })];
    });
  },
  steps(piece, theme) {
    const n = piece.points.length, gap = .28, w = (11.43 - gap * (n - 1)) / n, pad = n > 4 ? .2 : .3, parts = piece.points.map(split), inner = w - pad * 2;
    const small = Math.min(...parts.map(([, rest]) => fitSize(rest, inner, 2.1, 24, 12))), big = Math.min(...parts.map(([name]) => fitSize(name || "Step", inner, .95, 27, 13)));
    if (n > 4) { const across = Math.ceil(n / 2), room = (11.43 - gap * (across - 1)) / across - .5, twice = Math.min(...parts.map(([, rest]) => fitSize(rest, room, 1.32, 20, 12))); if (twice > small + 1) return BODY.stepsTwice(piece, theme, parts, twice); }
    // Names of one line leave no gap under them: what follows begins at one height on every card.
    const under = parts.some(([name]) => fitSize(name || "Step", inner, .5, big, 8) < big) ? 4.28 : 3.85;
    return [...parts.map((_, i) => card(theme, .95 + i * (w + gap), 2.5, w, 3.85)), { t: "rect", x: .95 + pad + .45, y: 2.48, w: 11.43 - w, h: .045, fill: theme.accent }, ...parts.flatMap(([name, rest], i) => {
      const x = .95 + i * (w + gap) + pad;
      return [{ t: "oval", x, y: 2.05, w: .9, h: .9, fill: theme.accent, line: theme.bg, width: 3 },
        text(x, 2.05, .9, .9, String(i + 1), 28, theme.bg, { align: "center", valign: "middle", font: "head", bold: true }),
        ...(name ? [text(x, 3.22, inner, 1, name, big, theme.ink, { bold: true, path: ["points", i, "name"], label: `Step ${i + 1} name` })] : []),
        text(x, name ? under : 3.3, inner, 6.25 - (name ? under : 3.3), rest, small, name ? theme.soft : theme.ink, { path: name ? ["points", i, "rest"] : ["points", i], label: `Step ${i + 1}` })];
    })];
  },
  compare(piece, theme) {
    return [piece.left, piece.right].flatMap((side, s) => {
      const x = .95 + s * 5.85, w = 5.58, key = s ? "right" : "left", n = side.points.length, row = Math.min(1.2, 3.65 / Math.max(n, 1)), tone = s ? theme.glow : theme.accent;
      const size = Math.min(...side.points.map(p => fitSize(p, w - 1, row - .14, 24, 12)));
      return [card(theme, x, 1.9, w, 4.85), { t: "rect", x, y: 1.9, w, h: .9, fill: tone, radius: .12 },
        text(x + .35, 1.9, w - .7, .9, side.name, fitSize(side.name, w - .7, .7, 28, 14, "head"), theme.bg, { font: "head", bold: true, valign: "middle", path: [key, "name"], label: `Side ${s + 1} name` }),
        ...side.points.flatMap((p, i) => [...(i ? [{ t: "rect", x: x + .35, y: 2.95 + i * row, w: w - .7, h: .01, fill: theme.rule }] : []), { t: "oval", x: x + .36, y: 2.95 + (i + .5) * row - .06, w: .12, h: .12, fill: tone },
          text(x + .68, 2.95 + i * row, w - 1, row, p, size, theme.ink, { valign: "middle", path: [key, "points", i], label: `${side.name}, point ${i + 1}` })])];
    });
  },
  table(piece, theme) {
    const rows = piece.rows.length, cols = piece.rows[0].length, h = Math.min(1.05, 4.8 / rows), w = 11.43 / cols;
    const size = Math.min(...piece.rows.flat().map(cell => fitSize(cell, w - .4, h - .14, 25, 11)));
    return [card(theme, .95, 1.95, 11.43, rows * h), { t: "rect", x: .95, y: 1.95, w: 11.43, h, fill: theme.accent, radius: .12 }, ...piece.rows.flatMap((row, r) => [
      ...(r > 1 ? [{ t: "rect", x: 1.2, y: 1.95 + r * h, w: 10.93, h: .01, fill: theme.rule }] : []),
      ...row.map((cell, c) => text(1.2 + c * w, 1.95 + r * h, w - .35, h, cell, size, r === 0 ? theme.bg : c ? theme.soft : theme.ink, { bold: r === 0 || c === 0, valign: "middle", path: ["rows", r, c], label: `Row ${r + 1}, column ${c + 1}` })),
    ])];
  },
  idea(piece, theme) {
    const w = 6.5; return [...(piece.picture ? [{ t: "image", ...PICTURE, id: piece.picture }, { t: "rect", x: PICTURE.x, y: 0, w: .05, h: PAGE.h, fill: theme.accent }] : side(theme)),
      text(.85, 1.62, 1.6, 2.1, "\u201c", 130, theme.accent, { font: "head" }),
      text(.95, 2.75, w, 3.7, piece.line, fitSize(piece.line, w, 3.5, 44, 20, "head"), theme.ink, { font: "head", path: ["line"], label: "Idea" })];
  },
};
/** What its layout needs is there. Just after another layout was chosen it is not, until she has written it anew. */
export const fitsLayout = piece => ({ points: piece.points, steps: piece.points, compare: piece.left && piece.right, table: piece.rows, idea: piece.line }[piece.layout] ?? null) !== null;
/** One slide of the deck, as boxes. */
export function pieceSlide(work, index) {
  const theme = themeOf(work), piece = work.pieces[index], done = piece.state === "done";
  const open = done && piece.layout === "idea", half = open || done && piece.picture && canHoldPicture(piece);
  return { bg: theme.bg, place: theme.place && (open && !piece.picture ? theme.place : `${theme.place}-page`), boxes: [...(done && fitsLayout(piece) ? BODY[piece.layout](piece, theme) : []), ...heading(piece, theme, half ? 6.5 : 11.43),
    text(.95, 6.98, half ? 5.4 : 9, .32, work.title, 11, theme.soft), text(half ? 6.45 : 11.38, 6.98, 1, .32, String(index + 2), 11, theme.soft, { align: "right" })] };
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
