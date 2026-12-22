// ATHENA-PRESENCE-3D-1: keeps her smooth on an ordinary PC. When frames run
// late for a while the pictures are drawn with fewer pixels, one step at a
// time; after a long smooth spell one step is tried back. Motion, content and
// layout never change. Pure logic: the caller brings the clock.

export const SHARPNESS = Object.freeze([1, .8, .62, .48]);
const LATE = 24, SMOOTH = 18.5;       // milliseconds a frame takes
const PATIENCE = 700, RETRY = 20000;  // milliseconds late before a step down, smooth before a step up
const STALL = 250;                    // a pause this long is a hidden window or a load, not a slow chip

export function createPace() {
  let step = 0, average = 16, late = 0, smooth = 0, wait = RETRY;
  return {
    get sharpness() { return SHARPNESS[step]; },
    /** One frame took `elapsed` milliseconds. Paced frames are not late, so skip them. */
    frame(elapsed) {
      if (!(elapsed > 0) || elapsed > STALL) return SHARPNESS[step];
      average += (elapsed - average) * .1;
      late = average > LATE ? late + elapsed : 0;
      smooth = average < SMOOTH ? smooth + elapsed : 0;
      if (late > PATIENCE && step < SHARPNESS.length - 1) {
        // The next try at a step back up waits twice as long.
        if (wait < RETRY * 16) wait *= 2;
        step++; late = 0; average = 16;
      } else if (smooth > wait && step > 0) { step--; smooth = 0; }
      return SHARPNESS[step];
    },
  };
}
