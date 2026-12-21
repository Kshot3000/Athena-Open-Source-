// Athena Obelisk — focus order and accessible names (APP-ORB-1,
// step 12 of council/reviews/design_orb_files.md, pure-logic layer).
// No DOM: given the view plan from orb-view.mjs, this module produces
// the ONE tab/focus sequence and the ONE accessible name for every
// stop, so Windows and Android move focus in the same order and a
// screen reader names every orb the same way on both platforms.
//
// Design rules pinned here:
// - "Give search and the Map / List switch a stable tab order": the
//   chrome stops always come first, always in the same order —
//   search, the kind-filter row (one stop per kind actually present,
//   in the graph's kind order), then the Map / List switch — before
//   any orb, however the results change underneath.
// - "Keep every visible action available in List, with focus order,
//   useful accessible names": orb stops follow the List order exactly
//   (the shared row list both views render), and the selected orb's
//   inspector actions follow the orbs, in the inspector's own action
//   order. Nothing focusable exists in Map that is not in this list.
// - Accessible names carry text, not colour: name + kind, the status
//   when the graph knows one, and "selected" for the selection — the
//   same facts the label chip and outline show visually.
// - Movement clamps at the ends instead of wrapping (the List-walk
//   rule from orb-view), and an unknown current stop starts from the
//   first (forward) or last (back) stop.
//
// The orrery presence (APP-ORB-4) gets its focus order through
// orbOrreryFocusOrder below. The orrery plan (orb-orrery) carries
// NO names at all — the core and every orbiter carry only their
// palette kind label, and a denied node is omitted by construction
// — so an orrery stop's accessible name is its kind label only and
// there is nothing focus could leak: the never-name rule for the
// presence is structural, not a filter. A part whose label is not
// its palette kind label throws, exactly as in orb-labels' and
// orb-announce's orrery folds, and movement reuses moveOrbFocus.

import { OBELISK_ID, ORB_KINDS } from "./orb-graph.mjs";
import { ORB_KIND_STYLES } from "./orb-palette.mjs";

export const ORB_FOCUS_ZONES = Object.freeze(["search", "filter", "view-switch", "orb", "inspector"]);

const KIND_PLURALS = Object.freeze({ file: "files", folder: "folders", system: "systems" });

const ACTION_LABELS = Object.freeze({ open: "Open", summarize: "Summarize", fit: "Fit" });

// The accessible name for one orb stop. Accepts a view row/node
// ({ id, kind, name, status, selected }); the obelisk names its one
// action (Fit the current scope) because that is what pressing it
// does, per the design's orb table.
export function orbAccessibleName(row) {
  if (!row || typeof row !== "object" || typeof row.name !== "string" || row.name.length === 0) {
    throw new TypeError("orb focus: a stop needs an item name");
  }
  if (row.id === OBELISK_ID) return `${row.name}, fit current scope`;
  if (!ORB_KINDS.includes(row.kind)) {
    throw new TypeError(`orb focus: unknown orb kind ${String(row.kind)}`);
  }
  let label = `${row.name}, ${row.kind}`;
  if (typeof row.status === "string" && row.status.length > 0) label += `, ${row.status}`;
  if (row.selected === true) label += ", selected";
  return label;
}

function stop(zone, id, label) {
  return Object.freeze({ zone, id, label });
}

// The full focus sequence for one frame of the view plan. Pure and
// deterministic: the same plan always yields the same frozen stops.
export function orbFocusOrder(view) {
  if (!view || typeof view !== "object" || !Array.isArray(view.listRows)) {
    throw new TypeError("orb focus: a view plan with listRows is required");
  }
  const stops = [stop("search", "search", "Search files and systems")];
  const present = new Set(view.listRows.filter(row => row.id !== OBELISK_ID).map(row => row.kind));
  for (const kind of ORB_KINDS) {
    if (present.has(kind)) stops.push(stop("filter", `filter:${kind}`, `Filter: show ${KIND_PLURALS[kind]} only`));
  }
  stops.push(stop("view-switch", "view-switch", "Switch between Map and List"));
  for (const row of view.listRows) stops.push(stop("orb", row.id, orbAccessibleName(row)));
  if (view.inspector) {
    for (const action of view.inspector.actions) {
      // Own-property lookup (GROK-LOOKUP-AUDIT-1): an inherited name
      // such as "constructor" must be unknown, not a Function label.
      const label = typeof action === "string" && Object.hasOwn(ACTION_LABELS, action)
        ? ACTION_LABELS[action] : undefined;
      if (label === undefined) {
        throw new TypeError(`orb focus: unknown inspector action ${String(action)}`);
      }
      stops.push(stop("inspector", `inspector:${action}`, `${label} ${view.inspector.name}`));
    }
  }
  return Object.freeze(stops);
}

