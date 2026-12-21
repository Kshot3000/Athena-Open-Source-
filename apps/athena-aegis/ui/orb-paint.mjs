// Athena Obelisk — constellation paint order (APP-ORB-3, step 7,
// pure-logic layer). No DOM, no canvas: this module produces the ONE
// draw-order decision both platforms render — the back-to-front
// sequence a renderer paints strands, orbs and labels in — so
// Windows and Android layer the rotating constellation identically
// and no renderer invents its own stacking.
//
// Design rules pinned here (design_orb_files.md + steps 1-6):
// - Strands paint UNDER orbs: a strand is drawn between orb centres
//   (orb-links), so an orb painted later covers the strand ends and
//   the web reads as connections between orbs, never lines drawn
//   over them.
// - Strand brightness is also a paint rank (orb-links modes): dim
//   strands first, anchor strands above them, lit strands last —
//   the selection's web sits on top of the quiet web, matching
//   "links touching the selection are the ones shown at full
//   brightness".
// - Ordinary orbs paint above every strand; the obelisk — the map's
//   anchor — paints above ordinary orbs so the centre is never
//   covered by a passing neighbour; a focused orb paints above the
//   obelisk so its focus ring is never clipped by the anchor; the
//   selected orb paints above all orbs: it is the item being read,
//   and its twin outline (orb-palette) must never be overdrawn.
// - Labels paint above every orb: a name chip is "on an opaque chip"
//   (orb-labels) precisely so it stays readable over the web, chip
//   and kind labels first, the selected orb's ANCHORED label last of
//   all — the topmost thing on the map is the name of the selection.
// - Within one layer the caller's order is preserved (stable): this
//   module ranks layers, it never reshuffles a layer the earlier
//   decisions already ordered.
// - Every strand and orb handed in paints exactly once, and a label
//   paints exactly when orb-labels labelled its orb (mode "none"
//   paints nothing). A denied orb paints like any orb — its strands
//   were already omitted by orb-links and its label is the kind
//   label from orb-labels, so nothing extra exists here to leak.
// - Unknown modes, duplicate strands/orbs/labels, a label naming no
//   orb handed in, and malformed entries throw: a silently dropped
//   or double-painted item would misstate the map.
//
// The orrery presence (APP-ORB-4) gets its paint plan through
// orbOrreryPaintOrder below: the pedestal paints first (it is the
// surface everything hovers over), then the rings in plan order
// (the tracks an orbiter travels must exist before it does), then
// the BACK-half orbiters (front === false), then the core, then the
// FRONT-half orbiters — that split around the core is the whole
// point of orb-orrery's `front` flag: an orbiter on the far half of
// its elliptical track passes BEHIND the gold core and one on the
// near half passes IN FRONT of it, so the presence reads as a 3D
// orrery instead of orbs sliding over a disc. Within one layer the
// plan's order is preserved. A coreless orrery simply has no core
// entry; the back/front split still holds around where the core
// would be. Duplicate ring or orbiter ids, a core id colliding with
// an orbiter, malformed rings/orbiters and a non-boolean front
// throw: a double-painted or depth-flipped orbiter would misstate
// the presence exactly like a dropped map orb.

import { ORB_KIND_STYLES } from "./orb-palette.mjs";

export const ORB_PAINT_LAYERS = Object.freeze([
  "strand-dim",
  "strand-anchor",
  "strand-lit",
  "orb",
  "orb-obelisk",
  "orb-focused",
  "orb-selected",
  "label-chip",
  "label-anchored",
]);

const STRAND_LAYER = Object.freeze({ dim: "strand-dim", anchor: "strand-anchor", lit: "strand-lit" });
const LABEL_MODES = Object.freeze(["anchored", "chip", "kind", "none"]);

