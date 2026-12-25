/**
 * REP-COUNT-1: the page. The camera starts only from a press on "Turn on
 * camera". A person of light stands where the owner stands, the number grows
 * with each repetition and she says it aloud. No picture is kept or sent.
 */
import { createViewPace } from "./pace.mjs";
import { inLanguage, setWords } from "./language.mjs";
import { steady } from "./hand-source.mjs";
import { TROUBLE } from "./room-source.mjs";
import { drawBody, facesMe } from "./reps-body.mjs";
import { MOVES, createCounter, moveById, readBody } from "./reps-count.mjs";
import { drawFigure, figureAt, roomOf } from "./workout-figure.mjs";
import { MOVES as SHOWN } from "./workout-moves.mjs";

const TAU = Math.PI * 2, WIDTH = 480, REST = 33, ALONE = 120_000, HINT = 3500, AGAIN = 9000;
const GOALS = [0, 10, 15, 20, 30], HOLDS = [0, 30, 45, 60, 90];
const LYING = { hip: [-.03, .11], lean: -88, ha: [150, .45], hb: [150, .45], fa: [.46, .05], fb: [.46, .05] };
const SITUP = Object.freeze({ id: "reps-situp", uses: ["core"], poses: [[{ ...LYING, hip: [-.06, .11], lean: -12, nod: 6 }, 1.2, .15], [LYING, 1.2, .25]] });
const ABOUT = Object.freeze({ squat: ["legs", "hips"], chair: ["legs", "hips"], lunge: ["legs", "hips"], pushup: ["arms", "chest"], situp: ["core"], jacks: ["shoulders", "legs"], plank: ["core"] });
const figureOf = move => move.figure ? SHOWN[move.figure] : SITUP;

/**
 * @param host.motion() whether pictures may move  @param host.speak(text) her voice, done when she has said it
 * @param host.hush() stops it  @param host.tone(name) a soft sound  @param host.claimCamera() lets go of the camera elsewhere
 * @param host.log(minutes, words) writes it into Keep track, or null where there is none
 */
