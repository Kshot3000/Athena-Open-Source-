/**
 * CODE-BLOCKS-1: the picture beside the blocks. A path among the stars with a
 * light, stars to pick up and a gate; or an empty night the light draws on.
 * It paints only while something moves, so the page rests when nothing does.
 */
import { INKS } from "./coding-run.mjs";

const TURN = Math.PI / 2, ease = at => at < .5 ? 2 * at * at : 1 - (2 - 2 * at) ** 2 / 2;

/** @param motion() false: the light jumps from step to step instead of gliding */
export function createBoard(canvas, { motion = () => true } = {}) {
  const pen = canvas.getContext("2d"), window = canvas.ownerDocument.defaultView, trail = canvas.ownerDocument.createElement("canvas"), ink = trail.getContext("2d");
  let scene = null, frame = 0, run = null, wide = 0, high = 0, sharp = 1, drawn = 0, spark = null, burst = 0;

  function fit() {
    const box = canvas.getBoundingClientRect(); if (!box.width || !box.height) return;
    sharp = Math.min(2, window.devicePixelRatio || 1); wide = box.width; high = box.height; for (const each of [canvas, trail]) { each.width = Math.round(wide * sharp); each.height = Math.round(high * sharp); } drawn = 0; paint();
  }
  const glow = (x, y, size, color, strength = 1) => { const light = pen.createRadialGradient(x, y, 0, x, y, size); light.addColorStop(0, color); light.addColorStop(1, `${color.slice(0, 7)}00`); pen.globalAlpha = strength; pen.fillStyle = light; pen.beginPath(); pen.arc(x, y, size, 0, 7); pen.fill(); pen.globalAlpha = 1; };
  function star(x, y, size) { pen.beginPath(); for (let at = 0; at < 10; at++) { const out = at % 2 ? size * .46 : size, turn = at * Math.PI / 5 - TURN; pen.lineTo(x + Math.cos(turn) * out, y + Math.sin(turn) * out); } pen.closePath(); }
  /** The light, with a point in front that shows where it looks. */
  function light(x, y, turn, size) {
    glow(x, y, size * 2.3, "#7fd0ffaa"); pen.save(); pen.translate(x, y); pen.rotate(turn); pen.beginPath(); pen.moveTo(0, -size * 1.45); pen.quadraticCurveTo(size * .35, -size * .75, size * .95, -size * .1); pen.arc(0, 0, size * .96, -.1, Math.PI + .1); pen.quadraticCurveTo(-size * .35, -size * .75, 0, -size * 1.45); pen.closePath();
    const body = pen.createRadialGradient(0, size * .1, 0, 0, 0, size * 1.5); body.addColorStop(0, "#ffffff"); body.addColorStop(.45, "#c9ecff"); body.addColorStop(1, "#4aa8f0"); pen.fillStyle = body; pen.fill(); pen.restore();
  }
  function gate(x, y, size, open) {
    glow(x, y, size * (open ? 1.5 : .8), open ? "#ffdf8fdd" : "#ffc45a88"); pen.save(); pen.translate(x, y); pen.strokeStyle = "#ffd27a"; pen.lineCap = "round"; pen.lineWidth = size * .11;
    pen.beginPath(); pen.moveTo(-size * .27, size * .3); pen.lineTo(-size * .27, -size * .05); pen.arc(0, -size * .05, size * .27, Math.PI, 0); pen.lineTo(size * .27, size * .3); pen.stroke();
    const inside = pen.createLinearGradient(0, -size * .3, 0, size * .3); inside.addColorStop(0, "#fff6d8"); inside.addColorStop(1, open ? "#ffe7a8" : "#ffc45a22"); pen.globalAlpha = open ? .95 : .5; pen.fillStyle = inside; pen.beginPath(); pen.moveTo(-size * .2, size * .3); pen.lineTo(-size * .2, -size * .05); pen.arc(0, -size * .05, size * .2, Math.PI, 0); pen.lineTo(size * .2, size * .3); pen.closePath(); pen.fill(); pen.restore();
  }
  function paintPuzzle() {
    const { board, taken } = scene, size = Math.min(wide / (board.width + .5), high / (board.height + .5), 120), left = (wide - size * board.width) / 2, top = (high - size * board.height) / 2, mid = (x, y) => [left + (x + .5) * size, top + (y + .5) * size];
    for (const key of board.path) { const [x, y] = mid(...key.split(",").map(Number)), half = size * .45, stone = pen.createLinearGradient(x, y - half, x, y + half); stone.addColorStop(0, "#2d6db8"); stone.addColorStop(1, "#143a70"); pen.beginPath(); pen.roundRect(x - half, y - half, half * 2, half * 2, size * .17); pen.fillStyle = stone; pen.fill(); pen.strokeStyle = "#9bd4ff99"; pen.lineWidth = Math.max(1, size * .022); pen.stroke(); }
    for (const key of board.stars) if (!taken.has(key)) { const [x, y] = mid(...key.split(",").map(Number)); glow(x, y, size * .5, "#ffc45a99"); star(x, y, size * .25); pen.fillStyle = "#ffd977"; pen.fill(); }
    const [gx, gy] = mid(board.gate.x, board.gate.y); gate(gx, gy, size * .86, burst > 0);
    if (burst > 0 && burst < 1) for (let at = 0; at < 18; at++) { const turn = at * 2.4, far = size * (.4 + 1.5 * ease(burst)) * (.6 + at % 5 / 8), x = gx + Math.cos(turn) * far, y = gy + Math.sin(turn) * far; pen.globalAlpha = 1 - burst; pen.fillStyle = at % 3 ? "#ffdf8f" : "#9fdcff"; star(x, y, size * .09); pen.fill(); pen.globalAlpha = 1; }
    if (spark) { const [x, y] = mid(spark.x, spark.y); pen.globalAlpha = 1 - (spark.fall ?? 0) * .75; light(x, y, spark.turn, size * .21 * (1 - (spark.fall ?? 0) * .5)); pen.globalAlpha = 1; }
  }
  function paintDrawing() {
    const { box, moves } = scene, scale = Math.min((wide - 32) / Math.max(120, box.right - box.left), (high - 32) / Math.max(120, box.bottom - box.top), 2.4), x0 = wide / 2 - (box.left + box.right) / 2 * scale, y0 = high / 2 - (box.top + box.bottom) / 2 * scale, done = scene.shown;
    if (!drawn) { ink.setTransform(1, 0, 0, 1, 0, 0); ink.clearRect(0, 0, trail.width, trail.height); }
    ink.setTransform(sharp, 0, 0, sharp, 0, 0); ink.lineCap = "round"; ink.globalCompositeOperation = "source-over";
    const stroke = (from, to, color) => { for (const [width, alpha] of [[9, .16], [4.5, .3], [1.9, 1]]) { ink.globalAlpha = alpha; ink.strokeStyle = color; ink.lineWidth = width; ink.beginPath(); ink.moveTo(x0 + from.x * scale, y0 + from.y * scale); ink.lineTo(x0 + to.x * scale, y0 + to.y * scale); ink.stroke(); } ink.globalAlpha = 1; };
    for (; drawn < done; drawn++) { const move = moves[drawn]; if (move.line) stroke(moves[drawn - 1] ?? { x: 0, y: 0 }, move, INKS[move.ink]); }
    pen.drawImage(trail, 0, 0, wide, high); if (!scene.bare && spark) light(x0 + spark.x * scale, y0 + spark.y * scale, spark.turn, 9);
  }
  function paint() { if (!scene || !wide) return; pen.setTransform(sharp, 0, 0, sharp, 0, 0); pen.clearRect(0, 0, wide, high); if (scene.board) paintPuzzle(); else paintDrawing(); }

  function stop() { window.cancelAnimationFrame(frame); frame = 0; const was = run; run = null; was?.done(false); }
  /** Calls each(time since the start) every frame until it says true. */
  const loop = each => new Promise(done => { stop(); const mine = run = { done }; let from = null; const tick = now => { if (run !== mine) return; from ??= now; if (each(now - from)) { run = null; paint(); done(true); return; } paint(); frame = window.requestAnimationFrame(tick); }; frame = window.requestAnimationFrame(tick); });
  const at = move => ({ x: move.x, y: move.y, turn: move.face * TURN });
  return {
    fit, stop, get moving() { return !!run; },
    puzzle(board) { stop(); scene = { board, taken: new Set() }; burst = 0; spark = at({ ...board.start, face: board.face }); paint(); },
    drawing() { stop(); scene = { moves: [], box: { left: 0, top: -60, right: 0, bottom: 60 }, shown: 0 }; drawn = 0; spark = { x: 0, y: 0, turn: 0 }; paint(); },
    /** @returns true when it went to the end, false when it was stopped */
    async walk(moves, { step }) {
      // Where the light stands before the first step and after each one; turns add up, so it never spins the long way round.
      const each = Math.max(110, Math.min(420, 9000 / moves.length)), poses = [{ ...spark }]; for (const { x, y, kind, way } of moves) poses.push({ x, y, turn: poses.at(-1).turn + (kind === "turn" ? way === "right" ? TURN : -TURN : 0) });
      let told = -1; const mix = (from, to, part) => from + (to - from) * part;
      return loop(time => {
        const now = Math.min(moves.length - 1, Math.floor(time / each)), over = time >= moves.length * each, part = motion() ? ease(Math.min(1, (time - now * each) / each)) : 1, from = poses[now], to = poses[now + 1];
        while (told < now) { if (moves[told]?.star) scene.taken.add(moves[told].star); step(moves[++told]); }
        spark = { x: mix(from.x, to.x, part), y: mix(from.y, to.y, part), turn: mix(from.turn, to.turn, part), fall: moves[now].kind === "fall" ? part : 0 };
        if (over && moves[now].star) scene.taken.add(moves[now].star); return over;
      });
    },
    async cheer() { burst = .001; if (!motion()) { burst = 1; paint(); return true; } return loop(time => (burst = Math.min(1, .001 + time / 900)) >= 1); },
    async draw(result, { step }) {
      stop(); scene = { ...result, shown: 0 }; drawn = 0; spark = { x: 0, y: 0, turn: 0 }; const { moves } = result, whole = Math.max(900, Math.min(7000, moves.length * 160));
      return loop(time => { const now = Math.min(moves.length, Math.ceil(moves.length * time / whole)); if (now > scene.shown) { scene.shown = now; const move = moves[now - 1]; spark = { x: move.x, y: move.y, turn: move.angle * Math.PI / 180 }; step(move); } return time >= whole; });
    },
    /** The finished drawing on the night, without the light, as a picture file. */
    async picture() { scene.bare = true; paint(); const sheet = canvas.ownerDocument.createElement("canvas"), out = sheet.getContext("2d"); sheet.width = canvas.width; sheet.height = canvas.height; const night = out.createLinearGradient(0, 0, 0, sheet.height); night.addColorStop(0, "#06132b"); night.addColorStop(1, "#0d2c57"); out.fillStyle = night; out.fillRect(0, 0, sheet.width, sheet.height); out.drawImage(canvas, 0, 0); scene.bare = false; paint(); return new Promise(done => sheet.toBlob(done, "image/png")); },
  };
}
