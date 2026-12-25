/**
 * CARDS-1: the pictures of a greeting card. Eight fronts painted by the app
 * itself, the page with the words, and the sheet of paper that folds into the
 * card. Everything is measured in a card 1000 wide, so the small picture in the
 * list, the card on the screen and the printed one are the same drawing.
 */
export const WIDE = 1000;
/** Width and height of the whole sheet in points; the card is a quarter of it. */
export const PAPERS = Object.freeze({ letter: Object.freeze([612, 792]), a4: Object.freeze([595.28, 841.89]) });
export const heightOf = paper => Math.round(WIDE * PAPERS[paper][1] / PAPERS[paper][0]);

const DISPLAY = 'Cinzel, "Times New Roman", serif', HAND = 'Caveat, "Segoe Print", cursive';
/** The letters a card needs, so nothing is painted before they are here. */
export const FONTS = Object.freeze(["600 60px Cinzel", "700 60px Caveat", "600 60px Caveat"]);
/** `ink` is the title on the front, `accent` the small drawing and the line inside. */
export const DESIGNS = Object.freeze({
  cake: { name: "Birthday cake", font: HAND, ink: "#fff3d6", glow: "rgb(60 10 50/.75)", accent: "#c2557c" },
  balloons: { name: "Balloons", font: HAND, ink: "#24406e", glow: "rgb(255 255 255/.85)", accent: "#e0675c" },
  flowers: { name: "Flowers", font: HAND, ink: "#4b3a3f", glow: "rgb(255 251 243/.95)", accent: "#cf6679" },
  fireworks: { name: "Fireworks", font: DISPLAY, ink: "#ffeec2", glow: "rgb(6 10 40/.9)", accent: "#b98524" },
  hearts: { name: "Hearts", font: HAND, ink: "#fff5f2", glow: "rgb(120 14 48/.7)", accent: "#d23c62" },
  winter: { name: "Winter night", font: DISPLAY, ink: "#fdf6e3", glow: "rgb(8 22 58/.9)", accent: "#2f6d8f" },
  sea: { name: "Evening sea", font: DISPLAY, ink: "#fffaf0", glow: "rgb(94 40 72/.6)", accent: "#d47a4e" },
  stars: { name: "Moon and stars", font: DISPLAY, ink: "#eef6ff", glow: "rgb(6 14 52/.9)", accent: "#4d74c9" },
});

const TURN = Math.PI * 2;
function chance(seed) { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const between = (roll, low, high) => low + roll() * (high - low);
function down(c, from, to, stops) { const fill = c.createLinearGradient(0, from, 0, to); stops.forEach(([at, color]) => fill.addColorStop(at, color)); return fill; }
function round(c, x, y, r, stops, fx = x, fy = y) { const fill = c.createRadialGradient(fx, fy, 0, x, y, r); stops.forEach(([at, color]) => fill.addColorStop(at, color)); return fill; }
function disc(c, x, y, r, fill) { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, TURN); c.fill(); }
/** Light that adds to what is behind it. `color` is "r g b". */
function light(c, x, y, r, color, strong = 1) { c.save(); c.globalCompositeOperation = "lighter"; disc(c, x, y, r, round(c, x, y, r, [[0, `rgb(${color}/${strong})`], [.25, `rgb(${color}/${strong * .42})`], [.6, `rgb(${color}/${strong * .1})`], [1, `rgb(${color}/0)`]])); c.restore(); }
function starfield(c, roll, count, height, low = .5) { for (let i = 0; i < count; i++) { const x = roll() * WIDE, y = roll() ** 1.25 * height, big = roll(); c.globalAlpha = between(roll, .3, 1); disc(c, x, y, low + big ** 6 * 2.6, big > .7 ? "#fff6df" : "#dcebff"); if (big > .965) { c.globalAlpha = 1; light(c, x, y, 26, "190 220 255", .7); } } c.globalAlpha = 1; }
function heart(c, x, y, s, turn = 0) { c.save(); c.translate(x, y); c.rotate(turn); c.scale(s, s); c.beginPath(); c.moveTo(0, .92); c.bezierCurveTo(-.36, .56, -1, .2, -1, -.32); c.bezierCurveTo(-1, -.72, -.7, -.92, -.46, -.92); c.bezierCurveTo(-.22, -.92, -.06, -.74, 0, -.56); c.bezierCurveTo(.06, -.74, .22, -.92, .46, -.92); c.bezierCurveTo(.7, -.92, 1, -.72, 1, -.32); c.bezierCurveTo(1, .2, .36, .56, 0, .92); c.closePath(); c.restore(); }

/** The outline of heart(), as points. */
const HEART = [[[0, .92], [-.36, .56], [-1, .2], [-1, -.32]], [[-1, -.32], [-1, -.72], [-.7, -.92], [-.46, -.92]], [[-.46, -.92], [-.22, -.92], [-.06, -.74], [0, -.56]]].flatMap(([p, q, r, s]) => Array.from({ length: 12 }, (_, i) => { const t = i / 12, u = 1 - t; return [0, 1].map(k => u ** 3 * p[k] + 3 * u * u * t * q[k] + 3 * u * t * t * r[k] + t ** 3 * s[k]); })).concat([[0, -.56]]);
HEART.push(...HEART.slice(1, -1).reverse().map(([x, y]) => [-x, y]));
/** A crescent, open to the upper right. */
function crescent(c, x, y, r) { const open = -.35, far = r * .46, inner = r * .82, half = Math.acos((r * r + far * far - inner * inner) / (2 * r * far)), ix = x + Math.cos(open) * far, iy = y + Math.sin(open) * far, to = turn => Math.atan2(y + Math.sin(turn) * r - iy, x + Math.cos(turn) * r - ix); c.beginPath(); c.arc(x, y, r, open + half, open - half + TURN); c.arc(ix, iy, inner, to(open - half), to(open + half), true); c.closePath(); }

