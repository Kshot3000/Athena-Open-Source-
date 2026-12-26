/**
 * PDF-WORD-1: what stands on a PDF page, as paragraphs, lists, tables and
 * pictures. A PDF knows only where each piece of text was put, so everything
 * here is read from places, sizes and drawn lines. Pure: no DOM, no PDF.js.
 *
 * All measures are points from the upper left corner of the page as it is seen.
 * One rule stands above the others: no word is left out. What fits no paragraph
 * or table comes as a paragraph of its own.
 */
const median = list => { const sorted = [...list].sort((a, b) => a - b); return sorted[sorted.length >> 1] ?? 0; };
const sum = list => list.reduce((all, one) => all + one, 0);
/** The value most of the letters have. `weigh` is how much each entry counts. */
export function most(entries) { const count = new Map(); for (const [value, weigh] of entries) count.set(value, (count.get(value) ?? 0) + weigh); let best, top = -1; for (const [value, many] of count) if (many > top) [best, top] = [value, many]; return best; }

// ── Pieces to lines ──────────────────────────────────────────
const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/u, BULLET = /^[•◦▪▫■□●○‣⁃∙·➢➤✓✔❖\uf000-\uf0ff]$|^[–—-]$/u, NUMBER = /^\(?(\d{1,3})[.)]$/;
const between = (left, right) => right.x0 - left.x1;
const inside = (box, x, y, room = 0) => x >= box.x0 - room && x <= box.x1 + room && y >= box.top - room && y <= box.bottom + room;

/** Pieces that stand on one line, left to right (or right to left). A raised small one belongs to the word it touches. */
function lines(pieces) {
  const rows = [];
  for (const piece of [...pieces].sort((a, b) => a.base - b.base || a.x0 - b.x0)) {
    const row = rows.findLast(row => Math.abs(row.base - piece.base) < .3 * Math.min(row.size, piece.size));
    if (row) { row.pieces.push(piece); row.size = Math.max(row.size, piece.size); } else rows.push({ base: piece.base, size: piece.size, pieces: [piece] });
  }
  for (const small of [...rows]) {
    const host = rows.find(row => row !== small && small.size < .8 * row.size && Math.abs(row.base - small.base) < .6 * row.size
      && small.pieces.every(piece => [...row.pieces, ...small.pieces].some(other => other !== piece && !other.raised && Math.abs(between(other, piece)) < .3 * row.size)) && small.pieces.some(piece => row.pieces.some(other => Math.abs(between(other, piece)) < .3 * row.size)));
    if (!host) continue;
    for (const piece of small.pieces) host.pieces.push({ ...piece, raised: small.base < host.base ? "sup" : "sub" }); rows.splice(rows.indexOf(small), 1);
  }
  return rows;
}

const textOf = pieces => pieces.reduce((text, piece, at) => { const last = pieces[at - 1]; return text + (last && gapped(last, piece) ? " " : "") + piece.text; }, "");
/** Is there a space between two pieces that the file did not write? */
const gapped = (last, next) => !/\s$/.test(last.text) && !/^\s/.test(next.text) && Math.max(between(last, next), between(next, last)) > .15 * Math.min(last.size, next.size);
function segment(pieces) {
  const size = most(pieces.map(({ size, text }) => [size, text.length])), base = pieces.find(piece => !piece.raised)?.base ?? pieces[0].base, text = textOf(pieces).trim();
  return { x0: Math.min(...pieces.map(({ x0 }) => x0)), x1: Math.max(...pieces.map(({ x1 }) => x1)), base, size, top: base - .8 * size, bottom: base + .22 * size, pieces, text };
}
/** A line in parts, wherever a wide gap or a drawn upright line stands in it. */
function segments(row, uprights = []) {
  const rtl = RTL.test(row.pieces.map(({ text }) => text).join("")) && sum(row.pieces.map(({ text }) => RTL.test(text) ? text.length : -text.length)) > 0;
  const pieces = row.pieces.sort((a, b) => rtl ? b.x1 - a.x1 : a.x0 - b.x0), out = [];
  let part = [];
  for (const piece of pieces) {
    const last = part.at(-1);
    if (last) {
      const [left, right] = rtl ? [piece, last] : [last, piece], gap = between(left, right), ruled = uprights.some(({ x, y0, y1 }) => x > left.x1 - 2 && x < right.x0 + 2 && y0 < row.base - 1 && y1 > row.base - .5 * row.size);
      // The dot or number of a list belongs to its words, however wide the gap is.
      const mark = part.length === 1 && gap < 4 * row.size && (BULLET.test(last.text.trim()) || NUMBER.test(last.text.trim()));
      if (ruled || gap > 1.15 * row.size && !mark) { out.push(segment(part)); part = []; }
    }
    part.push(piece);
  }
  out.push(segment(part)); return out.map(one => ({ ...one, rtl }));
}

