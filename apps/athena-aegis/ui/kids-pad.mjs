/**
 * KIDS-1: the sheet a child writes on. One picture of lines (SVG), so it is
 * sharp at every size. Either a way to follow, or free drawing over a faint
 * picture of the next step.
 */
import { boxOf, createTrace, pointsOf } from "./kids-strokes.mjs";

const SVG = "http://www.w3.org/2000/svg";
const n = value => Math.round(value * 10) / 10;
export const wayOf = points => points.length === 1 ? `M${n(points[0].x)} ${n(points[0].y)}h.01` : `M${points.map(p => `${n(p.x)} ${n(p.y)}`).join("L")}`;
export function node(document, name, attributes = {}, ...inside) {
  const made = document.createElementNS(SVG, name); for (const [key, value] of Object.entries(attributes)) made.setAttribute(key, value); made.append(...inside); return made;
}
/** A small still picture of some strokes; each stroke is a list of points. */
export function sketch(document, lines, { wide = 8, pad = wide, box = null, className = "", fill = "none" } = {}) {
  const { x, y, w, h } = box ?? boxOf(lines, pad);
  return node(document, "svg", { viewBox: `${n(x)} ${n(y)} ${n(w)} ${n(h)}`, class: className, "aria-hidden": "true" }, ...lines.map(points => node(document, "path", { d: wayOf(points), fill, stroke: "currentColor", "stroke-width": wide, "stroke-linecap": "round", "stroke-linejoin": "round" })));
}

