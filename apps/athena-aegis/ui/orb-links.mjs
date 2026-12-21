// Athena Obelisk — constellation link strands (APP-ORB-3, step 6,
// pure-logic layer). No DOM, no canvas: this module produces the ONE
// strand decision both platforms render — which links are drawn on
// the rotating constellation, and at what brightness — so Windows
// and Android draw the same web and no renderer invents its own.
//
// Design rules pinned here (design_orb_files.md + orb-graph.mjs):
// - Strands come only from the graph's real links: file/folder links
//   from real folder membership, system links only from relationships
//   the app actually knows, and a strand touching the obelisk anchors
//   a top-level scope or app surface. This module never invents a
//   link; it only decides the brightness of links it is given.
// - "Links touching the selection are the ones shown at full
//   brightness; every other link is returned dimmed, never dropped"
//   (orb-graph's selectOrb): mode "lit" for a strand touching the
//   selection, "dim" for the rest — with one refinement below.
// - A strand touching the obelisk is the map's anchor structure, so
//   it renders at "anchor" brightness — above dim, below lit — unless
//   the selection itself lights it. The obelisk stays findable as
//   the centre the view re-anchors to, without outshining the
//   selection the user is actually reading.
// - A strand is drawn only when BOTH endpoints are on the map: a
//   strand to a filtered-out orb (orb-filter / visibleOrbIds) would
//   point at nothing and misstate the visible scope.
// - A DENIED orb exposes nothing (design: "Keep protected names and
//   contents out of the graph, counts, and speech"; the orb-labels /
//   orb-announce denial rule applied to strands): a strand touching
//   a denied endpoint is omitted entirely — not dimmed, not counted
//   anywhere in the result — because even the existence of a strand
//   would reveal a relationship the gate withheld. Denial outranks
//   selection: selecting a denied orb lights nothing through it.
// - Unknown endpoints/kinds, self-links, duplicate strands and
//   malformed nodes or links throw: a silently defaulted strand
//   would misstate what connects to what.

// The orrery presence (APP-ORB-4) gets its strand decision through
// orbOrreryLinks below: the caller's real graph links resolved over
// the orrery plan's parts — the core (the obelisk, so orbLinks'
// anchor rule is the core rule) and the travelling orbiters — with
// each surviving strand carrying both endpoints' travelling
// positions, so the presence renderer draws the same web the map
// draws without re-deriving geometry. The orrery plan omits denied
// orbs by construction, so a link naming one names an unknown
// endpoint here and throws, exactly as orbLinks treats any unknown
// endpoint: callers build orrery links from the plan's own ids (the
// scene's mapLinks discipline), and a strand to a filtered-out
// orbiter is omitted via visibleIds, never drawn to nothing.

import { ORB_KIND_STYLES } from "./orb-palette.mjs";

export const OBELISK_ID = "obelisk";
export const ORB_LINK_KINDS = Object.freeze(["anchor", "membership", "system"]);

function cleanNode(node, index) {
  if (!node || typeof node !== "object") throw new TypeError(`orb link node ${index} is not an object`);
  if (typeof node.id !== "string" || !node.id.trim()) throw new TypeError(`orb link node ${index} has no usable id`);
  if (typeof node.kind !== "string" || !Object.hasOwn(ORB_KIND_STYLES, node.kind))
    throw new TypeError(`orb link node ${node.id} has unknown kind ${String(node.kind)}`);
  if (node.denied !== undefined && typeof node.denied !== "boolean")
    throw new TypeError(`orb link node ${node.id}.denied must be a boolean`);
  return node;
}

function cleanLink(link, index, nodesById) {
  if (!link || typeof link !== "object") throw new TypeError(`orb link ${index} is not an object`);
  for (const key of ["from", "to"]) {
    if (typeof link[key] !== "string" || !nodesById.has(link[key]))
      throw new TypeError(`orb link ${index} names unknown ${key} node ${String(link[key])}`);
  }
  if (link.from === link.to) throw new TypeError(`orb link ${index} is a self-link: ${link.from}`);
  if (!ORB_LINK_KINDS.includes(link.kind))
    throw new TypeError(`orb link ${link.from} -> ${link.to} has unknown kind ${String(link.kind)}`);
  return link;
}

function cleanVisible(visibleIds, nodesById) {
  if (visibleIds === null || visibleIds === undefined) return null;
  if (!Array.isArray(visibleIds) && !(visibleIds instanceof Set))
    throw new TypeError("orb links visibleIds must be an array or Set of node ids");
  const seen = new Set();
  for (const id of visibleIds) {
    if (typeof id !== "string" || !nodesById.has(id))
      throw new TypeError(`orb links visibleIds names unknown node ${String(id)}`);
    seen.add(id);
  }
  return seen;
}