// ── Drawn tables ─────────────────────────────────────────────
const near = (list, value, room = 3) => list.findIndex(one => Math.abs(one - value) <= room);
const cluster = values => { const out = []; for (const value of [...values].sort((a, b) => a - b)) if (!out.length || value - out.at(-1) > 3) out.push(value); return out; };
/** Lines that touch each other and make at least two boxes. @returns {{x0,x1,top,bottom,xs,ys,across,uprights}[]} */
export function grids(across, uprights) {
  const all = [...across.map(line => ({ ...line, flat: true, top: line.y, bottom: line.y })), ...uprights.map(line => ({ ...line, x0: line.x, x1: line.x, top: line.y0, bottom: line.y1 }))], group = all.map((_, at) => at);
  const root = at => { while (group[at] !== at) at = group[at] = group[group[at]]; return at; }, touch = (a, b) => a.x0 <= b.x1 + 2.5 && b.x0 <= a.x1 + 2.5 && a.top <= b.bottom + 2.5 && b.top <= a.bottom + 2.5;
  for (let a = 0; a < all.length; a++) for (let b = 0; b < a; b++) if (root(a) !== root(b) && touch(all[a], all[b])) group[root(a)] = root(b);
  const sets = Map.groupBy ? Map.groupBy(all, (_, at) => root(at)) : all.reduce((map, one, at) => map.set(root(at), [...(map.get(root(at)) ?? []), one]), new Map());
  return [...sets.values()].flatMap(set => {
    const flat = set.filter(one => one.flat), up = set.filter(one => !one.flat); if (flat.length < 2 || !up.length) return [];
    const x0 = Math.min(...set.map(one => one.x0)), x1 = Math.max(...set.map(one => one.x1)), top = Math.min(...set.map(one => one.top)), bottom = Math.max(...set.map(one => one.bottom));
    const xs = cluster([x0, ...up.map(one => one.x0), x1]), ys = cluster([top, ...flat.map(one => one.top), bottom]);
    return (xs.length - 1) * (ys.length - 1) < 2 || xs.length > 40 ? [] : [{ x0, x1, top, bottom, xs, ys, across: flat, uprights: up }];
  });
}
/** The boxes of a drawn table with what stands in them, or null when the lines are no table. */
function drawnTable(grid, parts, body) {
  const { xs, ys } = grid, cols = xs.length - 1, rows = ys.length - 1, taken = new Set(), out = [], used = new Set();
  const wall = (x, y) => grid.uprights.some(line => Math.abs(line.x0 - x) < 3 && line.top <= y && line.bottom >= y), floor = (y, x) => grid.across.some(line => Math.abs(line.top - y) < 3 && line.x0 <= x && line.x1 >= x);
  const middle = (list, at) => (list[at] + list[at + 1]) / 2;
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      if (taken.has(`${r},${c}`)) continue;
      let wide = 1, tall = 1; const free = (row, col) => !taken.has(`${row},${col}`);
      while (c + wide < cols && free(r, c + wide) && !wall(xs[c + wide], middle(ys, r))) wide++;
      const under = at => Array.from({ length: wide }, (_, k) => c + k).every(col => free(at, col) && !floor(ys[at], middle(xs, col))) && Array.from({ length: wide - 1 }, (_, k) => c + k + 1).every(col => !wall(xs[col], middle(ys, at)));
      while (r + tall < rows && under(r + tall)) tall++;
      for (let a = 0; a < tall; a++) for (let b = 0; b < wide; b++) taken.add(`${r + a},${c + b}`);
      const box = { x0: xs[c], x1: xs[c + wide], top: ys[r], bottom: ys[r + tall] }, mine = parts.filter(part => !used.has(part) && inside(box, (Math.max(part.x0, grid.x0) + Math.min(part.x1, grid.x1)) / 2, part.base - .3 * part.size));
      mine.forEach(part => used.add(part)); row.push({ wide, tall, parts: mine, box });
    }
    out.push(row);
  }
  const cells = out.flat(), full = cells.filter(cell => cell.parts.length).length;
  if (full < 2 || cells.length > 12 && full < cells.length * .2) return null;
  // A row nothing begins in would be no row of a Word table.
  return { kind: "table", drawn: true, x0: grid.x0, x1: grid.x1, top: grid.top, bottom: grid.bottom, used, widths: xs.slice(1).map((x, at) => x - xs[at]),
    rows: out.map(row => row.map(({ wide, tall, parts, box }) => ({ wide, tall, blocks: flow(parts, { x0: box.x0 + 3, x1: box.x1 - 3 }, body) }))) };
}

