/**
 * POSTER-3D-1: what makes a poster more than flat color. The signs are solid:
 * a gray picture of light (release/abilities/signs.mjs) is laid over their own
 * color, so they swell in every color the owner picks. The sheet and its bands
 * are lit from above, and a party, a sale and a concert each have something of
 * their own behind the words. "White, saves ink" stays white.
 */
const TURN = Math.PI * 2, opened = new Map();
export const lightOf = art => `./assets/print/${art}.webp`;
/** Resolves to a map of the signs' light. A sign whose picture cannot be opened stays flat. */
export function openLights(document, arts) {
  return Promise.all(arts.map(async art => { if (!opened.has(art)) { const image = new document.defaultView.Image(); image.src = lightOf(art); try { await image.decode(); opened.set(art, image); } catch { /* flat */ } } })).then(() => opened);
}
const part = (hex, at) => parseInt(hex.slice(at, at + 2), 16);
/** "#rrggbb" towards white (above 0) or black (below 0). */
export const shaded = (hex, much) => `#${[1, 3, 5].map(at => Math.round(part(hex, at) + ((much > 0 ? 255 : 0) - part(hex, at)) * Math.abs(much)).toString(16).padStart(2, "0")).join("")}`;
/** Shadows do not follow the canvas's own scale, so they are measured here. */
export function shadow(c, color, blur, down) { const { a, b } = c.getTransform(), by = Math.hypot(a, b); c.shadowColor = color; c.shadowBlur = blur * by; c.shadowOffsetX = 0; c.shadowOffsetY = down * by; }
function chance(seed) { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const cut = new Map();
/** A sign as a thing with light on it, 100 by 100 on the canvas. @param flat(c) paints it in its colors */
export function paintSolid(c, key, light, flat) {
  const { a, b } = c.getTransform(), side = Math.max(24, Math.min(1400, Math.ceil(Math.hypot(a, b) * 100 / 16) * 16)), name = `${key} ${side}`;
  if (!cut.has(name)) {
    const document = c.canvas.ownerDocument, sheet = () => { const canvas = document.createElement("canvas"); canvas.width = canvas.height = side; return [canvas, canvas.getContext("2d")]; }, [shape, s] = sheet(), [lit, l] = sheet();
    s.scale(side / 100, side / 100); flat(s); l.drawImage(shape, 0, 0); l.globalCompositeOperation = "hard-light"; l.imageSmoothingQuality = "high"; l.drawImage(light, 0, 0, side, side); l.globalCompositeOperation = "destination-in"; l.drawImage(shape, 0, 0); shape.width = shape.height = 0;
    if (cut.size > 30) { const [old, canvas] = cut.entries().next().value; canvas.width = canvas.height = 0; cut.delete(old); } cut.set(name, lit);
  }
  c.save(); shadow(c, "rgb(0 0 0/.34)", 5, 2.6); c.drawImage(cut.get(name), 0, 0, 100, 100); c.restore();
}

/** Rays from a point, one part in two a little lighter. */
function rays(c, x, y, far, many, color) { c.save(); c.fillStyle = color; c.beginPath(); for (let nr = 0; nr < many; nr++) { const at = nr * TURN / many; c.moveTo(x, y); c.lineTo(x + Math.cos(at) * far, y + Math.sin(at) * far); c.lineTo(x + Math.cos(at + TURN / many / 2) * far, y + Math.sin(at + TURN / many / 2) * far); c.closePath(); } c.fill(); c.restore(); }
function glow(c, x, y, r, color, strong) { const fill = c.createRadialGradient(x, y, 0, x, y, r); for (const [at, much] of [[0, 1], [.35, .5], [.7, .13], [1, 0]]) fill.addColorStop(at, `rgb(${color}/${strong * much})`); c.fillStyle = fill; c.fillRect(x - r, y - r, r * 2, r * 2); }
/** Strips of paper in the air, each bent and lit, more of them near the edges so the words stay clear. */
function confetti(c, W, H, colors) {
  const roll = chance(7), many = Math.round(H / 15);
  for (let nr = 0; nr < many; nr++) {
    const side = roll() < .5 ? roll() ** 1.7 * .2 : 1 - roll() ** 1.7 * .2, edge = roll() < .74, x = (edge ? side : roll()) * W, y = edge ? roll() * H : (roll() < .5 ? roll() * .05 : 1 - roll() * .05) * H, long = 15 + roll() * 20, wide = 7 + roll() * 7, color = colors[Math.floor(roll() * colors.length)];
    c.save(); c.translate(x, y); c.rotate(roll() * TURN); shadow(c, "rgb(0 0 0/.3)", 6, 4); const fill = c.createLinearGradient(-long / 2, 0, long / 2, 0), turned = roll(); fill.addColorStop(0, shaded(color, -.28)); fill.addColorStop(.3 + turned * .3, shaded(color, .42)); fill.addColorStop(1, shaded(color, -.12)); c.fillStyle = fill; c.beginPath();
    if (roll() < .3) c.arc(0, 0, wide * .8, 0, TURN); else { const bend = (roll() - .5) * wide * 1.8; c.moveTo(-long / 2, -wide / 2); c.quadraticCurveTo(0, -wide / 2 + bend, long / 2, -wide / 2); c.lineTo(long / 2, wide / 2); c.quadraticCurveTo(0, wide / 2 + bend, -long / 2, wide / 2); } c.fill(); c.restore();
  }
}
/** Two cones of light from above and dust in them. */
function stageLight(c, W, H, gold) {
  c.save(); c.globalCompositeOperation = "lighter";
  for (const [from, to, much] of [[.12, .62, .2], [.88, .38, .2], [.5, .5, .12]]) { const fill = c.createLinearGradient(from * W, 0, to * W, H * .9); fill.addColorStop(0, `rgb(150 176 255/${much * .36})`); fill.addColorStop(.6, `rgb(110 140 255/${much * .12})`); fill.addColorStop(1, "rgb(90 120 255/0)"); c.fillStyle = fill;
    // Cone in cone, so the light has no hard edge.
    for (let nr = 1; nr <= 6; nr++) { const open = W * .055 * nr; c.beginPath(); c.moveTo(from * W - nr * 3, -10); c.lineTo(from * W + nr * 3, -10); c.lineTo(to * W + open, H * .9); c.lineTo(to * W - open, H * .9); c.closePath(); c.fill(); } }
  const roll = chance(5), [r, g, b] = [1, 3, 5].map(at => part(gold, at)); for (let nr = 0; nr < 90; nr++) glow(c, roll() * W, roll() * H, 3 + roll() ** 4 * 26, `${r} ${g} ${b}`, .25 + roll() * .5); c.restore();
}

/** What the paper itself looks like, under everything that lies on it. */
export function paintGround(c, design, name, palette, W, H) {
  c.fillStyle = palette.paper; c.fillRect(0, 0, W, H); if (name === "plain") return;
  const dark = part(palette.paper, 1) + part(palette.paper, 3) + part(palette.paper, 5) < 400; glow(c, W / 2, H * .36, Math.max(W, H) * .8, "255 255 255", dark ? .16 : .5); const low = c.createLinearGradient(0, H * .5, 0, H); low.addColorStop(0, "rgb(0 0 0/0)"); low.addColorStop(1, `rgb(0 0 0/${dark ? .3 : .07})`); c.fillStyle = low; c.fillRect(0, 0, W, H);
  if (design === "party") { rays(c, W / 2, H * .42, W + H, 22, "rgb(255 255 255/.05)"); confetti(c, W, H, [palette.accent, "#ffffff", "#5ec8ff", "#ff8fb8", "#8fe3a8"]); }
  else if (design === "event") stageLight(c, W, H, palette.accent);
}
/** A band over the sheet: lit from above, and it lies on the paper. */
export function paintBand(c, thing, color, { plain, round }) {
  const { w, h } = thing; c.fillStyle = color; c.beginPath(); c.roundRect(0, 0, w, h, round);
  if (plain || h < 60) { c.fill(); return; }
  c.save(); shadow(c, "rgb(0 0 0/.3)", 18, 5); c.fill(); c.restore(); c.save(); c.clip(); if (thing.deco === "rays") rays(c, w / 2, h * .17, w + h, 26, "rgb(255 255 255/.085)");
  const fill = c.createLinearGradient(0, 0, 0, h); fill.addColorStop(0, "rgb(255 255 255/.2)"); fill.addColorStop(.45, "rgb(255 255 255/0)"); fill.addColorStop(1, "rgb(0 0 0/.14)"); c.fillStyle = fill; c.fillRect(0, 0, w, h); c.restore();
}
