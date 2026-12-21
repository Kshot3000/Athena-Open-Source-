// Athena Obelisk — presence widget (APP-ORB-3, step 2, pure-logic
// layer; council/board.json APP-ORB-3). No DOM, no clock: given the
// stage state, the model registry, and the owner's toggle choices,
// this module produces the ONE presence decision both platforms
// render — so the medallion, its ring, the model chip, and the
// toggles agree on Windows and Android, and no renderer invents its
// own presence rules.
//
// Design rules pinned here (APP-ORB-3):
// - "Centre-right presence widget: Athena's golden cosmic A
//   medallion inside a rotating gold ring (replaces the JARVIS
//   ring)". The emblem is Athena's own medallion, the ring is Athena
//   gold (orb-palette.mjs), and Aegis red never appears here —
//   presence is identity, not a verdict.
// - The ring turns under the same motion rules as the constellation
//   itself (orb-rotate.mjs driven by orb-stage.mjs): it advances
//   only while the stage animates the map, freezes — never snaps
//   back — under focus/blur/hidden, and pins to 0 under reduced
//   motion. The owner's own motion and rotation toggles can only
//   still the ring further, never restart it against the stage.
// - "Model selector chip beneath it (Qwen3.5-4B default, registry
//   models switchable)": the chip names the ACTIVE model when one is
//   loaded, else the registry default, labelled honestly as the
//   default rather than as running. Which models the chip may offer
//   as switch targets is the model catalog's decision
//   (model-catalog.mjs catalogView), reused verbatim — a model the
//   catalog refuses (wrong tier, compatible-only, no logged scores)
//   is listed with the catalog's own reason, never silently
//   switchable and never silently dropped.
// - "Presence toggles under it": the fixed toggle set is voice,
//   motion, and rotation. A toggle is a plain owner choice — it
//   never gates Aegis, never hides a denial, and toggling motion or
//   rotation off stills the ring without touching the map's own
//   stage decision.
// - APP-ORB-4 step 3: the resting presence IS the holographic
//   orrery (orb-orrery.mjs) hovering over its pedestal. When the
//   caller supplies workspace nodes, the presence carries the
//   orrery plan over exactly those nodes, centred on the presence
//   itself, travelling on the ring's ALREADY-ADVANCED angle under
//   the same toggle-adjusted stage (elapsedMs 0 — never a second
//   advance), so orrery.angle === ring.angle on every frame and
//   the owner's motion/rotation toggles still the orrery exactly
//   as they still the ring. With no nodes supplied the orrery is
//   null: a presence without a workspace claims no orbiters,
//   rather than inventing some. Denied orbs are omitted by the
//   orrery itself — their ids are nowhere in the presence plan.
// - Malformed stages, registries, toggles, or nodes throw: a
//   presence widget that guesses would misstate which model is
//   speaking and whether Athena is moving.

import { ORB_ATHENA_GOLD } from "./orb-palette.mjs";
import { orbRotationAngle } from "./orb-rotate.mjs";
import { orbOrreryState } from "./orb-orrery.mjs";
import { bundledModelIdFor, catalogView } from "./model-catalog.mjs";

export const ORB_PRESENCE_EMBLEM = "athena-a-medallion";
export const ORB_PRESENCE_RING_HEX = ORB_ATHENA_GOLD;

export const ORB_PRESENCE_TOGGLES = Object.freeze([
  Object.freeze({ id: "voice", label: "Voice" }),
  Object.freeze({ id: "motion", label: "Motion" }),
  Object.freeze({ id: "rotation", label: "Rotation" }),
]);

const TOGGLE_IDS = Object.freeze(ORB_PRESENCE_TOGGLES.map(t => t.id));

function cleanStage(stage) {
  if (!stage || typeof stage !== "object")
    throw new TypeError("orb presence needs an orb stage state");
  if (typeof stage.mapAnimated !== "boolean" || typeof stage.staticLayout !== "boolean")
    throw new TypeError("orb presence stage must carry boolean mapAnimated and staticLayout");
  return stage;
}

