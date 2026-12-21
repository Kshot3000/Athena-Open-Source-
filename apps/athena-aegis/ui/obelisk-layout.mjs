import { OBELISK_ID } from "./orb-graph.mjs";
import { clusterOrbRows } from "./orb-cluster.mjs";
import { orbHitTargets } from "./orb-hit.mjs";
import { buildOrbScene } from "./orb-scene.mjs";
import { orbSessionFilter } from "./orb-session.mjs";
import { orbStrandStyle } from "./orb-strand-style.mjs";
import { obeliskRingPlan, obeliskRingPoint, universePlan } from "./obelisk-rings.mjs";

const PROJECTION_Y = 0.86;

export function obeliskLayout(graph, session, { width, height, compact, universe = false, goddessPull = null }) {
  const filter = orbSessionFilter(session);
  const { selectedId, expandedIds, viewport } = session;
  // APP-FACE-6 slice 3: a goddess-orbs pull plan (owner summon or
  // under-discussion presentation, built by the caller) resolves
  // in the scene against the visible nodes; the layout carries
  // the resulting goddess stage to the map renderer. No plan is
  // today's behaviour exactly: goddess stays null.
  const view = buildOrbScene(graph, { filter, selectedId, goddessPull });
  const parents = new Map(graph.nodes.map(node => [node.id, node.parentId]));
  const budget = compact ? 16 : 96;
  const options = { filter, expandedIds, selectedId };
  const centre = { x: width / 2, y: height / 2 };
  const availableRadius = Math.max(1, Math.min(width / 2 - 36, (height / 2 - 36) / PROJECTION_Y));

  function layout(threshold) {
    const grouped = clusterOrbRows(graph, { ...options, threshold });
    const hiddenParents = new Set(grouped.clusters.filter(group => !group.expanded).flatMap(group => group.memberIds));
    const rows = grouped.rows.filter(row => {
      for (let parent = parents.get(row.memberIds?.[0] ?? row.id); parent; parent = parents.get(parent))
        if (hiddenParents.has(parent)) return false;
      return true;
    });
    // APP-FACE-8 remodel (Kyle, 2026-12-07): stage placement is
    // the ring plan, not the scene graph's constellation — every
    // working orb sits ON a tilted track beside her and orbits
    // along it; no strands radiate from her. The hub rests at the
    // track centre (it renders nothing on the stage; the pedestal
    // carries the A now). Positions here are the seats at angle 0;
    // the renderer travels them with stageNodePoint.
    const basePlan = obeliskRingPlan({
      width, height, scale: viewport.scale,
      ids: rows.filter(row => row.kind !== "obelisk").map(row => row.id),
    });
    const plan = universe ? universePlan(basePlan, viewport.scale) : basePlan;
    const nodes = rows.map(row => {
      if (row.kind === "obelisk") return { ...row, x: plan.centre.x, y: plan.centre.y };
      const seat = plan.seats.get(row.id);
      const point = obeliskRingPoint(plan, seat, 0);
      return { ...row, x: point.x, y: point.y, ringSeat: seat };
    });
    return { ...grouped, rows, nodes, rings: plan };
  }

  // Start with the shipped threshold for files. A roomy initial app
  // workspace can expose all its built-in surfaces at a glance.
  const fileScope = graph.nodes.some(node => node.kind === "file");
  const firstThreshold = !compact && !fileScope
    ? Math.max(8, Math.min(24, Math.floor(availableRadius * Math.PI / 35))) : 8;
  let grouped = layout(firstThreshold);
  const isCrowded = ({ nodes }) => nodes.length <= budget && orbHitTargets({
    mapNodes: nodes, // Already projected into stage pixels by obeliskRingPoint.
  }).some(target => target.crowded);
  if (grouped.nodes.length > budget || isCrowded(grouped))
    grouped = layout(Math.min(firstThreshold, 8));
  if (grouped.nodes.length > budget) grouped = layout(2);


  const visible = new Set(grouped.nodes.map(node => node.id));
  const strands = view.strands.filter(strand => visible.has(strand.from) && visible.has(strand.to));
  for (const node of grouped.nodes) {
    if (node.kind === "cluster" && visible.has(node.parentId)) {
      strands.push({ from: node.parentId, to: node.id, kind: "membership",
        ...orbStrandStyle(node.parentId === OBELISK_ID ? "anchor" : "dim") });
    }
  }
  return {
    centre, nodes: grouped.nodes, labels: view.labels, strands,
    rings: grouped.rings ?? null,
    inspector: view.inspector, rows: grouped.rows, clusters: grouped.clusters, visibleCount: view.listRows.length - 1,
    overBudget: grouped.nodes.length > budget,
    goddess: view.goddess,
  };
}

// The stage projection (APP-FACE-8 remodel): one node's rendered
// position at the field's current angle — its ring point when it
// carries a seat, its resting layout position otherwise (the hub).
// Buttons, the pointer hit test, and keyboard navigation all read
// positions through here so they can never disagree.
export function stageNodePoint(layout, node, angle, viewport = { tx: 0, ty: 0 }) {
  if (!layout || typeof layout !== "object")
    throw new TypeError("stage node point needs the layout object");
  if (!node || typeof node !== "object")
    throw new TypeError("stage node point needs a layout node");
  if (node.ringSeat && layout.rings) {
    const point = obeliskRingPoint(layout.rings, node.ringSeat, angle);
    return { ...node, x: point.x + viewport.tx, y: point.y + viewport.ty };
  }
  return { ...node, x: node.x + viewport.tx, y: node.y + viewport.ty };
}

export function projectObeliskNodes(nodes, centre, viewport, angle) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return nodes.map(node => {
    const x = node.x - centre.x;
    const y = node.y - centre.y;
    return {
      ...node,
      x: centre.x + viewport.tx + x * cos - y * sin,
      y: centre.y + viewport.ty + (x * sin + y * cos) * PROJECTION_Y,
    };
  });
}