function cake(c, H, roll) {
  c.fillStyle = down(c, 0, H, [[0, "#2c1140"], [.5, "#6d2358"], [.8, "#b5476a"], [1, "#e48a78"]]); c.fillRect(0, 0, WIDE, H);
  for (let i = 0; i < 46; i++) light(c, roll() * WIDE, between(roll, .02, .9) * H, between(roll, 18, 74), roll() > .5 ? "255 190 120" : "255 120 170", between(roll, .1, .34));
  light(c, 500, H * .5, 560, "255 170 90", .5);
  const foot = H * .925;
  // The table and the plate.
  c.fillStyle = down(c, foot - 24, H, [[0, "#7c2b52"], [1, "#4a1740"]]); c.beginPath(); c.ellipse(500, foot + 150, 900, 190, 0, 0, TURN); c.fill();
  c.fillStyle = "rgb(30 6 34/.45)"; c.beginPath(); c.ellipse(500, foot + 32, 400, 34, 0, 0, TURN); c.fill();
  c.fillStyle = down(c, foot - 30, foot + 30, [[0, "#fffaf0"], [1, "#e6b9b0"]]); c.beginPath(); c.ellipse(500, foot, 385, 34, 0, 0, TURN); c.fill();
  c.fillStyle = "#f7dcd2"; c.beginPath(); c.ellipse(500, foot - 6, 345, 25, 0, 0, TURN); c.fill();
  const tier = (half, bottom, tall, body, icing, drops) => {
    const top = bottom - tall, flat = half * .085;
    c.fillStyle = (fill => { fill.addColorStop(0, body[0]); fill.addColorStop(.32, body[1]); fill.addColorStop(1, body[2]); return fill; })(c.createLinearGradient(500 - half, 0, 500 + half, 0));
    c.beginPath(); c.moveTo(500 - half, top); c.lineTo(500 - half, bottom); c.ellipse(500, bottom, half, flat, 0, Math.PI, 0, true); c.lineTo(500 + half, top); c.closePath(); c.fill();
    // A row of pearls round its foot.
    for (let i = 0; i <= 26; i++) { const a = Math.PI * i / 26, x = 500 - Math.cos(a) * half, y = bottom + Math.sin(a) * flat - 5; disc(c, x, y, 9, round(c, x, y, 9, [[0, "#ffffff"], [.6, "#ffe9d6"], [1, "#dba59a"]], x - 3, y - 3)); }
    // Icing that runs down.
    c.fillStyle = (fill => { fill.addColorStop(0, icing[0]); fill.addColorStop(.35, icing[1]); fill.addColorStop(1, icing[2]); return fill; })(c.createLinearGradient(500 - half, 0, 500 + half, 0));
    c.beginPath(); c.ellipse(500, top, half + 5, flat + 3, 0, Math.PI, 0); const step = half * 2 / drops;
    for (let i = drops; i > 0; i--) { const right = 500 - half - 4 + i * (step + 8 / drops), left = right - step - 8 / drops, mid = (left + right) / 2, base = top + Math.sin(Math.acos(Math.max(-1, Math.min(1, (mid - 500) / half)))) * flat, run = base + between(roll, .16, .46) * tall; c.bezierCurveTo(right, run + 14, right - step * .3, run + 18, mid, run); c.bezierCurveTo(left + step * .34, base + tall * .1, left + step * .1, base + tall * .08, left, i === 1 ? top : base + tall * .05); }
    c.closePath(); c.fill();
    c.fillStyle = "rgb(255 255 255/.34)"; c.beginPath(); c.ellipse(500 - half * .12, top - 1, half * .72, flat * .55, 0, 0, TURN); c.fill();
  };
  const tall = (H * .925 - H * .6) / 2.9;
  tier(305, foot - 14, tall * 1.12, ["#e9a0a4", "#ffe3d8", "#c97084"], ["#ffd3da", "#fff6f2", "#e795a9"], 11);
  tier(222, foot - 14 - tall * 1.12, tall, ["#d98aa6", "#ffd4dd", "#b45680"], ["#fff0dc", "#fffdf6", "#eec2a8"], 8);
  tier(142, foot - 14 - tall * 2.12, tall * .86, ["#e9a0a4", "#ffe3d8", "#c97084"], ["#ffc2d2", "#fff0f3", "#df7f9f"], 6);
  for (let i = 0; i < 30; i++) { const low = roll() > .4, half = low ? 290 : 208, a = between(roll, .25, 2.9), x = 500 - Math.cos(a) * half, y = foot - 14 - (low ? tall * between(roll, .15, .5) : tall * between(roll, 1.27, 1.6)); c.save(); c.translate(x, y); c.rotate(roll() * 6); c.fillStyle = ["#ffd86b", "#7fd3e8", "#ff7d9c", "#b99cf0"][i % 4]; c.beginPath(); c.roundRect(-8, -2.5, 16, 5, 2.5); c.fill(); c.restore(); }
  const top = foot - 14 - tall * 2.98;
  [-88, -44, 0, 44, 88].forEach((off, i) => {
    const x = 500 + off, y = top + (i % 2 ? 5 : -3), high = 92 + (i === 2 ? 16 : i % 2 ? -4 : 0), colors = [["#8fdcf0", "#3f9fc6"], ["#ffe08a", "#e5a53a"], ["#ff9db8", "#d84f7c"]][i % 3];
    c.save(); c.beginPath(); c.roundRect(x - 8, y - high, 16, high, 5); c.clip(); c.fillStyle = colors[0]; c.fillRect(x - 8, y - high, 16, high); c.strokeStyle = "#ffffff"; c.lineWidth = 6; for (let s = -20; s < high + 20; s += 20) { c.beginPath(); c.moveTo(x - 12, y - s); c.lineTo(x + 12, y - s - 15); c.stroke(); } c.fillStyle = `${colors[1]}66`; c.fillRect(x + 3, y - high, 6, high); c.restore();
    const f = y - high - 6; light(c, x, f - 22, 150, "255 170 70", .62); c.strokeStyle = "#5a2a2a"; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, y - high); c.lineTo(x, f - 6); c.stroke();
    c.fillStyle = round(c, x, f - 14, 40, [[0, "#ffffff"], [.3, "#fff2ae"], [.62, "#ffb23e"], [1, "#ff6a2a"]]); c.beginPath(); c.moveTo(x, f - 56); c.bezierCurveTo(x + 5, f - 38, x + 15, f - 26, x + 12, f - 12); c.bezierCurveTo(x + 9, f + 2, x - 9, f + 2, x - 12, f - 12); c.bezierCurveTo(x - 15, f - 26, x - 5, f - 38, x, f - 56); c.fill();
  });
}

