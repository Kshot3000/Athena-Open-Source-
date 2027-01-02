/**
 * BEAT-MAKER-1: the page. Sixteen squares to a sound; a light runs over them
 * while the beat plays. Steps are given to the sound card a moment ahead, and
 * the light follows the sound. Tone.js is loaded when something is first played.
 */
import { BARS, FASTEST, KITS, MOODS, MOST_BEATS, NOTES, ROWS, SLOWEST, STEPS, STYLES, SWING, barTime, cleanBeat, forget, held, isEmpty, keep, load, newBeat, noteName, stepTime, surprise, titleOf, withStep } from "./beats-logic.mjs";
import { LENGTHS, beatFile, createBand } from "./beats-sound.mjs";
import { hearBeats } from "./beats-source.mjs";

const AHEAD = .18, AHEAD_HIDDEN = 2.6, LOOK = 40, IDS = Object.keys(ROWS);
let engine; /** The program that makes the sounds, loaded once. Its own first choice of a clock is a worker the app's policy refuses, so it is given one with a timer. */
export const tone = () => { globalThis.TONE_SILENCE_LOGGING = true; return engine ??= import("./vendor/tone/tone.min.mjs").then(Tone => { Tone.setContext(new Tone.OfflineContext(1, .1, 44100)); return Tone; }).catch(error => { engine = undefined; throw error; }); };

/**
 * @param host.save(name, bytes) resolves to the file's name, or null when the owner changed their mind
 * @param host.motion() whether pictures may move  @param host.quiet() stops her voice and other music
 * @param host.behind() whether the beat goes on while the window is away
 * @param host.random stands in for chance in the proofs
 */
