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
export function heroFrameRate({ platform, busy, graphics = "standard" }) {
  if (platform === "android") return busy ? 30 : 60;
  return busy ? graphics === "ultra" ? 60 : 30 : TOP_FPS;
}

// ULTRA-1 (owner, 2026-12-23: "the pc can handle extreme graphics"). A strong
// graphics card gets the orb you can see into and every layer at full size.
// It turns itself on, and off again for as long as frames come late.
export const GRAPHICS_KEY = "athena.graphics.v1";
export const GRAPHICS = Object.freeze(["auto", "ultra", "light"]);
/** Whether the name a browser gives for the graphics card is a strong one. */
export function strongCard(name = "") {
  const card = String(name);
  if (/laptop|mobile|max-q/i.test(card)) return /RTX (?:[345]0[89]0|A[45]\d00)/i.test(card);
  return /RTX (?:20[78]0|[3-9]0[6-9]0|A[4-6]\d00|[4-6]000)|GTX 1080 Ti|TITAN (?:RTX|V)|\bRX (?:6[789]\d0|7[6-9]\d0|9\d{3})|\bArc\W+(?:\(TM\) )?B\d{3}|Apple M\d+ (?:Max|Ultra)/i.test(card);
}
/** "ultra", "standard" or "light" for a choice, a card and how it is coping. */
export function graphicsLevel({ choice = "auto", card = "", sharpness = 1 } = {}) {
  if (choice === "light") return "light";
  if (choice === "ultra") return "ultra";
  return strongCard(card) && sharpness === 1 ? "ultra" : "standard";
}
/** FINE-SKY-1: how finely a strong card draws Olympus: in the real pixels of a screen that Windows enlarges (125 or 150 %),
 *  as long as that is no more than a plain 2560 x 1440 window has. */
export function skyPixels(width, height, ratio = 1) { return Math.max(1, Math.min(1.5, ratio || 1, Math.sqrt(2560 * 1440 / (width * height || 1)))); }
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
// EASED-1: a PC WITH a graphics chip also ran late for a moment when an answer
// began, was then held to those 8 pictures for every answer, and her orb and
// lips moved in jerks (seen on the owner's PC, 2026-12-23). Drawing there does
// not take the processor from her brain, so such a PC only draws a little less.
export const EASED_FPS = 30;
/** Whether a browser draws without a graphics chip, by the name it gives its card. */
export const softwareCard = (name = "") => !name || /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(name));
let chip = false;
/** Her main screen tells here what the browser calls its graphics card. */
export const meetCard = name => { chip = !softwareCard(name); };
export function createPace() {
  let last = -Infinity, late = 0, strained = false;
  return {
    get strained() { return strained; },
    /** Whether to draw at `now`. `fps` is the normal cap, 0 for none. */
    due(now, fps, busy) {
      const slow = busy && strained;
      if (!frameDue(now, last, slow ? chip ? Math.min(fps || EASED_FPS, EASED_FPS) : SLOW_FPS : fps)) return false;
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
/** app.js tells the views here how fast they may draw: () => ({ fps, busy, unseen }). `unseen`: another window
 *  has the keyboard and she says nothing. */
export const paceViews = read => { source = read; };

// OUT-OF-SIGHT-2: behind another window a 3D page moves nothing, and still asked at every refresh of the screen
// whether there was anything to draw: 9 % of a core on a PC with a 144 Hz screen. Now it asks three times a second.
// The focus, a press or the wheel (Windows turns it in the window under the pointer) brings it back at once.
const LOOK = 330, HANDS = 3000, looking = new Set();
let touched = -Infinity, met = 0;
for (const type of ["focus", "pointerdown", "wheel", "keydown"]) globalThis.addEventListener?.(type, () => { touched = performance.now(); for (const wake of [...looking]) wake(); }, { capture: true, passive: true });
// REST-2: a page nobody has touched for two minutes moves on, with the pictures her main screen has then.
const AWAY = 120_000;
for (const type of ["pointermove", "pointerdown", "wheel", "keydown", "focus"]) globalThis.addEventListener?.(type, () => { met = performance.now(); }, { capture: true, passive: true });
const wanted = () => { const now = source(); return !now.busy && performance.now() - met > AWAY ? { ...now, fps: Math.min(now.fps, IDLE_FPS) } : now; };
// The screen is asked for a picture this long before one is due, so the refresh it belongs to is not missed.
const EARLY = 6, NAP = 8, LONGEST = 150;

/** One per view. `resharpen` is called when the drawing should be made again
 *  at a new `sharpness`, a share of its usual pixels. `watched`: somebody looks at it from across the room
 *  while another window has the keyboard (a workout, the metronome), so it never draws seldom. */
export function createViewPace(resharpen = () => {}, { watched = false } = {}) {
  const pace = createPace(), detail = createDetail();
  let last = 0, frame = 0, later = 0, wake = null, seldom = false, rare = false;
  const stop = () => { cancelAnimationFrame(frame); clearTimeout(later); looking.delete(wake); frame = later = 0; };
  return {
    get sharpness() { return detail.sharpness; },
    /** Calls `loop` for the next picture, in place of requestAnimationFrame. */
    next(loop) {
      stop();
      seldom = !watched && Boolean(source().unseen) && performance.now() - touched > HANDS;
      if (!seldom) {
        // Between two pictures the page rests and does not ask at every refresh. This turn draws when it is due,
        // so the next picture is a whole turn away.
        const at = performance.now(), began = Math.max(at - 30, globalThis.document?.timeline?.currentTime ?? at), turn = 1000 / (wanted().fps || Infinity);
        const nap = (began - last >= turn - .5 ? began : last) + turn - at - EARLY;
        if (nap > NAP) later = setTimeout(() => { frame = requestAnimationFrame(loop); }, Math.min(nap, LONGEST)); else frame = requestAnimationFrame(loop);
        return;
      }
      wake = () => { stop(); seldom = false; frame = requestAnimationFrame(loop); };
      looking.add(wake); later = setTimeout(() => { looking.delete(wake); loop(performance.now()); }, LOOK);
    },
    stop,
    /** Whether to draw at `now`; ask once in every animation frame. */
    due(now) {
      // A seldom look is not a slow chip. `next` was asked for the following one by now.
      if (rare) { rare = seldom; last = now; return true; }
      rare = seldom;
      const { fps, busy } = wanted(), before = detail.sharpness;
      if (!pace.due(now, fps, busy)) return false;
      // Held to a few frames a second for the model's sake is not a slow chip.
      if (!(busy && pace.strained) && detail.frame(now - last, fps) !== before) resharpen();
      last = now;
      return true;
    },
  };
}

/** The light of a page that only glows with her voice. It is asked five times a second while she is silent and
 *  `paint` has nothing to draw, and keeps `--now-voice` as it is when nothing changed. */
export function createGlow(root, { motion, voice, paint = () => false }) {
  const pace = createViewPace(); let on = false, shown = "0.00";
  function loop(now) {
    if (!root.open || !motion()) { on = false; return; }
    const level = voice().toFixed(2), moves = level !== shown || Number(level) > 0;
    if (pace.due(now)) { if (level !== shown) root.style.setProperty("--now-voice", shown = level); if (paint(now)) { pace.next(loop); return; } }
    if (moves) pace.next(loop); else setTimeout(() => loop(performance.now()), 200);
  }
  return () => { if (!on && root.open && motion()) { on = true; loop(performance.now()); } };
}