function cloud(c, x, y, s, color, alpha) { c.save(); c.globalAlpha = alpha; [[0, 0, 60], [55, -22, 74], [120, -6, 62], [176, 8, 44], [-46, 14, 40], [70, 18, 60]].forEach(([dx, dy, r]) => disc(c, x + dx * s, y + dy * s, r * s, round(c, x + dx * s, y + dy * s, r * s, [[0, `rgb(${color})`], [.55, `rgb(${color}/.8)`], [1, `rgb(${color}/0)`]]))); c.restore(); }
function balloons(c, H, roll) {
  c.fillStyle = down(c, 0, H, [[0, "#9fd0f5"], [.42, "#d6ecfb"], [.72, "#ffe9d8"], [1, "#ffcdb8"]]); c.fillRect(0, 0, WIDE, H);
  light(c, 830, H * .1, 520, "255 240 200", .55);
  [[60, .16, 1.1], [690, .09, .8], [560, .34, 1.4], [-20, .52, 1.5], [720, .64, 1.5], [120, .86, 1.9], [620, .95, 2.1]].forEach(([x, y, s]) => cloud(c, x, y * H, s, "255 255 255", .8));
  const knot = [500, H * 1.02], all = [[500, .47, 104, 1], [338, .53, 98, 3], [664, .52, 100, 0], [420, .59, 106, 2], [582, .6, 104, 4], [262, .65, 88, 0], [742, .65, 90, 2], [500, .7, 104, 5], [356, .73, 92, 4], [650, .74, 94, 1]];
  const hues = [["#ffb3a6", "#ee5d50", "#a92d38"], ["#ffe6a3", "#f7b733", "#c27a10"], ["#aee3f2", "#3fa7cf", "#1c6792"], ["#f9bfdc", "#e4659f", "#9c2f68"], ["#d6c6fb", "#8f73dc", "#523a9c"], ["#c6efc0", "#5dbd72", "#2b7c4a"]];
  c.lineWidth = 2; c.strokeStyle = "rgb(70 60 90/.4)";
  for (const [x, y, r] of all) { c.beginPath(); c.moveTo(x, y * H + r * 1.3); c.bezierCurveTo(x + (roll() - .5) * 50, y * H + r * 2.4, 500 + (x - 500) * .25, H * .93, ...knot); c.stroke(); }
  for (const [x, part, r, hue] of [...all].sort((a, b) => a[1] - b[1])) {
    const y = part * H, [pale, plain, deep] = hues[hue], shape = grow => { c.beginPath(); c.moveTo(x, y + r * 1.28 * grow); c.bezierCurveTo(x - r * .42, y + r * 1.12, x - r * 1.02 * grow, y + r * .5, x - r * grow, y - r * .08); c.bezierCurveTo(x - r * grow, y - r * .75, x - r * .55, y - r * 1.12 * grow, x, y - r * 1.12 * grow); c.bezierCurveTo(x + r * .55, y - r * 1.12 * grow, x + r * grow, y - r * .75, x + r * grow, y - r * .08); c.bezierCurveTo(x + r * 1.02 * grow, y + r * .5, x + r * .42, y + r * 1.12, x, y + r * 1.28 * grow); c.closePath(); };
    c.save(); c.shadowColor = "rgb(60 40 80/.28)"; c.shadowBlur = 26; c.shadowOffsetY = 12; shape(1); c.fillStyle = round(c, x, y, r * 1.5, [[0, pale], [.42, plain], [1, deep]], x - r * .34, y - r * .5); c.fill(); c.restore();
    c.fillStyle = deep; c.beginPath(); c.moveTo(x, y + r * 1.22); c.lineTo(x - 10, y + r * 1.42); c.lineTo(x + 10, y + r * 1.42); c.closePath(); c.fill();
    c.save(); shape(1); c.clip(); c.translate(x - r * .4, y - r * .55); c.rotate(-.55); c.scale(.55, 1); disc(c, 0, 0, r * .4, round(c, 0, 0, r * .4, [[0, "rgb(255 255 255/.95)"], [.45, "rgb(255 255 255/.5)"], [1, "rgb(255 255 255/0)"]])); c.restore();
    c.save(); shape(.985); c.clip(); c.strokeStyle = "rgb(255 255 255/.3)"; c.lineWidth = r * .1; c.beginPath(); c.arc(x - r * .06, y - r * .06, r * .9, .25, 1.25); c.stroke(); c.restore();
  }
}

function leaf(c, x, y, long, turn, color) { c.save(); c.translate(x, y); c.rotate(turn); c.fillStyle = (fill => { fill.addColorStop(0, color[1]); fill.addColorStop(1, color[0]); return fill; })(c.createLinearGradient(0, 0, long, 0)); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(long * .25, -long * .3, long * .72, -long * .24, long, 0); c.bezierCurveTo(long * .72, long * .2, long * .25, long * .24, 0, 0); c.fill(); c.strokeStyle = "rgb(255 255 255/.35)"; c.lineWidth = Math.max(1, long * .012); c.beginPath(); c.moveTo(long * .05, 0); c.quadraticCurveTo(long * .5, -long * .05, long * .92, 0); for (let i = 2; i < 8; i++) { const at = long * i / 9; c.moveTo(at, -long * .02); c.lineTo(at + long * .09, -long * .11); c.moveTo(at, -long * .02); c.lineTo(at + long * .09, long * .08); } c.stroke(); c.restore(); }
function bloom(c, x, y, r, [pale, plain, deep, heartOf], roll, petals = 0) {
  c.save(); c.translate(x, y); c.rotate(roll() * 6); c.shadowColor = "rgb(80 40 50/.22)"; c.shadowBlur = r * .16; c.shadowOffsetY = r * .05;
  const petal = (long, wide, turn, a, b) => { c.save(); c.rotate(turn); const fill = c.createRadialGradient(long * .1, 0, 0, long * .5, 0, long * .75); fill.addColorStop(0, b); fill.addColorStop(.6, a); fill.addColorStop(1, pale); c.fillStyle = fill; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(long * .2, -wide, long * .95, -wide * 1.05, long, -wide * .12); c.quadraticCurveTo(long * .95, 0, long, wide * .12); c.bezierCurveTo(long * .95, wide * 1.05, long * .2, wide, 0, 0); c.fill(); c.restore(); };
  if (petals) { // An open flower: one or two rounds of long petals and a full heart.
    for (const [size, off, color] of [[1, 0, plain], [.8, .5, pale]]) for (let i = 0; i < petals; i++) petal(r * size, r * 1.7 / petals * size, TURN * (i + off) / petals + (roll() - .5) * .08, color, deep);
    c.shadowBlur = 0; disc(c, 0, 0, r * .27, round(c, 0, 0, r * .27, [[0, heartOf[0]], [1, heartOf[1]]], -r * .08, -r * .08)); for (let i = 0; i < 40; i++) { const a = i * 2.39996, d = Math.sqrt(i / 40) * r * .25; disc(c, Math.cos(a) * d, Math.sin(a) * d, r * .022, i % 3 ? heartOf[2] : heartOf[0]); }
  } else { // A rose: petals in rings that close to the middle.
    for (let ring = 0; ring < 6; ring++) { const size = 1 - ring * .155, count = 7 - Math.floor(ring / 2); for (let i = 0; i < count; i++) petal(r * size, r * .5 * size, TURN * i / count + ring * .62 + (roll() - .5) * .12, ring % 2 ? pale : plain, deep); }
    c.shadowBlur = 0; c.strokeStyle = deep; c.lineWidth = r * .03; c.lineCap = "round"; c.beginPath(); for (let a = 0; a < 9; a += .2) { const d = a / 9 * r * .17; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); } c.stroke();
  }
  c.restore();
}
function flowers(c, H, roll) {
  c.fillStyle = down(c, 0, H, [[0, "#fffaf0"], [.6, "#fdf1e6"], [1, "#f8ddd4"]]); c.fillRect(0, 0, WIDE, H);
  for (let i = 0; i < 9; i++) { c.globalAlpha = .5; const x = roll() * WIDE, y = between(roll, .35, 1) * H, r = between(roll, 120, 260); disc(c, x, y, r, round(c, x, y, r, [[0, ["#fbd5cf", "#dfe9d2", "#e4def5"][i % 3]], [1, "rgb(255 250 240/0)"]])); } c.globalAlpha = 1;
  const green = [["#8fae7c", "#4f7a55"], ["#a9c39a", "#6f9670"], ["#6f9a86", "#3a6a5c"]], blush = ["#fff0ee", "#f7b9b9", "#d9697c", ["#ffe9a8", "#e0a13c", "#a8641c"]], coral = ["#ffe0cf", "#f79b7e", "#cf4f45", ["#ffe9a8", "#e0a13c", "#a8641c"]], cream = ["#ffffff", "#fdf0dc", "#e8b88a", ["#ffe28a", "#dd9a2e", "#9a5a18"]], blue = ["#eef1ff", "#aab8ee", "#6478c8", ["#fff0b0", "#e6b04a", "#a8701c"]], wine = ["#f6b9c6", "#cf4f72", "#86213f", ["#ffe9a8", "#e0a13c", "#a8641c"]];
  // From the top corner a few hang down, and the rest is a garden at the foot.
  [[1010, -10, 2.5, 210], [960, 30, 2.05, 190], [1010, 90, 2.7, 170], [900, -20, 1.75, 150], [-10, 0, .7, 170], [40, -10, 1.15, 130]].forEach(([x, y, turn, long], i) => leaf(c, x, y, long, turn, green[i % 3]));
  bloom(c, 965, 38, 112, coral, roll); bloom(c, 838, 14, 62, cream, roll, 11); bloom(c, 985, 178, 56, blue, roll, 9); bloom(c, 26, 24, 74, blush, roll);
  const line = x => H * (.68 + .1 * Math.sin((x - 60) / WIDE * Math.PI)); // lower in the middle, high at the sides
  for (let i = 0; i < 44; i++) { const x = between(roll, -20, 1020), y = line(x) + between(roll, -30, 210); leaf(c, x, y, between(roll, 110, 210), -Math.PI / 2 + (x - 500) / 900 + between(roll, -.7, .7), green[i % 3]); }
  c.strokeStyle = "#6f9670"; c.lineWidth = 3; for (let i = 0; i < 15; i++) { const x = 30 + i * 67 + between(roll, -20, 20), y = line(x) - between(roll, 40, 130); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 14, y + 90, x - 6, H); c.stroke(); for (let k = 0; k < 7; k++) disc(c, x + between(roll, -15, 15), y + k * 11 - 14, between(roll, 5, 9), ["#aab8ee", "#f7b9b9", "#f6d27c"][i % 3]); }
  const plants = [[90, 0, 120, wine, 0], [905, 10, 128, blush, 0], [260, 60, 104, cream, 13], [735, 40, 108, blue, 12], [500, 34, 134, coral, 0], [380, 128, 92, blush, 0], [622, 138, 98, cream, 0], [152, 178, 110, blue, 11], [850, 190, 112, wine, 0], [20, 150, 70, cream, 10], [985, 150, 70, coral, 10], [280, 236, 116, coral, 0], [490, 226, 112, wine, 12], [712, 262, 118, blush, 0], [40, 300, 118, blush, 0], [952, 320, 118, cream, 13], [400, 340, 118, cream, 0], [590, 350, 112, blue, 12], [170, 360, 110, wine, 0], [806, 390, 112, coral, 12], [300, 430, 120, blush, 12], [500, 450, 118, coral, 0], [690, 460, 118, wine, 0]];
  for (const [x, off, r, color, petals] of plants) bloom(c, x, line(x) + off * H / 1300, r, color, roll, petals);
  for (let i = 0; i < 34; i++) disc(c, roll() * WIDE, line(500) + between(roll, 40, 420), between(roll, 6, 11), ["#ffffff", "#fbe3a4", "#f3c3cf"][i % 3]);
}

