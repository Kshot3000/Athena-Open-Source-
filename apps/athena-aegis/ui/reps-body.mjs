/**
 * REP-COUNT-1: the person in front of the camera as the body of light that
 * also shows the workouts. The camera's 33 points become the joints that
 * workout-figure.mjs draws; the picture itself is not needed for it.
 */
import { drawFigure } from "./workout-figure.mjs";
import { LIMBS } from "./reps-count.mjs";

const mean = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// Far below the picture: the figure lays hands and feet flat that touch its own floor, and here nobody knows where that is.
const FLOOR = 20_000;
/** How large somebody is drawn: dots for each metre of the body, from everything that is seen of it. */
export function scaleOf(spots, shape) {
  let dots = 0, metres = 0; for (const [a, b] of [...LIMBS, [11, 23], [12, 24]]) { dots += far(spots[a], spots[b]); metres += far(shape[a], shape[b]); }
  return metres > .2 ? dots / metres : 0;
}
/** Whether the chest looks at the camera; it stays as it was in between, so that the body does not flicker. */
export function facesMe(shape, before) {
  const wide = far(shape[11], shape[12]) + far(shape[23], shape[24]), tall = far(mean(shape[11], shape[12]), mean(shape[23], shape[24])) || .01, share = wide / tall;
  return share > (before ? .62 : .86);
}
/**
 * @param spots the 33 points in dots of the canvas, as they are to be seen
 * @returns joints for drawFigure, and whether they are turned round because its side view looks to the right
 */
export function bodyOf(spots, scale, front) {
  const nose = spots[0], ears = mean(spots[7], spots[8]), neck = mean(spots[11], spots[12]), hip = mean(spots[23], spots[24]);
  const lies = Math.abs(neck.x - hip.x) > Math.abs(neck.y - hip.y), toes = mean(spots[31], spots[32]), heels = mean(spots[29], spots[30]), ahead = nose.x - ears.x;
  // Somebody who lies looks where the nose points from the back, up or down; the toes tell it for one who stands.
  const turned = !front && (lies ? neck.x < hip.x === nose.y > ears.y : Math.abs(ahead) > scale * .02 ? ahead < 0 : toes.x < heels.x);
  const at = ({ x, y }) => [(turned ? -x : x) / scale, (FLOOR - y) / scale], limb = side => ({ shoulder: at(spots[11 + side]), elbow: at(spots[13 + side]), hand: at(spots[15 + side]), hip: at(spots[23 + side]), knee: at(spots[25 + side]), foot: at(spots[27 + side]), toe: at(spots[31 + side]) });
  // From the front the first limbs are the ones at the right; from the side the ones nearer to the camera.
  const first = front ? spots[11].x + spots[23].x > spots[12].x + spots[24].x ? 0 : 1 : (spots[11].z ?? 0) + (spots[23].z ?? 0) < (spots[12].z ?? 0) + (spots[24].z ?? 0) ? 0 : 1;
  const top = at(neck), low = at(hip), head = at(front ? mean(nose, ears) : ears);
  return { turned, joints: { hip: low, neck: top, head: [head[0], head[1] + .02], belly: [(top[0] + low[0]) / 2, (top[1] + low[1]) / 2], limbs: { a: limb(first), b: limb(1 - first) } } };
}
/** Draws them where they are. `uses` lights the muscles at work. */
export function drawBody(c, spots, shape, front, uses, alpha = 1) {
  const scale = scaleOf(spots, shape); if (!(scale > 10)) return; const { joints, turned } = bodyOf(spots, scale, front);
  c.save(); if (turned) c.scale(-1, 1); drawFigure(c, joints, { x: 0, floor: FLOOR, scale, front, turn: front ? -Math.PI / 2 : 0, pitch: 0 }, { uses, alpha }); c.restore();
}