function cleanStrand(strand, index, seen) {
  if (!strand || typeof strand !== "object") throw new TypeError(`orb paint strand ${index} is not an object`);
  for (const key of ["from", "to"]) {
    if (typeof strand[key] !== "string" || !strand[key].trim())
      throw new TypeError(`orb paint strand ${index} has no usable ${key}`);
  }
  if (strand.from === strand.to) throw new TypeError(`orb paint strand ${index} is a self-link: ${strand.from}`);
  if (!Object.hasOwn(STRAND_LAYER, strand.mode))
    throw new TypeError(`orb paint strand ${strand.from} -> ${strand.to} has unknown mode ${String(strand.mode)}`);
  const pair = `${strand.from}->${strand.to}`;
  if (seen.has(pair)) throw new TypeError(`orb paint strand ${pair} is duplicated`);
  seen.add(pair);
  return strand;
}

function cleanOrb(orb, index, seen) {
  if (!orb || typeof orb !== "object") throw new TypeError(`orb paint orb ${index} is not an object`);
  if (typeof orb.id !== "string" || !orb.id.trim()) throw new TypeError(`orb paint orb ${index} has no usable id`);
  if (typeof orb.kind !== "string" || !Object.hasOwn(ORB_KIND_STYLES, orb.kind))
    throw new TypeError(`orb paint orb ${orb.id} has unknown kind ${String(orb.kind)}`);
  for (const key of ["selected", "focused"]) {
    if (orb[key] !== undefined && typeof orb[key] !== "boolean")
      throw new TypeError(`orb paint orb ${orb.id}.${key} must be a boolean`);
  }
  if (seen.has(orb.id)) throw new TypeError(`orb paint orb ${orb.id} is duplicated`);
  seen.add(orb.id);
  return orb;
}

function cleanLabel(label, index, orbIds, seen) {
  if (!label || typeof label !== "object") throw new TypeError(`orb paint label ${index} is not an object`);
  if (typeof label.id !== "string" || !orbIds.has(label.id))
    throw new TypeError(`orb paint label ${index} names unknown orb ${String(label.id)}`);
  if (!LABEL_MODES.includes(label.mode))
    throw new TypeError(`orb paint label ${label.id} has unknown mode ${String(label.mode)}`);
  if (seen.has(label.id)) throw new TypeError(`orb paint label ${label.id} is duplicated`);
  seen.add(label.id);
  return label;
}

function orbLayer(orb) {
  if (orb.selected) return "orb-selected";
  if (orb.focused) return "orb-focused";
  if (orb.kind === "obelisk") return "orb-obelisk";
  return "orb";
}

// The back-to-front paint list for one frame: frozen entries
// { layer, type, ... } where a strand entry carries { from, to,
// mode }, an orb entry { id } and a label entry { id, mode }.
// strands are orb-links' output, orbs the map's nodes (selected /
// focused flags from the view state), labels orb-labels' output.
// Returns a new frozen array; the inputs are never mutated.
export function orbPaintOrder(strands, orbs, labels) {
  if (!Array.isArray(strands)) throw new TypeError("orb paint needs an array of strands");
  if (!Array.isArray(orbs)) throw new TypeError("orb paint needs an array of orbs");
  if (!Array.isArray(labels)) throw new TypeError("orb paint needs an array of labels");
  const strandPairs = new Set();
  const orbIds = new Set();
  const labelIds = new Set();
  strands.forEach((strand, index) => cleanStrand(strand, index, strandPairs));
  orbs.forEach((orb, index) => cleanOrb(orb, index, orbIds));
  labels.forEach((label, index) => cleanLabel(label, index, orbIds, labelIds));

  const byLayer = new Map(ORB_PAINT_LAYERS.map(layer => [layer, []]));
  for (const strand of strands)
    byLayer.get(STRAND_LAYER[strand.mode]).push(
      Object.freeze({ layer: STRAND_LAYER[strand.mode], type: "strand", from: strand.from, to: strand.to, mode: strand.mode }));
  for (const orb of orbs) {
    const layer = orbLayer(orb);
    byLayer.get(layer).push(Object.freeze({ layer, type: "orb", id: orb.id }));
  }
  for (const label of labels) {
    if (label.mode === "none") continue;
    const layer = label.mode === "anchored" ? "label-anchored" : "label-chip";
    byLayer.get(layer).push(Object.freeze({ layer, type: "label", id: label.id, mode: label.mode }));
  }
  return Object.freeze(ORB_PAINT_LAYERS.flatMap(layer => byLayer.get(layer)));
}