function fireworks(c, H, roll) {
  c.fillStyle = down(c, 0, H, [[0, "#070b2e"], [.5, "#1b1f5c"], [.74, "#54306f"], [.8, "#8a4a72"]]); c.fillRect(0, 0, WIDE, H); starfield(c, roll, 200, H * .7);
  const shore = H * .8, burst = (x, y, r, color, core) => {
    light(c, x, y, r * 1.2, color, .32); c.save(); c.globalCompositeOperation = "lighter"; c.lineCap = "round";
    for (let ring = 0; ring < 3; ring++) { const rays = 30 - ring * 7; for (let i = 0; i < rays; i++) { const a = TURN * i / rays + ring * .3 + (roll() - .5) * .1, long = r * (1 - ring * .28) * between(roll, .86, 1.06), sag = long * long / r * .16, fx = x + Math.cos(a) * long, fy = y + Math.sin(a) * long + sag, sx = x + Math.cos(a) * long * .2, sy = y + Math.sin(a) * long * .2, line = c.createLinearGradient(sx, sy, fx, fy); line.addColorStop(0, `rgb(${core}/0)`); line.addColorStop(.6, `rgb(${color}/.55)`); line.addColorStop(1, `rgb(${core}/1)`); c.strokeStyle = line; c.lineWidth = 3.2 - ring * .5; c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(x + Math.cos(a) * long * .7, y + Math.sin(a) * long * .7, fx, fy); c.stroke(); disc(c, fx, fy, 4.5 - ring * .7, `rgb(${core})`); light(c, fx, fy, 17, color, .8); } }
    c.restore(); light(c, x, y, r * .34, core, .5);
  };
  const shows = [[270, .5, 210, "255 170 60", "255 240 200"], [735, .45, 236, "255 90 130", "255 214 220"], [505, .64, 176, "90 190 255", "224 246 255"], [140, .7, 112, "190 130 255", "240 224 255"], [872, .69, 122, "110 230 170", "226 255 238"], [60, .37, 90, "255 120 100", "255 226 210"], [945, .25, 84, "255 200 90", "255 244 210"], [520, .39, 74, "255 220 130", "255 250 224"]];
  for (const [x, y, r, color, core] of shows) burst(x, y * H, r, color, core);
  // The town on the far shore, and the lights in the water.
  c.fillStyle = "#0b0d33"; c.beginPath(); c.moveTo(0, shore); for (let x = 0; x <= WIDE; x += 34) { const high = 14 + roll() * 44 + (x > 380 && x < 620 ? 16 : 0); c.lineTo(x, shore - high); c.lineTo(x + 34, shore - high); } c.lineTo(WIDE, shore + 2); c.closePath(); c.fill(); for (let i = 0; i < 90; i++) { c.fillStyle = roll() > .3 ? "#ffd98a" : "#ffb070"; c.globalAlpha = between(roll, .4, 1); c.fillRect(roll() * WIDE, shore - 3 - roll() * 22, 3.5, 3.5); } c.globalAlpha = 1;
  c.fillStyle = down(c, shore, H, [[0, "#4d2c66"], [.35, "#231f58"], [1, "#0a0c33"]]); c.fillRect(0, shore, WIDE, H - shore); c.save(); c.globalCompositeOperation = "lighter";
  for (const [x, , r, color] of shows) for (let i = 0; i < 26; i++) { const y = shore + 6 + i / 26 * (H - shore) * .96, wide = r * between(roll, .12, .62) * (1 - i / 40); c.fillStyle = `rgb(${color}/${.34 * (1 - i / 28)})`; c.beginPath(); c.ellipse(x + (roll() - .5) * r * .5, y, wide, 2.6, 0, 0, TURN); c.fill(); } c.restore();
}

