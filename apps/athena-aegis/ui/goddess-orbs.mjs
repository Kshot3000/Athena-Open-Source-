// Goddess-works-the-orbs decision layer — APP-FACE-6 slice 1
// (pure logic). No DOM, no gesture engine, no file access: given
// the admitted orb list the harness computed, who asked for an
// orb, and the Aegis verdicts, this module decides the ONE pull
// plan both platforms follow. The rules pinned here, from the
// board:
//
// - THE ORBS ARE REAL WORKING OBJECTS, NEVER DECORATION. An orb
//   exists only because the caller's admitted list contains it
//   (chats/sessions, files, folders, models, skills, tools,
//   notes, memories from the session). A pull for an id that is
//   not in the admitted list is refused — she never presents an
//   orb with invented contents.
// - TWO WAYS AN ORB MOVES, AND ONLY TWO. The owner summons one
//   (tap or voice: "Athena, bring up the file we were editing"),
//   or the goddess presents one herself — and self-presentation
//   is allowed only when that orb is the thing under discussion
//   (the caller passes underDiscussion for that exact orb).
//   Ambient self-presentation as decoration is refused.
// - AEGIS GOVERNS EVERY ORB EXACTLY AS TODAY. A denied orb may
//   be named by KIND only: the plan carries its kind and no
//   label, path or content — protected names never enter the
//   graph, the labels, speech, or this plan. Pulling a denied
//   orb is refused, not worked around.
// - PULLING IS NOT MUTATING. This layer plans presentation only:
//   seat -> dock -> seat. A request to move, write or delete
//   the object behind an orb is never planned here — it comes
//   back as a fingerprint-confirmed ask (APP-FILES-1), and
//   nothing in a pull plan authorises it.
// - ONE CHOREOGRAPHY. Each working orb sits on a base ring and
//   orbits her; a pulled orb leaves its ring seat for the dock
//   below her hand, and cancel/dismiss returns it to the EXACT
//   seat it left. If the orb vanished while docked (scope
//   revoked, chat closed), the return clears the dock — never a
//   ghost orb pointing at nothing.
// - The state machine feeds the goddess presence layer
//   (goddess-presence.mjs): reaching/returning present as
//   "thinking" (she is acting), a denied pull presents as
//   "blocked", every other state presents as "idle".
// - Malformed input throws: a pull plan that guesses would
//   misstate what she is holding and why.

export const GODDESS_ORB_KINDS = Object.freeze([
  "chat", "file", "folder", "model", "skill", "tool", "note", "memory",
]);

export const GODDESS_ORB_STATES = Object.freeze([
  "seated", "reaching", "docked", "returning", "blocked",
]);

export const GODDESS_ORB_EVENTS = Object.freeze([
  "pull_start", "pull_arrived", "owner_cancel", "owner_dismiss",
  "return_done", "pull_denied", "orb_vanished",
]);

const TRANSITIONS = Object.freeze({
  seated: Object.freeze({ pull_start: "reaching", pull_denied: "blocked" }),
  reaching: Object.freeze({
    pull_arrived: "docked", owner_cancel: "returning",
    pull_denied: "blocked", orb_vanished: "seated",
  }),
  docked: Object.freeze({
    owner_cancel: "returning", owner_dismiss: "returning",
    orb_vanished: "seated",
  }),
  returning: Object.freeze({ return_done: "seated" }),
  blocked: Object.freeze({ owner_dismiss: "seated", pull_start: "reaching" }),
});

export function goddessOrbTransition(state, event) {
  if (!GODDESS_ORB_STATES.includes(state))
    throw new TypeError(`goddess-orbs: unknown state ${String(state)}`);
  if (!GODDESS_ORB_EVENTS.includes(event))
    throw new TypeError(`goddess-orbs: unknown event ${String(event)}`);
  const next = TRANSITIONS[state][event];
  if (next === undefined)
    throw new TypeError(`goddess-orbs: event ${event} is not valid in state ${state}`);
  return next;
}

const PRESENCE_BY_STATE = Object.freeze({
  seated: "idle", reaching: "thinking", docked: "idle",
  returning: "thinking", blocked: "blocked",
});

export function goddessOrbPresenceActivity(state) {
  if (!GODDESS_ORB_STATES.includes(state))
    throw new TypeError(`goddess-orbs: unknown state ${String(state)}`);
  return PRESENCE_BY_STATE[state];
}