function cleanOrreryPart(part, index, field, seen) {
  if (!part || typeof part !== "object") throw new TypeError(`orb orrery focus ${field} ${index} is not an object`);
  if (typeof part.id !== "string" || !part.id.trim()) throw new TypeError(`orb orrery focus ${field} ${index} has no usable id`);
  if (typeof part.kind !== "string" || !Object.hasOwn(ORB_KIND_STYLES, part.kind))
    throw new TypeError(`orb orrery focus ${field} ${part.id} has unknown kind ${String(part.kind)}`);
  if (part.label !== ORB_KIND_STYLES[part.kind].label)
    throw new TypeError(`orb orrery focus ${field} ${part.id} label is not its kind label`);
  if (seen.has(part.id)) throw new TypeError(`orb orrery focus ${field} ${part.id} is duplicated`);
  seen.add(part.id);
  return part;
}

// The focus order for one orrery frame (orb-orrery's plan): the
// core first (when the plan has one), then every orbiter in plan
// order — the same core-first order the labels and paint folds
// render. Each stop is { zone: "orb", id, label } frozen, so
// moveOrbFocus walks it unchanged; the label is the part's palette
// kind label, plus ", selected" for the selected part (the same
// selection-as-text rule as orbAccessibleName). An unknown
// selectedId, duplicate orbiter ids, a core id colliding with an
// orbiter, and forged (non-kind) labels throw.
export function orbOrreryFocusOrder(orrery, { selectedId = null } = {}) {
  if (!orrery || typeof orrery !== "object" || Array.isArray(orrery))
    throw new TypeError("orb orrery focus needs an orrery plan");
  if (!Array.isArray(orrery.orbs)) throw new TypeError("orb orrery focus needs the plan's orbs array");
  if (orrery.core !== null && (typeof orrery.core !== "object" || Array.isArray(orrery.core)))
    throw new TypeError("orb orrery focus needs the orrery core to be an object or null");
  const seen = new Set();
  const parts = [];
  if (orrery.core !== null) parts.push(cleanOrreryPart(orrery.core, 0, "core", seen));
  orrery.orbs.forEach((orb, index) => parts.push(cleanOrreryPart(orb, index, "orbiter", seen)));
  if (selectedId !== null && selectedId !== undefined && !seen.has(selectedId))
    throw new TypeError(`orb orrery focus selectedId names unknown orbiter ${String(selectedId)}`);
  return Object.freeze(parts.map(part => stop("orb", part.id,
    part.id === selectedId ? `${part.label}, selected` : part.label)));
}

// Move within a focus sequence: step is +1/-1 (any non-zero integer
// walks that far, clamped at the ends — focus never wraps). An
// unknown or null current id starts from the first stop (forward)
// or the last stop (back); an empty sequence yields null.
export function moveOrbFocus(stops, currentId, step) {
  if (!Array.isArray(stops)) throw new TypeError("orb focus: stops must be a list");
  if (!stops.length) return null;
  const delta = Math.trunc(Number(step)) || 0;
  const index = stops.findIndex(s => s.id === currentId);
  if (delta === 0) return index === -1 ? stops[0].id : stops[index].id;
  if (index === -1) return delta > 0 ? stops[0].id : stops[stops.length - 1].id;
  const next = Math.min(stops.length - 1, Math.max(0, index + delta));
  return stops[next].id;
}