function hearts(c, H, roll) {
  c.fillStyle = round(c, 500, H * .6, H * .85, [[0, "#ff8a8f"], [.4, "#e2476c"], [.75, "#a51d4e"], [1, "#5f0f38"]]); c.fillRect(0, 0, WIDE, H);
  for (let i = 0; i < 34; i++) { const x = roll() * WIDE, y = roll() * H; light(c, x, y, between(roll, 24, 100), "255 170 160", between(roll, .08, .26)); }
  const cx = 500, cy = H * .655, big = Math.min(330, H * .26); light(c, cx, cy, big * 1.9, "255 190 150", .55);
  // One large heart, filled with small ones that hardly touch each other.
  c.save(); heart(c, cx, cy, big * 1.08); c.fillStyle = round(c, cx, cy, big * 1.3, [[0, "rgb(150 14 62/.75)"], [1, "rgb(110 8 50/.6)"]]); c.shadowColor = "rgb(255 190 170/.8)"; c.shadowBlur = 60; c.fill();
  const edge = HEART.map(([x, y]) => [x * big, y * big]), inside = (x, y) => { let is = false; for (let i = 0, j = edge.length - 1; i < edge.length; j = i++) { const [ax, ay] = edge[i], [bx, by] = edge[j]; if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) is = !is; } return is; }, put = [];
  for (let i = 0; i < 9000 && put.length < 420; i++) { const want = i < 500 ? between(roll, 34, 46) : i < 2200 ? between(roll, 17, 26) : between(roll, 7, 13), x = between(roll, -1, 1) * big, y = between(roll, -1, 1) * big; if (![[0, 1], [0, -.6], [.8, -.3], [-.8, -.3]].every(([u, v]) => inside(x + u * want * .8, y + v * want * .8)) || put.some(([px, py, pr]) => Math.hypot(px - x, py - y) < (pr + want) * .86)) continue; put.push([x, y, want]); }
  const tones = [["#fff6f0", "#ffd0c8"], ["#ffd9a8", "#ff9f7a"], ["#ffb3bf", "#f0577c"], ["#ffe9ef", "#ff9db4"], ["#f77795", "#c42253"]];
  put.forEach(([x, y, r], i) => { const [pale, deep] = tones[i % 5]; c.shadowColor = "rgb(90 0 40/.35)"; c.shadowBlur = r * .4; c.shadowOffsetY = r * .14; c.fillStyle = round(c, cx + x, cy + y, r * 1.3, [[0, pale], [1, deep]], cx + x - r * .3, cy + y - r * .4); heart(c, cx + x, cy + y, r, between(roll, -.35, .35)); c.fill(); }); c.restore();
  for (let i = 0; i < 26; i++) { const x = roll() * WIDE, y = between(roll, .3, 1) * H, r = between(roll, 10, 34); if (Math.hypot((x - cx) / big, (y - cy) / big) < 1.25) continue; c.globalAlpha = between(roll, .25, .75); c.fillStyle = round(c, x, y, r * 1.2, [[0, "#ffe6e2"], [1, "#ff8fa6"]], x - r * .3, y - r * .4); heart(c, x, y, r, between(roll, -.5, .5)); c.fill(); } c.globalAlpha = 1;
}

