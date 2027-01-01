/**
 * PHYSICS-2: the "Physics playground" view. Things to knock over, pull and let
 * go, under the gravity of another world, and time that can be turned back.
 * Works offline and uses no model.
 */
import { CRADLE, PIVOT, RACE, VIEWS, createPhysicsScene } from "./physics-scene.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";
import { TEMPLE_AIM, WAVE, createCradle, createPile, dominoPieces, swingRate, templePieces, towerPieces, waveAngle, waveLength } from "./physics-sim.mjs";
import { DROP, PILES, PULLED, SCENES, WORLDS, physicsAnswer, sceneById, worldById } from "./physics-source.mjs";
import { FALLERS, createChaos, createOrbits, createSilk, fallTimeInAir, fallenInAir } from "./physics-toys.mjs";

const readingTime = text => Math.max(2800, text.split(/\s+/).length * 330), RACERS = WORLDS.filter(w => w.gravity), SLOW = 0.2, MOST_BALLS = 6;
const SCALE = [220, 246.94, 277.18, 329.63, 369.99];   // A major, five notes to the octave

export function createPhysics(root, host) {
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const ui = Object.fromEntries(["canvas", "status", "readout", "labels", "scenes", "worlds", "gravity", "toys", "act", "back", "wind", "air", "slow", "reset", "close"].map(name => [name, root.querySelector(`[data-physics="${name}"]`)]));
  let picture = null, loading = null, failed = false, kind = "temple", world = worldById("earth"), pile = null, pieces = null, cradle = null, chaos = null, orbits = null, silk = null, wind = false, air = true, turning = false, owed = 0, phase = 0, clock = 0, slow = false, down = -1, talk = 0, asked = false, due = null, sound = null, tags = [], lengths = [];

  const choices = (box, list, act) => box.replaceChildren(...list.map(item => { const node = make("button", "", item.name); node.type = "button"; node.dataset.id = item.id; if (box === ui.scenes) { const face = make("i", "physics-face"); face.style.setProperty("--face", `${list.indexOf(item) / (list.length - 1) * 100}%`); node.replaceChildren(face, make("span", "", item.name)); } node.addEventListener("click", () => act(item.id)); return node; }));
  choices(ui.scenes, SCENES, id => { hush(); show(id); say(sceneById(id).hint); }); choices(ui.worlds, WORLDS, id => { hush(); setWorld(id); say(physicsAnswer({ scene: kind, world: id }).split(". ").slice(["cradle", "wave", "chaos"].includes(kind) && !worldById(id).gravity ? 0 : -1).join(". ")); });
  // Each world wears its own picture, and says how hard it pulls against Earth.
  for (const node of ui.worlds.children) { const { pull, id } = worldById(node.dataset.id), disc = make("i", "physics-world"); disc.style.setProperty("--world", id === "space" ? "none" : `url("./vendor/planets/${id}.webp")`); disc.dataset.id = id; const name = make("span", "", node.textContent), much = make("small", "", pull); node.replaceChildren(disc, name, much); }
  function mark() {
    for (const [box, id] of [[ui.scenes, kind], [ui.worlds, world.id]]) for (const node of box.children) node.setAttribute("aria-pressed", String(node.dataset.id === id));
    ui.gravity.hidden = !PULLED.includes(kind); ui.act.textContent = sceneById(kind).act; ui.slow.setAttribute("aria-pressed", String(slow)); ui.reset.hidden = ![...PILES, "cradle", "orbits"].includes(kind);
    ui.back.hidden = !PILES.includes(kind); ui.back.disabled = !pile?.past; ui.wind.hidden = kind !== "silk"; ui.wind.setAttribute("aria-pressed", String(wind)); ui.air.hidden = kind !== "race"; ui.air.setAttribute("aria-pressed", String(air)); room();
  }
  const HEIGHT = { tower: () => (host.phone ? 10 : 12) * 0.6 * (0.45 + 0.3 * Math.random()), temple: () => TEMPLE_AIM.low + Math.random() * (TEMPLE_AIM.high - TEMPLE_AIM.low) };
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
    pile = pieces = cradle = chaos = orbits = silk = null; clock = phase = owed = 0; down = -1; turning = false; tags = []; ui.labels.replaceChildren(); ui.readout.textContent = "";
    if (PILES.includes(kind)) {
      pieces = kind === "tower" ? towerPieces(host.phone ? 10 : 12) : kind === "temple" ? templePieces() : dominoPieces(120); const row = kind === "dominoes"; pile = createPile(pieces, { gravity: world.gravity, slip: row ? 0 : 0.42, grip: row ? 1 : 0.6, settle: row, edge: VIEWS[kind].plate }); if (!world.gravity) pile.setGravity(0); picture.showPile(pile, pieces);
    } else if (kind === "cradle") { cradle = createCradle({ gravity: world.gravity }); picture.showCradle(cradle.balls); picture.setCradle(cradle.angle, cradle.length); }
    else if (kind === "chaos") { chaos = createChaos({ gravity: world.gravity }); picture.showChaos(chaos); picture.setChaos(chaos, false); }
    else if (kind === "orbits") { orbits = createOrbits({ dust: host.phone ? 600 : 5200 }); picture.showOrbits(orbits); }
    else if (kind === "silk") { silk = createSilk({ gravity: world.gravity, air: world.air, many: host.phone ? 31 : 61, edge: VIEWS.silk.plate }); silk.setWind(wind ? 26 : 0); picture.showSilk(silk); }
    else if (kind === "wave") { picture.showWave(WAVE.count); lengths = Array.from({ length: WAVE.count }, (_, i) => waveLength(i)); picture.setWave(lengths.map((_, i) => waveAngle(i, 0)), lengths); }
    else { picture.showRace(RACERS.map(w => w.id)); tags = RACERS.map(w => { const tag = make("span"); tag.append(make("b", "", w.name), make("i", "", "0.00 s"), make("i", "", "0.00 s")); ui.labels.append(tag); return tag; }); clock = -1.2; fall(); }
    count();
  }
  /** The next thing is on the plate at once, and drawn when the graphics card is ready for it. */
  function show(id, { act = true, instant = false } = {}) {
    kind = id; if (!picture) { mark(); return; } build(); mark(); picture.look(id, instant); picture.setWorld(PULLED.includes(id) ? world.id : "space"); if (act && ["cradle", "dominoes"].includes(id) && host.motion()) due = { at: 1.4, run: doIt };
  }
  function setWorld(id) { world = worldById(id); mark(); if (!picture) return; pile?.setGravity(world.gravity); cradle?.setGravity(world.gravity); chaos?.setGravity(world.gravity); silk?.setGravity(world.gravity, world.air); if (PULLED.includes(kind)) picture.setWorld(id); picture.touch(); }
  function doIt() {
    if (!picture) return; due = null; turning = false; asked = true;
    if (kind === "tower" || kind === "temple") throwAt(picture.hand(), [0, HEIGHT[kind](), kind === "temple" ? TEMPLE_AIM.z : 0]);
    else if (kind === "dominoes") { if (pile.fallen() > 0) { build(); mark(); due = { at: 0.7, run: doIt }; return; } tip(0, 1); } else if (kind === "cradle") cradle.lift(2, 0.75);
    else if (kind === "orbits") { const near = orbits.bodies.map(b => Math.hypot(b.x, b.z)); let r = 0; for (let i = 0; i < 12 && !(r && near.every(n => Math.abs(n - r) > 1.2)); i++) r = 2.6 + Math.random() * 8.8; orbits.circle(Math.cos(clock * 1.7 + r) * r, Math.sin(clock * 1.7 + r) * r, 0.25 + Math.random() ** 2 * 1.5); note(scaleNote(5 + Math.round(12 - r)), 0.4, 0.9); }
    else if (kind === "silk") silk.reset(); else build();
  }
  /** Everything goes back the way it came, faster and faster and then gently. */
  function turnBack() { if (!pile?.past) return; hush(); turning = { from: pile.past, owed: 0 }; }
  function throwAt(from, to) { if (pile.bodies.length - pile.count >= MOST_BALLS) pile.dropBall(); pile.throwBall(from, to); note(130, 0.5, 0.25); }
  function tip(i, way) { const { turn } = pieces[i], push = 3 * Math.sqrt(Math.max(0.3, world.gravity / 9.81)) * way; pile.push(i, Math.sin(turn) * push, Math.cos(turn) * push, 1); picture.light(i, 1); note(scaleNote(0), 0.6, 0.5); }
  function count() {
    if (!pile) return; const n = pile.fallen(); if (n === down) return; down = n; ui.readout.textContent = n ? `${n} of ${pile.count} ${kind === "tower" ? "blocks moved" : kind === "temple" ? "stones moved" : "down"}` : ""; if (n === pile.count && kind === "dominoes") say("Every one is down.");
  }
  function tick(gone) {
    if (due && (due.at -= gone) <= 0) { const { run } = due; due = null; run(); }
    const dt = gone * (slow ? SLOW : 1); if (pile && ui.back.disabled === Boolean(pile.past)) ui.back.disabled = !pile.past;
    if (turning) {
      const left = pile.past / turning.from, pace = Math.max(1, turning.from / 150) * Math.min(1, 0.25 + 4 * (1 - left), 0.18 + 5 * left); turning.owed += gone * 60 * pace * (slow ? SLOW : 1); const steps = Math.floor(turning.owed); if (!steps) return true; turning.owed -= steps;
      const was = pile.bodies.slice(0, pile.count).map(b => b.position.clone()), more = pile.back(steps); was.forEach((at, i) => { const far = at.distanceTo(pile.bodies[i].position); if (far > 0.012) picture.light(i, Math.min(0.5, 0.12 + far * 1.4)); }); count(); if (!more) { turning = false; note(scaleNote(5), 0.4, 1.1); say("Everything is back in its place."); } return true;
    }
    if (pile) {
      if (pile.still) return false; pile.run(dt, host.phone ? 3 : 4); let loud = null;
      for (const hit of pile.hits.splice(0)) { if (hit.speed > 5 && pile.bodies[hit.index]) picture.puff(pile.bodies[hit.index].position, Math.min(14, Math.round(hit.speed * 0.6))); if (hit.index < pile.count) picture.light(hit.index, kind === "dominoes" ? 1 : hit.speed / 16); if (hit.floor && kind === "dominoes") continue; if (!loud || hit.speed > loud.speed) loud = hit; }
      if (loud) { if (kind === "dominoes") note(scaleNote(Math.floor(loud.index / 120 * 20)), 0.3 + loud.speed / 14, 0.55); else note(160 + (loud.index * 53) % 190, loud.speed / 22, 0.16); } count(); return true;
    }
    if (cradle) { cradle.run(dt, grip?.bead ?? -1); for (const { speed } of cradle.clicks.splice(0)) note(1380, speed / 9, 0.13); picture.setCradle(cradle.angle, cradle.length); return world.gravity > 0 || Boolean(grip); }
    if (kind === "wave") { if (!world.gravity || !host.motion() && phase > 0) return false; phase += dt * swingRate(world.gravity); picture.setWave(lengths.map((_, i) => waveAngle(i, phase)), lengths); const left = Math.ceil((WAVE.seconds - phase % WAVE.seconds) / swingRate(world.gravity)); ui.readout.textContent = `Together again in ${left} s`; return true; }
    if (chaos) {
      if (grip?.end || !world.gravity || !host.motion() && !asked) return Boolean(grip?.end); const was = chaos.split; chaos.run(dt); owed = Math.min(owed + dt, 0.05); const mark_ = owed >= 1 / 120; if (mark_) owed = 0; picture.setChaos(chaos, mark_);
      if (!was && chaos.split) note(scaleNote(7), 0.4, 1.2); ui.readout.textContent = chaos.split ? `They parted after ${chaos.split.toFixed(1)} s` : `Together for ${chaos.time.toFixed(1)} s`; return true;
    }
    if (orbits) {
      clock += dt; if (!host.motion() && !asked) return false; if (!grip?.throwing) orbits.run(dt); picture.syncOrbits(grip?.throwing ? 0 : dt);
      for (const { kind: what, mass } of orbits.events.splice(0)) if (what !== "gone") note(what === "star" ? 110 : scaleNote(3), 0.3 + mass * 0.3, 1.3); const n = orbits.bodies.length, { swallowed } = orbits; ui.readout.textContent = `${n === 1 ? "1 world" : `${n} worlds`}${swallowed ? `, ${swallowed} fell into the star` : ""}`; return true;
    }
    if (silk) { if (silk.still) return false; silk.run(dt); picture.syncSilk(); return true; }
    const was = clock; clock += dt; fall(was); return clock < 12;
  }
  /** How high a thing is on a world, from 1 at the top to 0 on the floor. */
  const heightOf = (w, thing, t) => Math.max(0, 1 - fallenInAir(FALLERS[thing], w.gravity, air ? w.air : 0, Math.max(0, t)) / DROP);
  function fall(was = clock) {
    const t = Math.max(0, clock), ends = RACERS.map(w => ["ball", "feather"].map(thing => fallTimeInAir(FALLERS[thing], DROP, w.gravity, air ? w.air : 0)));
    picture.setRace(RACERS.map(w => heightOf(w, "ball", t)), RACERS.map(w => ({ h: heightOf(w, "feather", t), sway: air && t > 0 ? Math.min(1, w.air / 0.8) * Math.min(1, t) : 0 })), t, (i, n, k) => k * 0.2 > t || k * 0.2 > ends[i][n] ? null : heightOf(RACERS[i], n ? "feather" : "ball", k * 0.2));
    RACERS.forEach((w, i) => { const at = picture.screenOf((i - (RACERS.length - 1) / 2) * RACE.gap + 0.1, RACE.tall + 1.35, 0); tags[i].style.transform = `translate(${Math.round(at.x)}px,${Math.round(at.y)}px) translate(-50%,-50%)`; ends[i].forEach((end, n) => { const cell = tags[i].children[n + 1]; cell.textContent = n ? `Feather ${Math.min(t, end).toFixed(1)} s` : `Ball ${Math.min(t, end).toFixed(1)} s`; cell.toggleAttribute("data-done", t >= end); if (was < end && clock >= end) note(SCALE[i] * (n ? 3 : 2), n ? 0.3 : 0.7, 0.8); }); });
  }

  // --- Fingers: a tap throws or tips, a drag on a piece moves it, a drag
  // anywhere else turns the view, two fingers zoom.
  const fingers = new Map(); let grip = null, moved = 0, wide = 0;
  const spot = e => { const box = ui.canvas.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top]; }, spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  function letGo() { if (grip?.held) { pile?.release(); silk?.release(); } if (grip?.end) chaos.release(); if (grip?.throwing) picture?.aimOrbit(null); grip = null; ui.canvas.classList.remove("holding"); }
  ui.canvas.addEventListener("pointerdown", e => {
    if (!picture) return; ui.canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, spot(e)); due = null; if (fingers.size > 1) { letGo(); wide = spread(); moved = 99; return; } moved = 0; turning = false;
    if (silk) { const { from, way } = picture.sight(...spot(e)); grip = silk.under(from, way, e.pointerType === "mouse" ? 0.3 : 0.55); return; } if (orbits) { const at = picture.level(...spot(e), -0.4); grip = at ? { from: at } : null; return; }
    const at = picture.pick(...spot(e), e.pointerType === "mouse" ? 1.1 : 1.6); grip = at ? { ...at } : null;
  });
  ui.canvas.addEventListener("pointermove", e => {
    const was = fingers.get(e.pointerId), now = spot(e); if (!was) { if (picture && e.pointerType === "mouse" && !e.buttons) ui.canvas.classList.toggle("over", silk ? Boolean((({ from, way }) => silk.under(from, way, 0.3))(picture.sight(...now))) : !["race", "wave", "orbits"].includes(kind) && (picture.pick(...now, 1.2)?.index ?? -1) >= 0); return; } fingers.set(e.pointerId, now);
    if (fingers.size === 2) { const next = spread(); if (wide && next) picture.scale(next / wide); wide = next; return; } const dx = now[0] - was[0], dy = now[1] - was[1]; moved += Math.abs(dx) + Math.abs(dy); if (moved < 8) return;
    if (pile && grip?.index >= 0) { if (!grip.held) { const { position } = pile.bodies[grip.index]; grip.off = [position.x - grip.at[0], position.y - grip.at[1], position.z - grip.at[2]]; grip.held = true; pile.grab(grip.index, [position.x, position.y, position.z]); ui.canvas.classList.add("holding"); } const to = picture.across(...now, grip.at); pile.drag(to.map((n, i) => n + grip.off[i])); return; }
    if (cradle && grip?.index >= 0) { const { index } = grip, x0 = (index - (cradle.balls - 1) / 2) * CRADLE.r * 2.004, to = picture.across(...now, [0, 0, 0]); grip.bead = index; cradle.hold(index, Math.max(-1.35, Math.min(1.35, Math.atan2(to[0] - x0, Math.max(0.3, CRADLE.top - to[1]))))); picture.setCradle(cradle.angle, cradle.length); picture.touch(); ui.canvas.classList.add("holding"); return; }
    if (chaos && grip?.index >= 0) { const to = picture.across(...now, [0, 0, 0]); grip.end = asked = true; chaos.hold(to[0], to[1] - PIVOT); picture.fade(); picture.setChaos(chaos, false); picture.touch(); ui.canvas.classList.add("holding"); return; }
    if (silk && grip) { if (!grip.held) { grip.held = true; silk.grab(grip.index); ui.canvas.classList.add("holding"); } silk.drag(picture.across(...now, grip.at)); return; }
    if (orbits && grip) { const to = picture.level(...now, -0.4); if (!to) return; grip.throwing = asked = true; grip.speed = [(to[0] - grip.from[0]) * 0.6, (to[1] - grip.from[1]) * 0.6]; picture.aimOrbit(orbits.path(...grip.from, ...grip.speed)); return; }
    picture.swing(-dx * 0.006, dy * 0.005);
  });
  const lift = e => {
    const one = fingers.size === 1; if (!fingers.delete(e.pointerId)) return; 
    if (orbits && one && grip && e.type === "pointerup") { asked = true; const mass = 0.25 + Math.random() ** 2 * 1.5; if (grip.throwing) orbits.add(...grip.from, ...grip.speed, mass); else if (moved < 8) orbits.circle(...grip.from, mass); note(scaleNote(6), 0.4, 0.9); }
    if (one && moved < 8 && e.type === "pointerup" && pile) { const to = grip?.at ?? picture.ahead(...spot(e)); if (kind !== "dominoes") throwAt(picture.hand(), to); else if (grip?.index >= 0 && grip.index < pile.count) { const { turn } = pieces[grip.index], from = picture.hand(), away = Math.sin(turn) * (to[0] - from[0]) + Math.cos(turn) * (to[2] - from[2]); tip(grip.index, away < 0 ? -1 : 1); } } letGo();
  };
  for (const name of ["pointerup", "pointercancel"]) ui.canvas.addEventListener(name, lift);
  ui.canvas.addEventListener("wheel", e => { e.preventDefault(); picture?.scale(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.003)); }, { passive: false });
  ui.act.addEventListener("click", () => { hush(); doIt(); }); ui.back.addEventListener("click", turnBack); ui.reset.addEventListener("click", () => { hush(); if (picture) { build(); mark(); } say(sceneById(kind).hint); });
  ui.wind.addEventListener("click", () => { wind = !wind; silk?.setWind(wind ? 26 : 0); mark(); }); ui.air.addEventListener("click", () => { air = !air; hush(); if (picture) build(); mark(); say(air ? "Air on. It holds the feather up." : "No air. Everything falls at the same speed."); });
   ui.slow.addEventListener("click", () => { slow = !slow; mark(); }); ui.close.addEventListener("click", () => root.close());
  root.addEventListener("keydown", e => { const turn = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key]; if (turn && e.target.tagName !== "BUTTON") { picture?.swing(...turn); e.preventDefault(); } });
  root.addEventListener("close", () => { picture?.stop(); hush(); fingers.clear(); letGo(); if (sound) { void sound.audio.close(); sound = null; } });

  /** Leave the scene the space that the words and buttons do not take. */
  function room() {
    if (!picture || !root.open) return; const tall = root.clientHeight, foot = tall - root.querySelector(".pulse-foot").offsetTop; root.style.setProperty("--physics-foot", `${foot}px`);
    // On a narrow window both lists are rows above the buttons.
    const rows = getComputedStyle(ui.toys).flexDirection === "row", low = rows ? ui.toys.offsetHeight + (ui.gravity.offsetHeight ? ui.gravity.offsetHeight + 6 : 0) + 6 : 0; root.style.setProperty("--physics-low", `${ui.gravity.offsetHeight ? ui.gravity.offsetHeight + 6 : 0}px`);
    const left = rows ? 0 : ui.toys.offsetWidth, right = rows ? 0 : ui.gravity.offsetWidth; root.style.setProperty("--physics-side", `${(left - right) / 2}px`); root.style.setProperty("--physics-lists", `${left + right}px`);
    picture.setFree({ top: 104, bottom: foot + low, left, right: right * 0.85 });
  }
  // The buttons too: in a longer language they take another row, and covered the one with the planets.
  const sized = new ResizeObserver(room); for (const part of [root, root.querySelector(".pulse-foot"), ui.toys, ui.gravity]) sized.observe(part); addEventListener("resize", room);
  async function wake() {
    if (!picture && !failed) { loading ??= takeBack(ui.canvas).then(() => createPhysicsScene(ui.canvas, { phone: host.phone })); try { picture = await loading; } catch { failed = true; root.dataset.scene = "off"; say("This device could not draw the playground."); return false; } }
    if (!picture || !root.open) return false; room(); requestAnimationFrame(room); return true; // Once more when the buttons of this thing stand.
  }
  /** Open on a request from parsePhysicsRequest; returns the words that stay
   * in the conversation. */
  function open(request = {}, { tell = false, aloud = host.autoSpeak() } = {}) {
    if (!root.open) root.showModal(); talk++; kind = request.scene ?? "temple"; world = worldById(request.world ?? "earth"); slow = asked = wind = false; air = true; mark(); const words = physicsAnswer({ scene: kind, world: world.id }), mine = talk; say(words);
    void wake().then(async ready => {
      if (!ready) return; show(kind, { act: false, instant: true }); await picture.ready(); if (!picture || !root.open) return; picture.start({ tick, motion: host.motion, voice: host.voiceLevel }); const first = picture; void host.wait(900).then(() => { if (picture === first && root.open) void first.warm({ orbits: createOrbits({ dust: host.phone ? 600 : 5200 }), chaos: createChaos({ gravity: 9.81 }), silk: createSilk({ gravity: 9.81, many: host.phone ? 31 : 61, edge: VIEWS.silk.plate }) }); }); if (mine !== talk) return; const start = () => { if (mine === talk && root.open && ["tower", "temple", "dominoes", "cradle"].includes(kind) && host.motion()) due = { at: 0.6, run: doIt }; };
      if (tell && aloud) void Promise.race([host.speak(words), host.wait(16000)]).then(start); else if (tell) void host.wait(Math.min(3500, readingTime(words))).then(start);
    });
    return words;
  }
  restWhenClosed(root, ui.canvas, () => { if (!picture) return false; picture.dispose(); pile = pieces = cradle = chaos = orbits = silk = null; picture = loading = null; return true; });
  mark(); return Object.freeze({ open, close: () => root.close(), get isOpen() { return root.open; }, get state() { return { kind, world: world.id, down, balls: pile ? pile.bodies.length - pile.count : 0, still: pile?.still ?? silk?.still ?? null, waiting: picture?.waiting ?? true, waited: picture?.waited ?? null, past: pile?.past ?? 0, turning: Boolean(turning), split: chaos?.split ?? 0, worlds: orbits?.bodies.length ?? 0, phase, ready: Boolean(picture) }; } });
}