// ── Columns ──────────────────────────────────────────────────
const words = text => text.split(/\s+/).filter(Boolean).length;
/** How the page is read: columns one after the other, and what goes across them in between. */
export function regions(boxes, depth = 0) {
  if (boxes.length < 8 || depth > 6) return boxes.length ? [boxes] : [];
  const starts = []; let best = null;
  for (const x of boxes.filter(box => box.text).map(({ x0 }) => x0).sort((a, b) => a - b)) if (starts.length && x - starts.at(-1)[0] < 2) starts.at(-1)[1]++; else starts.push([x, 1]);
  for (const [left, many] of starts) {
    if (many < 4) continue;
    const cuts = boxes.filter(box => box.x0 < left - 1.5 && box.x1 > left - 9).sort((a, b) => a.top - b.top), edges = [-Infinity, ...cuts.flatMap(box => [box.top, box.bottom]), Infinity];
    for (let at = 0; at < edges.length; at += 2) {
      const held = boxes.filter(box => !cuts.includes(box) && box.top >= edges[at] - 3 && box.bottom <= edges[at + 1] + 3), one = held.filter(box => box.x1 <= left - 8.9), two = held.filter(box => box.x0 >= left - 1.6), score = sum(held.map(box => box.text?.length ?? 0));
      if (one.length < 4 || two.length < 4 || best && score <= best.score) continue;
      if (areColumns(one.filter(box => box.text), two.filter(box => box.text))) best = { score, one, two, held: new Set(held), from: edges[at] };
    }
  }
  if (!best) return [boxes];
  const rest = boxes.filter(box => !best.held.has(box)), first = Math.min(...[...best.held].map(box => box.top)), above = rest.filter(box => box.top < first), below = rest.filter(box => box.top >= first);
  return [...regions(above, depth + 1), ...regions(best.one, depth + 1), ...regions(best.two, depth + 1), ...regions(below, depth + 1)];
}
function areColumns(one, two) {
  if (one.length < 4 || two.length < 4) return false;
  const reach = side => ({ x0: Math.min(...side.map(({ x0 }) => x0)), x1: Math.max(...side.map(({ x1 }) => x1)) });
  const fill = side => { const { x0, x1 } = reach(side), rows = new Map(); for (const part of side) { const key = Math.round(part.base / 3); rows.set(key, (rows.get(key) ?? 0) + part.x1 - part.x0); } return median([...rows.values()]) / (x1 - x0 || 1); };
  const prose = side => median(side.map(({ text }) => words(text))) >= 4 && fill(side) > .7 && reach(side).x1 - reach(side).x0 > 90;
  if (prose(one) && prose(two)) return true;
  // The rows of a table stand side by side; two columns of short lines seldom do.
  const level = one.filter(part => two.some(other => Math.abs(other.base - part.base) < 1.5)).length / one.length, other = two.filter(part => one.some(left => Math.abs(left.base - part.base) < 1.5)).length / two.length;
  return Math.max(level, other) < .5;
}

const sameLook = (a, b) => ["bold", "italic", "size", "font", "color", "raised", "link"].every(key => (a[key] || "") === (b[key] || ""));

