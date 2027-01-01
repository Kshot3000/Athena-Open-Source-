/**
 * HANDS-1: the camera, the lights that follow each hand, and the badge that
 * shows the camera is on. The camera starts only from the owner's press on
 * "Turn on camera" and stops when they say so, when the app is hidden, or
 * after two minutes with no hand in view.
 */
import { setWords } from "./language.mjs";
import { BONES, createHandTracker } from "./hand-source.mjs";
import { createHandDriver, pickOnPage, sendToPage } from "./hand-driver.mjs";

const ALONE = 120_000, WIDTH = 448, GHOST = 280;
const WORDS = Object.freeze({ starting: "Starting the camera", none: "Hold up a hand", aim: "Pinch to grab", ready: "Pinch to open", hold: "Move, or let go",
  turn: "Turning", zoom: "Zooming" });
const TROUBLE = Object.freeze({
  NotAllowedError: "The camera was not allowed. You can allow it in your system's privacy settings.",
  NotFoundError: "No camera was found on this device.",
  NotReadableError: "Another app is using the camera. Close it and try again.",
});

export function createHands({ badge, confirm, button }, host) {
  const document = badge.ownerDocument, window = document.defaultView, home = badge.parentElement;
  const part = name => badge.querySelector(`[data-hands="${name}"]`), words = part("words"), small = part("picture"), beam = part("beam");
  const ghosts = [...badge.querySelectorAll("[data-hands=ghost]")];
  let run = null, turn = 0;
  const say = text => setWords(words, text);

  // An open view covers the page and makes the rest of it inert, so the badge
  // moves into the view on top. The top layer keeps it above the drawing.
  let open = [];
  function place() {
    const now = [...document.querySelectorAll("dialog:modal")];
    open = [...open.filter(view => now.includes(view)), ...now.filter(view => !open.includes(view))];
    const parent = open.at(-1) ?? home;
    if (badge.parentElement !== parent) { run?.driver.drop(); parent.append(badge); }
    badge.dataset.over = open.length ? "view" : "home";
    if (run && !badge.matches(":popover-open")) badge.showPopover();
  }
  new window.MutationObserver(() => { if (run) place(); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });

  function stop(note = "") {
    turn++;
    if (!run) return;
    const old = run; run = null;
    old.driver.reset(); window.cancelAnimationFrame(old.frame); clearTimeout(old.timer);
    for (const track of old.stream?.getTracks() ?? []) track.stop();
    old.video.srcObject = null; old.worker.terminate();
    if (badge.matches(":popover-open")) badge.hidePopover();
    badge.hidden = true; home.append(badge);
    button.setAttribute("aria-pressed", "false"); host.changed?.(false);
    if (note) host.info(note);
  }

  async function start() {
    stop();
    const mine = ++turn, video = document.createElement("video"), worker = new window.Worker("./hand-worker.mjs", { type: "module" });
    video.muted = true; video.playsInline = true;
    run = { video, worker, stream: null, frame: 0, timer: 0, busy: false, met: window.performance.now(), stamp: 0, tracker: createHandTracker(),
      driver: createHandDriver({ size: () => ({ width: window.innerWidth, height: window.innerHeight }),
        pick: (x, y) => pickOnPage(document, x, y), send: (kind, target, detail) => sendToPage(document, kind, target, detail) }) };
    badge.hidden = false; badge.dataset.doing = "starting"; say(WORDS.starting); for (const ghost of ghosts) ghost.hidden = true; beam.hidden = true;
    clear(small); button.setAttribute("aria-pressed", "true"); place();
    const ready = new Promise((done, fail) => {
      worker.onmessage = ({ data }) => data.ready ? done() : fail(new Error(data.failed));
      worker.onerror = event => { event.preventDefault?.(); fail(new Error("worker")); };
      worker.postMessage({ start: true });
    });
    ready.catch(() => {});
    try {
      if (!window.navigator.mediaDevices?.getUserMedia) throw new DOMException("", "NotFoundError");
      const stream = await window.navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 }, facingMode: "user" } });
      if (mine !== turn) { for (const track of stream.getTracks()) track.stop(); return; }
      run.stream = stream; video.srcObject = stream;
      for (const track of stream.getVideoTracks()) track.onended = () => { if (mine === turn) stop("The camera was disconnected, so hand control is off."); };
      await Promise.all([ready, video.play()]);
      if (mine !== turn) return;
    } catch (error) {
      if (mine === turn) stop(TROUBLE[error?.name] ?? "Hand control could not start on this device.");
      return;
    }
    worker.onmessage = ({ data }) => { if (mine === turn) heard(data); };
    worker.onerror = () => { if (mine === turn) stop("Hand tracking stopped working, so the camera is off."); };
    run.met = window.performance.now(); host.changed?.(true);
    void look(mine); run.frame = window.requestAnimationFrame(draw);
  }

  /** One small frame to the worker, and the next only once it has answered. */
  async function look(mine) {
    if (mine !== turn) return;
    const { video, worker } = run;
    run.asked = window.performance.now();
    if (!video.videoWidth) { run.timer = setTimeout(() => void look(mine), 60); return; }
    try {
      const frame = await window.createImageBitmap(video, { resizeWidth: WIDTH, resizeHeight: Math.round(WIDTH * video.videoHeight / video.videoWidth), resizeQuality: "low" });
      if (mine !== turn) { frame.close(); return; }
      run.stamp = Math.max(run.stamp + 1, Math.round(window.performance.now()));
      worker.postMessage({ frame, at: run.stamp }, [frame]);
    } catch { run.timer = setTimeout(() => void look(mine), 200); }
  }
  function heard({ hands, failed }) {
    if (failed) { stop("Hand tracking stopped working, so the camera is off."); return; }
    const now = window.performance.now();
    run.seen = run.tracker.update(hands, now); run.driver.update(run.seen);
    if (run.seen.length) run.met = now;
    else if (now - run.met > ALONE) { stop("No hand in view for two minutes, so the camera is off."); return; }
    drawSmall();
    // Thirty looks a second while a hand is up, ten while nobody is there.
    run.timer = setTimeout(() => void look(turn), Math.max(0, (now - run.met > 5000 ? 100 : 33) - (now - run.asked)));
  }

  function clear(canvas) { canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height); }
  function skeleton(c, at, unit, color) {
    c.lineCap = "round"; c.strokeStyle = color; c.globalAlpha = .28; c.lineWidth = unit * 3.4;
    const bones = () => { c.beginPath(); for (const [a, b] of BONES) { c.moveTo(at[a].x, at[a].y); c.lineTo(at[b].x, at[b].y); } c.stroke(); };
    bones(); c.globalAlpha = .9; c.lineWidth = unit * .8; bones();
    c.globalAlpha = 1; c.fillStyle = "#f4fbff";
    for (const [i, p] of at.entries()) { c.beginPath(); c.arc(p.x, p.y, unit * (i % 4 === 0 && i ? 1.9 : 1.15), 0, 7); c.fill(); }
  }
  const tint = hold => hold ? "#f0cf8a" : "#62e5ff";
  /** The badge shows what is seen: the hands only, never the picture. */
  function drawSmall() {
    clear(small); const c = small.getContext("2d");
    for (const hand of run.seen) skeleton(c, hand.points.map(p => ({ x: (1 - p.x) * small.width, y: p.y * small.height })), 2, tint(hand.hold));
  }
  function draw(now) {
    if (!run) return;
    run.frame = window.requestAnimationFrame(draw);
    const shape = run.video.videoWidth / run.video.videoHeight || 4 / 3, { lights, doing } = run.driver.frame(now);
    if (!run) return; // a pick can close the view, or stop the camera
    badge.dataset.doing = doing; say(WORDS[doing]);
    ghosts.forEach((ghost, i) => {
      const light = lights[i]; ghost.hidden = !light; if (!light) return;
      ghost.style.transform = `translate3d(${(light.x - GHOST / 2).toFixed(1)}px,${(light.y - GHOST / 2).toFixed(1)}px,0)`; ghost.dataset.hold = String(light.hold);
      const canvas = ghost.firstElementChild, scale = Math.min(window.devicePixelRatio || 1, 2), side = GHOST * scale;
      if (canvas.width !== side) canvas.width = canvas.height = side;
      const p = light.points, flat = p.map(({ x, y }) => ({ x: -x * shape, y })), mid = [5, 9, 13, 17].reduce((s, k) => ({ x: s.x + flat[k].x / 4, y: s.y + flat[k].y / 4 }), { x: 0, y: 0 });
      const tall = Math.max(Math.hypot(flat[0].x - flat[9].x, flat[0].y - flat[9].y), Math.hypot(flat[5].x - flat[17].x, flat[5].y - flat[17].y) * 1.15, .02), unit = (window.innerWidth > 820 ? 62 : 42) * scale / tall;
      clear(canvas); skeleton(canvas.getContext("2d"), flat.map(q => ({ x: side / 2 + (q.x - mid.x) * unit, y: side / 2 + (q.y - mid.y) * unit })), 2.2 * scale, tint(light.hold));
    });
    const [a, b] = lights; beam.hidden = doing !== "zoom" || !b;
    if (!beam.hidden) beam.style.transform = `translate3d(${a.x}px,${a.y}px,0) rotate(${Math.atan2(b.y - a.y, b.x - a.x)}rad) scaleX(${Math.hypot(b.x - a.x, b.y - a.y) / 100})`;
  }

  function ask() { if (run) return; if (!confirm.open) { confirm.showModal(); confirm.scrollTop = 0; } }
  button.addEventListener("click", () => { host.closeMenu(); if (run) stop("Hand control is off. The camera is off."); else ask(); });
  part("stop").addEventListener("click", () => stop("Hand control is off. The camera is off."));
  confirm.querySelector("[data-hands=cancel]").addEventListener("click", () => confirm.close());
  confirm.querySelector("[data-hands=start]").addEventListener("click", () => { if (!confirm.open) return; confirm.close(); void start(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop("The camera turned off because Athena was hidden."); });
  window.addEventListener("pagehide", () => stop());
  return Object.freeze({ ask, stop, get on() { return !!run; } });
}
