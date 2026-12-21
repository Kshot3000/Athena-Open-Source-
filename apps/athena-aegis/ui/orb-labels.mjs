// Athena Obelisk — constellation orb labels (APP-ORB-3, step 5,
// pure-logic layer). No DOM, no state: this module produces the ONE
// label decision both platforms render — which orbs carry a visible
// name chip on the rotating constellation, and what that chip may
// say — so Windows and Android label identically and a crowded map
// stays readable instead of wearing every name at once.
//
// Design rules pinned here (design_orb_files.md + orb-palette.mjs):
// - A file's name rides "on an opaque chip when focused or
//   relevant": relevant means exactly one of — the keyboard focus
//   (orb-focus), a search match (orb-graph's visibleOrbIds needle),
//   or an orb whose link the selection lights (orb-graph's
//   selectOrb). Everything else is icon-only on the map; its name
//   still exists in the List view and the focus label, so nothing
//   becomes unreachable by losing its chip.
// - The selected item gets the ANCHORED label (design: "Selected
//   item — twin outline with an anchored label"): mode "anchored",
//   distinct from a passing chip, and it wins over every chip reason.
// - The obelisk is the anchor of the view, so it is always labelled:
//   a map whose centre is unnamed cannot be re-centred by name.
// - A system shows "a readable status when known": the status rides
//   the label entry only when the orb is labelled at all — an
//   unlabelled orb shows nothing, status included.
// - A DENIED orb never exposes its name (design: "Keep protected
//   names and contents out of the graph, counts, and speech"; the
//   orb-announce denial rule applied to labels): its entry carries
//   the palette's kind label only ("File"), never the node name, so
//   there is nothing for a renderer, log or screenshot alt-text to
//   leak. Denial outranks even selection.
// - Unknown kinds, unknown referenced ids and malformed nodes
//   throw: a silently defaulted label would misstate what an orb
//   is or hide the orb the user actually selected.
//
// The orrery presence (APP-ORB-4) gets its label plan through
// orbOrreryLabels below. The orrery plan (orb-orrery) carries NO
// names at all — the core and every orbiter carry only their
// palette kind label, and a denied node is omitted by construction
// — so an orrery label's text is always that kind label and there
// is nothing a renderer, log or screenshot could leak: the
// never-name rule for the presence is structural, not a filter.
// The mode rules mirror the map's: the core is the anchor, so it
// is always labelled (a chip, or anchored when selected); a
// selected orbiter is anchored; a focused orbiter is chipped;
// every other orbiter is icon-only. Selection wins over focus.
// Unknown selected/focused ids, duplicate orbiter ids, a core id
// colliding with an orbiter, and malformed entries throw, exactly
// as on the map.

import { ORB_KIND_STYLES } from "./orb-palette.mjs";

function cleanNode(node, index) {
  if (!node || typeof node !== "object") throw new TypeError(`orb label node ${index} is not an object`);
  if (typeof node.id !== "string" || !node.id.trim()) throw new TypeError(`orb label node ${index} has no usable id`);
  if (typeof node.kind !== "string" || !Object.hasOwn(ORB_KIND_STYLES, node.kind))
    throw new TypeError(`orb label node ${node.id} has unknown kind ${String(node.kind)}`);
  if (typeof node.name !== "string" || !node.name.trim()) throw new TypeError(`orb label node ${node.id} has no usable name`);
  if (node.status !== undefined && node.status !== null && typeof node.status !== "string")
    throw new TypeError(`orb label node ${node.id}.status must be a string`);
  if (node.denied !== undefined && typeof node.denied !== "boolean")
    throw new TypeError(`orb label node ${node.id}.denied must be a boolean`);
  return node;
}

function cleanIdSet(ids, nodesById, field) {
  if (!Array.isArray(ids)) throw new TypeError(`orb labels ${field} must be an array of node ids`);
  const seen = new Set();
  for (const id of ids) {
    if (typeof id !== "string" || !nodesById.has(id))
      throw new TypeError(`orb labels ${field} names unknown node ${String(id)}`);
    if (seen.has(id)) throw new TypeError(`orb labels ${field} repeats node ${id}`);
    seen.add(id);
  }
  return seen;
}

function cleanRef(id, nodesById, field) {
  if (id === null || id === undefined) return null;
  if (typeof id !== "string" || !nodesById.has(id))
    throw new TypeError(`orb labels ${field} names unknown node ${String(id)}`);
  return id;
}

