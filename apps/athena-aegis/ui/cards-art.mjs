/**
 * CARDS-1, CARDS-3D-1: the pictures of a greeting card. Eight fronts built in 3D
 * (release/abilities/cards.py), the page with the words, and the sheet of paper
 * that folds into the card. Everything is measured in a card 1000 wide, so the small picture in the
 * list, the card on the screen and the printed one are the same drawing.
 */
export const WIDE = 1000;
/** Width and height of the whole sheet in points; the card is a quarter of it. */
export const PAPERS = Object.freeze({ letter: Object.freeze([612, 792]), a4: Object.freeze([595.28, 841.89]) });
export const heightOf = paper => Math.round(WIDE * PAPERS[paper][1] / PAPERS[paper][0]);

const DISPLAY = 'Cinzel, "Times New Roman", serif', HAND = 'Caveat, "Segoe Print", cursive';
/** The letters a card needs, so nothing is painted before they are here. */
export const FONTS = Object.freeze(["600 60px Cinzel", "700 60px Caveat", "600 60px Caveat"]);
/** `ink` is the title on the front, `accent` the small drawing and the line inside, `back` stands in until the picture is there, `seal` the round piece of the picture that stands over the words inside: middle and radius. */
export const DESIGNS = Object.freeze({
  cake: { name: "Birthday cake", font: HAND, ink: "#fff3d6", glow: "rgb(60 10 50/.75)", accent: "#c2557c", seal: [500, 890, 440], back: ["#2a1038", "#8c2f63"] },
  balloons: { name: "Balloons", font: HAND, ink: "#24406e", glow: "rgb(255 255 255/.85)", accent: "#e0675c", seal: [510, 790, 320], back: ["#4aa6f5", "#d6ecfb"] },
  flowers: { name: "Flowers", font: HAND, ink: "#4b3a3f", glow: "rgb(255 251 243/.95)", accent: "#cf6679", seal: [500, 1140, 260], back: ["#fdf6ee", "#f3d3d6"] },
  fireworks: { name: "Fireworks", font: DISPLAY, ink: "#ffeec2", glow: "rgb(6 10 40/.9)", accent: "#b98524", seal: [530, 730, 400], back: ["#0a1140", "#33388f"] },
  hearts: { name: "Hearts", font: HAND, ink: "#fff5f2", glow: "rgb(120 14 48/.7)", accent: "#d23c62", seal: [510, 810, 450], back: ["#f0607f", "#d93a5f"] },
  winter: { name: "Winter night", font: DISPLAY, ink: "#fdf6e3", glow: "rgb(8 22 58/.9)", accent: "#2f6d8f", seal: [540, 830, 320], back: ["#0a1a52", "#8fb4e6"] },
  sea: { name: "Evening sea", font: DISPLAY, ink: "#fffaf0", glow: "rgb(94 40 72/.6)", accent: "#d47a4e", seal: [600, 830, 330], back: ["#9a9fdd", "#f6b487"] },
  stars: { name: "Moon and stars", font: DISPLAY, ink: "#eef6ff", glow: "rgb(6 14 52/.9)", accent: "#4d74c9", seal: [510, 780, 270], back: ["#0a1648", "#8fa9ec"] },
});

const TURN = Math.PI * 2;
function down(c, from, to, stops) { const fill = c.createLinearGradient(0, from, 0, to); stops.forEach(([at, color]) => fill.addColorStop(at, color)); return fill; }
function disc(c, x, y, r, fill) { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, TURN); c.fill(); }
function heart(c, x, y, s, turn = 0) { c.save(); c.translate(x, y); c.rotate(turn); c.scale(s, s); c.beginPath(); c.moveTo(0, .92); c.bezierCurveTo(-.36, .56, -1, .2, -1, -.32); c.bezierCurveTo(-1, -.72, -.7, -.92, -.46, -.92); c.bezierCurveTo(-.22, -.92, -.06, -.74, 0, -.56); c.bezierCurveTo(.06, -.74, .22, -.92, .46, -.92); c.bezierCurveTo(.7, -.92, 1, -.72, 1, -.32); c.bezierCurveTo(1, .2, .36, .56, 0, .92); c.closePath(); c.restore(); }

/** A crescent, open to the upper right. */
function crescent(c, x, y, r) { const open = -.35, far = r * .46, inner = r * .82, half = Math.acos((r * r + far * far - inner * inner) / (2 * r * far)), ix = x + Math.cos(open) * far, iy = y + Math.sin(open) * far, to = turn => Math.atan2(y + Math.sin(turn) * r - iy, x + Math.cos(turn) * r - ix); c.beginPath(); c.arc(x, y, r, open + half, open - half + TURN); c.arc(ix, iy, inner, to(open - half), to(open + half), true); c.closePath(); }

