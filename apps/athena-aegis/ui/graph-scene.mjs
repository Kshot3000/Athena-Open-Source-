/**
 * GRAPH-1: draws graphs that are flat. It is handed graphs from
 * graph-source.mjs and reports where the owner has moved the view. It works
 * nothing out. What stands in space is in graph-space-scene.mjs.
 */
import { leaps, number, ticks } from "./graph-source.mjs";
import { createViewPace } from "./pace.mjs";

/** Told apart by eye, by common colour blindness, and by their dashes. */
export const INKS = Object.freeze(["#4d97ff", "#d9a13a", "#d45f8a", "#22b3a6"]);
const DASHES = [[], [14, 7], [3, 6], [16, 6, 3, 6]];

/** How a graph is written when nothing else is asked for. */
const PLAIN = Object.freeze({ names: null, x: number, y: number, fill: true, even: false });
const veiled = (color, much) => `${color}${Math.round(much * 255).toString(16).padStart(2, "0")}`;

/** Curves, and the owner's own numbers as bars, a line or points. `free` is the
 *  part of the canvas the panels leave open. */
export function createPlane(canvas, { onView, phone }) {
  const pen = canvas.getContext("2d");
  let graphs = [], values = {}, dress = PLAIN, chart = null, area = null, view = { x0: -8, x1: 8, y0: -5, y1: 5 }, free = { left: 0, right: 0, top: 0, bottom: 0 }, marks = [], bright = null, cursor = null, drawn = 1, live = false, dirty = true, last = 0, width = 0, height = 0, ratio = 1;
  let motion = () => true, voice = () => 0, readings = () => {};
  const sx = () => (width - free.left - free.right) / (view.x1 - view.x0), sy = () => (height - free.top - free.bottom) / (view.y1 - view.y0);
  const px = x => free.left + (x - view.x0) * sx(), py = y => free.top + (view.y1 - y) * sy(), ux = p => view.x0 + (p - free.left) / sx(), uy = p => view.y1 - (p - free.top) / sy();

  /** Same scale both ways, so a circle looks like one. */
  function square() { const wide = width - free.left - free.right, tall = height - free.top - free.bottom; if (wide <= 0 || tall <= 0) return; const unit = Math.max((view.x1 - view.x0) / wide, (view.y1 - view.y0) / tall), cx = (view.x0 + view.x1) / 2, cy = (view.y0 + view.y1) / 2; view = { x0: cx - unit * wide / 2, x1: cx + unit * wide / 2, y0: cy - unit * tall / 2, y1: cy + unit * tall / 2 }; if (dress.even) { const low = Math.min(0, view.y0 + (view.y1 - view.y0) / 2) - (view.y1 - view.y0) * 0.24; view = { ...view, y0: low, y1: low + unit * tall }; } }
  const even = () => dress.even || graphs.some(g => g.kind !== "curve");

  const steps = () => [ticks(ux(0), ux(width), Math.max(4, width / (phone ? 70 : 118))), ticks(uy(height), uy(0), Math.max(4, height / (phone ? 50 : 84)))];
  /** Fine lines between the numbered ones, and the two axes with a soft light of their own. */
  function grid() {
    const [across, up] = steps(), named = chart?.kind === "list"; pen.lineWidth = 1; pen.setLineDash([]);
    if (!named) { const rule = (list, at, far, draw) => { const gap = (list[1] - list[0]) / 5; if (!(gap > 0)) return; pen.beginPath(); for (let v = list[0] - gap * 5; v <= list.at(-1) + gap * 5; v += gap) { const p = Math.round(at(v)) + 0.5; if (p > 0 && p < far) draw(p); } pen.stroke(); }; pen.strokeStyle = "rgba(120,176,220,.035)"; rule(across, px, width, p => { pen.moveTo(p, 0); pen.lineTo(p, height); }); rule(up, py, height, p => { pen.moveTo(0, p); pen.lineTo(width, p); }); }
    pen.strokeStyle = "rgba(130,186,226,.12)"; pen.beginPath(); if (!named) for (const x of across) { const p = Math.round(px(x)) + 0.5; pen.moveTo(p, 0); pen.lineTo(p, height); } for (const y of up) { const p = Math.round(py(y)) + 0.5; pen.moveTo(0, p); pen.lineTo(width, p); } pen.stroke();
    const ox = Math.round(px(0)) + 0.5, oy = Math.round(py(0)) + 0.5; for (const [wide, ink] of [[7, "rgba(226,191,124,.07)"], [1.2, "rgba(236,204,142,.72)"]]) { pen.lineWidth = wide; pen.strokeStyle = ink; pen.beginPath(); if (!named && !dress.hours) { pen.moveTo(ox, 0); pen.lineTo(ox, height); } pen.moveTo(0, oy); pen.lineTo(width, oy); pen.stroke(); }
  }
  /** As big as the other small texts: they grow with the window (design.css). */
  const letters = () => phone ? 12 : Math.round(Math.max(16, Math.min(21, innerWidth * 0.0042 + 9.6)) * 0.82);
  function scale() {
    const [across, up] = steps(), named = chart?.kind === "list", ox = Math.round(px(dress.hours ? view.x0 : named ? view.x0 : 0)), oy = Math.round(py(0)), small = letters();
    pen.fillStyle = "#a9c3d4"; pen.font = `${small}px "DM Sans",system-ui,sans-serif`; const long = Math.max(...up.map(y => pen.measureText(dress.y(neat(y))).width), 20);
    // Numbers follow the axes, and wait at the edge when an axis is out of view.
    const row = Math.max(free.top + 6, Math.min(height - free.bottom - 20, oy + 8)), column = Math.max(free.left + long + 6, Math.min(width - free.right - 8, ox - 8)); let end = -1e9;
    pen.textAlign = "center"; pen.textBaseline = "top"; if (!named) for (const x of across) { const text = dress.x(neat(x)), half = pen.measureText(text).width / 2; if ((x || dress.names) && px(x) - half > free.left + 4 && px(x) + half < width - free.right - 4 && px(x) - half > end && !(dress.names && px(x) < px(view.x0) - 1) && !(dress.names && !dress.hours && x < 0)) { ink(text, px(x), row); end = px(x) + half + 12; } }
    pen.textAlign = "right"; pen.textBaseline = "middle"; if (!named || chart.values.length > 16) for (const y of up) if (y && py(y) > free.top + 10 && py(y) < height - free.bottom - 10 && !(dress.names && y < 0 && !chart)) ink(dress.y(neat(y)), column, py(y));
    if (dress.names) { pen.fillStyle = "#f0dcb0"; pen.font = `600 ${small}px "DM Sans",system-ui,sans-serif`; pen.textAlign = "right"; pen.textBaseline = "top"; ink(dress.names[0], width - free.right - 8, row + small * 1.85); pen.textAlign = "left"; pen.textBaseline = "alphabetic"; ink(dress.names[1], Math.max(free.left + 8, ox - long), free.top + small + 1); }
  }
  const neat = v => Number(v.toPrecision(10));
  /** Text over a curve keeps a dark edge so it can be read. */
  function ink(text, x, y) { pen.lineWidth = 4; pen.lineJoin = "round"; pen.strokeStyle = "#071a2ccc"; pen.strokeText(text, x, y); pen.fillText(text, x, y); }
  function trace(graph) {
    const path = new Path2D(), far = height * 3;
    if (graph.kind === "curve") {
      const f = x => graph.f(x, values), end = width * drawn, step = 0.75; let before = NaN, from = 0;
      for (let p = 0; p <= end; p += step) {
        const x = ux(p), y = f(x);
        if (Number.isFinite(y)) { const q = Math.max(-far, Math.min(height + far, py(y))), old = Number.isFinite(before) ? py(before) : NaN; if (Number.isFinite(before) && !(Math.abs(old - py(y)) > 6 && leaps(f, from, x, before, y))) path.lineTo(p, q); else path.moveTo(p, q); }
        before = y; from = x;
      }
    } else if (graph.kind === "polar") {
      // Twelve turns, so spirals and slow roses are whole.
      const whole = Math.PI * 24 * drawn; let open = false;
      for (let a = 0; a <= whole; a += 0.008) { const r = graph.f(a, values), x = px(r * Math.cos(a)), y = py(r * Math.sin(a)); if (!Number.isFinite(r) || Math.abs(x) > 1e5 || Math.abs(y) > 1e5) { open = false; continue; } if (open) path.lineTo(x, y); else path.moveTo(x, y); open = true; }
    } else {
      const cell = phone ? 4 : 5, columns = Math.ceil(width / cell), rows = Math.ceil(height / cell), at = new Float64Array((columns + 1) * (rows + 1));
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) at[j * (columns + 1) + i] = graph.f(ux(i * cell), uy(j * cell), values);
      for (let j = 0; j < rows; j++) for (let i = 0; i < columns * drawn; i++) {
        const k = j * (columns + 1) + i, c = [at[k], at[k + 1], at[k + columns + 2], at[k + columns + 1]], cuts = [];
        if (!c.every(Number.isFinite)) continue;
        for (let s = 0; s < 4; s++) { const a = c[s], b = c[(s + 1) % 4]; if (a < 0 === b < 0) continue; const t = a / (a - b); cuts.push([[i + t, j], [i + 1, j + t], [i + 1 - t, j + 1], [i, j + 1 - t]][s]); }
        // A pole flips sign too, but the value grows there instead of shrinking.
        if (cuts.length < 2) continue; const middle = Math.abs(graph.f(ux((cuts[0][0] + cuts[1][0]) / 2 * cell), uy((cuts[0][1] + cuts[1][1]) / 2 * cell), values)); if (!(middle <= Math.max(...c.map(Math.abs)))) continue;
        for (let n = 0; n + 1 < cuts.length; n += 2) { path.moveTo(cuts[n][0] * cell, cuts[n][1] * cell); path.lineTo(cuts[n + 1][0] * cell, cuts[n + 1][1] * cell); }
      }
    }
    return path;
  }
  /** The room between a curve and the zero line, or between two curves, filled with light. */
  function fill(f, base, color, much, from = 0, to = width * drawn) {
    const path = new Path2D(); let open = false, top = height, under = 0; const back = []; const shut = () => { if (!open) return; for (const [p, q] of back.reverse()) path.lineTo(p, q); path.closePath(); open = false; back.length = 0; };
    for (let p = Math.max(0, from); p <= Math.min(width, to); p += 1.5) { const x = ux(p), y = f(x), z = base(x); if (!Number.isFinite(y) || !Number.isFinite(z)) { shut(); continue; } const q = Math.max(-40, Math.min(height + 40, py(y))), r = Math.max(-40, Math.min(height + 40, py(z))); if (open) path.lineTo(p, q); else { path.moveTo(p, q); open = true; } back.push([p, r]); top = Math.min(top, q); under = Math.max(under, q); } shut();
    const zero = Math.max(1, Math.min(height - 1, py(0))), light = pen.createLinearGradient(0, Math.min(top, zero - 1), 0, Math.max(under, zero + 1)), span = Math.max(under, zero + 1) - Math.min(top, zero - 1), at = Math.max(0, Math.min(1, (zero - Math.min(top, zero - 1)) / span)); light.addColorStop(0, veiled(color, much)); light.addColorStop(at, veiled(color, much * 0.08)); light.addColorStop(1, veiled(color, at < 0.999 ? much : much * 0.08)); pen.fillStyle = light; pen.fill(path);
  }
  /** Where the owner's own numbers stand. */
  const slot = i => ({ x: px(i), wide: Math.max(2, Math.min(phone ? 34 : 64, sx() * 0.62)) });
  /** How far a bar goes back. Thin ones stay flat. */
  const depthOf = wide => wide < 15 ? 0 : Math.min(16, wide * .26, (sx() - wide) * .75);
  function drawChart(level) {
    const base = py(0), ink_ = INKS[0]; pen.lineJoin = pen.lineCap = "round"; const grown = i => { const t = Math.max(0, Math.min(1, drawn * 1.7 - i / Math.max(1, (chart.values ?? chart.xs).length) * 0.7)); return 1 - (1 - t) ** 3; };
    if (chart.kind === "pairs") { chart.xs.forEach((x, i) => { const k = grown(i); if (k) { pen.globalAlpha = 0.2; pen.fillStyle = ink_; pen.beginPath(); pen.arc(px(x), py(chart.ys[i]), 13 * k, 0, 7); pen.fill(); pen.globalAlpha = 1; dot(px(x), py(chart.ys[i]), (over === i ? 7.5 : 5.5) * k, over === i ? "#ffe2a8" : ink_); } }); }
    else if (chart.look === "line") { const at = chart.values.map((v, i) => [px(i), base + (py(v) - base) * grown(i)]), path = new Path2D(); at.forEach(([x, y], i) => path[i ? "lineTo" : "moveTo"](x, y)); const under = new Path2D(path); under.lineTo(at.at(-1)[0], base); under.lineTo(at[0][0], base); under.closePath(); const light = pen.createLinearGradient(0, Math.min(...at.map(p => p[1])), 0, Math.max(base, 1)); light.addColorStop(0, veiled(ink_, 0.34)); light.addColorStop(1, veiled(ink_, 0.02)); pen.fillStyle = light; pen.fill(under); pen.strokeStyle = ink_; for (const [wide, much] of [[13, 0.10 + level * 0.12], [6, 0.18], [2.6, 1]]) { pen.globalAlpha = much; pen.lineWidth = wide; pen.stroke(path); } pen.globalAlpha = 1; at.forEach(([x, y], i) => dot(x, y, over === i ? 7 : 4.6, over === i ? "#ffe2a8" : ink_)); }
    else chart.values.forEach((v, i) => {
      // BARS-3D-1: each bar is a solid column: a lit front, a top that catches the light and a side in the shade.
      const { x, wide } = slot(i), end = base + (py(v) - base) * grown(i), up = end <= base, tall = Math.max(1, Math.abs(end - base)), on = over === i, deep = depthOf(wide), rise = deep * .55, left = x - wide / 2, right = left + wide, top = Math.min(end, base), low = top + tall, tones = on ? ["#fff0c2", "#f6c866", "#a06f1f", "#ffe9ac", "#7a5114", "#3f2805"] : ["#d6ecff", "#5fa6ff", "#1b47ab", "#a9d4ff", "#2459b4", "#0b2260"];
      const shape = (points, fill) => { pen.fillStyle = fill; pen.beginPath(); points.forEach(([x, y], at) => pen[at ? "lineTo" : "moveTo"](x, y)); pen.closePath(); pen.fill(); }, fade = (x0, y0, x1, y1, ...stops) => { const light = pen.createLinearGradient(x0, y0, x1, y1); stops.forEach(([at, color]) => light.addColorStop(at, color)); return light; };
      pen.globalAlpha = 0.14 + level * 0.1; pen.fillStyle = on ? "#ffcf7a" : ink_; pen.beginPath(); pen.roundRect(left - 5, top - rise - 5, wide + deep + 10, tall + rise + 6, 9); pen.fill(); pen.globalAlpha = 1;
      if (deep) { shape([[right, top], [right + deep, top - rise], [right + deep, low - rise], [right, low]], fade(0, top, 0, low, [0, tones[4]], [1, tones[5]])); if (up) shape([[left, top], [left + deep, top - rise], [right + deep, top - rise], [right, top]], fade(left, top, right + deep, top - rise, [0, tones[0]], [1, tones[3]])); }
      pen.fillStyle = fade(0, up ? top : low, 0, up ? low : top, [0, tones[1]], [1, tones[2]]); pen.fillRect(left, top, wide, tall); pen.fillStyle = fade(left, 0, right, 0, [0, "rgb(255 255 255/.24)"], [.18, "rgb(255 255 255/.07)"], [.6, "rgb(255 255 255/0)"], [1, "rgb(2 10 34/.22)"]); pen.fillRect(left, top, wide, tall);
      if (deep) { pen.fillStyle = tones[0]; pen.globalAlpha = .8; pen.fillRect(left, top, wide, 1.2); pen.globalAlpha = 1; }
    });
    if (drawn < 1 || bare) return; const many = (chart.values ?? []).length, small = letters();
    for (const line of chart.lines ?? []) if (bright === line.mark) { pen.setLineDash([9, 7]); pen.strokeStyle = "#ffcf7a"; pen.lineWidth = 2; pen.beginPath(); pen.moveTo(px(view.x0), py(line.at0 + line.slope * view.x0)); pen.lineTo(px(view.x1), py(line.at0 + line.slope * view.x1)); pen.stroke(); pen.setLineDash([]); }
    if (chart.kind !== "list") return; pen.font = `${small}px "DM Sans",system-ui,sans-serif`; pen.textAlign = "center"; const room = sx() - 8, every = Math.max(1, Math.ceil(Math.max(...chart.names.map(name => Math.min(110, pen.measureText(name).width))) / Math.max(1, room)));
    chart.names.forEach((name, i) => { if (every > 1 && i % every && over !== i) return; if (every > 1 && over !== null && over !== i && Math.abs(over - i) < every) return; const down = chart.values[i] < 0; pen.fillStyle = over === i ? "#ffe2a8" : "#b9cedb"; pen.textBaseline = down ? "bottom" : "top"; ink(short(name, Math.max(room * every, 40)), px(i), base + (down ? -8 : 8)); });
    if (many <= 16 || over !== null) chart.values.forEach((v, i) => { const text = dress.y(v); if (many > 16 ? over !== i : pen.measureText(text).width > sx() - 4 && over !== i) return; const y = py(v) + (v < 0 ? 8 : -8) * (chart.look === "line" ? 1.6 : 1) - (chart.look === "bars" && v >= 0 ? depthOf(slot(i).wide) * .55 : 0); pen.fillStyle = over === i ? "#ffe2a8" : "#e6f1f8"; pen.textBaseline = v < 0 ? "top" : "bottom"; ink(text, px(i) + (chart.look === "bars" ? depthOf(slot(i).wide) / 2 : 0), y); });
  }
  function short(text, room) { if (pen.measureText(text).width <= room) return text; let cut = text; while (cut.length > 1 && pen.measureText(`${cut}…`).width > room) cut = cut.slice(0, -1); return `${cut}…`; }
  let over = null, bare = false;
  function draw(level) {
    pen.setTransform(ratio, 0, 0, ratio, 0, 0); pen.clearRect(0, 0, width, height); if (!bare) grid(); pen.lineJoin = pen.lineCap = "round";
    if (chart) { drawChart(level); if (!bare) scale(); return; }
    const curves = graphs.filter(g => g.kind === "curve"), at = g => x => g.f(x, values); if (dress.fill && curves.length === graphs.length && curves.length && (curves.length === 1 || dress.names)) { fill(at(curves[0]), curves[1] && dress.between ? at(curves[1]) : () => 0, INKS[0], (dress.names ? 0.26 : 0.15) + level * 0.1); if (curves[1] && dress.between) fill(at(curves[1]), () => 0, INKS[1], 0.18); }
    if (area && curves[0] && drawn >= 1) { fill(at(curves[0]), () => 0, "#ffcf7a", 0.5, px(area.from), px(area.to)); for (const x of [area.from, area.to]) { pen.strokeStyle = "rgba(255,216,143,.7)"; pen.lineWidth = 1.5; pen.setLineDash([4, 5]); pen.beginPath(); pen.moveTo(px(x), py(0)); pen.lineTo(px(x), py(at(curves[0])(x))); pen.stroke(); pen.setLineDash([]); } }
    graphs.forEach((graph, i) => {
      const path = trace(graph); pen.strokeStyle = INKS[i % INKS.length];
      pen.setLineDash([]); for (const [wide, much] of [[18, 0.05 + level * 0.1], [10, 0.10], [5, 0.24]]) { pen.globalAlpha = much; pen.lineWidth = wide; pen.stroke(path); }
      pen.globalAlpha = 1; pen.lineWidth = bare ? 6 : 2.6; pen.setLineDash(graph.kind === "level" ? [] : DASHES[i % DASHES.length]); pen.stroke(path); pen.setLineDash([]); if (graph.kind === "curve" && !DASHES[i].length) { pen.globalAlpha = 0.55; pen.strokeStyle = "#d8fbff"; pen.lineWidth = 0.9; pen.stroke(path); pen.globalAlpha = 1; }
    });
    pen.setLineDash([]); pen.globalAlpha = 1; if (bare) return; scale();
    // While it draws itself, a point of light runs ahead.
    if (drawn < 1) graphs.forEach(g => { if (g.kind !== "curve") return; const p = width * drawn, y = g.f(ux(p), values); if (Number.isFinite(y)) spark(p, py(y)); });
    if (drawn >= 1) for (const mark of marks) { const on = bright === mark.kind; if (bright && !on) continue; dot(px(mark.x), py(mark.y), on ? 8 : 5, "#ffe2a8"); }
    if (cursor && drawn >= 1) {
      const x = ux(cursor.x), only = graphs.length === 1 && graphs[0].kind === "curve" && !dress.names ? graphs[0] : null; let slope;
      if (only) { const e = (view.x1 - view.x0) * 1e-5, a = only.f(x - e, values), b = only.f(x + e, values), y = only.f(x, values); slope = (b - a) / (2 * e); if ([a, b, y].every(Number.isFinite) && !leaps(t => only.f(t, values), x - e, x + e, a, b)) { const turn = Math.atan2(slope * sy(), sx()), far = 74; pen.strokeStyle = "#ffcf7a"; pen.lineWidth = 2; pen.beginPath(); pen.moveTo(cursor.x - Math.cos(turn) * far, py(y) + Math.sin(turn) * far); pen.lineTo(cursor.x + Math.cos(turn) * far, py(y) - Math.sin(turn) * far); pen.stroke(); } else slope = undefined; }
       pen.strokeStyle = "rgba(220,232,240,.4)"; pen.lineWidth = 1;
      if (graphs.some(g => g.kind === "curve")) { pen.beginPath(); pen.moveTo(cursor.x, 0); pen.lineTo(cursor.x, height); pen.stroke(); graphs.forEach((g, i) => { if (g.kind !== "curve") return; const y = g.f(x, values); if (Number.isFinite(y)) dot(cursor.x, py(y), 5, INKS[i]); }); }
      readings({ at: cursor, x, y: uy(cursor.y), slope, width });
    }
  }
  function spark(x, y) { const light = pen.createRadialGradient(x, y, 0, x, y, 26); light.addColorStop(0, "#fff"); light.addColorStop(0.16, "#d8fbffcc"); light.addColorStop(1, "#62e5ff00"); pen.fillStyle = light; pen.fillRect(x - 26, y - 26, 52, 52); }
  function dot(x, y, r, ink) { if (y < -20 || y > height + 20) return; pen.fillStyle = "#071a2c"; pen.beginPath(); pen.arc(x, y, r + 2, 0, 7); pen.fill(); pen.fillStyle = ink; pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill(); }

  const pace = createViewPace();
  function loop(now) {
    if (!live) return; pace.next(loop); if (!pace.due(now)) return; const gone = Math.min(0.5, (now - last) / 1000 || 0.016); last = now;
    if (drawn < 1) { drawn = motion() ? Math.min(1, drawn + gone / 1.1) : 1; dirty = true; } const level = voice(); if (level > 0.02) dirty = true;
    if (!dirty) return; dirty = level > 0.02; draw(level);
  }
  function resize() { width = canvas.clientWidth; height = canvas.clientHeight; if (!width || !height) return; ratio = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio); if (even()) square(); dirty = true; }
  const moved = () => { dirty = true; onView({ ...view }); };
  function zoom(by, x = free.left + (width - free.left - free.right) / 2, y = free.top + (height - free.top - free.bottom) / 2) {
    const wide = (view.x1 - view.x0) / by, tall = (view.y1 - view.y0) / by; if (Math.min(wide, tall) < 1e-6 || Math.max(wide, tall) > 1e7) return;
    const cx = ux(x), cy = uy(y); view = { x0: cx + (view.x0 - cx) / by, x1: cx + (view.x1 - cx) / by, y0: cy + (view.y0 - cy) / by, y1: cy + (view.y1 - cy) / by }; moved();
  }
  function pan(dx, dy) { const x = dx / sx(), y = dy / sy(); view = { x0: view.x0 - x, x1: view.x1 - x, y0: view.y0 + y, y1: view.y1 + y }; moved(); }
  const stop = hands(canvas, { pan, zoom, hover: at => { cursor = at; if (chart) { const was = over; over = at ? nearest(at) : null; if (over !== was || !at) readings(over === null ? null : { at, index: over, width }); } else if (!at) readings(null); dirty = true; } });
  /** The bar or point under the pointer. */
  function nearest(at) { if (chart.kind === "list") { const i = Math.round(ux(at.x)); return i >= 0 && i < chart.values.length ? i : null; } let best = null, most = 24; chart.xs.forEach((x, i) => { const d = Math.hypot(px(x) - at.x, py(chart.ys[i]) - at.y); if (d < most) { most = d; best = i; } }); return best; }
  const watcher = new ResizeObserver(resize); watcher.observe(canvas); resize();
  return Object.freeze({
    show(next, sliders, window, { arriving = true, wear = PLAIN } = {}) { graphs = next; values = sliders; dress = { ...PLAIN, ...wear }; chart = null; area = null; over = null; view = { ...window }; marks = []; bright = null; cursor = null; readings(null); if (even()) square(); drawn = arriving ? 0 : 1; dirty = true; return { ...view }; },
    /** The owner's own numbers: { kind, look, names, values } or { kind: "pairs", xs, ys }. */
    showChart(next, window, { arriving = true, wear } = {}) { graphs = []; chart = next; dress = { ...PLAIN, ...wear }; area = null; over = null; cursor = null; bright = null; marks = []; view = { ...window }; readings(null); drawn = arriving ? 0 : 1; dirty = true; }, shade(next) { area = next; dirty = true; }, choose(i) { over = i; dirty = true; }, reframe(window) { view = { ...window }; if (even()) square(); dirty = true; return { ...view }; },
    /** The picture as it is, all of it drawn; `bare` leaves out lines and numbers. */
    still(plain = {}) { drawn = 1; bare = Boolean(plain.bare); draw(0); bare = false; return canvas; },
    setValues(next) { values = next; dirty = true; }, setMarks(next) { marks = next; dirty = true; }, light(kind) { bright = kind; dirty = true; },
    setPanels(next) { free = next; if (even()) square(); dirty = true; }, zoom, pan, screenOf: (x, y) => ({ x: px(x), y: py(y) }), get view() { return { ...view }; },
    start(options) { ({ motion, voice, readings } = options); if (live) return; live = true; dirty = true; resize(); last = performance.now(); pace.next(loop); },
    stop() { live = false; pace.stop(); }, dispose() { live = false; pace.stop(); stop(); watcher.disconnect(); },
  });
}

