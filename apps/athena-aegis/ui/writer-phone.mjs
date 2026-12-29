/**
 * WRITER-PHONE-1: words to read on a phone. A letter-size page is twice as wide as a phone,
 * so either the words are tiny or every line runs off the screen. Here the engine draws the
 * same document on a page as wide as the phone, and the lines wrap there. Only the drawing
 * changes: the file, its real page and what is saved stay as they are.
 *
 * The engine asks `globalThis.athenaPhonePage` while it lays out (scripts/build-docxedit.mjs).
 * All sizes are in points; 1 point is 4/3 of a pixel at 100%.
 */
const SIDE = 12, EDGE = 14, TALL = 1200, EMU = 12700, sum = widths => widths.reduce((all, one) => all + one, 0);

/**
 * @param width of the page in points
 * @param beside paper past the words, for a table whose words need more than the page has
 */
export function phonePage(width, beside = 0) {
  const room = width - 2 * SIDE, pictures = new WeakMap(), items = new WeakMap(), drawn = new WeakSet(); let wide = 0;
  const closer = (real, space) => {
    const left = Math.max(0, real.left), right = Math.max(0, real.right), all = left + right, free = space * .2, now = Math.min(space * .4, all <= free ? all : free + (all - free) / 3), by = all ? now / all : 1;
    return { left: left * by, right: right * by, hanging: Math.min(real.hanging, left * by), firstLine: Math.min(real.firstLine, space * .3) };
  };
  return {
    width, room, beside,
    /** How far the widest table so far reaches past the words. */
    get wide() { return wide; },
    /** The page in place of the real one. A long one, so that little is cut in two. */
    page: ({ evenPageMargin, ...real }) => ({ ...real, width: width + beside, height: TALL, margin: { top: EDGE, right: SIDE + beside, bottom: EDGE, left: SIDE }, headerDistance: EDGE, footerDistance: EDGE }),
    /** A table gives way until it fits, but never so far that a word or a price is cut in two. */
    table(widths, space, words) {
      if (!(space > 0) || sum(widths) <= space + .5) return widths; const least = words(), need = sum(least); if (least.length !== widths.length) return widths;
      if (need >= space) { wide = Math.max(wide, Math.ceil(need - space)); return least; }
      const more = widths.map((one, at) => Math.max(0, one - least[at])), by = (space - need) / (sum(more) || 1); return least.map((one, at) => one + more[at] * by);
    },
    /** A picture among the words, no wider than they are. The same one is given each time, because the engine compares them. */
    picture(drawing) {
      const { cx, cy } = drawing.extentEmu, by = room * EMU / cx; if (!drawing.picture || !(by < 1)) return drawing;
      if (!pictures.has(drawing)) pictures.set(drawing, Object.freeze({ ...drawing, extentEmu: Object.freeze({ cx: Math.round(cx * by), cy: Math.round(cy * by) }) })); return pictures.get(drawing);
    },
    /** What stands far in on paper stands less far in here, and deeper is still deeper. `item` is the list item it belongs to. */
    indent(real, space, item) { const now = closer(real, space); if (item) items.set(item, now); return now; },
    /** The bullet or number of a list item goes with its words. */
    item(real) { if (drawn.has(real)) return real; const now = { ...real, indent: { ...real.indent, ...(items.get(real) ?? closer(real.indent, room)) } }; drawn.add(now); return now; },
    /** Tab stops keep their places to each other; the furthest ends where the words end. */
    tabs(real, space) { const far = Math.max(0, ...real.stops.map(({ positionPt }) => positionPt)), by = space / far; return far > space + .5 ? { ...real, stops: real.stops.map(stop => ({ ...stop, positionPt: stop.positionPt * by })) } : real; },
  };
}
