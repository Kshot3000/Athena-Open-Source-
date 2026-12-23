/**
 * GRAPH-2: patterns without an end. The numbers behind the Mandelbrot set and
 * its Julia sets, exact enough to go 10^30 times deeper. No drawing.
 *
 * One point is followed with 200 binary digits. Every other point of a picture
 * is so close to it that only the difference is worked out, which fits in the
 * short numbers of a graphics card (perturbation, with the restart that Zhuoran
 * described, so that no part of the picture comes out wrong).
 */
const BITS = 200, SHIFT = BigInt(BITS), UNIT = 2 ** BITS, FAR = 1024;
/** Fixed point: "-0.75" or a plain number to a whole number of 2^-200. */
export function fixed(value) {
  // Not a number is no step at all: a view closed while it opens has no width to measure by.
  if (typeof value === "number") return Number.isFinite(value) ? BigInt(Math.trunc(value * UNIT)) : 0n;
  const [, minus, whole, rest = ""] = /^(-?)(\d+)(?:\.(\d+))?$/.exec(value), all = (BigInt(whole + rest) << SHIFT) / 10n ** BigInt(rest.length); return minus ? -all : all;
}
export const plain = value => Number(value) / UNIT;
export const NARROW = 1e-31;

/** The path of one point as x, y pairs, until it leaves or `most` steps are done.
 *  `from` is where it starts, which only a Julia set needs. */
export function pathOf(re, im, most, from = null) {
  const out = new Float64Array((most + 1) * 2); let x = from ? from.re : 0n, y = from ? from.im : 0n, n = 0;
  for (; n <= most; n++) { const a = plain(x), b = plain(y); out[n * 2] = a; out[n * 2 + 1] = b; if (a * a + b * b > FAR) { n++; break; } const xx = x * x >> SHIFT, yy = y * y >> SHIFT, xy = x * y >> SHIFT; x = xx - yy + re; y = 2n * xy + im; }
  return out.subarray(0, Math.min(n, most + 1) * 2);
}
/** Steps until a point near the path leaves, or `most`. The graphics card does
 *  the same for every dot; this is for knowing how far it must count. */
export function stepsFrom(path, dcx, dcy, most, { julia = false } = {}) {
  const last = path.length / 2 - 1, zx = path[0], zy = path[1]; let m = 0, dx = julia ? dcx : 0, dy = julia ? dcy : 0, X = zx, Y = zy; const ax = julia ? 0 : dcx, ay = julia ? 0 : dcy;
  for (let i = 0; i < most; i++) {
    const nx = 2 * (X * dx - Y * dy) + dx * dx - dy * dy + ax, ny = 2 * (X * dy + Y * dx) + 2 * dx * dy + ay; dx = nx; dy = ny; m++; X = path[m * 2]; Y = path[m * 2 + 1];
    const x = X + dx, y = Y + dy, r = x * x + y * y; if (r > FAR) return i + 1; if (r < dx * dx + dy * dy || m >= last) { dx = x - zx; dy = y - zy; m = 0; X = zx; Y = zy; }
  }
  return most;
}
/** How far to count for a picture: most of its dots are done well before. */
export function stepsNeeded(path, view, { tall = 0.62, most = 12000, julia = false } = {}) {
  const seen = []; for (let j = 0; j < 9; j++) for (let i = 0; i < 14; i++) seen.push(stepsFrom(path, view.x + ((i + 0.5) / 14 - 0.5) * view.wide, view.y + ((j + 0.5) / 9 - 0.5) * view.wide * tall, most, { julia }));
  const out = seen.filter(n => n < most).sort((a, b) => a - b); if (!out.length) return Math.min(most, 1500); return Math.min(most, Math.round(out[Math.floor((out.length - 1) * 0.97)] * 1.5 + 260));
}

/** Where to fly. Each ends in a small copy of the whole figure, `wide` across
 *  the screen, or goes on into a spiral that never ends. The middles were found
 *  by Newton's method with 60 digits and are checked by a test. */
