// Athena Obelisk — outcome announcements (APP-ORB-1, step 11 of
// council/reviews/design_orb_files.md, pure-logic layer). No DOM:
// given a request outcome, this module produces the ONE announcement
// text both platforms hand to their live region — so Windows and
// Android speak the same result, once, in the same words.
//
// Design rules pinned here:
// - Accessibility: "a single announcement per request outcome" —
//   one outcome yields exactly one announcement text, and the
//   announcer suppresses a repeat of the outcome it just announced
//   (a re-render of the same card is not a new outcome). A different
//   outcome always announces, and an outcome that recurs after a
//   different one announces again.
// - The announcement vocabulary is the gate's own: the card states
//   orb-actions.mjs renders (needs-target, read-allowed, review,
//   expired, cancelled, denied) plus a completed change and an
//   inspection. Unknown outcomes throw — a silent live region is
//   worse than a loud bug.
// - A denial announces ONLY the Aegis verdict and Athena's follow
//   line (the same constants the card renders). A protected name,
//   path, or content never enters an announcement, even if the
//   caller passes one — those never entered the graph, the card,
//   or speech.
// - Names ARE announced for admitted items (selection, allowed
//   reads, completed changes): those names passed the scope checks
//   and are already visible on the map and in the List.
//
// The orrery presence (APP-ORB-4) gets its announcements through
// orbOrreryAnnouncement below. The orrery plan (orb-orrery) carries
// NO names at all — the core and every orbiter carry only their
// palette kind label, and a denied node is omitted by construction
// — so an orrery announcement speaks kind labels only and there is
// nothing a live region could leak: the never-name rule for the
// presence is structural, not a filter. Selection wins over focus,
// exactly as in orb-labels' orrery fold, and a part whose label is
// not its palette kind label throws — a name-carrying plan fails
// loudly at the announcement boundary instead of leaking quietly.

import { AEGIS_DENIED_VERDICT, AEGIS_DENIED_LINE } from "./orb-actions.mjs";
import { ORB_KIND_STYLES } from "./orb-palette.mjs";

export const ORB_OUTCOMES = Object.freeze([
  "inspected", "needs-target", "read-allowed", "review",
  "expired", "cancelled", "denied", "completed",
]);

const TARGET_ANNOUNCEMENTS = Object.freeze({
  "choose-file": "Choose a file to continue.",
  "choose-folder": "Choose a folder to continue.",
  "choose-destination": "Choose a destination to continue.",
});

function requireName(outcome) {
  if (typeof outcome.name !== "string" || outcome.name.length === 0) {
    throw new TypeError(`orb announcement: ${outcome.type} needs an item name`);
  }
  return outcome.name;
}

// The single announcement text for one outcome. Pure: the same
// outcome always yields the same frozen { key, text } — the key is
// what the announcer deduplicates on.
export function orbAnnouncement(outcome) {
  if (!outcome || typeof outcome !== "object") {
    throw new TypeError("orb announcement needs an outcome");
  }
  let text;
  switch (outcome.type) {
    case "inspected": {
      const name = requireName(outcome);
      text = outcome.kind ? `${name}, ${outcome.kind}, selected.` : `${name} selected.`;
      break;
    }
    case "needs-target": {
      // Own-property lookup (GROK-LOOKUP-AUDIT-1): "toString" and the
      // other Object.prototype names are unknown foci, not announcements.
      text = typeof outcome.focus === "string" && Object.hasOwn(TARGET_ANNOUNCEMENTS, outcome.focus)
        ? TARGET_ANNOUNCEMENTS[outcome.focus] : null;
      if (text === null) {
        throw new TypeError(`orb announcement: unknown target focus ${String(outcome.focus)}`);
      }
      break;
    }
    case "read-allowed":
      text = `Read allowed: ${requireName(outcome)}.`;
      break;
    case "review": {
      const label = typeof outcome.confirmLabel === "string" && outcome.confirmLabel.length > 0
        ? outcome.confirmLabel
        : "Confirm";
      text = `Review required. Cancel, or choose ${label}.`;
      break;
    }
    case "expired":
      text = "Change expired. Review again.";
      break;
    case "cancelled":
      text = "Cancelled. Nothing was changed.";
      break;
    case "denied":
      // Constants only — caller-supplied names/paths are ignored by
      // construction, so a protected target can never be announced.
      text = `${AEGIS_DENIED_VERDICT} ${AEGIS_DENIED_LINE}`;
      break;
    case "completed":
      text = outcome.name
        ? `Change completed: ${requireName(outcome)}.`
        : "Change completed.";
      break;
    default:
      throw new TypeError(`orb announcement: unknown outcome ${String(outcome.type)}`);
  }
  const key = `${outcome.type}:${text}`;
  return Object.freeze({ key, text });
}

