// Athena Obelisk — dismissal priority (APP-ORB-1, step 9 of
// council/reviews/design_orb_files.md, pure-logic layer). No DOM:
// given which surfaces are currently open over the map, this module
// produces the ONE dismissal decision both platforms render — so
// Windows Escape and Android Back unwind the same stack, in the
// same order, and never lose the user's place on the graph.
//
// Design rules pinned here:
// - Windows: "Escape to dismiss the inspector or return focus to
//   the map" — one press dismisses the topmost surface only; with
//   nothing open, Escape returns focus to the map.
// - Android: "Back closes the active sheet first and preserves the
//   graph position" — the inspector is a bottom sheet there, and
//   dismissing it (or the inspector on Windows) never moves the
//   graph: position, zoom, and selection are the session's business
//   (orb-session.mjs), not the dismissal's.
// - An expanded sheet (full summary / change review) collapses back
//   to the inspector sheet before the sheet itself closes: one
//   press, one layer.
// - A change-review card is a decision surface, not a dismissal
//   target: Escape/Back must never silently drop a pending plan —
//   the review stays until the user picks Cancel or the action, so
//   dismissal reports it as the blocker and closes nothing.
// - The reading view (a summary surface) closes before the
//   inspector it was opened from.
// - Search focus yields before any surface closes: Escape first
//   returns focus to the map without touching the query or any
//   open surface.
//
// The orrery presence (APP-ORB-4) gets its dismissal through
// orbOrreryDismissal below: the decision is orbDismissal unchanged
// over the caller's surfaces, and the one thing the presence adds
// is resolving "return focus to the map" to a concrete part — in
// orrery form the map's resting focus is the core (the obelisk the
// tracks surround), so focusOrbId names the core part, or null
// when the plan has no core. Focus that belongs to a surface
// (inspector, review) stays surface-owned and names no orb. The
// orrery plan omits denied orbs by construction, so no part the
// decision can name is ever a denied orb.

export const ORB_SHEETS = Object.freeze(["inspector"]);

export function orbDismissal({
  reviewOpen = false, readingOpen = false, sheet = null, sheetExpanded = false, searchFocused = false,
} = {}) {
  if (sheet !== null && !ORB_SHEETS.includes(sheet)) {
    throw new TypeError(`orb dismissal: unknown sheet ${String(sheet)}`);
  }
  if (reviewOpen === true) {
    // A pending plan is never dismissed by Escape/Back: the user
    // decides it with Cancel or the action label (orb-actions.mjs).
    return Object.freeze({
      action: "blocked-by-review", closes: null, focusTo: "review", preservesGraph: true,
    });
  }
  if (searchFocused === true) {
    return Object.freeze({
      action: "release-search", closes: null, focusTo: "map", preservesGraph: true,
    });
  }
  if (readingOpen === true) {
    return Object.freeze({
      action: "close-reading", closes: "reading", focusTo: sheet ? "inspector" : "map", preservesGraph: true,
    });
  }
  if (sheet && sheetExpanded === true) {
    return Object.freeze({
      action: "collapse-sheet", closes: null, focusTo: "inspector", preservesGraph: true,
    });
  }
  if (sheet) {
    return Object.freeze({
      action: "close-sheet", closes: "inspector", focusTo: "map", preservesGraph: true,
    });
  }
  return Object.freeze({
    action: "focus-map", closes: null, focusTo: "map", preservesGraph: true,
  });
}

function cleanOrreryPart(part, index, field, seen) {
  if (!part || typeof part !== "object") throw new TypeError(`orb orrery dismissal ${field} ${index} is not an object`);
  if (typeof part.id !== "string" || !part.id.trim()) throw new TypeError(`orb orrery dismissal ${field} ${index} has no usable id`);
  if (seen.has(part.id)) throw new TypeError(`orb orrery dismissal ${field} ${part.id} is duplicated`);
  seen.add(part.id);
  return part;
}

// The dismissal decision for one orrery frame (orb-orrery's plan):
// orbDismissal over the caller's surfaces, plus focusOrbId — the
// core part's id when the decision returns focus to the map, null
// when focus stays with a surface (inspector/review) or the plan
// has no core. Duplicate orbiter ids, a core id colliding with an
// orbiter, and malformed plans throw; an unknown sheet throws via
// orbDismissal unchanged.
export function orbOrreryDismissal(orrery, surfaces = {}) {
  if (!orrery || typeof orrery !== "object" || Array.isArray(orrery))
    throw new TypeError("orb orrery dismissal needs an orrery plan");
  if (!Array.isArray(orrery.orbs)) throw new TypeError("orb orrery dismissal needs the plan's orbs array");
  if (orrery.core !== null && (typeof orrery.core !== "object" || Array.isArray(orrery.core)))
    throw new TypeError("orb orrery dismissal needs the orrery core to be an object or null");
  const seen = new Set();
  let core = null;
  if (orrery.core !== null) core = cleanOrreryPart(orrery.core, 0, "core", seen);
  orrery.orbs.forEach((orb, index) => cleanOrreryPart(orb, index, "orbiter", seen));
  const decision = orbDismissal(surfaces);
  return Object.freeze({
    ...decision,
    focusOrbId: decision.focusTo === "map" ? (core ? core.id : null) : null,
  });
}
