/**
 * DRAW-2: the picture of the board on the screen. What stands still is drawn once
 * and kept; only what moves is drawn anew in each frame. On the dark look the ink
 * glows: a small copy of it, blurred, lies underneath.
 */
import { boundsOf } from "./draw-board.mjs";
import { LOOKS, drawItem } from "./draw-ink.mjs";

const GLOW = 4;
/** Soft uneven grey, the same each time: chalk dust and paper. */
function grain(document, { side = 256, paint }) { const own = document.createElement("canvas"); own.width = own.height = side; const pen = own.getContext("2d"), sheet = pen.createImageData(side, side); let s = 7; for (let i = 0; i < side * side; i++) { s = s * 16807 % 2147483647; paint(sheet.data, i * 4, s / 2147483647); } pen.putImageData(sheet, 0, 0); return own; }

export function createPainter(canvas, ground) {
  const document = canvas.ownerDocument, pen = canvas.getContext("2d"), sheet = () => document.createElement("canvas"), still = sheet(), glow = sheet(), blur = sheet(), on = still.getContext("2d"), dim = glow.getContext("2d"), soft = blur.getContext("2d");
  let w = 0, h = 0, dpr = 1, key = "", floor = "", dust = null, fibre = null, dot = null, dotLook = "";
  const chalk = () => dust ??= on.createPattern(grain(document, { paint(data, at, r) { data[at + 3] = r > .62 ? (r - .62) * 420 : 0; } }), "repeat");
  const size = () => { const next = Math.min(2, globalThis.devicePixelRatio || 1), a = Math.round(canvas.clientWidth * next), b = Math.round(canvas.clientHeight * next); if (a === w && b === h && next === dpr) return; w = a; h = b; dpr = next; for (const one of [canvas, still, ground]) { one.width = w; one.height = h; } for (const one of [glow, blur]) { one.width = Math.ceil(w / GLOW); one.height = Math.ceil(h / GLOW); } key = floor = ""; };

  /** The board itself: night glass, slate with old chalk in it, or paper. */
  function lay(look) {
    if (floor === look || !w) return; floor = look; const own = ground.getContext("2d"), wide = Math.max(w, h); own.setTransform(1, 0, 0, 1, 0, 0); own.globalAlpha = 1; const shade = (stops, x = .5, y = .38, r = .78) => { const g = own.createRadialGradient(w * x, h * y, 0, w * x, h * y, wide * r); stops.forEach(([at, color]) => g.addColorStop(at, color)); own.fillStyle = g; own.fillRect(0, 0, w, h); };
    if (look === "paper") { shade([[0, "#fdfbf5"], [.7, "#f6f1e5"], [1, "#ebe3d2"]]); fibre ??= grain(document, { paint(data, at, r) { data[at] = 120; data[at + 1] = 96; data[at + 2] = 60; data[at + 3] = r * 16; } }); own.fillStyle = own.createPattern(fibre, "repeat"); own.fillRect(0, 0, w, h); return; }
    if (look !== "slate") { shade([[0, "#12304c"], [.5, "#0a1d31"], [1, "#050d19"]]); return; }
    shade([[0, "#31443f"], [.6, "#24342f"], [1, "#16211e"]]); let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647; own.lineCap = "round"; own.strokeStyle = "#f3f4ee";
    // Where a cloth went over it.
    own.filter = `blur(${Math.round(22 * dpr)}px)`; for (let i = 0; i < 16; i++) { const x = r() * w, y = r() * h, long = wide * (.1 + r() * .22), lean = (r() - .5) * .5; own.globalAlpha = .012 + r() * .022; own.lineWidth = (50 + r() * 90) * dpr; own.beginPath(); own.moveTo(x - long, y - long * lean); own.quadraticCurveTo(x, y + long * .18, x + long, y + long * lean); own.stroke(); } own.filter = "none"; own.globalAlpha = .3; own.fillStyle = own.createPattern(grain(document, { paint(data, at, v) { data[at] = data[at + 1] = data[at + 2] = 240; data[at + 3] = v * 14; } }), "repeat"); own.fillRect(0, 0, w, h); own.globalAlpha = 1;
  }
  /** A quiet grid that goes along with the board. */
  function grid(eye, look) {
    let gap = 32 * eye.k * dpr; while (gap < 20 * dpr) gap *= 2; while (gap > 64 * dpr) gap /= 2; if (dotLook !== look) { dotLook = look; dot = sheet(); dot.width = dot.height = 64; const own = dot.getContext("2d"); own.fillStyle = look === "paper" ? "#6b5a3a42" : look === "slate" ? "#f3f4ee1c" : "#8cc4e238"; own.beginPath(); own.arc(32, 32, 2.6, 0, 7); own.fill(); }
    const fill = pen.createPattern(dot, "repeat"), k = gap / 64; fill.setTransform(new DOMMatrix([k, 0, 0, k, w / 2 - eye.x * eye.k * dpr - gap / 2, h / 2 - eye.y * eye.k * dpr - gap / 2])); pen.fillStyle = fill; pen.fillRect(0, 0, w, h);
  }
  const place = (to, eye, k = eye.k * dpr) => to.setTransform(k, 0, 0, k, w / 2 * k / (eye.k * dpr) - eye.x * k, h / 2 * k / (eye.k * dpr) - eye.y * k);

  return Object.freeze({
    pen, get dpr() { return dpr; }, lay(look) { size(); lay(look); },
    /**
     * `items` stand still and are drawn again only when `stamp` or the eye changes.
     * `moving` is a list of { item, part, dx, dy }. Returns the tip of her pen.
     */
    paint({ items, stamp, moving = [], eye, look }) {
      size(); if (!w) return null; lay(look); const how = LOOKS[look], next = `${stamp}|${eye.x}|${eye.y}|${eye.k}|${look}`;
      if (next !== key) {
        key = next; const x0 = eye.x - w / dpr / 2 / eye.k - 60, x1 = eye.x + w / dpr / 2 / eye.k + 60, y0 = eye.y - h / dpr / 2 / eye.k - 60, y1 = eye.y + h / dpr / 2 / eye.k + 60, seen = items.filter(i => { const b = boundsOf(i); return b.x <= x1 && b.x + b.w >= x0 && b.y <= y1 && b.y + b.h >= y0; });
        on.setTransform(1, 0, 0, 1, 0, 0); on.clearRect(0, 0, w, h); place(on, eye); for (const item of seen) drawItem(on, item, { look });
        if (how.chalk) { on.globalCompositeOperation = "destination-out"; const k = 2 ** Math.round(Math.log2(eye.k)); on.scale(.8 / k, .8 / k); on.fillStyle = chalk(); const a = .8 / k; on.fillRect(x0 / a, y0 / a, (x1 - x0) / a, (y1 - y0) / a); on.globalCompositeOperation = "source-over"; }
        if (how.glow) { dim.setTransform(1, 0, 0, 1, 0, 0); dim.clearRect(0, 0, glow.width, glow.height); place(dim, eye, eye.k * dpr / GLOW); for (const item of seen) drawItem(dim, item, { look, light: true }); soft.clearRect(0, 0, blur.width, blur.height); const near = Math.max(1, Math.min(9, 4.5 * eye.k * dpr)) / GLOW * 2; soft.filter = `blur(${near.toFixed(2)}px)`; soft.drawImage(glow, 0, 0); soft.filter = `blur(${(near * 3).toFixed(2)}px)`; soft.globalAlpha = .8; soft.drawImage(glow, 0, 0); soft.globalAlpha = 1; soft.filter = "none"; }
      }
      pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, w, h); grid(eye, look); if (how.glow) { pen.globalAlpha = .75; pen.imageSmoothingQuality = "high"; pen.drawImage(blur, 0, 0, w, h); pen.globalAlpha = 1; } pen.drawImage(still, 0, 0); place(pen, eye); let tip = null;
      for (const { item, part = 1, dx = 0, dy = 0 } of moving) { pen.save(); pen.translate(dx, dy); if (how.glow && !["note", "photo"].includes(item.kind) && item.look !== "marker") { pen.shadowColor = how.inks[item.ink]; pen.shadowBlur = 11 * eye.k * dpr; } const end = drawItem(pen, item, { part, look }); pen.restore(); if (part < 1) tip = end ?? tip; }
      if (tip) { const r = 30 / Math.max(.6, eye.k), light = pen.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, r), core = look === "paper" ? "#0f6f96" : "#ffffff"; light.addColorStop(0, core); light.addColorStop(.16, `${look === "paper" ? "#0f6f96" : "#dff7ff"}b0`); light.addColorStop(1, `${look === "paper" ? "#0f6f96" : "#62e5ff"}00`); pen.fillStyle = light; pen.fillRect(tip.x - r, tip.y - r, r * 2, r * 2); }
      return tip;
    },
  });
}
