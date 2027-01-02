/**
 * WHEEL-1: the page. The names stand along the slices, so the one at the
 * pointer, on the right, can be read straight. The pick is made before the
 * wheel turns (wheel-logic.mjs); the turn only ends there.
 */
import { MOST, createWheel, eased, entriesOf, sliceAt, turnTo } from "./wheel-logic.mjs";
import { READY, hearWheel, stoppedAt } from "./wheel-source.mjs";

const SVG = "http://www.w3.org/2000/svg", RIM = 200, LAST = 4_800;
// How far a peg pushes the pointer, in degrees, and how soon it is back.
const FLICK = 15, BACK = 130;
const spot = (degrees, far) => { const a = degrees * Math.PI / 180; return `${(Math.cos(a) * far).toFixed(2)} ${(Math.sin(a) * far).toFixed(2)}`; };

/**
 * @param host.wheel from createWheel()  @param host.motion() whether things may move  @param host.tone(name) a soft sound
 * @param host.translate(text)  @param host.listed(names) "Anna and Ben"  @param host.speak(text) says it where the owner talks with her
 */
/** A name of several words on two lines that are as alike in length as they can be. Null for one word. */
export function inTwo(name) {
  const words = name.trim().split(/\s+/); if (words.length < 2) return null;
  const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  return cuts.reduce((a, b) => Math.max(b[0].length, b[1].length) < Math.max(a[0].length, a[1].length) ? b : a);
}

