/**
 * BLENDER-1: things Athena can already build in 3D. Pure data and sums.
 *
 * A small local model knows what belongs in a scene, but places raw shapes
 * badly. So these are built here, part by part, at a believable size, and she
 * only says which ones she wants, in what color and where.
 *
 * Sizes are in centimeters: x to the right, y to the back, z up. `at` is the
 * middle of a part's underside. `main` is the color that was asked for.
 */
const part = (shape, size, at, color, finish = "matte", more = {}) => ({ shape, size, at, color, finish, turn: [0, 0, 0], ...more });
const wheel = (r, wide, x, y, up = 0, color = "#22252b") => part("cylinder", [2 * r, 2 * r, wide], [x, y - wide / 2, up + r], color, "matte", { turn: [-90, 0, 0] });
const tube = (path, thick, color, finish) => part("tube", [1, 1, 1], [0, 0, 0], color, finish, { path, thick });
const turned = (profile, color, finish, at = [0, 0, 0]) => part("turned", [1, 1, 1], at, color, finish, { profile });
const outline = (points, deep, at, color, finish, more) => part("outline", [1, deep, 1], at, color, finish, { points, ...more });
const mirrored = (...parts) => parts.flatMap(p => [p, { ...p, at: [-p.at[0], p.at[1], p.at[2]], turn: [p.turn[0], -p.turn[1], -p.turn[2]], ...(p.path ? { path: p.path.map(([x, y, z]) => [-x, y, z]) } : {}) }]);
const circle = (n, r, each) => Array.from({ length: n }, (_, i) => each(r * Math.cos((i + 0.5) / n * 2 * Math.PI), r * Math.sin((i + 0.5) / n * 2 * Math.PI), i));

/** A round, flowing line through a few points of a profile. */
const flowing = (points, steps = 5) => points.flatMap((b, i) => {
  if (i === points.length - 1) return [b];
  const a = points[Math.max(0, i - 1)], c = points[i + 1], d = points[Math.min(points.length - 1, i + 2)];
  return Array.from({ length: steps }, (_, s) => { const t = s / steps; return [0, 1].map(k => { const v = 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); return k ? v : Math.max(0, v); }); });
});
const HEART = Array.from({ length: 48 }, (_, i) => { const t = i / 48 * 2 * Math.PI; return [Math.sin(t) ** 3 / 2, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 17) / 29]; });
const STAR = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.22 : 0.526, t = Math.PI / 2 + i * Math.PI / 5; return [r * Math.cos(t), r * Math.sin(t) + 0.4255]; });
const MOON = [...Array.from({ length: 25 }, (_, i) => { const t = Math.PI / 3 + i / 24 * 4 * Math.PI / 3; return [0.5 * Math.cos(t), 0.5 + 0.5 * Math.sin(t)]; }), ...Array.from({ length: 19 }, (_, i) => { const t = -Math.PI * 0.65 - (i + 1) / 20 * Math.PI * 0.7; return [0.42 + 0.46 * Math.cos(t), 0.5 + 0.46 * Math.sin(t)]; })];
const grow = (points, w, h) => points.map(([x, z]) => [x * w, z * h]);
export const heart = (w, d, h) => outline(grow(HEART, w, h), d, [0, 0, 0]);
export const star = (w, d, h) => outline(grow(STAR, w, h), d, [0, 0, 0]);
export const moon = (w, d, h) => outline(grow(MOON, w, h), d, [0, 0, 0]);
export const roof = (w, d, h) => outline([[-w / 2, 0], [w / 2, 0], [0, h]], d, [0, 0, 0]);

const eyes = (x, y, up, size, color = "#15171c") => mirrored(part("ball", [size, size * 0.6, size], [x, y, up], color, "glossy"));
const leaves = (r, x, y, up, color) => part("ball", [2 * r, 2 * r, 1.8 * r], [x, y, up], color);
const STEEL = "#c3c8cf", GOLD = "#dba52a", WHITE = "#f4f1ea", DARK = "#22252b", BARK = "#6d4a2f", LEAF = "#4c8b3f", GLOW = "#ffd98a", GLASS = "#cfe9f7";

