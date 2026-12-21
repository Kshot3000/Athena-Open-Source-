// Athena goddess presence — pure-logic layer (APP-FACE-7, wiring
// Sol's merged PR #71 design package into the app). No DOM, no
// clock: given the conversation activity the renderer ACTUALLY
// observed and the orb stage state (orb-stage.mjs, the stage
// authority), this module produces the ONE goddess plan both
// platforms render — layer paint order and rig geometry from
// council/reviews/design_face/source/rig.json, the resolved state,
// which decorative extras survive the quality level, and the mouth
// pose rule. The design contract lives in
// docs/ATHENA_GODDESS_PRESENCE_DESIGN.md; the rules pinned here:
//
// - State is never inferred from a decorative loop or a timer that
//   merely resembles work. The caller passes the activity it knows
//   (idle/listening/thinking/speaking/blocked); a missing activity
//   is idle, the safe visual default. Priority: hidden/blur hold
//   (paused) > reduced-motion composition (reduced) > the activity
//   itself. Reading/review/inspector focus holds the figure still
//   (figureHeld) without changing the state label — orb-stage
//   remains authoritative for that decision.
// - Paint order is the design's table: water, halo, presenting arm,
//   torso, head, owl, medallion. Working orbs are NOT a goddess
//   layer — they belong to the orrery (orb-orrery.mjs); this module
//   only seats them on her base rings (goddessRingSeats).
// - Ring orbits (Kyle, 2026-12-06): the base rings grow large
//   enough to CARRY the working orbs — each admitted orb id gets a
//   deterministic ring seat and orbital period; a selected orb
//   leaves its seat for the dock below her hand (placement "dock"),
//   everything else stays seated. Seats are a pure function of the
//   admitted id list: same list, same seats, on every platform.
//   Denied objects never reach this function — the caller passes
//   gate-admitted ids only (orb-results.mjs is the boundary).
// - The mouth is driven only by approved, actually-playing audio
//   (APP-FACE-2 contract): goddessMouthPose returns "closed"
//   unless the state is speaking, and then only from a viseme the
//   playback layer named or an envelope IT measured. No raw text,
//   transcript, path, or denied id ever enters this module.
// - Quality degradation removes decoration in the design's order —
//   motes, water current, owl idle motion, halo rotation — and
//   never touches the face, the state label, or the controls.
// - Aegis red (#b91c1c) appears only as the blocked arc signal.
//   Malformed input throws: a presence plan that guesses would
//   misstate what Athena is doing.

export const GODDESS_ACTIVITIES = Object.freeze([
  "idle", "listening", "thinking", "speaking", "blocked",
]);

export const GODDESS_STATES = Object.freeze([
  ...GODDESS_ACTIVITIES, "paused", "reduced",
]);

export const GODDESS_STATE_LABELS = Object.freeze({
  idle: "Idle",
  listening: "Listening",
  thinking: "Thinking",
  speaking: "Speaking",
  blocked: "Blocked",
  paused: "Paused",
  reduced: "Idle",
});

export const GODDESS_BLOCK_HEX = "#b91c1c";
export const GODDESS_SCENE = Object.freeze({ width: 700, height: 820 });

// Paint order per the design's layer table (layers 0-8 + medallion;
// front tracks / working orbs are the orrery's, layer 9, and the
// interface plates, layer 10, stay the renderer's own DOM). Frame
// and pivot are rig.json scene units; opacity is the rig's.
export const GODDESS_LAYERS = Object.freeze([
  Object.freeze({ id: "water", order: 0, asset: "./assets/goddess/sanctuary-water.webp", motion: "drift" }),
  Object.freeze({ id: "halo", order: 2, asset: null, motion: "rotate" }),
  Object.freeze({
    id: "arm", order: 3, asset: "./assets/goddess/presenting-arm.svg", motion: "lift",
    frame: Object.freeze([115, 400, 370, 289]), pivot: Object.freeze([170, 420]), opacity: 0.8,
  }),
  Object.freeze({
    id: "torso", order: 4, asset: "./assets/goddess/torso.svg", motion: "breath",
    frame: Object.freeze([170, 310, 390, 437]), pivot: Object.freeze([365, 750]), opacity: 0.83,
  }),
  Object.freeze({
    id: "head", order: 5, asset: "./assets/goddess/head.svg", motion: "settle",
    frame: Object.freeze([206, 0, 294, 426]), pivot: Object.freeze([356, 403]), opacity: 1,
  }),
  Object.freeze({
    id: "owl", order: 8, asset: "./assets/goddess/owl.svg", motion: "settle",
    frame: Object.freeze([470, 300, 158, 204]), pivot: Object.freeze([548, 375]), opacity: 1,
  }),
  Object.freeze({ id: "medallion", order: 9, asset: "./assets/emblem.webp", motion: "none" }),
]);

