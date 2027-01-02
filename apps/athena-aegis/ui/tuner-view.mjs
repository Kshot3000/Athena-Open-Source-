/**
 * TUNER-1: the page. She listens to one string at a time, a light on the arc
 * says how far it is off, and words say which way to turn. The microphone is
 * open only while the button says so; the sound is measured and forgotten.
 */
import { createViewPace } from "./pace.mjs";
import { setWords } from "./language.mjs";
import { NEAR, createFollower, hearPitch, hertzOf, loudness } from "./tuner-pitch.mjs";
import { RINGS, pluck } from "./tuner-sound.mjs";
import { TUNINGS, adviceFor, letterOf, tuningById } from "./tuner-source.mjs";

const SPAN = 50, HALF = 62 * Math.PI / 180, LOOK = 50, ALONE = 120_000, DEAF = 5000;
/**
 * @param host.motion() whether pictures may move  @param host.cannotHear() why the microphone is taken, or ""
 * @param host.quiet() stops everything else that listens or speaks  @param host.changed() the microphone opened or closed
 */
export function createTunerView(root, host) {
  const document = root.ownerDocument, window = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-tuner]")].map(node => [node.dataset.tuner, node])), c = ui.canvas.getContext("2d"), pace = createViewPace(undefined, { watched: true });
  let tuning = TUNINGS[0], follow = createFollower(tuning.strings), ear = null, turn = 0, speaker = null, sounding = null, deaf = 0, heard = null, lastHeard = 0, looked = 0, last = 0, lock = null, told = "";
  let at = 0, glow = 0, swing = [], whole = 0, strum = 0; const done = new Set();
  const button = (words, act) => { const node = document.createElement("button"); node.type = "button"; node.textContent = words; node.addEventListener("click", act); return node; };
  const letter = pitch => letterOf(pitch, tuning.flats), now = () => window.performance.now();

  // ---- what is tuned ----
  const chooser = list => list.map(each => { const node = button(each.of || !list.some(one => one.of) ? each.name : "Standard", () => choose(each.id)); node.dataset.tuning = each.id; return node; });
  ui.kinds.replaceChildren(...chooser(TUNINGS.filter(each => !each.of)));
  for (const node of ui.kinds.children) node.style.setProperty("--thing", `url("./assets/sounds/${node.dataset.tuning}.webp")`);
  ui.ways.replaceChildren(...chooser(TUNINGS.filter(each => each.of === "guitar" || each.id === "guitar")));
  function choose(id) {
    tuning = tuningById(id); follow = createFollower(tuning.strings); done.clear(); hush(); heard = null; swing = (tuning.strings ?? []).map(() => 0);
    for (const node of ui.kinds.children) node.setAttribute("aria-pressed", String(node.dataset.tuning === (tuning.of ?? tuning.id)));
    for (const node of ui.ways.children) node.setAttribute("aria-pressed", String(node.dataset.tuning === tuning.id));
    ui.ways.hidden = (tuning.of ?? tuning.id) !== "guitar"; root.toggleAttribute("data-any", !tuning.strings); root.toggleAttribute("data-bowed", ["violin", "viola", "cello"].includes(tuning.id));
    ui.strings.replaceChildren(...(tuning.strings ?? []).map((pitch, nr) => { const node = button("", () => sound(nr)), name = document.createElement("b"); name.textContent = letter(pitch); name.translate = false; node.append(name); node.setAttribute("aria-label", `String ${tuning.strings.length - nr}: ${letter(pitch)}`); return node; }));
    mark(); say();
  }
  function mark() { for (const [nr, node] of [...ui.strings.children].entries()) { node.toggleAttribute("data-done", done.has(nr)); node.toggleAttribute("data-now", nr === (sounding?.nr ?? heard?.at)); node.setAttribute("aria-pressed", String(follow.pinned === nr)); } }
  /** The two lines in the middle. */
  function say() {
    const all = follow.pinned === null && !!tuning.strings && done.size === tuning.strings.length, [head, line] = sounding ? [letter(sounding.pitch), "This is how it should sound"]
      : heard ? [letter(heard.target), adviceFor(heard, NEAR, !tuning.strings)]
        : told ? ["", told] : all ? ["All in tune", "Check the first string once more: turning one can move the others."]
          : ear ? ["", !tuning.strings ? "Play or sing one note" : follow.pinned === null ? "Play one string" : `Play the ${letter(tuning.strings[follow.pinned])} string`] : ["", tuning.strings ? "Press a string to hear it, or let me listen to yours" : "Let me listen, and I name the note"];
    const won = all && !sounding && !heard && !told; if (won && root.dataset.state !== "all") strum = now();
    setWords(ui.note, head); setWords(ui.advice, line); ui.told.toggleAttribute("data-long", !head); ui.told.toggleAttribute("data-right", !!heard?.right && !sounding); ui.told.toggleAttribute("data-won", won);
    root.dataset.state = won ? "all" : sounding ? "sound" : heard ? heard.right ? "right" : "note" : ear ? "listen" : "still";
  }

  // ---- a string of hers ----
  function hush() { sounding?.stop(); sounding = null; }
  /** Sounds a string, and listens for that one alone. Pressed once more, it listens for all of them again. */
  function sound(nr) {
    if (follow.pinned === nr) { follow.pin(null); hush(); heard = null; mark(); say(); return; }
    hush(); follow.pin(nr); heard = null; told = ""; swing[nr] = 1; ring(tuning.strings[nr], nr);
  }
  function ring(pitch, nr = -1) {
    host.quiet(); host.changed();
    try {
      speaker ??= new window.AudioContext(); if (speaker.state === "suspended") void speaker.resume();
      const tone = pluck(pitch, speaker.sampleRate), buffer = speaker.createBuffer(1, tone.length, speaker.sampleRate), node = speaker.createBufferSource(); buffer.copyToChannel(tone, 0); node.buffer = buffer; node.connect(speaker.destination);
      const mine = sounding = { nr, pitch, stop() { node.onended = null; try { node.stop(); } catch { /* It never began. */ } deaf = now() + 250; } }; deaf = now() + RINGS * 1000 + 250;
      node.onended = () => { if (sounding === mine) { sounding = null; mark(); say(); } }; node.start();
    } catch { told = "The sound could not be played on this device."; }
    mark(); say();
  }

  // ---- the microphone ----
  function label() { setWords(ui.listen, ear ? "Stop listening" : "Start listening"); ui.listen.setAttribute("aria-pressed", String(!!ear)); }
  function stop(why = "") {
    turn++; const was = ear; ear = null; was?.stream?.getTracks().forEach(track => track.stop()); void was?.audio?.close().catch(() => {}); void lock?.release(); lock = null;
    heard = null; told = why; follow.clear(); label(); mark(); say(); if (was) host.changed();
  }
  async function start() {
    const taken = host.cannotHear(); if (taken) return stop(taken); stop(); hush(); host.quiet();
    const mine = ++turn, own = ear = { stream: null, audio: null, look: null, sound: null }; lastHeard = now(); own.since = own.noise = 0; label(); say(); host.changed();
    try {
      // Echo and noise removal take a held note for noise and wipe it out.
      const stream = await window.navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false });
      if (mine !== turn) { stream.getTracks().forEach(track => track.stop()); return; }
      own.stream = stream; const audio = own.audio = new window.AudioContext(); await audio.resume(); if (mine !== turn) { void audio.close().catch(() => {}); return; }
      const look = audio.createAnalyser(); look.fftSize = 2 ** Math.ceil(Math.log2(audio.sampleRate * .08)); audio.createMediaStreamSource(stream).connect(look); own.sound = new Float32Array(look.fftSize); own.look = look; own.since = lastHeard = now();
      for (const track of stream.getAudioTracks()) track.addEventListener("ended", () => { if (mine === turn) stop("The microphone was disconnected."); }, { once: true });
      void window.navigator.wakeLock?.request("screen").then(got => { if (mine === turn && !lock) lock = got; else void got.release(); }, () => {});
    } catch (error) {
      if (mine === turn) stop(error?.name === "NotAllowedError" ? "I may not use the microphone. Allow it in your device's privacy settings. Until then, press a string and tune by ear." : error?.name === "NotFoundError" ? "No microphone was found. You can still press a string and tune by ear." : "The microphone could not be opened.");
    }
  }
  function listen(time) {
    if (!ear?.look || time - looked < LOOK) return; looked = time; const { look, sound, audio } = ear; look.getFloatTimeDomainData(sound);
    // A microphone that is switched off gives nothing at all, not even the room.
    if (!ear.noise && loudness(sound) > 0) { ear.noise = time; if (told) { told = ""; say(); } } else if (!ear.noise && time - ear.since > DEAF && !told) { told = "Nothing comes from the microphone. Is it switched off?"; say(); }
    if (time < deaf) return;
    const strings = tuning.strings, got = hearPitch(sound, audio.sampleRate, strings ? { low: hertzOf(Math.min(...strings) - 5.5), high: hertzOf(Math.max(...strings) + 7) } : {}), next = got && follow.hear(got.hertz, time);
    if (next) {
      heard = next; lastHeard = time; told = ""; if (next.at >= 0) { swing[next.at] = Math.min(1, .35 + loudness(sound) * 6); if (next.done) done.add(next.at); else if (Math.abs(next.cents) > 12) done.delete(next.at); } mark(); say();
    } else if (heard && time - lastHeard > 1600) { heard = null; follow.clear(); mark(); say(); }
    else if (time - lastHeard > ALONE) stop("Nobody played for two minutes, so the microphone is off.");
  }

  // ---- the picture ----
  function measure() {
    const wide = ui.canvas.clientWidth, tall = ui.canvas.clientHeight, sharp = Math.min(2, window.devicePixelRatio || 1) * pace.sharpness, w = Math.round(wide * sharp), h = Math.round(tall * sharp);
    if (ui.canvas.width !== w || ui.canvas.height !== h) { ui.canvas.width = w; ui.canvas.height = h; } return { wide, tall, sharp };
  }
  function light(x, y, size, inner, outer) { const g = c.createRadialGradient(x, y, 0, x, y, size); g.addColorStop(0, inner); g.addColorStop(1, outer); c.fillStyle = g; c.beginPath(); c.arc(x, y, size, 0, 7); c.fill(); }
  let silent = "";
  function draw(gone, time) {
    const { wide, tall, sharp } = measure(); if (!wide || !tall) return; const still = !host.motion(), ease = still ? 1 : 1 - Math.exp(-gone * 9);
    at += ((heard ? Math.max(-SPAN, Math.min(SPAN, heard.cents)) : 0) - at) * ease; const all = root.dataset.state === "all"; glow += ((heard?.right || all ? 1 : 0) - glow) * ease; whole += ((all ? 1 : 0) - whole) * (still ? 1 : 1 - Math.exp(-gone * 3.2));
    // TUNED-1: every string is right, so one hand goes over all of them, and the gold of the gate runs out to both ends.
    if (all && strum && !still) for (const nr of swing.keys()) { const since = time - strum - nr * 90; if (since >= 0 && since < 90) swing[nr] = .8; }
    // Nothing sounds and nothing swings: the same picture is not made again and again.
    const same = !heard && !sounding && Math.abs(at) < .02 && (all ? glow > .99 && whole > .995 : glow < .01 && whole < .005) && swing.every(far => !(far > .01)) ? [all, wide, tall, sharp, tuning.id, [...done], ui.dial.offsetHeight, ui.wires.offsetTop, ui.wires.offsetHeight, ui.strings.offsetLeft, ui.strings.offsetWidth].join(" ") : ""; if (same && same === silent) return; silent = same;
    c.setTransform(sharp, 0, 0, sharp, 0, 0); c.clearRect(0, 0, wide, tall); c.lineCap = "round";
    // The arc: left is too low, right is too high, and the gold gate is where it should be.
    const room = ui.dial.offsetHeight, r = Math.min(wide / 2 / Math.sin(HALF) * .9, room * 1.02), x = wide / 2, y = room * .11 + r, up = -Math.PI / 2, on = cents => up + cents / SPAN * HALF, dot = (angle, far) => [x + Math.cos(angle) * far, y + Math.sin(angle) * far];
    // The two words stand under the ends of the arc.
    const low = `${Math.round(dot(up - HALF, r)[1] + r * .05)}px`, side = `${Math.round(dot(up - HALF, r)[0])}px`; if (ui.ends.style.top !== low || ui.ends.style.left !== side) { ui.ends.style.top = low; ui.ends.style.left = ui.ends.style.right = side; ui.ends.style.setProperty("--room", `${parseFloat(side) + 14}px`); }
    if (glow > .01) { c.globalAlpha = glow; light(x, y - r * .45, r * .54, "rgb(241 204 116/.26)", "rgb(241 204 116/0)"); c.globalAlpha = 1; }
    c.lineWidth = Math.max(2, r * .012); c.strokeStyle = "rgb(150 205 255/.28)"; c.beginPath(); c.arc(x, y, r, up - HALF, up + HALF); c.stroke();
    for (let cents = -SPAN; cents <= SPAN; cents += 5) { if (!cents) continue; const long = cents % 25 === 0 ? .07 : cents % 10 === 0 ? .045 : .025, angle = on(cents); c.lineWidth = Math.max(1.4, r * .006); c.strokeStyle = `rgb(150 205 255/${cents % 10 === 0 ? .6 : .34})`; c.beginPath(); c.moveTo(...dot(angle, r * .97)); c.lineTo(...dot(angle, r * (.97 - long))); c.stroke(); }
    const gold = "#f1cc74"; c.strokeStyle = gold; c.lineWidth = Math.max(4, r * .022); c.beginPath(); c.arc(x, y, r, on(-5), on(5)); c.stroke();
    if (whole > .005) {
      const far = HALF * whole; c.globalAlpha = Math.min(1, whole * 2); c.lineWidth = Math.max(3, r * .016); c.beginPath(); c.arc(x, y, r, up - far, up + far); c.stroke(); c.lineWidth = Math.max(1.4, r * .006);
      for (let cents = -SPAN; cents <= SPAN; cents += 5) { if (!cents || Math.abs(on(cents) - up) > far) continue; c.beginPath(); c.moveTo(...dot(on(cents), r * .97)); c.lineTo(...dot(on(cents), r * (.97 - (cents % 25 === 0 ? .07 : cents % 10 === 0 ? .045 : .025)))); c.stroke(); }
      if (whole < .97) for (const end of [up - far, up + far]) { light(...dot(end, r), r * .09, "rgb(255 236 180/.9)", "rgb(241 204 116/0)"); c.strokeStyle = gold; }
      c.globalAlpha = 1;
    }
    c.strokeStyle = gold; c.lineWidth = Math.max(2.5, r * .011); c.beginPath(); c.moveTo(...dot(up, r * .96)); c.lineTo(...dot(up, r * .86)); c.stroke();
    if (heard) {
      const spot = dot(on(at), r), tone = heard.right ? "241 204 116" : "143 224 255"; c.strokeStyle = `rgb(${tone}/.85)`; c.lineWidth = Math.max(4, r * .02); c.beginPath(); c.arc(x, y, r, Math.min(up, on(at)), Math.max(up, on(at))); c.stroke();
      light(...spot, r * .1, `rgb(${tone}/.75)`, `rgb(${tone}/0)`); c.fillStyle = "#fff"; c.beginPath(); c.arc(...spot, Math.max(6, r * .028), 0, 7); c.fill();
    }
    // The strings, each above its button. The one that sounds swings, a tuned one is gold.
    const from = ui.wires.offsetTop, long = ui.wires.offsetHeight, places = [...ui.strings.children]; if (long < 8) return;
    const thick = nr => { const low = Math.min(...tuning.strings), high = Math.max(...tuning.strings); return 1.3 + 3.2 * (high - tuning.strings[nr]) / (high - low || 1); };
    for (const [nr, place] of places.entries()) {
      const sx = ui.strings.offsetLeft + place.offsetLeft + place.offsetWidth / 2, active = nr === (sounding?.nr ?? heard?.at), golden = done.has(nr); swing[nr] = (swing[nr] ?? 0) * Math.exp(-gone * (active && !sounding ? .8 : 1.7)); const far = still ? 0 : swing[nr] * Math.min(11, place.offsetWidth * .16);
      const tone = golden ? "255 205 100" : active ? "170 226 255" : "222 226 236", bright = golden || active ? 1 : .86;
      if (active) { const g = c.createLinearGradient(sx - 26, 0, sx + 26, 0); g.addColorStop(0, `rgb(${tone}/0)`); g.addColorStop(.5, `rgb(${tone}/.22)`); g.addColorStop(1, `rgb(${tone}/0)`); c.fillStyle = g; c.fillRect(sx - 26, from, 52, long); }
      c.lineWidth = thick(nr); const bend = Math.sin(time / 1000 * (46 + nr * 7)) * far;
      // Its shadow on the wood.
      c.strokeStyle = "rgb(0 0 0/.5)"; c.beginPath(); c.moveTo(sx + 3, from); c.quadraticCurveTo(sx + 4 + bend * 2, from + long / 2, sx + 3, from + long); c.stroke();
      if (far > .6) { c.strokeStyle = `rgb(${tone}/.2)`; for (const side of [-far, far]) { c.beginPath(); c.moveTo(sx, from); c.quadraticCurveTo(sx + side * 2, from + long / 2, sx, from + long); c.stroke(); } }
      c.strokeStyle = `rgb(${tone}/${bright})`; c.beginPath(); c.moveTo(sx, from); c.quadraticCurveTo(sx + bend * 2, from + long / 2, sx, from + long); c.stroke();
    }
    // The bar of bone they run over.
    const bone = c.createLinearGradient(0, from - 1, 0, from + 8); bone.addColorStop(0, "#fffaf0"); bone.addColorStop(.6, "#d9cdb8"); bone.addColorStop(1, "#8f8370"); c.fillStyle = bone; c.fillRect(ui.wires.offsetLeft, from - 1, ui.wires.offsetWidth, 9);
  }
  function loop() {
    if (!root.open) return; pace.next(loop); const time = now(); listen(time); if (!pace.due(time)) return; const gone = Math.min(.2, (time - last) / 1000 || 0); last = time; draw(gone, time);
  }

  /** @param wish {tuning, look} from parseTunerRequest: it listens at once, unless somebody only wants to look. */
  function open(wish = null) {
    stop(); if (wish || !root.open) choose(wish?.tuning ?? tuning.id);
    if (!root.open) { root.showModal(); at = glow = whole = 0; ui.listen.focus({ preventScroll: true }); } pace.stop(); last = now(); pace.next(loop);
    if (wish && !wish.look) void start();
  }
  ui.listen.addEventListener("click", () => { if (ear) stop(); else void start(); });
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { pace.stop(); hush(); stop(); void speaker?.close().catch(() => {}); speaker = null; });
  // Nobody tunes in front of a hidden window, so the microphone does not stay open behind one.
  document.addEventListener("visibilitychange", () => { if (document.hidden && root.open) { hush(); stop(); } });
  window.addEventListener("pagehide", () => { if (ear) stop(); });
  choose(tuning.id); label();
  return Object.freeze({
    open,
    /** PLAY-REAL-1: "play me a low E": the note as it should sound, and that string is the one listened for. */
    tone(pitch) { if (!root.open) return false; const nr = tuning.strings?.indexOf(pitch) ?? -1; hush(); heard = null; told = ""; if (nr >= 0) { if (follow.pinned !== nr) { follow.pin(nr); } swing[nr] = 1; } ring(pitch, nr); return true; },
    get tuning() { return tuning.id; }, get strings() { return tuning.strings; },
    /** What the page shows now: the note, what to do, and how many strings are right. */
    get told() { return heard ? { note: letter(heard.target), advice: adviceFor(heard, NEAR, !tuning.strings), right: Boolean(heard.right) } : null; }, get done() { return done.size; },
    get isOpen() { return root.open; }, get listening() { return !!ear; } });
}
