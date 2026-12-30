/**
 * WORKOUT-1: the page. A person of light shows the move, the ring on the floor
 * is the time that is left, and she says what comes next. Nothing is kept
 * unless "Write it down" is pressed, which puts it into Keep track.
 */
import { createViewPace } from "./pace.mjs";
import { inLanguage, setWords } from "./language.mjs";
import { blend, drawChair, drawFigure, figureAt, roomOf, roundOf } from "./workout-figure.mjs";
import { KINDS, PARTS, kindById } from "./workout-moves.mjs";
import { MINUTES, jumpFrom, minutesFor, movesIn, placeIn, planFor, usualMinutes, wholeMinutes } from "./workout-plan.mjs";
import { hearWorkout } from "./workout-source.mjs";

const TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t, TURN = .7;
/**
 * @param host.motion() whether pictures may move  @param host.speak(text) her voice  @param host.hush() stops it
 * @param host.tone(name) a soft sound  @param host.ear() whether she hears what is said  @param host.log(minutes) writes it into Keep track, or null where there is none
 */
export function createWorkoutView(root, host) {
  const document = root.ownerDocument, window = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-workout]")].map(node => [node.dataset.workout, node])), c = ui.canvas.getContext("2d");
  let kind = KINDS[0], minutes = usualMinutes(kind.id), parts = [], plan = planFor(kind.id, minutes), run = null, aloud = true, shown = null, picked = false;
  let frame = 0, last = 0, clock = 0, view = null, joints = null, from = null, turned = 9, lock = null;
  const button = (words, act) => { const node = document.createElement("button"); node.type = "button"; node.textContent = words; node.addEventListener("click", act); return node; };

  ui.kinds.replaceChildren(...KINDS.map(each => { const node = button("", () => choose(each.id)), name = document.createElement("b"), about = document.createElement("span"); name.textContent = each.name; about.textContent = each.about; node.append(name, about); node.dataset.kind = each.id; return node; }));
  // "Back" alone is translated as the button that goes back, so these write their own words.
  ui.parts.replaceChildren(...[{ id: "", name: "All", say: "Everything" }, ...PARTS].map(each => { const node = button("", () => { parts = each.id ? [each.id] : []; picked = false; prepare(); show(movesIn(plan)[1]); }), words = inLanguage(each.say ?? each.name); node.translate = false; node.textContent = words === each.say ? each.name : words; node.dataset.part = each.id; return node; }));
  function choose(id, asked = NaN, wanted = parts) { kind = kindById(id); minutes = minutesFor(asked, kind.id); parts = wanted.filter(part => kind.parts[part]); picked = false; prepare(); show(movesIn(plan)[1]); }
  /** The lengths to press. One that was asked for and is not among them takes the place of its neighbor. */
  function choices() { if (MINUTES.includes(minutes)) return MINUTES; const near = Math.min(...MINUTES.map(n => Math.abs(n - minutes))), out = MINUTES.findIndex(n => Math.abs(n - minutes) === near); return MINUTES.with(out, minutes); }
  /** The first page for what is chosen. */
  function prepare() {
    plan = planFor(kind.id, minutes, parts); const moves = movesIn(plan);
    for (const node of ui.kinds.children) node.setAttribute("aria-pressed", String(node.dataset.kind === kind.id));
    for (const node of ui.parts.children) { const { part } = node.dataset; node.hidden = !!part && !kind.parts[part]; node.setAttribute("aria-pressed", String(part ? parts.includes(part) : !parts.length)); }
    ui.minutes.replaceChildren(...choices().map(n => { const node = button(`${n} min`, () => { minutes = n; prepare(); ui.minutes.querySelector("[aria-pressed=true]")?.focus(); }); node.setAttribute("aria-pressed", String(n === minutes)); return node; }));
    ui.moves.replaceChildren(...moves.map(move => { const node = button(move.name, () => { picked = true; show(move); }); node.dataset.move = move.id; return node; }));
    if (!moves.includes(shown)) show(moves[0]); mark();
  }
  function mark() { for (const node of ui.moves.children) node.setAttribute("aria-pressed", String(node.dataset.move === shown?.id)); }
  /** Another move for the person of light, who goes over into it. */
  function show(move) {
    if (move === shown) return; from = joints; turned = 0; clock = 0; shown = move; mark(); setWords(ui.name, move.name); setWords(ui.how, move.how);
    ui.canvas.setAttribute("aria-label", `A figure of light shows the move: ${move.name}`);
  }
  function page(name) { for (const each of ["pick", "go", "end"]) ui[each].hidden = each !== name; ui.told.hidden = name === "end"; root.dataset.at = name; }

  // ---- a workout under way ----
  const say = text => { host.hush(); if (aloud) void host.speak(inLanguage(text)); };
  function begin({ spoken = true } = {}) {
    aloud = spoken; run = { at: 0, done: 0, step: -1, second: -1, other: false, paused: false }; page("go"); voice(); ui.hint.hidden = !host.ear?.();
    ui.steps.replaceChildren(...plan.steps.filter(step => step.go).map(step => { const part = document.createElement("i"); part.style.flexGrow = step.seconds; part.append(document.createElement("b")); return part; }));
    awake(true); follow(); ui.pause.focus({ preventScroll: true });
  }
  function voice() { ui.voice.setAttribute("aria-pressed", String(aloud)); }
  function follow() {
    const place = placeIn(plan, run.at); if (!place) return finish(); const { step, at, left, part, into } = place;
    if (run.step !== at) {
      const lead = run.step === -1; run.step = at; run.second = -1; run.other = false; show(step.move); setWords(ui.when, step.go ? "Now" : at ? "Coming up" : "Get ready"); root.toggleAttribute("data-work", step.go);
      if (step.go) { clock = 0; host.tone("reach"); }
      else { const words = `${inLanguage(step.move.name)}. ${inLanguage(step.move.how)}`; say(lead ? `${inLanguage("Get ready.")} ${words}` : `${inLanguage("Coming up")}: ${words}`); }
    }
    if (step.go && step.move.sides && !run.other && part >= .5) { run.other = true; from = joints; turned = 0; clock = 0; setWords(ui.when, "Other side"); host.tone("place"); say("Other side."); }
    if (run.second !== left) { if (left <= 3 && run.second > left) host.tone("place"); run.second = left; setWords(ui.count, String(left)); }
    const parts = [...ui.steps.children]; for (const [nr, node] of parts.entries()) { const own = plan.steps[nr * 2 + 1], full = nr * 2 + 1 < at ? 1 : nr * 2 + 1 > at ? 0 : into / own.seconds; node.firstChild.style.transform = `scaleX(${full.toFixed(3)})`; }
    const rest = Math.ceil(plan.seconds - run.at); setWords(ui.left, `Time left: ${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, "0")}`);
  }
  function pause(on = !run.paused) { if (!run) return; run.paused = on; setWords(ui.pause, on ? "Go on" : "Pause"); root.toggleAttribute("data-paused", on); if (on) host.hush(); awake(!on); }
  function jump(way) { if (!run) return; host.hush(); run.at = jumpFrom(plan, run.at, way); run.step = -2; if (run.paused) pause(false); follow(); }
  function stop() { if (!run) return; run = null; host.hush(); awake(false); for (const name of ["data-work", "data-paused"]) root.removeAttribute(name); setWords(ui.pause, "Pause"); }
  function leave() { stop(); page("pick"); prepare(); ui.start.focus({ preventScroll: true }); }
  function finish() {
    const { done } = run; stop(); if (done < 30) return leave();
    const whole = wholeMinutes(done); page("end"); setWords(ui.stats, whole === 1 ? "You moved for one minute." : `You moved for ${whole} minutes.`); ui.log.hidden = !host.log; ui.logged.hidden = true; ui.log.dataset.minutes = whole;
    host.tone("answer"); say(`${inLanguage("Well done.")} ${inLanguage(ui.stats.textContent)}`); (host.log ? ui.log : ui.again).focus({ preventScroll: true });
  }
  function awake(on) {
    if (on) void window.navigator.wakeLock?.request("screen").then(got => { if (run && !run.paused && !lock) lock = got; else void got.release(); }, () => {});
    else { void lock?.release(); lock = null; }
  }

  /** What is said aloud while the page is open. False: it was not about the workout. */
  function hear(text) {
    if (!root.open) return false; const order = hearWorkout(text); if (!order) return false;
    if (!run) {
      if (["go", "on"].includes(order) && !ui.pick.hidden) { begin(); return true; }
      if (order === "back" && !ui.end.hidden) { leave(); return true; }
      return false;
    }
    if (order === "pause") pause(true); else if (order === "go" || order === "on" && run.paused) { if (run.paused) pause(false); }
    else if (order === "next" || order === "on") jump(1); else if (order === "back") jump(-1); else if (order === "stop") finish();
    else if (order === "left") { const left = Math.round((plan.seconds - run.at) / 60); say(left < 1 ? "Less than a minute left." : left === 1 ? "About one minute left." : `About ${left} minutes left.`); }
    else say(`${inLanguage(shown.name)}. ${inLanguage(shown.how)}`);
    return true;
  }

  // ---- the picture ----
  const pace = createViewPace();
  function measure() {
    const wide = ui.canvas.clientWidth, tall = ui.canvas.clientHeight, sharp = Math.min(2, window.devicePixelRatio || 1) * pace.sharpness, w = Math.round(wide * sharp), h = Math.round(tall * sharp);
    if (ui.canvas.width !== w || ui.canvas.height !== h) { ui.canvas.width = w; ui.canvas.height = h; } return { wide, tall, sharp };
  }
  /** How large and where, so that all of this move is seen. */
  function place(wide, tall) {
    const room = roomOf(shown), floor = tall * .86, upright = Math.min(floor * .9 / 2.1, wide / 1.7), scale = Math.min(upright * 1.3, floor * .9 / room.top, wide / room.wide);
    return { scale, x: wide / 2 - room.middle * scale, floor };
  }
  function draw() {
    const { wide, tall, sharp } = measure(); if (!wide || !tall || !shown) return;
    const goal = place(wide, tall), still = !host.motion(), t = still ? 1 : Math.min(1, turned / TURN), ease = t * t * (3 - 2 * t);
    view = view && t < 1 ? { scale: mix(view.scale, goal.scale, ease), x: mix(view.x, goal.x, ease), floor: goal.floor } : goal;
    const next = figureAt(shown, clock, { other: !!run?.other, still }); joints = from && t < 1 ? blend(from, next, ease) : next;
    c.setTransform(sharp, 0, 0, sharp, 0, 0); c.clearRect(0, 0, wide, tall);
    // The ring on the floor: what is left of this move, or of the pause.
    const work = root.hasAttribute("data-work"), spot = run && placeIn(plan, run.at), rx = Math.min(wide * .46, goal.scale * .98), ry = Math.min(rx * .16, tall * .1), mid = wide / 2, y = goal.floor + ry * .12;
    const pool = c.createRadialGradient(0, 0, 0, 0, 0, rx); pool.addColorStop(0, "rgb(90 180 255/.34)"); pool.addColorStop(.6, "rgb(70 150 255/.12)"); pool.addColorStop(1, "rgb(70 150 255/0)");
    c.save(); c.translate(mid, y); c.scale(1, ry / rx); c.fillStyle = pool; c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill(); c.restore();
    c.lineCap = "round"; c.lineWidth = Math.max(3, goal.scale * .018); c.strokeStyle = "rgb(150 205 255/.24)"; c.beginPath(); c.ellipse(mid, y, rx, ry, 0, 0, TAU); c.stroke();
    if (spot) { c.strokeStyle = work ? "#f1cc74" : "#8fe0ff"; c.lineWidth *= 1.7; c.beginPath(); c.ellipse(mid, y, rx, ry, 0, Math.PI / 2, Math.PI / 2 + TAU * (1 - spot.part)); c.stroke(); }
    const seen = { ...view, front: !!shown.front }; if (shown.chair) drawChair(c, seen, t); drawFigure(c, joints, seen, { uses: shown.uses, kneel: shown.kneel });
  }
  function loop(now) {
    if (!root.open) return; frame = window.requestAnimationFrame(loop); if (!pace.due(now)) return; const gone = Math.min(1, (now - last) / 1000 || 0); last = now;
    if (!run?.paused) { clock += gone; turned += gone; }
    if (run && !run.paused) { run.at += gone; run.done += gone; follow(); }
    // On the first page each move is shown for a while, until somebody picks one.
    else if (!run && !picked && !ui.pick.hidden && host.motion() && clock > Math.max(4, roundOf(shown) * (shown.alt ? 2 : 1))) { const moves = movesIn(plan); show(moves[(moves.indexOf(shown) + 1) % moves.length]); }
    draw();
  }

  /** @param wish {kind, minutes, parts, look} from parseWorkoutRequest: it starts at once, unless somebody only wants to look. */
  function open(wish = null, { spoken = true } = {}) {
    stop(); if (wish) choose(wish.kind, wish.minutes, wish.parts ?? []); else { picked = false; prepare(); } page("pick");
    if (!root.open) { root.showModal(); from = joints = view = null; ui.start.focus({ preventScroll: true }); } window.cancelAnimationFrame(frame); last = window.performance.now(); frame = window.requestAnimationFrame(loop);
    if (wish && !wish.look) begin({ spoken });
  }
  ui.start.addEventListener("click", () => begin()); ui.pause.addEventListener("click", () => pause()); ui.skip.addEventListener("click", () => jump(1)); ui.back.addEventListener("click", () => jump(-1)); ui.stop.addEventListener("click", leave); ui.again.addEventListener("click", leave);
  ui.voice.addEventListener("click", () => { aloud = !aloud; voice(); if (!aloud) host.hush(); });
  ui.log.addEventListener("click", () => { const kept = host.log(Number(ui.log.dataset.minutes)); setWords(ui.logged, kept ? "Written down in Keep track." : "That could not be written down."); ui.logged.hidden = false; ui.log.hidden = !!kept; ui.again.focus({ preventScroll: true }); });
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("keydown", event => {
    if (!run || event.altKey || event.ctrlKey || event.metaKey) return; const { key } = event;
    if (key === " " && !event.target.closest("button")) pause(); else if (key === "ArrowRight") jump(1); else if (key === "ArrowLeft") jump(-1); else return; event.preventDefault(); event.stopPropagation();
  });
  root.addEventListener("cancel", event => { if (run) { event.preventDefault(); leave(); } });
  root.addEventListener("close", () => { window.cancelAnimationFrame(frame); stop(); host.hush(); });
  // Nobody works out in front of a hidden window, and the screen may go dark again after it.
  document.addEventListener("visibilitychange", () => { if (document.hidden && run && !run.paused) pause(true); });
  prepare();
  return Object.freeze({ open, hear, takesStop: text => !!run && hearWorkout(text) !== null, get chosen() { return { kind: kind.id, minutes, parts }; }, get isOpen() { return root.open; }, get running() { return !!run; }, /** For the proofs: some seconds go by at once. */ pass(seconds) { if (run) { run.at += seconds; run.done += seconds; follow(); } } });
}
