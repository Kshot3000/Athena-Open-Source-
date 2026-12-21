// Athena Obelisk — crowded-results clustering (APP-ORB-1, pure-logic
// layer for the Android rule in council/reviews/design_orb_files.md:
// "Group crowded results behind a labeled folder or cluster orb and
// expand that group on tap"). No DOM, no clock: given the graph and the
// same filter the views already share, this module decides which
// sibling groups collapse into one cluster row and which stand open.
//
// Design rules pinned here:
// - Clustering applies to the ONE row list both views consume
//   (listOrbRows), so Map and List can never disagree about what
//   exists: a collapsed group is a single cluster row in both, an
//   expanded group is its member rows in both. The List view stays
//   available at every zoom exactly because the cluster is a row,
//   not a map-only decoration.
// - A group is the visible direct children of one visible parent (the
//   obelisk for top-level orbs). It clusters only when it has MORE
//   than `threshold` visible children — at or under the threshold the
//   rows pass through untouched.
// - A cluster row carries its label source (the parent's name), the
//   member count, and the member ids, so the renderer can draw
//   "Folder · N items" and the tap handler knows exactly what an
//   expansion restores. Members keep their own ids; nothing is
//   renamed or merged.
// - Selection is never hidden: if the selected orb is a member of a
//   group, or a descendant of one, that group is treated as expanded
//   for this plan. Selecting the cluster row itself is the one
//   exception — it stays collapsed and selected, as the tap target.
// - Expansion state is caller-owned data (an array of cluster ids);
//   unknown or stale ids are ignored, so a revoked scope or a refresh
//   that shrinks a group below the threshold simply drops the cluster.
//
// The orrery presence (APP-ORB-4) gets its clustering decision
// through orbOrreryClusters below: the presence has no folders, so
// its crowded groups are the travelling orbiters OF ONE KIND, in
// plan order — the same threshold, the same selection-is-never-
// hidden rule, and the same caller-owned expansion, applied to the
// orrery plan instead of the row list.

import { OBELISK_ID, listOrbRows, orbNode, visibleOrbIds } from "./orb-graph.mjs";
import { ORB_KIND_STYLES } from "./orb-palette.mjs";

export const CLUSTER_THRESHOLD = 8;

export const orbClusterId = parentId => `cluster:${parentId}`;

function cleanThreshold(threshold) {
  if (!Number.isInteger(threshold) || threshold < 2)
    throw new TypeError(`orb cluster threshold must be an integer >= 2, got ${String(threshold)}`);
  return threshold;
}

function cleanExpandedIds(expandedIds) {
  if (!Array.isArray(expandedIds)) throw new TypeError("orb expanded cluster ids must be an array");
  for (const id of expandedIds)
    if (typeof id !== "string" || !id.trim()) throw new TypeError("orb expanded cluster id is not a usable string");
  return new Set(expandedIds);
}

// Tap handling as pure data: a NEW frozen array with the cluster id
// added (collapsed -> expanded) or removed (expanded -> collapsed).
export function toggleOrbCluster(expandedIds, clusterId) {
  const expanded = cleanExpandedIds(expandedIds);
  if (typeof clusterId !== "string" || !clusterId.trim())
    throw new TypeError("orb cluster id to toggle is not a usable string");
  if (expanded.has(clusterId)) expanded.delete(clusterId);
  else expanded.add(clusterId);
  return Object.freeze([...expanded].sort());
}