export function createBeatsView(root, host) {
  const document = root.ownerDocument, view = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-bt]")].map(node => [node.dataset.bt, node])), words = host.translate ?? (text => text), random = host.random ?? Math.random, c = ui.wave.getContext("2d");
  let kept = load(host.storage), starting = false, tab = "drums", half = 0, past = [], length = "one", saying = 0, saving = false, fresh = false;
  let context = null, band = null, bandKit = null, running = false, turn = 0, timer = 0, frame = 0, bar = 0, step = 0, barAt = 0, queue = [], shown = -1, stroke = null, here = [0, 0], opening = null;
  const beat = () => kept.beats[kept.at] ?? null, button = (text, act, about = {}) => { const node = document.createElement("button"); node.type = "button"; node.textContent = text; for (const [key, value] of Object.entries(about)) node.dataset[key] = value; node.addEventListener("click", act); return node; };
  const say = (text = "", tone = "") => { clearTimeout(saying); ui.said.textContent = text; ui.said.dataset.tone = tone; if (text) saying = view.setTimeout(() => { ui.said.textContent = ""; }, 8000); };
  const store = () => { if (!keep(host.storage, kept)) say("There is no room left on this device to keep this.", "error"); }, mark = () => { fresh = false; past.push(JSON.stringify(kept)); if (past.length > 80) past.shift(); };

  /* ---- The squares: made once, then only lit ---- */
  const cells = [], heads = [];
  for (let nr = 0; nr < IDS.length; nr++) {
    const line = document.createElement("div"), head = button("", () => { if (tab === "drums") toggle([IDS[nr]]); }); line.className = "bt-line"; line.setAttribute("role", "group"); head.className = "bt-head"; heads.push(head); line.append(head); cells.push([]);
    for (let at = 0; at < STEPS; at++) { const cell = document.createElement("button"); cell.type = "button"; cell.className = "bt-cell"; cell.dataset.pad = ""; cell.dataset.row = String(nr); cell.dataset.step = String(at); cell.dataset.half = String(at >> 3); cell.tabIndex = -1; cells[nr].push(cell); line.append(cell); } ui.grid.append(line);
  }
  const rowAt = nr => tab === "drums" ? beat().rows[IDS[nr]] : beat().tune[nr], setRow = (nr, value) => { if (tab === "drums") beat().rows[IDS[nr]] = value; else beat().tune[nr] = value; };
  function grid() {
    const now = beat(); if (!now) return; ui.grid.dataset.tab = tab; ui.grid.dataset.half = String(half); ui.grid.toggleAttribute("data-off", tab === "tune" && now.off.includes("tune"));
    for (const [nr, line] of cells.entries()) {
      const id = IDS[nr], name = tab === "drums" ? words(ROWS[id]) : noteName(nr, now.shift), row = rowAt(nr), off = tab === "drums" && now.off.includes(id), head = heads[nr];
      head.textContent = name; head.disabled = tab === "tune"; head.parentNode.dataset.tone = tab === "tune" ? "tune" : id === "bass" || id === "chords" ? id : "drum"; head.parentNode.setAttribute("aria-label", name); head.parentNode.toggleAttribute("data-off", off);
      if (tab === "drums") { head.setAttribute("aria-pressed", String(!off)); head.setAttribute("aria-label", words(off ? `${ROWS[id]} is off` : `${ROWS[id]} is on`)); } else { head.removeAttribute("aria-pressed"); head.removeAttribute("aria-label"); }
      for (const [at, cell] of line.entries()) { cell.setAttribute("aria-pressed", String(row[at] === "x")); cell.setAttribute("aria-label", `${name} ${at + 1}`); cell.tabIndex = nr === here[0] && at === here[1] ? 0 : -1; }
    }
  }
  function render() {
    const now = beat(); starting = starting || !now; root.dataset.state = starting ? "new" : "beat"; root.toggleAttribute("data-running", running && host.motion()); ui.setup.hidden = !starting; ui.main.hidden = ui.side.hidden = ui.acts.hidden = starting; ui.stay.hidden = !now && !past.length; if (starting) return;
    for (const node of ui.tabs.children) node.setAttribute("aria-pressed", String(node.dataset.tab === tab)); for (const node of ui.halves.children) node.setAttribute("aria-pressed", String(Number(node.dataset.half) === half)); ui.hush.hidden = tab !== "tune"; ui.hush.setAttribute("aria-pressed", String(now.off.includes("tune")));
    ui.which.replaceChildren(...kept.beats.map((one, at) => { const option = document.createElement("option"); option.value = String(at); option.textContent = titleOf(kept.beats, one, words); return option; })); ui.which.value = String(kept.at);
    ui.bpm.value = String(now.bpm); ui.bpm.style.setProperty("--full", `${(now.bpm - SLOWEST) / (FASTEST - SLOWEST) * 100}%`); ui.speed.textContent = String(now.bpm); ui.swing.value = String(now.swing); ui.swing.style.setProperty("--full", `${now.swing / SWING * 100}%`); ui.swung.textContent = `${now.swing}%`;
    for (const node of ui.kits.children) node.setAttribute("aria-pressed", String(node.dataset.kit === now.kit)); for (const node of ui.moods.children) node.setAttribute("aria-pressed", String(node.dataset.mood === now.mood)); for (const node of ui.lengths.children) node.setAttribute("aria-pressed", String(node.dataset.length === length));
    ui.shift.textContent = now.shift > 0 ? `+${now.shift}` : String(now.shift).replace("-", "−"); ui.lower.disabled = now.shift <= -6; ui.higher.disabled = now.shift >= 6; ui.undo.disabled = !past.length; ui.save.disabled = saving || isEmpty(now); ui.play.textContent = running ? "Stop" : "Play the beat"; ui.play.setAttribute("aria-pressed", String(running)); grid();
  }
  function change(act) { if (!beat()) return; mark(); act(beat()); store(); render(); }
  const toggle = (ids, off) => change(now => { for (const id of ids) { const quiet = off ?? !now.off.includes(id); now.off = now.off.filter(one => one !== id); if (quiet) now.off.push(id); } });

  /* ---- What is heard ---- */
  async function bandFor(kit) { if (band && bandKit === kit) return band; const Tone = await tone(), next = await createBand(Tone, context, kit, { live: true }), old = band; band = next; bandKit = kit; if (old) { old.quiet(); view.setTimeout(() => old.dispose(), 400); } return band; }
  /** Opens the sound card inside the press that asked for it, which phones insist on. */
  async function ready() { const Tone = await tone(); context ??= new Tone.Context({ latencyHint: "interactive", clockSource: "timeout" }); if (context.state !== "running") await Promise.race([context.resume(), new Promise(done => view.setTimeout(done, 3000))]); return context.state === "running"; }
  function feed() {
    if (!running || !band) return; const now = context.currentTime, until = now + (document.hidden ? AHEAD_HIDDEN : AHEAD);
    for (;;) {
      const mine = beat(); if (!mine) return; const at = barAt + stepTime(mine, step); if (at > until) return;
      // After a pause of the whole page, what was missed is left out, not played in one heap.
      if (at > now - .02) { try { band.step(mine, bar, step, Math.max(at, now + .004)); } catch (error) { console.warn("beat step", error); } queue.push({ at, step, bar }); }
      if (++step === STEPS) { step = 0; barAt += barTime(mine); bar = (bar + 1) % BARS; }
    }
  }
  async function start() {
    if (!beat() || running) return; const mine = ++turn; host.quiet(); running = true; say(""); render(); root.toggleAttribute("data-busy", !band);
    try {
      const open = await ready(); if (mine !== turn) return; if (!open) { stop(); say("Press the gold button to hear the beat."); return; }
      await bandFor(beat().kit); if (mine !== turn) return; const at = context.currentTime + .1; band.loud(at - .02); bar = step = 0; barAt = at; queue = []; feed(); timer = view.setInterval(feed, LOOK); frame = view.requestAnimationFrame(look);
    } catch (error) { if (mine === turn) { console.warn("beat", error); stop(); say("The sound could not be played on this device.", "error"); } } finally { if (mine === turn || !running) root.removeAttribute("data-busy"); }
  }
  function stop() { turn++; running = false; view.clearInterval(timer); view.cancelAnimationFrame(frame); band?.quiet(); queue = []; waves = []; light(-1); root.removeAttribute("data-busy"); c.clearRect(0, 0, ui.wave.width, ui.wave.height); render(); }
  /** A new speed holds from the step that comes next, so nothing jumps. */
  function setSpeed(bpm, quietly = false) { const now = beat(), old = barAt + step * barTime(now) / STEPS; if (quietly) now.bpm = held(bpm); else { mark(); now.bpm = held(bpm); store(); } barAt = old - step * barTime(now) / STEPS; render(); }
  async function setKit(kit) { change(now => { now.kit = kit; }); if (running) try { const mine = turn; root.toggleAttribute("data-busy", true); await bandFor(kit); if (mine !== turn) band.quiet(); } catch (error) { console.warn("kit", error); } finally { root.removeAttribute("data-busy"); } }

  /* ---- What is seen ---- */
  function light(at) { if (at === shown) return; for (const line of cells) { line[shown]?.removeAttribute("data-now"); line[at]?.setAttribute("data-now", ""); } shown = at; for (const node of ui.halves.children) node.toggleAttribute("data-now", at >= 0 && Number(node.dataset.half) === at >> 3); for (const [nr, node] of [...ui.bars.children].entries()) node.toggleAttribute("data-now", at >= 0 && nr === now4); }
  let now4 = 0, waves = [], swept = 0; for (let nr = 0; nr < BARS; nr++) ui.bars.append(document.createElement("i"));
  function look() {
    if (!running || !root.open) return; frame = view.requestAnimationFrame(look); if (!context || !band) return; const raw = context.rawContext, time = context.currentTime - (raw.outputLatency || raw.baseLatency || 0); let to = shown; while (queue.length && queue[0].at <= time) { const next = queue.shift(); to = next.step; now4 = next.bar; } light(to);
    if (!host.motion()) return; const wide = ui.wave.clientWidth, tall = ui.wave.clientHeight, sharp = Math.min(2, view.devicePixelRatio || 1), w = Math.round(wide * sharp), h = Math.round(tall * sharp); if (!w || !h) return; if (ui.wave.width !== w || ui.wave.height !== h) { ui.wave.width = w; ui.wave.height = h; }
    const values = band.wave.getValue();
    // SOUND-SEA-1: the sound runs away over dark water. The newest wave is in front, the ones before it lie behind, smaller and dimmer.
    if (time - swept >= .045 || time < swept) { swept = time; waves.unshift(Array.from({ length: 97 }, (_, nr) => { const at = Math.round(nr / 96 * (values.length - 1)), part = values.slice(Math.max(0, at - 4), at + 5); return Math.max(-1, Math.min(1, 1.7 * part.reduce((sum, value) => sum + value, 0) / part.length)) * Math.sin(Math.PI * nr / 96) ** 1.4; })); waves.length = Math.min(waves.length, 18); }
    c.setTransform(sharp, 0, 0, sharp, 0, 0); c.clearRect(0, 0, wide, tall); c.lineJoin = "round"; const run = Math.min(1, Math.max(0, (time - swept) / .045));
    for (let nr = waves.length - 1; nr >= 0; nr--) {
      const far = (nr + run) / 18, near = 1 / (1 + far * 1.5), width = wide * near, left = (wide - width) / 2, ground = tall * (.16 + .58 * (near - .4) / .6), high = tall * .3 * near, wave = waves[nr], path = new view.Path2D();
      for (let i = 0; i < 97; i++) path.lineTo(left + i / 96 * width, ground - wave[i] * high);
      const under = new view.Path2D(path); under.lineTo(left + width, ground + high); under.lineTo(left, ground + high); under.closePath(); const body = c.createLinearGradient(0, ground - high, 0, ground + high * .9); body.addColorStop(0, `rgb(24 74 150/${.5 * (1 - far)})`); body.addColorStop(1, "rgb(5 14 36/0)"); c.globalCompositeOperation = "destination-out"; c.fillStyle = `rgb(0 0 0/${.55 * (1 - far)})`; c.fill(under); c.globalCompositeOperation = "source-over"; c.fillStyle = body; c.fill(under);
      const tone = c.createLinearGradient(left, 0, left + width, 0), dim = (1 - far) ** 1.6; for (const [at, color] of [[0, "143 224 255/0"], [.2, `143 224 255/${dim * .8}`], [.5, `${nr ? "150 214 255" : "236 250 255"}/${dim}`], [.8, `199 178 255/${dim * .8}`], [1, "199 178 255/0"]]) tone.addColorStop(at, `rgb(${color})`);
      c.strokeStyle = tone; if (!nr) { c.globalAlpha = .22; c.lineWidth = 8; c.stroke(path); c.globalAlpha = 1; } c.lineWidth = nr ? 1.1 : 2; c.stroke(path);
    }
  }

  /* ---- Pressing and painting ---- */
  const cellOf = (x, y) => document.elementFromPoint(x, y)?.closest?.(".bt-cell");
  function paint(cell) { if (!cell || !stroke) return; const nr = Number(cell.dataset.row), at = Number(cell.dataset.step), row = rowAt(nr); if ((row[at] === "x") === stroke.on) return; setRow(nr, withStep(row, at, stroke.on)); cell.setAttribute("aria-pressed", String(stroke.on)); }
  ui.grid.addEventListener("pointerdown", event => { const cell = event.target.closest?.(".bt-cell"); if (!cell || event.button || stroke) return; mark(); stroke = { on: cell.getAttribute("aria-pressed") !== "true", id: event.pointerId }; if (cell.hasPointerCapture?.(event.pointerId)) cell.releasePointerCapture(event.pointerId); here = [Number(cell.dataset.row), Number(cell.dataset.step)]; paint(cell); });
  ui.grid.addEventListener("pointermove", event => { if (stroke?.id === event.pointerId) paint(cellOf(event.clientX, event.clientY)); });
  const done = event => { if (stroke?.id !== event.pointerId) return; stroke = null; store(); render(); }; view.addEventListener("pointerup", done);
  // The finger was scrolling the page after all.
  view.addEventListener("pointercancel", event => { if (stroke?.id !== event.pointerId) return; stroke = null; undo(); });
  // A key and a screen reader only have the click.
  ui.grid.addEventListener("click", event => { const cell = event.target.closest?.(".bt-cell"); if (!cell || event.detail) return; mark(); stroke = { on: cell.getAttribute("aria-pressed") !== "true" }; paint(cell); stroke = null; store(); render(); });
  ui.grid.addEventListener("keydown", event => { const cell = event.target.closest?.(".bt-cell"), way = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[event.key]; if (!cell || !way) return; event.preventDefault(); here = [(Number(cell.dataset.row) + way[0] + cells.length) % cells.length, (Number(cell.dataset.step) + way[1] + STEPS) % STEPS]; half = here[1] >> 3; render(); cells[here[0]][here[1]].focus(); });

  /* ---- Beats, and the way back ---- */
  function undo() { const was = past.pop(); if (!was) return; const { beats, at } = JSON.parse(was); kept.beats = beats.map(cleanBeat).filter(Boolean); kept.at = Math.min(at, Math.max(0, kept.beats.length - 1)); starting = false; if (!beat()) stop(); store(); render(); if (running && beat().kit !== bandKit) void setBand(); }
  const setBand = async () => { try { await bandFor(beat().kit); } catch (error) { console.warn("kit", error); } };
  function begin(id, { mood, bpm } = {}) {
    // A style that was only listened to makes way, so asking often doesn't fill the list.
    const instead = fresh && beat() ? 1 : 0; if (kept.beats.length - instead >= MOST_BEATS) { starting = false; render(); say(`${MOST_BEATS} beats are kept here. Delete one, then start another.`, "error"); return false; }
    const was = running; if (was) stop(); mark(); const next = newBeat(id); if (mood) next.mood = mood; if (bpm) next.bpm = held(bpm); if (instead) kept.beats.splice(kept.at, 1); kept.beats.push(next); fresh = true; kept.at = kept.beats.length - 1; starting = false; tab = "drums"; half = 0; here = [0, 0]; store(); render(); root.scrollTop = 0; return true;
  }
  function another() { change(now => { Object.assign(now, surprise(now, random)); }); if (!running) void start(); }
  function clear() { change(now => { if (tab === "drums") for (const id of IDS) now.rows[id] = ".".repeat(STEPS); else now.tune = NOTES.map(() => ".".repeat(STEPS)); }); }
  async function save() {
    if (saving || !beat() || isEmpty(beat())) return; saving = true; const mine = cleanBeat(beat()), name = titleOf(kept.beats, beat(), words); render(); clearTimeout(saying); ui.said.dataset.tone = ""; ui.said.textContent = "The sound file is being made…";
    try { const Tone = await tone(), bytes = await beatFile(Tone, mine, LENGTHS.find(({ id }) => id === length).seconds), saved = await host.save(`${name}.wav`, bytes); say(saved ? `Saved as ${saved}.` : ""); } catch (error) { console.warn("beat file", error); say("The sound file could not be made. Please try again.", "error"); } finally { saving = false; render(); }
  }

  for (const [id, { name }] of Object.entries(STYLES)) { const node = button(name, () => { if (begin(id)) { void start(); ui.play.focus({ preventScroll: true }); } }, { style: id }); node.translate = false; ui.styles.append(node); } ui.styles.append(button("An empty beat", () => { if (begin(null)) cells[0][0].focus({ preventScroll: true }); }, { style: "empty" }));
  for (const node of ui.styles.children) node.style.setProperty("--thing", `url("./assets/sounds/${node.dataset.style}.webp")`);
  for (const [id, name] of Object.entries(KITS)) ui.kits.append(button(name, () => void setKit(id), { kit: id })); for (const [id, { name }] of Object.entries(MOODS)) ui.moods.append(button(name, () => change(now => { now.mood = id; }), { mood: id })); for (const { id, name } of LENGTHS) ui.lengths.append(button(name, () => { length = id; render(); }, { length: id }));
  for (const node of ui.tabs.children) node.addEventListener("click", () => { tab = node.dataset.tab; render(); }); for (const node of ui.halves.children) node.addEventListener("click", () => { half = Number(node.dataset.half); here = [here[0], here[1] % 8 + half * 8]; render(); });
  // One pull of a slider is one step back.
  for (const [field, act] of [[ui.bpm, value => setSpeed(value, true)], [ui.swing, value => { beat().swing = value; render(); }]]) { let begun = false; field.addEventListener("input", () => { if (!begun) { begun = true; mark(); } act(Number(field.value)); }); field.addEventListener("change", () => { begun = false; store(); render(); }); }
  ui.lower.addEventListener("click", () => change(now => { now.shift = Math.max(-6, now.shift - 1); })); ui.higher.addEventListener("click", () => change(now => { now.shift = Math.min(6, now.shift + 1); })); ui.hush.addEventListener("click", () => toggle(["tune"]));
  ui.play.addEventListener("click", () => { if (running) stop(); else void start(); }); ui.surprise.addEventListener("click", another); ui.clear.addEventListener("click", clear); ui.undo.addEventListener("click", undo); ui.save.addEventListener("click", () => void save());
  ui.which.addEventListener("change", () => { const was = running; if (was) stop(); kept.at = Number(ui.which.value); past = []; fresh = false; store(); render(); if (was) void start(); }); ui.more.addEventListener("click", () => { stop(); starting = true; render(); root.scrollTop = 0; root.querySelector("h2").focus({ preventScroll: true }); }); ui.cancel.addEventListener("click", () => { if (!beat()) return undo(); starting = false; render(); }); // Also the way back from deleting the only beat.
  ui.drop.addEventListener("click", () => { stop(); mark(); kept.beats.splice(kept.at, 1); kept.at = Math.max(0, kept.at - 1); store(); render(); if (beat()) say("The beat is deleted. Undo brings it back."); });
  root.addEventListener("keydown", event => { if (/^(?:INPUT|SELECT)$/.test(event.target.tagName)) return; if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") { event.preventDefault(); undo(); } });
  ui.close.addEventListener("click", () => root.close());
  // The sound card is given back with the page. "close" arrives late: a page that was opened again meanwhile goes on.
  root.addEventListener("close", () => { if (root.open) return; stop(); stroke = null; clearTimeout(opening); opening = view.setTimeout(() => { if (root.open) return; band?.dispose(); band = bandKit = null; const old = context; context = null; void old?.close().catch(() => {}); old?.dispose(); }, 500); });
  document.addEventListener("visibilitychange", () => { if (!running) return; if (document.hidden && !host.behind()) stop(); else feed(); });

  /** Does what was asked for in words. */
  function carry(wish) {
    if (wish.make) { const style = wish.style ?? (wish.other ? null : Object.keys(STYLES)[Math.floor(random() * Object.keys(STYLES).length)]); if (!style) { stop(); starting = true; render(); return null; } if (begin(style, wish)) void start(); return beat(); }
    if (!beat()) return null; if (starting) { starting = false; render(); }
    if (wish.do === "stop") stop(); else if (wish.do === "go") void start(); else if (wish.do === "surprise") another(); else if (wish.do === "undo") undo(); else if (wish.do === "save") void save();
    else if (wish.by) setSpeed(beat().bpm + wish.by); else if (wish.bpm) { if (wish.bpm < SLOWEST || wish.bpm > FASTEST) say(`A beat can go from ${SLOWEST} to ${FASTEST} beats a minute.`, "error"); else setSpeed(wish.bpm); }
    else if (wish.swing) change(now => { now.swing = Math.max(0, Math.min(SWING, now.swing + wish.swing)); }); else if (wish.mood) change(now => { now.mood = wish.mood; }); else if (wish.kit) void setKit(wish.kit); else if (wish.off) toggle(wish.off, true); else if (wish.tab) { tab = wish.tab; render(); }
    // "Add a clap" also puts one in when there is none yet.
    else if (wish.on) { toggle(wish.on, false); const usual = { kick: "x...x...x...x...", snare: "....x.......x...", clap: "....x.......x...", hat: "x.x.x.x.x.x.x.x.", cymbal: "..............x.", wood: ".......x......x.", bass: "x.....x...x.....", chords: "x.......x......." }; for (const id of wish.on) if (usual[id] && wish.on.length === 1 && !beat().rows[id].includes("x")) beat().rows[id] = usual[id]; if (wish.on[0] === "tune" && !beat().tune.some(row => row.includes("x"))) beat().tune = surprise(beat(), random).tune; store(); render(); }
    return beat();
  }
  return {
    get isOpen() { return root.open; }, get running() { return running; }, get beat() { return beat(); }, get shown() { return shown; }, get band() { return band; },
    takesStop: text => running && hearBeats(text)?.do === "stop",
    forget() { stop(); kept = forget(host.storage); past = []; fresh = false; starting = false; render(); },
    /** @param wish from parseBeatRequest. @returns the beat it came to, or null when there is one to pick */
    /** START-OVER-1: every square empty. "Undo that" has them back. */
    empty() { if (!beat() || isEmpty(beat())) return false; if (!root.open) root.showModal(); stop(); change(now => { for (const id of IDS) now.rows[id] = ".".repeat(STEPS); now.tune = NOTES.map(() => ".".repeat(STEPS)); }); return true; },
    open(wish = {}) { if (!root.open) root.showModal(); clearTimeout(opening); starting = !kept.beats.length; say(""); render(); root.scrollTop = 0; root.querySelector("h2").focus({ preventScroll: true }); return wish.make ? carry(wish) : beat(); },
    /** VIEW-NEXT-1: the same words typed in the chat, also after the page was closed. @returns the beat, "stop", or null when it was about something else */
    asked(said) {
      const wish = typeof said === "string" ? hearBeats(said) : said; if (!wish || wish.other || !wish.make && !beat()) return null; if (wish.do === "stop") { stop(); if (root.open) root.close(); return "stop"; }
      if (!root.open) this.open(); starting = false; const limits = wish.bpm && (wish.bpm < SLOWEST || wish.bpm > FASTEST); carry(wish); if (!running && !["undo", "save"].includes(wish.do)) void start(); return { beat: beat(), limits };
    },
    /** Words spoken while the page is open. @returns whether they were for the beat */
    hear(text) { if (!root.open) return false; const wish = hearBeats(text); if (!wish || wish.do === "stop" && !running || wish.other || !wish.make && !beat()) return false; carry(wish); return true; },
  };
}
