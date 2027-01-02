/**
 * WORKOUT-1: the page. A person of light shows the move, the ring on the floor
 * is the time that is left, and she says what comes next. Nothing is kept
 * unless "Write it down" is pressed, which puts it into Keep track; only where
 * somebody is in a workout waits for two hours, should the phone close the app.
 */
import { createViewPace } from "./pace.mjs";
import { inLanguage, setWords } from "./language.mjs";
import { restAthlete } from "./athlete.mjs";
import { FLAT, LOW, blend, drawChair, drawFigure, drawPodium, drawSoon, figureAt, movePicture, roomOf, roundOf } from "./workout-figure.mjs";
import { KINDS, MOVES, PARTS, kindById } from "./workout-moves.mjs";
import { MINUTES, jumpFrom, keptRun, minutesFor, movesIn, placeIn, planFor, usualMinutes, wholeMinutes } from "./workout-plan.mjs";
import { hearWorkout } from "./workout-source.mjs";
import { callOf, leavesOut, outWords, usesOf } from "./workout-real.mjs";

/** The move that stands for a kind on its card. */
const FACES = { strong: "jacks", gentle: "march", chair: "reach", stretch: "sidebend" };
const mix = (a, b, t) => a + (b - a) * t, TURN = .7;
/**
 * @param host.motion() whether pictures may move  @param host.speak(text) her voice  @param host.hush() stops it
 * @param host.tone(name) a soft sound  @param host.ear() whether she hears what is said  @param host.log(minutes) writes it into Keep track, or null where there is none
 * @param host.work the workout under way, kept while it runs (kept-work.mjs)
 */
