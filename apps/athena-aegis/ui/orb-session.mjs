// Athena Obelisk — shared session persistence (APP-ORB-1, pure-logic
// layer for the session rules in council/reviews/design_orb_files.md:
// "Keep the chat draft, current query, zoom, and selection in the shared
// app session", "Collapse to desktop returns to the saved position",
// and handoff item 1's "persistence of position across opening or
// dismissing the inspector"). No DOM, no storage: this module owns the
// shape and the restore rules; the shell owns where the bytes live.
//
// Design rules pinned here:
// - One session object carries everything the two views share: the
//   Map/List mode, the search query, the kind filter, the selection
//   (by item ID, as orb-graph's selectOrb already keeps it), the
//   viewport (zoom via the graph's own clampZoom, plus pan), and the
//   expanded cluster ids from orb-cluster. Opening or dismissing the
//   inspector, collapsing, or switching Map/List never rewrites it —
//   the session is restored verbatim, so position and selection
//   survive exactly.
// - Serialize produces a plain JSON-safe copy (no frozen references
//   into live state); restore validates every field's type and throws
//   TypeError on corruption, like the launcher's restore — a corrupt
//   session is a bug to surface, not a state to guess at.
// - Restore against a graph is revoked-scope safe: a selection or an
//   expanded cluster id that names nothing in the current graph is
//   dropped (selection -> null, cluster id removed), never restored
//   into a scope the user no longer has. Without a graph, ids are
//   kept as validated strings — the caller prunes when the graph
//   arrives.
// - Zoom is clamped on create and on restore with clampZoom, so a
//   session saved by any build restores inside the legible range;
//   a non-finite zoom falls back to 1 and non-finite pan to 0, the
//   same fallback fitViewport uses for an empty stage.

import { ORB_KINDS, clampZoom, orbNode } from "./orb-graph.mjs";
import { orbClusterId } from "./orb-cluster.mjs";
import { ORB_KIND_STYLES } from "./orb-palette.mjs";

export const ORB_VIEWS = Object.freeze(["map", "list"]);

function cleanView(view) {
  if (!ORB_VIEWS.includes(view)) throw new TypeError(`orb session view must be one of ${ORB_VIEWS.join("/")}, got ${String(view)}`);
  return view;
}

function cleanQuery(query) {
  if (typeof query !== "string") throw new TypeError("orb session query must be a string");
  return query;
}

function cleanKinds(kinds) {
  if (kinds === null) return null;
  if (!Array.isArray(kinds)) throw new TypeError("orb session kinds must be an array or null");
  for (const kind of kinds)
    if (!ORB_KINDS.includes(kind)) throw new TypeError(`orb session kind is not a known orb kind: ${String(kind)}`);
  // Canonical order (ORB_KINDS) with duplicates removed, so two
  // sessions with the same filter serialize identically.
  return Object.freeze(ORB_KINDS.filter(kind => kinds.includes(kind)));
}

function cleanSelectedId(selectedId) {
  if (selectedId === null) return null;
  if (typeof selectedId !== "string" || !selectedId.trim()) throw new TypeError("orb session selected id is not a usable string");
  return selectedId;
}

function cleanViewport(viewport) {
  if (!viewport || typeof viewport !== "object") throw new TypeError("orb session viewport is not an object");
  const { scale, tx, ty } = viewport;
  for (const [key, value] of Object.entries({ scale, tx, ty }))
    if (value !== undefined && (typeof value !== "number")) throw new TypeError(`orb session viewport.${key} is not a number`);
  return Object.freeze({
    scale: clampZoom(Number.isFinite(scale) ? scale : 1),
    tx: Number.isFinite(tx) ? tx : 0,
    ty: Number.isFinite(ty) ? ty : 0,
  });
}

function cleanExpandedIds(expandedIds) {
  if (!Array.isArray(expandedIds)) throw new TypeError("orb session expanded cluster ids must be an array");
  for (const id of expandedIds)
    if (typeof id !== "string" || !id.trim()) throw new TypeError("orb session expanded cluster id is not a usable string");
  return Object.freeze([...new Set(expandedIds)].sort());
}

export function createOrbSession({
  view = "map", query = "", kinds = null, selectedId = null,
  viewport = { scale: 1, tx: 0, ty: 0 }, expandedIds = [],
} = {}) {
  return Object.freeze({
    view: cleanView(view),
    query: cleanQuery(query),
    kinds: cleanKinds(kinds),
    selectedId: cleanSelectedId(selectedId),
    viewport: cleanViewport(viewport),
    expandedIds: cleanExpandedIds(expandedIds),
  });
}

// The filter object both views and the cluster layer already consume
// (visibleOrbIds / listOrbRows / clusterOrbRows take {kinds, query}).
export const orbSessionFilter = session => Object.freeze({ kinds: session.kinds, query: session.query });