/** name: [other names, default color, default finish, parts(main, finish)] */
const MAKE = {
  mug: ["cup of coffee|coffee cup|coffee mug|tea ?cup|cup of tea|coffee|tea", "#c23a34", "glossy", (c, f) => [turned([[0, 0], [3.6, 0], [4, 0.5], [4, 9.2], [3.85, 9.5], [3.6, 9.2], [3.6, 0.9], [0, 0.8]], c, f), part("cylinder", [7.2, 7.2, 0.2], [0, 0, 8], "#4a2c1a", "glossy"), tube([[3.8, 0, 8], [6.4, 0, 8.4], [7.1, 0, 5], [6.2, 0, 2], [3.8, 0, 2.2]], 1, c, f)]],
  bottle: ["wine bottle|water bottle", "#2f6b46", "glass", (c, f) => [turned([[0, 0], [3.6, 0], [3.8, 0.8], [3.8, 17], [3.4, 19.5], [1.5, 22.5], [1.4, 28], [1.6, 28.2], [1.6, 29.4], [0, 29.4]], c, f), part("cylinder", [7.9, 7.9, 8], [0, 0, 5], WHITE), part("cylinder", [2.6, 2.6, 1.8], [0, 0, 29.4], "#b98a5a", "wood")]],
  vase: ["flower ?vase|pot|urn|jug", "#2f6f8f", "glossy", (c, f) => [turned([[0, 0], ...flowing([[5, 0], [7.5, 4], [9, 11], [7, 19], [4, 24], [4.6, 28]]), ...flowing([[4.2, 28], [3.5, 24], [6.4, 19], [8.3, 11], [6.8, 4.6], [0, 1]])], c, f)]],
  bowl: ["dish", "#d98f4e", "glossy", (c, f) => [turned([[0, 0], [4, 0], [4.4, 1], [9, 5], [11, 9], [10.5, 9.1], [8.5, 5.8], [4, 2], [0, 1.6]], c, f)]],
  table: ["desk|dining table|coffee table", "#94623a", "wood", (c, f) => [...[[-52, -28], [52, -28], [52, 28], [-52, 28]].map(([x, y]) => part("cylinder", [6, 6, 71], [x, y, 0], c, f)), part("box", [120, 70, 4], [0, 0, 71], c, f, { round: true })]],
  chair: ["dining chair|seat|stool", "#94623a", "wood", (c, f) => [...[[-19, -19], [19, -19]].map(([x, y]) => part("cylinder", [4, 4, 44], [x, y, 0], c, f)), ...[-19, 19].map(x => part("cylinder", [4, 4, 92], [x, 19, 0], c, f)), part("box", [46, 46, 4], [0, 0, 43], c, f, { round: true }), ...[58, 72].map(up => part("box", [38, 2.5, 8], [0, 19, up], c, f, { round: true }))]],
  sofa: ["couch|armchair", "#3e6f8a", "matte", (c, f) => [part("box", [190, 85, 26], [0, 0, 12], c, f, { round: true }), part("box", [190, 24, 60], [0, 34, 26], c, f, { round: true }), ...mirrored(part("box", [22, 88, 38], [90, 0, 20], c, f, { round: true }), part("box", [78, 64, 15], [39.5, -9, 37], c, f, { round: true }), part("cylinder", [6, 6, 12], [85, -34, 0], DARK))]],
  lamp: ["desk lamp|table lamp|light", GOLD, "metal", (c, f) => [turned([[0, 0], [9, 0], [9, 1], [3, 2.5], [1, 5], [0.9, 26], [0, 26]], c, f), turned([[13, 24], [7.5, 42], [7.2, 42], [12.6, 24]], "#f5e6c8", "glow")]],
  candle: ["candles", "#f2e6d0", "matte", (c, f) => [part("cylinder", [5, 5, 12], [0, 0, 0], c, f), part("cylinder", [0.4, 0.4, 1.4], [0, 0, 12], DARK), turned([[0, 13], [0.8, 14], [0.9, 15], [0.35, 17], [0, 18]], "#ffb44a", "glow")]],
  book: ["books", "#2d5b8c", "matte", (c, f) => [part("box", [16, 22, 0.5], [0, 0, 0], c, f), part("box", [15.2, 21.2, 2.6], [0.2, 0, 0.5], WHITE), part("box", [16, 22, 0.5], [0, 0, 3.1], c, f), part("box", [0.6, 22, 3.6], [-8, 0, 0], c, f)]],
  house: ["home|cottage|cabin|hut|barn", "#e8d9b8", "matte", (c, f) => [part("box", [600, 500, 320], [0, 0, 0], c, f), outline([[-350, 0], [350, 0], [0, 260]], 560, [0, 0, 320], "#9c3f33"), part("box", [70, 70, 190], [170, 80, 380], "#a35a48"), part("box", [110, 12, 210], [0, -252, 0], "#6b4426", "wood"), part("ball", [12, 12, 12], [38, -262, 100], GOLD, "metal"), ...mirrored(part("box", [120, 10, 110], [190, -250, 115], WHITE), part("box", [102, 12, 92], [190, -252, 124], GLOW, "glow"))]],
  tree: ["trees|oak|apple tree", LEAF, "matte", (c, f) => [turned([[0, 0], [34, 0], [22, 40], [18, 230], [0, 230]], BARK, "matte"), leaves(130, 0, 0, 180, c), leaves(95, 90, -20, 170, c), leaves(95, -85, 25, 190, c), leaves(90, 10, -70, 290, c), leaves(80, -20, 60, 160, c)]],
  pine: ["pine tree|fir(?: tree)?|christmas tree|xmas tree|evergreen", "#2f6b46", "matte", (c, f) => [part("cylinder", [36, 36, 80], [0, 0, 0], BARK), ...[[260, 190, 60], [205, 170, 165], [150, 150, 265]].map(([w, h, up]) => part("cone", [w, w, h], [0, 0, up], c, f))]],
  "palm tree": ["palm", LEAF, "matte", (c, f) => [tube([[0, 0, 0], [12, 0, 150], [40, 0, 300], [80, 0, 420]], 26, "#8a6a48"), ...circle(9, 1, (x, y) => tube([[80, 0, 420], [80 + x * 80, y * 80, 455], [80 + x * 150, y * 150, 415], [80 + x * 185, y * 185, 345]], 13, c, f)), ...circle(3, 16, (x, y) => part("ball", [24, 24, 24], [80 + x, y, 392], "#6b4426"))]],
  flower: ["flowers|daisy|rose|sunflower|tulip", "#e8567a", "matte", (c, f) => [tube([[0, 0, 0], [1, 0, 10], [0, 0, 20], [0, -1, 29]], 1, LEAF), part("ball", [8, 2.6, 3], [4, 0, 9], LEAF, "matte", { turn: [0, -28, 0] }), ...circle(8, 4.6, (x, z) => part("ball", [5.4, 1.8, 5.4], [x, -1.6, 30 + z - 2.7], c, f)), part("ball", [5.4, 3.2, 5.4], [0, -2.4, 27.3], "#f2bd3a")]],
  mushroom: ["toadstool", "#cf3b32", "glossy", (c, f) => [turned([[0, 0], [3.2, 0], [2.6, 2], [2, 8], [0, 8.5]], WHITE, "matte"), turned([[0, 7], ...flowing([[7, 7.2], [7.4, 8], [6.4, 11], [3.6, 13.4], [0, 14.2]])], c, f), ...circle(6, 4.9, (x, y) => part("ball", [2, 2, 1], [x, y, 11.7], WHITE)), part("ball", [2.4, 2.4, 1], [0, 0, 13.6], WHITE)]],
  rock: ["rocks|stone|boulder|cliff|hill", "#7d7a76", "matte", (c, f) => [part("ball", [240, 200, 130], [0, 0, -45], c, f, { rough: true }), part("ball", [130, 120, 80], [85, -50, -22], c, f, { rough: true }), part("ball", [110, 120, 70], [-95, -20, -20], c, f, { rough: true })]],
  island: ["desert island|isle", "#e3c98f", "matte", (c, f) => [turned([[0, 0], ...flowing([[330, 0], [300, 14], [210, 34], [90, 44], [0, 46]])], c, f), turned([[0, 30], ...flowing([[215, 30], [190, 46], [110, 58], [0, 62]])], "#5f9e46", "matte")]],
  campfire: ["camp ?fire|fire|bonfire|fireplace|flames?", "#ff7a1c", "glow", (c, f) => [...circle(10, 44, (x, y, i) => part("ball", [22, 20, 17], [x, y, -3], i % 2 ? "#7d7a76" : "#6b6864")), ...[0, 60, 120].map(a => part("cylinder", [11, 11, 74], [-35 * Math.cos(a * Math.PI / 180), -35 * Math.sin(a * Math.PI / 180), 6], "#6b4426", "wood", { turn: [0, 72, a] })), turned([[0, 10], ...flowing([[13, 12], [18, 24], [12, 46], [4, 68], [0, 84]])], c, f), ...circle(5, 15, (x, y, i) => turned([[0, 0], ...flowing([[7, 2], [9, 12], [5, 28], [0, 40 + i % 3 * 8]])], c, f, [x, y, 10])), turned([[0, 0], ...flowing([[7, 2], [9, 10], [5, 24], [0, 38]])], "#ffd35a", "glow", [0, -13, 10])]],
  fence: ["picket fence|fences|gate", WHITE, "matte", (c, f) => [...Array.from({ length: 11 }, (_, i) => outline([[-9, 0], [9, 0], [9, 82], [0, 96], [-9, 82]], 4, [(i - 5) * 30, 0, 0], c, f)), ...[24, 62].map(up => part("box", [330, 4, 9], [0, 4, up], c, f))]],
  cloud: ["clouds", "#ffffff", "matte", (c, f) => [part("ball", [120, 80, 70], [0, 0, 0], c, f), part("ball", [80, 66, 52], [62, -4, 0], c, f), part("ball", [84, 66, 54], [-60, 4, 0], c, f), part("ball", [76, 66, 66], [18, -8, 26], c, f)]],
  mountain: ["mountains|volcano", "#6d7683", "matte", (c, f) => [part("cone", [900, 800, 620], [0, 0, 0], c, f), part("cone", [600, 560, 400], [330, 60, 0], c, f), turned([[0, 0], [148, -10], [0, 206]], "#ffffff", "matte", [0, 0, 420])]],
  lighthouse: ["light ?house", "#c8372f", "matte", (c, f) => [turned([[0, 0], [170, 0], [118, 700], [0, 700]], WHITE, "matte"), ...[[90, 210], [390, 210]].map(([up, h]) => turned([[0, up], [170 - up * 0.0743 + 3, up], [170 - (up + h) * 0.0743 + 3, up + h], [0, up + h]], c, f)), part("cylinder", [300, 300, 22], [0, 0, 700], DARK), part("ring", [296, 296, 8], [0, 0, 770], DARK), ...circle(12, 144, (x, y) => part("cylinder", [6, 6, 52], [x, y, 722], DARK)), part("cylinder", [150, 150, 130], [0, 0, 722], GLASS, "glass"), part("ball", [80, 80, 80], [0, 0, 742], GLOW, "glow"), turned([[0, 852], [100, 852], [60, 910], [0, 960]], c, f), part("box", [64, 20, 120], [0, -166, 0], "#5a3a22", "wood")]],
  castle: ["palace|fortress|fort", "#b9b2a4", "matte", (c, f) => [part("box", [520, 400, 260], [0, 0, 0], c, f), ...[-210, -126, -42, 42, 126, 210].map(x => part("box", [44, 40, 40], [x, -180, 260], c, f)), ...[[-270, -200], [270, -200], [270, 200], [-270, 200]].flatMap(([x, y]) => [part("cylinder", [150, 150, 390], [x, y, 0], c, f), part("cylinder", [172, 172, 34], [x, y, 372], c, f), part("cone", [186, 186, 170], [x, y, 406], "#2f5d8c")]), part("cylinder", [190, 190, 470], [0, 60, 0], c, f), part("cone", [230, 230, 210], [0, 60, 470], "#2f5d8c"), part("box", [120, 20, 130], [0, -196, 0], "#5a3a22", "wood"), part("cylinder", [118, 118, 20], [0, -185, 130], "#5a3a22", "wood", { turn: [90, 0, 0] })]],
  rocket: ["rocket ?ship|space ?ship|spacecraft", "#d23b34", "glossy", (c, f) => [turned([[0, 40], ...flowing([[40, 40], [60, 110], [66, 200], [54, 300], [30, 372], [0, 410]])], WHITE, "glossy"), turned([[0, 330], ...flowing([[46.6, 331], [32, 371], [17, 397], [0, 414]])], c, f), turned([[0, 14], [34, 14], [42, 42], [0, 42]], STEEL, "metal"), part("ring", [54, 54, 12], [0, -55, 215], STEEL, "metal", { turn: [84, 0, 0] }), part("ball", [42, 20, 42], [0, -61, 199], "#6db9e8", "glossy"), ...[90, 210, 330].map(a => outline([[50, 130], [112, 60], [112, 0], [98, 0], [40, 62]], 9, [0, 0, 0], c, f, { turn: [0, 0, a] })), turned([[0, -34], [12, -12], [25, 14], [0, 14]], "#ffa63a", "glow")]],
  car: ["cars|truck|taxi|sports car|race ?car", "#c8372f", "glossy", (c, f) => [part("box", [400, 172, 58], [0, 0, 34], c, f, { round: true }), part("box", [214, 150, 62], [-14, 0, 82], c, f, { round: true }), part("box", [186, 153, 38], [-14, 0, 94], "#1d2a38", "glossy", { round: true }), part("box", [217, 128, 36], [-14, 0, 94], "#1d2a38", "glossy", { round: true }), ...[-122, 122].flatMap(x => [-78, 78].flatMap(y => [wheel(35, 26, x, y), wheel(19, 28, x, y, 16, STEEL)])), ...[-52, 52].flatMap(y => [part("ball", [14, 30, 20], [196, y, 58], "#fff3cf", "glow"), part("ball", [12, 28, 16], [-197, y, 60], "#e0392f", "glossy")])]],
  balloon: ["balloons", "#d8425a", "glossy", (c, f) => [turned(flowing([[0, 60], [2, 60.4], [6, 65], [12, 74], [14.5, 84], [13, 93], [8, 99.5], [0, 102]]), c, f), turned([[0, 57.6], [2.4, 57.6], [0.7, 60.4], [0, 60.4]], c, f), tube([[0, 0, 58], [1.6, 0, 42], [-1.6, 0, 22], [0, 0, 0]], 0.5, WHITE)]],
  boat: ["sail ?boat|ship|yacht", "#b5472f", "glossy", (c, f) => [part("boat", [320, 120, 70], [0, 0, 0], c, f), part("cylinder", [9, 9, 330], [10, 0, 45], BARK, "wood"), outline([[0, 0], [135, 0], [0, 255]], 3, [22, 0, 95], WHITE), outline([[0, 0], [-105, 0], [0, 215]], 3, [2, 0, 95], "#f0dfc0"), part("cylinder", [6, 6, 145], [20, 0, 92], BARK, "wood", { turn: [0, 90, 0] })]],
  robot: ["android|bot", "#6fb2d6", "glossy", (c, f) => [part("box", [46, 34, 48], [0, 0, 32], c, f, { round: true }), part("box", [58, 42, 42], [0, 0, 88], c, f, { round: true }), part("cylinder", [16, 16, 10], [0, 0, 79], STEEL, "metal"), part("box", [46, 4, 27], [0, -20.5, 95], "#16202c", "glossy", { round: true }), ...mirrored(part("ball", [10, 4, 12], [11, -22.5, 103], "#7df0ff", "glow"), part("cylinder", [10, 10, 6], [28, 0, 109], STEEL, "metal", { turn: [0, 90, 0] }), part("capsule", [13, 13, 40], [31, 0, 38], c, f, { turn: [0, -10, 0] }), part("ball", [16, 16, 16], [32, 0, 28], STEEL, "metal"), part("cylinder", [14, 14, 26], [12, 0, 8], STEEL, "metal"), part("box", [20, 30, 11], [12, -3, 0], c, f, { round: true })), part("cylinder", [2.4, 2.4, 14], [0, 0, 130], STEEL, "metal"), part("ball", [8, 8, 8], [0, 0, 143], "#ff6a4d", "glow"), part("ball", [11, 5, 11], [0, -18, 56], "#ff6a4d", "glow")]],
  snowman: ["snow ?man", "#ffffff", "matte", (c, f) => [part("ball", [80, 80, 72], [0, 0, 0], c, f), part("ball", [58, 58, 54], [0, 0, 60], c, f), part("ball", [42, 42, 40], [0, 0, 104], c, f), part("cone", [6, 6, 18], [0, -19, 122], "#ee7d2b", "matte", { turn: [90, 0, 0] }), ...eyes(7, -18, 128, 5), ...[72, 86, 98].map((up, i) => part("ball", [5, 4, 5], [0, [-28.5, -28.5, -23][i], up], DARK)), part("cylinder", [46, 46, 3], [0, 0, 140], DARK), part("cylinder", [30, 30, 26], [0, 0, 143], DARK), part("cylinder", [31, 31, 5], [0, 0, 143], "#c8372f"), part("ring", [44, 44, 9], [0, 0, 104], "#c8372f"), ...mirrored(tube([[25, 0, 88], [42, -2, 100], [58, -4, 114]], 3, BARK), tube([[48, -2, 105], [60, -3, 104]], 2, BARK))]],
  cake: ["birthday cake|wedding cake", "#f3b7c6", "glossy", (c, f) => [part("cylinder", [36, 36, 1.2], [0, 0, 0], WHITE, "glossy"), part("cylinder", [30, 30, 10], [0, 0, 1.2], "#f7ead2", "matte"), turned([[0, 9], [15.2, 9], [15.8, 10.2], [15.2, 11.8], [0, 12]], c, f), part("cylinder", [20, 20, 8], [0, 0, 12], "#f7ead2", "matte"), turned([[0, 19], [10.2, 19], [10.8, 20.2], [10.2, 21.6], [0, 21.8]], c, f), ...circle(14, 14, (x, y) => part("ball", [2.6, 2.6, 2.6], [x, y, 11.4], WHITE, "glossy")), ...circle(6, 7, (x, y, i) => [part("cylinder", [1, 1, 6], [x, y, 21.6], ["#6fb2d6", "#f2bd3a", "#8fc36b"][i % 3], "glossy"), turned([[0, 0], [0.55, 0.7], [0.2, 2], [0, 2.4]], "#ffb44a", "glow", [x, y, 27.8])]).flat()]],
  donut: ["doughnut|donuts", "#f08bb0", "glossy", (c, f) => [part("ring", [10, 10, 3.4], [0, 0, 0], "#d69a54"), part("ring", [9.6, 9.6, 2.9], [0, 0, 0.85], c, f), ...circle(26, 1, (x, y, i) => part("capsule", [0.22, 0.22, 0.9], [x * (3 + i * 7 % 5 * 0.17), y * (3 + i * 7 % 5 * 0.17), 3.64 - Math.abs(i * 7 % 5 - 2) * 0.05], ["#ffffff", "#f2bd3a", "#6fc3e8", "#8fd06b"][i % 4], "glossy", { turn: [90, 0, i * 67] }))]],
  gift: ["present|gift ?box", "#c8372f", "glossy", (c, f) => [part("box", [24, 24, 18], [0, 0, 0], c, f), part("box", [26, 26, 5], [0, 0, 18], c, f), part("box", [4, 26.6, 23.5], [0, 0, 0], GOLD, "metal"), part("box", [26.6, 4, 23.5], [0, 0, 0], GOLD, "metal"), ...mirrored(tube([[0, 0, 23], [7, 0, 30], [12, 0, 28], [9, 0, 24], [0, 0, 23.4]], 2, GOLD, "metal"))]],
  crown: ["tiara", GOLD, "metal", (c, f) => [part("ring", [20, 20, 2.4], [0, 0, 0], c, f), turned([[9.2, 1], [9.9, 9], [9.6, 9], [8.9, 1]], c, f), ...circle(8, 9.7, (x, y, i) => [part("cone", [5.4, 1.6, 7], [x, y, 8.4], c, f, { turn: [0, 0, (i + 0.5) * 45 + 90] }), part("ball", [2, 2, 2], [x, y, 15], ["#d8323c", "#2f7fd6"][i % 2], "glossy"), part("ball", [2.6, 2.6, 2.6], [x * 0.99, y * 0.99, 3.6], ["#2f7fd6", "#d8323c"][i % 2], "glossy")]).flat()]],
  trophy: ["award|prize|gold cup", GOLD, "metal", (c, f) => [part("box", [14, 14, 6], [0, 0, 0], "#2a2320", "wood"), turned([[0, 6], [5, 6], ...flowing([[4.6, 7], [1.2, 9], [1, 14], [2.2, 16], [6.4, 20], [8, 27], [8.6, 34]]), [8, 34], [7.2, 27], [5.6, 21], [0, 18]], c, f), ...mirrored(tube([[7.6, 0, 31], [13, 0, 32], [13, 0, 25], [6.8, 0, 22]], 1.2, c, f)), outline(grow(STAR, 6, 6), 1, [0, -8, 25], c, f, { turn: [8, 0, 0] })]],
  sword: ["knife|dagger", STEEL, "metal", (c, f) => [outline([[-3, 0], [3, 0], [2.5, 78], [0, 88], [-2.5, 78]], 1, [0, 0, 24], c, f), part("box", [22, 3.6, 3.6], [0, 0, 21], GOLD, "metal", { round: true }), part("cylinder", [3.2, 3.2, 17], [0, 0, 4.5], "#5a2f22"), part("ball", [5, 5, 5], [0, 0, 0], GOLD, "metal")]],
  "diamond ring": ["engagement ring|wedding ring|gold ring", GOLD, "metal", (c, f) => [part("ring", [2.1, 2.1, 0.2], [0, 0.1, 1.05], c, f, { turn: [90, 0, 0] }), turned([[0, 2.0], [0.16, 2.06], [0.3, 2.3], [0.24, 2.3], [0, 2.12]], c, f), part("gem", [0.8, 0.8, 0.6], [0, 0, 2.14], "#eaf6ff", "glass")]],
  gem: ["diamond|jewel|crystal|ruby|emerald|sapphire", "#8fd8ff", "glass", (c, f) => [part("gem", [10, 10, 7.4], [0, 0, 0], c, f)]],
  planet: ["saturn|world|globe", "#d9a05f", "marble", (c, f) => [part("ball", [100, 100, 100], [0, 0, 20], c, f), part("disc", [230, 230, 3], [0, 0, 68.5], "#e6cfa4", "matte", { turn: [16, 14, 0] })]],
  cat: ["kitten|kitty", "#e0944a", "matte", (c, f) => [turned([[0, 0], ...flowing([[11, 0], [12, 5], [9.6, 14], [6.4, 23], [0, 26]])], c, f), part("ball", [19, 17, 16], [0, -2, 22], c, f), ...mirrored(part("pyramid", [6.4, 3.6, 7.5], [5.6, -1, 34.4], c, f, { turn: [0, 14, 0] }), part("pyramid", [3.8, 1.6, 5], [5.5, -2.6, 34.8], "#f3b9b0", "matte", { turn: [0, 14, 0] }), part("ball", [6, 9, 5], [5, -9.5, 0], c, f), part("ball", [3.4, 1.8, 4.2], [4.2, -9.7, 29], "#2f6b46", "glossy"), part("ball", [1.6, 1.2, 3], [4.2, -10.5, 29.6], DARK, "glossy")), part("ball", [7.6, 5, 5], [0, -9, 24], WHITE), part("ball", [2.2, 1.6, 1.6], [0, -11.4, 27.4], "#e0707a", "glossy"), part("ball", [12, 6, 15], [0, -8, 4], WHITE), tube([[8, 6, 3], [17, 5, 4], [20, 2, 12], [16, 2, 20]], 4, c, f)]],
  dog: ["puppy", "#a8703f", "matte", (c, f) => [turned([[0, 0], ...flowing([[12, 0], [13, 6], [10.5, 16], [7, 25], [0, 28]])], c, f), part("ball", [21, 19, 18], [0, -2, 24], c, f), ...mirrored(part("ball", [5, 8, 14], [10.6, -1, 23], "#6d4424", "matte", { turn: [0, -10, 0] }), part("ball", [7, 11, 5.6], [5.8, -11, 0], c, f), part("ball", [3.2, 1.8, 3.6], [4.6, -10.4, 33.4], DARK, "glossy")), part("ball", [11, 11, 8.4], [0, -10, 25.6], "#e9cfa8"), part("ball", [4.4, 3, 3.2], [0, -15, 30.4], DARK, "glossy"), part("ball", [4, 4, 2], [0, -13.6, 24.6], "#e0707a", "glossy"), part("ring", [16.4, 16.4, 2.4], [0, -0.4, 22], "#c8372f", "glossy"), part("cylinder", [4, 4, 0.8], [0, -8.8, 20], GOLD, "metal", { turn: [90, 0, 0] }), tube([[0, 10, 4], [2, 17, 8], [6, 19, 16]], 4, c, f)]],
  duck: ["rubber duck|ducks|chick|bird", "#f7c82e", "glossy", (c, f) => [part("ball", [16, 21, 12], [0, 2, 0], c, f), part("ball", [11.6, 11.6, 11], [0, -4, 10], c, f), part("ball", [6, 7, 2.4], [0, -11, 13.4], "#ee7d2b", "glossy"), part("cone", [6, 6, 7], [0, 11, 6.5], c, f, { turn: [-38, 0, 0] }), ...mirrored(part("ball", [4, 12, 7.4], [7.4, 3, 3.6], c, f), part("ball", [1.9, 1.4, 2.2], [3.2, -8.8, 16.2], DARK, "glossy"))]],
  penguin: ["penguins", "#262c38", "glossy", (c, f) => [part("ball", [38, 34, 56], [0, 0, 3], c, f), part("ball", [30, 20, 46], [0, -9.5, 4], WHITE), part("ball", [27, 26, 25], [0, 0, 49], c, f), ...mirrored(part("ball", [12, 7, 13], [4.8, -9.4, 55], WHITE), part("ball", [3, 2, 3.6], [4.6, -13, 60.5], DARK, "glossy"), part("ball", [6, 14, 34], [19, 0, 16], c, f, { turn: [0, -14, 0] }), part("ball", [13, 18, 5], [8, -7, 0], "#f0952b", "glossy")), part("cone", [7, 5, 9], [0, -11.5, 57.4], "#f0952b", "glossy", { turn: [90, 0, 0] })]],
};
export const THINGS = Object.freeze(Object.keys(MAKE));
export const SHAPES_3D = Object.freeze(["box", "round box", "ball", "half ball", "cylinder", "cone", "pyramid", "roof", "ring", "wheel", "capsule", "heart", "star", "moon", "letters"]);
const NAMES = THINGS.map(name => [name, new RegExp(`^(?:${name}s?|${MAKE[name][0]})$`, "i")]);
/** The name in the list for "kitten" or "coffee mug", or "". */
export const thingNamed = word => NAMES.find(([, words]) => words.test(String(word ?? "").trim()))?.[0] ?? "";

