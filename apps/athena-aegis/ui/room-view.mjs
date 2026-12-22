/**
 * AR-1: "In your room". The camera picture with Athena standing in it. The
 * camera starts only from the owner's press on "Turn on camera", and stops
 * when this view closes, when another view opens or when the app is hidden.
 * Pictures from the camera are used for one frame and dropped, unless the
 * owner presses "Take picture" and saves one.
 */
import { steady } from "./hand-source.mjs";
import { CORE_LOOKS, blendLook } from "./olympus-state.mjs";
import { SIZES, TROUBLE, roomAnswer, sizeById } from "./room-source.mjs";
import { createTracker, createTurns, floorAt, lensOf, levelTurn, project, pyramid, turnOf } from "./room-track.mjs";
import { toneOf } from "./athena-head.mjs";
import { STATUE, createStatue, gestureOf, headPose, statuePose } from "./statue.mjs";

const SMALL = 320;        // long side of the picture the tracker reads
const LATE = 60;          // milliseconds from the moment a frame is taken to when it can be drawn, where the device does not say
const GATHER = 1.7;       // seconds for her stars to form her
const STAND = STATUE.feet - 0.028;   // her soles once the lens and the relief have had their say, on the painting
const NO_SENSOR = { down: 14, eye: 1.05 };