export function createRepsView(root, host) {
  const document = root.ownerDocument, window = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-reps]")].map(node => [node.dataset.reps, node])), c = ui.canvas.getContext("2d");
  let move = MOVES[0], goal = 0, aloud = true, run = null, live = 0, frame = 0, clock = 0, last = 0, result = null;
  const pace = createViewPace(), now = () => window.performance.now();
  const say = (text, tone = "") => { setWords(ui.said, text); ui.said.dataset.tone = tone; ui.said.hidden = !text; };
  function page(name) { root.dataset.at = name; for (const each of ["pick", "go", "end"]) ui[each].hidden = each !== name; }

  // ---- the first page ----
  const press = (words, act) => { const node = document.createElement("button"); node.type = "button"; setWords(node, words); node.addEventListener("click", act); return node; };
  ui.moves.replaceChildren(...MOVES.map(each => { const node = press(each.name, () => choose(each.id)); node.dataset.move = each.id; return node; }));
  function goals() {
    setWords(ui.unit, move.hold ? "Hold for this many seconds" : "Count to"); const list = move.hold ? HOLDS : GOALS, all = list.includes(goal) ? list : [...list, goal].sort((a, b) => a - b);
    ui.goals.replaceChildren(...all.map(n => { const node = press(n ? String(n) : "No goal", () => { goal = n; goals(); ui.goals.querySelector("[aria-pressed=true]")?.focus(); }); node.setAttribute("aria-pressed", String(n === goal)); return node; }));
  }
  function choose(id, wanted = 0) {
    if (id !== move.id && moveById(id).hold !== move.hold) goal = 0; move = moveById(id); if (wanted) goal = wanted; clock = 0;
    for (const node of ui.moves.children) node.setAttribute("aria-pressed", String(node.dataset.move === move.id)); goals(); setWords(ui.place, move.place);
    ui.canvas.setAttribute("aria-label", `A figure of light shows the move: ${move.name}`);
  }

  // ---- the camera ----
  function release() {
    live++; const old = run; run = null; if (!old) return; clearTimeout(old.timer); for (const track of old.stream?.getTracks() ?? []) track.stop(); old.worker.terminate(); void old.lock?.release(); ui.video.srcObject = null;
  }
  function stopped(words, tone = "error") { const had = run?.counter.count ?? 0; if (had > 0) finish(); else { release(); host.hush(); page("pick"); root.removeAttribute("data-live"); } say(words, tone); }
  async function begin() {
    if (run) return; release(); host.claimCamera(); const mine = live, worker = new window.Worker("./pose-worker.mjs", { type: "module" });
    run = { worker, stream: null, timer: 0, counter: createCounter(move.id), spots: null, shape: null, front: true, filters: null, met: now(), from: 0, stamp: 0, state: "", since: now(), hinted: -Infinity, talking: false, next: null, second: -1, bar: 0, part: 0, lock: null };
    page("go"); root.removeAttribute("data-live"); setWords(ui.count, "0"); setWords(ui.what, move.name); setWords(ui.of, !goal ? "" : move.hold ? `Your goal: ${goal} seconds` : `Your goal: ${goal}`); setWords(ui.state, "Starting the camera"); say(""); voice(); ui.done.focus({ preventScroll: true });
    const ready = new Promise((done, fail) => { worker.onmessage = ({ data }) => data.ready ? done() : fail(Error(data.failed)); worker.onerror = event => { event.preventDefault?.(); fail(Error("worker")); }; worker.postMessage({ start: true }); }); ready.catch(() => {});
    try {
      if (!window.navigator.mediaDevices?.getUserMedia) throw new window.DOMException("", "NotFoundError");
      const stream = await window.navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
      if (mine !== live) { for (const track of stream.getTracks()) track.stop(); return; }
      run.stream = stream; ui.video.srcObject = stream; for (const track of stream.getVideoTracks()) track.onended = () => { if (mine === live) stopped("The camera was disconnected."); };
      await Promise.all([ready, ui.video.play()]); if (mine !== live) return;
    } catch (error) { if (mine === live) stopped(TROUBLE[error?.name] ?? "Counting does not work on this device."); return; }
    worker.onmessage = ({ data }) => { if (mine === live) heard(data); }; worker.onerror = () => { if (mine === live) stopped("Counting stopped working, so the camera is off."); };
    run.met = run.since = now(); root.dataset.live = ""; void look(mine);
    window.navigator.wakeLock?.request("screen").then(lock => { if (mine === live) run.lock = lock; else void lock.release(); }, () => {});
  }
  /** One small frame to the worker, and the next only once it has answered. */
  async function look(mine) {
    if (mine !== live) return; const { videoWidth: wide, videoHeight: tall } = ui.video; run.asked = now();
    if (!wide) { run.timer = setTimeout(() => void look(mine), 60); return; }
    try {
      const less = WIDTH / Math.max(wide, tall), picture = await window.createImageBitmap(ui.video, { resizeWidth: Math.round(wide * less), resizeHeight: Math.round(tall * less), resizeQuality: "low" });
      if (mine !== live) { picture.close(); return; } run.stamp = Math.max(run.stamp + 1, Math.round(now())); run.worker.postMessage({ frame: picture, at: run.stamp }, [picture]);
    } catch { if (mine === live) run.timer = setTimeout(() => void look(mine), 200); }
  }
  const STATES = { away: "I cannot see you yet", ready: "I see you. Begin when you like.", going: "Counting" };
  function heard({ points, shape, failed, at }) {
    if (failed) return stopped("Counting stopped working, so the camera is off.");
    const time = now(), mine = live;
    if (points) {
      run.met = time; run.filters ??= points.map(() => [steady(1.6, 9), steady(1.6, 9)]); run.spots = points.map((p, i) => ({ x: run.filters[i][0](p.x, at), y: run.filters[i][1](p.y, at), z: p.z })); run.shape = shape; run.front = facesMe(shape, run.front);
    } else if (time - run.met > 400) { run.spots = null; run.filters = null; }
    const got = run.counter.update(points ? readBody(points, shape) : null, at); follow(got, time); if (mine !== live) return;
    if (time - run.met > ALONE) return stopped("I saw nobody for two minutes, so the camera is off.", "note");
    // Slower while nobody is there, so that a phone stays cool.
    run.timer = setTimeout(() => void look(mine), Math.max(0, (time - run.met > 4000 ? 120 : REST) - (time - run.asked)));
  }
  function follow({ count, part, state, event }, time) {
    run.bar = part; if (state !== run.state) { run.state = state; run.since = time; root.dataset.sees = state; setWords(ui.state, STATES[state] ?? move.place); if (state === "ready" && !run.greeted) { run.greeted = true; host.tone("place"); talk("I see you. Begin when you like."); } }
    // Somebody across the room cannot read, so she says what is wrong, though not again and again.
    if (["away", "partly", "place"].includes(state) && time - run.since > HINT && time - run.hinted > AGAIN) { run.hinted = time; talk(state === "away" ? "I cannot see you yet." : move.place); }
    if (event === "short" && move.short) { setWords(ui.state, move.short); if (time - run.hinted > 5000) { run.hinted = time; talk(move.short); } }
    if (move.hold ? count > run.second && count > 0 : event === "rep") {
      run.second = count; run.from ||= time; run.end = time; setWords(ui.count, String(count)); ui.count.animate?.(host.motion() ? [{ transform: "scale(1.12)" }, { transform: "scale(1)" }] : [], { duration: 260, easing: "ease-out" });
      if (state === "going") setWords(ui.state, STATES.going);
      if (goal && count >= goal) return finish(true);
      if (!move.hold) { host.tone("place"); talk(String(count), true); } else if (count % 10 === 0) talk(String(count), true);
    }
  }
  /** Says it now, or when she has finished. Of numbers only the newest is worth saying. */
  function talk(text, number = false) {
    if (!aloud || !run) return; if (run.talking) { run.next = number || !run.next?.number ? { text, number } : run.next; return; }
    const mine = run; mine.talking = true;
    void Promise.resolve(host.speak(number ? text : inLanguage(text))).then(() => { mine.talking = false; const { next } = mine; mine.next = null; if (next && run === mine) talk(next.text, next.number); });
  }
  function voice() { ui.voice.setAttribute("aria-pressed", String(aloud)); }

  function finish(reached = false) {
    const count = run?.counter.count ?? 0, seconds = run?.from ? Math.max(1, (run.end - run.from) / 1000) : 0, moved = move; release(); host.hush(); root.removeAttribute("data-live"); say("");
    if (!count) { page("pick"); ui.start.focus({ preventScroll: true }); return; }
    page("end"); result = { count, minutes: Math.max(1, Math.round((moved.hold ? count : seconds) / 60)), words: moved.hold ? `plank for ${count} seconds` : `${count} ${moved.name.toLowerCase()}` };
    setWords(ui.total, String(count)); setWords(ui.name, moved.hold ? "seconds of plank" : moved.name); setWords(ui.how, reached ? "You reached your goal." : ""); ui.how.hidden = !reached; ui.log.hidden = !host.log; ui.logged.hidden = true;
    host.tone("answer"); if (aloud) void host.speak(`${count}${moved.hold ? ` ${inLanguage("seconds of plank")}` : ""}. ${inLanguage("Well done.")}`); (host.log ? ui.log : ui.again).focus({ preventScroll: true });
  }

  // ---- the picture ----
  function measure() {
    const wide = ui.canvas.clientWidth, tall = ui.canvas.clientHeight, sharp = Math.min(2, window.devicePixelRatio || 1) * pace.sharpness, w = Math.round(wide * sharp), h = Math.round(tall * sharp);
    if (ui.canvas.width !== w || ui.canvas.height !== h) { ui.canvas.width = w; ui.canvas.height = h; } c.setTransform(sharp, 0, 0, sharp, 0, 0); c.clearRect(0, 0, wide, tall); return { wide, tall };
  }
  function ring(mid, y, rx, ry) {
    const pool = c.createRadialGradient(0, 0, 0, 0, 0, rx); pool.addColorStop(0, "rgb(90 180 255/.34)"); pool.addColorStop(.6, "rgb(70 150 255/.12)"); pool.addColorStop(1, "rgb(70 150 255/0)");
    c.save(); c.translate(mid, y); c.scale(1, ry / rx); c.fillStyle = pool; c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill(); c.restore();
    c.lineWidth = 3; c.strokeStyle = "rgb(150 205 255/.24)"; c.beginPath(); c.ellipse(mid, y, rx, ry, 0, 0, TAU); c.stroke();
  }
  /** The move as it is done, on the first page and the last. */
  function example(wide, tall) {
    const shown = figureOf(move), room = roomOf(shown), floor = tall * .84, scale = Math.min(Math.min(floor * .9 / 2.1, wide / 1.7) * 1.25, floor * .9 / room.top, wide / room.wide), rx = Math.min(wide * .46, scale * .98);
    ring(wide / 2, floor + 6, rx, Math.min(rx * .16, tall * .1)); drawFigure(c, figureAt(shown, clock, { still: !host.motion() }), { scale, x: wide / 2 - room.middle * scale, floor, front: !!shown.front }, { uses: shown.uses, kneel: shown.kneel });
  }
  /** Where the picture of the camera lies on the canvas: whole, and turned like in a mirror. */
  function mirror(wide, tall) { const shape = (ui.video.videoWidth || 4) / (ui.video.videoHeight || 3), w = Math.min(wide, tall * shape), h = w / shape, x = (wide - w) / 2, y = (tall - h) / 2; return { x, y, w, h, at: p => ({ x: x + (1 - p.x) * w, y: y + p.y * h, z: p.z }) }; }
  function gauge(box, gone) {
    if (move.hold) return; run.part += (run.bar - run.part) * Math.min(1, gone * 16);
    const x = box.x + box.w - 20, top = box.y + box.h * .2, long = box.h * .6; c.lineCap = "round"; c.lineWidth = 8; c.strokeStyle = "rgb(150 205 255/.24)"; c.beginPath(); c.moveTo(x, top); c.lineTo(x, top + long); c.stroke();
    if (run.part > .01) { c.strokeStyle = run.part > .97 ? "#ffd27a" : "#8fe0ff"; c.beginPath(); c.moveTo(x, top); c.lineTo(x, top + long * run.part); c.stroke(); }
  }
  function draw(gone) {
    const { wide, tall } = measure(); if (!wide || !tall) return; if (root.dataset.at !== "go") return example(wide, tall); if (!run || !root.hasAttribute("data-live")) return;
    const box = mirror(wide, tall); for (const [name, value] of [["left", box.x], ["top", box.y], ["width", box.w], ["height", box.h]]) { const words = `${value.toFixed(1)}px`; if (ui.video.style[name] !== words) ui.video.style[name] = words; }
    if (run.spots) { const spots = run.spots.map(box.at); c.save(); c.beginPath(); c.rect(box.x, box.y, box.w, box.h); c.clip(); drawBody(c, spots, run.shape, run.front, ABOUT[move.id]); c.restore(); }
    gauge(box, gone);
  }
  function loop(at) { if (!root.open) return; frame = window.requestAnimationFrame(loop); if (!pace.due(at)) return; const gone = Math.min(.25, (at - last) / 1000 || 0); last = at; clock += gone; draw(gone); }

  /** @param wish { move, goal } from parseRepsRequest: chosen already, the camera waits for a press */
  function open(wish = null) {
    release(); host.hush(); root.removeAttribute("data-live"); if (wish) goal = 0; choose(wish?.move ?? move.id, wish?.goal ?? 0); page("pick"); say("");
    if (!root.open) root.showModal(); ui.start.focus({ preventScroll: true }); window.cancelAnimationFrame(frame); last = now(); frame = window.requestAnimationFrame(loop);
  }
  const back = () => { page("pick"); say(""); ui.start.focus({ preventScroll: true }); };
  ui.start.addEventListener("click", () => void begin()); ui.done.addEventListener("click", () => finish()); ui.again.addEventListener("click", () => void begin()); ui.other.addEventListener("click", back); ui.close.addEventListener("click", () => root.close());
  ui.voice.addEventListener("click", () => { aloud = !aloud; voice(); if (!aloud) host.hush(); });
  ui.log.addEventListener("click", () => { const kept = result && host.log(result.minutes, result.words); setWords(ui.logged, kept ? "Written down in Keep track." : "That could not be written down."); ui.logged.hidden = false; ui.log.hidden = !!kept; ui.again.focus({ preventScroll: true }); });
  root.addEventListener("cancel", event => { if (run) { event.preventDefault(); finish(); } });
  root.addEventListener("close", () => { window.cancelAnimationFrame(frame); release(); host.hush(); root.removeAttribute("data-live"); });
  document.addEventListener("visibilitychange", () => { if (document.hidden && run) stopped("The camera stopped because the app was hidden.", "note"); });
  window.addEventListener("pagehide", release); choose(move.id); page("pick");
  return Object.freeze({ open, get isOpen() { return root.open; }, get running() { return !!run; } });
}
