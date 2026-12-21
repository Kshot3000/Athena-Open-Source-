// Athena Obelisk — Map/List view plan (APP-ORB-1, step 4 of
// council/reviews/design_orb_files.md, pure-logic layer). No DOM: given
// the graph from orb-graph.mjs / orb-results.mjs, this module produces
// the ONE render plan both views draw from — map nodes with screen
// positions, map links with lit/dim state, list rows in walk order, and
// the inspector for the selection — so Map and List can never disagree
// about what exists, what is selected, or what an orb offers.
//
// Design rules pinned here:
// - Both views consume the same visible set (kind filter + search with
//   ancestors for context) from orb-graph's visibleOrbIds/listOrbRows.
// - Selecting an orb lights only its own links at full brightness;
//   every other visible link is dimmed, never dropped (selectOrb).
// - Layout is the graph model's deterministic ring layout recomputed
//   over the VISIBLE rows, so a filtered view stays centred and stable
//   instead of leaving holes where filtered-out orbs were.
// - The inspector shows only admitted metadata the graph already
//   carries (kind, name, status, location as its ancestor chain) plus
//   the actions the design assigns per kind: a file offers Open and
//   Summarize as separate actions, a folder Open, a system surface
//   Open, the obelisk Fit. No action is invented for a kind, and no
//   gate decision is made here — opening/summarizing still flows
//   through the Files planner and the Aegis gate at execution.
// - Keyboard movement walks the List order (the same order a screen
//   reader walks), clamps at the ends instead of wrapping, and starts
//   from the first/last row when the current selection is not visible.

import {
  OBELISK_ID, applyViewport, fitViewport, listOrbRows, orbNode, selectOrb, visibleOrbIds,
} from "./orb-graph.mjs";

const ACTIONS = Object.freeze({
  obelisk: Object.freeze(["fit"]),
  file: Object.freeze(["open", "summarize"]),
  folder: Object.freeze(["open"]),
  system: Object.freeze(["open"]),
});

// Ring layout over the visible rows only, mirroring layoutOrbGraph's
// deterministic rule (depth rings, siblings in list order, obelisk at
// the origin) so filtered and unfiltered views position consistently.
function layoutVisible(rows, radiusStep) {
  const byDepth = new Map();
  for (const row of rows) {
    if (!byDepth.has(row.depth)) byDepth.set(row.depth, []);
    byDepth.get(row.depth).push(row);
  }
  const positions = new Map();
  for (const [depth, siblings] of byDepth) {
    siblings.forEach((row, index) => {
      if (depth === 0) { positions.set(row.id, Object.freeze({ x: 0, y: 0 })); return; }
      const angle = (index / siblings.length) * Math.PI * 2 - Math.PI / 2;
      const radius = depth * radiusStep;
      positions.set(row.id, Object.freeze({
        x: Math.round(Math.cos(angle) * radius * 100) / 100,
        y: Math.round(Math.sin(angle) * radius * 100) / 100,
      }));
    });
  }
  return positions;
}

function ancestorsOf(graph, node) {
  const chain = [];
  let current = node;
  while (current.parentId) {
    current = orbNode(graph, current.parentId);
    chain.unshift(current);
  }
  if (node.id !== OBELISK_ID) chain.unshift(orbNode(graph, OBELISK_ID));
  return chain;
}

// Inspector for one node, or null when the id names no node. Children
// are the node's immediate membership children in (name, id) order —
// the same order the List view walks — and links name the other end
// with its kind, so the sheet never has to re-derive relationships.
export function orbInspector(graph, id) {
  const node = orbNode(graph, id);
  if (!node) return null;
  const children = graph.links
    .filter(link => link.kind === "membership" && link.from === id)
    .map(link => orbNode(graph, link.to))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.id < b.id ? -1 : 1));
  const links = graph.links
    .filter(link => link.from === id || link.to === id)
    .map(link => {
      const other = orbNode(graph, link.from === id ? link.to : link.from);
      return Object.freeze({ otherId: other.id, otherName: other.name, otherKind: other.kind, kind: link.kind });
    });
  return Object.freeze({
    id: node.id,
    kind: node.kind,
    name: node.name,
    status: node.status,
    location: Object.freeze(ancestorsOf(graph, node).map(ancestor => ancestor.name)),
    children: Object.freeze(children.map(child => Object.freeze({ id: child.id, kind: child.kind, name: child.name }))),
    links: Object.freeze(links),
    actions: ACTIONS[node.kind] ?? Object.freeze([]),
  });
}

// The full render plan for one frame. width/height are the stage size;
// without them the viewport is the identity (scale 1, no translation).
export function buildOrbView(graph, { filter = {}, selectedId = null, width = 0, height = 0, radiusStep = 120 } = {}) {
  const visible = visibleOrbIds(graph, filter);
  const rows = listOrbRows(graph, filter);
  const positions = layoutVisible(rows, radiusStep);
  const viewport = fitViewport(positions, width, height);
  const selection = selectOrb(graph, selectedId);
  const selectedVisible = selection.selected !== null && visible.has(selection.selected.id);
  const litKeys = new Set((selectedVisible ? selection.litLinks : []).map(link => JSON.stringify([link.from, link.to])));
  const mapNodes = rows.map(row => {
    const point = applyViewport(positions.get(row.id), viewport);
    return Object.freeze({
      id: row.id, kind: row.kind, name: row.name, status: row.status, depth: row.depth,
      x: point.x, y: point.y, selected: selectedVisible && row.id === selectedId,
    });
  });
  const byId = new Map(mapNodes.map(node => [node.id, node]));
  const mapLinks = graph.links
    .filter(link => visible.has(link.from) && visible.has(link.to) && byId.has(link.from) && byId.has(link.to))
    .map(link => Object.freeze({
      from: link.from, to: link.to, kind: link.kind,
      lit: litKeys.has(JSON.stringify([link.from, link.to])),
      x1: byId.get(link.from).x, y1: byId.get(link.from).y,
      x2: byId.get(link.to).x, y2: byId.get(link.to).y,
    }));
  const listRows = rows.map(row => Object.freeze({ ...row, selected: selectedVisible && row.id === selectedId }));
  return Object.freeze({
    mapNodes: Object.freeze(mapNodes),
    mapLinks: Object.freeze(mapLinks),
    listRows: Object.freeze(listRows),
    inspector: selectedVisible ? orbInspector(graph, selectedId) : null,
    viewport,
  });
}

// Arrow-key movement over the visible List order. step is +1/-1 (any
// non-zero integer walks that far, clamped). An invisible or unknown
// current id starts from the first row (forward) or last row (back).
export function moveOrbSelection(graph, currentId, step, filter = {}) {
  const rows = listOrbRows(graph, filter);
  if (!rows.length) return null;
  const delta = Math.trunc(Number(step)) || 0;
  if (delta === 0) return rows.some(row => row.id === currentId) ? currentId : rows[0].id;
  const index = rows.findIndex(row => row.id === currentId);
  if (index === -1) return delta > 0 ? rows[0].id : rows[rows.length - 1].id;
  const next = Math.min(rows.length - 1, Math.max(0, index + delta));
  return rows[next].id;
}