export function clusterOrbRows(graph, { filter = {}, expandedIds = [], selectedId = null, threshold = CLUSTER_THRESHOLD } = {}) {
  const limit = cleanThreshold(threshold);
  const expanded = cleanExpandedIds(expandedIds);
  const visible = visibleOrbIds(graph, filter);
  const rows = listOrbRows(graph, filter);

  // Real parentage from membership/anchor links (system links never
  // parent an orb). A row's display parent is its nearest VISIBLE
  // ancestor — the same traversal rule listOrbRows uses for depth, so
  // a filtered-out folder's visible children group under the ancestor
  // that actually anchors them on screen.
  const parentOf = new Map();
  for (const link of graph.links) {
    if (link.kind === "system") continue;
    parentOf.set(link.to, link.from);
  }
  const ancestorsOf = id => {
    const chain = [];
    let current = parentOf.get(id) ?? null;
    while (current !== null) {
      chain.push(current);
      current = parentOf.get(current) ?? null;
    }
    return chain;
  };
  const displayParentOf = id => ancestorsOf(id).find(ancestor => visible.has(ancestor)) ?? OBELISK_ID;

  // Sibling groups in walk order: display parent -> its visible rows.
  const groups = new Map();
  for (const row of rows) {
    if (row.id === OBELISK_ID) continue;
    const parentId = displayParentOf(row.id);
    if (!groups.has(parentId)) groups.set(parentId, []);
    groups.get(parentId).push(row);
  }

  // A group clusters when it is crowded. It stands open when the
  // caller expanded it, or when the selection lives inside it (a
  // member, or a descendant of a member) — selection is never hidden.
  const clusters = [];
  const clusterByParent = new Map();
  for (const [parentId, members] of groups) {
    if (members.length <= limit) continue;
    const id = orbClusterId(parentId);
    const memberIds = members.map(row => row.id);
    const memberSet = new Set(memberIds);
    const holdsSelection = selectedId !== null && selectedId !== id &&
      (memberSet.has(selectedId) || ancestorsOf(selectedId).some(ancestor => memberSet.has(ancestor)));
    const isExpanded = expanded.has(id) || holdsSelection;
    const cluster = Object.freeze({
      id, parentId,
      name: orbNode(graph, parentId)?.name ?? parentId,
      count: members.length,
      memberIds: Object.freeze(memberIds),
      expanded: isExpanded,
    });
    clusters.push(cluster);
    clusterByParent.set(parentId, cluster);
  }

  // Rebuild the row list: the first member of a collapsed group emits
  // the cluster row; every member and every visible descendant of a
  // member is skipped (it returns when the group expands, because the
  // plan is recomputed from the graph, never mutated).
  const collapsedMembers = new Set();
  for (const cluster of clusters)
    if (!cluster.expanded) for (const id of cluster.memberIds) collapsedMembers.add(id);
  const emitted = new Set();
  const outRows = [];
  for (const row of rows) {
    if (row.id !== OBELISK_ID) {
      const parentId = displayParentOf(row.id);
      const cluster = clusterByParent.get(parentId);
      if (cluster && !cluster.expanded && collapsedMembers.has(row.id)) {
        if (!emitted.has(cluster.id)) {
          emitted.add(cluster.id);
          outRows.push(Object.freeze({
            id: cluster.id, kind: "cluster", name: cluster.name, status: null,
            depth: row.depth, count: cluster.count, memberIds: cluster.memberIds,
            parentId, selected: selectedId === cluster.id,
          }));
        }
        continue;
      }
      if (ancestorsOf(row.id).some(ancestor => collapsedMembers.has(ancestor))) continue;
    }
    outRows.push(Object.freeze({ ...row, selected: selectedId !== null && row.id === selectedId }));
  }

  return Object.freeze({
    rows: Object.freeze(outRows),
    clusters: Object.freeze(clusters),
  });
}

// The cluster id for one kind group in the orrery presence: it
// names the kind, never a member, so a saved expansion cannot be
// mistaken for a real orbiter id.
export const orbOrreryClusterId = kind => `cluster:orrery:${kind}`;

function cleanOrreryPart(part, index, field, seen) {
  if (!part || typeof part !== "object") throw new TypeError(`orb orrery cluster ${field} ${index} is not an object`);
  if (typeof part.id !== "string" || !part.id.trim()) throw new TypeError(`orb orrery cluster ${field} ${index} has no usable id`);
  if (typeof part.kind !== "string" || !Object.hasOwn(ORB_KIND_STYLES, part.kind))
    throw new TypeError(`orb orrery cluster ${field} ${part.id} has unknown kind ${String(part.kind)}`);
  if (part.label !== ORB_KIND_STYLES[part.kind].label)
    throw new TypeError(`orb orrery cluster ${field} ${part.id} label is not its kind label`);
  if (seen.has(part.id)) throw new TypeError(`orb orrery cluster ${field} ${part.id} is duplicated`);
  seen.add(part.id);
  return part;
}

