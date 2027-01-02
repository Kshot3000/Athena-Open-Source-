/**
 * WATER-1: the "Living water" view. Light that moves like water when it is
 * stirred, and a ring that breathes for anyone who wants to slow down.
 * Works offline and uses no model.
 */
import { CARE, MINUTES, PATTERNS, WORDS, breathAt, breathsIn, doneWords, patternById, waterAnswer } from "./water-source.mjs";
import { LIGHTS, createWater, drift, ease, stroke } from "./water-sim.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";
import { createViewPace } from "./pace.mjs";

const readingTime = text => Math.max(2800, text.split(/\s+/).length * 330);

export function createWaterView(root, host) {
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act) => { const node = make("button", "", text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["canvas", "ring", "word", "count", "status", "patterns", "minutes", "start", "sea", "note", "close"].map(name => [name, root.querySelector(`[data-water="${name}"]`)]));
  let water = null, failed = false, last = 0, clock = 0, pattern = PATTERNS[0], minutes = 3, session = null, talk = 0, turn = 0, said = "", sea = null, every = false;
  const touches = new Map(); let quiet = 0, tide = 0, turns = 0;

  ui.patterns.replaceChildren(...PATTERNS.map(p => { const node = button(p.name, () => { pattern = p; if (session) begin(); mark(); }); node.dataset.id = p.id; return node; }));
  ui.minutes.replaceChildren(...MINUTES.map(n => { const node = button(`${n} min`, () => { minutes = n; if (session) begin(); mark(); }); node.dataset.n = n; return node; }));
  function mark() {
    for (const node of ui.patterns.children) node.setAttribute("aria-pressed", String(pattern === patternById(node.dataset.id))); for (const node of ui.minutes.children) node.setAttribute("aria-pressed", String(Number(node.dataset.n) === minutes));
    ui.start.textContent = session ? "Stop" : "Breathe with me"; ui.sea.setAttribute("aria-pressed", String(Boolean(sea))); ui.note.textContent = `${pattern.about} ${CARE}`; root.toggleAttribute("data-breathing", Boolean(session));
  }
  const light = (n, much) => LIGHTS[n % LIGHTS.length].map(c => c * much);
  /** A ring of small pushes, outward as the lungs fill and inward after. */
  function pulse(size, way, much) {
    const wide = ui.canvas.clientWidth, tall = ui.canvas.clientHeight, r = size * Math.min(wide, tall); turn += 0.37;
    for (let i = 0; i < 6; i++) { const a = turn + i / 6 * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); water.stir(0.5 + x * r / wide, 0.5 + y * r / tall, (x * way - y * 0.5) * 190, (y * way + x * 0.5) * 190, light(way > 0 ? i % 2 ? 0 : 4 : i % 2 ? 2 : 1, much), 0.0011); }
  }
  // --- The sea: soft noise made here, louder as the breath goes out.
  function openSea() {
    const audio = new AudioContext(), noise = audio.createBuffer(1, audio.sampleRate * 6, audio.sampleRate), data = noise.getChannelData(0); let low = 0; for (let i = 0; i < data.length; i++) { low = (low + 0.02 * (Math.random() * 2 - 1)) / 1.02; data[i] = low * 3.2; }
    const blend = audio.sampleRate / 2; for (let i = 0; i < blend; i++) data[i] = data[i] * (i / blend) + data[data.length - blend + i] * (1 - i / blend);
    const from = audio.createBufferSource(), tone = audio.createBiquadFilter(), gain = audio.createGain(); from.buffer = noise; from.loop = true; from.loopEnd = (data.length - blend) / audio.sampleRate; tone.type = "lowpass"; tone.frequency.value = 420; gain.gain.value = 0; from.connect(tone).connect(gain).connect(audio.destination); from.start(); void audio.resume(); return { audio, tone, gain };
  }
  function setSea(on) { if (on && !sea) sea = openSea(); else if (!on && sea) { void sea.audio.close(); sea = null; } mark(); }
  function seaAt(swell) { if (!sea) return; const now = sea.audio.currentTime, hush = host.voiceLevel() > 0.02 ? 0.45 : 1; sea.gain.gain.setTargetAtTime((0.10 + swell * 0.30) * hush, now, 0.5); sea.tone.frequency.setTargetAtTime(300 + swell * 800, now, 0.6); }

  function breathe() {
    if (!session) return null; const at = breathAt(pattern, clock - session.from, session.breaths);
    if (!at) { if (clock < session.from) { ui.word.textContent = "Get comfortable"; ui.count.textContent = Number.isFinite(session.from) ? String(Math.ceil(session.from - clock)) : ""; return { full: 0 }; } finish(); return null; }
    const key = `${at.breath}.${at.index}`; if (key !== said) { said = key; root.setAttribute("data-counting", ""); ui.word.textContent = WORDS[at.step]; ui.status.textContent = at.breath < 2 ? WORDS[at.step] : ""; if (session.aloud && (at.breath < 2 || every)) void host.speak(`${WORDS[at.step]}.`); }
    const left = String(at.left); if (ui.count.textContent !== left) ui.count.textContent = left; return at;
  }
  function begin({ aloud = session?.aloud ?? true, wait = 3 } = {}) { talk++; said = ""; session = { from: clock + wait, breaths: breathsIn(pattern, minutes), aloud }; mark(); }
  function stop() { talk++; if (session?.aloud) host.hush(); session = null; quiet = clock; root.removeAttribute("data-counting"); ui.word.textContent = ui.count.textContent = ui.status.textContent = ""; ui.ring.style.removeProperty("--full"); mark(); }
  function finish() { const { breaths, aloud } = session, words = doneWords(breaths); stop(); root.setAttribute("data-counting", ""); ui.status.textContent = ui.word.textContent = words; const mine = talk; if (aloud) void host.speak(words); void host.wait(readingTime(words) + 2500).then(() => { if (mine === talk) { ui.word.textContent = ""; root.removeAttribute("data-counting"); } }); }

  const pace = createViewPace(undefined, { watched: true });
  function loop(now) {
    if (!root.open) return; pace.next(loop); if (!pace.due(now)) return; const gone = Math.max(0, Math.min(0.25, (now - last) / 1000 || 0)); last = now; clock += gone;
    const at = breathe(), moving = host.motion(), voice = host.voiceLevel(); if (at) ui.ring.style.setProperty("--full", at.full.toFixed(3)); seaAt(at ? at.step === "out" ? 1 - Math.abs(at.full - 0.5) : at.full * 0.3 : 0.4 + 0.3 * Math.sin(clock * 0.7));
    if (!water || water.lost) return; const calm = host.phone && !session && !touches.size ? ease(clock - quiet) : 1, still = !calm; let busy = moving && !still; water.resize(pace.sharpness);
    for (const [id, t] of touches) { if (t.dx || t.dy) { const s = stroke(t.dx, t.dy, ui.canvas.clientWidth / Math.max(1, ui.canvas.clientHeight), t.down); water.stir(t.x, t.y, s.dx, s.dy, light(t.light, s.much), s.size); t.dx = t.dy = 0; quiet = clock; busy = true; } if (clock - t.at > 4 && !t.down) touches.delete(id); }
    if (moving && !still) {
      tide += gone * calm; const beat = Math.floor(clock * 6) !== Math.floor((clock - gone) * 6);
      if (at?.step === "in" && beat) pulse(0.10 + at.full * 0.20, 1, 0.12); else if (at?.step === "out" && beat) pulse(0.12 + at.full * 0.22, -1, 0.13);
      else if (!session) { const d = drift(tide, gone * calm, turns++); water.stir(d.x, d.y, d.dx, d.dy, light(d.light, d.much), d.size); }
      if (voice > 0.03) { const a = clock * 2.1; water.stir(0.5 + Math.cos(a) * 0.05, 0.5 + Math.sin(a) * 0.07, Math.cos(a) * voice * gone * 27000, Math.sin(a) * voice * gone * 27000, light(2, voice * gone * 9), 0.002); }
    }
    if (busy || drawn < 2) { water.step((gone || 0.0167) * calm); water.draw(tide); drawn++; }
  }
  let drawn = 0;
  async function wake() {
    await takeBack(ui.canvas); if (!root.open) return;
    if (!water && !failed) { try { water = createWater(ui.canvas, { phone: host.phone }); } catch { failed = true; root.dataset.scene = "off"; } }
    drawn = 0; quiet = clock; if (water) { water.resize(pace.sharpness); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.12 + i * 0.03; water.stir(0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r, Math.cos(a + 1.7) * 900, Math.sin(a + 1.7) * 900, light(i, 0.45), 0.004); } if (!host.motion()) for (let i = 0; i < 40; i++) water.step(0.0167); }
    pace.stop(); last = performance.now(); pace.next(loop);
  }
  /** Open on a request from parseWaterRequest; returns the words that stay
   * in the conversation. */
  function open(request = {}, { tell = false, aloud = host.autoSpeak() } = {}) {
    if (!root.open) { root.showModal(); wake(); } stop(); const words = waterAnswer(request);
    if (request.breathe) {
      pattern = request.own ?? patternById(request.breathe); minutes = request.minutes; begin({ aloud, wait: 8 }); ui.status.textContent = words; const mine = talk;
      // Her first words come before the first breath, however long they take.
      if (tell && aloud) { session.from = Infinity; const started = clock; void Promise.race([host.speak(words), host.wait(16000)]).then(() => { if (mine === talk && session) session.from = Math.max(clock, started + 3) + 1; }); }
    } else { ui.status.textContent = words; if (tell && aloud) void host.speak(words); }
    mark(); return words;
  }
  function close() { if (root.open) root.close(); }

  const spot = e => { const box = ui.canvas.getBoundingClientRect(); return [(e.clientX - box.left) / box.width, 1 - (e.clientY - box.top) / box.height]; };
  function touch(e, down) { const [x, y] = spot(e), was = touches.get(e.pointerId); if (was && was.down === down) { was.dx += x - was.x; was.dy += y - was.y; Object.assign(was, { x, y, at: clock }); } else touches.set(e.pointerId, { x, y, dx: 0, dy: 0, down, at: clock, light: was && !down ? was.light : Math.floor(clock * 3 + e.pointerId) }); }
  ui.canvas.addEventListener("pointerdown", e => { ui.canvas.setPointerCapture(e.pointerId); touch(e, true); const t = touches.get(e.pointerId); water?.stir(t.x, t.y, 0, 0, light(t.light, 0.4), 0.003); quiet = clock; drawn = 0; });
  ui.canvas.addEventListener("pointermove", e => { for (const each of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) touch(each, e.buttons > 0); });
  for (const name of ["pointerup", "pointercancel"]) ui.canvas.addEventListener(name, e => { if (e.pointerType === "mouse") touch(e, false); else touches.delete(e.pointerId); });
  ui.start.addEventListener("click", () => { if (session) stop(); else begin({ aloud: true }); });
  ui.sea.addEventListener("click", () => setSea(!sea));
  ui.close.addEventListener("click", close);
  root.addEventListener("cancel", e => { if (session) { e.preventDefault(); stop(); } });
  root.addEventListener("close", () => { pace.stop(); stop(); setSea(false); every = false; touches.clear(); });
  restWhenClosed(root, ui.canvas, () => { if (!water) return false; water = null; return true; });
  /** BREATHE-TALK-1: what was said while it runs. A longer time is added to the breaths that are left, so nobody starts again. */
  function change({ more = 0, sea: waves, every: each } = {}) { if (more && session) { minutes = Math.min(10, minutes + more); session.breaths += breathsIn(pattern, more); } if (waves !== undefined) setSea(waves); if (each !== undefined) { every = each; if (session) { session.aloud = each; if (!each) host.hush(); } } mark(); }
  mark(); return Object.freeze({ open, close, stop, change, get isOpen() { return root.open; }, get breathing() { return Boolean(session); }, get pattern() { return pattern; }, get minutes() { return minutes; },
    /** Seconds still to go, or 0. Before the first breath it is the whole time. */
    get left() { if (!session) return 0; const whole = pattern.steps.reduce((sum, [, n]) => sum + n, 0) * session.breaths; return Number.isFinite(session.from) ? Math.max(0, Math.round(whole - Math.max(0, clock - session.from))) : whole; } });
}
