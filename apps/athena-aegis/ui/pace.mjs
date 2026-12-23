// How often and how finely her screen is drawn, so it stays smooth without
// taking the processor from Qwen. Pure logic: the caller brings the clock.

// PHONE-SPEED-1: the phone runs Qwen on its CPU, so her frames are paced and
// the render loop does not take the model's thermal budget. PHONE-ORB-1: it now
// draws one small orb, which costs a fraction of the old screen.
// SMOOTH-2: a 60 Hz screen draws every frame, and so do screens up to 100 Hz.
// Faster ones draw every second or third, which looks the same.
export const TOP_FPS = 100;
/** Behind an open panel, and while nobody is there. */
export const IDLE_FPS = 30;
export function heroFrameRate({ platform, busy }) {
  if (platform === "android") return busy ? 30 : 60;
  return busy ? 30 : TOP_FPS;
}
export function frameDue(now, last, fps) {
  if (!(fps > 0)) return true;
  // Half a millisecond of slack keeps a 60 Hz display from skipping a
  // 30 fps frame on rAF timing jitter.
  return now - last >= 1000 / fps - .5;
}

// RELIABLE-1: a PC without a graphics chip draws on the same processor
// that runs Qwen, and full-rate drawing cut her answers from 5 tokens a
// second to under 1. When frames keep arriving late while she is
// answering, everything is drawn SLOW_FPS times a second until she is done.
export const SLOW_FPS = 8;
export function createPace() {
  let last = -Infinity, late = 0, strained = false;
  return {
    get strained() { return strained; },
    /** Whether to draw at `now`. `fps` is the normal cap, 0 for none. */
    due(now, fps, busy) {
      const slow = busy && strained;
      if (!frameDue(now, last, slow ? SLOW_FPS : fps)) return false;
      const gap = now - last;
      last = now;
      // A pause or a hidden window is not a slow machine.
      if (busy && !slow && gap < 1000) {
        late = Math.max(0, late + (gap > 1.5 * 1000 / (fps || 60) ? 1 : -1));
        if (late >= 12) strained = true;
      }
      return true;
    },
  };
}

// ATHENA-PRESENCE-3D-1: when frames run late for a while the pictures are
// drawn with fewer pixels, one step at a time; after a long smooth spell one
// step is tried back. Motion, content and layout never change.
export const SHARPNESS = Object.freeze([1, .8, .62, .48]);
const LATE = 24, SMOOTH = 18.5;       // milliseconds a frame takes at full rate
const PATIENCE = 700, RETRY = 20000;  // milliseconds late before a step down, smooth before a step up
const STALL = 250;                    // a pause this long is a hidden window or a load, not a slow chip

/** `software`: pictures are drawn without a graphics chip, so start low. */
export function createDetail(software = false) {
  let stalls = 0, step = software ? 2 : 0, average = 16, late = 0, smooth = 0, wait = RETRY;
  return {
    get sharpness() { return SHARPNESS[step]; },
    /** One frame took `elapsed` milliseconds under a cap of `fps`, 0 for none. */
    frame(elapsed, fps = 0) {
      if (!(elapsed > 0)) return SHARPNESS[step];
      // One long gap is a pause. Many in a row are a machine far behind.
      stalls = elapsed > STALL ? stalls + 1 : 0;
      if (stalls && stalls < 4) return SHARPNESS[step];
      // A capped frame is judged against its own turn, not a 60 Hz one.
      average += (elapsed * (fps ? Math.min(1, fps / 60) : 1) - average) * .1;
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

// SMOOTH-3: the full-screen 3D views keep to the same rules as her main
// screen. A phone draws them 30 times a second at most, and holds still while
// she answers: one picture a second, so a view opened then is not black.
export function viewFrameRate({ platform, busy }) {
  if (platform === "android") return busy ? 1 : 30;
  return busy ? 30 : TOP_FPS;
}
let source = () => ({ fps: TOP_FPS, busy: false });
/** app.js tells the views here how fast they may draw: () => ({ fps, busy }). */
export const paceViews = read => { source = read; };

/** One per view. `resharpen` is called when the drawing should be made again
 *  at a new `sharpness`, a share of its usual pixels. */
export function createViewPace(resharpen = () => {}) {
  const pace = createPace(), detail = createDetail();
  let last = 0;
  return {
    get sharpness() { return detail.sharpness; },
    /** Whether to draw at `now`; ask once in every animation frame. */
    due(now) {
      const { fps, busy } = source(), before = detail.sharpness;
      if (!pace.due(now, fps, busy)) return false;
      // Held to a few frames a second for the model's sake is not a slow chip.
      if (!(busy && pace.strained) && detail.frame(now - last, fps) !== before) resharpen();
      last = now;
      return true;
    },
  };
}
