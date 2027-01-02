/**
 * CLOCKS-1: what is counting, in a row above the Ask bar: every timer with the
 * time it has left, and the stopwatch. Each has two signs to press, pause and
 * stop. The row is only there while something counts. Logic: clocks.mjs.
 */
import { elapsed, figures, nameOf } from "./clocks.mjs";

const SVG = "http://www.w3.org/2000/svg", SIGNS = { pause: "M8.5 6v12M15.500 6v12", go: "M8.500 5.500 18 12l-9.500 6.500Z", stop: "m7 7 10 10M17 7 7 17", done: "m5 12.500 4.500 4.500L19 7.500" };
function drawing(paths, box = "0 0 24 24") {
  const svg = document.createElementNS(SVG, "svg"); svg.setAttribute("viewBox", box); svg.setAttribute("aria-hidden", "true"); svg.append(...paths); return svg;
}
const shape = (name, given) => { const node = document.createElementNS(SVG, name); for (const [key, value] of Object.entries(given)) node.setAttribute(key, value); return node; };

/**
 * @param {HTMLElement} root the row
 * @param host now(), timers() and held() as reminders, rung() those that have just ended, watch(), and what a press does:
 *   pause(clock), go(clock), stop(clock)
 */
export function createClocks(root, host) {
  const shown = new Map(); let beat = 0;
  function build(key) {
    const node = document.createElement("div"), name = document.createElement("strong"), time = document.createElement("span"), hold = document.createElement("button"), end = document.createElement("button");
    // CLOCK-3D-1: the dial is a picture (release/abilities/pieces.py, `clock_*`), the time on it and the hand are drawn.
    const arc = shape("circle", { cx: 12, cy: 12, r: 4.5, class: "clock-arc", pathLength: 1 }), hand = shape("path", { d: "M12 13.5V4.2", class: "clock-hand" }), dial = document.createElement("span"); dial.className = "clock-dial"; dial.append(drawing([arc, hand, shape("circle", { cx: 12, cy: 12, r: 1.3, class: "clock-pin" })]));
    node.className = "clock"; name.className = "clock-name"; hold.className = end.className = "clock-key"; time.className = "clock-time"; time.setAttribute("role", "timer"); time.translate = false; hold.type = end.type = "button";
    node.append(dial, name, time, hold, end); const all = { node, name, time, hold, end, arc, hand, sign: "" };
    hold.addEventListener("click", () => { const clock = all.clock; host[clock.state === "held" ? "go" : "pause"](clock); draw(); });
    end.addEventListener("click", () => { host.stop(all.clock); draw(); if (!shown.has(key)) (root.querySelector("button") ?? host.home?.())?.focus?.(); });
    shown.set(key, all); return all;
  }
  /** Everything that counts now, the soonest first. */
  function clocks() {
    const now = +host.now(), watch = host.watch();
    return [...host.rung().map(each => ({ ...each, kind: "timer", state: "done", time: "", share: 0 })),
      ...host.timers().map(each => ({ ...each, kind: "timer", state: "runs", time: figures(Date.parse(each.due) - now), share: (Date.parse(each.due) - now) / Math.max(1, Date.parse(each.due) - Date.parse(each.set ?? each.due)) })),
      ...host.held().map(each => ({ ...each, kind: "timer", state: "held", time: figures(each.left), share: each.left / each.total })),
      ...(watch ? [{ id: "watch", kind: "watch", state: watch.from ? "runs" : "held", time: figures(elapsed(watch, now), { up: true }), share: elapsed(watch, now) % 60_000 / 60_000 }] : [])];
  }
  function draw() {
    clearTimeout(beat); const all = clocks(), keys = new Set(all.map(each => each.id));
    for (const [key, { node }] of shown) if (!keys.has(key)) { node.remove(); shown.delete(key); }
    for (const [at, clock] of all.entries()) {
      const got = shown.get(clock.id) ?? build(clock.id), called = nameOf(clock.text), name = called || (clock.kind === "watch" ? "Stopwatch" : "Timer"), own = Boolean(called) && !/^(?:alarm|wake up)$/i.test(called);
      got.clock = clock; if (got.name.textContent !== name) { got.name.textContent = name; got.name.translate = !own; }
      const share = Math.min(1, Math.max(0, clock.share)); got.node.dataset.state = clock.state; got.node.dataset.kind = clock.kind; got.arc.style.strokeDashoffset = String(1 - share); got.hand.style.transform = `rotate(${(share * 360).toFixed(1)}deg)`;
      if (clock.state === "done") { if (got.time.textContent !== "Done") { got.time.translate = true; got.time.textContent = "Done"; } } else if (got.time.textContent !== clock.time) { got.time.translate = false; got.time.textContent = clock.time; }
      if (got.sign !== clock.state) {
        got.sign = clock.state; got.hold.hidden = clock.state === "done";
        const [sign, label] = clock.state === "held" ? ["go", "Go on"] : ["pause", "Pause"]; got.hold.replaceChildren(drawing([shape("path", { d: SIGNS[sign] })])); got.hold.setAttribute("aria-label", label); got.hold.title = label;
        const [last, word] = clock.state === "done" ? ["done", "OK"] : ["stop", clock.kind === "watch" ? "Put the stopwatch away" : "Stop the timer"]; got.end.replaceChildren(drawing([shape("path", { d: SIGNS[last] })])); got.end.setAttribute("aria-label", word); got.end.title = word;
      }
      if (root.children[at] !== got.node) root.insertBefore(got.node, root.children[at] ?? null);
    }
    root.hidden = !all.length;
    // The next change comes with the next full second of the first one that runs.
    if (all.some(each => each.state === "runs") && !document.hidden) beat = setTimeout(draw, 250);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) draw(); });
  return Object.freeze({ draw });
}