function cleanOrreryPart(part, index, field, seen) {
  if (!part || typeof part !== "object") throw new TypeError(`orb orrery announcement ${field} ${index} is not an object`);
  if (typeof part.id !== "string" || !part.id.trim()) throw new TypeError(`orb orrery announcement ${field} ${index} has no usable id`);
  if (typeof part.kind !== "string" || !Object.hasOwn(ORB_KIND_STYLES, part.kind))
    throw new TypeError(`orb orrery announcement ${field} ${part.id} has unknown kind ${String(part.kind)}`);
  if (part.label !== ORB_KIND_STYLES[part.kind].label)
    throw new TypeError(`orb orrery announcement ${field} ${part.id} label is not its kind label`);
  if (seen.has(part.id)) throw new TypeError(`orb orrery announcement ${field} ${part.id} is duplicated`);
  seen.add(part.id);
  return part;
}

function cleanOrreryRef(id, partsById, field) {
  if (id === null || id === undefined) return null;
  if (typeof id !== "string" || !partsById.has(id))
    throw new TypeError(`orb orrery announcement ${field} names unknown orbiter ${String(id)}`);
  return partsById.get(id);
}

// The single announcement for one orrery selection/focus outcome:
// { key, text } frozen, or null when neither a selection nor a
// focus is in effect (a resting presence announces nothing). The
// text is the part's palette kind label plus the outcome word —
// "File selected." / "Folder focused." — and the key is what a
// caller deduplicates on, like orbAnnouncement's. Selection wins
// over focus when both name a part. Unknown selected/focused ids,
// duplicate orbiter ids, a core id colliding with an orbiter, and
// forged (non-kind) labels throw.
export function orbOrreryAnnouncement(orrery, { selectedId = null, focusedId = null } = {}) {
  if (!orrery || typeof orrery !== "object" || Array.isArray(orrery))
    throw new TypeError("orb orrery announcement needs an orrery plan");
  if (!Array.isArray(orrery.orbs)) throw new TypeError("orb orrery announcement needs the plan's orbs array");
  if (orrery.core !== null && (typeof orrery.core !== "object" || Array.isArray(orrery.core)))
    throw new TypeError("orb orrery announcement needs the orrery core to be an object or null");
  const seen = new Set();
  const parts = [];
  if (orrery.core !== null) parts.push(cleanOrreryPart(orrery.core, 0, "core", seen));
  orrery.orbs.forEach((orb, index) => parts.push(cleanOrreryPart(orb, index, "orbiter", seen)));
  const partsById = new Map(parts.map(part => [part.id, part]));
  const selected = cleanOrreryRef(selectedId, partsById, "selectedId");
  const focused = cleanOrreryRef(focusedId, partsById, "focusedId");
  const part = selected ?? focused;
  if (part === null) return null;
  const outcome = selected ? "selected" : "focused";
  const text = `${part.label} ${outcome}.`;
  return Object.freeze({ key: `orrery:${part.id}:${outcome}`, text });
}

// Stateful shell over orbAnnouncement: announce(outcome) returns the
// text the live region should speak, or null when this exact outcome
// was the last one announced (one announcement per outcome, however
// many times the surface re-renders it). reset() clears the memory
// for a new session.
export function createOrbAnnouncer() {
  let lastKey = null;
  return Object.freeze({
    announce(outcome) {
      const { key, text } = orbAnnouncement(outcome);
      if (key === lastKey) return null;
      lastKey = key;
      return text;
    },
    reset() {
      lastKey = null;
    },
  });
}
