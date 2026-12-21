// Camera vision decision layer — APP-FACE-3 slice 1 (pure logic).
// No camera, no image bytes, no model call: given what the owner
// did, the frame metadata the capture layer measured, and the
// verdicts the screens produced, this module decides the ONE
// "look" plan both platforms follow. The rules pinned here, from
// the board:
//
// - A LOOK IS OWNER-INVOKED, ONE SNAPSHOT. There is no plan in
//   which the camera runs before the owner's invocation, and a
//   request for continuous video / always-watching is refused in
//   the plan itself — snapshot pace is the honest v1, no
//   continuous-video claims are made anywhere in this layer.
// - ON-DEVICE ONLY, NEVER STORED OR UPLOADED BY DEFAULT. The
//   frame is processed by the bundled Qwen3.5 vision path on
//   the device. A request to upload or cloud-process a frame is
//   refused. Storage happens only on an explicit owner save, and
//   even then it is a local save decision — this layer never
//   plans an upload, ever.
// - FRAMES AND COMMENTS ARE SCREENED LIKE ANY INPUT/OUTPUT.
//   The owner's accompanying prompt is Aegis input-screened by
//   the caller (findings passed in); a flagged prompt blocks the
//   look before any frame is analysed. Athena's comment on the
//   frame is model output: it is shown (and, via APP-FACE-2,
//   spoken) only with a passing Aegis output-gate verdict on the
//   exact text — an unjudged or withheld comment yields nothing.
// - THE VISION PATH MUST EXIST, NOT BE ASSUMED. The caller
//   passes whether the bundled model's vision path is actually
//   available on this device (visionAvailable). When it is not,
//   the look refuses honestly and names why instead of capturing
//   a frame nothing can analyse.
// - The state machine feeds the goddess presence layer
//   (goddess-presence.mjs): capturing/analysing present as
//   "thinking" (she is looking), blocked presents as "blocked",
//   every other state presents as "idle" — the figure never
//   claims to be looking when no look is in flight.
// - Malformed input throws: a look plan that guesses would
//   misstate whether Athena saw anything at all.

export const VISION_LOOK_STATES = Object.freeze([
  "off", "capturing", "analysing", "done", "blocked", "error",
]);

export const VISION_LOOK_EVENTS = Object.freeze([
  "owner_look", "frame_captured", "frame_blocked", "comment_ready",
  "vision_error", "owner_cancel", "owner_dismiss",
]);

// One snapshot, bounded: a frame larger than this is not a
// snapshot for the on-device vision path — the capture layer
// must downscale before a look is planned, never silently
// truncate bytes this layer never saw.
export const VISION_LOOK_LIMITS = Object.freeze({
  maxFrameBytes: 8 * 1024 * 1024,
  formats: Object.freeze(["image/jpeg", "image/png", "image/webp"]),
});

const TRANSITIONS = Object.freeze({
  off: Object.freeze({ owner_look: "capturing" }),
  capturing: Object.freeze({
    frame_captured: "analysing", frame_blocked: "blocked",
    vision_error: "error", owner_cancel: "off",
  }),
  analysing: Object.freeze({
    comment_ready: "done", frame_blocked: "blocked",
    vision_error: "error", owner_cancel: "off",
  }),
  done: Object.freeze({ owner_look: "capturing", owner_dismiss: "off" }),
  blocked: Object.freeze({ owner_look: "capturing", owner_dismiss: "off" }),
  error: Object.freeze({ owner_look: "capturing", owner_dismiss: "off" }),
});

export function visionLookTransition(state, event) {
  if (!VISION_LOOK_STATES.includes(state))
    throw new TypeError(`vision-look: unknown state ${String(state)}`);
  if (!VISION_LOOK_EVENTS.includes(event))
    throw new TypeError(`vision-look: unknown event ${String(event)}`);
  const next = TRANSITIONS[state][event];
  if (next === undefined)
    throw new TypeError(`vision-look: event ${event} is not valid in state ${state}`);
  return next;
}

const PRESENCE_BY_STATE = Object.freeze({
  off: "idle", capturing: "thinking", analysing: "thinking",
  done: "idle", blocked: "blocked", error: "idle",
});

export function visionLookPresenceActivity(state) {
  if (!VISION_LOOK_STATES.includes(state))
    throw new TypeError(`vision-look: unknown state ${String(state)}`);
  return PRESENCE_BY_STATE[state];
}

