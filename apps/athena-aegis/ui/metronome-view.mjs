/**
 * METRONOME-1: the page. A rod of light swings over Olympus, one end of its way
 * on every beat. The clicks are given to the sound card a moment ahead, and the
 * picture follows the sound, never the other way round.
 */
import { createViewPace } from "./pace.mjs";
import { setWords } from "./language.mjs";
import { FASTEST, MOST_BEATS, SLOWEST, accentsFor, createBeat, createTaps, held, speedName } from "./metronome-beat.mjs";
import { SOUNDS, clickSound, strengthOf } from "./metronome-sound.mjs";
import { hearMetronome, parseMetronomeRequest } from "./metronome-source.mjs";

const AHEAD = .2, AHEAD_HIDDEN = 2.5, LOOK = 40, REACH = 33 * Math.PI / 180, CLIMB = { by: 5, bars: 4 }, KINDS = ["Silent", "Plain", "Strong"];
/**
 * @param host.motion() whether pictures may move  @param host.quiet() stops her voice
 * @param host.behind() whether the beat goes on while the window is away
 */
export function createMetronomeView(root, host) {
  const document = root.ownerDocument, window = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-met]")].map(node => [node.dataset.met, node])), c = ui.canvas.getContext("2d"), pace = createViewPace(), taps = createTaps();
  const plan = { bpm: 100, accents: accentsFor(4), parts: 1, climb: null }, beat = createBeat(plan, () => show());
  let sound = SOUNDS[0].id, goal = 140, speaker = null, buffers = new Map(), running = false, turn = 0, timer = 0, frame = 0, last = 0, lock = null, queue = [], now = null, nodes = new Set(), angle = 0, flash = 0, told = "";
  const button = (words, act) => { const node = document.createElement("button"); node.type = "button"; node.textContent = words; node.addEventListener("click", act); return node; };

  // ---- what is shown ----
  ui.parts.replaceChildren(...[1, 2, 3, 4].map(parts => button(String(parts), () => { plan.parts = parts; show(); })));
  ui.sounds.replaceChildren(...SOUNDS.map(({ id, name }) => { const node = button(name, () => { sound = id; show(); if (!running) sample(); }); node.dataset.sound = id; return node; }));
  function show() {
    setWords(ui.speed, String(plan.bpm)); setWords(ui.name, speedName(plan.bpm)); ui.slide.value = String(plan.bpm); ui.slide.style.setProperty("--full", `${(plan.bpm - SLOWEST) / (FASTEST - SLOWEST) * 100}%`);
    ui.less.disabled = plan.bpm <= SLOWEST; ui.more.disabled = plan.bpm >= FASTEST;
    setWords(ui.beats, String(plan.accents.length)); ui.fewer.disabled = plan.accents.length <= 1; ui.further.disabled = plan.accents.length >= MOST_BEATS;
    for (const [nr, node] of [...ui.parts.children].entries()) node.setAttribute("aria-pressed", String(nr + 1 === plan.parts));
    for (const node of ui.sounds.children) node.setAttribute("aria-pressed", String(node.dataset.sound === sound));
    ui.climb.setAttribute("aria-pressed", String(!!plan.climb)); ui.goal.hidden = !plan.climb; setWords(ui.goalsaid, `${CLIMB.by} faster every ${CLIMB.bars} bars, up to ${goal}`); ui.goalless.disabled = goal - 5 <= plan.bpm; ui.goalmore.disabled = goal >= FASTEST;
    if (ui.lights.children.length !== plan.accents.length) ui.lights.replaceChildren(...plan.accents.map((_, nr) => button("", () => { plan.accents[nr] = (plan.accents[nr] + 2) % 3; show(); })));
    for (const [nr, node] of [...ui.lights.children].entries()) { node.dataset.kind = String(plan.accents[nr]); node.setAttribute("aria-label", `Beat ${nr + 1}: ${KINDS[plan.accents[nr]].toLowerCase()}`); }
    setWords(ui.go, running ? "Stop" : "Start"); ui.go.setAttribute("aria-pressed", String(running)); setWords(ui.told, told); root.toggleAttribute("data-running", running);
  }
  function light(nr) { for (const [at, node] of [...ui.lights.children].entries()) node.toggleAttribute("data-now", at === nr); }
  function setSpeed(bpm) { plan.bpm = held(bpm); if (plan.climb && goal <= plan.bpm) goal = Math.min(FASTEST, plan.bpm + 20); climbTo(plan.climb ? goal : null); told = ""; show(); }
  function climbTo(to) { if (to === null) plan.climb = null; else { goal = Math.min(FASTEST, to); plan.climb = { ...CLIMB, to: goal }; } }
  function setBeats(beats) { const many = Math.min(MOST_BEATS, Math.max(1, beats)); if (many !== plan.accents.length) plan.accents = accentsFor(many); show(); }

  // ---- what is heard ----
  function bufferFor(strength) {
    const key = `${sound} ${strength}`; if (buffers.has(key)) return buffers.get(key);
    const data = clickSound(sound, strength, speaker.sampleRate), buffer = speaker.createBuffer(1, data.length, speaker.sampleRate); buffer.copyToChannel(data, 0); buffers.set(key, buffer); return buffer;
  }
  let volume = null;
  const amplitude = () => (Number(ui.volume.value) / 100) ** 2;
  ui.volume.addEventListener("input", () => {
    if (volume) volume.gain.setTargetAtTime(amplitude(), speaker.currentTime, .012);
  });
  function click(strength, at) { const node = speaker.createBufferSource(); node.buffer = bufferFor(strength); node.connect(volume); node.onended = () => nodes.delete(node); nodes.add(node); node.start(at); }
  function ready() {
    if (!speaker) {
      speaker = new window.AudioContext({ latencyHint: "interactive" });
      volume = speaker.createGain();
      volume.gain.value = amplitude();
      volume.connect(speaker.destination);
    }
    return speaker.state === "running" ? null : speaker.resume();
  }
  function sample() { try { void ready(); click("strong", speaker.currentTime + .03); } catch { /* Start says so. */ } }
  function feed() {
    if (!running) return; const time = speaker.currentTime;
    for (const each of beat.before(time + (document.hidden ? AHEAD_HIDDEN : AHEAD), time)) { if (each.strength) click(strengthOf(each), each.at); if (!each.part) queue.push(each); }
  }
  async function start() {
    stop(); host.quiet(); const mine = ++turn; running = true; told = ""; show();
    try {
      // Without a press on the page some devices keep the sound shut, and then the promise never settles.
      const opened = ready(); if (opened) await Promise.race([opened, new Promise(done => window.setTimeout(done, 1500))]);
      if (mine !== turn) return; if (speaker.state !== "running") return stop("Press Start to hear the beat.");
      beat.start(speaker.currentTime + .12); feed(); timer = window.setInterval(feed, LOOK);
      void window.navigator.wakeLock?.request("screen").then(got => { if (mine === turn) lock = got; else void got.release(); }, () => {});
    } catch { if (mine === turn) stop("The sound could not be played on this device."); }
  }
  function stop(why = "") {
    turn++; running = false; window.clearInterval(timer); void lock?.release(); lock = null; queue = []; now = null; light(-1); told = why;
    for (const node of nodes) { node.onended = null; try { node.stop(); } catch { /* It never began. */ } } nodes.clear(); show();
  }
  function tap() {
    const bpm = taps.tap(window.performance.now()); flash = 1; if (bpm === null) { if (!running) { told = "Tap again, in time"; show(); } return; }
    setSpeed(bpm);
  }

  // ---- the picture ----
  function measure() {
    const wide = ui.canvas.clientWidth, tall = ui.canvas.clientHeight, sharp = Math.min(2, window.devicePixelRatio || 1) * pace.sharpness, w = Math.round(wide * sharp), h = Math.round(tall * sharp);
    if (ui.canvas.width !== w || ui.canvas.height !== h) { ui.canvas.width = w; ui.canvas.height = h; } return { wide, tall, sharp };
  }
  function glow(x, y, size, tone, strong) { const g = c.createRadialGradient(x, y, 0, x, y, size); g.addColorStop(0, `rgb(${tone}/${strong})`); g.addColorStop(1, `rgb(${tone}/0)`); c.fillStyle = g; c.beginPath(); c.arc(x, y, size, 0, 7); c.fill(); }
  /** Which beat sounds at this moment, as the ear hears it. */
  function follow() {
    if (!running || !speaker) return; const time = speaker.currentTime - (speaker.outputLatency || speaker.baseLatency || 0);
    while (queue.length && queue[0].at <= time) { now = queue.shift(); flash = now.strength === 2 ? 1 : now.strength ? .6 : 0; light(now.beat); }
    return now && now.count + Math.min(1, (time - now.at) / now.long);
  }
  // PLAY-3D-1: the body it swings in front of (assets/play/body.webp). The rod turns at its middle, .86 of the way down.
  const BODY = .86, body = document.createElement("img"); body.addEventListener("load", () => { hanging = ""; }); body.src = "./assets/play/body.webp";
  let hanging = "";
  function draw(gone) {
    const { wide, tall, sharp } = measure(), at = follow(), moves = host.motion(); if (!wide || !tall) return;
    const want = moves && at != null ? REACH * Math.cos(Math.PI * at) : 0; angle = running && now ? want : angle + (want - angle) * (moves ? 1 - Math.exp(-gone * 5) : 1); if (moves) flash *= Math.exp(-gone * 6); else flash = 0;
    // It hangs still: the same picture is not made again and again.
    const same = !running && Math.abs(angle) < .001 && flash < .02 ? `${wide} ${tall} ${sharp} ${plan.bpm}` : ""; if (same && same === hanging) return; hanging = same;
    c.setTransform(sharp, 0, 0, sharp, 0, 0); c.clearRect(0, 0, wide, tall); c.lineCap = "round";
    const r = Math.min(tall / (2.02 - BODY), wide / 2 / Math.sin(REACH) * .82), x = wide / 2, y = tall - r * (1.01 - BODY), up = -Math.PI / 2, dot = (turned, far) => [x + Math.cos(up + turned) * far, y + Math.sin(up + turned) * far];
    // The way it swings, with a gate at each end where the beat falls.
    c.lineWidth = Math.max(2, r * .009); c.strokeStyle = "rgb(150 205 255/.26)"; c.beginPath(); c.arc(x, y, r, up - REACH, up + REACH); c.stroke();
    for (let nr = -8; nr <= 8; nr++) { const turned = nr / 8 * REACH, end = Math.abs(nr) === 8; c.lineWidth = Math.max(end ? 3 : 1.4, r * (end ? .012 : .005)); c.strokeStyle = end ? "#f1cc74" : `rgb(150 205 255/${nr % 4 ? .3 : .55})`; c.beginPath(); c.moveTo(...dot(turned, r)); c.lineTo(...dot(turned, r * (end ? .92 : nr % 4 ? .97 : .95))); c.stroke(); }
    if (body.naturalWidth) c.drawImage(body, x - r / 2, y - r * BODY, r, r);
    if (flash > .02 && now) { const side = now.count % 2 ? -REACH : REACH; glow(...dot(side, r * .96), r * .2, now.strength === 2 ? "241 204 116" : "143 224 255", .6 * flash); }
    // The rod, and the weight on it: high for slow, low for fast, as on a real one.
    const far = r * (.84 - .5 * (Math.log(plan.bpm / SLOWEST) / Math.log(FASTEST / SLOWEST))), [tx, ty] = dot(angle, r * .97), [wx, wy] = dot(angle, far), nx = Math.cos(angle), ny = Math.sin(angle), w = Math.max(1.6, r * .0085), g = c.createLinearGradient(x - nx * w, y - ny * w, x + nx * w, y + ny * w); g.addColorStop(0, "#fff0c4"); g.addColorStop(.45, "#e9b45a"); g.addColorStop(1, "#7c4a17");
    // A shadow on the marble, then the brass rod.
    c.strokeStyle = "rgb(8 16 40/.34)"; c.lineWidth = w * 2.6; c.beginPath(); c.moveTo(x + r * .012, y + r * .012); c.lineTo(tx + r * .012, ty + r * .012); c.stroke(); c.strokeStyle = g; c.lineWidth = w * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(tx, ty); c.stroke();
    glow(wx, wy, r * .15, "241 204 116", .12 + .5 * flash); const size = Math.max(9, r * .05);
    c.save(); c.translate(wx, wy); c.rotate(angle);
    // Keep the reflection facing the room as the weight moves.
    const brass = c.createLinearGradient(-size, 0, size, 0);
    brass.addColorStop(0, "#986033"); brass.addColorStop(.24, "#efba68");
    brass.addColorStop(.5 - .24 * Math.sin(angle), "#fff3c7");
    brass.addColorStop(.78, "#da9b4e"); brass.addColorStop(1, "#74411d");
    c.fillStyle = brass; c.beginPath(); c.moveTo(-size * 1.15, -size * .8); c.lineTo(size * 1.15, -size * .8); c.lineTo(size * .8, size * .8); c.lineTo(-size * .8, size * .8); c.closePath(); c.lineJoin = "round"; c.strokeStyle = "#f5d991"; c.lineWidth = size * .19; c.stroke(); c.fill();
    c.clip(); c.fillStyle = "#59331230";
    for (let k = -6; k <= 6; k++) c.fillRect(-size * 1.2, k * size / 8, size * 2.4, .6);
    c.restore();
    const cap = Math.max(4, r * .026), shine = c.createRadialGradient(x - cap * .4, y - cap * .4, 0, x, y, cap); shine.addColorStop(0, "#fff3c7"); shine.addColorStop(.5, "#e2aa55"); shine.addColorStop(1, "#80501d"); c.fillStyle = shine; c.beginPath(); c.arc(x, y, cap, 0, 7); c.fill();
  }
  function loop() { if (!root.open) return; frame = window.requestAnimationFrame(loop); const time = window.performance.now(); if (!pace.due(time)) return; const gone = Math.min(.2, (time - last) / 1000 || 0); last = time; draw(gone); }

  /** What was said, with the beat going on under it. */
  function change(wish) {
    if (wish.beats) setBeats(wish.beats); if (wish.parts) plan.parts = wish.parts;
    if (wish.bpm) { climbTo(null); setSpeed(wish.bpm); } if (wish.by) setSpeed(plan.bpm + wish.by); if (wish.times) setSpeed(plan.bpm * wish.times);
    if (wish.to) { if (plan.bpm >= wish.to) setSpeed(wish.to - 40); climbTo(wish.to); }
    show(); if (wish.limits) { told = `The metronome goes from ${SLOWEST} to ${FASTEST} beats a minute.`; show(); }
  }
  /** @param wish from parseMetronomeRequest: it begins at once, unless somebody only wants to look. */
  function open(wish = null) {
    stop(); if (wish && !wish.look) { plan.parts = 1; climbTo(null); setBeats(wish.beats ?? 4); change(wish); }
    if (!root.open) { root.showModal(); root.scrollTop = 0; ui.go.focus({ preventScroll: true }); } window.cancelAnimationFrame(frame); last = window.performance.now(); frame = window.requestAnimationFrame(loop);
    if (wish && !wish.look) { const said = told; void start(); if (said) { told = said; show(); } }
  }
  /** Words spoken while the page is open. @returns whether they were for the metronome */
  function hear(text) {
    if (!root.open) return false; const wish = hearMetronome(text); if (!wish || wish.do === "stop" && !running) return false;
    if (wish.do === "stop") stop(); else { change(wish); if (!running) void start(); } return true;
  }

  /** VIEW-NEXT-1: the same words typed in the chat. The page may have been closed, which ends the beat. @returns {bpm, limits?} | "stop" | null */
  function asked(text) {
    // A whole new request with the page closed is a new beat, four to the bar, and not the last one going on.
    if (!root.open && parseMetronomeRequest(text)) return null;
    const wish = hearMetronome(text); if (!wish) return null; if (wish.do === "stop") { stop(); if (root.open) root.close(); return "stop"; }
    change(wish); const { limits } = wish, { bpm } = plan, said = told; if (!root.open) open(); if (!running) void start(); if (said) { told = said; show(); } return { bpm, ...(limits && { limits }) };
  }

  /** One step for a press, and more for as long as it is held. */
  function steps(node, step) {
    let wait = 0; const end = () => { window.clearTimeout(wait); wait = 0; };
    node.addEventListener("click", event => { if (node.dataset.held) { delete node.dataset.held; if (event.detail) return; } step(); });
    node.addEventListener("pointerdown", () => { delete node.dataset.held; const again = () => { node.dataset.held = "1"; step(); wait = node.disabled ? 0 : window.setTimeout(again, 70); }; wait = window.setTimeout(again, 420); });
    for (const name of ["pointerup", "pointerleave", "pointercancel"]) node.addEventListener(name, end); node.addEventListener("contextmenu", event => event.preventDefault());
  }
  steps(ui.less, () => setSpeed(plan.bpm - 1)); steps(ui.more, () => setSpeed(plan.bpm + 1));
  ui.slide.addEventListener("input", () => setSpeed(Number(ui.slide.value)));
  ui.fewer.addEventListener("click", () => setBeats(plan.accents.length - 1)); ui.further.addEventListener("click", () => setBeats(plan.accents.length + 1));
  ui.climb.addEventListener("click", () => { climbTo(plan.climb ? null : Math.max(plan.bpm + 5, Math.ceil((plan.bpm + 30) / 10) * 10)); if (plan.climb && plan.bpm >= FASTEST) climbTo(null); show(); });
  ui.goalless.addEventListener("click", () => { climbTo(goal - 5); show(); }); ui.goalmore.addEventListener("click", () => { climbTo(goal + 5); show(); });
  ui.go.addEventListener("click", () => { if (running) stop(); else void start(); });
  // The finger's landing is the beat, not its leaving. A key or a screen reader has only the click.
  ui.tap.addEventListener("pointerdown", event => { if (event.button === 0) tap(); }); ui.tap.addEventListener("click", event => { if (!event.detail) tap(); });
  root.addEventListener("keydown", event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key.toLowerCase() === "t" && !event.repeat) { event.preventDefault(); tap(); }
    else if (event.target !== ui.slide && (event.key === "ArrowUp" || event.key === "ArrowDown")) { event.preventDefault(); setSpeed(plan.bpm + (event.key === "ArrowUp" ? 1 : -1)); }
  });
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { window.cancelAnimationFrame(frame); stop(); taps.clear(); void speaker?.close().catch(() => {}); speaker = volume = null; buffers = new Map(); });
  document.addEventListener("visibilitychange", () => { if (!running) return; if (document.hidden && !host.behind()) stop(); else feed(); });
  show();
  return Object.freeze({ open, hear, asked, takesStop: text => running && hearMetronome(text)?.do === "stop", get isOpen() { return root.open; }, get running() { return running; }, get bpm() { return plan.bpm; } });
}