// Motion ceilings from rig.json "limits" — the renderer may move
// less, never more.
export const GODDESS_MOTION_LIMITS = Object.freeze({
  headRotationDegrees: 1.5,
  headTurnPixels: 3,
  armRotationDegrees: 7,
  owlHeadRotationDegrees: 2,
  mouthEnvelopeHz: 12.5,
  motes: 4,
});

export const GODDESS_QUALITIES = Object.freeze(["full", "reduced", "still"]);

// Decorative extras in the design's degradation order: at quality
// "reduced" the motes and the water current go; at "still" the owl
// idle motion and the halo rotation go too. The figure, the state
// label and the mouth (while approved audio plays) always remain.
const EXTRAS_BY_QUALITY = Object.freeze({
  full: Object.freeze({ motes: true, waterCurrent: true, owlIdle: true, haloRotation: true }),
  reduced: Object.freeze({ motes: false, waterCurrent: false, owlIdle: true, haloRotation: true }),
  still: Object.freeze({ motes: false, waterCurrent: false, owlIdle: false, haloRotation: false }),
});

function cleanStage(stage) {
  if (!stage || typeof stage !== "object")
    throw new TypeError("goddess presence needs an orb stage state");
  for (const key of ["mapAnimated", "staticLayout", "backdropAnimated", "interactive"])
    if (typeof stage[key] !== "boolean")
      throw new TypeError(`goddess presence stage must carry boolean ${key}`);
  if (stage.visibility !== undefined && !["visible", "hidden"].includes(stage.visibility))
    throw new TypeError(`goddess presence: unknown visibility ${String(stage.visibility)}`);
  return stage;
}

// The presence decision: the resolved state (stage holds outrank
// the activity), whether the figure may animate at all, whether a
// reading/review surface holds it still, the layer list in paint
// order with each layer's motion enabled or stilled, the surviving
// decorative extras for the quality level, and the blocked-arc
// signal. Returns a frozen object; inputs are never mutated.
export function goddessPresenceState({ activity = "idle", stage, quality = "full" } = {}) {
  cleanStage(stage);
  if (!GODDESS_ACTIVITIES.includes(activity))
    throw new TypeError(`goddess presence: unknown activity ${String(activity)}`);
  if (!GODDESS_QUALITIES.includes(quality))
    throw new TypeError(`goddess presence: unknown quality ${String(quality)}`);

  const held = stage.visibility === "hidden" || stage.interactive === false;
  const state = held ? "paused" : stage.staticLayout ? "reduced" : activity;
  // Reading, review and inspector surfaces hold the figure (the
  // design stills the goddess behind a reading/review plate) — the
  // state label stays truthful, only the motion stops.
  const figureHeld = held || stage.mapHeld === true || state === "reduced";
  const animated = stage.backdropAnimated === true && !figureHeld;
  const extras = EXTRAS_BY_QUALITY[quality];

  const layers = GODDESS_LAYERS.map(layer => {
    let motionOn = animated && layer.motion !== "none";
    if (layer.id === "halo") motionOn = motionOn && extras.haloRotation;
    if (layer.id === "owl") motionOn = motionOn && extras.owlIdle;
    if (layer.id === "water") motionOn = motionOn && extras.waterCurrent;
    return Object.freeze({ ...layer, motionActive: motionOn });
  });

  return Object.freeze({
    state,
    label: GODDESS_STATE_LABELS[state],
    animated,
    figureHeld,
    // One 450 ms arc, then off; the renderer owns the envelope,
    // this plan only says the signal exists and which colour it is.
    blockArc: state === "blocked",
    blockHex: GODDESS_BLOCK_HEX,
    mouth: state === "speaking" ? "audio-driven" : "closed",
    extras: Object.freeze({ ...extras, motes: extras.motes && animated }),
    layers: Object.freeze(layers),
  });
}

