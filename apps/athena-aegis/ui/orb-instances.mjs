// Athena Obelisk — surface instance enumeration (APP-ORB-3, step 9;
// pure-logic layer). No DOM, no clock, no randomness: this module turns
// the app's REAL surfaces into the graph items buildOrbGraph admits, so
// the renderer never hand-lists skills, tools or models — a surface
// that gains an entry gains an orb, and one that loses an entry loses
// it, with no second list to drift.
//
// Sources, exactly as shipped (shape-compatible, deliberately not
// imported — the caller passes the surface data it already holds):
// - skills: skill-library entries {id, name} (BUILTIN_SKILLS plus any
//   custom skills the caller loaded) -> kind "skill".
// - tools: the tool-layer TOOLS map {toolId: {label, ...}} (or its
//   TOOL_IDS array) -> kind "tool", name is the tool's own label.
// - models: model-registry entries {id, name, status} -> kind "model",
//   the registry status rides along as the item status.
// - memories / worlds: caller-supplied {id, name} entries -> kinds
//   "memory" / "world". There is no shipped in-app surface for these
//   yet, so this module invents none: an absent surface yields no
//   items, never fabricated ones.
//
// Rules pinned here:
// - Item ids are namespaced by kind ("skill:<id>", "tool:<id>", ...)
//   so a skill and a tool sharing a surface id can never collide in
//   the graph — and a duplicate WITHIN one surface throws, because a
//   silent dedupe would hide a broken surface.
// - Every item is a leaf: no parentId is ever set (orb-graph reserves
//   parentage for file/folder membership), so each instance anchors
//   to the obelisk.
// - Output order is deterministic: canonical kind order (orb-graph
//   ORB_KINDS order), then (name, id) — the same order regardless of
//   the order the surfaces were handed in.
// - Malformed entries throw TypeError naming the surface and index;
//   an unknown surface key throws too, so a typo'd surface can never
//   silently produce an empty constellation.

import { ORB_KINDS } from "./orb-graph.mjs";

const SURFACES = Object.freeze({
  skills: "skill",
  tools: "tool",
  models: "model",
  memories: "memory",
  worlds: "world",
});

const byNameThenId = (a, b) =>
  a.name < b.name ? -1 : a.name > b.name ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

function cleanEntry(surface, raw, index) {
  if (!raw || typeof raw !== "object") throw new TypeError(`orb instances ${surface}[${index}] is not an object`);
  const { id, name } = raw;
  if (typeof id !== "string" || !id.trim()) throw new TypeError(`orb instances ${surface}[${index}] has no usable id`);
  if (typeof name !== "string" || !name.trim()) throw new TypeError(`orb instances ${surface}[${index}] (${id}) has no usable name`);
  const status = raw.status ?? null;
  if (status !== null && typeof status !== "string") throw new TypeError(`orb instances ${surface}[${index}] (${id}) has an unusable status`);
  return { id, name, status };
}

function entriesOf(surface, value) {
  if (value === undefined || value === null) return [];
  if (surface === "tools" && !Array.isArray(value)) {
    // The TOOLS map shape: {toolId: {label, risk, defaultPermission}}.
    if (typeof value !== "object") throw new TypeError("orb instances tools must be an array or the TOOLS map");
    return Object.entries(value).map(([id, tool]) => {
      if (!tool || typeof tool !== "object") throw new TypeError(`orb instances tools.${id} is not an object`);
      return { id, name: tool.label, status: null };
    });
  }
  if (!Array.isArray(value)) throw new TypeError(`orb instances ${surface} must be an array`);
  if (surface === "tools") {
    // The TOOL_IDS shape: bare id strings carry no label, so the id is
    // the name — honest, never an invented label.
    return value.map((entry, index) =>
      typeof entry === "string" ? { id: entry, name: entry, status: null } : cleanEntry(surface, entry, index));
  }
  return value.map((entry, index) => cleanEntry(surface, entry, index));
}

// surfaces: {skills?, tools?, models?, memories?, worlds?} — every key
// optional, every value the surface's own shipped shape (see header).
// Returns a frozen array of frozen graph items
// {id, kind, name, parentId: null, status} in canonical order.
export function orbSurfaceItems(surfaces = {}) {
  if (!surfaces || typeof surfaces !== "object" || Array.isArray(surfaces))
    throw new TypeError("orb instances need a surfaces object");
  for (const key of Object.keys(surfaces))
    if (!Object.hasOwn(SURFACES, key)) throw new TypeError(`orb instances unknown surface ${key}`);
  const items = [];
  const seen = new Set();
  for (const [surface, kind] of Object.entries(SURFACES)) {
    for (const entry of entriesOf(surface, surfaces[surface])) {
      const id = `${kind}:${entry.id}`;
      if (seen.has(id)) throw new TypeError(`orb instances duplicate id ${id} in surface ${surface}`);
      seen.add(id);
      items.push(Object.freeze({ id, kind, name: entry.name, parentId: null, status: entry.status }));
    }
  }
  const kindRank = new Map(ORB_KINDS.map((kind, index) => [kind, index]));
  items.sort((a, b) => kindRank.get(a.kind) - kindRank.get(b.kind) || byNameThenId(a, b));
  return Object.freeze(items);
}

// Per-kind counts of an enumerated item set, in canonical kind order —
// the numbers a renderer (or a test) checks a constellation against
// without recounting by hand. Kinds with no instances are omitted.
export function orbInstanceCounts(items) {
  if (!Array.isArray(items)) throw new TypeError("orb instance counts need an array of items");
  const counts = new Map();
  for (const item of items) {
    if (!item || !ORB_KINDS.includes(item.kind)) throw new TypeError(`orb instance counts saw unknown kind ${String(item?.kind)}`);
    counts.set(item.kind, (counts.get(item.kind) ?? 0) + 1);
  }
  return Object.freeze(ORB_KINDS.filter(kind => counts.has(kind)).map(kind => Object.freeze({ kind, count: counts.get(kind) })));
}
