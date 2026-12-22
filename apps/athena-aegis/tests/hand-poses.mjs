// HANDS-1: drawn hands for the tests. Points are x, y in hundredths of a square.
const from = list => list.map(([x, y]) => ({ x: x / 100, y: y / 100, z: 0 }));
export const POSES = Object.freeze({
  open: from([[50, 92], [38, 84], [28, 72], [20, 62], [13, 54], [38, 54], [34, 38], [32, 27], [30, 17], [49, 51], [49, 33], [49, 21], [49, 10], [60, 54], [63, 37], [65, 26], [66, 16], [69, 60], [76, 48], [80, 40], [84, 32]]),
  pinch: from([[50, 92], [39, 85], [29, 74], [24, 62], [27, 49], [40, 56], [33, 42], [28, 40], [26, 46], [50, 53], [52, 35], [53, 23], [54, 13], [60, 56], [65, 40], [68, 29], [70, 19], [69, 62], [77, 51], [82, 43], [86, 36]]),
  fist: from([[50, 92], [38, 86], [32, 76], [36, 68], [44, 66], [38, 54], [37, 44], [40, 54], [42, 62], [49, 51], [49, 41], [50, 53], [50, 62], [60, 54], [61, 45], [60, 56], [59, 64], [69, 60], [70, 52], [68, 60], [66, 66]]),
});
/** One hand as the tracker reports it, its knuckles at (x, y) of the screen, both 0 to 1. */
export function handAt(pose, x, y, reach, size = .3) {
  const shape = POSES[pose], mid = [5, 9, 13, 17].reduce((sum, i) => ({ x: sum.x + shape[i].x / 4, y: sum.y + shape[i].y / 4 }), { x: 0, y: 0 });
  const cx = 1 - (reach.left + x * (reach.right - reach.left)), cy = reach.top + y * (reach.bottom - reach.top);
  return { shape, points: shape.map(p => ({ x: cx + (p.x - mid.x) * size, y: cy + (p.y - mid.y) * size, z: 0 })) };
}