export const PLACES = Object.freeze([
  { id: "wheel", name: "The wheel", line: "Spokes that turn around a small copy",
    re: "0.00164372197100609304149246169970094544055019698", im: "0.822467633298237416433492815750651674276868264", wide: 1.5e-11 },
  { id: "elephants", name: "The elephants", line: "Trunk after trunk, a quadrillion times deeper",
    re: "0.292682489078772382772515566538736129462143785", im: "0.014809434944986289734718210889531590718623282", wide: 1.5e-15 },
  { id: "spirals", name: "Spirals on spirals", line: "Every spiral is made of more of them",
    re: "-0.0885855451427420232654876298225729584825301084", im: "0.654488664494397930429528117821539336734372897", wide: 3e-07 },
  { id: "lightning", name: "Lightning", line: "Bolts that close around a small copy",
    re: "0.428994897126423117468957843434430355054508336", im: "-0.231936258520599024683963313536339180622923566", wide: 5e-12 },
  { id: "crystal", name: "Snow crystal", line: "Branches as fine as frost",
    re: "-0.0452407411413255779637137014551954767424484368", im: "0.986816220411137006520077158827182345853166827", wide: 4.5e-10 },
  { id: "endless", name: "The endless spiral", line: "This one never ends. It only stops counting",
    re: "-0.77661059259970185656403950255299474932817032143987", im: "0.1346089616750281660567372702330578095411874962204", wide: 1e-28 },
].map(Object.freeze));
export const WHOLE = Object.freeze({ re: "-0.7", im: "0", wide: 3.7 });
/** Julia sets worth seeing: c for z² + c. */
export const JULIAS = Object.freeze([["Lightning", -0.4, 0.6], ["Dragon", -0.8, 0.156], ["Rabbit", -0.123, 0.745], ["Snowflakes", 0.285, 0.01], ["Sea horses", -0.7436, 0.1319], ["Twigs", 0, 1]].map(([name, x, y]) => Object.freeze({ name, x, y })));

/** If the screen is 30 cm wide, how big has the whole figure become? */
const SIZES = [[10, "a house"], [110, "a football field"], [8849, "the height of Mount Everest"], [21600, "Manhattan"], [446e3, "the Grand Canyon"], [3474e3, "the Moon"], [12742e3, "the Earth"], [139820e3, "Jupiter"], [1.3927e9, "the Sun"], [1.496e11, "the way to the Sun"], [9.01e12, "the orbit of Neptune"], [4.02e16, "the way to the nearest star"], [9.5e20, "the Milky Way"], [2.4e22, "the way to the Andromeda galaxy"], [8.8e26, "all we can see of the universe"]];
export function sizeOf(zoom) {
  const metres = 0.3 * zoom; if (!(metres >= SIZES[0][0])) return null; const [size, name] = SIZES.findLast(([size]) => size <= metres * 1.15), times = metres / size;
  return { name, times: times < 1.5 ? 1 : times < 10 ? Math.round(times) : Number(times.toPrecision(2)) };
}
const NAMES = [[1e30, "nonillion"], [1e27, "octillion"], [1e24, "septillion"], [1e21, "sextillion"], [1e18, "quintillion"], [1e15, "quadrillion"], [1e12, "trillion"], [1e9, "billion"], [1e6, "million"]];
/** 4300000 as { much: 4.3, name: "million" }. */
export function bigWords(value) { const [size, name] = NAMES.find(([size]) => value >= size * 0.9995) ?? [1, ""], much = value / size; return { much: name || much < 10 ? Number(much.toPrecision(2)) : Math.round(much), name }; }

/**
 * Where a Julia set turns around itself without an end: the point that the rule
 * z² + c leaves where it is and pushes everything else away from.
 */
export function eyeOf({ x, y }) {
  const re = 1 - 4 * x, im = -4 * y, far = Math.hypot(re, im), a = Math.sqrt((far + re) / 2), b = Math.sqrt((far - re) / 2) * (im < 0 ? -1 : 1);
  const near = { x: (1 - a) / 2, y: -b / 2 }, other = { x: (1 + a) / 2, y: b / 2 }; return 2 * Math.hypot(near.x, near.y) > 1.02 ? near : other;
}

/** Each picture on the way of a flight is this much narrower than the one before. */
export const GROW = 0.62;
/** In a flight, how wide the next picture to work out is, or 0 when enough lie
 *  ahead. `widths` are the full pictures there are, `kept` how many may stay.
 *  Without the limit a fast graphics card runs on to the goal while the eye is
 *  still far out, and nothing is left for the way between. */
export function aheadInFlight(widths, view, goal, kept) {
  const near = widths.filter(w => w <= view * 1.7);
  if (!near.length) return Math.max(goal, view);
  const finest = Math.min(...near), w = Math.max(goal, finest * GROW);
  return w < finest * 0.999 && w >= view * GROW ** (kept - 2) * 0.999 ? w : 0;
}
/** In a flight, which picture to give up: the widest, while another one still
 *  lies around all that is seen. -1 when there is no such pair. */
export function behindInFlight(widths, view) {
  const around = widths.map((w, i) => [w, i]).filter(([w]) => w >= view);
  return around.length < 2 ? -1 : around.reduce((a, b) => b[0] > a[0] ? b : a)[1];
}