function pine(c, x, foot, tall, tone) {
  c.fillStyle = "#2a1e2c"; c.fillRect(x - tall * .025, foot - tall * .1, tall * .05, tall * .12);
  for (let i = 0; i < 6; i++) { const base = foot - tall * (.06 + i * .15), half = tall * (.3 - i * .045), top = base - tall * .27; c.fillStyle = down(c, top, base, [[0, tone[0]], [1, tone[1]]]); c.beginPath(); c.moveTo(x, top); c.quadraticCurveTo(x + half * .3, base - tall * .07, x + half, base); c.quadraticCurveTo(x + half * .5, base - tall * .012, x, base + tall * .02); c.quadraticCurveTo(x - half * .5, base - tall * .012, x - half, base); c.quadraticCurveTo(x - half * .3, base - tall * .07, x, top); c.fill();
    c.fillStyle = tone[2]; c.beginPath(); c.moveTo(x, top); c.quadraticCurveTo(x + half * .26, base - tall * .085, x + half * .92, base - tall * .006); c.quadraticCurveTo(x + half * .5, base - tall * .06, x + half * .2, base - tall * .034); c.quadraticCurveTo(x - half * .1, base - tall * .09, x - half * .36, base - tall * .04); c.quadraticCurveTo(x - half * .7, base - tall * .05, x - half * .92, base - tall * .006); c.quadraticCurveTo(x - half * .26, base - tall * .085, x, top); c.fill(); }
}
function winter(c, H, roll) {
  c.fillStyle = down(c, 0, H, [[0, "#0a1a48"], [.4, "#1f4080"], [.66, "#5a7fb8"], [.8, "#c9a9b8"]]); c.fillRect(0, 0, WIDE, H); starfield(c, roll, 190, H * .55);
  light(c, 800, H * .4, 330, "200 220 255", .6); disc(c, 800, H * .4, 58, round(c, 800, H * .4, 62, [[0, "#ffffff"], [.7, "#fdf3dc"], [1, "#e3d6c4"]], 782, H * .4 - 18));
  const hill = (base, swing, phase, stops) => { c.fillStyle = down(c, base - swing, base + 300, stops); c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= WIDE; x += 20) c.lineTo(x, base + Math.sin(x / 210 + phase) * swing + Math.sin(x / 97 + phase * 2) * swing * .25); c.lineTo(WIDE, H); c.fill(); };
  hill(H * .665, 34, 1, [[0, "#8fa9d4"], [1, "#6f8fc4"]]); for (let i = 0; i < 26; i++) pine(c, i * 41 - 10 + between(roll, -12, 12), H * between(roll, .67, .7), between(roll, 60, 105), ["#5f7fb4", "#46669c", "#a9c0e2"]);
  hill(H * .74, 30, 3.1, [[0, "#c6d8f0"], [1, "#8fabd6"]]); [[70, .775, 210], [165, .79, 160], [905, .775, 230], [810, .785, 160], [985, .8, 180], [-5, .8, 170]].forEach(([x, y, tall]) => pine(c, x, H * y, tall, ["#3a6476", "#173c52", "#e2eefb"]));
  // The cabin, with a light in it.
  const x = 400, y = H * .845, w = 230, t = 104; light(c, x + 115, y - 50, 330, "255 180 90", .5);
  c.fillStyle = down(c, y - t, y, [[0, "#6b3f35"], [1, "#47272a"]]); c.fillRect(x, y - t, w, t); c.strokeStyle = "rgb(30 12 16/.5)"; c.lineWidth = 3; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(x, y - t + i * 17); c.lineTo(x + w, y - t + i * 17); c.stroke(); }
  c.fillStyle = "#52302e"; c.fillRect(x + 164, y - t - 98, 32, 70); c.fillStyle = "#f6faff"; c.beginPath(); c.roundRect(x + 159, y - t - 108, 42, 16, 8); c.fill(); for (let i = 0; i < 9; i++) { const r = 20 + i * 8, sx = x + 180 + Math.sin(i * .8) * 15 + i * 6, sy = y - t - 122 - i * 22; c.globalAlpha = .5 - i * .05; disc(c, sx, sy, r, round(c, sx, sy, r, [[0, "rgb(238 244 255/.9)"], [1, "rgb(238 244 255/0)"]])); } c.globalAlpha = 1;
  c.fillStyle = "#3b2024"; c.beginPath(); c.moveTo(x - 26, y - t + 8); c.lineTo(x + w / 2, y - t - 92); c.lineTo(x + w + 26, y - t + 8); c.fill(); c.fillStyle = down(c, y - t - 110, y - t + 10, [[0, "#ffffff"], [1, "#cfdff5"]]); c.beginPath(); c.moveTo(x - 38, y - t + 8); c.quadraticCurveTo(x + w / 2 - 20, y - t - 104, x + w / 2, y - t - 112); c.quadraticCurveTo(x + w / 2 + 20, y - t - 104, x + w + 38, y - t + 8); c.quadraticCurveTo(x + w + 24, y - t + 20, x + w + 8, y - t + 2); c.lineTo(x + w / 2, y - t - 74); c.lineTo(x - 8, y - t + 2); c.quadraticCurveTo(x - 24, y - t + 20, x - 38, y - t + 8); c.fill();
  for (const wx of [26, 156]) { c.fillStyle = round(c, x + wx + 24, y - 58, 44, [[0, "#fff6cf"], [.6, "#ffcf6e"], [1, "#f29a3a"]]); c.fillRect(x + wx, y - 82, 48, 46); c.strokeStyle = "#3b2024"; c.lineWidth = 5; c.strokeRect(x + wx, y - 82, 48, 46); c.beginPath(); c.moveTo(x + wx + 24, y - 82); c.lineTo(x + wx + 24, y - 36); c.moveTo(x + wx, y - 59); c.lineTo(x + wx + 48, y - 59); c.stroke(); light(c, x + wx + 24, y - 59, 90, "255 180 80", .55); } c.fillStyle = "#8a4a34"; c.fillRect(x + 93, y - 74, 44, 74); disc(c, x + 115, y - 50, 11, "#3f7d56"); disc(c, x + 115, y - 50, 5, "#8a4a34"); disc(c, x + 115, y - 40, 3.5, "#e2475a");
  hill(H * .865, 20, 5, [[0, "#f4f8ff"], [1, "#a9c2e8"]]); c.save(); c.globalCompositeOperation = "multiply"; c.fillStyle = round(c, 515, H * .9, 300, [[0, "#ffe2b0"], [1, "#ffffff"]]); c.fillRect(200, H * .85, 640, H * .15); c.restore();
  // A tree with lights beside it.
  const tx = 745, ty = H * .905, tall = H * .235; pine(c, tx, ty, tall, ["#2f7358", "#12402f", "#e9f4f6"]); for (let i = 0; i < 34; i++) { const at = i / 33, y = ty - tall * (.1 + at * .78), half = tall * .26 * (1 - at * .86), px = tx + Math.sin(i * 2.3) * half * .82, color = ["255 214 110", "255 96 96", "110 200 255", "255 160 220"][i % 4]; light(c, px, y, 26, color, .9); disc(c, px, y, 5, `rgb(${color})`); } light(c, tx, ty - tall * 1.09, 90, "255 220 130", .9); c.fillStyle = "#ffe9a8"; spark(c, tx, ty - tall * 1.09, 26); c.fill();
  for (let i = 0; i < 230; i++) { const r = 1.4 + roll() ** 3 * 6; c.globalAlpha = between(roll, .35, .95); disc(c, roll() * WIDE, roll() * H, r, "#ffffff"); } c.globalAlpha = 1;
}
function spark(c, x, y, r, points = 5, inner = .42) { c.beginPath(); for (let i = 0; i < points * 2; i++) { const a = -Math.PI / 2 + Math.PI * i / points, d = i % 2 ? r * inner : r; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.closePath(); }

function sea(c, H, roll) {
  const shore = H * .63; c.fillStyle = down(c, 0, shore, [[0, "#4a4a8c"], [.34, "#a85f8f"], [.62, "#ee8a72"], [.86, "#ffc27a"], [1, "#ffe2a6"]]); c.fillRect(0, 0, WIDE, H);
  light(c, 500, shore - 60, 620, "255 210 130", .55);
  for (let i = 0; i < 22; i++) { const y = between(roll, .3, .58) * H, x = between(roll, -100, 1000), long = between(roll, 160, 460), warm = y / shore; c.globalAlpha = between(roll, .16, .4); c.fillStyle = warm > .72 ? "#fff0c8" : "#ffb39a"; c.beginPath(); c.ellipse(x, y, long, between(roll, 5, 15), (roll() - .5) * .05, 0, TURN); c.fill(); } c.globalAlpha = 1;
  disc(c, 500, shore - 62, 84, round(c, 500, shore - 62, 84, [[0, "#ffffff"], [.55, "#fff6d2"], [1, "#ffe08e"]])); light(c, 500, shore - 62, 260, "255 236 170", .7);
  c.fillStyle = "#8a5a86"; c.globalAlpha = .75; c.beginPath(); c.moveTo(0, shore + 1); c.lineTo(0, shore - 66); c.bezierCurveTo(90, shore - 96, 150, shore - 40, 210, shore - 44); c.bezierCurveTo(270, shore - 46, 300, shore - 6, 380, shore + 1); c.fill(); c.fillStyle = "#a56a86"; c.beginPath(); c.moveTo(WIDE, shore + 1); c.lineTo(WIDE, shore - 40); c.bezierCurveTo(900, shore - 72, 850, shore - 20, 720, shore + 1); c.fill(); c.globalAlpha = 1;
  c.fillStyle = down(c, shore, H, [[0, "#f3a877"], [.16, "#c8738a"], [.5, "#6a4a88"], [1, "#2c2a63"]]); c.fillRect(0, shore, WIDE, H - shore);
  // Every wave is a short line, longer and further apart the nearer it is.
  for (let i = 0; i < 640; i++) { const near = roll() ** 1.6, y = shore + 3 + near * (H - shore), toSun = Math.abs(roll() + roll() + roll() - 1.5) * (90 + near * 330), side = roll() > .5 ? 1 : -1, glint = roll() > .38, x = glint ? 500 + side * toSun : roll() * WIDE, long = (10 + near * 70) * between(roll, .5, 1.3); c.globalAlpha = glint ? between(roll, .35, .95) * (1 - Math.min(.7, toSun / 700)) : .22; c.fillStyle = glint ? near < .4 ? "#fff3c4" : "#ffd39a" : roll() > .5 ? "#2c2a63" : "#f3b0a0"; c.beginPath(); c.ellipse(x, y, long, 1.3 + near * 4, 0, 0, TURN); c.fill(); } c.globalAlpha = 1;
  // A small boat, and birds.
  const bx = 745, by = shore + (H - shore) * .3; c.fillStyle = "rgb(30 20 60/.35)"; c.beginPath(); c.ellipse(bx, by + 22, 88, 9, 0, 0, TURN); c.fill(); c.fillStyle = "#33244f"; c.beginPath(); c.moveTo(bx - 78, by - 8); c.quadraticCurveTo(bx, by + 4, bx + 86, by - 14); c.quadraticCurveTo(bx + 60, by + 24, bx + 34, by + 22); c.lineTo(bx - 46, by + 22); c.quadraticCurveTo(bx - 70, by + 14, bx - 78, by - 8); c.fill(); c.fillRect(bx - 3, by - 186, 6, 184);
  c.fillStyle = (fill => { fill.addColorStop(0, "#ffe6c2"); fill.addColorStop(1, "#f0a184"); return fill; })(c.createLinearGradient(bx - 70, 0, bx + 90, 0)); c.beginPath(); c.moveTo(bx + 9, by - 182); c.quadraticCurveTo(bx + 82, by - 92, bx + 82, by - 26); c.quadraticCurveTo(bx + 40, by - 18, bx + 9, by - 22); c.fill(); c.beginPath(); c.moveTo(bx - 9, by - 166); c.quadraticCurveTo(bx - 62, by - 82, bx - 66, by - 22); c.quadraticCurveTo(bx - 36, by - 16, bx - 9, by - 20); c.fill();
  c.strokeStyle = "#5b3a66"; c.lineWidth = 4.5; c.lineCap = "round"; for (const [x, y, s] of [[230, .43, 26], [300, .405, 19], [180, .395, 16], [690, .45, 15]]) { c.beginPath(); c.moveTo(x - s, y * H - s * .3); c.quadraticCurveTo(x - s * .4, y * H - s * .62, x, y * H); c.quadraticCurveTo(x + s * .4, y * H - s * .62, x + s, y * H - s * .3); c.stroke(); }
}

function stars(c, H, roll) {
  c.fillStyle = down(c, 0, H, [[0, "#050b30"], [.45, "#12307a"], [.78, "#4a62b8"], [1, "#b9a0d8"]]); c.fillRect(0, 0, WIDE, H);
  c.save(); c.translate(500, H * .42); c.rotate(-.6); for (let i = 0; i < 120; i++) light(c, between(roll, -900, 900), (roll() + roll() + roll() - 1.5) * 190, between(roll, 40, 150), ["130 160 255", "190 140 240", "110 200 255"][i % 3], .075); for (let i = 0; i < 900; i++) { c.globalAlpha = between(roll, .2, .9); disc(c, between(roll, -900, 900), (roll() + roll() + roll() - 1.5) * 210, between(roll, .5, 1.6), "#e9f1ff"); } c.restore(); c.globalAlpha = 1; starfield(c, roll, 260, H * .85, .8);
  const mx = 500, my = H * .6, r = 168; light(c, mx, my, 560, "150 190 255", .5);
  c.save(); c.shadowColor = "rgb(255 240 200/.8)"; c.shadowBlur = 40; c.fillStyle = (fill => { fill.addColorStop(0, "#fffdf2"); fill.addColorStop(.6, "#ffe9b4"); fill.addColorStop(1, "#f2c57a"); return fill; })(c.createLinearGradient(mx - r, my - r, mx + r * .3, my + r)); crescent(c, mx, my, r); c.fill(); c.restore();
  // Stars hung on threads.
  [[190, .47, 24], [300, .72, 17], [676, .53, 30], [800, .66, 20], [886, .45, 17], [110, .64, 16], [742, .4, 14], [330, .41, 14]].forEach(([x, y, s]) => { c.strokeStyle = "rgb(214 230 255/.28)"; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, H * .36 - 60 * (s / 30)); c.lineTo(x, y * H - s); c.stroke(); light(c, x, y * H, s * 4, "255 224 150", .7); c.fillStyle = round(c, x, y * H, s, [[0, "#fffbe6"], [1, "#ffd884"]]); spark(c, x, y * H, s, 5, .48); c.lineJoin = "round"; c.lineWidth = s * .24; c.strokeStyle = "#ffe29c"; c.stroke(); c.fill(); });
  [[-40, .9, 2.2, "120 130 205", .8], [560, .91, 2.3, "120 130 205", .8], [230, .95, 2.4, "196 190 236", .85], [-120, 1, 2.6, "236 226 248", .95], [640, 1.01, 2.7, "236 226 248", .95], [260, 1.035, 2.6, "255 246 250", 1]].forEach(([x, y, s, color, alpha]) => cloud(c, x, y * H, s, color, alpha));
}
const FRONTS = { cake, balloons, flowers, fireworks, hearts, winter, sea, stars };

