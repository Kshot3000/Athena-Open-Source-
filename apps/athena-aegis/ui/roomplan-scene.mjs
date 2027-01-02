/**
 * ROOM-PLAN-1: the same room with walls, light and furniture, seen from above
 * like a doll's house or from where the door is. Everything is built from
 * plain shapes here; no model files. It draws only while something moves.
 * three.js (MIT). Lengths come in centimeters and are drawn in meters.
 */
import { pixelsFor } from "./light.mjs";
import { wallLong, wallSpot } from "./roomplan-logic.mjs";
import { finishing, starfield } from "./stage-kit.mjs";

const HIGH = 2.44, THICK = .1, LOW = .09, DOOR = 2.03, SILL = .85, HEAD = 2.1, EYES = 1.55, LAMPS = 3;
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const C = Object.freeze({ wall: "#e6e1d6", trim: "#f6f3ea", oak: "#b98552", walnut: "#7b5136", dark: "#3b2a20", white: "#f1efe9", linen: "#ece5d6", blue: "#3f6fa3", sofa: "#5d7f9f", cushion: "#7b9cba", mustard: "#c9963f", grey: "#8b9097", steel: "#b9c0c7", black: "#14171c", leaf: "#4c8a52", clay: "#b9694a", rug: "#a9583f", rugIn: "#d9c3a0", quilt: "#4c6f96", pillow: "#fbf8f0", water: "#7fb9d6", marble: "#dcdad3" });

/** ROOM-STAGE-1: every kind of room has its own paint on the walls and its own cloth at the windows. */
const DRESS = Object.freeze({ living: ["#e0d2b8", "#47688a"], bedroom: ["#b8c9cf", "#e9dfcc"], kids: ["#f0d9a4", "#5f9a93"], dining: ["#cfa98c", "#efe3cf"], kitchen: ["#d5dcc8", "#efe8d8"], office: ["#a9b9a6", "#e6dcc8"], bath: ["#b3d3d8", "#f1ece0"], empty: [C.wall, C.linen] }), BRASS = "#d6ab52", brass = { metal: .55, rough: .3 };
const AHEAD = Object.freeze([0, -Math.PI / 2, Math.PI, Math.PI / 2]);

