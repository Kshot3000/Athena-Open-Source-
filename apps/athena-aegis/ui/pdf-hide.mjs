/**
 * PDF-BLACKOUT-1: finds words on a page to the letter, with no DOM, so that a
 * black box covers all of them and nothing beside them. The letters come from
 * PDF.js's list of drawing orders, because its plain text gives a place only for
 * a whole piece of a line. What is under a box leaves the file in pdf-pages.mjs.
 */
const ONE = [1, 0, 0, 1, 0, 0], SIDE = .08, BELOW = .27, ABOVE = .95, WIDEST = .55;
/** Places read from a picture are a little less exact, so their boxes are a little larger. */
const ROUGH = .08;
/** First m, then n. */
const times = (n, m) => [n[0] * m[0] + n[2] * m[1], n[1] * m[0] + n[3] * m[1], n[0] * m[2] + n[2] * m[3], n[1] * m[2] + n[3] * m[3], n[0] * m[4] + n[2] * m[5] + n[4], n[1] * m[4] + n[3] * m[5] + n[5]];
const point = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/**
 * Every letter of a page in the page's own measure: {text, from: [x, y], to: [x, y], size, angle}.
 * Hidden ones too, such as the words a scanner lays under its picture.
 * @param list from page.getOperatorList()  @param font (name) => PDF.js's font, or null
 */
export function lettersOf({ fnArray, argsArray }, OPS, font = () => null) {
  const out = [], kept = []; let now = { at: ONE, size: 0, font: null, tc: 0, tw: 0, th: 1, lead: 0, rise: 0 }, text = ONE, line = ONE;
  const save = () => kept.push({ ...now }), back = () => { now = kept.pop() ?? now; }, move = (x, y) => { text = line = times(line, [1, 0, 0, 1, x, y]); };
  const show = glyphs => {
    const per = now.font?.fontMatrix?.[0] ?? .001, down = !!now.font?.vertical;
    for (const glyph of glyphs ?? []) {
      if (typeof glyph === "number") { const by = -glyph / 1000 * now.size; text = times(text, down ? [1, 0, 0, 1, 0, by] : [1, 0, 0, 1, by * now.th, 0]); continue; }
      if (!glyph) continue; const wide = glyph.width * per * now.size, extra = now.tc + (glyph.isSpace ? now.tw : 0), all = times(now.at, text);
      if (down) {
        // Written downwards: each letter is its own box, one size wide and high.
        const high = Math.abs((glyph.vmetric?.[0] ?? -1000) * per * now.size), [x, y] = point(all, -now.size / 2, -high + now.rise), [tx, ty] = point(all, now.size / 2, -high + now.rise);
        out.push(letter(glyph, [x, y], [tx, ty], all)); text = times(text, [1, 0, 0, 1, 0, -high + extra]); continue;
      }
      out.push(letter(glyph, point(all, 0, now.rise), point(all, wide * now.th, now.rise), all)); text = times(text, [1, 0, 0, 1, (wide + extra) * now.th, 0]);
    }
  };
  const letter = (glyph, from, to, all) => ({ text: glyph.unicode ?? "", from, to, size: Math.abs(now.size) * Math.hypot(all[2], all[3]), angle: Math.atan2(now.size < 0 ? -all[1] : all[1], now.size < 0 ? -all[0] : all[0]) });
  fnArray.forEach((fn, at) => {
    const args = argsArray[at] ?? [];
    if (fn === OPS.save) save(); else if (fn === OPS.restore) back(); else if (fn === OPS.transform) now.at = times(now.at, args);
    else if (fn === OPS.paintFormXObjectBegin) { save(); if (args[0]) now.at = times(now.at, args[0]); } else if (fn === OPS.paintFormXObjectEnd) back();
    else if (fn === OPS.beginAnnotation) { save(); now.at = times(args[2] ?? ONE, args[3] ?? ONE); } else if (fn === OPS.endAnnotation) back();
    else if (fn === OPS.beginText) text = line = ONE; else if (fn === OPS.setTextMatrix) text = line = [...args.length === 1 ? Array.from({ length: 6 }, (_, n) => args[0][n]) : args];
    else if (fn === OPS.moveText) move(args[0], args[1]); else if (fn === OPS.setLeadingMoveText) { now.lead = -args[1]; move(args[0], args[1]); }
    else if (fn === OPS.nextLine) move(0, -now.lead); else if (fn === OPS.setLeading) now.lead = args[0]; else if (fn === OPS.setFont) { now.font = font(args[0]); now.size = args[1]; }
    else if (fn === OPS.setCharSpacing) now.tc = args[0]; else if (fn === OPS.setWordSpacing) now.tw = args[0]; else if (fn === OPS.setHScale) now.th = args[0] / 100; else if (fn === OPS.setTextRise) now.rise = args[0];
    else if (fn === OPS.setGState) { for (const [key, value] of args[0] ?? []) if (key === "Font") { now.font = font(value[0]); now.size = value[1]; } }
    else if (fn === OPS.showText || fn === OPS.showSpacedText) show(args[0]);
    else if (fn === OPS.nextLineShowText) { move(0, -now.lead); show(args[0]); } else if (fn === OPS.nextLineSetSpacingShowText) { now.tw = args[0]; now.tc = args[1]; move(0, -now.lead); show(args[2]); }
  });
  return out;
}

