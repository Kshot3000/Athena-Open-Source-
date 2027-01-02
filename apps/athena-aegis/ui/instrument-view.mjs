/**
 * PLAY-1: the "Instruments" view. The owner plays by touch, mouse, letter keys
 * or a MIDI keyboard. Athena answers with her own notes, teaches a tune, or
 * plays one. Sound and her answers are made on this device.
 */
import { createInstrumentScene, TINTS } from "./instrument-scene.mjs";
import { createSound, FOLDER } from "./instrument-sound.mjs";
import { INSTRUMENTS, LETTERS, TUNES, chordName, fitsStrings, instrumentById, isBlack, noteName, playAnswer, toPhrase, tuneById, tuneNotes } from "./instrument-source.mjs";
import { createGenie, createMind, goOn, keyOf, readWeights, toEvents, toNotes } from "./instrument-minds.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";
import { createViewPace } from "./pace.mjs";

const MODES = [["free", "Free play"], ["duet", "Duet"], ["easy", "Easy keys"], ["teach", "Teach me"], ["listen", "Play for me"]], STEP = .125, PAUSE = 1300, LEAD = 2.6, REST = 6, WHITE = new Set([0, 2, 4, 5, 7, 9, 11]);
const DOWN = { free: "Play with your fingers, the mouse or the letter keys A to K.", duet: "Play a few notes, then pause. I will answer.", easy: "Press the eight colors in any order. I choose keys that fit.", none: "" };