// Plain JSON-safe copy: arrays and the viewport are fresh objects, so
// mutating the saved copy can never reach back into live state.
export function serializeOrbSession(session) {
  const clean = createOrbSession(session);
  return {
    view: clean.view,
    query: clean.query,
    kinds: clean.kinds === null ? null : [...clean.kinds],
    selectedId: clean.selectedId,
    viewport: { ...clean.viewport },
    expandedIds: [...clean.expandedIds],
  };
}

// Restore a saved session. With a graph, stale ids are pruned: the
// selection survives only if its node (or a live cluster row id) is in
// the graph, and an expanded cluster survives only if its parent is.
export function restoreOrbSession(saved, graph = null) {
  if (!saved || typeof saved !== "object") throw new TypeError("saved orb session is not an object");
  const session = createOrbSession({
    view: saved.view ?? "map",
    query: saved.query ?? "",
    kinds: saved.kinds ?? null,
    selectedId: saved.selectedId ?? null,
    viewport: saved.viewport ?? { scale: 1, tx: 0, ty: 0 },
    expandedIds: saved.expandedIds ?? [],
  });
  if (graph === null) return session;
  const selectedId = session.selectedId !== null &&
    (orbNode(graph, session.selectedId) !== null ||
      graph.nodes.some(node => orbClusterId(node.id) === session.selectedId))
    ? session.selectedId : null;
  const expandedIds = session.expandedIds.filter(id =>
    graph.nodes.some(node => orbClusterId(node.id) === id));
  return createOrbSession({ ...session, selectedId, expandedIds, kinds: session.kinds === null ? null : [...session.kinds] });
}

// The orrery presence (APP-ORB-4) restores its session through
// restoreOrbOrrerySession below: restoreOrbSession's validation
// unchanged, pruned against the orrery plan instead of a graph —
// the presence's revoked-scope rule. The selection survives only
// when it names a part the plan actually carries (the core or a
// travelling orbiter); the plan omits denied orbs by construction,
// so a selection naming one restores to null, never into a scope
// the user no longer has. Expanded cluster ids are dropped, all
// of them: clusters are a Map/List row concept and the presence
// plan carries none, so none can restore into it — the session's
// cluster state still lives in the shared session the views
// restore with restoreOrbSession. Every other field (view, query,
// kind filter, viewport) restores verbatim, exactly as the graph
// restore keeps them. Duplicate ids, a core-orbiter collision,
// unknown kinds, forged non-kind labels and malformed plans throw:
// a restore that guessed at the plan would resurrect a selection
// the presence cannot show.

function cleanOrreryPart(part, index, field, seen) {
  if (!part || typeof part !== "object") throw new TypeError(`orb orrery session ${field} ${index} is not an object`);
  if (typeof part.id !== "string" || !part.id.trim()) throw new TypeError(`orb orrery session ${field} ${index} has no usable id`);
  if (typeof part.kind !== "string" || !Object.hasOwn(ORB_KIND_STYLES, part.kind))
    throw new TypeError(`orb orrery session ${field} ${part.id} has unknown kind ${String(part.kind)}`);
  if (part.label !== ORB_KIND_STYLES[part.kind].label)
    throw new TypeError(`orb orrery session ${field} ${part.id} label is not its kind label`);
  if (seen.has(part.id)) throw new TypeError(`orb orrery session ${field} ${part.id} is duplicated`);
  seen.add(part.id);
  return part;
}

function cleanOrreryPartIds(orrery) {
  if (!orrery || typeof orrery !== "object" || Array.isArray(orrery))
    throw new TypeError("orb orrery session needs an orrery plan");
  if (!Array.isArray(orrery.orbs)) throw new TypeError("orb orrery session needs the plan's orbs array");
  if (orrery.core !== null && (typeof orrery.core !== "object" || Array.isArray(orrery.core)))
    throw new TypeError("orb orrery session needs the orrery core to be an object or null");
  const seen = new Set();
  if (orrery.core !== null) cleanOrreryPart(orrery.core, 0, "core", seen);
  orrery.orbs.forEach((orb, index) => cleanOrreryPart(orb, index, "orbiter", seen));
  return seen;
}

// Restore a saved session for the orrery presence: the shared
// session validation (restoreOrbSession with no graph), then the
// plan pruning above. Returns a frozen session; inputs are never
// mutated.
export function restoreOrbOrrerySession(orrery, saved) {
  const partIds = cleanOrreryPartIds(orrery);
  const session = restoreOrbSession(saved);
  const selectedId = session.selectedId !== null && partIds.has(session.selectedId)
    ? session.selectedId : null;
  return createOrbSession({
    ...session, selectedId, expandedIds: [],
    kinds: session.kinds === null ? null : [...session.kinds],
  });
}