/** The parts of a thing, in the color and finish that were asked for. */
export function buildThing(name, color = "", finish = "") {
  const [, own, sheen, parts] = MAKE[name];
  return parts(color || own, finish || sheen);
}

/** One plain shape of a given width, depth and height. */
export function buildShape(shape, [w, d, h], color, finish, text = "") {
  const one = (kind, more) => [part(kind, [w, d, h], [0, 0, 0], color, finish, more)];
  if (shape === "round box") return one("box", { round: true });
  if (shape === "half ball") return [turned([[0, 0], ...Array.from({ length: 13 }, (_, i) => [w / 2 * Math.cos(i * Math.PI / 24), h * Math.sin(i * Math.PI / 24)])], color, finish)];
  // A wheel stands up. The thin side says which way it rolls.
  if (shape === "wheel") return w < d ? [part("cylinder", [h, d, w], [-w / 2, 0, h / 2], color, finish, { turn: [0, 90, 0] })] : [part("cylinder", [w, h, d], [0, d / 2, h / 2], color, finish, { turn: [90, 0, 0] })];
  if (["heart", "star", "moon", "roof"].includes(shape)) return [{ ...{ heart, star, moon, roof }[shape](w, d, h), color, finish }];
  if (shape === "letters") return one("text", { text });
  return one(shape);
}