/** The painted front without its words, 1000 wide and H high, on the canvas's own scale. */
export function paintArt(c, design, H) { c.save(); c.beginPath(); c.rect(0, 0, WIDE, H); c.clip(); FRONTS[design](c, H, chance(20261225)); c.restore(); }

/** `text` in lines no wider than `wide`. A word longer than a line is cut. */
export function linesOf(c, text, wide) {
  const out = [];
  for (const part of String(text).split("\n")) {
    let line = "";
    for (let word of part.split(/\s+/).filter(Boolean)) {
      if (line && c.measureText(`${line} ${word}`).width <= wide) { line += ` ${word}`; continue; }
      if (line) out.push(line);
      while (c.measureText(word).width > wide && word.length > 1) { let cut = word.length - 1; while (cut > 1 && c.measureText(word.slice(0, cut)).width > wide) cut--; out.push(word.slice(0, cut)); word = word.slice(cut); }
      line = word;
    }
    out.push(line);
  }
  return out;
}
/** The largest size at which the text fits the box. */
export function fitText(c, text, { font, weight, from, to, wide, high, line }) {
  for (let size = from; ; size = Math.max(to, size - 2)) {
    c.font = `${weight} ${size}px ${font}`; const lines = linesOf(c, text, wide), words = String(text).split(/\s+/).filter(Boolean);
    if (size <= to || lines.length * size * line <= high && words.every(word => c.measureText(word).width <= wide)) return { size, lines };
  }
}

/** The words of the front, over the picture. */
export function paintTitle(c, design, H, { title = "", name = "" }) {
  const { font, ink, glow } = DESIGNS[design], hand = font === HAND, top = H * .055, high = H * .27; c.save(); c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillStyle = ink; c.shadowColor = glow;
  const wide = 800, head = title ? fitText(c, title, { font, weight: hand ? 700 : 600, from: hand ? 172 : 108, to: 44, wide, high: high * (name ? .7 : 1), line: 1 }) : null, under = name ? fitText(c, name, { font: HAND, weight: 700, from: hand ? 100 : 92, to: 40, wide, high: high * .34, line: 1 }) : null;
  const tall = (head ? head.lines.length * head.size : 0) + (under ? under.size * 1.1 * under.lines.length : 0); let y = top + (high - tall) / 2 + H * .02;
  // The glow is laid twice, so the words can be read over any picture.
  const put = (text, size, at) => { c.shadowBlur = size * .42; c.fillText(text, 500, at); c.shadowBlur = size * .12; c.fillText(text, 500, at); };
  if (head) { c.font = `${hand ? 700 : 600} ${head.size}px ${font}`; for (const line of head.lines) { y += head.size * (hand ? .78 : .86); put(line, head.size, y); y += head.size * (hand ? .22 : .14); } }
  if (under) { c.font = `700 ${under.size}px ${HAND}`; for (const line of under.lines) { y += under.size * .9; put(line, under.size, y); y += under.size * .2; } }
  c.restore();
}
/** The owner's photo on the front, in a white frame below the words. `photo` is anything a canvas can draw. */
export function paintPhoto(c, photo, H) {
  const pw = photo.width, ph = photo.height, shape = Math.max(.8, Math.min(1.3, pw / ph)), room = [780, H * .55]; let w = room[0], h = w / shape; if (h > room[1]) { h = room[1]; w = h * shape; }
  const x = 500 - w / 2, y = H * .375 + (room[1] - h) / 2, cut = Math.min(pw / w, ph / h), sw = w * cut, sh = h * cut;
  c.save(); c.shadowColor = "rgb(10 6 30/.5)"; c.shadowBlur = 50; c.shadowOffsetY = 18; c.fillStyle = "#fffdf8"; c.beginPath(); c.roundRect(x - 20, y - 20, w + 40, h + 40, 18); c.fill(); c.restore();
  // Faces are in the upper part of a tall photo more often than in its middle.
  c.save(); c.beginPath(); c.roundRect(x, y, w, h, 8); c.clip(); c.imageSmoothingQuality = "high"; c.drawImage(photo, (pw - sw) / 2, (ph - sh) * .38, sw, sh, x, y, w, h); c.restore();
}

