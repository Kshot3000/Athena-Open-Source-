import { kept } from "./kept-pattern.mjs";
/**
 * HANDS-1: what a hand is doing, worked out from its 21 points.
 *
 * Pure maths: no camera, no page. A hand either aims (open) or holds
 * (thumb and finger pinched, or a closed fist). Thresholds were measured on
 * real photographs of both; see docs/HAND_CONTROL.md.
 */
const TIP = Object.freeze({ thumb: 4, index: 8 }), KNUCKLES = Object.freeze([5, 9, 13, 17]);
/** Lines between the 21 points, for drawing. */
export const BONES = Object.freeze([[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]]);
/** The part of the picture that covers the whole screen, so nobody has to stretch. */
export const REACH = Object.freeze({ left: .22, right: .78, top: .2, bottom: .72 });
/** A hand may vanish this long (a blurred frame) without letting go. */
export const GRACE = 280;
const AGREE = 2;       // frames in a row before a hold starts or ends
const SAME = .3;       // how far one hand can travel between frames, of the picture

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const clamp = n => Math.max(0, Math.min(1, n));

/** How pinched and curled one hand is, and how straight its index finger, whatever its size or turn. */
export function measure(shape) {
  const palm = gap(shape[0], shape[9]) || 1e-6;
  const curl = Math.max(...[8, 12, 16, 20].map(tip => gap(shape[tip], shape[0]) / (gap(shape[tip - 2], shape[0]) || 1e-6)));
  return { pinch: gap(shape[TIP.thumb], shape[TIP.index]) / palm, curl,
    straight: gap(shape[5], shape[8]) / (gap(shape[5], shape[6]) + gap(shape[6], shape[7]) + gap(shape[7], shape[8]) || 1e-6) };
}
/** Holding takes a clear pinch or fist to start and a clear opening to end. */
export function holds({ pinch, straight, curl }, before = false) {
  // A thumb resting beside a flat hand is close to the index finger too, but
  // only a pinch bends that finger.
  if (before) return curl < 1.12 || pinch < (straight < .93 ? .72 : .5);
  return curl < 1 || pinch < (straight < .9 ? .6 : straight < .93 ? .48 : .34);
}
/** Where a hand points, 0 to 1 across the screen. The knuckles stay put while the fingers close. */
export function aim(points) {
  const x = KNUCKLES.reduce((sum, i) => sum + points[i].x, 0) / 4, y = KNUCKLES.reduce((sum, i) => sum + points[i].y, 0) / 4;
  return { x: clamp((1 - x - REACH.left) / (REACH.right - REACH.left)), y: clamp((y - REACH.top) / (REACH.bottom - REACH.top)) };
}

/** One Euro filter: steady when slow, prompt when fast. */
export function steady(rest = 1.3, eager = 7) {
  let value = null, speed = 0, last = 0;
  const share = (cutoff, dt) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));
  return (next, now) => {
    if (value === null) { value = next; last = now; return value; }
    const dt = Math.max(.004, (now - last) / 1000); last = now;
    speed += ((next - value) / dt - speed) * share(1, dt);
    value += (next - value) * share(rest + eager * Math.abs(speed), dt);
    return value;
  };
}

/** Follows up to two hands from frame to frame and keeps each one's identity. */
export function createHandTracker() {
  let tracks = [], ids = 0;
  return Object.freeze({
    /** @param {{points: object[], shape: object[]}[]} hands @returns the hands in view, oldest first */
    update(hands, now) {
      const seen = hands.slice(0, 2).map(({ points, shape }) => ({ points, shape, wrist: points[9] })), free = new Set(seen);
      const pairs = tracks.flatMap(track => seen.map(hand => ({ track, hand, far: Math.hypot(track.wrist.x - hand.wrist.x, track.wrist.y - hand.wrist.y) })))
        .filter(({ far }) => far < SAME).sort((a, b) => a.far - b.far);
      const met = new Set();
      const follow = (track, hand) => {
        met.add(track); free.delete(hand);
        const at = aim(hand.points), now_ = holds(measure(hand.shape), track.hold);
        track.votes = now_ === track.hold ? 0 : track.votes + 1;
        if (track.votes >= AGREE) { track.hold = now_; track.votes = 0; }
        Object.assign(track, { x: track.sx(at.x, now), y: track.sy(at.y, now), points: hand.points, wrist: hand.wrist, seen: now });
      };
      for (const { track, hand } of pairs) if (!met.has(track) && free.has(hand)) follow(track, hand);
      for (const hand of [...free]) {
        if (tracks.filter(track => met.has(track) || now - track.seen <= GRACE).length >= 2) continue;
        const track = { id: ++ids, hold: false, votes: 0, sx: steady(), sy: steady(), born: now };
        tracks.push(track); follow(track, hand);
      }
      tracks = tracks.filter(track => now - track.seen <= GRACE);
      return tracks.map(({ id, x, y, hold, points }) => ({ id, x, y, hold, points }));
    },
    clear() { tracks = []; },
  });
}

/** "turn on hand control", "stop hand control", "/hands" → { on }, else null. */
export function parseHandsRequest(content) {
  const text = String(content ?? "").trim().toLowerCase().replace(/[’]/g, "'").replace(/[?!.\s]+$/, "");
  if (!text || text.length > 100) return null;
  const words = text.replace(/^(?:hey |ok |okay )?(?:athena,? )?/, "").replace(/^(?:(?:can|could|would|will) you |please |i want to |i'd like to |let'?s )*/, "").replace(/ please$/, "");
  const thing = "(?:the |my )?(?:hand|gesture)(?:s| controls?| gestures?| tracking)?";
  if (words === "/hands" || kept(`^(?:turn on|switch on|start|enable|open|use) ${thing}$|^turn ${thing} on$`).test(words)
    || /^(?:(?:can i|let me|i) )?(?:control|move|steer|drive) (?:you|this|it|things|everything|the (?:globe|world|constellation|screen)) (?:with|using) (?:my |a )?(?:bare )?hands?$/.test(words)) return { on: true };
  if (kept(`^(?:turn off|switch off|stop|disable|close|end) ${thing}$|^turn ${thing} off$|^(?:turn off|stop) (?:the |my )?(?:camera|webcam)$`).test(words)) return { on: false };
  return null;
}