/** Lowest and highest corner of some parts. */
export function boundsOf(parts) {
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) {
    let xs, ys, zs;
    if (p.path) { const r = p.thick / 2, on = i => p.path.map(q => q[i]); [xs, ys, zs] = [0, 1, 2].map(i => [Math.min(...on(i)) - r, Math.max(...on(i)) + r]); }
    else if (p.profile) { const r = Math.max(...p.profile.map(q => q[0])), up = p.profile.map(q => q[1]); xs = ys = [-r, r]; zs = [Math.min(...up), Math.max(...up)]; }
    else if (p.points) { const on = i => p.points.map(q => q[i]); xs = [Math.min(...on(0)), Math.max(...on(0))]; ys = [-p.size[1] / 2, p.size[1] / 2]; zs = [Math.min(...on(1)), Math.max(...on(1))]; }
    else { xs = [-p.size[0] / 2, p.size[0] / 2]; ys = [-p.size[1] / 2, p.size[1] / 2]; zs = [0, p.size[2]]; }
    const [a, b, c] = p.turn.map(t => t * Math.PI / 180);
    for (const x of xs) for (const y of ys) for (const z of zs) {
      const y1 = y * Math.cos(a) - z * Math.sin(a), z1 = y * Math.sin(a) + z * Math.cos(a), x2 = x * Math.cos(b) + z1 * Math.sin(b), z2 = -x * Math.sin(b) + z1 * Math.cos(b);
      [x2 * Math.cos(c) - y1 * Math.sin(c) + p.at[0], x2 * Math.sin(c) + y1 * Math.cos(c) + p.at[1], z2 + p.at[2]].forEach((v, i) => { low[i] = Math.min(low[i], v); high[i] = Math.max(high[i], v); });
    }
  }
  return { low, high };
}
export function scaled(parts, s) {
  const by = list => list.map(v => v * s);
  return parts.map(p => ({ ...p, size: by(p.size), at: by(p.at), ...(p.path ? { path: p.path.map(by), thick: p.thick * s } : {}), ...(p.profile ? { profile: p.profile.map(by) } : {}), ...(p.points ? { points: p.points.map(by) } : {}) }));
}
