// People for the proofs of the rep counter, made from the app's own figure of
// light: its joints become the 33 points the camera worker would find.
import { figureAt, jointsOf, roundOf } from "../ui/workout-figure.mjs";
import { MOVES } from "../ui/workout-moves.mjs";

const BACK = { hip: [-.03, .11], lean: -88, ha: [150, .45], hb: [150, .45], fa: [.46, .05], fb: [.46, .05] };
export const SITUP = { id: "situp", uses: ["core"], poses: [[{ ...BACK, hip: [-.06, .11], lean: -12 }, 1.2, .15], [BACK, 1.2, .25]] };
export const FIGURES = { squat: MOVES.squat, chair: MOVES.situp, lunge: MOVES.lunge, pushup: MOVES.pushup, situp: SITUP, jacks: MOVES.jacks, plank: MOVES.plank };
/** @param joints of workout-figure.mjs  @param far how many metres high the picture is  @returns { points, shape } as the worker posts them */
export function pointsOf(joints, { front = false, far = 2.6, sure = .97, shake = 0, aside = 0 } = {}) {
  const spots = Array(33).fill(null), put = (at, [x, y], z = 0) => { spots[at] = { x, y, z }; }, { a, b } = joints.limbs, deep = front ? 0 : .16;
  for (const [side, limb, z] of [[0, a, -deep], [1, b, deep]]) for (const [at, part] of [[11, "shoulder"], [13, "elbow"], [15, "hand"], [23, "hip"], [25, "knee"], [27, "foot"], [29, "foot"], [31, "toe"]]) put(at + side, limb[part], z);
  const [hx, hy] = joints.head; for (let at = 0; at < 11; at++) put(at, [hx + (front ? (at % 2 ? .04 : -.04) : at === 7 || at === 8 ? 0 : .09), hy], 0); for (let at = 17; at < 23; at++) put(at, (at % 2 ? a : b).hand, 0);
  const jolt = () => (Math.random() - .5) * 2 * shake, shape = spots.map(({ x, y, z }) => ({ x: x - joints.hip[0] + jolt(), y: joints.hip[1] - y + jolt(), z: z + jolt() }));
  return { points: spots.map(({ x, y, z }) => ({ x: .5 + (x + aside) / (far * 4 / 3), y: 1 - (y + .25) / far, z: z / far, visibility: sure })), shape };
}
/** Somebody doing a move, at a moment in seconds. */
export const doing = (id, seconds, more = {}) => pointsOf(figureAt(FIGURES[id], seconds), { front: !!FIGURES[id].front, ...more });
export const roundFor = id => roundOf(FIGURES[id]);
export const standing = () => pointsOf(jointsOf({ hip: [0, .905], lean: 0, fa: [.03, .05], fb: [-.03, .05], ha: [8, .97] }));
