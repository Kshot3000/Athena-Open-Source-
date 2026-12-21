// Athena Obelisk — constellation category filter (APP-ORB-3, step 4,
// pure-logic layer). No DOM, no state: this module produces the ONE
// filter decision both platforms render — the category chips of the
// Jarvis-style filter list (GROK-ORB-1 names "the Jarvis reference
// filter list"), which kinds they carry, and which nodes survive the
// active set — so Windows and Android filter identically.
//
// Design rules pinned here (APP-ORB-3 + orb-palette.mjs):
// - Chips come from the palette, never from a renderer's invention:
//   each chip carries the kind's colour name, hex, icon token and
//   text label from orb-palette (colour is never the only signal),
//   plus the count of nodes of that kind in the graph.
// - Chip order is the palette's canonical order (file, folder,
//   system, skill, tool, note, model, memory, world), never node
//   order — the filter list is stable while the constellation
//   rotates.
// - Only kinds actually present get a chip: an empty category in the
//   filter list would promise a view that shows nothing.
// - The obelisk is the anchor, not a category: it never gets a chip
//   and is never filtered out (orb-graph's visibleOrbIds keeps it
//   under every filter too — Map/List parity).
// - The active set can never be emptied by toggling: a filter that
//   hides every category would leave a blank map under chips that
//   claim a selection exists. Toggling the last active kind is a
//   no-op that returns the set unchanged; "show everything" is the
//   explicit reset (orbFilterAll), not an empty set.
// - Unknown kinds and malformed nodes throw: a silently dropped
//   category would misstate what the map contains.
//
// The orrery presence (APP-ORB-4) gets its filter decision through
// orbOrreryFilter / orbOrreryToggleFilterKind below: the chips are
// orbFilterChips over the plan's travelling orbiters alone — the
// core is the anchor, never a chip, exactly as the obelisk is in
// the graph — and the visible orbiters are orbFilterNodes over the
// same orbs, in plan order. The orrery plan omits denied orbs by
// construction, so a denied orb is never counted and never shown.

import { ORB_KIND_STYLES, ORB_PALETTE_KINDS } from "./orb-palette.mjs";

const CATEGORY_KINDS = Object.freeze(ORB_PALETTE_KINDS.filter(kind => kind !== "obelisk"));

function cleanNode(node, index) {
  if (!node || typeof node !== "object") throw new TypeError(`orb filter node ${index} is not an object`);
  if (typeof node.id !== "string" || !node.id.trim()) throw new TypeError(`orb filter node ${index} has no usable id`);
  if (typeof node.kind !== "string" || !Object.hasOwn(ORB_KIND_STYLES, node.kind))
    throw new TypeError(`orb filter node ${node.id} has unknown kind ${String(node.kind)}`);
  return node;
}

function cleanNodes(nodes) {
  if (!Array.isArray(nodes)) throw new TypeError("orb filter needs an array of nodes");
  nodes.forEach(cleanNode);
  return nodes;
}

function cleanActive(active, chips) {
  if (!Array.isArray(active)) throw new TypeError("orb filter active set must be an array of kinds");
  const known = new Set(chips.map(chip => chip.kind));
  const seen = new Set();
  for (const kind of active) {
    if (typeof kind !== "string" || !known.has(kind))
      throw new TypeError(`orb filter active kind ${String(kind)} has no chip in this graph`);
    if (seen.has(kind)) throw new TypeError(`orb filter active kind ${kind} is duplicated`);
    seen.add(kind);
  }
  return seen;
}

// The filter chips for a node set, in palette order: one frozen chip
// per category kind present, carrying the palette style and the
// kind's node count. The obelisk never appears. Input never mutated.
export function orbFilterChips(nodes) {
  cleanNodes(nodes);
  const counts = new Map();
  for (const node of nodes) {
    if (node.kind === "obelisk") continue;
    counts.set(node.kind, (counts.get(node.kind) ?? 0) + 1);
  }
  return Object.freeze(CATEGORY_KINDS.filter(kind => counts.has(kind)).map(kind => {
    const style = ORB_KIND_STYLES[kind];
    return Object.freeze({
      kind,
      colorName: style.colorName,
      hex: style.hex,
      icon: style.icon,
      label: style.label,
      count: counts.get(kind),
    });
  }));
}

// The "show everything" active set: every chipped kind, palette order.
export function orbFilterAll(nodes) {
  return Object.freeze(orbFilterChips(nodes).map(chip => chip.kind));
}

