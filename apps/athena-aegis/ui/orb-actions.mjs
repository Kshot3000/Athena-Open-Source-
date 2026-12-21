// Athena Obelisk — gate-outcome cards (APP-ORB-1, step 5 of
// council/reviews/design_orb_files.md, pure-logic layer). No DOM: given
// a Files-planner plan (file-front-door.mjs) and, for a mutation, the
// tool proposal shown for it (tool-proposal.mjs), this module produces
// the ONE card state the Windows inspector and the Android bottom
// sheet both render — so both surfaces, and voice, yield the same gate
// result for the same request.
//
// Design rules pinned here (the design's review-card table):
// - Needs a target: keep the request and name the exact Choose control
//   to focus (file, folder, or — for a move — destination).
// - Read allowed: the card offers the run; no confirmation is invented
//   for an ordinary allowed read.
// - Write/move/delete proposed: the card shows the proposal exactly as
//   rendered (label, action, reasons), Cancel BEFORE the plain action
//   label, and nothing runs until that one plan is confirmed.
// - Plan or target changed: a proposal whose confirmation failed
//   because the call changed is an EXPIRED card — "Change expired"
//   with Review again; the stale approval authorises nothing.
// - Protected path: the Aegis card is exactly "Access denied." plus
//   Athena's follow line. The card carries no protected name, path, or
//   content — those never entered the graph and never enter the card.
// - Change completed: refresh only the affected authorized branches
//   (orbCompletionRefresh), computed from the admitted-item diff, and
//   a selection whose orb was removed (e.g. a revoked scope clearing
//   its branch) is cleared, never left pointing at a ghost.

import { diffOrbItems } from "./orb-results.mjs";
import { ORB_KIND_STYLES } from "./orb-palette.mjs";

export const AEGIS_DENIED_VERDICT = "Access denied.";
export const AEGIS_DENIED_LINE = "This path is protected. Choose another file to continue.";

const CONFIRM_LABELS = Object.freeze({
  "organize-move": "Move file",
  "organize-delete": "Delete file",
});

function needsTargetFocus(plan) {
  if (plan.intent === "organize-move") return "choose-destination";
  if (plan.intent === "list" || plan.intent === "find-name" || plan.intent === "find-content") {
    return "choose-folder";
  }
  return "choose-file";
}

// Card state for one planned request. `proposal` is the tool proposal
// rendered for a mutation step, when one exists; an "ask" plan with
// no proposal yet is a review card that cannot run.
export function orbActionCard(plan, proposal = null) {
  if (!plan || typeof plan !== "object") throw new TypeError("orb action card needs a plan");
  const base = { intent: plan.intent ?? null, origin: plan.origin ?? "text", canRun: false };

  if (plan.status === "needs-target") {
    return Object.freeze({
      ...base, state: "needs-target", focus: needsTargetFocus(plan),
      reasons: Object.freeze([...(plan.reasons ?? [])]), actions: Object.freeze([]),
    });
  }
  if (plan.decision === "deny" || plan.status === "denied") {
    return Object.freeze({
      ...base, state: "denied",
      aegisVerdict: AEGIS_DENIED_VERDICT, athenaLine: AEGIS_DENIED_LINE,
      showsProtectedDetails: false, actions: Object.freeze([]),
    });
  }
  if (plan.decision === "allow") {
    return Object.freeze({ ...base, state: "read-allowed", canRun: true, actions: Object.freeze(["run"]) });
  }
  if (plan.decision === "ask") {
    if (proposal?.confirmError && proposal.confirmError.includes("changed")) {
      return Object.freeze({
        ...base, state: "expired", label: "Change expired",
        actions: Object.freeze(["review-again"]),
      });
    }
    if (proposal?.status === "cancelled") {
      return Object.freeze({ ...base, state: "cancelled", actions: Object.freeze([]) });
    }
    if (proposal?.status === "denied") {
      return Object.freeze({
        ...base, state: "denied",
        aegisVerdict: AEGIS_DENIED_VERDICT, athenaLine: AEGIS_DENIED_LINE,
        showsProtectedDetails: false, actions: Object.freeze([]),
      });
    }
    // Own-property lookup (GROK-LOOKUP-AUDIT-1): a plain-object index
    // resolves "constructor"/"toString"/"__proto__" through
    // Object.prototype, so an inherited intent name would put function
    // source on the confirm button instead of the proposal's label.
    const confirmLabel = (typeof plan.intent === "string" && Object.hasOwn(CONFIRM_LABELS, plan.intent)
      ? CONFIRM_LABELS[plan.intent] : null) ?? proposal?.label ?? "Confirm";
    const shown = proposal
      ? { label: proposal.label, action: proposal.action, reasons: Object.freeze([...proposal.reasons]) }
      : { label: null, action: null, reasons: Object.freeze([...(plan.reasons ?? [])]) };
    return Object.freeze({
      ...base, state: "review", ...shown,
      confirmed: proposal?.status === "confirmed",
      canRun: proposal?.status === "confirmed",
      // Cancel always precedes the confirm action (design table).
      actions: Object.freeze(["cancel", "confirm"]),
      confirmLabel,
    });
  }
  throw new TypeError(`orb action card: unhandled plan state ${String(plan.status)}/${String(plan.decision)}`);
}

