// Athena Obelisk — admitted-results bridge (APP-ORB-1, step 3 of
// council/reviews/design_orb_files.md, pure-logic layer). No DOM, no file
// system, no clock: the native runners own real listing/search; this
// module owns the rule that decides what may become an orb at all:
//
// - The Map and List views consume ONLY admitted metadata. A file or
//   folder enters the graph only when the gate decision recorded for
//   its listing is "allow". "ask" and "deny" entries are excluded
//   entirely — protected names stay out of the graph, the counts, and
//   anything spoken, exactly as the design's denial row requires.
// - Hierarchy comes only from admitted folders. An entry whose parent
//   folder is present in the result set but NOT admitted is excluded
//   with it: re-parenting it to the scope root would keep a protected
//   branch visible under a different anchor. An entry whose parent is
//   simply absent from the set is a scope-root entry (top level).
// - IDs are derived deterministically from the normalized path, so the
//   same file keeps the same orb across refreshes, searches, and the
//   Map/List switch (selection by ID survives, per the design).
// - System orbs come from surfaces the app actually knows (a runtime,
//   readiness, voice), with relations only from an explicit "serves"
//   claim between two known surfaces — never invented links.
// - diffOrbItems compares two admitted item sets so a completed change
//   or a revoked scope refreshes only the affected branches.
// - orbOrreryFromResults is the presence's admission path (APP-ORB-4
//   step 19): the orrery's orbiters come from this same gate, never
//   from a raw listing, and names are dropped at the bridge.

import { buildOrbGraph } from "./orb-graph.mjs";
import { orbOrreryState } from "./orb-orrery.mjs";

export const ORB_DECISIONS = Object.freeze(["allow", "ask", "deny"]);

export function normalizeOrbPath(raw) {
  if (typeof raw !== "string" || !raw.trim()) throw new TypeError("orb entry path is not a usable string");
  let path = raw.trim().replace(/\\/g, "/").replace(/\/{2,}/g, "/");
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path;
}

const baseName = path => path.slice(path.lastIndexOf("/") + 1) || path;
const parentPathOf = path => {
  const cut = path.lastIndexOf("/");
  return cut <= 0 ? null : path.slice(0, cut);
};

export const orbPathId = (kind, path) => `${kind}:${normalizeOrbPath(path)}`;

function cleanEntry(raw, index) {
  if (!raw || typeof raw !== "object") throw new TypeError(`orb entry ${index} is not an object`);
  const path = normalizeOrbPath(raw.path);
  if (raw.kind !== "file" && raw.kind !== "folder")
    throw new TypeError(`orb entry ${path} has unknown kind ${String(raw.kind)}`);
  if (!ORB_DECISIONS.includes(raw.decision))
    throw new TypeError(`orb entry ${path} has unknown gate decision ${String(raw.decision)}`);
  const name = raw.name ?? baseName(path);
  if (typeof name !== "string" || !name.trim()) throw new TypeError(`orb entry ${path} has no usable name`);
  return Object.freeze({ path, kind: raw.kind, decision: raw.decision, name });
}

function cleanSurface(raw, index) {
  if (!raw || typeof raw !== "object") throw new TypeError(`orb surface ${index} is not an object`);
  const { id, name } = raw;
  if (typeof id !== "string" || !id.trim()) throw new TypeError(`orb surface ${index} has no usable id`);
  if (typeof name !== "string" || !name.trim()) throw new TypeError(`orb surface ${id} has no usable name`);
  const status = raw.status ?? null;
  if (status !== null && typeof status !== "string") throw new TypeError(`orb surface ${id} has an unusable status`);
  const serves = raw.serves ?? null;
  if (serves !== null && (typeof serves !== "string" || !serves.trim()))
    throw new TypeError(`orb surface ${id} has an unusable serves`);
  return Object.freeze({ id, name, status, serves });
}