// Toggle one kind in the active set. Returns a new frozen array in
// palette order. Toggling off the LAST active kind is a no-op (the
// set comes back unchanged): the active set is never empty while
// chips exist. A kind with no chip in this graph throws.
export function orbToggleFilterKind(nodes, active, kind) {
  const chips = orbFilterChips(nodes);
  const current = cleanActive(active, chips);
  if (typeof kind !== "string" || !chips.some(chip => chip.kind === kind))
    throw new TypeError(`orb filter cannot toggle kind ${String(kind)}: no chip in this graph`);
  const next = new Set(current);
  if (next.has(kind)) {
    if (next.size === 1) return Object.freeze([...current]);
    next.delete(kind);
  } else {
    next.add(kind);
  }
  return Object.freeze(chips.map(chip => chip.kind).filter(chipped => next.has(chipped)));
}

// The nodes that survive the active set, in the caller's order: a
// node shows when its kind is active; the obelisk anchor always
// shows. An empty active set shows only the obelisk — callers build
// active sets via orbFilterAll/orbToggleFilterKind, which never
// produce one while categories exist. Returns a new frozen array;
// the input is never mutated.
export function orbFilterNodes(nodes, active) {
  const chips = orbFilterChips(nodes);
  const activeSet = cleanActive(active, chips);
  return Object.freeze(nodes.filter(node => node.kind === "obelisk" || activeSet.has(node.kind)));
}

function cleanOrreryPart(part, index, field, seen) {
  if (!part || typeof part !== "object") throw new TypeError(`orb orrery filter ${field} ${index} is not an object`);
  if (typeof part.id !== "string" || !part.id.trim()) throw new TypeError(`orb orrery filter ${field} ${index} has no usable id`);
  if (typeof part.kind !== "string" || !Object.hasOwn(ORB_KIND_STYLES, part.kind))
    throw new TypeError(`orb orrery filter ${field} ${part.id} has unknown kind ${String(part.kind)}`);
  if (part.label !== ORB_KIND_STYLES[part.kind].label)
    throw new TypeError(`orb orrery filter ${field} ${part.id} label is not its kind label`);
  if (seen.has(part.id)) throw new TypeError(`orb orrery filter ${field} ${part.id} is duplicated`);
  seen.add(part.id);
  return part;
}

function cleanOrrery(orrery) {
  if (!orrery || typeof orrery !== "object" || Array.isArray(orrery))
    throw new TypeError("orb orrery filter needs an orrery plan");
  if (!Array.isArray(orrery.orbs)) throw new TypeError("orb orrery filter needs the plan's orbs array");
  if (orrery.core !== null && (typeof orrery.core !== "object" || Array.isArray(orrery.core)))
    throw new TypeError("orb orrery filter needs the orrery core to be an object or null");
  const seen = new Set();
  if (orrery.core !== null) cleanOrreryPart(orrery.core, 0, "core", seen);
  orrery.orbs.forEach((orb, index) => cleanOrreryPart(orb, index, "orbiter", seen));
  return orrery.orbs;
}

// The filter decision for one orrery frame (orb-orrery's plan): the
// chips over the plan's orbiters (palette order, with counts), the
// active set — orbFilterAll over the orbiters when the caller gives
// none — and the orbiters that survive it, in plan order. The core
// is validated (a core-orbiter id collision throws) but never
// chipped and never listed: it is the anchor the filter list hangs
// from. Returns a frozen object; the input is never mutated.
export function orbOrreryFilter(orrery, { active = null } = {}) {
  const orbs = cleanOrrery(orrery);
  const chips = orbFilterChips(orbs);
  const activeSet = active === null ? orbFilterAll(orbs)
    : Object.freeze(chips.map(chip => chip.kind).filter(kind => cleanActive(active, chips).has(kind)));
  return Object.freeze({
    chips,
    active: activeSet,
    orbs: orbFilterNodes(orbs, activeSet),
  });
}

// Toggle one kind in an orrery frame's active set: orbToggleFilterKind
// over the plan's orbiters, unchanged — palette order, and toggling
// the last active kind is a no-op so the presence can never be
// filtered into showing nothing under chips that claim a selection.
export function orbOrreryToggleFilterKind(orrery, active, kind) {
  const orbs = cleanOrrery(orrery);
  return orbToggleFilterKind(orbs, active, kind);
}