// After a completed change or a revoked scope: which branches the map
// must refresh, and whether the selection survived. Refresh scope is
// the added/changed orbs plus the parents of every added, changed, or
// removed orb (a removed orb's parent is read from the PREVIOUS item
// set, the only place it still exists) — never the whole map.
export function orbCompletionRefresh(prevItems = [], nextItems = [], selectedId = null) {
  const diff = diffOrbItems(prevItems, nextItems);
  const prevById = new Map(prevItems.map(item => [item.id, item]));
  const nextById = new Map(nextItems.map(item => [item.id, item]));
  const refresh = new Set([...diff.added, ...diff.changed]);
  for (const id of [...diff.added, ...diff.changed]) {
    const parent = nextById.get(id)?.parentId;
    if (parent) refresh.add(parent);
  }
  for (const id of diff.removed) {
    const parent = prevById.get(id)?.parentId;
    if (parent) refresh.add(parent);
  }
  const selectionRemoved = selectedId !== null && diff.removed.includes(selectedId);
  return Object.freeze({
    diff,
    refreshIds: Object.freeze([...refresh].sort()),
    selectionKept: selectedId === null ? null : !selectionRemoved,
    clearedSelection: selectionRemoved ? selectedId : null,
  });
}

// orbOrreryCompletionRefresh below: the presence's ONE post-change
// refresh decision (APP-ORB-4), orbCompletionRefresh's selection
// discipline applied to two orrery plans instead of two item sets.
// The presence has no branches and no parents, so there is nothing
// to refresh upward: the parts that must be drawn fresh are exactly
// the parts that were not there before (added). There is likewise
// no "changed" part — an orbiter's position travels every frame
// under orb-stage, so a surviving part is simply kept, never
// refreshed. A part that vanished (a completed delete, or a scope
// revoked so the node is now denied and the plan omits it by
// construction) needs no drawing at all; it is listed under
// `removed` so the renderer can drop it, and a selection naming it
// is cleared, never left pointing at a ghost — the same rule the
// map's refresh applies. A selection naming no part of either plan
// is a caller bug and throws, as in the other orrery folds.
// Duplicate ids, a core-orbiter collision, unknown kinds, forged
// non-kind labels and malformed plans throw: a refresh that guessed
// at the plan would resurrect or drop the wrong orb.

function cleanOrreryPart(part, index, field, seen) {
  if (!part || typeof part !== "object") throw new TypeError(`orb orrery refresh ${field} ${index} is not an object`);
  if (typeof part.id !== "string" || !part.id.trim()) throw new TypeError(`orb orrery refresh ${field} ${index} has no usable id`);
  if (typeof part.kind !== "string" || !Object.hasOwn(ORB_KIND_STYLES, part.kind))
    throw new TypeError(`orb orrery refresh ${field} ${part.id} has unknown kind ${String(part.kind)}`);
  if (part.label !== ORB_KIND_STYLES[part.kind].label)
    throw new TypeError(`orb orrery refresh ${field} ${part.id} label is not its kind label`);
  if (seen.has(part.id)) throw new TypeError(`orb orrery refresh ${field} ${part.id} is duplicated`);
  seen.add(part.id);
  return part.id;
}

function cleanOrreryPartIds(orrery, field) {
  if (!orrery || typeof orrery !== "object" || Array.isArray(orrery))
    throw new TypeError(`orb orrery refresh needs the ${field} orrery plan`);
  if (!Array.isArray(orrery.orbs)) throw new TypeError(`orb orrery refresh needs the ${field} plan's orbs array`);
  if (orrery.core !== null && (typeof orrery.core !== "object" || Array.isArray(orrery.core)))
    throw new TypeError(`orb orrery refresh needs the ${field} orrery core to be an object or null`);
  const seen = new Set();
  if (orrery.core !== null) cleanOrreryPart(orrery.core, 0, `${field} core`, seen);
  orrery.orbs.forEach((orb, index) => cleanOrreryPart(orb, index, `${field} orbiter`, seen));
  return seen;
}

// After a completed change or a revoked scope, diff the presence:
// which parts appeared (refreshIds), which vanished (removed), and
// whether the selection survived. Returns a frozen object; inputs
// are never mutated.
export function orbOrreryCompletionRefresh(prevOrrery, nextOrrery, selectedId = null) {
  const prevIds = cleanOrreryPartIds(prevOrrery, "previous");
  const nextIds = cleanOrreryPartIds(nextOrrery, "next");
  if (selectedId !== null && (typeof selectedId !== "string" || !selectedId.trim()))
    throw new TypeError("orb orrery refresh selected id must be a usable string or null");
  if (selectedId !== null && !prevIds.has(selectedId) && !nextIds.has(selectedId))
    throw new TypeError(`orb orrery refresh selection ${selectedId} names no part of either plan`);
  const added = Object.freeze([...nextIds].filter(id => !prevIds.has(id)).sort());
  const removed = Object.freeze([...prevIds].filter(id => !nextIds.has(id)).sort());
  const selectionRemoved = selectedId !== null && removed.includes(selectedId);
  return Object.freeze({
    added,
    removed,
    refreshIds: added,
    selectionKept: selectedId === null ? null : !selectionRemoved,
    clearedSelection: selectionRemoved ? selectedId : null,
  });
}