// entries: [{path, kind: "file"|"folder", decision, name?}] — one listing
// or search result set, each row already carrying its gate decision.
// surfaces: [{id, name, status?, serves?}] — known app/system surfaces.
// Returns frozen {items, relations} ready for buildOrbGraph.
export function admittedOrbItems(entries = [], surfaces = []) {
  if (!Array.isArray(entries)) throw new TypeError("orb entries must be an array");
  if (!Array.isArray(surfaces)) throw new TypeError("orb surfaces must be an array");
  const byPath = new Map();
  entries.map(cleanEntry).forEach(entry => {
    if (!byPath.has(entry.path)) byPath.set(entry.path, entry); // first row wins; listings may repeat a path
  });
  const admitted = new Map();
  const depth = path => path.split("/").length;
  for (const entry of [...byPath.values()].sort((a, b) => depth(a.path) - depth(b.path) || (a.path < b.path ? -1 : 1))) {
    if (entry.decision !== "allow") continue;
    const parentPath = parentPathOf(entry.path);
    if (parentPath !== null && byPath.has(parentPath) && !admitted.has(parentPath)) continue; // parent present but not admitted: the whole branch stays out
    admitted.set(entry.path, entry);
  }
  const items = [...admitted.values()].map(entry => {
    const parentPath = parentPathOf(entry.path);
    const parent = parentPath !== null ? admitted.get(parentPath) : undefined;
    return Object.freeze({
      id: orbPathId(entry.kind, entry.path),
      kind: entry.kind,
      name: entry.name,
      parentId: parent && parent.kind === "folder" ? orbPathId("folder", parent.path) : null,
      status: null,
    });
  });
  const known = new Map();
  surfaces.map(cleanSurface).forEach(surface => {
    if (known.has(surface.id)) throw new TypeError(`duplicate orb surface id ${surface.id}`);
    known.set(surface.id, surface);
  });
  const relations = [];
  for (const surface of known.values()) {
    items.push(Object.freeze({ id: surface.id, kind: "system", name: surface.name, parentId: null, status: surface.status }));
    if (surface.serves !== null) {
      if (!known.has(surface.serves)) throw new TypeError(`orb surface ${surface.id} serves unknown surface ${surface.serves}`);
      relations.push(Object.freeze([surface.id, surface.serves]));
    }
  }
  return Object.freeze({ items: Object.freeze(items), relations: Object.freeze(relations) });
}

export function orbGraphFromResults(entries = [], surfaces = []) {
  const { items, relations } = admittedOrbItems(entries, surfaces);
  return buildOrbGraph(items, relations);
}

// Counts of what the graph may show — admitted items only, so a denied
// branch cannot leak even as a number.
export function orbScopeCounts(items = []) {
  const counts = { file: 0, folder: 0, system: 0, total: 0 };
  for (const item of items) {
    if (Object.hasOwn(counts, item.kind)) counts[item.kind] += 1;
    counts.total += 1;
  }
  return Object.freeze(counts);
}

// The presence's ONE admission-to-orrery path (APP-ORB-4, step 19):
// the same gate that decides what may become an orb at all decides
// what orbits the holographic orrery. Entries and surfaces pass
// through orbGraphFromResults unchanged — allow-decided entries only,
// a denied folder's branch excluded with it, "ask" never admitted —
// and the admitted graph's nodes are stripped to {id, kind} before
// the orrery sees them: the orrery plan carries no names (palette
// kind labels only, per orb-orrery), and dropping names at this
// bridge means no name can reach the presence even by accident.
// The obelisk node the graph adds becomes the orrery core; every
// other admitted node becomes an orbiter in graph order. Stage,
// angle, elapsed time and centre pass to orbOrreryState unchanged,
// so the presence obeys orb-stage exactly like the scene's orrery.
// Malformed entries, surfaces, or stage throw via the existing
// validators — an orrery built from a guessed listing would show
// orbs the gate never admitted.
export function orbOrreryFromResults(entries = [], surfaces = [], { stage, angle = 0, elapsedMs = 0, centre = { x: 0, y: 0 } } = {}) {
  const graph = orbGraphFromResults(entries, surfaces);
  const nodes = [...graph.nodes.values()].map(node => Object.freeze({ id: node.id, kind: node.kind }));
  return orbOrreryState({ nodes, stage, angle, elapsedMs, centre });
}

const itemKey = item => [item.kind, item.name, item.parentId ?? "", item.status ?? ""].join("\u0001");

// Compare two admitted item sets (e.g. before/after a completed change
// or a revoked scope): which orb IDs were added, removed, or changed.
export function diffOrbItems(prevItems = [], nextItems = []) {
  const prev = new Map(prevItems.map(item => [item.id, item]));
  const next = new Map(nextItems.map(item => [item.id, item]));
  const added = [], removed = [], changed = [];
  for (const [id, item] of next) {
    if (!prev.has(id)) added.push(id);
    else if (itemKey(prev.get(id)) !== itemKey(item)) changed.push(id);
  }
  for (const id of prev.keys()) if (!next.has(id)) removed.push(id);
  const sort = list => Object.freeze(list.sort());
  return Object.freeze({ added: sort(added), removed: sort(removed), changed: sort(changed) });
}