export const ORRERY_PAINT_LAYERS = Object.freeze([
  "pedestal",
  "ring",
  "orbiter-back",
  "core",
  "orbiter-front",
]);

function cleanOrreryRing(ring, index, seen) {
  if (!ring || typeof ring !== "object") throw new TypeError(`orb orrery paint ring ${index} is not an object`);
  if (typeof ring.id !== "string" || !ring.id.trim()) throw new TypeError(`orb orrery paint ring ${index} has no usable id`);
  if (seen.has(ring.id)) throw new TypeError(`orb orrery paint ring ${ring.id} is duplicated`);
  seen.add(ring.id);
  return ring;
}

function cleanOrreryOrbiter(orb, index, seen) {
  if (!orb || typeof orb !== "object") throw new TypeError(`orb orrery paint orbiter ${index} is not an object`);
  if (typeof orb.id !== "string" || !orb.id.trim()) throw new TypeError(`orb orrery paint orbiter ${index} has no usable id`);
  if (typeof orb.front !== "boolean")
    throw new TypeError(`orb orrery paint orbiter ${orb.id}.front must be a boolean`);
  if (seen.has(orb.id)) throw new TypeError(`orb orrery paint orbiter ${orb.id} is duplicated`);
  seen.add(orb.id);
  return orb;
}

// The back-to-front paint list for one orrery frame (orb-orrery's
// plan): frozen entries { layer, type, ... } where a pedestal entry
// carries nothing extra, a ring entry { id }, an orbiter entry
// { id, front } and the core entry { id }. Returns a new frozen
// array; the input is never mutated.
export function orbOrreryPaintOrder(orrery) {
  if (!orrery || typeof orrery !== "object" || Array.isArray(orrery))
    throw new TypeError("orb orrery paint needs an orrery plan");
  if (!Array.isArray(orrery.rings)) throw new TypeError("orb orrery paint needs the plan's rings array");
  if (!Array.isArray(orrery.orbs)) throw new TypeError("orb orrery paint needs the plan's orbs array");
  if (orrery.core !== null && (typeof orrery.core !== "object" || Array.isArray(orrery.core)))
    throw new TypeError("orb orrery paint needs the orrery core to be an object or null");
  if (orrery.core !== null && (typeof orrery.core.id !== "string" || !orrery.core.id.trim()))
    throw new TypeError("orb orrery paint core has no usable id");
  if (orrery.pedestal !== undefined && (orrery.pedestal === null || typeof orrery.pedestal !== "object" || Array.isArray(orrery.pedestal)))
    throw new TypeError("orb orrery paint pedestal must be an object when present");

  const ringIds = new Set();
  orrery.rings.forEach((ring, index) => cleanOrreryRing(ring, index, ringIds));
  const orbiterIds = new Set();
  orrery.orbs.forEach((orb, index) => cleanOrreryOrbiter(orb, index, orbiterIds));
  if (orrery.core !== null && orbiterIds.has(orrery.core.id))
    throw new TypeError(`orb orrery paint core ${orrery.core.id} collides with an orbiter of the same id`);

  const byLayer = new Map(ORRERY_PAINT_LAYERS.map(layer => [layer, []]));
  if (orrery.pedestal !== undefined)
    byLayer.get("pedestal").push(Object.freeze({ layer: "pedestal", type: "pedestal" }));
  for (const ring of orrery.rings)
    byLayer.get("ring").push(Object.freeze({ layer: "ring", type: "ring", id: ring.id }));
  for (const orb of orrery.orbs) {
    const layer = orb.front ? "orbiter-front" : "orbiter-back";
    byLayer.get(layer).push(Object.freeze({ layer, type: "orbiter", id: orb.id, front: orb.front }));
  }
  if (orrery.core !== null)
    byLayer.get("core").push(Object.freeze({ layer: "core", type: "core", id: orrery.core.id }));
  return Object.freeze(ORRERY_PAINT_LAYERS.flatMap(layer => byLayer.get(layer)));
}
