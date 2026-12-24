// LIGHT-1: how the full-screen views are drawn on a phone.
//
// A phone answers questions on the same chip and in the same memory that
// draws. So there a view uses fewer pixels, no glow passes and no idle
// drifting: it draws while something changes, and then holds still.

/** Dots drawn for one page pixel on a phone. Its own screen has about 2.6. */
export const LIGHT_PIXELS = 1.25;
/** Views a phone does without, by menu button. A real place is 600,000 soft
 *  points sorted for every picture; the other two run the camera, a tracker
 *  and her figure at once. */
export const TOO_HEAVY = Object.freeze(["nav-places", "nav-room", "nav-hands"]);
export const TOO_HEAVY_WORDS = "That one is too heavy for a phone to run smoothly, so it is only in Athena for the PC.";

/** Set by app.js on Android, whatever the width of the screen. */
export const isLight = () => globalThis.document?.documentElement?.dataset?.light === "on";
export const pixelsFor = (phone, usual) => Math.min(globalThis.devicePixelRatio || 1, phone ? Math.min(usual, LIGHT_PIXELS) : usual);

/** Without the glow passes nothing turns the shaders' light into screen
 *  colours, so each shader does it for itself. Costs nothing when done. */
export function finishShaders(scene) {
  scene.traverse(({ material }) => {
    for (const m of [material].flat()) {
      if (!m?.isShaderMaterial || m.userData.finished) continue;
      m.userData.finished = true;
      if (m.fragmentShader.includes("<colorspace_fragment>")) continue;
      m.fragmentShader = m.fragmentShader.replace(/\}\s*$/, "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}");
      m.needsUpdate = true;
    }
  });
}
/** Polished surfaces lose their second, clear layer. */
export function plainSurfaces(scene) {
  scene.traverse(({ material }) => { for (const m of [material].flat()) if (m?.clearcoat) { m.clearcoat = 0; m.needsUpdate = true; } });
}
export const PC_ONLY_WORDS = "That one works with the programs on a computer, so it is only in Athena for the PC.";