// Validate the frame metadata the capture layer measured. This
// layer never sees image bytes — width/height/byte size/format
// only — and a frame that fails validation is not analysed.
export function visionFrameCheck(frame) {
  if (!frame || typeof frame !== "object")
    throw new TypeError("vision-look frame: frame metadata must be an object");
  const { width, height, bytes, format } = frame;
  for (const [name, value] of [["width", width], ["height", height], ["bytes", bytes]])
    if (!Number.isInteger(value) || value <= 0)
      throw new TypeError(`vision-look frame: ${name} must be a positive integer`);
  if (!VISION_LOOK_LIMITS.formats.includes(format))
    return Object.freeze({
      ok: false, refused: "unsupported-format",
      reason: `Frame format ${String(format)} is not a supported snapshot format; the vision path takes JPEG, PNG or WebP.`,
    });
  if (bytes > VISION_LOOK_LIMITS.maxFrameBytes)
    return Object.freeze({
      ok: false, refused: "frame-too-large",
      reason: "The snapshot exceeds the on-device frame limit; downscale before looking — the frame is never truncated or uploaded to fit.",
    });
  return Object.freeze({
    ok: true, refused: null,
    reason: "One owner-invoked snapshot within the on-device limits.",
  });
}

// The look plan for one owner invocation. Continuous capture and
// upload/cloud processing are refused in the plan itself; a
// flagged owner prompt blocks before capture; no vision path on
// this device refuses honestly instead of capturing in vain.
export function visionLookPlan({
  ownerInvoked = false, continuous = false, uploadRequested = false,
  visionAvailable = false, promptFindings = [],
} = {}) {
  if (typeof ownerInvoked !== "boolean" || typeof continuous !== "boolean"
    || typeof uploadRequested !== "boolean" || typeof visionAvailable !== "boolean")
    throw new TypeError("vision-look plan: ownerInvoked, continuous, uploadRequested and visionAvailable must be booleans");
  if (!Array.isArray(promptFindings))
    throw new TypeError("vision-look plan: promptFindings must be an array of Aegis screen findings");
  if (continuous)
    return Object.freeze({
      look: false, state: "off", processing: "on-device", storeFrame: false,
      refused: "continuous-video",
      reason: "Athena looks only when the owner asks, one snapshot at a time; continuous watching is not part of this product.",
    });
  if (uploadRequested)
    return Object.freeze({
      look: false, state: "off", processing: "on-device", storeFrame: false,
      refused: "upload",
      reason: "Frames are processed on-device and are never uploaded by default; there is no cloud look.",
    });
  if (!ownerInvoked)
    return Object.freeze({
      look: false, state: "off", processing: "on-device", storeFrame: false,
      refused: null,
      reason: "The camera stays off until the owner invokes a look.",
    });
  if (promptFindings.length > 0)
    return Object.freeze({
      look: false, state: "blocked", processing: "on-device", storeFrame: false,
      refused: "prompt-screened",
      reason: "The look prompt was blocked by the Aegis input screen; no frame is captured or analysed.",
    });
  if (!visionAvailable)
    return Object.freeze({
      look: false, state: "error", processing: "on-device", storeFrame: false,
      refused: "vision-unavailable",
      reason: "The bundled model's vision path is not available on this device, so no frame is captured — a look is never faked.",
    });
  return Object.freeze({
    look: true, state: "capturing", processing: "on-device", storeFrame: false,
    refused: null,
    reason: "Owner-invoked snapshot: one frame, analysed on-device by the bundled vision path, not stored and not uploaded.",
  });
}

// The comment decision: Athena's description of the frame is
// model output and follows the output gate exactly like any
// answer — only a passing verdict on the exact text is shown.
// A withheld or unjudged comment yields no text at all.
export function visionCommentPlan({ text, gatePassed = false } = {}) {
  if (typeof text !== "string")
    throw new TypeError("vision-look comment: text must be a string");
  if (typeof gatePassed !== "boolean")
    throw new TypeError("vision-look comment: gatePassed must be a boolean");
  if (!gatePassed)
    return Object.freeze({
      show: false, text: "", refused: "not-gate-passed",
      reason: "Only a comment that passed the Aegis output gate is shown; this comment has no passing verdict.",
    });
  if (!text.trim())
    return Object.freeze({
      show: false, text: "", refused: "empty",
      reason: "The vision path returned no comment text.",
    });
  return Object.freeze({
    show: true, text, refused: null,
    reason: "Gate-passed comment on the owner's snapshot.",
  });
}

// The storage decision, separate from the look itself so a save
// can never ride along silently: the frame is discarded unless
// the owner explicitly saves it, and a save is local only.
export function visionStorageDecision({ ownerSave = false } = {}) {
  if (typeof ownerSave !== "boolean")
    throw new TypeError("vision-look storage: ownerSave must be a boolean");
  if (!ownerSave)
    return Object.freeze({
      store: false, destination: null,
      reason: "Frames are discarded after the look unless the owner explicitly saves one.",
    });
  return Object.freeze({
    store: true, destination: "on-device",
    reason: "Owner explicitly saved this frame, on this device only — saving never uploads.",
  });
}