const MOUTH_POSES = Object.freeze(["closed", "narrow", "rounded"]);

// The mouth pose for one visual update (APP-FACE-2 speech clock
// contract): only a speaking state may open the mouth, only from a
// viseme the playback layer named or an envelope it measured from
// the playing output. Silence (envelope ~0) closes it. Callers cap
// updates at GODDESS_MOTION_LIMITS.mouthEnvelopeHz and discard
// queued poses on interruption — a late callback must ask again for
// the CURRENT time, never replay.
export function goddessMouthPose({ state, viseme = null, envelope = 0 } = {}) {
  if (!GODDESS_STATES.includes(state))
    throw new TypeError(`goddess mouth: unknown state ${String(state)}`);
  if (viseme !== null && !MOUTH_POSES.includes(viseme))
    throw new TypeError(`goddess mouth: unknown viseme ${String(viseme)}`);
  if (typeof envelope !== "number" || !Number.isFinite(envelope) || envelope < 0 || envelope > 1)
    throw new TypeError("goddess mouth envelope must be a number in [0, 1]");
  if (state !== "speaking") return "closed";
  if (viseme !== null) return viseme;
  if (envelope <= 0.02) return "closed";
  return envelope < 0.5 ? "narrow" : "rounded";
}

export const GODDESS_FORMS = Object.freeze(["launch", "conversation"]);

// The two forms of the figure (design §"launch form"): before the
// entry transition she is the LAUNCH form — full figure, gold
// sun-ray crown, full cyan circuit-woven peplos, the full-body hero
// texture held; after entry she is the CONVERSATION form — helmet
// and upper body — and the full-figure hero texture is RELEASED
// (the design keeps the full-figure hero out of the conversation
// texture set after the entry transition; the transient launch
// texture budget exists only until then). `entered` is the entry
// transition the renderer actually performed (the owner opened the
// workspace), never a timer. The renderer stamps this plan on the
// hero and drops the hero texture's fetch priority when the plan
// says released; this module only decides. Malformed input throws.
export function goddessFormPlan({ entered = false } = {}) {
  if (typeof entered !== "boolean")
    throw new TypeError("goddess form: entered must be a boolean");
  const form = entered ? "conversation" : "launch";
  return Object.freeze({
    form,
    crown: entered ? "helmet" : "sun-ray",
    figure: entered ? "upper" : "full",
    heroTexture: entered ? "released" : "held",
    releaseTextures: Object.freeze(entered ? ["hero-fullbody"] : []),
  });
}

// Kyle's ring orbits (2026-12-06): enlarged base rings carry the
// working orbs. Ring radii are fractions of the scene half-width —
// deliberately wider than the old free-floating field so the orbs
// ride AROUND her base. Periods differ per ring so neighbours
// overtake slowly; all motion stays composited transforms under
// the stage's existing pause rules (the renderer advances the
// angle; this module only assigns seats).
export const GODDESS_RINGS = Object.freeze([
  Object.freeze({ radius: 0.78, periodMs: 120000 }),
  Object.freeze({ radius: 0.9, periodMs: 180000 }),
  Object.freeze({ radius: 1.0, periodMs: 240000 }),
]);

export const GODDESS_PULL_ORIGINS = Object.freeze(["owner", "suggestion"]);

// The Pull storyboard (design §"Pull"): identify 0-80 ms, invite
// 80-260 ms (hand lifts 5 degrees, inside the 7-degree arm limit),
// pull 260-620 ms (the orb travels to the dock below her hand,
// scale 1 -> 1.18), dock/open by 620 ms. Opening never waits for
// the animation, and the return settle is 180 ms.
export const GODDESS_PULL_PHASES = Object.freeze([
  Object.freeze({ id: "identify", startsMs: 0, endsMs: 80, handLiftDegrees: 0, orbScale: 1 }),
  Object.freeze({ id: "invite", startsMs: 80, endsMs: 260, handLiftDegrees: 5, orbScale: 1 }),
  Object.freeze({ id: "pull", startsMs: 260, endsMs: 620, handLiftDegrees: 5, orbScale: 1.18 }),
  Object.freeze({ id: "dock", startsMs: 620, endsMs: 620, handLiftDegrees: 5, orbScale: 1.18 }),
]);
export const GODDESS_PULL_TOTAL_MS = 620;
export const GODDESS_RETURN_SETTLE_MS = 180;