export function createWheelView(root, host) {
  const document = root.ownerDocument, window = document.defaultView, wheel = host.wheel ?? createWheel(), words = host.translate ?? (text => text), listed = host.listed ?? (names => names.join(", "));
  const ui = Object.fromEntries([...root.querySelectorAll("[data-wh]")].map(node => [node.dataset.wh, node])), make = (name, about = {}) => { const node = document.createElementNS(SVG, name); for (const [key, value] of Object.entries(about)) node.setAttribute(key, value); return node; };
  /** One slice, for the wheel and for the small ones on the ready wheels. */
  const wedge = (at, count, far) => { const wide = 360 / count; return `M0 0L${spot(at * wide, far)}A${far} ${far} 0 ${wide > 180 ? 1 : 0} 1 ${spot((at + 1) * wide, far)}Z`; };
  // The last slice stands beside the first, so with one left over it gets a shade of its own.
  const shade = (at, count) => count % 3 === 1 && at === count - 1 && at ? 3 : at % 3;
  // `shown` is what the slices say. The one just picked stays on until the next spin.
  let shown = [], angle = 0, turning = null, frame = 0, flicked = -BACK, picked = -1, told = null, stops = [];

  // With nothing left to spin, the slices are faint: everybody who was taken off, or the names the field gives as an example.
  const faint = () => wheel.items.length ? wheel.items : ui.field.placeholder.split("\n");
  function face() {
    const none = !shown.length, names = none ? faint() : shown, count = names.length, wide = 360 / count, size = Math.max(7, Math.min(23, wide * Math.PI / 180 * 118 * .6));
    ui.face.replaceChildren(); ui.pegs.replaceChildren(); root.toggleAttribute("data-none", none);
    for (const [at, name] of names.entries()) {
      const slice = make("g", { class: none ? "wh-empty" : "wh-slice", "data-shade": shade(at, count) }), label = make("text", { x: RIM - 24, y: 0, "text-anchor": "end", "dominant-baseline": "central", transform: `rotate(${(at + .5) * wide})` });
      slice.append(count === 1 ? make("circle", { r: RIM }) : make("path", { d: wedge(at, count, RIM) }));
      // A long name gets smaller first, and only then loses its end.
      let text = name, fits = Math.min(size, 136 / (Math.max(3, [...name].length) * .56)); if (fits < Math.min(size, 13)) { fits = Math.min(size, 13); text = `${[...name].slice(0, Math.floor(136 / fits / .56) - 1).join("").trim()}…`; }
      // Two words stand over each other where that makes them clearly larger and the piece is wide enough.
      const halves = count <= 10 && fits < 19 ? inTwo(name) : null, larger = halves && Math.min(size * .9, 136 / (Math.max(...halves.map(half => [...half].length)) * .56));
      const cut = (words, px) => { const room = Math.floor(136 / px / .56), all = [...words]; return all.length > room ? `${all.slice(0, room - 1).join("").trim()}…` : words; };
      if (larger > fits * 1.15 || halves && text !== name) { fits = Math.max(larger, fits); label.replaceChildren(...halves.map((half, i) => { const line = make("tspan", { x: RIM - 24, dy: i ? "1.05em" : "-.52em" }); line.textContent = cut(half, fits) + (i ? "" : " "); return line; })); }
      else label.textContent = text;
      label.style.fontSize = `${fits.toFixed(1)}px`; slice.append(label); if (at === picked) slice.dataset.picked = ""; ui.face.append(slice);
      if (count > 1) { const [cx, cy] = spot(at * wide, RIM + 9).split(" "); ui.pegs.append(make("circle", { cx, cy, r: Math.min(5, wide * .75) })); }
    }
  }
  const place = () => { ui.face.style.transform = ui.pegs.style.transform = `rotate(${angle}deg)`; };
  const point = degrees => { ui.pointer.style.transform = degrees ? `rotate(${degrees.toFixed(2)}deg)` : ""; };
  const say = (text = "", winner = false) => { ui.said.textContent = text; ui.said.translate = !winner; ui.said.toggleAttribute("data-winner", winner); };
  function side() {
    const { items, gone, left } = wheel, busy = !!turning; ui.gone.hidden = !gone.length; ui.order.replaceChildren(...gone.map(name => { const row = document.createElement("li"); row.textContent = name; return row; }));
    ui.take.setAttribute("aria-checked", String(wheel.taking)); ui.ideas.hidden = items.length > 0; ui.take.hidden = !items.length; ui.mix.hidden = !items.length; ui.mix.disabled = busy || items.length < 2; ui.clear.hidden = !items.length; ui.clear.disabled = busy; ui.before.hidden = !wheel.hasBefore; ui.before.disabled = ui.back.disabled = busy;
    const all = !busy && items.length > 0 && !left.length; ui.spin.textContent = all ? "Put them all back" : busy ? "Spinning…" : picked >= 0 ? "Spin again" : "Spin"; ui.spin.disabled = busy || !all && (gone.length ? !left.length : left.length < 2);
    ui.field.readOnly = busy; root.toggleAttribute("data-turning", busy);
  }
  /** The slices as the wheel is now, with the pointer in the middle of the first one. */
  function fresh() { stop(); shown = wheel.left; picked = -1; angle = -180 / (shown.length || faint().length); face(); place(); side(); }
  function write() { ui.field.value = wheel.items.join("\n"); }
  function hint() { say(wheel.items.length > 1 ? "" : wheel.items.length ? "One more, and it can spin." : "Write names or choices, or take a ready wheel."); }

  function stop() { window.cancelAnimationFrame(frame); turning = null; point(0); }
  function spin() {
    if (turning) return; if (wheel.items.length && !wheel.left.length) return back(); if (wheel.left.length < (wheel.gone.length ? 1 : 2)) return hint();
    if (picked >= 0 || shown.length !== wheel.left.length) { shown = wheel.left; picked = -1; face(); }
    const drawn = wheel.draw(), from = angle % 360, to = turnTo(from, drawn.at, shown.length, drawn.spot); host.quiet?.(); say(); root.scrollTo?.({ top: 0, behavior: "instant" });
    if (!host.motion()) { angle = to; place(); turning = { drawn }; return land(); }
    turning = { drawn, from, to, at: sliceAt(from, shown.length), began: 0 }; side(); frame = window.requestAnimationFrame(turn);
  }
  function turn(time) {
    if (!turning) return; turning.began ||= time; const gone = (time - turning.began) / LAST; angle = turning.from + (turning.to - turning.from) * eased(gone); place();
    const at = sliceAt(angle, shown.length); if (at !== turning.at) { turning.at = at; flicked = time; host.tone?.("tick"); }
    point(-FLICK * Math.max(0, 1 - (time - flicked) / BACK));
    if (gone < 1) frame = window.requestAnimationFrame(turn); else land();
  }
  function land() {
    const { drawn } = turning; turning = null; point(0); picked = drawn.at; wheel.stopped(drawn.name); ui.face.children[picked]?.setAttribute("data-picked", ""); say(drawn.name, true); side(); host.tone?.("answer");
    stops.push(drawn.name); told?.(stoppedAt(stops.slice(-20), listed)); void host.speak?.(`${drawn.name}!`);
  }
  function back() { wheel.back(); say(); fresh(); }
  const ready = name => READY[name].map(words);
  /** Other entries on the wheel, however they came there. */
  function put(items) { const fits = wheel.put(items); write(); fresh(); if (items.length > fits) full(); else hint(); }
  const full = () => say(`Up to ${MOST} choices fit on the wheel.`);

  ui.spin.addEventListener("click", () => { spin(); if (ui.spin.disabled) root.querySelector("h2").focus({ preventScroll: true }); });
  ui.stage.addEventListener("click", () => { if (!ui.spin.disabled) spin(); });
  ui.field.addEventListener("input", () => { const items = entriesOf(ui.field.value), fits = wheel.edit(items); fresh(); if (items.length > fits) full(); else hint(); });
  ui.take.addEventListener("click", () => { wheel.taking = !wheel.taking; if (turning) side(); else if (picked >= 0 && wheel.taking) { wheel.stopped(shown[picked]); side(); } else if (shown.length !== wheel.left.length) { say(); fresh(); } else side(); });
  ui.mix.addEventListener("click", () => { wheel.mix(); write(); say(); fresh(); });
  ui.clear.addEventListener("click", () => { put([]); ui.field.focus({ preventScroll: true }); });
  ui.before.addEventListener("click", () => { wheel.swap(); write(); fresh(); hint(); ui.spin.focus({ preventScroll: true }); });
  ui.back.addEventListener("click", () => { back(); ui.spin.focus({ preventScroll: true }); });
  for (const idea of root.querySelectorAll("[data-wh-ready]")) {
    const count = READY[idea.dataset.whReady].length, small = make("svg", { viewBox: "-22 -22 44 44", "aria-hidden": "true" });
    small.append(...Array.from({ length: count }, (_, at) => make("path", { class: "wh-mini", "data-shade": shade(at, count), d: wedge(at, count, 20) })), make("circle", { class: "wh-mini-rim", r: 20 }), make("circle", { class: "wh-mini-hub", r: 3.4 })); idea.prepend(small);
    idea.addEventListener("click", () => { put(ready(idea.dataset.whReady)); ui.spin.focus({ preventScroll: true }); });
  }
  ui.close.addEventListener("click", () => root.close()); root.addEventListener("close", () => { if (turning) { stop(); side(); } told = null; });

  /** What was asked for, with the page open. */
  function carry(wish) {
    if (wish.items || wish.ready) put(wish.items ?? ready(wish.ready));
    if (wish.add) { const all = [...wheel.items, ...wish.add], fits = wheel.edit(all); write(); fresh(); if (all.length > fits) full(); else hint(); }
    if (wish.back) back();
    if (wish.out) { const at = wheel.items.findIndex(item => item.toLowerCase() === wish.out.toLowerCase()); if (at < 0) say(`“${wish.out}” is not on the wheel.`); else { wheel.edit(wheel.items.filter((_, nr) => nr !== at)); write(); fresh(); hint(); } }
    if (wish.limits) return full(); if (wish.spin) spin();
  }
  return {
    get isOpen() { return root.open; },
    forget() { wheel.forget(); write(); fresh(); say(); },
    /** @param wish from parseWheelRequest  @param heard(text) is told where it stopped, for the chat */
    open(wish = {}, { heard = null } = {}) {
      stop(); stops = []; if (!root.open) root.showModal(); root.scrollTop = 0; write(); say(); fresh(); hint(); ui.spin.disabled ? root.querySelector("h2").focus({ preventScroll: true }) : ui.spin.focus({ preventScroll: true }); told = heard; carry(wish);
    },
    /** UNDO-1: these entries again. */
    set(items) { stop(); if (!root.open) root.showModal(); wheel.edit(items); write(); say(); fresh(); hint(); },
    /** Words spoken while the page is open. @returns whether they were for the wheel */
    hear(text) { if (!root.open) return false; const wish = hearWheel(text); if (!wish) return false; if (!turning) carry(wish); return true; },
  };
}