/** Where every picture is drawn, as the order that puts it there: each fills the square from 0, 0 to 1, 1. Ones of a dot or two are lines and shades. */
function drawn({ fnArray, argsArray }, OPS) {
  const kept = [], out = []; let at = ONE; const painted = new Set([OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageMaskXObject, OPS.paintImageXObjectRepeat, OPS.paintJpegXObject].filter(fn => fn !== undefined));
  fnArray.forEach((fn, each) => {
    const args = argsArray[each] ?? [];
    if (fn === OPS.save) kept.push(at); else if (fn === OPS.restore || fn === OPS.paintFormXObjectEnd || fn === OPS.endAnnotation) at = kept.pop() ?? at; else if (fn === OPS.transform) at = times(at, args);
    else if (fn === OPS.paintFormXObjectBegin) { kept.push(at); if (args[0]) at = times(at, args[0]); } else if (fn === OPS.beginAnnotation) { kept.push(at); at = times(args[2] ?? ONE, args[3] ?? ONE); } else if (painted.has(fn)) out.push(at);
  });
  return out;
}
/** How much of the page is covered by pictures, as a share of it, up to 1. */
export const pictured = (list, OPS, area) => Math.min(1, drawn(list, OPS).reduce((sum, at) => sum + Math.abs(at[0] * at[3] - at[1] * at[2]), 0) / area);

/** In points: a picture that is smaller than this holds no words to read, and ones this close belong together. */
const LONG = 30, NARROW = 6, CLOSE = 2, MANY = 300;
/**
 * BLACKOUT-PICTURES-1: the parts of a typed page that are pictures and may hold
 * words, such as a letter pasted in or the head of a firm's paper. A picture cut
 * into strips is one part again.
 * @param page [left, bottom, right, top]  @returns {number[][]} the same for each part
 */
export function pictureParts(list, OPS, page) {
  let parts = drawn(list, OPS).map(at => { const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => point(at, x, y)), xs = corners.map(([x]) => x), ys = corners.map(([, y]) => y); return [Math.max(page[0], Math.min(...xs)), Math.max(page[1], Math.min(...ys)), Math.min(page[2], Math.max(...xs)), Math.min(page[3], Math.max(...ys))]; }).filter(([left, low, right, high]) => right > left && high > low);
  const joined = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], near = (a, b) => a[0] <= b[2] + CLOSE && b[0] <= a[2] + CLOSE && a[1] <= b[3] + CLOSE && b[1] <= a[3] + CLOSE;
  if (parts.length > MANY) parts = [parts.reduce(joined)];
  for (let before = -1; before !== parts.length;) { before = parts.length; const next = []; for (let each of parts) { for (let at = next.length - 1; at >= 0; at--) if (near(next[at], each)) each = joined(each, next.splice(at, 1)[0]); next.push(each); } parts = next; }
  return parts.filter(([left, low, right, high]) => Math.max(right - left, high - low) >= LONG && Math.min(right - left, high - low) >= NARROW);
}

