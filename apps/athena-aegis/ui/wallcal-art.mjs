/**
 * WALL-CAL-1: twelve pictures for a calendar, painted by the app itself: the
 * same valley with its lake, its cottage and its old tree, once for each month.
 * Everything is drawn on a sheet of 1600 by 1000 and scaled to the canvas.
 */
const W = 1600, H = 1000, SHORE = 640, NEAR = 800, TURN = Math.PI * 2;
/** Seeded, so a month looks the same on the screen and on paper. */
export function chance(seed) { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/**
 * sky from top to horizon; light: [x, y, size, color]; far, mid, near: hills;
 * grass: [back, front]; leaf: the old tree's colors, none when it is bare.
 */
export const SEASONS = Object.freeze([
  { sky: ["#6fa7da", "#b9d9f0", "#fbe6d3"], light: [1130, 330, 46, "#fff3d8"], far: ["#8fa9cf", "#dce8f5"], mid: "#b9cde2", near: "#dbe7f2", grass: ["#eef5fb", "#c9dcee"], wood: "#a9c0d6", leaf: null, snow: 1, clouds: "#ffffff", falls: "snow", accent: "#2c6496" },
  { sky: ["#7d7fc4", "#e0a4c4", "#ffd9c2"], light: [420, 430, 54, "#fff0dc"], far: ["#8d86bd", "#f3dbe7"], mid: "#a99fcb", near: "#d8cde2", grass: ["#f3e9f2", "#cdbfdd"], wood: "#8b83ae", leaf: null, snow: 1, clouds: "#ffd7dd", falls: "", accent: "#a8436d" },
  { sky: ["#4c93d0", "#a6d2ec", "#e9f4ee"], light: [1080, 210, 44, "#fffbe6"], far: ["#7d9fc0", "#eaf3f8"], mid: "#7fa88f", near: "#8dba78", grass: ["#a4cb7d", "#6da657"], wood: "#5d8f6b", leaf: ["#b7d67a", "#93c05c"], thin: true, clouds: "#ffffff", flowers: ["#ffd84f", "#fff3a8", "#ffffff"], accent: "#3c7f45" },
  { sky: ["#6fb2e6", "#bfe0f2", "#fdeef0"], light: [380, 230, 46, "#fffdf0"], far: ["#86a6cd", "#e9f1f8"], mid: "#7bb08b", near: "#93c67b", grass: ["#aed67f", "#72b25d"], wood: "#5a9a6a", leaf: ["#ffd3e0", "#f7a9c4", "#fff0f4"], clouds: "#ffffff", falls: "petals", flowers: ["#ffffff", "#ffc4d8", "#ffe680"], accent: "#c04a7c" },
  { sky: ["#3f97dd", "#9fd3f2", "#e8f7ef"], light: [1180, 180, 48, "#fffce0"], far: ["#7ba0c8", "#dfeaf4"], mid: "#5fa573", near: "#7dbf5f", grass: ["#97d063", "#4f9e44"], wood: "#3f8a54", leaf: ["#7cc24f", "#5aa83f", "#a4db6a"], clouds: "#ffffff", flowers: ["#e8453c", "#ff7a52", "#ffffff", "#5a78e0"], accent: "#2f7d3a" },
  { sky: ["#3c7fc4", "#f3c58c", "#ffe9b8"], light: [560, 520, 62, "#fff6cf"], far: ["#7f8fb8", "#f0d3b4"], mid: "#6c9a72", near: "#86b255", grass: ["#b3cd5c", "#58963b"], wood: "#4a824b", leaf: ["#6fb345", "#4c9238", "#b5d25b"], clouds: "#ffe2b8", flowers: ["#8a6be0", "#b493ff", "#ffe06a", "#ffffff"], accent: "#b8691a" },
  { sky: ["#0d1c4a", "#284a8f", "#e58a63"], light: [1160, 200, 44, "#fff6dc"], moon: true, stars: 130, far: ["#263767", "#4d5e96"], mid: "#1d3a57", near: "#1f4a4b", grass: ["#2c6150", "#12352f"], wood: "#163a41", leaf: ["#2b6a4b", "#1c4d3d", "#3b7f55"], clouds: "#7a6ba0", lit: true, falls: "fireflies", accent: "#28518f" },
  { sky: ["#4d6fb4", "#f0a06a", "#ffd58a"], light: [980, 520, 70, "#ffeeb0"], far: ["#77719f", "#d99c86"], mid: "#8a7f5e", near: "#d2a548", grass: ["#edc25a", "#b9822f"], wood: "#6b7a45", leaf: ["#6d9a3c", "#4f7d34", "#94b04a"], clouds: "#ffbf8c", wheat: true, accent: "#b4571d" },
  { sky: ["#5f9fd0", "#c4dde6", "#fbeccb"], light: [400, 330, 50, "#fff4cf"], far: ["#8298bd", "#e6e7e6"], mid: "#8a9a62", near: "#b7ad54", grass: ["#c9bf62", "#8b9142"], wood: "#7d8a48", leaf: ["#d9b23c", "#a9a83f", "#efcf5e"], clouds: "#fffaf0", falls: "leaves", birds: true, accent: "#8a6a12" },
  { sky: ["#4f7fb5", "#e9b98f", "#ffe3b5"], light: [1140, 440, 58, "#fff0c4"], far: ["#7c83aa", "#ecd3c0"], mid: "#a86a3c", near: "#c98a35", grass: ["#c79a45", "#8a5a28"], wood: "#b3552b", leaf: ["#e0692b", "#c43f22", "#f4a63a"], clouds: "#ffe0c0", falls: "leaves", birds: true, accent: "#b3431c" },
  { sky: ["#6e87a3", "#aebdca", "#e3dfd8"], light: [520, 360, 44, "#fbf3e2"], far: ["#8b9cb2", "#d3dbe3"], mid: "#7d8790", near: "#8f8a76", grass: ["#a89c7a", "#6b644c"], wood: "#5f6b70", leaf: null, clouds: "#e9edf0", mist: true, birds: true, lit: true, accent: "#4a6278" },
  { sky: ["#050d2e", "#133163", "#3f7a92"], light: [420, 190, 40, "#fffbe9"], moon: true, stars: 210, aurora: true, far: ["#22407a", "#a9c6e4"], mid: "#36588c", near: "#6f92be", grass: ["#9dbadb", "#5b7eb0"], wood: "#274a78", leaf: null, snow: 1, clouds: "", lit: true, falls: "snow", accent: "#1f4f86" },
].map(Object.freeze));

const down = (c, from, to, colors) => { const fill = c.createLinearGradient(0, from, 0, to); colors.forEach((color, at) => fill.addColorStop(at / (colors.length - 1), color)); return fill; };
/** "#rrggbb" with an alpha, or mixed towards another color. */
const part = (hex, at) => parseInt(hex.slice(at, at + 2), 16);
const faint = (hex, alpha) => `rgb(${part(hex, 1)} ${part(hex, 3)} ${part(hex, 5)}/${alpha})`;
const mixed = (a, b, much) => `#${[1, 3, 5].map(at => Math.round(part(a, at) + (part(b, at) - part(a, at)) * much).toString(16).padStart(2, "0")).join("")}`;
function glow(c, x, y, far, color, alpha) { const fill = c.createRadialGradient(x, y, 0, x, y, far); fill.addColorStop(0, faint(color, alpha)); fill.addColorStop(.35, faint(color, alpha * .38)); fill.addColorStop(1, faint(color, 0)); c.fillStyle = fill; c.fillRect(x - far, y - far, far * 2, far * 2); }

function sky(c, look, roll) {
  c.fillStyle = down(c, 0, SHORE, look.sky); c.fillRect(0, 0, W, SHORE + 4);
  for (let nr = 0; nr < (look.stars ?? 0); nr++) { const y = roll() ** 1.4 * 430, size = .7 + roll() ** 4 * 2.6; c.fillStyle = `rgb(255 255 255/${(.35 + roll() * .6) * (1 - y / 620)})`; c.beginPath(); c.arc(roll() * W, y, size, 0, TURN); c.fill(); }
  if (look.aurora) for (const [color, base, high, tall, shift] of [["#4be3a8", 380, 70, 250, 0], ["#5fc7ff", 330, 55, 210, 1.7], ["#a58bff", 285, 45, 170, 3.1]]) for (let x = 0; x < W; x += 5) { const wave = Math.sin(x / 210 + shift) * high + Math.sin(x / 83 + shift * 2) * 16, y = base + wave, power = (.5 + .5 * Math.sin(x / 130 + shift * 3)) * (.6 + .4 * Math.sin(x / 31 + shift)) * .46, fill = c.createLinearGradient(0, y - tall, 0, y); fill.addColorStop(0, faint(color, 0)); fill.addColorStop(.75, faint(color, power)); fill.addColorStop(1, faint(color, 0)); c.fillStyle = fill; c.fillRect(x, y - tall, 5, tall); }
  const [x, y, size, color] = look.light; glow(c, x, y, look.moon ? 260 : 620, color, look.moon ? .5 : .85); c.fillStyle = color; c.beginPath(); c.arc(x, y, size, 0, TURN); c.fill();
  if (look.moon) { c.fillStyle = "rgb(150 160 190/.22)"; for (const [dx, dy, r] of [[-12, -8, 10], [10, 6, 13], [-6, 16, 7], [16, -14, 6]]) { c.beginPath(); c.arc(x + dx, y + dy, r, 0, TURN); c.fill(); } }
  if (look.clouds) for (let nr = 0; nr < 7; nr++) cloud(c, roll() * W, 70 + roll() * 300, 70 + roll() * 95, look.clouds, .34 + roll() * .3, roll);
}
function cloud(c, x, y, wide, color, alpha, roll) { c.save(); c.translate(x, y); c.scale(1, .42); for (let nr = 0; nr < 13; nr++) { const at = (roll() - .5) * 2, r = wide * (.42 + roll() * .5) * (1 - Math.abs(at) * .5); const dx = at * wide * 1.7, dy = -roll() * wide * .55 * (1 - Math.abs(at)); const fill = c.createRadialGradient(dx, dy, 0, dx, dy, r); fill.addColorStop(0, faint(color, alpha * .75)); fill.addColorStop(.6, faint(color, alpha * .4)); fill.addColorStop(1, faint(color, 0)); c.fillStyle = fill; c.beginPath(); c.arc(dx, dy, r, 0, TURN); c.fill(); } c.restore(); }

/** A ridge as points from left to right, broken again and again like stone. */
function ridge(roll, ends, rough) { let line = ends; for (let step = 0; step < 6; step++, rough *= .52) line = line.flatMap(([x, y], at) => { const next = line[at + 1]; return next ? [[x, y], [(x + next[0]) / 2, (y + next[1]) / 2 + (roll() - .5) * rough]] : [[x, y]]; }); return line; }
const fillUnder = (c, line, base) => { c.beginPath(); c.moveTo(line[0][0], base); for (const [x, y] of line) c.lineTo(x, y); c.lineTo(line.at(-1)[0], base); c.closePath(); };
function mountains(c, look, roll) {
  const [stone, light] = look.far, haze = look.sky[2];
  const back = ridge(roll, [[-20, 470], [240, 350], [420, 430], [700, 330], [980, 440], [1250, 350], [1620, 460]], 90); fillUnder(c, back, SHORE); c.fillStyle = down(c, 320, SHORE, [mixed(stone, haze, .45), mixed(stone, haze, .85)]); c.fill();
  const front = ridge(roll, [[-20, 520], [150, 420], [330, 505], [560, 290], [640, 235], [760, 340], [900, 470], [1060, 390], [1190, 285], [1330, 400], [1620, 540]], 74); fillUnder(c, front, SHORE); c.fillStyle = down(c, 230, SHORE, [stone, mixed(stone, haze, .62)]); c.fill();
  // The side towards the light, and the snow that stays up there all year.
  c.save(); fillUnder(c, front, SHORE); c.clip(); const left = look.light[0] < 800 ? -1 : 1;
  for (let at = 1; at < front.length - 1; at++) { const [x, y] = front[at], [px, py] = front[at - 1]; if ((y - py) * left > 0) { const high = Math.max(0, 1 - (y - 235) / 230); c.fillStyle = faint(light, .1 + high * .2); c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.lineTo(x + left * -26, y + 130 + high * 60); c.lineTo(px + left * -26, py + 120 + high * 60); c.fill(); } }
  const line = look.snow ? 560 : 385; for (let at = 0; at < front.length - 1; at++) { const [x, y] = front[at], [nx, ny] = front[at + 1], deep = Math.max(0, (line - y) * (.35 + .3 * Math.abs(Math.sin(at * 1.9)) + .25 * Math.abs(Math.sin(at * .63)))); if (deep > 2) { c.fillStyle = faint(mixed(light, "#ffffff", .5), .82); c.beginPath(); c.moveTo(x, y); c.lineTo(nx + 1, ny); c.lineTo(nx + 1, ny + deep * .9); c.lineTo(x, y + deep); c.fill(); } }
  c.restore();
}
function hills(c, look, roll) {
  const mid = Array.from({ length: 81 }, (_, at) => { const x = at * 20; return [x, 566 + Math.sin(x / 260 + 1) * 34 + Math.sin(x / 97) * 9]; }); fillUnder(c, mid, SHORE + 2); c.fillStyle = down(c, 520, SHORE, [look.mid, mixed(look.mid, look.sky[2], .25)]); c.fill();
  // Woods along the hills: firs, small and close.
  for (let nr = 0; nr < 210; nr++) { const x = roll() * W, y = 566 + Math.sin(x / 260 + 1) * 34 + Math.sin(x / 97) * 9 + roll() * 46; if (Math.abs(x - 690) < 90 && y > 575) continue; fir(c, x, y, 20 + roll() * 22, mixed(look.wood, roll() > .5 ? look.mid : "#0c1f2c", roll() * .35), look.snow); }
  const bank = Array.from({ length: 81 }, (_, at) => { const x = at * 20; return [x, 627 + Math.sin(x / 190 + 2) * 9 - Math.max(0, 26 - Math.abs(x - 715) / 9)]; }); fillUnder(c, bank, SHORE + 2); c.fillStyle = look.near; c.fill();
}
function fir(c, x, y, high, color, snow) { for (let part = 0; part < 3; part++) { const top = y - high * (1 - part * .24), base = y - high * (.56 - part * .27), wide = high * (.15 + part * .075); c.fillStyle = color; c.beginPath(); c.moveTo(x, top); c.lineTo(x + wide, base); c.lineTo(x - wide, base); c.fill(); if (snow) { c.fillStyle = "rgb(255 255 255/.5)"; c.beginPath(); c.moveTo(x, top); c.lineTo(x - wide, base); c.lineTo(x - wide * .1, base - high * .05); c.fill(); } } }
function cottage(c, look) {
  const x = 690, y = 606, dark = !!look.stars, wall = dark ? "#5a5568" : look.mist ? "#cbbfae" : "#efe0c6", roof = look.snow ? dark ? "#b9cde8" : "#f7fbff" : dark ? "#3a2f45" : "#9a4a35";
  c.fillStyle = dark ? "#463c4c" : "#8d6a55"; c.fillRect(x + 22, y - 62, 11, 26);
  c.fillStyle = down(c, y - 34, y + 6, [wall, mixed(wall, "#5b4436", .28)]); c.fillRect(x - 40, y - 34, 80, 40);
  c.fillStyle = roof; c.beginPath(); c.moveTo(x - 50, y - 32); c.lineTo(x - 26, y - 62); c.lineTo(x + 28, y - 62); c.lineTo(x + 50, y - 32); c.fill(); c.fillStyle = "rgb(20 10 20/.18)"; c.fillRect(x - 40, y - 33, 80, 4);
  c.fillStyle = dark || look.lit ? "#ffd57a" : "#5f7387"; for (const at of [-28, 14]) c.fillRect(x + at, y - 23, 14, 14); c.fillStyle = dark ? "#33283a" : "#6d4630"; c.fillRect(x - 6, y - 22, 12, 28);
  if (look.lit) for (const at of [-21, 21]) glow(c, x + at, y - 16, 60, "#ffc861", .6);
  if (look.snow || look.lit || look.mist) for (let nr = 0; nr < 16; nr++) { const up = nr / 16; c.fillStyle = `rgb(${dark ? "190 205 230" : "255 255 255"}/${.3 * (1 - up)})`; c.beginPath(); c.arc(x + 27 + Math.sin(nr * .7) * 6 + up * 44, y - 68 - nr * 8.5, 5 + nr * 1.25, 0, TURN); c.fill(); }
}
/** The lake shows the picture above it upside down, a little darker, broken by the wind. */
function lake(c, look, roll) {
  const { canvas } = c, by = canvas.width / W; c.save(); c.beginPath(); c.rect(0, SHORE, W, H - SHORE); c.clip(); const strip = 4, top = SHORE;
  // Drawn from a copy: a canvas that draws itself is copied whole for every strip, two and a half seconds for one sheet on a phone.
  const above = canvas.ownerDocument.createElement("canvas"); above.width = canvas.width; above.height = Math.ceil(top * by); above.getContext("2d").drawImage(canvas, 0, 0);
  for (let y = 0; y < 230; y += strip) { const from = top - 4 - y * 1.55, sway = Math.sin(y * .5) * (1 + y / 40) + (roll() - .5) * y / 26; if (from < 6) break; c.drawImage(above, 0, Math.max(0, (from - strip * 1.55) * by), canvas.width, Math.max(1, strip * 1.55 * by), sway - 8, top + y, W + 16, strip + .8); }
  above.width = above.height = 0;
  c.fillStyle = down(c, SHORE, 880, [faint(mixed(look.sky[0], "#0a2038", .35), .16), faint(mixed(look.sky[0], "#0a2038", .45), .52)]); c.fillRect(0, SHORE, W, H - SHORE);
  const [x, , , color] = look.light; for (let nr = 0; nr < 120; nr++) { const y = SHORE + 6 + roll() * 170, near = (y - SHORE) / 170, far = 22 + near * 110; c.fillStyle = faint(color, .12 + roll() * .4 * (1 - near * .5)); c.fillRect(x + (roll() + roll() - 1) * far, y, 10 + roll() * 34 * (.4 + near), 1.4 + near * 1.8); }
  if (look.snow) { c.fillStyle = "rgb(245 250 255/.3)"; c.fillRect(0, SHORE, W, H - SHORE); } c.fillStyle = "rgb(255 255 255/.32)"; c.fillRect(0, SHORE - 1, W, 2.4); c.restore();
  if (look.mist) for (let nr = 0; nr < 9; nr++) { c.save(); c.translate(roll() * W, SHORE - 20 + roll() * 70); c.scale(1, .13); glow(c, 0, 0, 420, "#eef1f2", .5); c.restore(); }
}
const shoreAt = x => NEAR + 26 * Math.sin(x / 330 + .6) + 14 * Math.sin(x / 121) - Math.max(0, (x - 900) / 700) * 92 - Math.max(0, (300 - x) / 300) * 46;
function meadow(c, look, roll) {
  const line = Array.from({ length: 101 }, (_, at) => [at * 16, shoreAt(at * 16)]); fillUnder(c, line, H); c.fillStyle = down(c, 730, H, look.grass); c.fill();
  c.save(); fillUnder(c, line, H); c.clip(); const [light, deep] = look.grass;
  for (let nr = 0; nr < 26; nr++) { const x = roll() * W, y = shoreAt(x) + 20 + roll() * 200; c.save(); c.translate(x, y); c.scale(1, .22); glow(c, 0, 0, 130 + roll() * 170, roll() > .5 ? mixed(light, "#ffffff", .3) : deep, .4); c.restore(); }
  c.restore();
  if (look.snow) { for (let nr = 0; nr < 130; nr++) { const x = roll() * W, y = shoreAt(x) + roll() * 200; c.fillStyle = `rgb(255 255 255/${.25 + roll() * .5})`; c.beginPath(); c.arc(x, y, .8 + roll() * 1.5, 0, TURN); c.fill(); }
    c.strokeStyle = look.stars ? "#54719c" : "#9c8f86"; c.lineCap = "round"; for (let nr = 0; nr < 60; nr++) { const x = roll() * W, y = shoreAt(x) + 6 + roll() * 190, high = 12 + roll() * 26; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 2, y - high * .6, x + (roll() - .4) * 16, y - high); c.stroke(); } return; }
  // Grass or wheat, the nearer the taller, flowers in between.
  const blades = look.wheat ? 2100 : 1500, spots = Array.from({ length: blades }, () => { const x = roll() * (W + 40) - 20; return [x, shoreAt(x) + 3 + roll() ** .8 * 215]; }).sort((a, b) => a[1] - b[1]);
  for (const [x, y] of spots) {
    const near = (y - 700) / 300, high = (look.wheat ? 30 : 11) + near * (look.wheat ? 62 : 32) * (.6 + roll() * .7), lean = (roll() - .42) * high * .5, tone = mixed(mixed(deep, light, roll()), roll() > .7 ? "#ffffff" : "#13240f", roll() * .24);
    c.strokeStyle = tone; c.lineWidth = .9 + near * 1.6; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + lean * .2, y - high * .6, x + lean, y - high); c.stroke();
    if (look.wheat) { c.fillStyle = mixed("#ffe08a", "#b87a26", roll() * .8); c.save(); c.translate(x + lean, y - high); c.rotate(lean / high * 1.3); c.beginPath(); c.ellipse(0, -5 - near * 5, 1.6 + near * 2.4, 6 + near * 9, 0, 0, TURN); c.fill(); c.restore(); }
    else if (look.flowers && roll() < .19) flower(c, x + lean, y - high, 2.2 + near * 5.2, look.flowers[Math.floor(roll() * look.flowers.length)], roll);
  }
}
function flower(c, x, y, size, color, roll) { c.fillStyle = color; const turn = roll() * TURN; for (let nr = 0; nr < 5; nr++) { c.beginPath(); c.ellipse(x + Math.cos(turn + nr * TURN / 5) * size * .6, y + Math.sin(turn + nr * TURN / 5) * size * .48, size * .56, size * .44, turn + nr * TURN / 5, 0, TURN); c.fill(); } c.fillStyle = color === "#ffe680" || color === "#ffd84f" ? "#e0932a" : "#ffdf6b"; c.beginPath(); c.arc(x, y, size * .34, 0, TURN); c.fill(); }

