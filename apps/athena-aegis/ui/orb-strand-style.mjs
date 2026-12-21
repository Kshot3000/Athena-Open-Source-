// Athena Obelisk — constellation strand stroke style (APP-ORB-3,
// step 11, pure-logic layer). No DOM, no canvas: this module produces
// the ONE stroke decision both platforms paint — how wide and how
// opaque each strand is drawn — so Windows and Android render the
// same web and no renderer invents its own line weights.
//
// Design rules pinned here (design_orb_files.md + orb-links.mjs):
// - orb-links already decided each strand's brightness MODE: "lit"
//   for a strand touching the selection, "anchor" for a strand
//   touching the obelisk, "dim" for everything else drawn. This
//   module only turns that mode into a stroke; it never re-decides
//   which strands exist or which mode they carry.
// - "Links touching the selection are the ones shown at full
//   brightness" (orb-graph's selectOrb, via orb-links): lit is the
//   ONLY full-opacity stroke (opacity 1). Anchor sits above dim and
//   below lit in BOTH opacity and width, exactly as orb-links ranks
//   the modes and orb-paint ranks their layers — the anchor web
//   stays findable without outshining the selection being read.
// - A dim strand is drawn, never dropped (orb-links): its opacity
//   stays well above invisible (0.28) so the quiet web still reads
//   as structure, and its width is the base 1 unit every other
//   width is a multiple of.
// - No colour is decided here: orb-palette owns colour, and no
//   strand colour exists in the design — a renderer strokes strands
//   in its backdrop's neutral ink and lets THIS opacity carry the
//   brightness decision. Inventing a hue would be a second palette.
// - Unknown modes or link kinds, self-links, duplicate strands and
//   malformed entries throw: a silently defaulted stroke would
//   misstate how strongly two orbs are connected. Extra fields a
//   caller carries (orb-scene's rotated endpoint coordinates, say)
//   pass through untouched — style enriches a strand, it does not
//   rebuild it.
// - The result is frozen end to end, in the caller's order, and the
//   input is never mutated: the same strands in give the same
//   strokes out, on every platform.

// The orrery presence (APP-ORB-4) gets its styled strands through
// orbOrreryStrandStyles below: orb-links' orrery decision
// (orbOrreryLinks — modes over the plan's core + travelling
// orbiters, each strand carrying both endpoints' travelling
// positions) enriched by orbStrandStyles unchanged, so the presence
// renderer paints the same web the map paints — same modes, same
// strokes, same geometry — from ONE call and never re-derives a
// mode, a stroke, or a position itself. The orrery plan omits
// denied orbs by construction, so a link naming one throws as an
// unknown endpoint, exactly as in orbOrreryLinks.

import { ORB_LINK_KINDS, orbOrreryLinks } from "./orb-links.mjs";

export const ORB_STRAND_STYLES = Object.freeze({
  dim: Object.freeze({ mode: "dim", opacity: 0.28, width: 1 }),
  anchor: Object.freeze({ mode: "anchor", opacity: 0.6, width: 1.5 }),
  lit: Object.freeze({ mode: "lit", opacity: 1, width: 2.5 }),
});

function cleanStrand(strand, index, seen) {
  if (!strand || typeof strand !== "object") throw new TypeError(`orb strand style strand ${index} is not an object`);
  for (const key of ["from", "to"]) {
    if (typeof strand[key] !== "string" || !strand[key].trim())
      throw new TypeError(`orb strand style strand ${index} has no usable ${key}`);
  }
  if (strand.from === strand.to) throw new TypeError(`orb strand style strand ${index} is a self-link: ${strand.from}`);
  if (!Object.hasOwn(ORB_STRAND_STYLES, strand.mode))
    throw new TypeError(`orb strand style strand ${strand.from} -> ${strand.to} has unknown mode ${String(strand.mode)}`);
  if (strand.kind !== undefined && !ORB_LINK_KINDS.includes(strand.kind))
    throw new TypeError(`orb strand style strand ${strand.from} -> ${strand.to} has unknown kind ${String(strand.kind)}`);
  const pair = `${strand.from}->${strand.to}`;
  if (seen.has(pair)) throw new TypeError(`orb strand style strand ${pair} is duplicated`);
  seen.add(pair);
  return strand;
}

// The stroke for one strand mode. Throws on anything unknown —
// including a link KIND ("anchor" is both a mode and a kind; only
// the mode is a style).
export function orbStrandStyle(mode) {
  if (typeof mode !== "string" || !Object.hasOwn(ORB_STRAND_STYLES, mode))
    throw new TypeError(`orb strand style has no style for mode ${String(mode)}`);
  return ORB_STRAND_STYLES[mode];
}

// The styled strands for one frame: each entry is the caller's
// strand plus its mode's opacity and width, in the caller's order.
// strands are orb-links' output (or orb-scene's coordinate-enriched
// strands). Returns a new frozen array of frozen entries; the
// inputs are never mutated.
export function orbStrandStyles(strands) {
  if (!Array.isArray(strands)) throw new TypeError("orb strand style needs an array of strands");
  const seen = new Set();
  return Object.freeze(strands.map((strand, index) => {
    cleanStrand(strand, index, seen);
    const style = ORB_STRAND_STYLES[strand.mode];
    return Object.freeze({ ...strand, opacity: style.opacity, width: style.width });
  }));
}

// The styled strands for one orrery frame: orbOrreryLinks' decision
// (the caller's real links over the plan's parts; lit touches the
// selection, anchor touches the core, dim otherwise; a strand whose
// endpoint is outside visibleIds is omitted) with each surviving
// strand enriched by its mode's opacity and width — its travelling
// endpoint positions (x1, y1, x2, y2) pass through untouched, as
// orbStrandStyles always passes extra fields through. Duplicate
// ids, a core-orbiter collision, unknown endpoints/kinds,
// self-links, duplicate strands and malformed plans throw, via
// orbOrreryLinks. Returns a frozen array; inputs are never mutated.
export function orbOrreryStrandStyles(orrery, links, { selectedId = null, visibleIds = null } = {}) {
  return orbStrandStyles(orbOrreryLinks(orrery, links, { selectedId, visibleIds }));
}