// ── Lines to paragraphs ──────────────────────────────────────
/** Text without the line breaks of the page: runs of one look each. */
function runsOf(list) {
  const runs = [];
  const add = (text, look) => { const last = runs.at(-1); if (last && sameLook(last, look)) last.text += text; else if (last && !text.trim()) last.text += text; else runs.push({ text, ...look }); };
  list.forEach((line, row) => {
    if (row) { const last = runs.at(-1); if (/\p{Ll}-$/u.test(last.text) && /^\p{Ll}/u.test(line.pieces[0].text)) last.text = last.text.slice(0, -1); else if (!/\s$/.test(last.text) && !(/[\u3040-\u30ff\u3400-\u9fff]$/u.test(last.text) && /^[\u3040-\u30ff\u3400-\u9fff]/u.test(line.pieces[0].text))) last.text += " "; }
    line.pieces.forEach((piece, at) => {
      const { bold = false, italic = false, size, font = "", color = "", raised = "", link = "" } = piece, before = line.pieces[at - 1];
      add((before && gapped(before, piece) ? " " : "") + piece.text, { bold, italic, size: raised ? line.size : size, font, color, raised, link });
    });
  });
  for (const run of runs) run.text = run.text.replace(/\s+/g, " ");
  if (runs.length) { runs[0].text = runs[0].text.trimStart(); runs.at(-1).text = runs.at(-1).text.trimEnd(); }
  return runs.filter(run => run.text);
}
/** The dot or number a line of a list starts with. */
function markOf(line) {
  const first = line.pieces[0], [word] = first.text.trim().split(/\s+/), alone = first.text.trim() === word, next = line.pieces[1];
  if (!alone && !/\s/.test(first.text.trim())) return null;
  const n = NUMBER.exec(word)?.[1], dash = /^[–—-]$/.test(word); if (!n && !BULLET.test(word) || alone && !next) return null;
  if (alone && next && between(first, next) < .1 * line.size) return null;
  const pieces = alone ? line.pieces.slice(1) : [{ ...first, text: first.text.trimStart().slice(word.length).trimStart(), x0: first.x0 + (first.x1 - first.x0) * (word.length + 1) / Math.max(1, first.text.trim().length) }, ...line.pieces.slice(1)];
  return { ...(n ? { n: Number(n), form: word.replace(n, "%1") } : { dot: dash ? "–" : /[◦○▫□]/.test(word) ? "◦" : "•" }), pieces: pieces.map((piece, at) => at ? piece : { ...piece, text: piece.text.trimStart() }), at: line.x0, words: pieces[0].x0 };
}