// The label entries for a node set, in the caller's order. Each
// entry: { id, mode, text, status } where mode is "anchored"
// (selected), "chip" (focused / search match / selection-lit / the
// obelisk anchor), "kind" (denied — text is the kind label only) or
// "none" (icon-only — text and status are null). Returns a new
// frozen array of frozen entries; the input is never mutated.
export function orbLabels(nodes, { selectedId = null, focusedId = null, matchIds = [], litIds = [] } = {}) {
  if (!Array.isArray(nodes)) throw new TypeError("orb labels need an array of nodes");
  nodes.forEach(cleanNode);
  const nodesById = new Map(nodes.map(node => [node.id, node]));
  if (nodesById.size !== nodes.length) throw new TypeError("orb label nodes have duplicate ids");
  const selected = cleanRef(selectedId, nodesById, "selectedId");
  const focused = cleanRef(focusedId, nodesById, "focusedId");
  const matches = cleanIdSet(matchIds, nodesById, "matchIds");
  const lit = cleanIdSet(litIds, nodesById, "litIds");
  return Object.freeze(nodes.map(node => {
    if (node.denied) {
      return Object.freeze({ id: node.id, mode: "kind", text: ORB_KIND_STYLES[node.kind].label, status: null });
    }
    let mode = "none";
    if (node.id === selected) mode = "anchored";
    else if (node.kind === "obelisk" || node.id === focused || matches.has(node.id) || lit.has(node.id)) mode = "chip";
    const labelled = mode !== "none";
    return Object.freeze({
      id: node.id,
      mode,
      text: labelled ? node.name : null,
      status: labelled && node.kind === "system" && typeof node.status === "string" && node.status ? node.status : null,
    });
  }));
}

function cleanOrreryPart(part, index, field, seen) {
  if (!part || typeof part !== "object") throw new TypeError(`orb orrery labels ${field} ${index} is not an object`);
  if (typeof part.id !== "string" || !part.id.trim()) throw new TypeError(`orb orrery labels ${field} ${index} has no usable id`);
  if (typeof part.kind !== "string" || !Object.hasOwn(ORB_KIND_STYLES, part.kind))
    throw new TypeError(`orb orrery labels ${field} ${part.id} has unknown kind ${String(part.kind)}`);
  if (part.label !== ORB_KIND_STYLES[part.kind].label)
    throw new TypeError(`orb orrery labels ${field} ${part.id} label is not its kind label`);
  if (seen.has(part.id)) throw new TypeError(`orb orrery labels ${field} ${part.id} is duplicated`);
  seen.add(part.id);
  return part;
}

function cleanOrreryRef(id, ids, field) {
  if (id === null || id === undefined) return null;
  if (typeof id !== "string" || !ids.has(id))
    throw new TypeError(`orb orrery labels ${field} names unknown orbiter ${String(id)}`);
  return id;
}

// The label entries for one orrery frame (orb-orrery's plan): the
// core first when present, then the orbiters in plan order. Each
// entry: { id, mode, text } where mode is "anchored" (selected),
// "chip" (the core anchor, or a focused orbiter) or "none"
// (icon-only — text is null), and text is always the part's
// palette kind label. Returns a new frozen array of frozen
// entries; the input is never mutated.
export function orbOrreryLabels(orrery, { selectedId = null, focusedId = null } = {}) {
  if (!orrery || typeof orrery !== "object" || Array.isArray(orrery))
    throw new TypeError("orb orrery labels need an orrery plan");
  if (!Array.isArray(orrery.orbs)) throw new TypeError("orb orrery labels need the plan's orbs array");
  if (orrery.core !== null && (typeof orrery.core !== "object" || Array.isArray(orrery.core)))
    throw new TypeError("orb orrery labels need the orrery core to be an object or null");
  const ids = new Set();
  if (orrery.core !== null) cleanOrreryPart(orrery.core, 0, "core", ids);
  orrery.orbs.forEach((orb, index) => cleanOrreryPart(orb, index, "orbiter", ids));
  const selected = cleanOrreryRef(selectedId, ids, "selectedId");
  const focused = cleanOrreryRef(focusedId, ids, "focusedId");
  const entry = part => {
    const mode = part.id === selected ? "anchored"
      : part === orrery.core || part.id === focused ? "chip" : "none";
    return Object.freeze({ id: part.id, mode, text: mode === "none" ? null : part.label });
  };
  const entries = [];
  if (orrery.core !== null) entries.push(entry(orrery.core));
  for (const orb of orrery.orbs) entries.push(entry(orb));
  return Object.freeze(entries);
}