/** How many of the page's letters are laid there unseen, as a share: a scanner's words under its picture, which it may have misread. */
export function unseen({ fnArray, argsArray }, OPS) {
  const kept = []; let mode = 0, all = 0, hidden = 0;
  fnArray.forEach((fn, at) => {
    if (fn === OPS.save || fn === OPS.paintFormXObjectBegin) kept.push(mode); else if (fn === OPS.restore || fn === OPS.paintFormXObjectEnd) mode = kept.pop() ?? mode; else if (fn === OPS.setTextRenderingMode) mode = argsArray[at][0];
    else if (fn === OPS.showText || fn === OPS.showSpacedText || fn === OPS.nextLineShowText || fn === OPS.nextLineSetSpacingShowText) { const many = (argsArray[at] ?? []).flat().filter(glyph => glyph?.unicode?.trim()).length; all += many; if (mode === 3) hidden += many; }
  });
  return all ? hidden / all : 0;
}

/** So few words of its own that the page may be a scan: none, or "Scanned with ..." under it. */
export const fewWords = text => [...bare(text)].length < 250;
/** Can the reader of pictures know these letters? It reads the Latin ones. */
export const readable = words => !/(?!\p{Script=Latin})\p{L}/u.test(words);

/**
 * BLACKOUT-SCAN-1: the same letters, read from a picture of the page by ui/text-reader.mjs.
 * The reader tells the middle of each letter, so its sides lie halfway to the next
 * one, and a word reaches to the middle of the spaces beside it.
 * @param lines {spots: [letter, middle][], corners}[]  @param place (x, y) as shares of the picture => [x, y] on the page
 */
export function lettersRead(lines, place) {
  const out = [];
  for (const { spots = [], corners } of lines) {
    const [start, end, , foot] = corners.map(([x, y]) => place(x, y)), far = Math.hypot(end[0] - start[0], end[1] - start[1]), size = Math.hypot(foot[0] - start[0], foot[1] - start[1]) / (ABOVE + BELOW); if (!far || !size) continue;
    const along = [(end[0] - start[0]) / far, (end[1] - start[1]) / far], angle = Math.atan2(along[1], along[0]), up = [(start[0] - foot[0]) / size / (ABOVE + BELOW), (start[1] - foot[1]) / size / (ABOVE + BELOW)];
    const spot = by => [foot[0] + along[0] * by + up[0] * size * BELOW, foot[1] + along[1] * by + up[1] * size * BELOW], space = at => !spots[at][0].trim();
    spots.forEach(([text, share], at) => {
      const middle = share * far, side = (next, limit) => { if (!spots[next]) return limit; const other = spots[next][1] * far; return space(next) ? other : (middle + other) / 2; };
      const from = space(at) ? middle : Math.max(middle - size * WIDEST, Math.min(middle, side(at - 1, 0))), to = space(at) ? middle : Math.min(middle + size * WIDEST, Math.max(middle, side(at + 1, far)));
      out.push({ text, from: spot(from), to: spot(to), size, angle, read: true });
    });
  }
  return out;
}

/** How a letter stands to the one before: along the line and beside it, in letter sizes. */
function step(a, b) {
  const x = b.from[0] - a.to[0], y = b.from[1] - a.to[1], size = Math.max(a.size, b.size, .01), cos = Math.cos(a.angle), sin = Math.sin(a.angle);
  return { along: (x * cos + y * sin) / size, beside: Math.abs(y * cos - x * sin) / size, turned: Math.abs(Math.sin(a.angle - b.angle)) > .05 || Math.cos(a.angle - b.angle) < 0 };
}
const sameLine = by => !by.turned && by.beside < .35 && by.along > -.6;