/** @param limits the edges the lines run between */
function paragraphs(list, limits, body) {
  const out = [], width = limits.x1 - limits.x0; let now = null;
  const steps = list.slice(1).map((line, at) => line.base - list[at].base).filter(step => step > 0 && step < 2.2 * body), usual = size => most(steps.filter(step => step >= size && step < 2 * size).map(step => [Math.round(step * 2) / 2, 1])) ?? 1.2 * size;
  const firstWord = line => { const text = line.text, [word] = text.split(/\s+/); return (line.x1 - line.x0) * word.length / Math.max(1, text.length); };
  const middled = line => Math.abs((line.x0 + line.x1) / 2 - (limits.x0 + limits.x1) / 2) < Math.max(3, .012 * width) && line.x0 - limits.x0 > Math.max(12, .05 * width);
  const close = () => {
    if (!now) return; const { lines: held, mark, before, pitch } = now, first = held[0], rest = held.slice(1), last = held.at(-1);
    const center = held.every(middled), right = !center && held.every(line => limits.x1 - line.x1 < 4 && line.x0 - limits.x0 > .3 * width), even = held.length > 3 && held.slice(0, -1).every(line => Math.abs(line.x1 - held[0].x1) < 1.5);
    const left = rest.length ? Math.min(...rest.map(line => line.x0)) : first.x0, runs = runsOf(held); now = null; if (!runs.length) return;
    out.push({ kind: "text", runs, size: most(held.flatMap(line => line.pieces.map(piece => [piece.size, piece.text.length]))), align: center ? "center" : right ? "right" : even ? "both" : "left", rtl: first.rtl,
      indent: center || right || first.rtl ? 0 : Math.max(0, (mark ? mark.words : left) - limits.x0), first: mark || center || right || first.rtl ? 0 : Math.round(first.x0 - left), ...(mark && { list: { ...(mark.dot ? { dot: mark.dot } : { n: mark.n, form: mark.form }), hang: Math.max(8, mark.words - mark.at) } }),
      before, pitch, top: first.top, bottom: last.bottom, lines: held.length, full: limits.x1 - last.x1 < Math.max(.09 * width, 1.5 * last.size), start: Math.max(0, first.x0 - limits.x0) });
  };
  for (const [at, line] of list.entries()) {
    const last = list[at - 1], mark = markOf(line), step = last ? line.base - last.base : 0, held = now?.lines, normal = last ? usual(last.size) : 0;
    // The number of a heading stays as it is written.
    const listed = mark && (mark.dot || mark.words - mark.at > .6 * line.size && line.size < 1.12 * body) ? mark : null;
    let joins = !!now && !listed && Math.abs(line.size - last.size) <= .12 * last.size && step > .5 * line.size && step <= Math.max(1.22 * normal, normal + 1.5);
    if (joins) {
      const room = middled(line) && middled(last) ? width - (last.x1 - last.x0) : limits.x1 - last.x1;
      if (room > firstWord(line) + .6 * last.size) joins = false;                                       // the next word would have fitted: a break somebody wanted
      // "**Trust.** You cannot..." under a full line that ended its sentence starts something new.
      else if (line.pieces[0].bold && !last.pieces.at(-1).bold && /[.!?:]$/.test(last.text)) joins = false;
      else if (now.mark) joins = line.x0 >= now.mark.words - .8 * line.size;                            // back out of a list
      else if (!(middled(line) && middled(last)) && !line.rtl && line.x0 - (held[1] ?? held[0]).x0 > .9 * line.size)
        joins = held.length === 1 && Math.abs((list[at + 1]?.x0 ?? -99) - line.x0) < 2;                 // drawn in: a new one, unless all after the first line are
    }
    if (joins) { now.pitch = held.length === 1 ? step : now.pitch; held.push(listed ? { ...line, pieces: listed.pieces } : line); continue; }
    close();
    now = { lines: [listed ? { ...line, pieces: listed.pieces } : line], mark: listed, before: last ? Math.max(0, step - (Math.abs(line.size - last.size) < .06 * last.size ? Math.max(normal, 1.15 * line.size) : .3 * last.size + .9 * line.size)) : 0, pitch: normal && step < 1.6 * line.size ? Math.min(step, normal) : 1.2 * line.size };
  }
  close(); return out;
}