/** The pictures are 1000 wide and 1414 high in the measure of a card; what a paper has no room for is left out at the bottom, so the words keep their place above. */
const opened = new Map();
export const artOf = design => `./assets/cards/${design}.webp`;
/** Resolves to the picture of a front. Each is opened once and kept. */
export function openArt(document, design) {
  if (!opened.has(design)) { const image = new document.defaultView.Image(); image.decoding = "async"; image.src = artOf(design); opened.set(design, image.decode().then(() => image, error => { opened.delete(design); throw error; })); } return opened.get(design);
}
/** The front without its words, 1000 wide and H high, on the canvas's own scale. Without its picture only the colors. */
export function paintArt(c, design, H, picture = null) {
  if (!picture) { c.fillStyle = down(c, 0, H, DESIGNS[design].back.map((color, at) => [at, color])); c.fillRect(0, 0, WIDE, H); return; }
  const scale = picture.width / WIDE; c.imageSmoothingQuality = "high"; c.drawImage(picture, 0, 0, picture.width, H * scale, 0, 0, WIDE, H);
}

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
const FOIL = [[0, "#8a5c17"], [.16, "#e7bd62"], [.34, "#fff3c9"], [.5, "#c08d33"], [.68, "#f6d98d"], [.86, "#b98833"], [1, "#8a5c17"]];
/** Gold foil pressed into the paper: a light edge below it, then the foil, which shines in bands from corner to corner. */
function foil(c, H, wide, shape) {
  const gold = c.createLinearGradient(0, 0, WIDE, H); for (let k = 0; k < 3; k++) FOIL.forEach(([at, color]) => gold.addColorStop((k + at) / 3, color));
  c.lineWidth = wide; c.save(); c.translate(0, wide * .6); c.strokeStyle = "rgb(255 255 255/.9)"; c.beginPath(); shape(); c.stroke(); c.restore(); c.strokeStyle = gold; c.beginPath(); shape(); c.stroke();
}
/** CARD-INSIDE-1: a round piece of the front's picture, set into a ring of foil. */
function paintSeal(c, design, H, art, y, r) {
  const [u, v, far] = DESIGNS[design].seal, scale = art.width / WIDE; c.save(); c.shadowColor = "rgb(60 40 20/.4)"; c.shadowBlur = 22; c.shadowOffsetY = 8; disc(c, 500, y, r, "#fff"); c.restore();
  c.save(); c.beginPath(); c.arc(500, y, r, 0, TURN); c.clip(); c.imageSmoothingQuality = "high"; c.drawImage(art, (u - far) * scale, (v - far) * scale, far * 2 * scale, far * 2 * scale, 500 - r, y - r, r * 2, r * 2); c.restore();
  foil(c, H, 9, () => c.arc(500, y, r + 2, 0, TURN)); foil(c, H, 2.5, () => c.arc(500, y, r + 15, 0, TURN));
  for (const way of [-1, 1]) { foil(c, H, 2.5, () => { c.moveTo(500 + way * (r + 34), y); c.lineTo(500 + way * 330, y); }); foil(c, H, 4, () => c.arc(500 + way * 340, y, 5, 0, TURN)); }
}
/** The page with the words. */
export function paintInside(c, design, H, { words = "", from = "", art = null }) {
  const { accent } = DESIGNS[design]; c.save(); c.fillStyle = down(c, 0, H, [[0, "#fffdf7"], [1, "#fbf4e6"]]); c.fillRect(0, 0, WIDE, H);
  foil(c, H, 6, () => c.roundRect(40, 40, WIDE - 80, H - 80, 28)); foil(c, H, 2, () => c.roundRect(56, 56, WIDE - 112, H - 112, 18));
  if (art) paintSeal(c, design, H, art, 196, 96); else paintMark(c, design, 500, 150, 48);
  const top = art ? 320 : 236, bottom = H - 96, sign = from.trim(), signed = sign ? 150 : 0, wide = 760; c.fillStyle = "#3a3340"; c.textAlign = "center"; c.textBaseline = "alphabetic";
  const { size, lines } = fitText(c, words.trim(), { font: HAND, weight: 600, from: 82, to: 24, wide, high: bottom - top - signed, line: 1.08 }), step = size * 1.08, tall = lines.length * step; let y = top + Math.max(0, (bottom - top - signed - tall) / 2) + size * .8;
  for (const line of lines) { c.fillText(line, 500, y); y += step; }
  if (sign) { const own = fitText(c, sign, { font: HAND, weight: 700, from: Math.min(92, Math.max(56, size * 1.2)), to: 30, wide, high: 100, line: 1 }); c.fillStyle = accent; c.fillText(own.lines.join(" "), 500, bottom - 34); }
  c.restore();
}
/** The back: only the small drawing. */
export function paintBack(c, design, H) { c.save(); c.fillStyle = "#fffdf7"; c.fillRect(0, 0, WIDE, H); paintMark(c, design, 500, H * .88, 34); c.restore(); }
export function paintFront(c, design, H, { title, name, photo = null, art = null }) { paintArt(c, design, H, art); if (photo) paintPhoto(c, photo, H); paintTitle(c, design, H, { title, name }); }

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