export function createRoom(root, host) {
  const document = root.ownerDocument, window = document.defaultView, ui = Object.fromEntries(["ask", "video", "glow", "her", "status", "caption", "sizes", "talk", "shot", "start", "words", "close"].map(name => [name, root.querySelector(`[data-room="${name}"]`)]));
  const pen = ui.glow.getContext("2d"), reader = document.createElement("canvas"), read = reader.getContext("2d", { willReadFrequently: true });
  let size = SIZES[0], run = null, turn = 0, statue = null, making = null, look = CORE_LOOKS.standby;

  ui.sizes.replaceChildren(...SIZES.map(s => { const node = document.createElement("button"); node.type = "button"; node.textContent = s.name; node.dataset.id = s.id; node.addEventListener("click", () => resize(s.id)); return node; }));
  const say = words => { if (ui.status.textContent !== words) ui.status.textContent = words; }, hint = () => `Point at the ${size.spot} and tap where she should stand.`;
  function mark() { for (const node of ui.sizes.children) node.setAttribute("aria-pressed", String(node.dataset.id === size.id)); root.dataset.stage = run?.live ? run.spot ? "here" : "place" : "ask"; ui.shot.disabled = !run?.spot; }
  function resize(id) { size = sizeById(id); if (run) { run.spot = null; run.form = 0; run.tracker = null; run.grow = 1; if (run.live) say(hint()); } mark(); }

  // --- Camera and motion sensor.
  function stop(note = "") {
    turn++; const old = run; run = null; if (old) { window.cancelAnimationFrame(old.frame); window.removeEventListener("deviceorientation", old.sense); for (const track of old.stream?.getTracks() ?? []) track.stop(); ui.video.srcObject = null; }
    pen.clearRect(0, 0, ui.glow.width, ui.glow.height); ui.her.hidden = true; ui.caption.textContent = ""; say(""); ui.start.disabled = false; ui.words.textContent = note; mark();
  }
  async function start() {
    stop(); const mine = ++turn; ui.start.disabled = true; ui.words.textContent = "Starting the camera…"; host.claimCamera();
    const turns = createTurns(), mineRun = run = { live: false, turns, stream: null, frame: 0, spot: null, form: 0, grow: 1, tracker: null, sound: 0, met: 0, facing: null, fresh: true, taken: 0, smooth: [0, 1, 2].map(() => steady(1.6, 5)), pose: null, words: "", until: 0, noted: 0, face: headPose({}), arms: [0, 0], tone: 0,
      sense: e => { if (e.beta !== null && e.gamma !== null) turns.add(turnOf(e.alpha, e.beta, e.gamma, window.screen.orientation?.angle ?? 0), e.timeStamp || window.performance.now()); } };
    window.addEventListener("deviceorientation", mineRun.sense);
    try {
      if (!window.navigator.mediaDevices?.getUserMedia) throw new DOMException("", "NotFoundError");
      const stream = await window.navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
      if (mine !== turn) { for (const track of stream.getTracks()) track.stop(); return; }
      mineRun.stream = stream; ui.video.srcObject = stream; for (const track of stream.getVideoTracks()) track.onended = () => { if (mine === turn) stop("The camera was disconnected."); };
      await ui.video.play(); making ??= createStatue(ui.her, host.painting, host.phone ? { stars: 18000, detail: 0.6, strands: 1500 } : {}); statue = await making; if (mine !== turn) return;
      if (!statue || statue.lost) { making = null; stop("This device could not draw her here."); return; }
    } catch (error) { if (mine === turn) stop(TROUBLE[error?.name] ?? "The camera could not start on this device."); return; }
    mineRun.live = true; mineRun.met = window.performance.now(); say(hint()); mark(); ui.words.textContent = "";
    if (ui.video.requestVideoFrameCallback) { const next = (now, about) => { if (mine !== turn) return; mineRun.fresh = true; mineRun.taken = about.captureTime ?? now - LATE; ui.video.requestVideoFrameCallback(next); }; ui.video.requestVideoFrameCallback(next); } else mineRun.every = true;
    mineRun.frame = window.requestAnimationFrame(step);
  }

  /** The picture fills the screen, so its edges are cut off evenly. */
  function lenses() { const { videoWidth: w, videoHeight: h } = ui.video, wide = root.clientWidth, tall = root.clientHeight; if (!w || !h || !wide) return null; const by = Math.max(wide / w, tall / h); return { w, h, wide, tall, by, screen: { width: wide, height: tall, focal: lensOf(w, h).focal * by } }; }
  function track(now) {
    const view = lenses(); if (!view) return; const { w, h } = view, k = SMALL / Math.max(w, h), a = Math.round(w * k / 4) * 4, b = Math.round(h * k / 4) * 4, when = run.taken || now - LATE, sensed = run.turns.at(when), turnNow = sensed ?? levelTurn(size.id === "small" ? 32 : NO_SENSOR.down);
    if (!run.tracker || run.tracker.width !== a || run.tracker.height !== b) { run.tracker = Object.assign(Object.create(null), { width: a, height: b, eyes: createTracker(lensOf(a, b), { height: sensed || size.id === "small" ? size.eye : NO_SENSOR.eye, reach: size.id === "small" ? 0.8 : 2.2 }) }); if (run.spot) { run.spot = null; run.form = 0; say(hint()); mark(); } run.smooth = [0, 1, 2].map(() => steady(1.6, 5)); }
    if (reader.width !== a || reader.height !== b) { reader.width = a; reader.height = b; }
    let at = run.tracker.eyes.at;
    // Without the sensor the camera is taken to stand still, as a PC's does.
    if (sensed) { read.drawImage(ui.video, 0, 0, a, b); const { data } = read.getImageData(0, 0, a, b), grey = new Float32Array(a * b); for (let i = 0, j = 0; i < grey.length; i++, j += 4) grey[i] = data[j] * 0.3 + data[j + 1] * 0.59 + data[j + 2] * 0.11; at = run.tracker.eyes.see(pyramid(grey, a, b), turnNow, { speed: run.turns.speed(when), near: run.spot }).at; }
    run.pose = { turn: turnNow, at: at.map((n, i) => run.smooth[i](n, now)) };
  }

  // --- Drawing.
  const ring = (lens, middle, r) => { const points = []; for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, p = project(lens, run.pose, [middle[0] + Math.cos(a) * r, 0, middle[2] + Math.sin(a) * r]); if (!p) return null; points.push(p); } return points; };
  function trace(points) { pen.beginPath(); points.forEach((p, i) => i ? pen.lineTo(p.x, p.y) : pen.moveTo(p.x, p.y)); pen.closePath(); }
  function draw(now, passed) {
    const view = lenses(); if (!view || !run.pose) return; const { wide, tall, screen } = view, seconds = now / 1000, moving = host.motion(), mood = host.mood();
    look = blendLook(look, CORE_LOOKS[mood.state] ?? CORE_LOOKS.standby, 1 - Math.exp(-passed * 5)); const heard = look.voice ? host.soundLevel() : 0; run.sound += (heard - run.sound) * (1 - Math.exp(-passed * 1000 / (heard > run.sound ? 40 : 160)));
    if (ui.glow.width !== wide || ui.glow.height !== tall) { ui.glow.width = wide; ui.glow.height = tall; } pen.clearRect(0, 0, wide, tall); const colour = look.color.map(n => Math.round(n * 255)).join(","), span = size.tall * run.grow;
    if (!run.spot) {
      const aim = floorAt(screen, run.pose, wide / 2, tall * 0.62, size.id === "small" ? 2 : 6); ui.her.hidden = true; if (now > run.noted) say(aim ? hint() : `Point the camera down at the ${size.spot}.`); if (!aim) return;
      for (const [r, a] of [[0.22, 0.9], [0.13, 0.5]]) { const line = ring(screen, aim, r * span * (moving ? 1 + 0.04 * Math.sin(seconds * 3) : 1)); if (line) { trace(line); pen.lineWidth = 2.5; pen.strokeStyle = `rgba(${colour},${a})`; pen.shadowColor = `rgb(${colour})`; pen.shadowBlur = 14; pen.stroke(); pen.shadowBlur = 0; } } return;
    }
    run.form = moving ? Math.min(1, run.form + passed / GATHER) : 1; const wake = run.form, energy = 0.22 + look.level + run.sound * look.voice;
    // The room dims a little, so light shows against a white wall.
    { const shade = pen.createRadialGradient(wide / 2, tall / 2, 0, wide / 2, tall / 2, Math.hypot(wide, tall) / 2); shade.addColorStop(0, `rgba(4,12,24,${0.3 * wake})`); shade.addColorStop(1, `rgba(4,12,24,${0.42 * wake})`); pen.fillStyle = shade; pen.fillRect(0, 0, wide, tall); }
    for (let i = 12; i > 0; i--) { const r = 0.035 * i, a = 0.02 + 0.0012 * (12 - i); const pool = ring(screen, run.spot, r * span * (1 + run.sound * 0.35)); if (pool) { trace(pool); pen.fillStyle = `rgba(${colour},${a * wake * (1 + energy)})`; pen.fill(); if (i === 8) { pen.lineWidth = 1.5; pen.strokeStyle = `rgba(${colour},${0.45 * wake})`; pen.stroke(); } } }
    const foot = project(screen, run.pose, run.spot), above = project(screen, run.pose, [run.spot[0], span * 0.5, run.spot[2]]); if (!foot || !above) { ui.her.hidden = true; return; }
    // She always faces the owner, turning a moment after they move.
    const { at } = run.pose, bearing = Math.atan2(at[0] - run.spot[0], at[2] - run.spot[2]); run.facing ??= bearing; let away = bearing - run.facing; away = Math.atan2(Math.sin(away), Math.cos(away)); run.facing += away * (1 - Math.exp(-passed * 2.2));
    const lean = Math.atan2(above.x - foot.x, foot.y - above.y), whole = span * screen.focal / above.far / (STAND - STATUE.crown), far = Math.hypot(at[0] - run.spot[0], at[2] - run.spot[2]) || 0.1, up = Math.max(-1, Math.min(1, (at[1] - span * 0.9) / far * 1.4));
    const roomy = wake < 1, w = roomy ? wide : Math.min(wide * 1.5, Math.ceil(whole * 1.02 / 64) * 64), h = roomy ? tall : Math.min(tall * 1.5, Math.ceil(whole * 1.14 / 64) * 64), below = roomy ? tall - foot.y : Math.min(h * 0.5, whole * 0.07), left = roomy ? 0 : foot.x - w / 2, top = roomy ? 0 : foot.y - (h - below);
    ui.her.hidden = false; Object.assign(ui.her.style, { width: `${w}px`, height: `${h}px`, left: `${left}px`, top: `${top}px`, transformOrigin: `${foot.x - left}px ${foot.y - top}px`, transform: `rotate(${lean.toFixed(4)}rad)` }); run.box = { w, h, left, top, foot, lean };
    const middle = { x: foot.x - left, y: foot.y - top - whole * (STAND - 0.5) }, speaking = mood.state === "speaking", stand = statuePose({ seconds: moving ? seconds : 0, turn: Math.max(-1, Math.min(1, away)) * 0.5, lift: 0.1 * up });
    // Her eyes find the owner first, then her head; her hands follow her voice.
    const { face, arms } = run, next = headPose({ seconds: moving ? seconds : 0, toward: { x: 0, y: up }, listening: mood.state === "listening", thinking: mood.state === "thinking" }), slow = 1 - Math.exp(-passed / 0.33), quick = 1 - Math.exp(-passed / 0.09), lifted = gestureOf({ seconds, voice: speaking ? run.sound : 0, state: mood.state });
    for (const key of ["yaw", "pitch", "roll"]) face[key] += (next[key] - face[key]) * slow;
    for (const axis of ["x", "y"]) face.gaze[axis] += (next.gaze[axis] - face.gaze[axis]) * quick;
    face.lids = mood.state === "error" ? 0 : next.lids; run.tone += (toneOf(host.saying()) - run.tone) * slow; for (const side of [0, 1]) arms[side] += (lifted[side] - arms[side]) * (1 - Math.exp(-passed / 0.52));
    statue.hear(run.sound, passed); statue.draw({ width: w, height: h, middle, tall: whole, star: { x: middle.x, y: middle.y - whole * (0.5 - STATUE.heart[1]) }, pose: stand, light: { x: -0.5, y: 0.6 }, seconds, look, energy, fade: [1.2, 1.3], form: wake,
      face, arms, tone: run.tone, state: mood.state, voice: speaking ? run.sound : 0, sharpness: host.phone ? 0.8 : 1, glowing: true });
    const words = mood.state === "aegis" || mood.state === "error" ? `${mood.label}. Close this view to see it.` : host.saying() || (mood.state === "standby" ? "" : mood.label); if (words) { run.words = words; run.until = now + 2500; } const shown = now < run.until ? run.words : ""; if (ui.caption.textContent !== shown) ui.caption.textContent = shown;
  }
  function step(now) {
    if (!run?.live) return; run.frame = window.requestAnimationFrame(step); if ([...document.querySelectorAll("dialog.pulse[open],dialog.world[open]")].some(view => view !== root)) { root.close(); return; }
    if (!(run.fresh || run.every && now - run.met > 30 || now - run.met > 60)) return; const passed = Math.min(0.2, (now - run.met) / 1000); run.met = now; if (run.fresh || run.every || !run.pose) { run.fresh = false; track(now); } draw(now, passed);
    const label = host.talking() ? "Stop listening" : "Talk"; if (ui.talk.textContent !== label) { ui.talk.textContent = label; ui.talk.setAttribute("aria-pressed", String(host.talking())); }
  }

  /** Stand on the floor under a point of the screen. */
  function place(x, y) {
    const view = lenses(); if (!view || !run?.pose) return; const spot = floorAt(view.screen, run.pose, x, y, size.id === "small" ? 2.5 : 7); if (!spot) { say(`Tap the ${size.spot}, a little lower.`); return; }
    const first = !run.spot; run.spot = spot; run.facing = null; if (first) run.form = 0; say(first ? "Tilt up to see her face. Tap another spot to move her." : ""); mark(); const mine = turn; void host.wait(6000).then(() => { if (mine === turn && run?.spot) say(""); });
  }
  const fingers = new Map(); let spread = 0, moved = 0; const apart = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  ui.glow.addEventListener("pointerdown", e => { ui.glow.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 1) moved = 0; else { spread = apart(); moved = 99; } });
  ui.glow.addEventListener("pointermove", e => { const was = fingers.get(e.pointerId); if (!was) return; moved += Math.hypot(e.clientX - was.x, e.clientY - was.y); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 2 && run) { const next = apart(); if (spread && next) grow(next / spread); spread = next; } });
  for (const name of ["pointerup", "pointercancel"]) ui.glow.addEventListener(name, e => { const one = fingers.size === 1; if (!fingers.delete(e.pointerId)) return; if (one && moved < 12 && name === "pointerup") place(e.clientX, e.clientY); });
  const grow = by => { if (run) run.grow = Math.max(0.4, Math.min(1.8, run.grow * by)); }; ui.glow.addEventListener("wheel", e => { e.preventDefault(); grow(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.002)); }, { passive: false });

  /** One picture of what is on the screen, without the buttons. */
  async function shoot() {
    const view = lenses(); if (!run?.spot || !view) return; const { w, h, wide, tall, by } = view, k = Math.min(2.5, Math.max(1, 1 / by)), sheet = document.createElement("canvas"); sheet.width = Math.round(wide * k); sheet.height = Math.round(tall * k); const p = sheet.getContext("2d"); draw(window.performance.now(), 0.001);
    p.scale(k, k); p.drawImage(ui.video, (wide - w * by) / 2, (tall - h * by) / 2, w * by, h * by); p.drawImage(ui.glow, 0, 0, wide, tall); if (!ui.her.hidden) { const { box } = run; p.translate(box.foot.x, box.foot.y); p.rotate(box.lean); p.drawImage(ui.her, box.left - box.foot.x, box.top - box.foot.y, box.w, box.h); }
    root.classList.remove("flash"); void root.offsetWidth; root.classList.add("flash"); const mine = turn, data = await new Promise(done => sheet.toBlob(done, "image/png")), when = new Date(), two = n => String(n).padStart(2, "0"); let note; ui.shot.disabled = true;
    try { const saved = await host.save(`Athena ${when.getFullYear()}-${two(when.getMonth() + 1)}-${two(when.getDate())} ${two(when.getHours())}.${two(when.getMinutes())}.${two(when.getSeconds())}.png`, new Uint8Array(await data.arrayBuffer())); note = saved ? `Saved ${saved}.` : "The picture was not saved."; } catch (error) { note = `The picture could not be saved. ${String(error?.message ?? error)}`; }
    if (mine === turn) { say(note); mark(); }
  }

  ui.start.addEventListener("click", () => void start()); ui.shot.addEventListener("click", () => void shoot()); ui.talk.addEventListener("click", () => { const trouble = host.talk(); if (trouble) { if (run) run.noted = window.performance.now() + 5000; say(trouble); } }); ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { stop(); fingers.clear(); }); document.addEventListener("visibilitychange", () => { if (document.hidden && run) stop("The camera stopped because the app was hidden."); });
  /** Opens on the question. Returns the words that stay in the conversation. */
  function open(request = {}) { if (request.size) resize(request.size); if (!root.open) root.showModal(); if (!run) stop(); return roomAnswer({ size: size.id }); }
  mark(); return Object.freeze({ open, close: () => root.close(), get isOpen() { return root.open; }, get state() { return run ? { live: run.live, spot: run.spot, at: run.pose?.at, marks: run.tracker?.eyes.marks ?? 0, form: run.form, box: run.box } : null; } });
}