// ── Tables without lines ─────────────────────────────────────
/** The empty upright strips between the parts of all rows, with text on both sides of each. */
function strips(rows) {
  const parts = rows.flatMap(row => row.parts).sort((a, b) => a.x0 - b.x0), out = []; let end = parts[0]?.x1 ?? 0;
  for (const part of parts) { if (part.x0 - end >= 6) out.push([end, part.x0]); end = Math.max(end, part.x1); }
  return out;
}
/** How many of the rows from `at` on stand in the same columns. */
function tableRun(rows, at) {
  let end = at + 1, now = strips([rows[at]]).length;
  const several = row => row?.parts.length > 1;
  while (rows[end]) {
    const row = rows[end], step = row.base - rows[end - 1].base; if (step > 3.6 * row.size || row.parts.some(part => part.kind)) break;
    // A line alone is part of the table when it goes on what stands right above it.
    if (!several(row) && !(step < 1.4 * row.size && (row.parts[0].x0 > strips(rows.slice(at, end))[0][1] - 3 || several(rows[end - 1]) && several(rows[end + 1])))) break;
    const next = strips(rows.slice(at, end + 1)).length; if (!next || next < now) break;
    now = next; end++;
  }
  // A single line under the table that starts where it starts is what comes next.
  while (end - at > 1 && rows[end - 1].parts.length === 1) end--;
  return end;
}
function openTable(rows, limits, body) {
  const cuts = strips(rows).map(([a, b]) => (a + b) / 2), edges = [limits.x0, ...cuts, limits.x1], cols = edges.length - 1, made = [];
  for (const row of rows) {
    const cells = Array.from({ length: cols }, (_, c) => row.parts.filter(part => { const x = (part.x0 + part.x1) / 2; return (c === 0 || x > edges[c]) && (c === cols - 1 || x <= edges[c + 1]); })), last = made.at(-1);
    // Words that go on under their own column belong to the row above.
    if (last && !cells[0].length && row.base - last.base < 1.4 * row.size) { cells.forEach((cell, c) => last.cells[c].push(...cell)); last.base = row.base; } else made.push({ base: row.base, first: row.base, cells });
  }
  const spread = list => Math.max(...list) - Math.min(...list), aligns = Array.from({ length: cols }, (_, c) => { const parts = made.flatMap(row => row.cells[c]); if (parts.length < 2) return "left"; const [a, b, m] = [parts.map(p => p.x0), parts.map(p => p.x1), parts.map(p => (p.x0 + p.x1) / 2)].map(spread); return a < 2 ? "left" : b < 2 ? "right" : m < 2 ? "center" : a > 3 * b ? "right" : "left"; });
  // The edge between two columns goes where the words of the next one start.
  const lefts = Array.from({ length: cols }, (_, c) => c && aligns[c] === "left" ? Math.min(edges[c] + 1e3, ...made.flatMap(row => row.cells[c]).map(part => part.x0 - 5)) : edges[c]), walls = [...lefts, limits.x1];
  const size = most(rows.flatMap(row => row.parts.map(part => [part.size, part.text.length])));
  return { kind: "table", drawn: false, x0: limits.x0, x1: limits.x1, top: Math.min(...rows.flatMap(row => row.parts.map(part => part.top))), bottom: Math.max(...rows.flatMap(row => row.parts.map(part => part.bottom))), widths: lefts.map((x, c) => Math.max(12, walls[c + 1] - x)),
    rows: made.map(({ cells, first }, r) => cells.map((cell, c) => ({ wide: 1, tall: 1, blocks: flow(cell, { x0: Math.min(lefts[c] + 5, ...cell.map(part => part.x0)), x1: Math.max(walls[c + 1] - 5, ...cell.map(part => part.x1)) }, body, true).map((block, k) => ({ ...block, align: block.kind === "text" ? aligns[c] : block.align, indent: 0, first: 0, before: k ? block.before : r ? Math.max(0, Math.min(18, first - made[r - 1].base - 1.35 * size)) : 0 })) }))) };
}

/** Keeps the room between a table or picture and the words around it. */
function apart(last, block) {
  const room = Math.min(40, Math.max(0, block.top - last.bottom - 2)); if (!(room > 1) || last.kind === "text" && block.kind === "text") return;
  if (block.kind === "text") block.before = Math.max(block.before ?? 0, room); else if (last.kind === "text") last.after = room;
}
/** One region from top to bottom. In a cell, parts beside each other are one line. */
function flow(boxes, limits, body, cell = false) {
  const out = [], rows = []; let held = [];
  for (const box of [...boxes].sort((a, b) => (a.base ?? a.bottom) - (b.base ?? b.bottom))) {
    const last = rows.at(-1); if (box.kind || !last || last.parts[0].kind || Math.abs(last.base - box.base) > .3 * Math.min(last.size, box.size)) rows.push({ base: box.base ?? box.bottom, size: box.size ?? 0, parts: [box] }); else { last.parts.push(box); last.size = Math.max(last.size, box.size); }
  }
  rows.sort((a, b) => (a.parts[0].kind ? a.parts[0].top : a.base) - (b.parts[0].kind ? b.parts[0].top : b.base));
  for (const row of rows) if (!row.parts[0].kind) row.parts.sort((a, b) => row.parts[0].rtl ? b.x0 - a.x0 : a.x0 - b.x0);
  const flush = () => { if (held.length) out.push(...paragraphs(held, limits, body)); held = []; };
  for (let at = 0; at < rows.length; at++) {
    const { parts } = rows[at]; if (parts[0].kind) { flush(); out.push(parts[0]); continue; }
    if (parts.length === 1) { held.push(parts[0]); continue; }
    if (!cell && !parts[0].rtl) {
      const end = tableRun(rows, at), run = rows.slice(at, end), flush2 = run.length < 3 && run.every(row => row.parts.length === 2 && limits.x1 - row.parts[1].x1 < 4);
      if (!flush2 && run.filter(row => row.parts.length > 1).length > 1) { flush(); out.push(openTable(run, limits, body)); at = end - 1; continue; }
      // One line with something at its other end: a tab, as it would be typed.
      flush(); const line = segment(parts.flatMap(part => part.pieces)), last = rows[at - 1];
      out.push({ kind: "text", runs: parts.flatMap((part, k) => runsOf([part]).map((run, i) => ({ ...run, tab: k > 0 && i === 0 }))), size: line.size, align: "left", rtl: false, indent: Math.max(0, parts[0].x0 - limits.x0), first: 0, before: last ? Math.max(0, line.base - last.base - 1.3 * line.size) : 0, pitch: 1.2 * line.size,
        tabs: parts.slice(1).map(part => limits.x1 - part.x1 < 4 ? { right: limits.x1 - limits.x0 } : { left: part.x0 - limits.x0 }), top: line.top, bottom: line.bottom, lines: 1, full: false, start: 0 });
      continue;
    }
    held.push({ ...segment(parts.flatMap(part => part.pieces)), rtl: parts[0].rtl });
  }
  flush();
  // The way from a table or a picture to the words after it, and from words to a table.
  for (const [at, block] of out.entries()) { const last = out[at - 1]; if (last) apart(last, block); }
  return out;
}

