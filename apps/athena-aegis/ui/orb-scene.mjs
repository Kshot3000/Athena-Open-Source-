// Athena Obelisk — constellation scene composition (APP-ORB-3,
// step 10, pure-logic layer). No DOM, no canvas, no clock: this
// module assembles the ONE frame plan both platform renderers
// consume, by composing the decisions the earlier steps already
// made — it invents no decision of its own.
//
// Composition order is fixed, and each stage is the module that
// owns that decision:
//   1. orb-view    buildOrbView: visible set, ring layout, viewport,
//                  List rows and the inspector (Map/List parity).
//   2. orb-rotate  orbRotationAngle advances the angle under the
//                  stage's motion rules; orbRotatedNodes turns the
//                  view's map nodes about the obelisk's screen
//                  position, so the anchor never moves and a held
//                  or static stage reproduces the view bit-for-bit.
//   3. orb-links   strands over the VISIBLE nodes, lit by the
//                  selection; each strand is then given its rotated
//                  endpoint coordinates so a renderer never has to
//                  re-derive geometry, and orb-strand-style gives
//                  it its mode's stroke (opacity + width) so no
//                  renderer invents its own line weights either.
//   4. orb-labels  label modes over the rotated nodes: search
//                  matches are the visible nodes whose name carries
//                  the query (the same rule visibleOrbIds searches
//                  by), lit ids are the endpoints of lit strands.
//   5. orb-paint   the back-to-front paint list over strands, orbs
//                  and labels.
//   6. orb-hit     48 dp hit targets over the ROTATED positions —
//                  a tap lands on the orb the user sees, not on
//                  where the unrotated layout put it.
//   7. orb-filter  the category chips over the FULL graph node
//                  set — counts describe the graph, never the
//                  filtered visible set, so the filter list a
//                  renderer paints from the scene cannot shrink
//                  or lie while a filter is active.
//   8. orb-orrery  the resting presence plan (APP-ORB-4): the
//                  visible nodes on elliptical orbit tracks about
//                  the same anchor, over the pedestal descriptor.
//                  It travels on THIS frame's already-advanced
//                  angle (elapsedMs 0 — never a second advance),
//                  so orrery.angle === scene.angle on every frame
//                  and the presence can never drift from the map.
//   9. goddess-orbs the goddess pull stage (APP-FACE-6 slice 2):
//                  a pull plan from goddess-orbs.mjs, resolved
//                  against the VISIBLE nodes only. A pull for an
//                  orb that is not visible in this frame resolves
//                  to no goddess stage at all — the id is never
//                  carried into the scene where it could leak,
//                  exactly like an invisible selection. A denied
//                  pull surfaces as a blocked stage carrying the
//                  orb's KIND only, never a label. Refusals that
//                  move nothing (not-under-discussion, mutation
//                  asks) are conversation-layer outcomes, not
//                  scene states, and resolve to no stage either.
//
// Pinned rules:
// - List rows and the inspector pass through from the view plan
//   untouched: rotation is a Map-skin motion, and Map/List parity
//   means the List never turns.
// - A selection or focus that names no VISIBLE node lights and
//   labels nothing in the scene, exactly as the view nulls an
//   invisible selection's inspector — it is never an error, and
//   the id is never carried into the scene where it could leak.
//   A focus id that is not a string at all throws, as does any
//   malformed input the composed modules reject.
// - With no stage handed in the map is held: the caller's angle
//   passes through (normalised) and nothing advances — a renderer
//   that has not wired the stage yet gets a still, correct map,
//   never a spinning one.
// - The scene is frozen end to end and the inputs are never
//   mutated; the same graph + state in gives the same scene out,
//   on every platform.

import { OBELISK_ID } from "./orb-graph.mjs";
import { buildOrbView } from "./orb-view.mjs";
import { orbRotationAngle, orbRotatedNodes } from "./orb-rotate.mjs";
import { orbLinks } from "./orb-links.mjs";
import { orbStrandStyles } from "./orb-strand-style.mjs";
import { orbLabels } from "./orb-labels.mjs";
import { orbPaintOrder } from "./orb-paint.mjs";
import { orbHitTargets } from "./orb-hit.mjs";
import { orbFilterChips } from "./orb-filter.mjs";
import { orbOrreryState } from "./orb-orrery.mjs";
import { GODDESS_ORB_STATES, goddessOrbPresenceActivity } from "./goddess-orbs.mjs";

const HELD_STAGE = Object.freeze({ mapAnimated: false, staticLayout: false });