/** The small drawing that stands over the words and on the back. */
export function paintMark(c, design, x, y, s) {
  const { accent } = DESIGNS[design]; c.save(); c.translate(x, y); c.scale(s / 24, s / 24); c.fillStyle = c.strokeStyle = accent; c.lineWidth = 2; c.lineCap = c.lineJoin = "round"; c.beginPath();
  if (design === "cake") { c.roundRect(-3, -4, 6, 24, 2); c.fill(); c.fillStyle = "#e9a13c"; c.beginPath(); c.moveTo(0, -24); c.bezierCurveTo(8, -14, 6, -7, 0, -7); c.bezierCurveTo(-6, -7, -8, -14, 0, -24); c.fill(); }
  else if (design === "balloons") { c.ellipse(0, -8, 12, 15, 0, 0, TURN); c.fill(); c.beginPath(); c.moveTo(0, 7); c.bezierCurveTo(6, 13, -5, 17, 1, 24); c.stroke(); }
  else if (design === "flowers") { for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(Math.cos(i * TURN / 6) * 12, Math.sin(i * TURN / 6) * 12, 10, 7, i * TURN / 6, 0, TURN); c.fill(); } disc(c, 0, 0, 6, "#e9a13c"); }
  else if (design === "hearts") { heart(c, 0, 0, 19); c.fill(); }
  else if (design === "sea") { c.arc(0, 2, 12, Math.PI, 0); c.fill(); for (const [half, at] of [[21, 7], [14, 14], [7, 21]]) { c.beginPath(); c.moveTo(-half, at); c.lineTo(half, at); c.stroke(); } for (let i = 1; i < 6; i++) { const a = Math.PI + i * Math.PI / 6; c.beginPath(); c.moveTo(Math.cos(a) * 16, 2 + Math.sin(a) * 16); c.lineTo(Math.cos(a) * 22, 2 + Math.sin(a) * 22); c.stroke(); } }
  else if (design === "winter") { for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * TURN / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -21); c.moveTo(-6, -18); c.lineTo(0, -12); c.lineTo(6, -18); c.stroke(); c.restore(); } }
  else if (design === "stars") { crescent(c, 0, 0, 20); c.fill(); }
  else { for (let i = 0; i < 12; i++) { const a = i * TURN / 12, far = i % 2 ? 16 : 22; c.beginPath(); c.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); c.lineTo(Math.cos(a) * far, Math.sin(a) * far); c.stroke(); } disc(c, 0, 0, 3, accent); }
  c.restore();
}
/** The page with the words. */
export function paintInside(c, design, H, { words = "", from = "" }) {
  const { accent } = DESIGNS[design]; c.save(); c.fillStyle = down(c, 0, H, [[0, "#fffdf7"], [1, "#fbf4e6"]]); c.fillRect(0, 0, WIDE, H);
  c.strokeStyle = accent; c.globalAlpha = .45; c.lineWidth = 3; c.beginPath(); c.roundRect(44, 44, WIDE - 88, H - 88, 26); c.stroke(); c.globalAlpha = 1; paintMark(c, design, 500, 150, 48);
  const top = 236, bottom = H - 96, sign = from.trim(), signed = sign ? 150 : 0, wide = 760; c.fillStyle = "#3a3340"; c.textAlign = "center"; c.textBaseline = "alphabetic";
  const { size, lines } = fitText(c, words.trim(), { font: HAND, weight: 600, from: 82, to: 24, wide, high: bottom - top - signed, line: 1.08 }), step = size * 1.08, tall = lines.length * step; let y = top + Math.max(0, (bottom - top - signed - tall) / 2) + size * .8;
  for (const line of lines) { c.fillText(line, 500, y); y += step; }
  if (sign) { const own = fitText(c, sign, { font: HAND, weight: 700, from: Math.min(92, Math.max(56, size * 1.2)), to: 30, wide, high: 100, line: 1 }); c.fillStyle = accent; c.fillText(own.lines.join(" "), 500, bottom - 34); }
  c.restore();
}
/** The back: only the small drawing. */
export function paintBack(c, design, H) { c.save(); c.fillStyle = "#fffdf7"; c.fillRect(0, 0, WIDE, H); paintMark(c, design, 500, H * .88, 34); c.restore(); }
export function paintFront(c, design, H, { title, name, photo = null, art = null }) { if (art) c.drawImage(art, 0, 0, WIDE, H); else paintArt(c, design, H); if (photo) paintPhoto(c, photo, H); paintTitle(c, design, H, { title, name }); }

/**
 * One sheet, printed on one side, that folds twice into the card. The front is
 * at the lower right and the back beside it; the page with the words is at the
 * upper left, upside down, because the upper half is folded behind the lower.
 */
export function paintSheet(c, design, H, card) {
  const whole = [WIDE * 2, H * 2], edge = 56, small = (WIDE - edge * 2) / WIDE; c.fillStyle = "#ffffff"; c.fillRect(0, 0, ...whole);
  // Printers leave the rim of the paper white, so every page of the card has a white rim of its own.
  const at = (x, y, upside, paint) => { c.save(); c.translate(x, y); if (upside) { c.translate(WIDE, H); c.rotate(Math.PI); } c.translate(edge, (H - H * small) / 2); c.scale(small, small); c.beginPath(); c.roundRect(0, 0, WIDE, H, 22); c.clip(); paint(); c.restore(); };
  at(WIDE, H, false, () => paintFront(c, design, H, card)); at(0, 0, true, () => paintInside(c, design, H, card));
  c.save(); c.translate(0, H); paintMark(c, design, 500, H * .86, 34); c.restore();
  c.strokeStyle = "#b9b4ac"; c.lineWidth = 2; c.setLineDash([9, 9]); for (const [x, y, u, v] of [[WIDE, 40, WIDE, 110], [WIDE, H * 2 - 110, WIDE, H * 2 - 40], [40, H, 110, H], [WIDE * 2 - 110, H, WIDE * 2 - 40, H]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(u, v); c.stroke(); } c.setLineDash([]);
}
/** A picture to send: the front and the words beside each other. */
export function paintPicture(c, design, H, card) {
  const gap = 70; c.fillStyle = down(c, 0, H + gap * 2, [[0, "#e9eef6"], [1, "#cfd9e8"]]); c.fillRect(0, 0, WIDE * 2 + gap * 3, H + gap * 2);
  [[gap, () => paintFront(c, design, H, card)], [WIDE + gap * 2, () => paintInside(c, design, H, card)]].forEach(([x, paint]) => { c.save(); c.shadowColor = "rgb(30 40 70/.35)"; c.shadowBlur = 40; c.shadowOffsetY = 14; c.fillStyle = "#fff"; c.beginPath(); c.roundRect(x, gap, WIDE, H, 20); c.fill(); c.restore(); c.save(); c.beginPath(); c.roundRect(x, gap, WIDE, H, 20); c.clip(); c.translate(x, gap); paint(); c.restore(); });
}
export const PICTURE_SIZE = H => [WIDE * 2 + 210, H + 140];
