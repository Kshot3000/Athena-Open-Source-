// Athena Obelisk — stage motion state (APP-ORB-1, step 6 of
// council/reviews/design_orb_files.md, pure-logic layer). No DOM: given
// the window/app conditions and which surface currently holds focus,
// this module produces the ONE motion state the Windows map and the
// Android map both render — so both surfaces still, or move, together.
//
// Design rules pinned here (the design's accessibility section):
// - Pause water, edge drift, and decoration when the window or app
//   blurs or is hidden: nothing animates off-screen or unfocused.
// - Reduced motion means a static, stable layout: no animation at
//   all, while orb types, relationships, and selection are retained
//   exactly as in the animated view (the renderers keep them; this
//   state only governs motion).
// - Hold the visible map still while the inspector, the reading view,
//   or an approval/review card has focus — the backdrop may keep its
//   slow scene only when the app itself is visible, focused, and the
//   user has not asked for reduced motion; the MAP never drifts under
//   a surface the user is reading or confirming.
// - Motion state never gates interaction: a still map is fully
//   usable (pan, zoom, selection, and List parity are unaffected).

export const STAGE_VISIBILITIES = Object.freeze(["visible", "hidden"]);
export const STAGE_FOCUS_SURFACES = Object.freeze(["map", "inspector", "reading", "review"]);

export function orbStageState({
  visibility = "visible", windowFocused = true, reducedMotion = false, focusSurface = "map",
} = {}) {
  if (!STAGE_VISIBILITIES.includes(visibility)) {
    throw new TypeError(`orb stage: unknown visibility ${String(visibility)}`);
  }
  if (!STAGE_FOCUS_SURFACES.includes(focusSurface)) {
    throw new TypeError(`orb stage: unknown focus surface ${String(focusSurface)}`);
  }
  const appLive = visibility === "visible" && windowFocused === true;
  const backdropAnimated = appLive && !reducedMotion;
  const mapHeld = focusSurface !== "map";
  return Object.freeze({
    visibility,
    focusSurface,
    reducedMotion: reducedMotion === true,
    // The living backdrop (water/fire scenes, decoration) animates
    // only while the app is on screen, focused, and motion is allowed.
    backdropAnimated,
    // Edge drift / map motion: additionally held whenever a reading
    // or decision surface has focus, so the map under it is still.
    mapAnimated: backdropAnimated && !mapHeld,
    mapHeld,
    // Reduced motion is the static-layout mode; blur/hidden pause
    // animation without claiming the user's motion preference.
    staticLayout: reducedMotion === true,
    // Interaction is never motion-gated.
    interactive: visibility === "visible",
  });
}