// The full scene plan for one frame. `graph` is buildOrbGraph's (or
// orb-results') output; `stage` is orb-stage's state (omit to hold
// the map); `angle`/`elapsedMs` feed orb-rotate; width/height are
// the stage size handed to the view's viewport fit.
// Resolve a goddess-orbs pull plan against the visible nodes.
// Returns the scene's goddess stage, or null when the plan moves
// nothing in this frame (no plan, a refusal that is not a block,
// or a target that is not visible — its id is never carried in).
function goddessStage(goddessPull, byId) {
  if (goddessPull === null) return null;
  if (typeof goddessPull !== "object"
    || typeof goddessPull.pull !== "boolean"
    || typeof goddessPull.orbId !== "string" || !goddessPull.orbId
    || !GODDESS_ORB_STATES.includes(goddessPull.state))
    throw new TypeError("orb scene goddessPull must be a goddess-orbs pull plan or null");
  if (!byId.has(goddessPull.orbId)) return null;
  if (goddessPull.pull)
    return Object.freeze({
      orbId: goddessPull.orbId, state: goddessPull.state,
      dock: goddessPull.dock ?? null, label: goddessPull.label ?? null,
      presence: goddessOrbPresenceActivity(goddessPull.state),
    });
  if (goddessPull.state === "blocked")
    return Object.freeze({
      orbId: goddessPull.orbId, state: "blocked",
      dock: null, kind: goddessPull.kind ?? null, label: null,
      presence: goddessOrbPresenceActivity("blocked"),
    });
  return null;
}

export function buildOrbScene(graph, {
  filter = {}, selectedId = null, focusedId = null,
  stage = null, angle = 0, elapsedMs = 0,
  width = 0, height = 0, radiusStep = 120,
  goddessPull = null,
} = {}) {
  if (focusedId !== null && typeof focusedId !== "string")
    throw new TypeError(`orb scene focusedId must be a string or null, got ${String(focusedId)}`);
  const view = buildOrbView(graph, { filter, selectedId, width, height, radiusStep });
  const nextAngle = orbRotationAngle({ angle, elapsedMs, stage: stage ?? HELD_STAGE });
  const anchor = view.mapNodes.find(node => node.id === OBELISK_ID);
  const centre = anchor ? { x: anchor.x, y: anchor.y } : { x: view.viewport.tx, y: view.viewport.ty };
  const rotated = orbRotatedNodes(view, { angle: nextAngle, centre });
  const byId = new Map(rotated.map(node => [node.id, node]));
  const visibleSelected = selectedId !== null && byId.has(selectedId) ? selectedId : null;
  const visibleFocused = focusedId !== null && byId.has(focusedId) ? focusedId : null;

  const strands = orbStrandStyles(orbLinks(rotated, view.mapLinks, { selectedId: visibleSelected })
    .map(strand => Object.freeze({
      ...strand,
      x1: byId.get(strand.from).x, y1: byId.get(strand.from).y,
      x2: byId.get(strand.to).x, y2: byId.get(strand.to).y,
    })));

  const needle = String(filter?.query ?? "").trim().toLowerCase();
  const matchIds = needle ? rotated.filter(node => node.name.toLowerCase().includes(needle)).map(node => node.id) : [];
  const litIds = [...new Set(strands.filter(strand => strand.mode === "lit").flatMap(strand => [strand.from, strand.to]))];
  const labels = orbLabels(rotated, { selectedId: visibleSelected, focusedId: visibleFocused, matchIds, litIds });

  const goddess = goddessStage(goddessPull, byId);
  const orbs = Object.freeze(rotated.map(node => Object.freeze({
    ...node, focused: node.id === visibleFocused,
    goddessState: goddess && goddess.orbId === node.id ? goddess.state : null,
    docked: Boolean(goddess && goddess.orbId === node.id && goddess.state === "docked"),
  })));
  const paint = orbPaintOrder(strands, orbs, labels);
  const hitTargets = orbHitTargets({ mapNodes: rotated });
  const orrery = orbOrreryState({
    nodes: rotated, stage: stage ?? HELD_STAGE,
    angle: nextAngle, elapsedMs: 0, centre,
  });

  return Object.freeze({
    angle: nextAngle,
    nodes: orbs,
    strands: Object.freeze(strands),
    labels,
    paint,
    hitTargets,
    orrery,
    goddess,
    chips: orbFilterChips(graph.nodes),
    listRows: view.listRows,
    inspector: view.inspector,
    viewport: view.viewport,
  });
}