export function createWorkoutView(root, host) {
  const document = root.ownerDocument, window = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-workout]")].map(node => [node.dataset.workout, node])), c = ui.canvas.getContext("2d");
  let kind = KINDS[0], minutes = usualMinutes(kind.id), parts = [], without = [], done = null, plan = planFor(kind.id, minutes), run = null, aloud = true, shown = null, picked = false;
  let last = 0, clock = 0, view = null, joints = null, from = null, posed = null, before = null, turned = 9, lock = null;
  const button = (words, act) => { const node = document.createElement("button"); node.type = "button"; node.textContent = words; node.addEventListener("click", act); return node; };

  const soon = drawSoon(window), pictures = new Map(), picture = move => pictures.get(move) ?? pictures.set(move, movePicture(document, move, 52, soon)).get(move);
  ui.kinds.replaceChildren(...KINDS.map(each => { const node = button("", () => { without = []; choose(each.id); }), name = document.createElement("b"), about = document.createElement("span"); name.textContent = each.name; about.textContent = each.about; node.append(name, about, movePicture(document, MOVES[FACES[each.id]], 72, soon)); node.dataset.kind = each.id; return node; }));
  // "Back" alone is translated as the button that goes back, so these write their own words.
  ui.parts.replaceChildren(...[{ id: "", name: "All", say: "Everything" }, ...PARTS].map(each => { const node = button("", () => { parts = each.id ? [each.id] : []; picked = false; prepare(); show(movesIn(plan)[1]); }), words = inLanguage(each.say ?? each.name); node.translate = false; node.textContent = words === each.say ? each.name : words; node.dataset.part = each.id; return node; }));
  function choose(id, asked = NaN, wanted = parts, left = without) { without = left; kind = kindById(id); minutes = minutesFor(asked, kind.id); parts = wanted.filter(part => kind.parts[part]); picked = false; prepare(); show(movesIn(plan)[1]); }
  /** The lengths to press. One that was asked for and is not among them takes the place of its neighbor. */
  function choices() { if (MINUTES.includes(minutes)) return MINUTES; const near = Math.min(...MINUTES.map(n => Math.abs(n - minutes))), out = MINUTES.findIndex(n => Math.abs(n - minutes) === near); return MINUTES.with(out, minutes); }
  /** The first page for what is chosen. */
  function prepare() {
    plan = planFor(kind.id, minutes, parts, without); const moves = movesIn(plan);
    for (const node of ui.kinds.children) node.setAttribute("aria-pressed", String(node.dataset.kind === kind.id));
    for (const node of ui.parts.children) { const { part } = node.dataset; node.hidden = !!part && !kind.parts[part]; node.setAttribute("aria-pressed", String(part ? parts.includes(part) : !parts.length)); }
    ui.minutes.replaceChildren(...choices().map(n => { const node = button(`${n} min`, () => { minutes = n; prepare(); ui.minutes.querySelector("[aria-pressed=true]")?.focus(); }); node.setAttribute("aria-pressed", String(n === minutes)); return node; }));
    ui.moves.replaceChildren(...moves.map(move => { const node = button("", () => { picked = true; show(move); }); node.append(picture(move)); node.setAttribute("aria-label", move.name); node.title = move.name; node.dataset.move = move.id; return node; }));
    if (!moves.includes(shown)) show(moves[0]); mark();
  }
  function mark() { for (const node of ui.moves.children) node.setAttribute("aria-pressed", String(node.dataset.move === shown?.id)); }
  /** Another move for the person of light, who goes over into it. */
  function show(move) {
    if (move === shown) return; from = joints; before = posed; turned = 0; clock = 0; shown = move; mark(); setWords(ui.name, move.name); setWords(ui.how, move.how);
    ui.canvas.setAttribute("aria-label", `An athlete of marble shows the move: ${move.name}`);
  }
  function page(name) { for (const each of ["pick", "go", "end"]) ui[each].hidden = each !== name; ui.told.hidden = name === "end"; root.dataset.at = name; }

  // ---- a workout under way ----
  const say = text => { host.hush(); if (aloud) void host.speak(inLanguage(text)); };
  function begin({ spoken = true, from = null } = {}) {
    aloud = spoken; run = { at: from?.at ?? 0, done: from?.done ?? 0, step: -1, second: -1, other: false, paused: false }; page("go"); voice(); ui.hint.hidden = !host.ear?.();
    ui.steps.replaceChildren(...plan.steps.filter(step => step.go).map(step => { const part = document.createElement("i"); part.style.flexGrow = step.seconds; part.append(document.createElement("b")); return part; }));
    // What was begun before the app was closed waits for its person, without a word.
    if (from) { aloud = false; run.paused = true; follow(); aloud = spoken; pause(true); } else { awake(true); follow(); }
    ui.pause.focus({ preventScroll: true });
  }
  const keepIt = () => host.work?.changed(() => run && { when: Date.now(), kind: kind.id, minutes, parts, ...(without.length && { without }), at: run.at, done: run.done, aloud });
  const chime = name => { if (!run?.paused) host.tone(name); };
  function voice() { ui.voice.setAttribute("aria-pressed", String(aloud)); }
  function follow() {
    const place = placeIn(plan, run.at); if (!place) return finish(); const { step, at, left, part, into } = place;
    if (run.step !== at) {
      const lead = run.step === -1; run.step = at; keepIt(); run.second = -1; run.other = false; show(step.move); setWords(ui.when, step.go ? "Now" : at ? "Coming up" : "Get ready"); root.toggleAttribute("data-work", step.go);
      if (step.go) { clock = 0; chime("reach"); }
      else { const words = `${inLanguage(step.move.name)}. ${inLanguage(step.move.how)}`; say(lead ? `${inLanguage("Get ready.")} ${words}` : `${inLanguage("Coming up")}: ${words}`); }
    }
    if (step.go && step.move.sides && !run.other && part >= .5) { run.other = true; from = joints; before = posed; turned = 0; clock = 0; setWords(ui.when, "Other side"); chime("place"); say("Other side."); }
    if (run.second !== left) { if (left <= 3 && run.second > left) chime("place"); run.second = left; setWords(ui.count, String(left)); }
    const parts = [...ui.steps.children]; for (const [nr, node] of parts.entries()) { const own = plan.steps[nr * 2 + 1], full = nr * 2 + 1 < at ? 1 : nr * 2 + 1 > at ? 0 : into / own.seconds; node.firstChild.style.transform = `scaleX(${full.toFixed(3)})`; }
    const rest = Math.ceil(plan.seconds - run.at); setWords(ui.left, `Time left: ${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, "0")}`);
  }
  function pause(on = !run.paused) { if (!run) return; run.paused = on; setWords(ui.pause, on ? "Go on" : "Pause"); root.toggleAttribute("data-paused", on); if (on) host.hush(); awake(!on); keepIt(); }
  function jump(way) { if (!run) return; host.hush(); run.at = jumpFrom(plan, run.at, way); run.step = -2; if (run.paused) pause(false); follow(); }
  function stop() { if (!run) return; if (run.done >= 30) done = { minutes: wholeMinutes(run.done), at: Date.now(), logged: false }; run = null; host.work?.forget(); host.hush(); awake(false); for (const name of ["data-work", "data-paused"]) root.removeAttribute(name); setWords(ui.pause, "Pause"); }
  function leave() { stop(); page("pick"); prepare(); ui.start.focus({ preventScroll: true }); }
  function finish() {
    const moved = run.done; stop(); if (moved < 30) return leave();
    const whole = wholeMinutes(moved); page("end"); setWords(ui.stats, whole === 1 ? "You moved for one minute." : `You moved for ${whole} minutes.`); ui.log.hidden = !host.log; ui.logged.hidden = true;
    host.tone("answer"); say(`${inLanguage("Well done.")} ${inLanguage(ui.stats.textContent)}`); (host.log ? ui.log : ui.again).focus({ preventScroll: true });
  }
  function awake(on) {
    if (on) void window.navigator.wakeLock?.request("screen").then(got => { if (run && !run.paused && !lock) lock = got; else void got.release(); }, () => {});
    else { void lock?.release(); lock = null; }
  }

  /** Writes the last one down, once. False: it could not be written. */
  function log() { if (!done || !host.log) return false; if (!done.logged) done.logged = !!host.log(done.minutes); return done.logged; }
  /* asked in English only */
  /** WORKOUT-TALK-1: moves somebody can't do. The time stays as it is, others take their places. */
  function leaveOut({ without: ids, names }) {
    const all = [...new Set([...without, ...ids])], next = planFor(kind.id, minutes, parts, all), stuck = next.steps.some(step => ids.includes(step.move.id)); if (stuck) { say("Without these nothing is left. Say “skip” when one comes."); return; }
    without = all; plan = next; const now = placeIn(plan, run.at); if (!now) return finish(); if (now.step.move !== shown) { if (now.step.go) run.at = now.step.from; run.step = -2; follow(); }
    say(`I leave out ${outWords(names)}. ${now.step.go ? "Now" : "Coming up"}: ${shown.name}. ${shown.how}`);
  }
  const more = {
    hurt() { pause(true); say("Stop this move. I paused. If it hurts a lot or does not stop, let a doctor look at it. Say “skip” for the next move, or “stop” to end."); },
    then() { const next = plan.steps.find(step => step.go && step.from > run.at); say(next ? next.move === shown && !placeIn(plan, run.at).step.go ? `${shown.name}. ${shown.how}` : `After this: ${next.move.name}.` : "This is the last one."); },
    many() { const left = plan.steps.filter(step => step.go && step.from + step.seconds > run.at).length; say(left === 1 ? "This is the last one." : `${left} moves, with this one.`); },
    over() { run.at = 0; run.step = -1; if (run.paused) pause(false); follow(); },
    quiet() { aloud = false; voice(); host.hush(); }, aloud() { aloud = true; voice(); say(`${shown.name}. ${shown.how}`); },
    trains() { const name = callOf(shown.id); say(`${name.charAt(0).toUpperCase()}${name.slice(1)}: for ${usesOf(shown.uses)}.`); },
    slow() { say("Go at your own pace, smaller and slower is fine. Say “skip” for the next move, or “pause” to rest."); },
  };
  /* for every language */

  /** What is said aloud while the page is open. False: it was not about the workout. */
  function hear(text) {
    if (!root.open) return false; const out = run && leavesOut(text); if (out) { leaveOut(out); return true; } const order = hearWorkout(text); if (!order) return false;
    if (!run) {
      if (["go", "on"].includes(order) && !ui.pick.hidden) { begin(); return true; }
      if (order === "back" && !ui.end.hidden) { leave(); return true; }
      return false;
    }
    // Her careful answers come first, and the clock waits for them.
    if (order === "alarm") { pause(true); return false; }
    if (more[order]) more[order](); else if (order === "pause") pause(true); else if (order === "go" || order === "on" && run.paused) { if (run.paused) pause(false); }
    else if (order === "next" || order === "on") jump(1); else if (order === "back") jump(-1); else if (order === "stop") finish();
    else if (order === "left") { const left = Math.round((plan.seconds - run.at) / 60); say(left < 1 ? "Less than a minute left." : left === 1 ? "About one minute left." : `About ${left} minutes left.`); }
    else say(`${inLanguage(shown.name)}. ${inLanguage(shown.how)}`);
    return true;
  }

  // ---- the picture ----
  const pace = createViewPace(undefined, { watched: true });
  function measure() {
    const wide = ui.canvas.clientWidth, tall = ui.canvas.clientHeight, sharp = Math.min(2, window.devicePixelRatio || 1) * pace.sharpness, w = Math.round(wide * sharp), h = Math.round(tall * sharp);
    if (ui.canvas.width !== w || ui.canvas.height !== h) { ui.canvas.width = w; ui.canvas.height = h; } return { wide, tall, sharp };
  }
  /** How large and where, so that all of this move is seen. */
  function place(wide, tall) {
    const room = roomOf(shown), floor = tall * .8, upright = Math.min(floor * .9 / 2.1, wide / 1.7), scale = Math.min(upright * 1.3, floor * .86 / room.top, wide / room.wide);
    return { scale, x: wide / 2 - room.middle * scale, floor };
  }
  function draw() {
    const { wide, tall, sharp } = measure(); if (!wide || !tall || !shown) return;
    const goal = place(wide, tall), still = !host.motion(), t = still ? 1 : Math.min(1, turned / TURN), ease = t * t * (3 - 2 * t);
    view = view && t < 1 ? { scale: mix(view.scale, goal.scale, ease), x: mix(view.x, goal.x, ease), floor: goal.floor } : goal;
    const next = figureAt(shown, clock, { other: !!run?.other, still }); joints = from && t < 1 ? blend(from, next, ease) : next;
    c.setTransform(sharp, 0, 0, sharp, 0, 0); c.clearRect(0, 0, wide, tall);
    // The ring in the stone: what is left of this move, or of the pause.
    const work = root.hasAttribute("data-work"), spot = run && placeIn(plan, run.at), rx = Math.min(wide * .45, goal.scale * .9, (tall - goal.floor) / LOW * .97);
    drawPodium(c, wide / 2, goal.floor + rx * FLAT * .12, rx, spot ? { part: 1 - spot.part, tone: work ? "#ffd35c" : "#8fe0ff" } : null);
    const seen = { ...view, front: !!shown.front }; if (shown.chair) drawChair(c, seen, t); drawFigure(c, joints, seen, { uses: shown.uses, kneel: shown.kneel, next, before: before && t < 1 ? { ...before, t: ease } : null }); posed = { joints: next, front: !!shown.front, kneel: shown.kneel };
  }
  function loop(now) {
    if (!root.open) return; pace.next(loop); if (!pace.due(now)) return; const gone = Math.min(1, (now - last) / 1000 || 0); last = now;
    if (!run?.paused) { clock += gone; turned += gone; }
    if (run && !run.paused) { run.at += gone; run.done += gone; follow(); }
    // On the first page each move is shown for a while, until somebody picks one.
    else if (!run && !picked && !ui.pick.hidden && host.motion() && clock > Math.max(4, roundOf(shown) * (shown.alt ? 2 : 1))) { const moves = movesIn(plan); show(moves[(moves.indexOf(shown) + 1) % moves.length]); }
    draw();
  }

  /** @param wish {kind, minutes, parts, without, move, look} from parseWorkoutRequest: it starts at once, unless somebody only wants to look. */
  function open(wish = null, { spoken = true } = {}) {
    stop(); if (wish) choose(wish.kind, wish.minutes, wish.parts ?? [], wish.without ?? []); else { picked = false; prepare(); } page("pick"); if (wish?.move) { picked = true; show(MOVES[wish.move]); }
    if (!root.open) { root.showModal(); from = joints = view = posed = before = null; ui.start.focus({ preventScroll: true }); } pace.stop(); last = window.performance.now(); pace.next(loop);
    if (wish && !wish.look) begin({ spoken }); else if (!wish) { const there = host.work?.read(), was = keptRun(there); if (was) { choose(was.kind, was.minutes, was.parts, was.without ?? []); begin({ spoken: was.aloud, from: was }); } else if (there) host.work.forget(); }
  }
  ui.start.addEventListener("click", () => begin()); ui.pause.addEventListener("click", () => pause()); ui.skip.addEventListener("click", () => jump(1)); ui.back.addEventListener("click", () => jump(-1)); ui.stop.addEventListener("click", leave); ui.again.addEventListener("click", leave);
  ui.voice.addEventListener("click", () => { aloud = !aloud; voice(); if (!aloud) host.hush(); });
  ui.log.addEventListener("click", () => { const kept = log(); setWords(ui.logged, kept ? "Written down in Keep track." : "That could not be written down."); ui.logged.hidden = false; ui.log.hidden = !!kept; ui.again.focus({ preventScroll: true }); });
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("keydown", event => {
    if (!run || event.altKey || event.ctrlKey || event.metaKey) return; const { key } = event;
    if (key === " " && !event.target.closest("button")) pause(); else if (key === "ArrowRight") jump(1); else if (key === "ArrowLeft") jump(-1); else return; event.preventDefault(); event.stopPropagation();
  });
  root.addEventListener("cancel", event => { if (run) { event.preventDefault(); leave(); } });
  root.addEventListener("close", () => { pace.stop(); stop(); host.hush(); restAthlete(); });
  // Nobody works out in front of a hidden window, and the screen may go dark again after it.
  document.addEventListener("visibilitychange", () => { if (document.hidden && run) { if (!run.paused) pause(true); host.work?.save(); } });
  return Object.freeze({ open, hear, log, takesStop: text => !!run && hearWorkout(text) !== null, get chosen() { return { kind: kind.id, minutes, parts, without }; }, /** The last one that was done: { minutes, at, logged }, or null. */ get done() { return done; }, get isOpen() { return root.open; }, get running() { return !!run; }, /** Seconds until the end. */ get left() { return run ? Math.max(0, plan.seconds - run.at) : 0; }, /** For the proofs: some seconds go by at once. */ pass(seconds) { if (run) { run.at += seconds; run.done += seconds; follow(); } } });
}