// Validate one admitted orb descriptor. The caller computed it
// from the real session objects; this layer checks the shape so
// a malformed descriptor can never become a presented orb. A
// denied orb's label is dropped here, at the boundary: plans
// built from the normalised descriptor cannot leak it.
export function goddessOrbDescriptor(orb) {
  if (!orb || typeof orb !== "object")
    throw new TypeError("goddess-orbs orb: descriptor must be an object");
  const { id, kind, label, ring, seat, admitted } = orb;
  if (typeof id !== "string" || !id)
    throw new TypeError("goddess-orbs orb: id must be a non-empty string");
  if (!GODDESS_ORB_KINDS.includes(kind))
    throw new TypeError(`goddess-orbs orb: unknown kind ${String(kind)}`);
  if (!Number.isInteger(ring) || ring < 0)
    throw new TypeError("goddess-orbs orb: ring must be a non-negative integer");
  if (!Number.isInteger(seat) || seat < 0)
    throw new TypeError("goddess-orbs orb: seat must be a non-negative integer");
  if (typeof admitted !== "boolean")
    throw new TypeError("goddess-orbs orb: admitted must be a boolean");
  if (admitted && (typeof label !== "string" || !label))
    throw new TypeError("goddess-orbs orb: an admitted orb needs its real label");
  return Object.freeze({
    id, kind, ring, seat, admitted,
    label: admitted ? label : null,
  });
}

// The pull plan for one request. `origin` is "owner" (tap/voice
// summon) or "goddess" (self-presentation, allowed only for the
// orb under discussion). `mutation` names a requested change to
// the object behind the orb (move/write/delete): never planned,
// always returned as a fingerprint-confirmed ask.
export function goddessOrbPullPlan({
  orb, origin = "owner", underDiscussion = false, mutation = null,
} = {}) {
  const target = goddessOrbDescriptor(orb);
  if (origin !== "owner" && origin !== "goddess")
    throw new TypeError(`goddess-orbs plan: unknown origin ${String(origin)}`);
  if (typeof underDiscussion !== "boolean")
    throw new TypeError("goddess-orbs plan: underDiscussion must be a boolean");
  if (mutation !== null && mutation !== "move" && mutation !== "write" && mutation !== "delete")
    throw new TypeError(`goddess-orbs plan: unknown mutation ${String(mutation)}`);
  const seatRef = Object.freeze({ ring: target.ring, seat: target.seat });
  if (mutation !== null)
    return Object.freeze({
      pull: false, state: "seated", orbId: target.id, kind: target.kind,
      label: target.label, fromSeat: seatRef, dock: null,
      requiresConfirmation: true, refused: "mutation-is-an-ask",
      reason: "Pulling an orb presents it; moving, writing or deleting its object stays a fingerprint-confirmed ask and is never part of a pull.",
    });
  if (!target.admitted)
    return Object.freeze({
      pull: false, state: "blocked", orbId: target.id, kind: target.kind,
      label: null, fromSeat: seatRef, dock: null,
      requiresConfirmation: false, refused: "denied",
      reason: "This orb is access-denied: it is named by kind only and is never pulled, labelled or spoken.",
    });
  if (origin === "goddess" && !underDiscussion)
    return Object.freeze({
      pull: false, state: "seated", orbId: target.id, kind: target.kind,
      label: target.label, fromSeat: seatRef, dock: null,
      requiresConfirmation: false, refused: "not-under-discussion",
      reason: "The goddess presents an orb herself only when it is the thing under discussion — never as decoration.",
    });
  return Object.freeze({
    pull: true, state: "reaching", orbId: target.id, kind: target.kind,
    label: target.label, fromSeat: seatRef, dock: "below-hand",
    requiresConfirmation: false, refused: null,
    reason: origin === "owner"
      ? "Owner summoned this orb: it leaves its ring seat for the dock below her hand."
      : "This orb is the thing under discussion: she pulls it forward herself.",
  });
}

// The return plan when a pull ends. The orb goes back to the
// exact seat it left — unless it is no longer in the admitted
// list, in which case the dock clears and nothing returns: a
// revoked or closed object never leaves a ghost orb behind.
export function goddessOrbReturnPlan({ plan, stillAdmitted = false } = {}) {
  if (!plan || typeof plan !== "object" || plan.pull !== true)
    throw new TypeError("goddess-orbs return: plan must be a pull plan with pull=true");
  if (typeof stillAdmitted !== "boolean")
    throw new TypeError("goddess-orbs return: stillAdmitted must be a boolean");
  if (!stillAdmitted)
    return Object.freeze({
      returnTo: null, cleared: true, orbId: plan.orbId,
      reason: "The orb is no longer admitted (scope revoked or object closed); the dock clears instead of returning a ghost.",
    });
  return Object.freeze({
    returnTo: plan.fromSeat, cleared: false, orbId: plan.orbId,
    reason: "The orb returns to the exact ring seat it left.",
  });
}