/** Drag, pinch, wheel and hover, shared by both drawings. */
export function hands(canvas, { pan, zoom, hover }) {
  const stop = new AbortController(), on = { signal: stop.signal }, fingers = new Map(); let pinch = 0, travelled = 0;
  const place = e => { const box = canvas.getBoundingClientRect(); return { x: e.clientX - box.left, y: e.clientY - box.top }; };
  canvas.addEventListener("pointerdown", e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, place(e)); if (fingers.size === 1) travelled = 0; if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); travelled = 99; } }, on);
  canvas.addEventListener("pointermove", e => {
    const now = place(e), was = fingers.get(e.pointerId); if (!was) { if (e.pointerType === "mouse") hover(now); return; } fingers.set(e.pointerId, now);
    if (fingers.size === 2) { const [a, b] = [...fingers.values()], wide = Math.hypot(a.x - b.x, a.y - b.y); if (pinch && wide) zoom(wide / pinch, (a.x + b.x) / 2, (a.y + b.y) / 2); pinch = wide; return; }
    travelled += Math.abs(now.x - was.x) + Math.abs(now.y - was.y); if (travelled < 6) return; hover(null); pan(now.x - was.x, now.y - was.y);
  }, on);
  const lift = e => { const one = fingers.size === 1, at = place(e); if (fingers.delete(e.pointerId) && one && travelled < 6 && e.type === "pointerup") hover(at); };
  canvas.addEventListener("pointerup", lift, on); canvas.addEventListener("pointercancel", lift, on);
  canvas.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !fingers.size) hover(null); }, on);
  canvas.addEventListener("wheel", e => { e.preventDefault(); const at = place(e); zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.003), at.x, at.y); }, { signal: stop.signal, passive: false });
  return () => stop.abort();
}