// The Pull choreography plan for one selection (APP-FACE-6): a
// pure decision over gate-admitted ids only — a denied object
// never reaches this function, and a REVOKED selection clears
// everything (travel cancelled, selection and hand target
// cleared, denial shown as coarse kind only, no substitute orb).
// A suggestion (an accepted result referencing an admitted id)
// gets the same dock but never takes keyboard focus and never
// interrupts voice input. When motion is not allowed the phases
// collapse to zero — the dock is immediate, because opening
// never waits for animation. Malformed input throws.
export function goddessPullPlan({ ids, selectedId = null, origin = "owner", revoked = false, motionAllowed = true } = {}) {
  if (!GODDESS_PULL_ORIGINS.includes(origin))
    throw new TypeError(`goddess pull: unknown origin ${String(origin)}`);
  if (typeof revoked !== "boolean" || typeof motionAllowed !== "boolean")
    throw new TypeError("goddess pull: revoked and motionAllowed must be booleans");
  const seats = goddessRingSeats({ ids, selectedId });
  if (selectedId === null) {
    if (revoked) throw new TypeError("goddess pull: a revoked pull needs the travelling id");
    return Object.freeze({ action: "none", selectedId: null, origin, seat: null, phases: Object.freeze([]), totalMs: 0, returnSettleMs: GODDESS_RETURN_SETTLE_MS, takesFocus: false, interruptsVoice: false, announce: "none" });
  }
  const seat = seats.find(entry => entry.id === selectedId);
  if (revoked)
    return Object.freeze({ action: "clear", selectedId, origin, seat: null, phases: Object.freeze([]), totalMs: 0, returnSettleMs: 0, travelCancelled: true, selectionCleared: true, handTarget: null, denial: "kind-only", takesFocus: false, interruptsVoice: false, announce: "denial-once" });
  const phases = GODDESS_PULL_PHASES.map(phase => Object.freeze(motionAllowed
    ? { ...phase }
    : { ...phase, startsMs: 0, endsMs: 0, handLiftDegrees: 0 }));
  return Object.freeze({
    action: "pull", selectedId, origin, seat, phases: Object.freeze(phases),
    totalMs: motionAllowed ? GODDESS_PULL_TOTAL_MS : 0,
    returnSettleMs: GODDESS_RETURN_SETTLE_MS,
    placement: "dock", orbScale: 1.18,
    takesFocus: origin === "owner", interruptsVoice: false, announce: "once",
  });
}

// Seat assignment for gate-admitted orb ids, in caller order:
// round-robin across the rings, evenly spaced within each ring.
// The selected id (if any) is reported with placement "dock" — it
// has left its seat for the Pull; its ring and seat stay recorded
// so cancel returns it to exactly where it was. Pure and
// deterministic; throws on duplicate or blank ids rather than
// seating a ghost.
export function goddessRingSeats({ ids, selectedId = null } = {}) {
  if (!Array.isArray(ids))
    throw new TypeError("goddess ring seats need an array of admitted orb ids");
  const seen = new Set();
  for (const id of ids) {
    if (typeof id !== "string" || !id.trim())
      throw new TypeError("goddess ring seats: orb ids must be non-empty strings");
    if (seen.has(id)) throw new TypeError(`goddess ring seats: duplicate orb id ${id}`);
    seen.add(id);
  }
  if (selectedId !== null && !seen.has(selectedId))
    throw new TypeError(`goddess ring seats: selected id ${String(selectedId)} is not seated`);

  const perRing = GODDESS_RINGS.map(() => []);
  ids.forEach((id, index) => perRing[index % GODDESS_RINGS.length].push(id));
  const seats = [];
  perRing.forEach((ringIds, ring) => {
    ringIds.forEach((id, seatIndex) => {
      seats.push(Object.freeze({
        id,
        ring,
        radius: GODDESS_RINGS[ring].radius,
        periodMs: GODDESS_RINGS[ring].periodMs,
        seatAngleDegrees: ringIds.length === 1 ? 0 : (seatIndex * 360) / ringIds.length,
        placement: id === selectedId ? "dock" : "ring",
      }));
    });
  });
  // Caller order is the stable presentation order.
  const byId = new Map(seats.map(seat => [seat.id, seat]));
  return Object.freeze(ids.map(id => byId.get(id)));
}
