// Athena Obelisk — software-keyboard avoidance (APP-ORB-1, step 14
// of council/reviews/design_orb_files.md, pure-logic layer). No DOM:
// given the viewport, the keyboard's height, and the search/submit
// control rects in unshifted layout coordinates, this module produces
// the ONE shift both platforms apply — so the controls the user is
// typing into sit in the same place on Windows and Android.
//
// Design rules pinned here (the design's Android section):
// - "The software keyboard keeps the search and submit controls
//   visible": when the keyboard opens, the layout shifts up by the
//   smallest amount that brings every required control's bottom edge
//   above the keyboard's top edge — no more, so the map moves as
//   little as the design's still-map rule allows.
// - The shift never pushes a control off the top of the screen: it
//   clamps at the topmost control's top edge. If the controls cannot
//   all fit between the screen top and the keyboard, the topmost
//   stays fully visible and the rest are honestly flagged
//   visible: false — never silently clipped.
// - A closed keyboard (height 0) is a no-op: shift 0, and a control
//   is visible exactly when it fits the full viewport.
// - Control order is the caller's order and is preserved; duplicate
//   ids and malformed rects throw — a silent overlap of two controls
//   under one id is worse than a loud bug.
//
// The orrery presence (APP-ORB-4) gets its keyboard decision through
// orbOrreryKeyboardLayout below: the presence is the surface the
// owner types into (its ask bar sits under the orrery), so the
// orrery frame itself is a required control in the same layout —
// the frame is the vertical span of the core and the travelling
// orbiters, expanded by half the shared 48 dp hit floor
// (orb-hit.mjs) so the shift that keeps the ask bar visible also
// keeps every tappable part of the presence on screen. The frame
// rides FIRST in the control list, under the reserved id "orrery";
// a caller control with that id collides loudly instead of
// silently replacing the presence. The orrery plan omits denied
// orbs by construction, so the frame can never cover a denied orb.

import { MIN_HIT_DP } from "./orb-hit.mjs";

export const ORRERY_FRAME_ID = "orrery";

function cleanDimension(value, name) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0)
    throw new TypeError(`orb keyboard ${name} must be a finite number >= 0, got ${String(value)}`);
  return value;
}

function cleanControl(control, index, seen) {
  if (!control || typeof control !== "object")
    throw new TypeError(`orb keyboard control ${index} is not an object`);
  if (typeof control.id !== "string" || !control.id.trim())
    throw new TypeError(`orb keyboard control ${index} has no usable id`);
  if (seen.has(control.id))
    throw new TypeError(`orb keyboard control id ${control.id} is duplicated`);
  seen.add(control.id);
  const top = cleanDimension(control.top, `control ${control.id}.top`);
  const bottom = cleanDimension(control.bottom, `control ${control.id}.bottom`);
  if (bottom < top)
    throw new TypeError(`orb keyboard control ${control.id} has bottom above its top`);
  return { id: control.id, top, bottom };
}

// controls: [{ id, top, bottom }] in unshifted viewport coordinates.
// Returns the frozen plan: the visible height above the keyboard, the
// upward shift to apply, and each control's shifted rect with an
// honest fully-visible flag.
export function orbKeyboardLayout({ viewportHeight, keyboardHeight = 0, controls } = {}) {
  const height = cleanDimension(viewportHeight, "viewportHeight");
  if (height === 0) throw new TypeError("orb keyboard viewportHeight must be > 0");
  const keyboard = cleanDimension(keyboardHeight, "keyboardHeight");
  if (keyboard > height)
    throw new TypeError(`orb keyboard keyboardHeight ${keyboard} exceeds viewportHeight ${height}`);
  if (!Array.isArray(controls) || controls.length === 0)
    throw new TypeError("orb keyboard controls must be a non-empty array");
  const seen = new Set();
  const rects = controls.map((c, i) => cleanControl(c, i, seen));

  const visibleHeight = height - keyboard;
  // Smallest shift that lifts every control's bottom above the
  // keyboard, clamped so the topmost control never leaves the top.
  const needed = Math.max(0, ...rects.map(r => r.bottom - visibleHeight));
  const topmost = Math.min(...rects.map(r => r.top));
  const shift = Math.min(needed, topmost);

  return Object.freeze({
    keyboardOpen: keyboard > 0,
    visibleHeight,
    shift,
    controls: Object.freeze(rects.map(r => {
      const top = r.top - shift;
      const bottom = r.bottom - shift;
      return Object.freeze({
        id: r.id, top, bottom,
        visible: top >= 0 && bottom <= visibleHeight,
      });
    })),
  });
}

function cleanOrreryPoint(part, index, field, seen) {
  if (!part || typeof part !== "object")
    throw new TypeError(`orb orrery keyboard ${field} ${index} is not an object`);
  if (typeof part.id !== "string" || !part.id.trim())
    throw new TypeError(`orb orrery keyboard ${field} ${index} has no usable id`);
  if (seen.has(part.id))
    throw new TypeError(`orb orrery keyboard ${field} ${part.id} is duplicated`);
  seen.add(part.id);
  for (const key of ["x", "y"]) {
    if (typeof part[key] !== "number" || !Number.isFinite(part[key]))
      throw new TypeError(`orb orrery keyboard ${field} ${part.id}.${key} is not a finite number`);
  }
  return part;
}

// The keyboard layout for one orrery frame (orb-orrery's plan):
// orbKeyboardLayout unchanged, with the orrery frame prepended as
// the first required control — its rect is the parts' vertical
// span expanded by half the shared hit floor on each side, so the
// presence's tappable extent is what the shift protects. The
// returned plan's controls[0] is the frame (id ORRERY_FRAME_ID);
// the caller's controls follow in their order. An empty plan (no
// core, no orbiters), duplicate ids, a core-orbiter collision and
// malformed positions throw; a caller control already named
// "orrery" throws as a duplicate inside orbKeyboardLayout.
export function orbOrreryKeyboardLayout(orrery, { viewportHeight, keyboardHeight = 0, controls } = {}) {
  if (!orrery || typeof orrery !== "object" || Array.isArray(orrery))
    throw new TypeError("orb orrery keyboard needs an orrery plan");
  if (!Array.isArray(orrery.orbs)) throw new TypeError("orb orrery keyboard needs the plan's orbs array");
  if (orrery.core !== null && (typeof orrery.core !== "object" || Array.isArray(orrery.core)))
    throw new TypeError("orb orrery keyboard needs the orrery core to be an object or null");
  if (!Array.isArray(controls) || controls.length === 0)
    throw new TypeError("orb orrery keyboard controls must be a non-empty array");
  const seen = new Set();
  const parts = [];
  if (orrery.core !== null) parts.push(cleanOrreryPoint(orrery.core, 0, "core", seen));
  orrery.orbs.forEach((orb, index) => parts.push(cleanOrreryPoint(orb, index, "orbiter", seen)));
  if (parts.length === 0)
    throw new TypeError("orb orrery keyboard needs a core or at least one orbiter to frame");
  const half = MIN_HIT_DP / 2;
  const frame = {
    id: ORRERY_FRAME_ID,
    top: Math.min(...parts.map(part => part.y)) - half,
    bottom: Math.max(...parts.map(part => part.y)) + half,
  };
  return orbKeyboardLayout({ viewportHeight, keyboardHeight, controls: [frame, ...controls] });
}