/**
 * The parts of one page before it is read as text, so that what stands on every
 * page can be found first.
 * @param page {{pieces: {text,x0,x1,base,size,bold,italic,font,link}[], pictures: {x0,x1,top,bottom}[], across: {y,x0,x1}[], uprights: {x,y0,y1}[]}}
 */
export function partsOf({ pieces, uprights = [] }) { return lines(pieces.filter(({ text }) => text.trim())).flatMap(row => segments(row, uprights)); }
/** The page as blocks, from top to bottom and column after column. */
export function readPage({ parts, pictures = [], across = [], uprights = [] }, { x0, x1, body = 11 }) {
  let free = parts; const boxes = [];
  for (const grid of grids(across, uprights)) { const table = drawnTable(grid, free, body); if (table) { free = free.filter(part => !table.used.has(part)); delete table.used; boxes.push(table); } }
  const all = [...free, ...boxes, ...pictures.map(picture => ({ kind: "picture", ...picture }))], out = [];
  for (const region of regions(all)) {
    const own = region.filter(box => box.text), wide = !own.length || region.length === all.length, left = Math.min(...region.map(box => box.x0)), right = Math.max(...region.map(box => box.x1));
    // A region that starts and ends well inside the page is a column; any other has the edges of the page.
    const column = !wide && right - left < .7 * (x1 - x0), limits = column ? { x0: left, x1: rightOf(own, left, right) } : { x0, x1: rightOf(own, x0, Math.max(x1, ...own.map(box => box.x1))) }, blocks = flow(region, limits, body), last = out.at(-1), [next] = blocks;
    if (goesOn(last, next)) { join(last, next); blocks.shift(); }
    else if (last && next && next.top > last.bottom) { apart(last, next); if (next.kind === "text") next.before = Math.max(next.before ?? 0, Math.min(40, next.top - last.bottom - 2)); }
    else if (last && next?.kind === "text") next.before = Math.max(next.before ?? 0, 4);
    out.push(...blocks);
  }
  return out;
}

/** Where the lines end. On the last page of a text in columns that is long before the edge of the page. */
function rightOf(parts, x0, x1) {
  const ends = parts.map(part => Math.round(part.x1)), shared = most(ends.map(end => [end, 1])), many = ends.filter(end => Math.abs(end - shared) < 2).length; if (many > 3 && many > .4 * ends.length) return Math.max(...parts.map(part => part.x1).filter(end => Math.abs(end - shared) < 2));
  const end = Math.max(...parts.map(part => part.x1)), near = parts.filter(part => end - part.x1 < .12 * (end - x0)); return parts.length > 3 && near.length > .5 * parts.length ? end : x1;
}

