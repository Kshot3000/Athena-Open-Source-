/**
 * PHYSICS-1: the "Physics playground" view. Things to knock over, pull and let
 * go, under the gravity of another world. Works offline and uses no model.
 */
import { CRADLE, RACE, ROW, VIEWS, createPhysicsScene } from "./physics-scene.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";
import { UNITS, WAVE, createCradle, createPile, dominoPieces, fallAt, fallTime, swingRate, towerPieces, waveAngle, waveLength } from "./physics-sim.mjs";
import { DROP, SCENES, WORLDS, physicsAnswer, sceneById, worldById } from "./physics-source.mjs";

const readingTime = text => Math.max(2800, text.split(/\s+/).length * 330), RACERS = WORLDS.filter(w => w.gravity), SLOW = 0.2, MOST_BALLS = 6;
const SCALE = [220, 246.94, 277.18, 329.63, 369.99];   // A major, five notes to the octave

export function createPhysics(root, host) {
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const ui = Object.fromEntries(["canvas", "status", "readout", "labels", "scenes", "worlds", "gravity", "act", "slow", "reset", "close"].map(name => [name, root.querySelector(`[data-physics="${name}"]`)]));
  let picture = null, loading = null, failed = false, kind = "tower", world = worldById("earth"), pile = null, pieces = null, cradle = null, phase = 0, clock = 0, slow = false, down = -1, talk = 0, due = null, sound = null, tags = [], lengths = [];

  const choices = (box, list, act) => box.replaceChildren(...list.map(item => { const node = make("button", "", item.name); node.type = "button"; node.dataset.id = item.id; node.addEventListener("click", () => act(item.id)); return node; }));
  choices(ui.scenes, SCENES, id => { hush(); show(id); say(sceneById(id).hint); }); choices(ui.worlds, WORLDS, id => { hush(); setWorld(id); say(physicsAnswer({ scene: kind, world: id }).split(". ").slice(kind === "cradle" || kind === "wave" ? 0 : -1).join(". ")); });
  // Each world wears its own picture, and says how hard it pulls against Earth.
  for (const node of ui.worlds.children) { const { pull, id } = worldById(node.dataset.id), disc = make("i", "physics-world"); disc.style.setProperty("--world", id === "space" ? "none" : `url("./vendor/planets/${id}.webp")`); disc.dataset.id = id; const name = make("span", "", node.textContent), much = make("small", "", pull); node.replaceChildren(disc, name, much); }
  function mark() {
    for (const [box, id] of [[ui.scenes, kind], [ui.worlds, world.id]]) for (const node of box.children) node.setAttribute("aria-pressed", String(node.dataset.id === id));
    ui.gravity.hidden = kind === "race"; room(); ui.act.textContent = sceneById(kind).act; ui.slow.setAttribute("aria-pressed", String(slow)); ui.reset.hidden = !["tower", "dominoes", "cradle"].includes(kind);
  }
  // Her words step back once they have been read.
  let fading = 0; const say = words => { ui.status.textContent = words; delete ui.status.dataset.read; clearTimeout(fading); fading = setTimeout(() => { ui.status.dataset.read = ""; }, readingTime(words) + 5000); };
  function hush() { talk++; due = null; host.hush(); }

  // --- Sounds: short notes for real knocks. The app's own mute covers them.
  function note(hz, loud, fade) {
    if (!host.sounds() || document.hidden) return; try {
      sound ??= { audio: new AudioContext(), last: 0 }; const { audio } = sound; if (audio.state === "suspended") { void audio.resume(); return; } const now = audio.currentTime; if (now - sound.last < 0.022) return; sound.last = now;
      const level = audio.createGain(), much = Math.min(1, loud) * (host.voiceLevel() > 0.02 ? 0.035 : 0.12); level.gain.setValueAtTime(0.0001, now); level.gain.exponentialRampToValueAtTime(Math.max(0.0002, much), now + 0.004); level.gain.exponentialRampToValueAtTime(0.0001, now + fade); level.connect(audio.destination);
      for (const [times, part] of [[1, 1], [2.76, 0.28]]) { const voice = audio.createOscillator(), share = audio.createGain(); voice.frequency.value = hz * times; share.gain.value = part; voice.connect(share).connect(level); voice.start(now); voice.stop(now + fade + 0.02); }
    } catch { /* A device with no sound still plays the picture. */ }
  }
  const scaleNote = i => SCALE[i % 5] * 2 ** Math.floor(i / 5);

  // --- What is on the plate.
  function build() {
    pile = pieces = cradle = null; clock = phase = 0; down = -1; tags = []; ui.labels.replaceChildren(); ui.readout.textContent = "";
    if (kind === "tower" || kind === "dominoes") {
      pieces = kind === "tower" ? towerPieces(host.phone ? 10 : 12) : dominoPieces(120); pile = createPile(pieces, { gravity: world.gravity, slip: kind === "tower" ? 0.42 : 0, grip: kind === "tower" ? 0.6 : 1, settle: kind === "dominoes", edge: VIEWS[kind].plate }); if (!world.gravity) pile.setGravity(0); picture.showPile(pile, pieces);
    } else if (kind === "cradle") { cradle = createCradle({ gravity: world.gravity }); picture.showCradle(cradle.balls); picture.setCradle(cradle.angle, cradle.length); }
    else if (kind === "wave") { picture.showWave(WAVE.count); lengths = Array.from({ length: WAVE.count }, (_, i) => waveLength(i)); picture.setWave(lengths.map((_, i) => waveAngle(i, 0)), lengths); }
    else { picture.showRace(RACERS.map(w => w.id)); picture.setRace(RACERS.map(() => 1), 0); tags = RACERS.map(w => { const tag = make("span"); tag.append(make("b", "", w.name), make("i", "", "0.00 s")); ui.labels.append(tag); return tag; }); clock = -1.2; }
    count();
  }
  function show(id, { act = true, instant = false } = {}) { kind = id; mark(); if (!picture) return; build(); picture.look(id, instant); picture.setWorld(id === "race" ? "space" : world.id); if (act && (id === "cradle" || id === "dominoes") && host.motion()) due = { at: 1.4, run: doIt }; }
  function setWorld(id) { world = worldById(id); mark(); if (!picture) return; pile?.setGravity(world.gravity); cradle?.setGravity(world.gravity); if (kind !== "race") picture.setWorld(id); picture.touch(); }
  function doIt() {
    if (!picture) return; due = null;
    if (kind === "tower") throwAt(picture.hand(), [0, (host.phone ? 10 : 12) * 0.6 * (0.45 + 0.3 * Math.random()), 0]);
    else if (kind === "dominoes") { if (pile.fallen() > 0) { build(); due = { at: 0.7, run: doIt }; return; } tip(0, 1); } else if (kind === "cradle") cradle.lift(2, 0.75); else build();
  }
  function throwAt(from, to) { if (pile.bodies.length - pile.count >= MOST_BALLS) pile.dropBall(); pile.throwBall(from, to); note(130, 0.5, 0.25); }
  function tip(i, way) { const { turn } = pieces[i], push = 3 * Math.sqrt(Math.max(0.3, world.gravity / 9.81)) * way; pile.push(i, Math.sin(turn) * push, Math.cos(turn) * push, 1); picture.light(i, 1); note(scaleNote(0), 0.6, 0.5); }
  function count() {
    if (!pile) return; const n = pile.fallen(); if (n === down) return; down = n; ui.readout.textContent = n ? `${n} of ${pile.count} ${kind === "tower" ? "blocks moved" : "down"}` : ""; if (n === pile.count && kind === "dominoes") say("Every one is down.");
  }
  function tick(gone) {
    if (due && (due.at -= gone) <= 0) { const { run } = due; due = null; run(); }
    const dt = gone * (slow ? SLOW : 1);
    if (pile) {
      if (pile.still) return false; pile.run(dt, host.phone ? 3 : 4); let loud = null;
      for (const hit of pile.hits.splice(0)) { if (hit.speed > 5 && pile.bodies[hit.index]) picture.puff(pile.bodies[hit.index].position, Math.min(14, Math.round(hit.speed * 0.6))); if (hit.index < pile.count) picture.light(hit.index, kind === "dominoes" ? 1 : hit.speed / 16); if (hit.floor && kind === "dominoes") continue; if (!loud || hit.speed > loud.speed) loud = hit; }
      if (loud) { if (kind === "dominoes") note(scaleNote(Math.floor(loud.index / 120 * 20)), 0.3 + loud.speed / 14, 0.55); else note(160 + (loud.index * 53) % 190, loud.speed / 22, 0.16); } count(); return true;
    }
    if (cradle) { cradle.run(dt, grip?.bead ?? -1); for (const { speed } of cradle.clicks.splice(0)) note(1960, speed / 9, 0.13); picture.setCradle(cradle.angle, cradle.length); return world.gravity > 0 || Boolean(grip); }
    if (kind === "wave") { if (!world.gravity || !host.motion() && phase > 0) return false; phase += dt * swingRate(world.gravity); picture.setWave(lengths.map((_, i) => waveAngle(i, phase)), lengths); const left = Math.ceil((WAVE.seconds - phase % WAVE.seconds) / swingRate(world.gravity)); ui.readout.textContent = `Together again in ${left} s`; return true; }
    const was = clock; clock += dt; const t = Math.max(0, clock), heights = RACERS.map(w => fallAt(DROP, w.gravity, t) / DROP); picture.setRace(heights, clock * 0.4);
    RACERS.forEach((w, i) => { const end = fallTime(DROP, w.gravity), at = picture.screenOf((i - (RACERS.length - 1) / 2) * RACE.gap, RACE.tall + 1, 0); tags[i].style.transform = `translate(${Math.round(at.x)}px,${Math.round(at.y)}px) translate(-50%,-50%)`; tags[i].lastChild.textContent = `${Math.min(t, end).toFixed(2)} s`; tags[i].toggleAttribute("data-done", t >= end); if (was < end && clock >= end) note(SCALE[i] * 2, 0.7, 0.8); });
    return clock < 9;
  }

  // --- Fingers: a tap throws or tips, a drag on a piece moves it, a drag
  // anywhere else turns the view, two fingers zoom.
  const fingers = new Map(); let grip = null, moved = 0, wide = 0;
  const spot = e => { const box = ui.canvas.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top]; }, spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  function letGo() { if (grip?.held) pile?.release(); grip = null; ui.canvas.classList.remove("holding"); }
  ui.canvas.addEventListener("pointerdown", e => {
    if (!picture) return; ui.canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, spot(e)); due = null; if (fingers.size > 1) { letGo(); wide = spread(); moved = 99; return; } moved = 0; const at = picture.pick(...spot(e), e.pointerType === "mouse" ? 1.1 : 1.6); grip = at ? { ...at } : null;
  });
  ui.canvas.addEventListener("pointermove", e => {
    const was = fingers.get(e.pointerId), now = spot(e); if (!was) { if (picture && e.pointerType === "mouse" && !e.buttons) ui.canvas.classList.toggle("over", kind !== "race" && kind !== "wave" && (picture.pick(...now)?.index ?? -1) >= 0); return; } fingers.set(e.pointerId, now);
    if (fingers.size === 2) { const next = spread(); if (wide && next) picture.scale(next / wide); wide = next; return; } const dx = now[0] - was[0], dy = now[1] - was[1]; moved += Math.abs(dx) + Math.abs(dy); if (moved < 8) return;
    if (pile && grip?.index >= 0) { if (!grip.held) { const { position } = pile.bodies[grip.index]; grip.off = [position.x - grip.at[0], position.y - grip.at[1], position.z - grip.at[2]]; grip.held = true; pile.grab(grip.index, [position.x, position.y, position.z]); ui.canvas.classList.add("holding"); } const to = picture.across(...now, grip.at); pile.drag(to.map((n, i) => n + grip.off[i])); return; }
    if (cradle && grip?.index >= 0) { const { index } = grip, x0 = (index - (cradle.balls - 1) / 2) * CRADLE.r * 2.004, to = picture.across(...now, [0, 0, 0]); grip.bead = index; cradle.hold(index, Math.max(-1.35, Math.min(1.35, Math.atan2(to[0] - x0, Math.max(0.3, CRADLE.top - to[1]))))); picture.setCradle(cradle.angle, cradle.length); picture.touch(); ui.canvas.classList.add("holding"); return; }
    picture.swing(-dx * 0.006, dy * 0.005);
  });
  const lift = e => {
    const one = fingers.size === 1; if (!fingers.delete(e.pointerId)) return; if (one && moved < 8 && e.type === "pointerup" && pile) { const to = grip?.at ?? picture.ahead(...spot(e)); if (kind === "tower") throwAt(picture.hand(), to); else if (grip?.index >= 0 && grip.index < pile.count) { const { turn } = pieces[grip.index], from = picture.hand(), away = Math.sin(turn) * (to[0] - from[0]) + Math.cos(turn) * (to[2] - from[2]); tip(grip.index, away < 0 ? -1 : 1); } } letGo();
  };
  for (const name of ["pointerup", "pointercancel"]) ui.canvas.addEventListener(name, lift);
  ui.canvas.addEventListener("wheel", e => { e.preventDefault(); picture?.scale(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.003)); }, { passive: false });
  ui.act.addEventListener("click", () => { hush(); doIt(); }); ui.reset.addEventListener("click", () => { hush(); if (picture) build(); say(sceneById(kind).hint); }); ui.slow.addEventListener("click", () => { slow = !slow; mark(); }); ui.close.addEventListener("click", () => root.close());
  root.addEventListener("keydown", e => { const turn = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key]; if (turn && e.target.tagName !== "BUTTON") { picture?.swing(...turn); e.preventDefault(); } });
  root.addEventListener("close", () => { picture?.stop(); hush(); fingers.clear(); letGo(); if (sound) { void sound.audio.close(); sound = null; } });

  /** Leave the scene the space that the words and buttons do not take. */
  function room() {
    if (!picture || !root.open) return; const tall = root.clientHeight, foot = tall - root.querySelector(".pulse-foot").offsetTop; root.style.setProperty("--physics-foot", `${foot}px`);
    const low = getComputedStyle(ui.gravity).transform === "none" && ui.gravity.offsetHeight ? ui.gravity.offsetHeight + 6 : 0; picture.setFree({ top: 104, bottom: foot + low, right: low || !ui.gravity.offsetWidth ? 0 : ui.gravity.offsetWidth * 0.7 });
  }
  new ResizeObserver(room).observe(root);
  async function wake() {
    if (!picture && !failed) { loading ??= takeBack(ui.canvas).then(() => createPhysicsScene(ui.canvas, { phone: host.phone })); try { picture = await loading; } catch { failed = true; root.dataset.scene = "off"; say("This device could not draw the playground."); return false; } }
    if (!picture || !root.open) return false; room(); return true;
  }
  /** Open on a request from parsePhysicsRequest; returns the words that stay
   * in the conversation. */
  function open(request = {}, { tell = false, aloud = host.autoSpeak() } = {}) {
    if (!root.open) root.showModal(); talk++; kind = request.scene ?? "tower"; world = worldById(request.world ?? "earth"); slow = false; mark(); const words = physicsAnswer({ scene: kind, world: world.id }), mine = talk; say(words);
    void wake().then(async ready => {
      if (!ready) return; show(kind, { act: false, instant: true }); await picture.ready(); if (!picture || !root.open) return; picture.start({ tick, motion: host.motion, voice: host.voiceLevel }); if (mine !== talk) return; const start = () => { if (mine === talk && root.open && kind !== "wave" && kind !== "race" && host.motion()) due = { at: 0.6, run: doIt }; };
      if (tell && aloud) void Promise.race([host.speak(words), host.wait(16000)]).then(start); else if (tell) void host.wait(Math.min(3500, readingTime(words))).then(start);
    });
    return words;
  }
  restWhenClosed(root, ui.canvas, () => { if (!picture) return false; picture.dispose(); pile = pieces = cradle = null; picture = loading = null; return true; });
  mark(); return Object.freeze({ open, close: () => root.close(), get isOpen() { return root.open; }, get state() { return { kind, world: world.id, down, balls: pile ? pile.bodies.length - pile.count : 0, still: pile?.still ?? null, phase, ready: Boolean(picture) }; } });
}