// The strand entries for a graph, in the caller's link order. Each
// entry: { from, to, kind, mode } where mode is "lit" (touches the
// selection), "anchor" (touches the obelisk) or "dim" (everything
// else drawn). Strands with an invisible or denied endpoint are
// absent from the result — there is no count of them to leak.
export function orbLinks(nodes, links, { selectedId = null, visibleIds = null } = {}) {
  if (!Array.isArray(nodes)) throw new TypeError("orb links nodes must be an array");
  if (!Array.isArray(links)) throw new TypeError("orb links links must be an array");
  const nodesById = new Map();
  nodes.forEach((node, index) => {
    cleanNode(node, index);
    if (nodesById.has(node.id)) throw new TypeError(`orb links repeats node ${node.id}`);
    nodesById.set(node.id, node);
  });
  if (selectedId !== null && (typeof selectedId !== "string" || !nodesById.has(selectedId)))
    throw new TypeError(`orb links selectedId names unknown node ${String(selectedId)}`);
  const visible = cleanVisible(visibleIds, nodesById);
  const seen = new Set();
  const entries = [];
  links.forEach((link, index) => {
    cleanLink(link, index, nodesById);
    const key = `${link.from}${link.to}`;
    if (seen.has(key)) throw new TypeError(`orb links repeats strand ${link.from} -> ${link.to}`);
    seen.add(key);
    const from = nodesById.get(link.from);
    const to = nodesById.get(link.to);
    if (from.denied || to.denied) return;
    if (visible && (!visible.has(link.from) || !visible.has(link.to))) return;
    const mode =
      selectedId !== null && (link.from === selectedId || link.to === selectedId)
        ? "lit"
        : link.from === OBELISK_ID || link.to === OBELISK_ID
          ? "anchor"
          : "dim";
    entries.push(Object.freeze({ from: link.from, to: link.to, kind: link.kind, mode }));
  });
  return Object.freeze(entries);
}

function cleanOrreryPart(part, index, field, seen) {
  if (!part || typeof part !== "object") throw new TypeError(`orb orrery links ${field} ${index} is not an object`);
  if (typeof part.id !== "string" || !part.id.trim()) throw new TypeError(`orb orrery links ${field} ${index} has no usable id`);
  if (typeof part.kind !== "string" || !Object.hasOwn(ORB_KIND_STYLES, part.kind))
    throw new TypeError(`orb orrery links ${field} ${part.id} has unknown kind ${String(part.kind)}`);
  if (part.label !== ORB_KIND_STYLES[part.kind].label)
    throw new TypeError(`orb orrery links ${field} ${part.id} label is not its kind label`);
  for (const key of ["x", "y"]) {
    if (typeof part[key] !== "number" || !Number.isFinite(part[key]))
      throw new TypeError(`orb orrery links ${field} ${part.id}.${key} is not a finite number`);
  }
  if (seen.has(part.id)) throw new TypeError(`orb orrery links ${field} ${part.id} is duplicated`);
  seen.add(part.id);
  return part;
}

// The strand decision for one orrery frame (orb-orrery's plan): the
// decision is orbLinks unchanged over the plan's parts — strands
// come only from the caller's real links, a strand touching the
// selection is "lit", one touching the core is "anchor", the rest
// are "dim" (returned, never dropped), and a strand whose endpoint
// is outside visibleIds is omitted — with each surviving strand
// extended by both endpoints' travelling positions (x1, y1 from the
// `from` part, x2, y2 from the `to` part), in the caller's link
// order. Duplicate ids, a core-orbiter collision, unknown
// endpoints/kinds, self-links, duplicate strands and malformed
// plans throw. Returns a frozen array; inputs are never mutated.
export function orbOrreryLinks(orrery, links, { selectedId = null, visibleIds = null } = {}) {
  if (!orrery || typeof orrery !== "object" || Array.isArray(orrery))
    throw new TypeError("orb orrery links needs an orrery plan");
  if (!Array.isArray(orrery.orbs)) throw new TypeError("orb orrery links needs the plan's orbs array");
  if (orrery.core !== null && (typeof orrery.core !== "object" || Array.isArray(orrery.core)))
    throw new TypeError("orb orrery links needs the orrery core to be an object or null");
  const seen = new Set();
  const parts = [];
  if (orrery.core !== null) parts.push(cleanOrreryPart(orrery.core, 0, "core", seen));
  orrery.orbs.forEach((orb, index) => parts.push(cleanOrreryPart(orb, index, "orbiter", seen)));
  const nodes = parts.map(part => ({ id: part.id, kind: part.kind }));
  const byId = new Map(parts.map(part => [part.id, part]));
  return Object.freeze(orbLinks(nodes, links, { selectedId, visibleIds }).map(strand => {
    const from = byId.get(strand.from);
    const to = byId.get(strand.to);
    return Object.freeze({ ...strand, x1: from.x, y1: from.y, x2: to.x, y2: to.y });
  }));
}