/** Does a paragraph go on in the next column or on the next page? */
export const goesOn = (last, next) => !!last && !!next && last.kind === "text" && next.kind === "text" && last.full && !last.tabs && !next.tabs && !next.list && last.align !== "center" && Math.abs(last.size - next.size) < .06 * last.size
  && most(last.runs.map(run => [run.font, run.text.length])) === most(next.runs.map(run => [run.font, run.text.length])) && !/[.!?:;。]["”’)\]]?$/.test(last.runs.at(-1).text.trim()) && /^[\p{Ll}\d(“"]/u.test(next.runs[0].text) && next.start < last.size;
export function join(last, next) {
  const end = last.runs.at(-1), [first, ...rest] = next.runs, cut = /\p{Ll}-$/u.test(end.text) && /^\p{Ll}/u.test(first.text);
  end.text = cut ? end.text.slice(0, -1) : `${end.text.trimEnd()} `;
  if (sameLook(end, first)) end.text += first.text; else last.runs.push(first);
  last.runs.push(...rest); last.lines += next.lines; last.full = next.full; last.bottom = next.bottom;
}

// ── What stands on every page ────────────────────────────────
/**
 * Lines at the top or bottom that come back on most pages, as "Page 3 of 9" does.
 * @param pages {{parts, height}[]}  @returns {{head: object|null, foot: object|null, drop: Set<object>, first: boolean, start: number}}
 *   `head` and `foot` are lines with {text, parts}; a page number in them is "\u0001", the count of pages "\u0002"
 */
export function furniture(pages) {
  const found = { head: null, foot: null, drop: new Set(), first: true, start: 1 }; if (pages.length < 2) return found;
  const seen = new Map();
  pages.forEach(({ parts, height }, at) => {
    for (const part of parts) {
      const end = part.bottom < .11 * height ? "head" : part.top > .89 * height ? "foot" : ""; if (!end) continue;
      const key = `${end}|${Math.round(part.base / 4)}|${part.text.replace(/\d+/g, "#")}`, other = [...seen.keys()].find(one => { const [a, b, ...c] = one.split("|"), [x, y, ...z] = key.split("|"); return a === x && Math.abs(b - y) <= 1 && c.join("|") === z.join("|"); }) ?? key;
      seen.set(other, [...(seen.get(other) ?? []), { at, part, end, numbers: (part.text.match(/\d+/g) ?? []).map(Number) }]);
    }
  });
  // "Best for:" beside words that change is not what every page has.
  const often = hits => hits.length >= Math.max(2, .6 * (pages.length - 1)) && new Set(hits.map(({ at }) => at)).size === hits.length, back = new Set([...seen.values()].filter(often).flatMap(hits => hits.map(({ part }) => part)));
  for (const [key, hits] of seen) if (hits.filter(({ at, part }) => pages[at].parts.some(other => Math.abs(other.base - part.base) < 3 && !back.has(other))).length > hits.length / 2) seen.delete(key);
  const whole = pages.length, kept = { head: [], foot: [] }; let start = null, last = false;
  for (const hits of seen.values()) {
    if (!often(hits)) continue;
    const [one] = hits, kinds = one.numbers.map((_, k) => hits.every(hit => hit.numbers[k] === one.numbers[k]) ? one.numbers[k] === whole ? "all" : "same" : hits.every(hit => hit.numbers[k] - hit.at === one.numbers[k] - one.at) ? "page" : "no"); if (kinds.includes("no")) continue;
    let k = 0; const text = one.part.text.replace(/\d+/g, digits => { const kind = kinds[k++]; if (kind === "page") start ??= one.numbers[k - 1] - one.at; return kind === "page" ? "\u0001" : kind === "all" && kinds.includes("page") ? "\u0002" : digits; });
    kept[one.end].push({ part: one.part, text }); hits.forEach(({ part }) => found.drop.add(part)); last ||= hits.some(({ at }) => at === 0);
  }
  for (const end of ["head", "foot"]) if (kept[end].length) found[end] = kept[end].sort((a, b) => a.part.base - b.part.base || a.part.x0 - b.part.x0);
  return { ...found, first: last, start: start ?? 1 };
}