/** CLAY-1: a line is a roll of clay. Its shady side lies lowest, then the color, then two lights along its upper edge. [name, part of the width, how far aside, how far down], in parts of the width too. */
const ROLL = [["side", 1, 0, .2], ["ink", 1, 0, 0], ["soft", .6, -.07, -.1], ["shine", .13, -.2, -.24]];
const LOOKS = { side: paint => [`color-mix(in srgb,${paint} 48%,#020a20)`, 1], ink: paint => [paint, 1], soft: () => ["#ffffff", .2], shine: () => ["#ffffff", .75] };
/** @param on.stroke() one stroke is written  @param on.done() the whole letter  @param on.ink() something was drawn */
export function createPad(svg, on) {
  const document = svg.ownerDocument; let mode = "", trace = null, parts = null, ink = [], live = null, wiped = null, paint = "#ffd27a", showing = 0, held = null;
  const make = (name, attributes, ...inside) => node(document, name, attributes, ...inside);
  const stop = () => { cancelAnimationFrame(showing); showing = 0; delete svg.dataset.showing; };
  /** The four paths of one roll. */
  const roll = (wide, color) => ROLL.map(([name, part, x, y]) => { const [stroke, seen] = LOOKS[name](color); return make("path", { class: `kids-roll ${name}`, fill: "none", style: `stroke:${stroke}`, "stroke-opacity": seen, "stroke-width": Math.round(wide * part * 100) / 100, "stroke-linecap": "round", "stroke-linejoin": "round", transform: `translate(${Math.round(wide * x * 100) / 100} ${Math.round(wide * y * 100) / 100})` }); });
  /** Rolls that cross melt together: all sides lie below all colors. */
  const lay = line => line.ways.forEach((way, at) => parts.rolls[at].append(way));
  function sheet(box) { svg.setAttribute("viewBox", `${n(box.x)} ${n(box.y)} ${n(box.w)} ${n(box.h)}`); }
  function refresh() {
    for (const [at, points] of trace.lines.entries()) {
      const gone = at < trace.line ? points.length : at === trace.line ? trace.at + 1 : 0, d = gone > 1 || gone === points.length ? wayOf(points.slice(0, gone)) : "";
      for (const way of parts.ink[at]) way.setAttribute("d", d);
    }
    const { spot } = trace; parts.spot.style.display = parts.way.style.display = spot ? "" : "none"; if (!spot) return;
    const points = trace.lines[trace.line], next = points[Math.min(points.length - 1, trace.at + 5)], turn = Math.atan2(next.y - spot.y, next.x - spot.x) * 180 / Math.PI;
    parts.way.setAttribute("d", points.length > 1 ? wayOf(points.slice(trace.at)) : "");
    parts.spot.setAttribute("transform", `translate(${n(spot.x)} ${n(spot.y)})`); parts.arrow.setAttribute("transform", `rotate(${n(turn)})`); parts.arrow.style.display = points.length > 1 ? "" : "none"; parts.number.textContent = String(trace.line + 1);
  }
  const at = event => { const spot = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse()); return { x: spot.x, y: spot.y }; };
  function went(result) { if (result.moved || result.stroke) refresh(); if (result.stroke) { if (trace.done) { held = null; on.done(); } else on.stroke(); } }
  svg.addEventListener("pointerdown", event => {
    if (event.button > 0 || held !== null || !mode || mode === "still") return; event.preventDefault(); svg.focus({ preventScroll: true });
    if (showing) { stop(); trace.again(); refresh(); }
    held = event.pointerId; try { svg.setPointerCapture(held); } catch { /* a made-up pointer in a test */ }
    if (mode === "trace") return went(trace.to(at(event)));
    const line = live = { points: [at(event)], paint, ways: roll(3.4, paint), write() { const d = wayOf(line.points); for (const way of line.ways) way.setAttribute("d", d); } }; line.write(); lay(line);
  });
  svg.addEventListener("pointermove", event => {
    if (event.pointerId !== held) return; const all = event.getCoalescedEvents?.() ?? [], events = all.length ? all : [event];
    for (const each of events) { if (mode === "trace") { if (!trace.done) went(trace.to(at(each))); } else if (live) live.points.push(at(each)); }
    live?.write();
  });
  const up = event => { if (event.pointerId !== held) return; held = null; trace?.lift(); if (live) { ink.push(live); live = null; on.ink(); } };
  svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", up);
  // Without a finger or a mouse: the right arrow or the space bar go along the way.
  svg.addEventListener("keydown", event => { if (mode !== "trace" || trace.done || ![" ", "ArrowRight", "ArrowDown"].includes(event.key)) return; event.preventDefault(); event.stopPropagation(); if (showing) { stop(); trace.again(); } went({ moved: true, stroke: trace.push(3) }); });

  return {
    get mode() { return mode; }, get done() { return !!trace?.done; }, get inked() { return ink.length; },
    /** A cleared drawing counts too: Undo brings it back (WAY-BACK-1). */
    get undoable() { return ink.length > 0 || !!wiped; },
    set paint(value) { paint = value; },
    stop,
    /** Something to follow. `lines`: the writing lines at the top, the middle and the foot. */
    trace(strokes, { color, lines = false, box = null }) {
      stop(); mode = "trace"; held = null; live = null; trace = createTrace(strokes); const own = box ?? boxOf(trace.lines, 16); sheet(own); svg.style.setProperty("--ink", color);
      const rule = (y, name) => make("path", { d: `M-400 ${y}H600`, class: `kids-rule ${name}` });
      parts = { ink: trace.lines.map(() => roll(13, "var(--ink)")), way: make("path", { class: "kids-way" }), arrow: make("path", { class: "kids-arrow", d: "M11 -5L18 0L11 5" }), number: make("text", { class: "kids-number", "font-size": 10.5, y: 3.6, "text-anchor": "middle" }) };
      parts.spot = make("g", { class: "kids-spot" }, make("circle", { r: 13, class: "kids-pulse" }), make("circle", { r: 8.5 }), parts.arrow, parts.number);
      svg.replaceChildren(...(lines ? [rule(0, "edge"), rule(50, "middle"), rule(100, "edge")] : []), ...["deep", "floor"].flatMap(name => trace.lines.map(points => make("path", { class: `kids-bed ${name}`, d: wayOf(points) }))), ...ROLL.map((_, at) => make("g", {}, ...parts.ink.map(ways => ways[at]))), parts.way, parts.spot); refresh();
    },
    again() { stop(); trace?.again(); if (mode === "trace") refresh(); },
    /** Shows how it is written, then gives the sheet back empty. */
    show(after) {
      if (mode !== "trace") return; stop(); trace.again(); refresh(); svg.dataset.showing = ""; let before = 0, rest = 0, wait = 0;
      const step = now => {
        const past = Math.min(60, now - (before || now)); before = now;
        if (wait > 0) wait -= past; else { rest += past * .034; const go = Math.floor(rest); if (go) { rest -= go; if (trace.push(go)) wait = 380; refresh(); } }
        if (trace.done && wait <= 0) { trace.again(); refresh(); stop(); after?.(); return; } showing = requestAnimationFrame(step);
      };
      wait = 300; showing = requestAnimationFrame(step);
    },
    /** Free drawing. What was drawn stays while the steps go on. `again`: the same picture once more, so Undo still has the last one. */
    draw({ fresh = false, again = false } = {}) {
      if (!fresh && mode === "draw") return; stop(); mode = "draw"; trace = null; held = null; live = null; wiped = again && ink.length ? ink : again ? wiped : null; ink = []; sheet({ x: -14, y: -16, w: 128, h: 126 });
      parts = { before: make("g", { class: "kids-before" }), guide: make("g", { class: "kids-guide" }), rolls: ROLL.map(() => make("g")) }; svg.replaceChildren(parts.before, parts.guide, ...parts.rolls);
    },
    /** @param before strokes of the steps that are done  @param now strokes of this one */
    guide(before, now) { const ways = strokes => strokes.map(stroke => make("path", { d: wayOf(pointsOf(stroke)) })); parts.before.replaceChildren(...ways(before)); parts.guide.replaceChildren(...ways(now)); },
    undo() {
      const last = ink.pop(); if (last) { for (const way of last.ways) way.remove(); return true; }
      if (!wiped) return false; ink = wiped; wiped = null; ink.forEach(lay); return true;
    },
    clear() { if (ink.length) wiped = ink; ink = []; for (const group of parts?.rolls ?? []) group.replaceChildren(); },
    /** A picture that is only looked at. */
    still(box, ...nodes) { stop(); mode = "still"; trace = null; held = null; sheet(box); svg.replaceChildren(...nodes); },
    /** What the child drew, as a picture on the night of the page. */
    picture() {
      const lines = ink.map(({ points }) => points); if (!lines.length) return null; const box = boxOf(lines, 10), scale = 1400 / Math.max(box.w, box.h), canvas = document.createElement("canvas");
      canvas.width = Math.round(box.w * scale); canvas.height = Math.round(box.h * scale); const pen = canvas.getContext("2d"); const night = pen.createRadialGradient(canvas.width / 2, canvas.height * .4, 0, canvas.width / 2, canvas.height * .4, Math.hypot(canvas.width, canvas.height) * .6); night.addColorStop(0, "#1b438c"); night.addColorStop(1, "#071431"); pen.fillStyle = night; pen.fillRect(0, 0, canvas.width, canvas.height);
      pen.setTransform(scale, 0, 0, scale, -box.x * scale, -box.y * scale); pen.lineCap = pen.lineJoin = "round";
      for (const [name, part, x, y] of ROLL) for (const line of ink) { const [stroke, seen] = LOOKS[name](line.paint); pen.save(); pen.translate(3.4 * x, 3.4 * y); pen.globalAlpha = seen; pen.lineWidth = 3.4 * part; pen.strokeStyle = stroke; pen.stroke(new Path2D(wayOf(line.points))); pen.restore(); } return canvas;
    },
  };
}