/** What a thing is made of: [shape, x, y, z, w, h, d, color, more] in meters, y its lower side, its back toward -z. Tested without a screen. */
export function partsIn({ kind, w: wide, d: deep, h: high }) {
  const w = wide / 100, d = deep / 100, h = high / 100, b = -d / 2, out = [], box = (x, y, z, sx, sy, sz, color, more) => out.push(["box", x, y, z, sx, sy, sz, color, more]), rod = (x, y, z, across, tall, color, more) => out.push(["rod", x, y, z, across, tall, across, color, more]), ball = (x, y, z, sx, sy, sz, color, more) => out.push(["ball", x, y, z, sx, sy, sz, color, more]);
  const legs = (tall, inset, color, thick = .05) => { for (const a of [-1, 1]) for (const c of [-1, 1]) box(a * (w / 2 - inset), 0, c * (d / 2 - inset), thick, tall, thick, color); }, soft = { round: .045, rough: .95 };
  const sofa = seats => { const arm = Math.min(.17, w * .17), back = Math.min(.22, d * .27), seat = h * .5; box(0, .07, 0, w, seat - .16, d, C.sofa, soft); box(0, .1, b + back / 2, w, h - .1, back, C.sofa, soft); for (const a of [-1, 1]) box(a * (w / 2 - arm / 2), .07, 0, arm, h * .66, d, C.sofa, soft); const one = (w - 2 * arm) / seats; for (let at = 0; at < seats; at++) { const x = -w / 2 + arm + one * (at + .5); box(x, seat - .12, back / 2 - .01, one - .015, .16, d - back - .03, C.cushion, soft); box(x, seat + .02, b + back + .06, one - .03, h - seat - .02, .14, C.cushion, soft); } };
  const chest = (rows, cols, body, front = body) => { box(0, .05, 0, w, h - .05, d, body, { round: .008 }); box(0, 0, -.02, w - .06, .05, d - .08, C.dark); const tall = (h - .1) / rows, one = (w - .03) / cols; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const x = -w / 2 + .015 + one * (c + .5), y = .07 + tall * r; box(x, y, d / 2 + .004, one - .014, tall - .014, .018, front, { round: .004 }); box(x, y + tall / 2 - .008, d / 2 + .02, Math.min(.12, one * .3), .012, .014, C.steel, { metal: .8, rough: .35 }); } };
  const bed = (base, from = 0) => { const pillows = w > 1.2 ? 2 : 1, one = w / pillows; box(0, from + .08, 0, w, .2, d, C.oak, { round: .01 }); box(0, from + .26, .02, w - .05, base, d - .08, C.linen, { round: .05, rough: .95 }); box(0, from + .3, d * .16, w + .01, base - .01, d * .68 - .02, C.quilt, { round: .05, rough: 1 }); box(0, from + .3 + base - .055, -d * .16, w + .012, .06, .16, C.white, { round: .025, rough: 1 }); for (let at = 0; at < pillows; at++) box(-w / 2 + one * (at + .5), from + .25 + base, b + .3, one - .12, .12, .38, C.pillow, { round: .055, rough: 1 }); };
  const top = (thick, color) => box(0, h - thick, 0, w, thick, d, color, { round: .008, rough: .5 }), kitchen = () => { chest(1, Math.max(1, Math.round(w / .45)), C.white); box(0, h - .035, .008, w, .035, d + .016, C.marble, { round: .004, rough: .25 }); };
  switch (kind) {
    case "sofa": sofa(w > 1.75 ? 3 : 2); break; case "loveseat": sofa(2); break;
    case "armchair": sofa(1); for (const part of out) part[7] = part[7] === C.sofa ? C.mustard : "#d9aa58"; break;
    case "corner": { const deep = Math.min(.914, d, w), back = .22, seat = h * .5, side = -w / 2; box(0, .07, b + deep / 2, w, seat - .16, deep, C.sofa, soft); box(side + deep / 2, .07, b + deep + (d - deep) / 2 - .02, deep, seat - .16, d - deep + .04, C.sofa, soft); box(0, .1, b + back / 2, w, h - .1, back, C.sofa, soft); box(side + back / 2, .1, 0, back, h - .1, d, C.sofa, soft); box(w / 2 - .08, .07, b + deep / 2, .16, h * .66, deep, C.sofa, soft); const long = w - back - .18; for (let at = 0; at < 3; at++) box(side + back + long * (at + .5) / 3, seat - .12, b + back + (deep - back) / 2, long / 3 - .015, .16, deep - back - .03, C.cushion, soft); if (d > deep + .2) box(side + back + (deep - back) / 2, seat - .12, b + deep + (d - deep) / 2, deep - back - .03, .16, d - deep - .05, C.cushion, soft); break; }
    case "coffee": top(.04, C.walnut); box(0, .12, 0, w - .12, .02, d - .12, C.walnut); legs(h - .04, .05, C.dark, .045); break;
    case "tv": chest(1, 3, C.walnut); box(0, h, 0, .4, .02, .18, C.black); box(0, h + .02, 0, .06, .06, .04, C.black); box(0, h + .07, 0, Math.min(w * .92, 1.45), Math.min(w * .92, 1.45) * .56, .035, C.black, { round: .006, rough: .2, screen: true }); break;
    case "bookcase": { for (const a of [-1, 1]) box(a * (w / 2 - .012), 0, 0, .024, h, d, C.walnut); box(0, 0, b + .006, w, h, .012, C.walnut); const rows = Math.max(2, Math.round(h / .34)), books = ["#a94f3c", "#3f6fa3", "#d8b45a", "#4c8a52", "#efe6d2", "#6b4a7a", "#2f4a63"]; for (let r = 0; r <= rows; r++) box(0, r === rows ? h - .024 : r * h / rows, 0, w - .03, .024, d, C.walnut); for (let r = 0; r < rows; r++) for (let x = -w / 2 + .04, at = r * 3; x < w / 2 - .09 - (r * 7 % 5) * .06; at++) { const thick = .03 + (at * 7 % 5) * .008; box(x + thick / 2, r * h / rows + .024, -.01, thick - .003, h / rows * (.6 + (at * 5 % 4) * .07), d * .7, books[at % books.length]); x += thick; } break; }
    case "piano": box(0, 0, b + d * .22, w, h, d * .44, C.black, { round: .01, rough: .18 }); box(0, h * .5, d * .1, w, .12, d * .72, C.black, { round: .01, rough: .18 }); box(0, h * .5 + .12, d * .24, w - .12, .015, d * .36, C.white, { rough: .3 }); for (let at = 0; at < 20; at++) if (at % 7 !== 2 && at % 7 !== 6) box(-w / 2 + .1 + (w - .2) * at / 19, h * .5 + .135, d * .18, .014, .012, d * .2, C.black); for (const a of [-1, 1]) box(a * (w / 2 - .04), 0, d * .4, .06, h * .5, .06, C.black); break;
    case "king": case "queen": case "full": case "twin": bed(Math.max(.16, h - .34)); box(0, 0, b + .025, w + .04, h + .42, .05, C.oak, { round: .015 }); break;
    case "bunk": bed(.14); bed(.14, h - .3); for (const a of [-1, 1]) for (const c of [-1, 1]) box(a * (w / 2 - .02), 0, c * (d / 2 - .02), .06, h + .3, .06, C.oak); for (let at = 0; at < 5; at++) box(w / 2 + .02, .3 + at * .28, d * .32, .03, .03, .36, C.oak); break;
    case "crib": box(0, .3, 0, w - .06, .12, d - .06, C.linen, { round: .03, rough: 1 }); for (const c of [-1, 1]) { box(0, h - .03, c * (d / 2 - .015), w, .03, .03, C.white); box(0, .2, c * (d / 2 - .015), w, .03, .03, C.white); for (let at = 0; at <= 10; at++) box(-w / 2 + .03 + (w - .06) * at / 10, .2, c * (d / 2 - .015), .016, h - .22, .016, C.white); } for (const a of [-1, 1]) box(a * (w / 2 - .015), 0, 0, .03, h, d, C.white, { round: .01 }); break;
    case "nightstand": chest(2, 1, C.oak); rod(0, h, 0, .12, .02, C.steel); rod(0, h + .02, 0, .025, .16, C.steel); rod(0, h + .16, 0, .22, .17, C.linen, { glow: 1.1 }); break;
    case "dresser": chest(3, 2, C.oak); break; case "sideboard": chest(1, 4, C.walnut); break; case "wardrobe": chest(1, 2, C.white); break; case "cabinet": chest(3, 1, C.grey); break;
    case "table": top(.04, C.oak); legs(h - .04, .07, C.oak, .07); break; case "round": out.push(["rod", 0, h - .035, 0, w, .035, d, C.oak, { rough: .5 }]); rod(0, .03, 0, .1, h - .06, C.dark); rod(0, 0, 0, Math.min(w, d) * .5, .03, C.dark); break;
    case "chair": box(0, .43, 0, w, .045, d, C.walnut, { round: .012 }); legs(.43, .03, C.dark, .035); box(0, .62, b + .02, w, h - .62, .03, C.walnut, { round: .012 }); for (const a of [-1, 1]) box(a * (w / 2 - .025), .45, b + .02, .03, h - .48, .03, C.dark); break;
    case "officechair": rod(0, .06, 0, .05, .36, C.steel, { metal: .8 }); for (let at = 0; at < 5; at++) { const turn = at * Math.PI * 2 / 5; out.push(["box", Math.sin(turn) * w * .22, .04, Math.cos(turn) * w * .22, .045, .03, w * .44, C.black, { turn }]); } box(0, .42, .01, w * .78, .09, d * .76, C.black, { round: .035, rough: .9 }); box(0, .56, b + .07, w * .72, h - .5, .07, C.black, { round: .03, rough: .9 }); break;
    case "desk": top(.035, C.oak); legs(h - .035, .04, C.black, .04); box(0, h, b + .14, .22, .012, .16, C.black); box(0, h, b + .12, .03, .14, .02, C.black); box(0, h + .1, b + .13, .58, .34, .022, C.black, { round: .006, rough: .2, screen: true }); box(0, h, b + .38, .42, .014, .13, C.steel, { round: .004 }); break;
    case "fridge": box(0, .03, 0, w, h - .03, d - .03, C.steel, { round: .015, rough: .35, metal: .5 }); box(0, .05, d / 2 - .02, w - .01, h * .36 - .05, .035, C.steel, { round: .012, rough: .3, metal: .55 }); for (const a of [-1, 1]) { box(a * w / 4, h * .37, d / 2 - .02, w / 2 - .01, h * .63 - .01, .035, C.steel, { round: .012, rough: .3, metal: .55 }); box(a * .035, h * .5, d / 2 + .012, .016, h * .32, .025, C.grey, { metal: .9 }); } break;
    case "stove": box(0, .04, 0, w, h - .06, d - .03, C.steel, { rough: .35, metal: .5 }); box(0, h - .025, 0, w, .025, d - .02, C.black, { rough: .15 }); box(0, .16, d / 2 - .01, w - .1, h * .5, .02, C.black, { rough: .15 }); box(0, h * .74, d / 2 + .015, w - .14, .018, .025, C.steel, { metal: .9 }); for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rod(a * w * .23, h, c * d * .2 - .01, .17, .006, C.grey); break;
    case "counter": kitchen(); break; case "kitchensink": kitchen(); for (const a of [-1, 1]) box(a * w * .19, h, d * .04, w * .34, .004, d * .56, C.grey, { rough: .25, metal: .7 }); rod(0, h, b + .07, .03, .26, C.steel, { metal: .9, rough: .2 }); box(0, h + .25, b + .15, .024, .024, .19, C.steel, { metal: .9, rough: .2 }); break;
    case "sink": chest(1, 2, C.walnut); box(0, h - .04, 0, w, .04, d, C.white, { round: .012, rough: .2 }); ball(0, h - .035, .02, w * .62, .1, d * .62, C.white, { rough: .15 }); rod(0, h, b + .06, .025, .13, C.steel, { metal: .9, rough: .2 }); box(0, h + .11, b + .1, .02, .02, .1, C.steel, { metal: .9 }); box(0, 1.2, b + .012, w * .85, .8, .015, "#c8dcea", { rough: .05, metal: .9 }); break;
    case "washer": box(0, .02, 0, w, h - .02, d - .02, C.white, { round: .015, rough: .35 }); out.push(["disc", 0, h * .46, d / 2 - .005, w * .56, w * .56, .03, C.steel, { metal: .7 }], ["disc", 0, h * .46 + w * .06, d / 2 + .005, w * .42, w * .42, .03, "#24384e", { rough: .1 }]); box(0, h - .13, d / 2 - .008, w - .06, .08, .012, C.grey); break;
    case "tub": { const rim = .07; for (const a of [-1, 1]) { box(a * (w / 2 - rim / 2), 0, 0, rim, h, d, C.white, { round: .025, rough: .2 }); box(0, 0, a * (d / 2 - rim / 2), w, h, rim, C.white, { round: .025, rough: .2 }); } box(0, 0, 0, w - .06, .1, d - .06, C.white, { rough: .2 }); box(0, h * .68, 0, w - 2 * rim, .01, d - 2 * rim, C.water, { rough: .08 }); rod(-w / 2 + .05, h, 0, .03, .1, C.steel, { metal: .9 }); break; }
    case "shower": box(0, 0, 0, w, .06, d, C.white, { round: .012, rough: .3 }); box(w / 2 - .006, .06, 0, .012, h - .06, d, C.water, { glass: true }); box(0, .06, d / 2 - .006, w, h - .06, .012, C.water, { glass: true }); rod(0, .8, b + .03, .022, h - .72, C.steel, { metal: .9 }); rod(0, h + .05, b + .14, .2, .02, C.steel, { metal: .9 }); break;
    case "toilet": box(0, .38, b + d * .14, w * .95, h - .38, d * .27, C.white, { round: .03, rough: .18 }); box(0, 0, d * .02, w * .5, .36, d * .62, C.white, { round: .05, rough: .18 }); ball(0, .2, d * .14, w * .92, .42, d * .72, C.white, { rough: .18, cut: true }); out.push(["rod", 0, .4, d * .14, w * .92, .035, d * .72, C.white, { rough: .15 }]); break;
    case "rug": box(0, 0, 0, w, .012, d, C.rug, { rough: 1 }); box(0, .004, 0, w - .16, .012, d - .16, C.rugIn, { rough: 1 }); box(0, .008, 0, w - .28, .012, d - .28, C.rug, { rough: 1 }); box(0, .012, 0, w * .4, .012, d * .3, C.rugIn, { rough: 1 }); break;
    case "lamp": rod(0, 0, 0, w * .8, .025, C.dark); rod(0, .02, 0, .025, h - .25, C.dark, { metal: .6 }); rod(0, h - .3, 0, Math.min(w, d), .3, C.linen, { glow: 2.2 }); break;
    case "plant": out.push(["pot", 0, 0, 0, w * .56, h * .26, d * .56, C.clay, { rough: .8 }]); for (let at = 0; at < 13; at++) out.push(["leaf", 0, h * .24, 0, w * .2, h * (.5 + (at * 7 % 5) * .062), .02, at % 3 ? C.leaf : "#6aa765", { turn: at * 2.4, lean: .14 + (at % 4) * .13 }]); break;
    default: box(0, 0, 0, w, h, d, "#b99a6f", { round: .01, rough: .9 }); box(0, h - .002, 0, .06, .006, d + .004, "#e6d8b8"); break;
  }
  return out;
}
/** Where a wall stands: pieces from `a` to `b` along it and from `y1` to `y2` up, with the openings left out. */
export function wallPieces(room, wall) {
  const long = wallLong(room, wall) / 100, holes = room.holes.filter(hole => hole.wall === wall).map(({ kind, at, w }) => ({ kind, a: Math.max(0, (at - w / 2) / 100), b: Math.min(long, (at + w / 2) / 100) })).sort((p, q) => p.a - q.a), pieces = []; let from = 0;
  for (const { kind, a, b } of holes) { if (a > from + .005) pieces.push({ a: from, b: a, y1: 0, y2: HIGH }); const start = Math.max(from, a); if (b > start) { pieces.push({ a: start, b, y1: kind === "door" ? DOOR : HEAD, y2: HIGH }); if (kind === "window") pieces.push({ a: start, b, y1: 0, y2: SILL }); } from = Math.max(from, b); }
  if (long > from + .005) pieces.push({ a: from, b: long, y1: 0, y2: HIGH }); return pieces;
}