function cleanToggles(toggles) {
  if (toggles === undefined) return { voice: true, motion: true, rotation: true };
  if (!toggles || typeof toggles !== "object" || Array.isArray(toggles))
    throw new TypeError("orb presence toggles must be an object keyed by toggle id");
  const out = {};
  for (const [id, on] of Object.entries(toggles)) {
    if (!TOGGLE_IDS.includes(id)) throw new TypeError(`orb presence has no toggle ${id}`);
    if (typeof on !== "boolean") throw new TypeError(`orb presence toggle ${id} must be a boolean`);
    out[id] = on;
  }
  for (const id of TOGGLE_IDS) if (!(id in out)) out[id] = true;
  return out;
}

// The presence decision: medallion + ring (angle advanced from the
// caller's accumulated angle by the caller's elapsed time, under
// stage + toggle rules), the model chip (active model, else the
// registry default; switch options exactly as the catalog admits
// them for this platform), the toggle rows in their fixed order,
// and — when `nodes` are supplied — the APP-ORB-4 orrery plan over
// those nodes on the ring's angle (null when they are not).
// Returns a frozen object; inputs are never mutated.
export function orbPresenceState({
  stage, registry, platform = "windows", activeModelId = null, statusModelName = null,
  toggles, ringAngle = 0, elapsedMs = 0, nodes = null,
} = {}) {
  cleanStage(stage);
  const choices = cleanToggles(toggles);
  const rows = catalogView(registry, { platform, activeModelId, statusModelName });
  if (typeof registry.default !== "string" || !registry.default.trim())
    throw new TypeError("orb presence registry must name a default model");

  // The ring obeys the stage first, then the owner's toggles: with
  // motion or rotation off the stage handed to the rotation rule is
  // one that does not animate, so the angle freezes exactly where it
  // was (orb-rotate never snaps back; reduced motion still pins 0).
  const ringStage = choices.motion && choices.rotation
    ? stage
    : Object.freeze({ ...stage, mapAnimated: false });
  const angle = orbRotationAngle({ angle: ringAngle, elapsedMs, stage: ringStage });

  // The orrery rides the ring's frame exactly: same toggle-adjusted
  // stage, the angle just advanced above, and no second advance —
  // advancing again here would drift the orbiters one frame-step
  // ahead of the ring forever.
  const orrery = nodes === null ? null : orbOrreryState({
    nodes, stage: ringStage, angle, elapsedMs: 0,
  });

  const active = rows.find(row => row.isActive) ?? null;
  // Idle, the chip names the model THIS installation bundles (the
  // Lite phone's 0.8B, not the registry default it does not carry).
  const fallback = (statusModelName
      ? rows.find(row => row.id === bundledModelIdFor(platform, statusModelName))
      : null)
    ?? rows.find(row => row.id === registry.default) ?? null;
  if (!active && !fallback)
    throw new TypeError(`orb presence registry default ${registry.default} is not in the catalog`);
  const chipModel = active ?? fallback;

  return Object.freeze({
    emblem: ORB_PRESENCE_EMBLEM,
    ring: Object.freeze({
      hex: ORB_PRESENCE_RING_HEX,
      angle,
      rotating: ringStage.mapAnimated === true && !ringStage.staticLayout,
    }),
    chip: Object.freeze({
      modelId: chipModel.id,
      label: chipModel.name,
      state: active ? "active" : "default",
      stateLabel: active ? "Active model" : "Default model — not loaded",
      options: Object.freeze(rows.map(row => Object.freeze({
        id: row.id,
        label: row.name,
        isDefault: row.isDefault,
        isActive: row.isActive,
        switchable: row.actions.select.allowed,
        reason: row.actions.select.reason,
      }))),
    }),
    toggles: Object.freeze(ORB_PRESENCE_TOGGLES.map(t => Object.freeze({
      id: t.id, label: t.label, on: choices[t.id],
    }))),
    orrery,
  });
}