function cleanOrrery(orrery) {
  if (!orrery || typeof orrery !== "object" || Array.isArray(orrery))
    throw new TypeError("orb orrery cluster needs an orrery plan");
  if (!Array.isArray(orrery.orbs)) throw new TypeError("orb orrery cluster needs the plan's orbs array");
  if (orrery.core !== null && (typeof orrery.core !== "object" || Array.isArray(orrery.core)))
    throw new TypeError("orb orrery cluster needs the orrery core to be an object or null");
  const seen = new Set();
  if (orrery.core !== null) cleanOrreryPart(orrery.core, 0, "core", seen);
  orrery.orbs.forEach((orb, index) => cleanOrreryPart(orb, index, "orbiter", seen));
  return orrery.orbs;
}

function cleanSelectedId(selectedId) {
  if (selectedId === null) return null;
  if (typeof selectedId !== "string" || !selectedId.trim())
    throw new TypeError("orb orrery cluster selected id is not a usable string");
  return selectedId;
}

// The crowded-orbiters decision for one orrery frame: orbiters are
// grouped by kind in plan order, and a kind group with MORE than
// `threshold` orbiters collapses into ONE cluster orbiter standing
// at its first member's travelling position, carrying that member's
// ring/phase/front and the kind style every member shares, plus the
// member count and ids — the clusterOrbRows contract, restated for
// the presence. The core never clusters (it is the anchor, not an
// orbiter). Selection is never hidden: a selected member forces its
// group open; selecting the cluster orbiter itself keeps it
// collapsed and marks it selected. Expansion is caller-owned data
// (expandedIds); unknown or stale ids are ignored. The plan omits
// denied orbs by construction, so no denied orb is ever counted or
// shown. Surviving orbiters pass through untouched (the plan's own
// objects); duplicate ids, a core-orbiter collision, unknown kinds,
// forged non-kind labels and malformed plans throw.
export function orbOrreryClusters(orrery, { expandedIds = [], selectedId = null, threshold = CLUSTER_THRESHOLD } = {}) {
  const limit = cleanThreshold(threshold);
  const expanded = cleanExpandedIds(expandedIds);
  const selected = cleanSelectedId(selectedId);
  const orbs = cleanOrrery(orrery);

  const groups = new Map();
  for (const orb of orbs) {
    if (!groups.has(orb.kind)) groups.set(orb.kind, []);
    groups.get(orb.kind).push(orb);
  }

  const clusters = [];
  const clusterByKind = new Map();
  for (const [kind, members] of groups) {
    if (members.length <= limit) continue;
    const id = orbOrreryClusterId(kind);
    const memberIds = members.map(orb => orb.id);
    const holdsSelection = selected !== null && selected !== id && memberIds.includes(selected);
    const cluster = Object.freeze({
      id, kind,
      count: members.length,
      memberIds: Object.freeze(memberIds),
      expanded: expanded.has(id) || holdsSelection,
    });
    clusters.push(cluster);
    clusterByKind.set(kind, cluster);
  }

  const emitted = new Set();
  const outOrbs = [];
  for (const orb of orbs) {
    const cluster = clusterByKind.get(orb.kind);
    if (cluster && !cluster.expanded) {
      if (emitted.has(cluster.id)) continue;
      emitted.add(cluster.id);
      outOrbs.push(Object.freeze({
        id: cluster.id, kind: orb.kind, cluster: true,
        colorName: orb.colorName, hex: orb.hex, icon: orb.icon, label: orb.label,
        ringId: orb.ringId, phase: orb.phase, x: orb.x, y: orb.y, front: orb.front,
        count: cluster.count, memberIds: cluster.memberIds,
        selected: selected === cluster.id,
      }));
      continue;
    }
    outOrbs.push(orb);
  }

  return Object.freeze({
    orbs: Object.freeze(outOrbs),
    clusters: Object.freeze(clusters),
  });
}