export function createInstruments(root, host) {
  const document = root.ownerDocument, ui = Object.fromEntries([...root.querySelectorAll("[data-play]")].map(node => [node.dataset.play, node])), sound = createSound({ quiet: () => host.voiceLevel() > .02 ? .4 : 1 });
  let rate = 1, hearing = null, picture = null, loading = null, failed = false, frame = 0, kind = INSTRUMENTS[0], mode = "free", tune = "ode", base = 48, playable = false, minds = {}, midi = null;
  const held = new Map(), timers = new Set(); let played = [], kept = [], laid = "", pause = 0, run = 0, lesson = null;
  const say = words => { if (ui.status.textContent !== words) ui.status.textContent = words; }, later = (ms, act) => { const id = setTimeout(() => { timers.delete(id); act(); }, ms); timers.add(id); return id; }, now = () => performance.now() / 1000;
  const button = (text, act, id) => { const node = document.createElement("button"); node.type = "button"; node.textContent = text; if (id) node.dataset.id = id; node.addEventListener("click", act); return node; };
  ui.kinds.replaceChildren(...INSTRUMENTS.map(i => button(i.name, () => void setKind(i.id), i.id))); ui.modes.replaceChildren(...MODES.map(([id, name]) => button(name, () => begin(id), id)));
  ui.tune.replaceChildren(...TUNES.map(t => { const node = document.createElement("option"); node.value = t.id; node.textContent = t.name; return node; }));
  ui.pads.replaceChildren(...TINTS.pads.map((tint, i) => { const node = document.createElement("button"); node.type = "button"; node.style.setProperty("--tint", `rgb(${tint.map(v => Math.round(v * 255)).join(" ")})`); node.setAttribute("aria-label", `Key ${i + 1} of 8`); node.dataset.pad = i; node.append(String(i + 1)); return node; }));

  function mark() {
    for (const [box, id] of [[ui.kinds, kind.id], [ui.modes, mode]]) for (const node of box.children) node.setAttribute("aria-pressed", String(node.dataset.id === id)); root.dataset.mode = mode; for (const box of [ui.kinds, ui.modes]) { const on = box.querySelector("[aria-pressed=true]"); if (on && box.scrollWidth > box.clientWidth) box.scrollLeft = on.offsetLeft - box.offsetLeft - 60; }
    ui.pads.hidden = mode !== "easy"; ui.tunes.hidden = mode !== "teach" && mode !== "listen"; ui.tune.value = tune; ui.shift.hidden = mode === "easy" || mode === "teach" || mode === "listen"; keepable();
  }
  /** "Hear it back" is there once there is something to hear. */
  const keepable = () => { ui.back.hidden = mode !== "free" || kept.length < 2; };
  const narrow = () => ui.canvas.clientWidth < 760;
  /** Which keys are on screen: from a C, or all that a tune needs. */
  function lay() {
    if (!picture) return; const count = narrow() ? 10 : 22; let from = base, to;
    if (mode === "easy") { [from, to] = narrow() ? [48, 84] : [36, 96]; from = Math.max(from, kind.low); to = Math.min(to, kind.high); }
    else if (mode === "teach" || mode === "listen") { const { melody } = tuneNotes(tune), up = lift(), all = melody.map(n => n.pitch + up); from = Math.min(...all); to = Math.max(...all); if (mode === "listen" && !narrow()) { from = Math.min(from, 36); } while (whites(from, to) < (narrow() ? 8 : 15)) { if (to < kind.high) to++; if (whites(from, to) < (narrow() ? 8 : 15) && from > kind.low) from--; } from = Math.max(from, kind.low); }
    else { from = Math.max(kind.low, Math.min(base, kind.high - 12)); to = from; while (whites(from, to) < count && to < kind.high) to++; while (whites(from, to) < count && from > kind.low) from--; }
    while (isBlack(from)) from--; while (isBlack(to)) to++; const next = `${from} ${to} ${kind.id}`; if (next !== laid) { laid = next; picture.lay(from, to, { asStrings: Boolean(kind.strings), showNames: whites(from, to) < 30, kind: kind.id }); } shape(); ui.canvas.setAttribute("aria-label", `${kind.name}, from ${noteName(from)} to ${noteName(to)}. Letter keys A to K play it.`);
  }
  const whites = (from, to) => { let n = 0; for (let p = from; p <= to; p++) if (!isBlack(p)) n++; return n; };
  function shape() { if (!picture || !root.open) return; const top = (mode === "easy" ? ui.pads : ui.foot).offsetTop; picture.size(ui.canvas.clientWidth, ui.canvas.clientHeight, Math.min(.6, Math.max(.05, (ui.canvas.clientHeight - top + 32) / ui.canvas.clientHeight)), pace.sharpness, ui.status.offsetTop + ui.status.offsetHeight + 8); wake(); }
  /** Octaves that bring a tune into what the instrument can play. */
  const lift = () => { const all = tuneNotes(tune).melody.map(n => n.pitch); let up = 0; while (Math.min(...all) + up < kind.low) up += 12; while (Math.max(...all) + up > kind.high) up -= 12; return up; };

  const pace = createViewPace(() => shape());
  function loop(time) { frame = 0; if (!root.open || !picture) return; if (!pace.due(time)) return wake(); if (lesson) advance(time / 1000); if (picture.draw(time) || lesson) wake(); }
  const wake = () => { frame ||= requestAnimationFrame(loop); };

  // --- One note, whoever plays it.
  function start(pitch, tint, force) { const end = sound.play(kind, pitch, force), bar = picture?.strike(pitch, tint, { force }); wake(); return { pitch, stop() { end(); picture?.release(pitch, bar); wake(); } }; }
  function press(id, pitch, force = .7, tint = TINTS.mine) {
    if (held.has(id) || pitch < kind.low || pitch > kind.high || !playable) return; if (run && (mode === "duet" || mode === "free")) hush(); const own = { pitch, on: now(), off: null, force }; held.set(id, { ...start(pitch, tint, force), own }); clearTimeout(pause);
    if (mode === "duet") played.push(own); if (mode === "teach") heard(pitch); if (mode === "free") keep(own);
  }
  /** Free play: name the chord, and remember what was played since the last long rest. */
  function keep(own) {
    const before = kept.at(-1); if (before && own.on - (before.off ?? own.on) > REST) kept = []; kept.push(own); if (kept.length > 2000) kept.shift(); keepable();
    name([...held.values()].map(one => one.pitch));
  }
  /** What sounds, in large letters above the keys: a note, or a whole chord. */
  let quiet = 0; function name(pitches) {
    const words = chordName(pitches) || [...new Set(pitches.sort((a, b) => a - b).map(noteName))].slice(-6).join("  "); clearTimeout(quiet); if (!words) { quiet = setTimeout(() => { ui.heard.dataset.on = "false"; }, 1600); return; } ui.heard.textContent = words; ui.heard.dataset.on = "true";
  }
  function hearBack() {
    letGo(); const from = kept[0]?.on ?? 0, notes = kept.map(n => ({ pitch: n.pitch, at: n.on - from, long: Math.max(.08, (n.off ?? n.on + .4) - n.on), force: n.force })); if (notes.length < 2) return; say("This is what you played."); perform(notes, 1, { tint: TINTS.mine, done: () => say(DOWN.free) });
  }
  function lift1(id) { const one = held.get(id); if (!one) return; held.delete(id); one.stop(); one.own.off = now(); if (mode === "free" && !held.size) name([]); if (mode === "duet" && !held.size && played.length) { clearTimeout(pause); pause = later(PAUSE, () => void answer()); } }
  function letGo() { for (const id of [...held.keys()]) lift1(id); }
  /** Stop what she plays. */
  function hush() { run++; for (const id of timers) clearTimeout(id); timers.clear(); for (const n of hers) n.stop(); hers.clear(); run = 0; picture?.hint([]); }
  const hers = new Set();
  /** Her own notes: [{ pitch, at, long, soft }] in steps. */
  function perform(notes, step, { done, tint = TINTS.hers } = {}) {
    hush(); const mine = run = ++turn; let end = 0; const begin = now() + .05; hearing = { notes, step, begin, more: { done, tint } };
    for (const n of notes) { if (n.pitch < kind.low || n.pitch > kind.high) continue; end = Math.max(end, (n.at + n.long) * step); later((n.at * step + begin - now()) * 1000, () => { if (run !== mine) return; const one = start(n.pitch, n.soft ? TINTS.soft : tint, n.force ?? (n.soft ? .32 : .62 + .1 * (n.at % 16 === 0) + .05 * Math.random())); hers.add(one); later(Math.max(.06, n.long * step - .03) * 1000, () => { one.stop(); hers.delete(one); }); }); }
    later((end + .5) * 1000, () => { if (run !== mine) return; run = 0; done?.(); });
  }
  let turn = 0;

  // --- Duet: she goes on from what she heard.
  const mind = async (name, make) => minds[name] ??= fetch(`${FOLDER}${name}.bin`).then(a => a.arrayBuffer()).then(b => make(readWeights(b))).catch(error => { delete minds[name]; throw error; });
  async function answer() {
    const phrase = toPhrase(played, STEP); if (!phrase) { played = []; return; } if (played.length < 2) { say("A little more. Two notes or more."); return; } const count = played.length; say("Listening…");
    try {
      const brain = await mind("melody", createMind), key = keyOf(phrase.notes.map(n => n.pitch)), events = await goOn(brain, toEvents(phrase.notes, phrase.steps), 32, { scale: key.scale }); if (mode !== "duet" || played.length !== count || held.size || !root.open) return;
      let notes = toNotes(events).map(n => ({ ...n, pitch: n.pitch - phrase.shift })); if (notes.length < 2) notes = phrase.notes.map(n => ({ ...n, pitch: n.pitch - phrase.shift })).reverse().map((n, i) => ({ ...n, at: i * 2, long: 2 })); const from = notes[0].at; notes = notes.map(n => ({ ...n, at: n.at - from, long: Math.min(n.long, 8) })); played = [];
      say(`My turn, in ${key.name}.`); perform(notes, STEP, { done: () => { if (mode === "duet") say("Your turn."); } });
    } catch { say("I could not think of an answer. Please try again."); }
  }

  // --- Easy keys: eight buttons, and a model that knows how pianists play.
  let genie = null; async function pad(i, id) {
    genie ??= await mind("genie", createGenie); if (mode !== "easy" || !playable) return; const [low, high] = picture?.range ?? [kind.low, kind.high]; const key = genie.press(i, now(), { low: Math.max(low, kind.low) - 21, high: Math.min(high, kind.high) - 21, scale: WHITE });
    if (padsDown.has(id)) press(id, key + 21, .72, TINTS.pads[i]);
  }
  const padsDown = new Set();
  function padDown(i, id) { padsDown.add(id); ui.pads.children[i].classList.add("on"); void pad(i, id); } function padUp(i, id) { padsDown.delete(id); ui.pads.children[i].classList.remove("on"); lift1(id); }
  ui.pads.addEventListener("pointerdown", e => { const i = e.target.closest("[data-pad]")?.dataset.pad; if (i === undefined) return; e.preventDefault(); const id = `pad${e.pointerId}`, node = e.target.closest("[data-pad]"); node.releasePointerCapture?.(e.pointerId); padDown(Number(i), id); const up = () => { padUp(Number(i), id); document.removeEventListener("pointerup", up); document.removeEventListener("pointercancel", up); }; document.addEventListener("pointerup", up); document.addEventListener("pointercancel", up); });

  // --- Teach me: light comes down to the next key and waits for it.
  function teach() {
    const { melody, step } = tuneNotes(tune), up = lift(); lesson = { notes: melody.map(n => ({ pitch: n.pitch + up, at: n.at * step * 1.35, long: n.long * step * 1.35 })), next: 0, clock: -LEAD, last: 0, good: 0, missed: 0 }; say(`${tuneById(tune).name}. Press the key the light falls on.`); wake();
  }
  function advance(time) {
    const l = lesson, dt = l.last ? Math.min(.05, time - l.last) : 0; l.last = time; const due = l.notes[l.next]; if (due) l.clock = Math.min(due.at, l.clock + dt * rate); else l.clock += dt;
    picture.fall(l.notes.slice(Math.max(0, l.next)).filter(n => n.at - l.clock < 5).map((n, i) => ({ pitch: n.pitch, y0: (n.at - l.clock) * picture.PACE, y1: (n.at + n.long * .92 - l.clock) * picture.PACE, tint: i ? TINTS.mine : TINTS.next, much: i ? .55 : 1 })));
    if (due && l.hinted !== l.next && due.at - l.clock < 1) { l.hinted = l.next; picture.hint([due.pitch]); say(`Next: ${noteName(due.pitch)}`); }
  }
  function heard(pitch) {
    const l = lesson; if (!l) return; const due = l.notes[l.next]; if (!due) return; if (pitch !== due.pitch) { l.missed++; return; } if (due.at - l.clock > 1.2) return; l.good++; l.next++; l.clock = Math.max(l.clock, due.at); picture?.hint([]);
    if (l.next === l.notes.length) { lesson = null; picture?.fall([]); picture?.hint([]); const words = l.missed ? `You played all of ${tuneById(tune).name}. Try it again, or hear it from me.` : `Every note was right. That was ${tuneById(tune).name}.`; say(words); later(900, () => void host.speak(words)); }
  }
  function listen() { const { melody, under, step } = tuneNotes(tune), up = lift(); perform([...melody.map(n => ({ ...n, pitch: n.pitch + up })), ...under.map(n => { let { pitch } = n; while (pitch < kind.low) pitch += 12; return { ...n, pitch }; }).filter(n => !kind.strings || !isBlack(n.pitch))], step / rate, { done: () => say("Shall I teach it to you? Press Teach me.") }); }

  // --- Choices.
  function begin(next, { quiet = false } = {}) {
    hush(); letGo(); clearTimeout(pause); lesson = null; played = []; kept = []; picture?.sweep(); mode = next; ui.heard.dataset.on = "false"; sound.open(); if ((mode === "teach" || mode === "listen") && kind.strings && !fitsStrings(tune)) { void setKind("piano", { again: false }); quiet = false; } mark(); lay(); genie?.forget(); if (mode === "duet") void mind("melody", createMind).catch(() => {}); if (mode === "easy") void mind("genie", createGenie).catch(() => {});
    if (!playable) return; if (mode === "teach") teach(); else if (mode === "listen") { say(`${tuneById(tune).name}, ${tuneById(tune).by}`); listen(); } else if (!quiet) say(mode === "free" && host.phone ? "Play with your fingers. Slide to run along the notes." : DOWN[mode]);
  }
  async function setKind(id, { again = true } = {}) {
    hush(); letGo(); kind = instrumentById(id); base = kind.home + (narrow() && kind.home === 48 ? 12 : 0); playable = false; mark(); say(`Tuning the ${kind.name.toLowerCase()}…`); const want = kind;
    try { await sound.ready(kind); if (want !== kind) return; playable = true; if (again) begin(mode); else { lay(); if (mode === "teach") teach(); else if (mode === "listen") listen(); } } catch { if (want === kind) say(`The recordings of the ${kind.name.toLowerCase()} could not be read.`); }
  }
  ui.tune.addEventListener("change", () => { tune = ui.tune.value; begin(mode); }); ui.again.addEventListener("click", () => begin(mode));
  // PLAY-REAL-1: what is said in the chat while the page is open. Each answers whether it did something.
  const RATES = [.4, .5, .65, .8, 1, 1.25, 1.5];
  function quicken(by) {
    const at = by === 0 ? RATES.indexOf(1) : Math.max(0, Math.min(RATES.length - 1, RATES.indexOf(rate) + by)), was = rate; if (rate === RATES[at]) return false; rate = RATES[at];
    // What sounds now goes on from here, at the new speed.
    if (run && mode === "listen" && hearing) { const { notes, step, begin, more } = hearing, from = Math.max(0, (now() - begin) / step); perform(notes.filter(n => n.at >= from - .5).map(n => ({ ...n, at: Math.max(0, n.at - from) })), step * was / rate, more); }
    return true;
  }
  const can = {
    faster: () => quicken(1), slower: () => quicken(-1), usual: () => quicken(0),
    stop() { if (!run && mode !== "teach" && mode !== "listen") return false; begin("free"); return true; },
    again() { if (!playable || mode !== "teach" && mode !== "listen") return false; begin(mode); return true; },
    back() { if (mode !== "free" || kept.length < 2) return false; hearBack(); return true; },
    turn() { if (mode !== "duet" || played.length < 2) return false; letGo(); clearTimeout(pause); void answer(); return true; },
    higher() { const was = base; octave(1); return base !== was; }, lower() { const was = base; octave(-1); return base !== was; },
  };
  const octave = by => { letGo(); base = Math.max(kind.low - kind.low % 12, Math.min(kind.high - 12, base + by * 12)); lay(); }; ui.back.addEventListener("click", hearBack); ui.lower.addEventListener("click", () => octave(-1)); ui.higher.addEventListener("click", () => octave(1)); ui.close.addEventListener("click", () => root.close());

  // --- Fingers and mouse. Sliding goes from key to key, and strums the harp.
  const spot = e => { const box = ui.canvas.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top]; }, under = new Map();
  ui.canvas.addEventListener("pointerdown", e => { if (!picture || mode === "easy") return; e.preventDefault(); ui.canvas.setPointerCapture(e.pointerId); const hit = picture.pick(...spot(e)); under.set(e.pointerId, hit?.pitch ?? null); if (hit) press(`p${e.pointerId}`, hit.pitch, hit.force); });
  ui.canvas.addEventListener("pointermove", e => { if (!under.has(e.pointerId)) return; for (const step of e.getCoalescedEvents?.() ?? [e]) { const hit = picture.pick(...spot(step)), was = under.get(e.pointerId); if ((hit?.pitch ?? null) === was) continue; under.set(e.pointerId, hit?.pitch ?? null); lift1(`p${e.pointerId}`); if (hit) press(`p${e.pointerId}`, hit.pitch, hit.force); } });
  for (const name of ["pointerup", "pointercancel"]) ui.canvas.addEventListener(name, e => { if (under.delete(e.pointerId)) lift1(`p${e.pointerId}`); });
  // --- Letter keys lie like piano keys; Z and X move by an octave.
  root.addEventListener("keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === "SELECT") return; if (mode === "easy" && /^Digit[1-8]$/.test(e.code)) { if (!e.repeat) padDown(Number(e.code.slice(5)) - 1, e.code); return; } if (mode === "easy" && e.target.dataset?.pad && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); if (!e.repeat) padDown(Number(e.target.dataset.pad), "press"); return; }
    if (e.code === "KeyZ" || e.code === "KeyX") { if (!ui.shift.hidden && !e.repeat) octave(e.code === "KeyZ" ? -1 : 1); return; } const i = LETTERS.indexOf(e.code); if (i < 0 || mode === "easy") return; e.preventDefault(); if (e.repeat) return;
    const [low, high] = picture?.range ?? [base, base + 24]; let from = Math.ceil(low / 12) * 12; if (mode === "teach" && lesson) { const due = lesson.notes[lesson.next]?.pitch ?? from; from = low - low % 12; if (due - from > 17) from += 12; } const pitch = from + i; if (pitch <= high) press(e.code, pitch, .7);
  });
  root.addEventListener("keyup", e => { if (/^Digit[1-8]$/.test(e.code) && mode === "easy") padUp(Number(e.code.slice(5)) - 1, e.code); else if (padsDown.has("press") && (e.key === "Enter" || e.key === " ")) padUp(Number(e.target.dataset?.pad ?? 0), "press"); else lift1(e.code); });
  // --- A real keyboard, when the owner connects one.
  ui.midi.hidden = !host.midi; ui.midi.addEventListener("click", async () => {
    try { midi ??= await host.midi(); const hear = () => { let n = 0; for (const input of midi.inputs.values()) { n++; input.onmidimessage = ({ data: [what, pitch, force] }) => { if (!root.open) return; const on = (what & 0xf0) === 0x90 && force > 0; if (on) press(`m${pitch}`, pitch, force / 127); else if ((what & 0xe0) === 0x80) lift1(`m${pitch}`); }; } return n; }; midi.onstatechange = hear; say(hear() ? "Your keyboard is connected. Play." : "I see no MIDI keyboard. Plug one in and it will work at once."); } catch { midi = null; say("This device did not allow a MIDI keyboard."); }
  });

  new ResizeObserver(() => { if (root.open && picture) lay(); }).observe(ui.canvas);
  root.addEventListener("close", () => { hush(); letGo(); clearTimeout(pause); lesson = null; played = []; kept = []; under.clear(); padsDown.clear(); picture?.sweep(); cancelAnimationFrame(frame); frame = 0; sound.close(); });
  restWhenClosed(root, ui.canvas, () => { if (!picture) return false; picture.dispose(); picture = loading = null; laid = ""; return true; });

  /** Open on a request from parsePlayRequest; returns her words for the chat. */
  function open(request = {}, { tell = false } = {}) {
    if (!root.open) root.showModal(); rate = 1; const next = request.mode ?? "free"; if (request.tune) tune = request.tune; let id = request.instrument || kind.id; if ((next === "teach" || next === "listen") && instrumentById(id).strings && !fitsStrings(tune)) id = "piano"; mode = next; mark(); const words = playAnswer({ mode: next, tune, instrument: id, carols: request.carols }); sound.open();
    void (async () => { if (!picture && !failed) { loading ??= takeBack(ui.canvas).then(() => createInstrumentScene(ui.canvas, { phone: host.phone, motion: host.motion })); try { picture = await loading; } catch { failed = true; root.dataset.scene = "off"; } } if (!root.open) return; lay(); if (tell && next !== "listen" && next !== "free") void host.speak(words); await setKind(id); if (failed) say("This device could not draw the keys. The letter keys still play."); })(); return words;
  }
  mark(); return root.view = Object.freeze({ open, close: () => root.close(), does: what => root.open && Boolean(can[what]?.()), get isOpen() { return root.open; }, get state() { const [low, high] = picture?.range ?? [0, 0]; return { kind: kind.id, mode, tune, low, high, playable, hers: hers.size, playing: Boolean(run), next: lesson?.notes[lesson.next]?.pitch ?? null, left: lesson ? lesson.notes.length - lesson.next : 0, ready: Boolean(picture) }; }, at: pitch => picture?.screenOf(pitch) ?? null });
}