/** The old tree. It is the same one every month, for its branches come from one seed. */
function tree(c, look) {
  const roll = chance(77), ends = [], bark = look.stars ? "#1b1b2b" : look.snow ? "#5b4c4a" : "#5a4233"; c.save(); c.translate(1345, 806); c.scale(.84, .84); c.lineCap = "round";
  const limbs = []; const grow = (x, y, way, long, thick, step) => { const nx = x + Math.cos(way) * long, ny = y + Math.sin(way) * long; limbs.push([x, y, nx, ny, thick, way]); if (step > 3) ends.push([nx, ny]); if (step >= 7 || thick < 1.1) return; const split = step < 1 ? 3 : roll() > .28 ? 2 : 3; for (let nr = 0; nr < split; nr++) grow(nx, ny, way + (nr - (split - 1) / 2) * (.62 + roll() * .26) + (roll() - .5) * .3 - (Math.cos(way) * .06), long * (.7 + roll() * .17), thick * (split === 3 ? .58 : .68), step + 1); };
  grow(0, 40, -Math.PI / 2 - .06, 178, 44, 0);
  const cover = back => { if (!look.leaf) return; const pick = chance(back ? 5 : 9), much = look.thin ? 2 : 6; for (const [x, y] of ends) for (let nr = 0; nr < much; nr++) { const dx = (pick() - .5) * 74, dy = (pick() - .5) * 62, tone = look.leaf[Math.floor(pick() * look.leaf.length)], shade = back ? .34 : Math.max(0, .3 * (y + 480) / 400 + (x * (look.light[0] < 1345 ? 1 : -1) > 0 ? .08 : 0)); c.fillStyle = faint(mixed(tone, "#1c2430", Math.min(.5, shade)), back ? .9 : .82); c.save(); c.translate(x + dx, y + dy); c.rotate(pick() * TURN); const size = (look.thin ? 5 : 8) + pick() * (look.thin ? 5 : 8); c.beginPath(); c.ellipse(0, 0, size, size * .58, 0, 0, TURN); c.fill(); c.restore(); } };
  c.save(); c.scale(1, .16); glow(c, 10, 270, 260, "#0c1420", look.snow ? .28 : .5); c.restore(); cover(true);
  for (const [x, y, nx, ny, thick, way] of limbs) { c.strokeStyle = bark; c.lineWidth = thick; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + nx) / 2 + Math.sin(way) * 5, (y + ny) / 2, nx, ny); c.stroke(); }
  c.beginPath(); c.moveTo(-23, 0); c.quadraticCurveTo(-30, 44, -66, 58); c.lineTo(62, 58); c.quadraticCurveTo(26, 42, 21, 0); c.fillStyle = bark; c.fill();
  c.strokeStyle = faint(look.light[3], look.stars ? .16 : .26); for (const [x, y, nx, ny, thick] of limbs) if (thick > 4) { c.lineWidth = thick * .22; c.beginPath(); c.moveTo(x - thick * .26, y); c.lineTo(nx - thick * .2, ny); c.stroke(); }
  if (look.snow) { c.strokeStyle = "rgb(252 254 255/.92)"; for (const [x, y, nx, ny, thick, way] of limbs) if (Math.abs(Math.cos(way)) > .3) { c.lineWidth = Math.max(1.2, thick * .42); c.beginPath(); c.moveTo(x, y - thick * .4); c.lineTo(nx, ny - thick * .3); c.stroke(); } }
  cover(false); c.restore();
}
function air(c, look, roll) {
  if (look.birds) { c.strokeStyle = faint(mixed(look.sky[0], "#101820", .6), .75); c.lineWidth = 2.6; c.lineCap = "round"; for (let nr = 0; nr < 11; nr++) { const side = nr % 2 ? 1 : -1, back = Math.ceil(nr / 2), x = 330 + back * 27, y = 190 + side * back * 15 + back * 5, s = 9; c.beginPath(); c.moveTo(x - s, y - s * .5); c.quadraticCurveTo(x - s * .3, y - s * .5, x, y); c.quadraticCurveTo(x + s * .3, y - s * .5, x + s, y - s * .5); c.stroke(); } }
  if (look.falls === "snow") for (let nr = 0; nr < 260; nr++) { const near = roll() ** 3; c.fillStyle = `rgb(255 255 255/${.35 + roll() * .5})`; c.beginPath(); c.arc(roll() * W, roll() * H, 1.1 + near * 5, 0, TURN); c.fill(); }
  if (look.falls === "petals" || look.falls === "leaves") for (let nr = 0; nr < 70; nr++) { const near = roll(), size = 3.5 + near * 6; c.save(); c.translate(560 + roll() * 1040, 420 + roll() * 560); c.rotate(roll() * TURN); c.fillStyle = faint(look.leaf[Math.floor(roll() * look.leaf.length)], .9); c.beginPath(); c.ellipse(0, 0, size, size * (.3 + roll() * .3), 0, 0, TURN); c.fill(); c.restore(); }
  if (look.falls === "fireflies") for (let nr = 0; nr < 70; nr++) { const x = roll() * W, y = 700 + roll() * 280, s = 1.4 + roll() * 2; glow(c, x, y, s * 9, "#f4ff8a", .75); c.fillStyle = "#fdffd8"; c.beginPath(); c.arc(x, y, s, 0, TURN); c.fill(); }
}

/** Paints month 0 to 11 over the whole canvas, which is as wide as it wants and 5 by 8 in shape. */
export function paintSeason(canvas, month) {
  const look = SEASONS[month], c = canvas.getContext("2d"), roll = chance(400 + month * 31); c.save(); c.setTransform(canvas.width / W, 0, 0, canvas.width / W, 0, 0);
  sky(c, look, roll); mountains(c, look, chance(21)); hills(c, look, chance(35)); cottage(c, look); lake(c, look, roll); meadow(c, look, roll); tree(c, look); air(c, look, roll); c.restore();
}
export const SHAPE = W / H;