/** Letters and digits alone, small, without accents: how things are compared. "Olive-Park," is "olivepark". */
export const bare = text => String(text ?? "").normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
/** Writing that puts no spaces between its words. */
const NO_SPACES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}]/u;
const DATE = /^(?:\d{4}([-./ ])\d{1,2}\1\d{1,2}|\d{1,2}([-./ ])\d{1,2}\2(?:\d{4}|\d{2}))$/, digits = text => text.replace(/\D/g, "").length;
/** What can be looked for without knowing the words. Dates and sums of money are not meant. */
export const KINDS = Object.freeze({
  email: [[/[\p{L}\p{N}._%+'-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu, () => true]],
  phone: [[/(?<![\d$€£¥.,])(?:\+ ?|\()?\d[\d ()./-]{5,}\d(?![\d,])/g, text => digits(text) >= 7 && digits(text) <= 15 && !DATE.test(text) && !/^\d{1,3}(?:\.\d{3})+$|^\d{3}[- ]\d{2}[- ]\d{4}$|^\d{4}([ -])\d{4}\1\d{4}/.test(text) && !/^(?:(?:19|20)\d\d[ /-]+)+(?:19|20)\d\d$/.test(text) && (digits(text) >= 9 || /[ ()./-]/.test(text))]],
  number: [[/(?<![\p{L}\p{N}])[A-Z]{2}\d{2}(?: ?[A-Z\d]{4}){2,7}(?: ?[A-Z\d]{1,3})?(?![\p{L}\p{N}])/gu, () => true], [/(?<![\d$€£¥.,+)-])(?<!\) )\d(?:[ -]?\d){6,18}(?![\d,.]\d|\d)/g, text => (digits(text) >= 8 || /^\d+$/.test(text)) && !DATE.test(text) && !/^(?:1[ -])?\d{3}[ -]\d{3}[ -]\d{4}$/.test(text) && !/^(?:(?:19|20)\d\d[ -])+(?:19|20)\d\d$/.test(text)]],
});

/** What a reader of pictures takes for one another: "0live Park", "Coll1ns". */
const ALIKE = { 0: "o", 1: "l", i: "l", 5: "s", 8: "b", 2: "z" }, alike = text => text.replace(/[01i582]/g, sign => ALIKE[sign]);

/** @returns the places as lists of letters. @param wanted {words} or {kind} */
function places(letters, { words = "", kind = "" }) {
  const out = [];
  if (KINDS[kind]) {
    let line = ""; const of = [];
    letters.forEach((each, at) => {
      const by = at ? step(letters[at - 1], each) : null; let between = "";
      // Far apart is another column: its numbers do not belong together.
      if (by) between = !sameLine(by) ? "\n" : by.along > 1.2 ? "\t" : by.along > .15 && each.text.trim() && !/\s$/.test(line) ? " " : "";
      for (const sign of between + (each.text || "\u0001")) { line += sign; for (let unit = 0; unit < sign.length; unit++) of.push(at); }
    });
    if (letters[0]?.read && kind !== "email") line = line.replace(/(?<=\d[ -]?)[OoIl](?=[ -]?\d)/g, sign => /o/i.test(sign) ? "0" : "1");
    // Two patterns can meet the same place: it counts once.
    const taken = new Set();
    for (const [form, fits] of KINDS[kind]) for (const hit of line.matchAll(form)) { if (!fits(hit[0].trim())) continue; const all = [...new Set(of.slice(hit.index, hit.index + hit[0].length))]; if (all.some(at => taken.has(at))) continue; all.forEach(at => taken.add(at)); out.push(all); }
    return out;
  }
  let want = bare(words); const free = NO_SPACES.test(want); if (!want || [...want].length < 2 && !free) return out;
  let flat = ""; const of = []; letters.forEach((each, at) => { const own = bare(each.text); flat += own; for (let unit = 0; unit < own.length; unit++) of.push(at); });
  const exact = flat, kindOf = unit => /\p{N}/u.test(exact[unit] ?? "") ? "digit" : "letter"; if (letters[0]?.read) { flat = alike(flat); want = alike(want); }
  /** Does a new word begin at this place of `flat`? */
  const begins = unit => { if (unit <= 0 || unit >= flat.length || free) return true; const a = of[unit - 1], b = of[unit]; if (a === b) return false; if (b - a > 1 || kindOf(unit - 1) !== kindOf(unit)) return true;
    // A reader of pictures sometimes misses the space in "Olive Park".
    if (letters[b].read && /\p{Ll}/u.test(letters[a].text) && /\p{Lu}/u.test(letters[b].text)) return true; const by = step(letters[a], letters[b]); return !sameLine(by) || by.along > .15; };
  for (let from = flat.indexOf(want); from >= 0; from = flat.indexOf(want, from + 1)) {
    let end = from + want.length; if (!begins(from)) continue;
    // "Parks" and "Anna's" are covered whole: an end that stays would give the word away.
    if (!begins(end)) { let more = end; while (!begins(more)) more++; if (kindOf(end - 1) === "digit" || more - end > 2 || want.length < 3) continue; end = more; }
    const all = []; for (let at = of[from]; at <= of[end - 1]; at++) all.push(at); out.push(all); from = end - 1;
  }
  return out;
}

/** The boxes over these letters, one for each line: {x, y, w, h, up}, x and y being the middle. */
function boxesOver(letters, all) {
  const runs = []; for (const at of all) { const each = letters[at], last = runs.at(-1), by = last && step(last.at(-1), each); if (by && sameLine(by) && by.along < 4) last.push(each); else runs.push([each]); }
  return runs.filter(run => run.some(each => each.text.trim())).map(run => {
    while (!run[0].text.trim()) run.shift(); while (!run.at(-1).text.trim()) run.pop();
    const { angle } = run[0], cos = Math.cos(angle), sin = Math.sin(angle), along = ([x, y]) => x * cos + y * sin, beside = ([x, y]) => y * cos - x * sin, size = Math.max(...run.map(each => each.size)), extra = run[0].read ? ROUGH : 0;
    const ends = run.flatMap(each => [along(each.from), along(each.to)]), sides = run.map(each => beside(each.from)), left = Math.min(...ends) - size * (SIDE + 2 * extra), right = Math.max(...ends) + size * (SIDE + 2 * extra), low = Math.min(...sides) - size * (BELOW + extra), high = Math.max(...sides) + size * (ABOVE + extra);
    const a = (left + right) / 2, b = (low + high) / 2, up = Math.round(((angle * 180 / Math.PI) % 360 + 360) % 360 * 100) / 100 % 360;
    return { x: a * cos - b * sin, y: a * sin + b * cos, w: right - left, h: high - low, up };
  });
}
/** @returns for each place the words are at, its boxes */
export const findOn = (letters, wanted) => places(letters, wanted).map(all => boxesOver(letters, all)).filter(boxes => boxes.length);

/** A first look with the page's plain text, which costs little: can the words be on it at all? */
export const mayHave = (text, { words = "", kind = "" }) => kind === "email" ? text.includes("@") : KINDS[kind] ? digits(text) >= 7 : !!bare(words) && bare(text).includes(bare(words));
/** Does this box lie on one of these? The typed words under a scan and the picture of them are one place. */
export const onOne = (box, others) => others.some(each => { const at = each.up * Math.PI / 180, x = box.x - each.x, y = box.y - each.y; return Math.abs(x * Math.cos(at) + y * Math.sin(at)) < each.w / 2 && Math.abs(y * Math.cos(at) - x * Math.sin(at)) < each.h / 2; });
/** Is this box inside one that is there already? */
export const covered = (box, covers) => covers.some(each => Math.abs(Math.sin((each.up - box.up) * Math.PI / 180)) < .01 && (() => { const at = each.up * Math.PI / 180, x = box.x - each.x, y = box.y - each.y, along = Math.abs(x * Math.cos(at) + y * Math.sin(at)), beside = Math.abs(y * Math.cos(at) - x * Math.sin(at)); return along + box.w / 2 <= each.w / 2 + .5 && beside + box.h / 2 <= each.h / 2 + .5; })());