export async function createRoomScene(canvas, { phone = false, motion = () => true, size, clear: bare = false } = {}) {
  // `clear` leaves out what is behind the room, for a picture of it alone.
  const T = await import("./vendor/three/three-pulse.min.js"), renderer = new T.WebGLRenderer({ canvas, antialias: phone, alpha: bare, powerPreference: "high-performance", preserveDrawingBuffer: false });
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, .05, 120), house = new T.Group(), stars = starfield(T, { phone, many: phone ? 260 : 700, far: 60, seed: 41 }); if (!bare) scene.background = new T.Color("#050d1e"); scene.add(house, stars);
  const sky = new T.AmbientLight("#dfe9ff", 1.1), sun = new T.DirectionalLight("#fff1d6", 3), fill = new T.DirectionalLight("#9fc4ff", .7), lamps = Array.from({ length: LAMPS }, () => new T.PointLight("#ffc27a", 0, 7, 1.7)); sun.castShadow = true; sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048); sun.shadow.bias = -.0012; sun.shadow.normalBias = .045; scene.add(sky, sun, sun.target, fill, ...lamps);
  if (bare) scene.remove(stars);
  const finish = finishing(T, { renderer, scene, camera, phone, glow: [.22, .5, 1], close: { reach: .4, strength: .75 } });
  const geometries = new Map(), materials = new Map(), textures = [], sheet = new T.PlaneGeometry(1, 1); let room = null, walls = [], ceiling = null, pool = null, glows = [], look = "above", evening = false, frame = 0, gone = false, wide = 1, high = 1, running = false, prepared = null;
  const eye = { yaw: .62, pitch: .8, far: 8 }, goal = { ...eye }, stand = { x: 0, z: 0, yaw: 0, pitch: -.12 };

  function shape(kind, w, h, d, round, cut = false) {
    const name = [kind, cut, ...[w, h, d, round].map(n => n.toFixed(3))].join(); if (geometries.has(name)) return geometries.get(name); let made;
    if (kind === "box") {
      const r = Math.min(round, w / 2.05, h / 2.05, d / 2.05); if (r < .003) { made = new T.ExtrudeGeometry(new T.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new T.Vector2(a * w / 2, b * d / 2))), { depth: h, bevelEnabled: false }); }
      else { const half = [w / 2 - r, d / 2 - r], outline = new T.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new T.Vector2(a * half[0], b * half[1]))); made = new T.ExtrudeGeometry(outline, { depth: h - 2 * r, bevelThickness: r, bevelSize: r, bevelSegments: r > .02 ? 4 : 2, curveSegments: 4 }); made.translate(0, 0, r); }
      made.rotateX(-Math.PI / 2);
    } else if (kind === "rod") { made = new T.CylinderGeometry(.5, .5, h, 32); made.scale(w, 1, d); made.translate(0, h / 2, 0); } else if (kind === "pot") { made = new T.CylinderGeometry(.5, .36, h, 28); made.scale(w, 1, d); made.translate(0, h / 2, 0); }
    else if (kind === "disc") { made = new T.CylinderGeometry(.5, .5, d, 36); made.rotateX(Math.PI / 2); made.scale(w, h, 1); made.translate(0, h / 2, 0); } else if (kind === "leaf") { made = new T.SphereGeometry(.5, 10, 8); made.scale(w, h, .018); made.translate(0, h / 2, 0); } else { made = new T.SphereGeometry(.5, 28, 18, 0, Math.PI * 2, cut ? Math.PI / 2 : 0, cut ? Math.PI / 2 : Math.PI); made.scale(w, h, d); made.translate(0, h / 2, 0); }
    geometries.set(name, made); return made;
  }
  function paint(color, { rough = .7, metal = 0, glow = 0, screen = false, glass = false } = {}) {
    const name = [color, rough, metal, glow, screen, glass].join(); if (materials.has(name)) return materials.get(name);
    const made = new T.MeshPhysicalMaterial({ color, roughness: rough, metalness: metal, ...(glass && { transparent: true, opacity: .22, depthWrite: false }) }); if (glow) { made.emissive = new T.Color("#ffb765"); glows.push([made, glow]); } materials.set(name, made); return made;
  }
  function add(group, kind, x, y, z, w, h, d, color, more = {}) { const mesh = new T.Mesh(shape(kind, w, h, d, more.round ?? 0, more.cut), paint(color, more)); mesh.position.set(x, y, z); mesh.rotation.set(more.lean ?? 0, more.turn ?? 0, 0, "YXZ"); mesh.castShadow = !more.glass && !more.glow; mesh.receiveShadow = true; group.add(mesh); return mesh; }
  /** Boards, or tiles where water is. */
  function floor(tiles) {
    const side = 512, art = canvas.ownerDocument.createElement("canvas"); art.width = art.height = side; const c = art.getContext("2d"); let seed = 7; const chance = () => (seed = seed * 48271 % 2147483647) / 2147483647;
    if (tiles) { for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) { const tone = 208 + chance() * 14; c.fillStyle = `rgb(${tone},${tone + 2},${tone + 1})`; c.fillRect(x * 128 + 2, y * 128 + 2, 124, 124); } c.globalCompositeOperation = "destination-over"; c.fillStyle = "#98a0a4"; c.fillRect(0, 0, side, side); }
    else for (let row = 0; row < 8; row++) { const shift = chance() * side; for (let at = -1; at < 2; at++) { const tone = .82 + chance() * .26, x = at * side + shift; c.fillStyle = `rgb(${176 * tone},${124 * tone},${78 * tone})`; c.fillRect(x, row * 64, side, 64); c.strokeStyle = `rgba(70,38,16,${.05 + chance() * .06})`; for (let grain = 0; grain < 9; grain++) { const y = row * 64 + chance() * 64; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + side * .3, y + chance() * 9 - 4, x + side * .6, y + chance() * 9 - 4, x + side, y); c.stroke(); } c.fillStyle = "rgba(45,24,10,.55)"; c.fillRect(x, row * 64, 2, 64); } c.fillStyle = "rgba(45,24,10,.55)"; c.fillRect(0, row * 64, side, 2); }
    const map = new T.CanvasTexture(art); map.colorSpace = T.SRGBColorSpace; map.wrapS = map.wrapT = T.RepeatWrapping; map.anisotropy = 8; textures.push(map); return map;
  }
  /** ROOM-3D-1: shade that fades to nothing, for where two things meet: the picture of a soft edge, a soft corner or a soft pool. */
  const shades = new Map();
  function shade(kind, color = "#000") {
    if (shades.has(kind)) return shades.get(kind); const side = kind === "clouds" ? 320 : 128, art = canvas.ownerDocument.createElement("canvas"); art.width = art.height = side; const c = art.getContext("2d"), image = c.createImageData(side, side), soft = t => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
    const puffs = (x, y) => { const spot = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); }; let all = 0, big = .5; for (let at = 0; at < 5; at++) { const a = Math.floor(x), b = Math.floor(y), p = soft(x - a), q = soft(y - b); all += big * ((spot(a, b) * (1 - p) + spot(a + 1, b) * p) * (1 - q) + (spot(a, b + 1) * (1 - p) + spot(a + 1, b + 1) * p) * q); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; big *= .5; } return all; };
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) { const u = (x + .5) / side * 2 - 1, v = (y + .5) / side * 2 - 1, much = kind === "clouds" ? soft((puffs(u * 4 + 9, v * 4 + 5) - .3) / .42) * soft((1 - Math.hypot(u, v)) / .62) : kind === "edge" ? (1 - y / 127) ** 2.2 : kind === "under" ? soft((1 - Math.abs(u)) / .34) * soft((1 - Math.abs(v)) / .34) : soft(1 - Math.hypot(u, v)) ** 1.4; image.data[(y * side + x) * 4 + 3] = much * 255; }
    for (let at = 0; at < image.data.length; at += 4) image.data.set([255, 255, 255], at); c.putImageData(image, 0, 0); const map = new T.CanvasTexture(art); map.colorSpace = T.SRGBColorSpace;
    const made = new T.MeshBasicMaterial({ color, map, transparent: true, depthWrite: false, opacity: kind === "clouds" ? .9 : kind === "pool" ? .5 : kind === "under" ? .42 : .2, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); shades.set(kind, made); return made;
  }
  /** ROOM-3D-1: the day outside: sky, soft clouds and hills far away. */
  /** ROOM-STAGE-1: the same hills after dark: stars, the moon, and the windows of a small town. */
  function nightfall() {
    const art = canvas.ownerDocument.createElement("canvas"); art.width = 1024; art.height = 614; const c = art.getContext("2d"), up = c.createLinearGradient(0, 0, 0, 430); let seed = 23; const chance = () => (seed = seed * 48271 % 2147483647) / 2147483647, glow = (x, y, r, color) => { const soft = c.createRadialGradient(x, y, 0, x, y, r); soft.addColorStop(0, color); soft.addColorStop(1, `${color.slice(0, 7)}00`); c.fillStyle = soft; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
    up.addColorStop(0, "#081634"); up.addColorStop(.62, "#1d3f7a"); up.addColorStop(1, "#56709f"); c.fillStyle = up; c.fillRect(0, 0, 1024, 614);
    for (let at = 0; at < 150; at++) { const x = chance() * 1024, y = chance() * 340, r = .7 + chance() ** 3 * 1.5; c.fillStyle = `rgba(226,236,255,${.35 + chance() * .6})`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    glow(610, 210, 130, "#a9c4ff55"); c.fillStyle = "#f4f0df"; c.beginPath(); c.arc(610, 210, 21, 0, 7); c.fill();
    for (const [base, tall, color, many] of [[402, 46, "#24406f", 0], [430, 34, "#16305a", 46], [468, 26, "#0c1e3e", 60]]) { const at = chance() * 9, top = x => base - tall * (.5 + .5 * Math.sin(at + x / 173) * Math.cos(at * 2 + x / 97)) - 3 * Math.sin(x / 19 + at); c.fillStyle = color; c.beginPath(); c.moveTo(0, 614); for (let x = 0; x <= 1024; x += 8) c.lineTo(x, top(x)); c.lineTo(1024, 614); c.fill(); for (let nr = 0; nr < many; nr++) { const x = 512 + (chance() + chance() - 1) * 520, y = top(x) + 5 + chance() * 26; glow(x, y, 7, "#ffb65c88"); c.fillStyle = "#ffe2ab"; c.fillRect(x - 1.2, y - 1.2, 2.4, 2.4); } }
    const map = new T.CanvasTexture(art); map.colorSpace = T.SRGBColorSpace; return map;
  }
  function outdoors() {
    const art = canvas.ownerDocument.createElement("canvas"); art.width = 1024; art.height = 614; const c = art.getContext("2d"), up = c.createLinearGradient(0, 0, 0, 430); let seed = 11; const chance = () => (seed = seed * 48271 % 2147483647) / 2147483647; up.addColorStop(0, "#2f7fd4"); up.addColorStop(.6, "#7db9ec"); up.addColorStop(1, "#e4eff6"); c.fillStyle = up; c.fillRect(0, 0, 1024, 614);
    for (let cloud = 0; cloud < 9; cloud++) { const x = chance() * 1024, y = 60 + chance() * 250, big = 26 + y * .12; for (let puff = 0; puff < 16; puff++) { const px = x + (chance() - .5) * big * 6, py = y + (chance() - .7) * big * .9, r = big * (.5 + chance()), soft = c.createRadialGradient(px, py, 0, px, py, r); soft.addColorStop(0, "#ffffff3a"); soft.addColorStop(1, "#ffffff00"); c.fillStyle = soft; c.fillRect(px - r, py - r, 2 * r, 2 * r); } }
    for (const [base, tall, color] of [[402, 46, "#8fb2cc"], [430, 34, "#5f9480"], [468, 26, "#4b8a4c"]]) { const at = chance() * 9; c.fillStyle = color; c.beginPath(); c.moveTo(0, 614); for (let x = 0; x <= 1024; x += 8) c.lineTo(x, base - tall * (.5 + .5 * Math.sin(at + x / 173) * Math.cos(at * 2 + x / 97)) - 3 * Math.sin(x / 19 + at)); c.lineTo(1024, 614); c.fill(); }
    const map = new T.CanvasTexture(art); map.colorSpace = T.SRGBColorSpace; return new T.MeshBasicMaterial({ map, toneMapped: false });
  }
  const view = outdoors(), byDay = view.map; let byNight = null, outside = [], clouds = null;
  /** A sheet of shade, `w` along and `h` away from where it is darkest. */
  function veil(group, kind, x, y, z, w, h, turn = [0, 0, 0], color) { const mesh = new T.Mesh(sheet, shade(kind, color)); mesh.scale.set(w, h, 1); mesh.position.set(x, y, z); mesh.rotation.set(...turn, "YXZ"); mesh.renderOrder = 1; group.add(mesh); return mesh; }
  /** One wall with its openings, and its foot, which stays when the wall is in the way. */
  function raise(wall) {
    const group = new T.Group(), full = new T.Group(), foot = new T.Group(), long = wallLong(room, wall) / 100, flip = wall === 1 || wall === 2 ? 1 : -1, way = wall % 2, [wallPaint, cloth] = DRESS[room.kind] ?? DRESS.empty, put = (into, a, b, y1, y2, thick, off, color, more) => { const mid = (a + b) / 2, out = flip * (THICK / 2) + off * -flip, [x, z] = way ? [(wall === 1 ? room.w / 100 : 0) + out, mid] : [mid, (wall === 2 ? room.d / 100 : 0) + out]; return add(into, "box", x, y1, z, way ? thick : b - a, y2 - y1, way ? b - a : thick, color, more); };
    for (const { a, b, y1, y2 } of wallPieces(room, wall)) { const ends = [a === 0 && !way ? THICK : 0, b > long - .001 && !way ? THICK : 0]; put(full, a - ends[0], b + ends[1], y1, y2, THICK, 0, wallPaint, { rough: .95 }); if (y2 === HIGH) { put(full, a - ends[0], b + ends[1], HIGH, HIGH + .022, THICK + .03, 0, C.trim, { rough: .6 }); put(full, a, b, HIGH - .075, HIGH, .022, THICK / 2 + .011, C.trim, { rough: .6 }); } if (!y1) { put(foot, a - ends[0], b + ends[1], 0, LOW, THICK, 0, C.trim, { rough: .8 }); if (y2 === HIGH || y2 === SILL) put(full, a, b, 0, .09, .014, THICK / 2 + .007, C.trim, { rough: .6 }); } }
    for (const hole of room.holes.filter(one => one.wall === wall)) {
      const a = (hole.at - hole.w / 2) / 100, b = (hole.at + hole.w / 2) / 100, frame = .05, deep = THICK + .03;
      if (hole.kind === "door") {
        put(full, a - .01, a + .03, 0, DOOR, deep, 0, C.trim); put(full, b - .03, b + .01, 0, DOOR, deep, 0, C.trim); put(full, a, b, DOOR - .03, DOOR + .02, deep, 0, C.trim);
        // The leaf stands open the way the plan draws it.
        const start = hole.hinge !== "end", [hx, hy] = wallSpot(room, wall, (start ? a + .03 : b - .03) * 100), leaf = new T.Group(), door = b - a - .07, along = way ? [0, 1] : [1, 0], into = wall === 0 ? [0, 1] : wall === 1 ? [-1, 0] : wall === 2 ? [0, -1] : [1, 0], open = 1.2, sign = start ? 1 : -1, dir = [along[0] * sign * Math.cos(open) + into[0] * Math.sin(open), along[1] * sign * Math.cos(open) + into[1] * Math.sin(open)];
        leaf.position.set(hx / 100, .01, hy / 100); leaf.rotation.y = -Math.atan2(dir[1], dir[0]); add(leaf, "box", door / 2, 0, 0, door, DOOR - .05, .04, C.white, { round: .004, rough: .6 }); for (const y of [.2, 1.08]) for (const s of [-1, 1]) add(leaf, "box", door / 2, y, s * .02, door - .24, .7, .012, C.trim, { round: .005 }); for (const s of [-1, 1]) add(leaf, "ball", door - .06, .96, s * .05, .055, .055, .055, C.steel, { metal: .9, rough: .25 }); full.add(leaf);
      } else {
        put(full, a, b, SILL, SILL + frame, deep, 0, C.trim); put(full, a, b, HEAD - frame, HEAD, deep, 0, C.trim); put(full, a, a + frame, SILL, HEAD, deep, 0, C.trim); put(full, b - frame, b, SILL, HEAD, deep, 0, C.trim); put(full, (a + b) / 2 - .018, (a + b) / 2 + .018, SILL, HEAD, .05, 0, C.trim); put(full, a - .05, b + .05, SILL - .03, SILL, .06, THICK / 2 + .012, C.trim, { round: .005 });
        put(full, a + frame, b - frame, SILL + frame, HEAD - frame, .01, 0, C.water, { glass: true });
        // What one sees out of it, from inside.
        { const far = new T.Mesh(sheet, view), [x, z] = wallSpot(room, wall, hole.at, -160); far.scale.set(9, 5.4, 1); far.position.set(x / 100, 1.75, z / 100); far.rotation.y = [0, -Math.PI / 2, Math.PI, Math.PI / 2][wall]; outside.push(far); full.add(far); }
        // Curtains fall in folds from a brass rail.
        { const rail = HEAD + .1, off = THICK / 2 + .085, at = (along, out = off) => { const [x, z] = wallSpot(room, wall, along * 100, (out - THICK / 2) * 100); return [x / 100, z / 100]; }, from = Math.max(.03, a - .24), to = Math.min(long - .03, b + .24);
          for (const [x1, x2] of [[a - .2, a + .07], [b - .07, b + .2]]) if (x1 > 0 && x2 < long) for (let fold = 0; fold < 6; fold++) { const [x, z] = at(x1 + (x2 - x1) * (fold + .5) / 6, off + (fold % 2 ? .012 : -.008)); add(full, "rod", x, .03, z, .062, rail - .03, .062, cloth, { rough: 1 }); }
          put(full, from, to, rail, rail + .024, .024, off, BRASS, brass); for (const end of [from, to]) { const [x, z] = at(end); add(full, "ball", x, rail - .013, z, .05, .05, .05, BRASS, brass); } }
      }
    }
    // Two walls shade each other where they meet, and the ceiling shades them both.
    { const [cx, cz] = [room.w / 200, room.d / 200], face = [0, -Math.PI / 2, Math.PI, Math.PI / 2][wall], near = .003, stand = new T.Group(), away = way ? cx : cz; stand.position.set(cx, 0, cz); stand.rotation.y = face; veil(stand, "edge", 0, HIGH - .15, near - away, long, .3);
      for (const side of [-1, 1]) if (!room.holes.some(({ wall: on, at, w }) => on === wall && (side < 0 === (wall === 0 || wall === 1) ? at - w / 2 < 55 : at + w / 2 > long * 100 - 55))) veil(stand, "edge", side * (long / 2 - .25), HIGH / 2, near - away, HIGH, .5, [0, 0, side < 0 ? Math.PI / 2 : -Math.PI / 2]); full.add(stand); }
    group.add(full, foot); house.add(group); return { full, foot, wall };
  }
  /** Her mountain is what a television and a computer show. */
  let film = null; const onScreen = () => { if (film) return film; film = new T.MeshBasicMaterial({ color: "#0b1f44" }); const look = new Image(); look.onload = () => { if (gone) return; const map = new T.CanvasTexture(look); map.colorSpace = T.SRGBColorSpace; film.map = map; film.color.set("#fff"); film.needsUpdate = true; wake(); }; look.src = new URL("./assets/olympus/olympus-still.webp", import.meta.url).href; return film; };
  /** ROOM-STAGE-1: one picture in a golden frame, over the sofa or the bed, or else in the middle of a free wall. */
  let painting = null; const canvasOil = () => { if (painting) return painting; painting = new T.MeshPhysicalMaterial({ color: "#35508a", roughness: .7 }); const look = new Image(); look.onload = () => { if (gone) return; const map = new T.CanvasTexture(look); map.colorSpace = T.SRGBColorSpace; const shown = Math.min(1, look.width / look.height * .563); map.repeat.set(1, shown); map.offset.set(0, .19); painting.map = map; painting.color.setScalar(1.7); painting.needsUpdate = true; wake(); }; look.src = new URL("./assets/olympus/phone-sunset.webp", import.meta.url).href; return painting; };
  function hang() {
    const wide = 100, free = (wall, at) => at > wide / 2 + 12 && at < wallLong(room, wall) - wide / 2 - 12 && !room.holes.some(hole => hole.wall === wall && Math.abs(hole.at - at) < (hole.w + wide) / 2 + 26) && !room.items.some(item => (item.h > 118 || ["tv", "desk", "lamp", "plant", "bunk"].includes(item.kind)) && [-40, 0, 40].some(off => { const [x, y] = wallSpot(room, wall, at + off, 20); return Math.hypot(item.x - x, item.y - y) < Math.max(item.w, item.d) / 2 + 12; }));
    const spots = room.items.filter(({ kind }) => ["sofa", "loveseat", "corner", "king", "queen", "full", "twin", "sideboard", "dresser", "table"].includes(kind)).map(item => { const away = [item.y, room.w - item.x, room.d - item.y, item.x], wall = away.indexOf(Math.min(...away)); return [wall, wall % 2 ? item.y : item.x]; }); for (const wall of [0, 3, 1, 2]) spots.push([wall, wallLong(room, wall) / 2]);
    if (["bath", "empty"].includes(room.kind)) return; const spot = spots.find(one => free(...one)); if (!spot) return;
    const [wall, at] = spot, [x, z] = wallSpot(room, wall, at, 2), group = new T.Group(), w = wide / 100, h = w * .62; group.position.set(x / 100, 1.38, z / 100); group.rotation.y = AHEAD[wall]; add(group, "box", 0, 0, 0, w, h, .03, BRASS, { ...brass, round: .008 }); add(group, "box", 0, .028, .006, w - .056, h - .056, .03, C.trim, { rough: .9 });
    const art = new T.Mesh(sheet, canvasOil()); art.scale.set(w - .13, h - .13, 1); art.position.set(0, h / 2, .0225); art.receiveShadow = true; group.add(art); walls[wall].full.add(group);
  }
  const clear = () => { house.clear(); for (const one of geometries.values()) one.dispose(); for (const one of materials.values()) one.dispose(); for (const one of textures.splice(0)) one.dispose(); geometries.clear(); materials.clear(); glows = []; outside = []; ceiling = null; };

  function build(next) {
    const first = !room, other = room && (room.w !== next.w || room.d !== next.d || room.kind !== next.kind); room = structuredClone(next); clear(); const w = room.w / 100, d = room.d / 100, tiles = room.kind === "bath" || room.kind === "kitchen", map = floor(tiles); map.repeat.set(w / (tiles ? 1.6 : 1.5), d / (tiles ? 1.6 : 1.1));
    const ground = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshPhysicalMaterial({ map, roughness: tiles ? .4 : .58 })); geometries.set("floor", ground.geometry); materials.set("floor", ground.material); ground.rotation.x = -Math.PI / 2; ground.position.set(w / 2, 0, d / 2); ground.receiveShadow = true; house.add(ground); // ROOM-STAGE-1: it stands on two steps of marble with a golden line, over the clouds.
    for (const [low, tall, out, color, more] of [[-.05, .046, 0, C.trim, { rough: .8 }], [-.078, .028, .1, BRASS, { ...brass, round: .008 }], [-.208, .13, .34, C.marble, { rough: .4, round: .012 }], [-.348, .14, .8, C.marble, { rough: .4, round: .012 }]]) if (!bare || !out) add(house, "box", w / 2, low, d / 2, w + 2 * THICK + out, tall, d + 2 * THICK + out, color, more);
    for (const [x, z, long, turn] of [[w / 2, .2, w, 0], [w / 2, d - .2, w, Math.PI], [.2, d / 2, d, Math.PI / 2], [w - .2, d / 2, d, -Math.PI / 2]]) veil(house, "edge", x, .003, z, long, .4, [-Math.PI / 2, turn, 0]);
    pool = bare ? null : new T.Group(); if (pool) { house.add(pool); const wide = Math.hypot(w, d) * 2.5; clouds = veil(pool, "clouds", w / 2, -.5, d / 2, wide, wide, [-Math.PI / 2, 0, 0], "#fff"); veil(pool, "under", w / 2, -.44, d / 2, w + 2.2, d + 2.2, [-Math.PI / 2, 0, 0]); }
    walls = [0, 1, 2, 3].map(raise); hang(); ceiling = add(house, "box", w / 2, HIGH - .004, d / 2, w + 1, .2, d + 1, "#d5d1c7", { rough: .95 }); ceiling.castShadow = true;
    for (const item of room.items) { const group = new T.Group(); group.position.set(item.x / 100, 0, item.y / 100); group.rotation.y = -item.turn * Math.PI / 180; for (const [kind, x, y, z, sx, sy, sz, color, more] of partsIn(item)) { add(group, kind, x, y, z, sx, sy, sz, color, more); if (more?.screen) { const film = new T.Mesh(sheet, onScreen()); film.scale.set(sx - .03, sy - .03, 1); film.position.set(x, y + sy / 2, z + sz / 2 + .002); group.add(film); } }
      if (item.h > 2) veil(group, "under", 0, .005, 0, item.w / 100 + .26, item.d / 100 + .26, [-Math.PI / 2, 0, 0]); house.add(group); }
    const long = Math.max(w, d), reach = Math.hypot(w, d) / 2 + .6; sun.target.position.set(w / 2, 0, d / 2); Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: .5, far: long * 4 + 8 }); sun.shadow.camera.updateProjectionMatrix(); fill.position.set(-long, long, -long * .4);
    const lit = room.items.filter(({ kind }) => kind === "lamp" || kind === "nightstand").sort((p, q) => Number(q.kind === "lamp") - Number(p.kind === "lamp")).slice(0, LAMPS).map(item => [item.x / 100 + Math.sign(w / 2 - item.x / 100) * .2, item.kind === "lamp" ? item.h / 100 - .1 : item.h / 100 + .32, item.y / 100 + Math.sign(d / 2 - item.y / 100) * .2, item.kind === "lamp" ? 6 : 3.4]); if (!lit.some(([, , , strong]) => strong > 5)) lit.splice(LAMPS - 1, 1, [w / 2, 2.05, d / 2, 9]); else if (lit.length < LAMPS) lit.push([w / 2, 1.8, d / 2, 7]);
    lamps.forEach((lamp, at) => { const [x, y, z, strong] = lit[at] ?? [w / 2, 2, d / 2, 0]; lamp.userData.night = [x, y, z, strong]; });
    // Inside begins a step past the door, where its open leaf is behind the eyes.
    const door = room.holes.find(({ kind }) => kind === "door"), [dx, dy] = door ? wallSpot(room, door.wall, door.at, Math.min(92, (door.wall % 2 ? room.w : room.d) / 2)) : [room.w / 2, room.d - 45]; if (first || other) { stand.x = dx / 100; stand.z = dy / 100; stand.yaw = Math.atan2(w / 2 - stand.x, d / 2 - stand.z); stand.pitch = -.16; frameIt(); if (first && motion()) { eye.yaw = goal.yaw + 1.1; eye.pitch = .5; eye.far = goal.far * 1.35; } else Object.assign(eye, goal); }
    light(); prepared ??= finish.ready().catch(() => {}).then(() => { prepared = true; light(); wake(); }); wake();
  }
  /** Far enough away for the whole room, with the corner where its far walls meet, whatever the window's shape. */
  function frameIt() { if (!room) return; const w = room.w / 100, d = room.d / 100, half = Math.tan(16 * Math.PI / 180), across = Math.hypot(w, d) * .5 + .68; goal.far = Math.max(across / half / Math.min(1.25, wide / high), across / half * 1.02) + .5; }
  /** ROOM-3D-1. Inside there is a ceiling, so the sun comes in by the windows and lies on the floor, the sky stands in them, and the room is bright near them and softer in its corners. */
  function light() {
    if (!room) return;
    const within = look === "inside", day = !evening, w = room.w / 100, d = room.d / 100, long = Math.max(w, d), panes = room.holes.filter(({ kind }) => kind === "window").sort((a, b) => b.w - a.w), out = wall => [[0, -1], [1, 0], [0, 1], [-1, 0]][wall];
    stars.visible = evening; sun.shadow.normalBias = within ? .032 : .045; sun.shadow.bias = within ? -.00025 : -.0012; view.map = evening ? byNight ??= nightfall() : byDay;
    sky.intensity = evening ? within ? .95 : 1.05 : within ? 1.45 : 1.25; sky.color.set(evening ? "#b9b0c8" : within ? "#f1f0ee" : "#eef3ff"); sun.intensity = evening ? .5 : within ? 5 : 2.6; sun.color.set(evening ? "#a8c0ff" : within ? "#ffe3b8" : "#fff1d6"); fill.intensity = evening ? .2 : within ? .35 : .6; clouds?.material.color.set(evening ? "#3f5da0" : "#eaf1ff");
    if (within && day && panes.length) { const [nx, nz] = out(panes[0].wall), deep = nx ? w : d; sun.position.set(w / 2 + (nx || .5) * (long + 3), (long + 3) * (deep > 4 ? .62 : .8), d / 2 + (nz || .5) * (long + 3)); } else sun.position.set(w / 2 + long * .55, long * 1.3 + 3, d / 2 + long * .8);
    lamps.forEach((lamp, at) => {
      const [x, y, z, strong] = lamp.userData.night ?? [0, 0, 0, 0];
      if (!within || evening) { lamp.position.set(x, y, z); lamp.color.set("#ffc27a"); lamp.intensity = evening ? strong * .42 : 0; return; }
      // By day one stands a step inside each of the two widest windows, and one under the ceiling.
      const pane = at < LAMPS - 1 ? panes[at] : null; if (pane) { const [px, pz] = wallSpot(room, pane.wall, pane.at, 130); lamp.position.set(px / 100, 1.6, pz / 100); lamp.color.set("#e3efff"); lamp.intensity = 2.6; } else { lamp.position.set(w / 2, 1.15, d / 2); lamp.color.set("#fff0da"); lamp.intensity = at === LAMPS - 1 ? 2.2 : 0; }
    });
    for (const [material, strong] of glows) { material.emissiveIntensity = evening ? .5 + strong * .12 : .04; material.color.set(evening ? "#2a2018" : C.linen); }  scene.background?.set(within ? evening ? "#0a1a3c" : "#a9d0f0" : evening ? "#050d22" : "#3f78bd"); wake();
  }
  function draw() {
    const w = room.w / 100, d = room.d / 100;
    if (look === "inside") { camera.fov = wide < high ? 78 : 62; camera.position.set(stand.x, EYES, stand.z); camera.lookAt(stand.x + Math.sin(stand.yaw) * Math.cos(stand.pitch), EYES + Math.sin(stand.pitch), stand.z + Math.cos(stand.yaw) * Math.cos(stand.pitch)); }
    else { camera.fov = 32; camera.position.set(w / 2 + Math.sin(eye.yaw) * Math.cos(eye.pitch) * eye.far, .98 + Math.sin(eye.pitch) * eye.far, d / 2 + Math.cos(eye.yaw) * Math.cos(eye.pitch) * eye.far); camera.lookAt(w / 2, .62, d / 2); }
    camera.updateProjectionMatrix(); ceiling.visible = look === "inside"; if (pool) pool.visible = look !== "inside"; for (const one of outside) one.visible = look === "inside";
    for (const { full, foot, wall } of walls) { const front = look !== "inside" && (wall === 0 ? camera.position.z < 0 : wall === 1 ? camera.position.x > w : wall === 2 ? camera.position.z > d : camera.position.x < 0); full.visible = !front; foot.visible = front; }
    finish.render();
  }
  function step() {
    frame = 0; if (gone || !running || !room || prepared !== true) return; let moving = false; for (const key of ["yaw", "pitch", "far"]) { const off = goal[key] - eye[key]; if (Math.abs(off) > .0015) { eye[key] += motion() ? off * .11 : off; moving = true; } else eye[key] = goal[key]; }
    draw(); if (moving) wake();
  }
  function wake() { if (!frame && running && !gone) frame = requestAnimationFrame(step); }
  function measure() { const box = canvas.getBoundingClientRect(); wide = Math.max(2, Math.round(box.width)); high = Math.max(2, Math.round(box.height)); finish.size(wide, high, size?.() ?? pixelsFor(phone, 2)); camera.aspect = wide / high; const before = goal.far; frameIt(); if (before === eye.far) eye.far = goal.far; wake(); }

  const stop = new AbortController(), fingers = new Map(); let apart = 0; const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  function turn(dx, dy) { if (look === "inside") { stand.yaw += dx * .0042; stand.pitch = clamp(stand.pitch + dy * .0036, -1.1, .7); } else { goal.yaw -= dx * .007; goal.pitch = clamp(goal.pitch + dy * .005, .12, 1.5); eye.yaw = goal.yaw; eye.pitch = goal.pitch; } wake(); }
  /** Nearer from above, or steps through the room from inside. */
  function nearer(by) { if (look === "inside") { const go = -Math.log(by) * 1.6; stand.x = clamp(stand.x + Math.sin(stand.yaw) * go, .25, room.w / 100 - .25); stand.z = clamp(stand.z + Math.cos(stand.yaw) * go, .25, room.d / 100 - .25); } else goal.far = clamp(goal.far * by, 2.5, 60); wake(); }
  canvas.addEventListener("pointerdown", event => { canvas.setPointerCapture?.(event.pointerId); fingers.set(event.pointerId, { x: event.clientX, y: event.clientY }); if (fingers.size === 2) apart = spread(); }, { signal: stop.signal });
  canvas.addEventListener("pointermove", event => { const was = fingers.get(event.pointerId); if (!was) return; const now = { x: event.clientX, y: event.clientY }; fingers.set(event.pointerId, now); if (fingers.size === 1) turn(now.x - was.x, now.y - was.y); else if (fingers.size === 2) { const next = spread(); if (apart > 0 && next > 0) nearer(apart / next); apart = next; } }, { signal: stop.signal });
  for (const name of ["pointerup", "pointercancel"]) canvas.addEventListener(name, event => { fingers.delete(event.pointerId); }, { signal: stop.signal });
  canvas.addEventListener("wheel", event => { event.preventDefault(); nearer(Math.exp(clamp(event.deltaY, -60, 60) * .003)); }, { signal: stop.signal, passive: false });
  canvas.addEventListener("keydown", event => { const go = { ArrowLeft: [30, 0], ArrowRight: [-30, 0], ArrowUp: [0, 24], ArrowDown: [0, -24] }[event.key]; if (go) { event.preventDefault(); turn(look === "inside" ? go[0] : -go[0], go[1]); } else if (event.key === "+" || event.key === "=") nearer(.88); else if (event.key === "-") nearer(1.14); }, { signal: stop.signal });
  const watch = new ResizeObserver(() => { if (running) measure(); }); watch.observe(canvas);
  return {
    /** @param next the room as it is on the plan */
    show(next) { build(next); }, nearer,
    look(next) { look = next; if (room) light(); }, set evening(on) { evening = on; light(); }, get evening() { return evening; },
    start() { running = true; measure(); }, stop() { running = false; cancelAnimationFrame(frame); frame = 0; },
    /** The picture on the screen as a file. Drawn again, since a drawing is let go once it has been shown. */
    async picture() { await prepared; Object.assign(eye, goal); draw(); return new Promise(done => canvas.toBlob(done, "image/png")); },
    dispose() { gone = true; stop.abort(); watch.disconnect(); cancelAnimationFrame(frame); clear(); for (const one of shades.values()) { one.map.dispose(); one.dispose(); } film?.map?.dispose(); film?.dispose(); byDay.dispose(); byNight?.dispose(); painting?.map?.dispose(); painting?.dispose(); view.dispose(); sheet.dispose(); finish.dispose(); renderer.dispose(); },
  };
}
