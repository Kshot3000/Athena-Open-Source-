/**
 * VOICE-NOTES-1: the page. Press Record and talk; what was said is written down
 * while you talk, and afterwards every line takes you to its place in the sound.
 * wavesurfer.js draws the recording (ui/vendor/wavesurfer, BSD-3-Clause), loaded
 * when one is first opened. The microphone is open on this page only.
 * RNNoise (ui/vendor/rnnoise, BSD-3-Clause) takes the noise out when asked to.
 */
import { LOCALE, setWords } from "./language.mjs";
import { peakLevel, LIMITS, PEAKS, clock, fileNameOf, kept, lengthOf, past, titleOf, wordsOf } from "./recorder-source.mjs";
import { createHeights, createStretches, createTake, partsAsPcm, rateFor, samplesOf, wavOf } from "./recorder-sound.mjs";
import { cleanRate, cleanSound, hasVoice, heightsOf, wavAround } from "./recorder-clean.mjs";
import { plainTrouble } from "./trouble.mjs";

const SPEEDS = [1, 1.25, 1.5, 2, .75], SKIP = 10, BLOCK = 512, LEAST = .3;
/**
 * @param host.recordings createRecordings  @param host.transcribe(bytes) words, or it throws
 * @param host.hearing() why nothing can be written down, or ""  @param host.cannotHear() why the microphone is taken, or ""
 */
export function createRecorderView(root, host) {
  const document = root.ownerDocument, window = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-rec]")].map(node => [node.dataset.rec, node])), store = host.recordings, c = ui.live.getContext("2d");
  const make = (tag, className = "", text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; if (act) node.addEventListener("click", act); return node; };
  const own = node => { node.translate = false; return node; };
  let page = "home", take = null, live = null, opening = 0, frame = 0, lock = null;
  let one = null, about = null, surfer = null, regions = null, picked = null, media = null, address = "", turn = 0, speed = 0, sure = 0, until = 0, clockOut = 0;
  // CLEAN-SOUND-1: the sound as it was recorded, the same without its noise, and the work on it.
  let raw = null, clear = null, work = null, cleanNext = false;
  // What she still has to write down, one stretch after the other.
  let line = Promise.resolve(), waiting = 0;

  const say = (text = "", tone = "") => { setWords(ui.said, text); ui.said.dataset.tone = tone; };
  const dated = at => new Date(at).toLocaleString(LOCALE, { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
  const nameOf = entry => titleOf(entry) || dated(entry.at), NO_ROOM = "There is no room left on this device. What was recorded so far is kept.";
  function show(next) {
    page = next; root.dataset.page = next; for (const name of ["home", "making", "one"]) ui[name].hidden = name !== next; ui.all.hidden = next !== "one";
    if (next === "home") drawList();
  }
  function drawList() {
    const all = store.all(); root.toggleAttribute("data-any", all.length > 0); ui.mine.hidden = !all.length;
    ui.list.replaceChildren(...all.map(entry => {
      const item = make("li"), open = button("", () => void openOne(entry.id), "rec-row"), titled = titleOf(entry); open.append(own(make("strong", "", nameOf(entry))));
      const small = make("small"); if (titled) small.append(own(make("span", "", dated(entry.at)))); small.append(own(make("span", "", clock(lengthOf(entry.cuts, 0, entry.seconds))))); open.append(small); item.append(open); return item;
    }));
  }

  // ---- making one ----
  /** @param most seconds after which it ends by itself, or 0 */
  async function record(name = "", most = 0) {
    if (take || live) return; const problem = host.cannotHear() || (store.full ? "There are 200 recordings already. Delete one first." : ""); say(problem, "error"); if (problem) return;
    closeOne(); host.quiet(); const mine = ++opening; ui.record.disabled = true; live = { entry: null, lines: [], pieces: 0, saving: Promise.resolve(), full: false, heard: 0 }; const own = live;
    host.changed();
    try {
      const got = await createTake({ piece: blob => keepPiece(own, blob), stretch: part => hearLive(own, part), lost: () => void finish("The microphone was disconnected. What was said so far is kept.") }, window);
      if (mine !== opening || !root.open) { await got.stop(); return; }
      take = got; own.entry = store.add({ name }); if (!own.entry) { await stopTake(); live = null; say("This device has no room left to keep a recording.", "error"); return; }
      void host.warm(); void window.navigator.wakeLock?.request("screen").then(held => { if (take) lock = held; else void held.release(); }, () => {});
      say([most && `It stops by itself at ${clock(most)}.`, host.hearing()].filter(Boolean).join(" ")); ui.lines.replaceChildren();
      // A timer of its own: nothing is drawn while the window is put away.
      window.clearInterval(clockOut); if (most) clockOut = window.setInterval(() => { if (take === got && take.seconds >= most) void finish(); }, 200);
      setWords(ui.pause, "Pause"); root.removeAttribute("data-paused"); show("making"); ui.done.focus({ preventScroll: true }); window.cancelAnimationFrame(frame); lastDraw = -Infinity; hotUntil = 0; loop();
    } catch (error) {
      if (mine !== opening) return; live = null;
      const why = error?.name === "NotAllowedError" ? "Athena isn't allowed to use the microphone. Allow it in your device's privacy settings, then press Record again." : error?.name === "NotFoundError" ? "No microphone was found. Connect one, then press Record again." : "The microphone could not be opened."; say(why, "error"); host.deaf?.(why); if (page === "making") show("home");
    } finally { if (mine === opening) ui.record.disabled = false; if (!take && live === own) live = null; host.changed(); }
  }
  /** Each piece is on the device before the next one comes, with the list saying how long it is by now. */
  function keepPiece(own, blob) {
    const nr = own.pieces++; own.saving = own.saving.then(async () => {
      if (!own.entry || own.full) return;
      try { await store.sounds.piece(own.entry.id, nr, blob); if (take) store.change(own.entry.id, { seconds: take.seconds }); await describe(own); }
      catch { own.full = true; if (live === own && take) void finish(NO_ROOM); }
    });
  }
  const describe = own => store.sounds.describe(own.entry.id, { peaks: (own.heights ?? take?.heights)?.all ?? new Uint8Array(), lines: own.lines, heard: own.heard });
  /** Something was said: written down in its turn. */
  function hearLive(own, { t, end, audio }) {
    if (host.hearing()) return; waiting++; drawWaiting();
    line = line.then(async () => {
      try { const text = String(await host.transcribe(audio) ?? "").trim(); if (text && own.heard !== null) { own.lines.push({ t, end, text }); if (live === own) { ui.lines.append(spoken(text)); ui.lines.scrollTop = ui.lines.scrollHeight; } } if (own.heard !== null) own.heard = end; }
      // One stretch that failed is tried again when the recording is opened.
      catch { own.heard = null; }
      waiting--; drawWaiting();
    });
  }
  const spoken = text => { const item = make("li"); item.append(own(make("span", "", text))); return item; };
  /** TAPE-3D-1: two reels, and how much of the tape is on the second. They turn with the moment that is heard, so they also turn when the sound is moved by hand. */
  function wind(from, to, at, part) {
    const turning = host.motion?.() ?? true;
    for (const [reel, full, pace] of [[from, 1 - part, 62], [to, part, 74]]) { const [coil, wheel] = reel.children; coil.style.transform = `scale(${(Math.sqrt(.17 + .57 * Math.min(1, Math.max(0, full)))).toFixed(4)})`; if (turning) wheel.style.transform = `rotate(${(at * pace % 360).toFixed(1)}deg)`; }
  }
  let needle = 0;
  function drawWaiting() { ui.writing.hidden = !waiting; }
  async function stopTake() { const was = take; take = null; window.clearInterval(clockOut); void lock?.release().catch(() => {}); lock = null; window.cancelAnimationFrame(frame); await was?.stop(); host.changed(); }
  /** @returns the recording that was made */
  async function finish(why = "") {
    if (!take || !live || live.ending) return null; const own = live, { entry } = own; own.ending = true; own.heights = take.heights; const seconds = take.seconds; ui.done.disabled = ui.pause.disabled = true;
    try {
      await stopTake(); await own.saving;
      if (own.full) why = NO_ROOM;
      if (seconds < LEAST) { await store.remove(entry.id); live = null; show("home"); say(why || "That was too short to keep."); return null; }
      store.change(entry.id, { seconds }); if (why) say(why, "error"); live = null;
      // The last words come a moment after the microphone closed. The page does not wait for them, only its lines do.
      own.after = line.then(async () => {
        const all = own.heard !== null && !host.hearing(); if (all) own.heard = seconds; else if (own.heard === null) own.heard = own.lines.at(-1)?.end ?? 0;
        if (!store.find(entry.id)) return; store.change(entry.id, { first: (own.lines[0]?.text ?? "").slice(0, LIMITS.first) }); await describe(own).catch(() => {});
      });
      if (root.open) {
        if (!why && own.pieces && !take) host.saved?.();
        await openOne(entry.id, { after: own.after, said: why });
      }
      return entry;
    } finally { ui.done.disabled = ui.pause.disabled = false; host.changed(); }
  }
  function pause(why = "") {
    if (!take) return; if (take.paused) take.resume(); else take.pause(); const still = take.paused;
    setWords(ui.pause, still ? "Go on" : "Pause"); root.toggleAttribute("data-paused", still); say(why || (still ? "Paused. The microphone hears nothing now." : ""));
  }
  let lastDraw = -Infinity, hotUntil = 0;
  function loop(now = window.performance.now()) {
    if (!take) return;
    frame = window.requestAnimationFrame(loop);
    const moving = host.motion?.() ?? true;
    // Sample faster than the 20 Hz peak buffer. A paused take needs no scrolling. With motion
    // off, as it also is while another window is in front, the picture is only drawn less often:
    // it is how the owner sees that the microphone hears them.
    if (now - lastDraw < (take.paused ? 400 : moving ? 32 : 150)) return;
    lastDraw = now;
    const level = peakLevel(take.paused ? [] : take.heights.last(Math.round(.3 * PEAKS)));
    if (level.full) hotUntil = now + 1200;
    const hot = !take.paused && now < hotUntil;
    ui.level.value = level.peak; needle += (level.peak - needle) * (level.peak > needle ? .5 : .16); ui.needle.style.transform = `rotate(${(-48 + 96 * needle).toFixed(1)}deg)`;
    if (!take.paused) wind(ui.offReel, ui.onReel, take.seconds, take.seconds / (take.seconds + 240));
    ui.level.setAttribute("aria-valuetext", level.text);
    setWords(ui.warning, hot ? "Input too loud. Move back from the microphone." : "");
    root.toggleAttribute("data-hot", hot);
    setWords(ui.time, clock(take.seconds)); if (take.seconds >= LIMITS.minutes * 60) return void finish("One recording can be an hour long. It is kept.");
    if (take.seconds > 4 && take.heights.last(80).every(high => high === 0) && !take.paused) say("Nothing comes from the microphone. Is it switched off?", "error");
    const wide = ui.live.clientWidth, tall = ui.live.clientHeight, sharp = Math.min(2, window.devicePixelRatio || 1), w = Math.round(wide * sharp), h = Math.round(tall * sharp); if (!w || !h) return;
    if (ui.live.width !== w || ui.live.height !== h) { ui.live.width = w; ui.live.height = h; }
    c.setTransform(sharp, 0, 0, sharp, 0, 0); c.clearRect(0, 0, wide, tall); const step = 7, many = Math.floor(wide / step), bars = take.heights.last(many), from = many - bars.length; c.fillStyle = "rgb(150 205 255/.28)"; for (let nr = 0; nr < from; nr++) c.fillRect(nr * step + 1, tall / 2 - 1, 4, 2);
    for (const [nr, high] of bars.entries()) { const size = Math.max(4, Math.min(1, (high / 255) ** .6 * 1.15) * (tall - 8)), near = (from + nr) / many; c.fillStyle = !take.paused && high === 255 ? "#ff927b" : take.paused ? "rgb(150 205 255/.45)" : near > .985 ? "#f1cc74" : `rgb(143 224 255/${.3 + .7 * near})`; c.beginPath(); c.roundRect((from + nr) * step + 1, (tall - size) / 2, 4, size, 2); c.fill(); }
  }

  // ---- one of them ----
  function closeOne() { turn++; window.clearTimeout(sure); sure = 0; setWords(ui.drop, "Delete"); work?.abort(); raw = clear = work = null; picked = null; surfer?.destroy(); surfer = regions = null; media?.removeAttribute("src"); media = null; if (address) URL.revokeObjectURL(address); address = ""; one = about = null; }
  async function openOne(id, { after = null, said = "", play = false, clean = false, at = 0, cut = false } = {}) {
    closeOne(); const entry = store.find(id); if (!entry) return show("home"); const mine = turn; one = entry; until = 0; say(said, said ? "error" : ""); show("one"); drawOne(); ui.save.disabled = true; ui.words.replaceChildren(); setWords(ui.wordsay, "");
    let sound = null; try { let without; [sound, about, without] = await Promise.all([store.sounds.sound(id), store.sounds.about(id), store.sounds.clean(id).catch(() => null)]); if (mine === turn) { raw = sound; clear = without; } } catch { /* Said below. */ }
    if (mine !== turn) return; ui.playing.hidden = !sound; ui.save.disabled = !sound; if (!sound) { ui.wave.replaceChildren(); return say("The sound of this recording is not on this device.", "error"); }
    about = { peaks: about?.peaks ?? new Uint8Array(), lines: about?.lines ?? [], whole: about?.whole ?? null, heard: about?.heard ?? 0 }; drawWords();
    const [{ default: WaveSurfer }, { default: Regions }] = await Promise.all([import("./vendor/wavesurfer/wavesurfer.mjs"), import("./vendor/wavesurfer/regions.mjs")]); if (mine !== turn) return;
    address = URL.createObjectURL(heardNow()); media = new window.Audio(); media.preload = "auto"; media.src = address; ui.wave.replaceChildren();
    surfer = WaveSurfer.create({ container: ui.wave, media, peaks: [picture()], duration: entry.seconds, height: "auto", normalize: true, barWidth: 3, barGap: 2, barRadius: 3, barMinHeight: 3, barHeight: .84, cursorWidth: 2, cursorColor: "#f1cc74", waveColor: "#6d9fd6", progressColor: "#d9f3ff", dragToSeek: true, hideScrollbar: true });
    regions = surfer.registerPlugin(Regions.create()); surfer.on("timeupdate", passed); surfer.on("play", drawPlay); surfer.on("pause", drawPlay); surfer.on("interaction", () => { until = 0; }); surfer.on("finish", () => { until = 0; surfer?.setTime(past(one.cuts, 0)); }); surfer.on("error", () => { if (mine === turn) say("This sound could not be played on this device.", "error"); });
    speed = 0; drawSpeed(); drawPlay(); drawCuts(); passed(0); drawClean(); if (at) surfer.setTime(past(one.cuts, Math.max(0, at - .2))); if (play) void start(); if (cut) cutting(); if (clean) void cleaned(true);
    if (after) { writing(true); await after; if (mine !== turn) return; about = { ...about, ...await store.sounds.about(id).catch(() => null) }; one = store.find(id) ?? one; writing(false); drawOne(); drawWords(); }
    if (about.heard < entry.seconds - .5) void writeDown(sound, mine);
  }
  function drawOne() { const named = titleOf(one); if (document.activeElement !== ui.name) ui.name.value = named; ui.name.placeholder = dated(one.at); setWords(ui.when, dated(one.at)); setWords(ui.long, clock(lengthOf(one.cuts, 0, one.seconds))); ui.whole.hidden = !one.cuts.length; }
  function drawCuts() {
    if (!regions) return; regions.clearRegions(); picked = null; for (const [start, end] of one.cuts) regions.addRegion({ start, end, drag: false, resize: false, color: "rgb(5 11 24/.86)" });
    ui.cutting.hidden = true; ui.tools.hidden = false; ui.play.classList.add("rec-gold"); root.removeAttribute("data-cutting");
  }
  // ---- without the noise ----
  const isClean = () => !!(one?.clean && clear), heardNow = () => isClean() ? clear.sound : raw;
  function picture() { const peaks = isClean() ? clear.peaks : about.peaks; return Float32Array.from(peaks.length ? peaks : [0], high => (high / 255) ** .7); }
  function drawClean() { setWords(ui.clean, work ? "Stop" : !clear ? "Take the noise out" : isClean() ? "Hear the original" : "Hear it clean"); ui.cleaning.hidden = !work; }
  /** The other sound at the same moment, going on if it was playing. */
  async function swap(on) {
    const mine = turn, at = surfer.getCurrentTime(), playing = surfer.isPlaying(), before = address; store.change(one.id, { clean: on }); one = store.find(one.id); if (playing) surfer.pause();
    address = URL.createObjectURL(heardNow()); const own = media, ready = new Promise(done => { for (const name of ["loadedmetadata", "error"]) own.addEventListener(name, done, { once: true }); }); own.src = address; await ready; URL.revokeObjectURL(before); if (mine !== turn) return;
    surfer.replacePeaks([picture()], one.seconds); drawSpeed(); surfer.setTime(at); drawClean(); if (playing) await start();
  }
  /** @param on true when it was asked for in words: then it is never turned back */
  async function cleaned(on = false) {
    if (!surfer || !raw) return; if (work) { if (!on) { work.abort(); work = null; drawClean(); say(""); } return; }
    if (clear) { if (!on || !isClean()) await swap(!isClean()); return; }
    const mine = turn, { id, seconds } = one, own = work = new AbortController(), still = () => mine === turn && work === own; ui.cleaning.value = 0; drawClean(); say("I'm taking the noise out…");
    try {
      const rate = cleanRate(seconds), { samples, spoken } = await cleanSound(await samplesOf(raw, rate, window), rate, { signal: own.signal, part: part => { if (still()) ui.cleaning.value = part; } }); if (!still()) return;
      // It keeps voices and nothing else, so music or birds would only be gone.
      if (!hasVoice(spoken, seconds)) { say("I hear no voice in it, so I left it as it was."); return; }
      const next = { sound: wavAround(samples, rate), peaks: heightsOf(samples, rate) };
      try { await store.sounds.keepClean(id, next); } catch { if (still()) say("There was no room on this device to keep it.", "error"); return; }
      if (!still()) { if (!store.find(id)) await store.sounds.remove(id); return; } clear = next; work = null; await swap(true); if (mine === turn) say("The noise is out. The original is kept too.");
    } catch { if (still()) say("The noise could not be taken out.", "error"); }
    finally { if (work === own) { work = null; drawClean(); } }
  }
  function drawPlay() { const on = !!surfer?.isPlaying(); setWords(ui.play, on ? "Stop" : "Listen"); ui.play.setAttribute("aria-pressed", String(on)); if (on) host.quiet(); }
  function drawSpeed() { surfer?.setPlaybackRate(SPEEDS[speed], true); setWords(ui.speed, `${SPEEDS[speed]}×`); ui.speed.setAttribute("aria-pressed", String(speed !== 0)); }
  function start() { until = 0; return surfer?.play().catch(() => say("This sound could not be played on this device.", "error")); }
  /** The moment that is heard: cuts are passed over, and its line lights up. */
  function passed(at) {
    if (!one) return; const on = past(one.cuts, at);
    if (until && at >= until) { until = 0; surfer.pause(); }
    else if (on !== at && surfer?.isPlaying()) { if (on >= one.seconds - .05) { surfer.pause(); surfer.setTime(past(one.cuts, 0)); } else surfer.setTime(on); return; }
    wind(ui.fromReel, ui.toReel, at, at / Math.max(.1, one.seconds)); setWords(ui.at, clock(lengthOf(one.cuts, 0, at)));
    const here = about?.lines.findLastIndex(each => each.t <= at + .05) ?? -1; for (const [nr, node] of [...ui.words.children].entries()) { const now = nr === here && at > 0; if (now !== node.hasAttribute("data-now")) { node.toggleAttribute("data-now", now); if (now && surfer?.isPlaying()) node.scrollIntoView({ block: "nearest" }); } }
  }
  function drawWords() {
    ui.words.replaceChildren(...about.lines.map(each => { const item = make("li"), go = button("", () => { until = 0; surfer?.setTime(past(one.cuts, each.t)); void start(); }); go.append(own(make("b", "", clock(lengthOf(one.cuts, 0, each.t)))), own(make("span", "", each.text ?? "…"))); item.append(go); return item; }));
    const any = about.lines.some(each => each.text); ui.copy.hidden = ui.saveWords.hidden = !any; if (!root.hasAttribute("data-writing")) setWords(ui.wordsay, any ? "" : about.heard >= one.seconds - .5 ? "No words were heard in it." : host.hearing()); passed(surfer?.getCurrentTime() ?? 0);
  }
  function writing(on) { root.toggleAttribute("data-writing", on); setWords(ui.wordsay, on ? "I'm writing down what was said…" : ""); }
  const keepAbout = () => about && one ? store.sounds.describe(one.id, about).catch(() => {}) : null;
  /** What was not written down yet: a sound file, or a recording that was broken off. */
  async function writeDown(sound, mine) {
    const problem = host.hearing(); if (problem) return drawWords(); writing(true); const still = () => mine === turn && root.open;
    try {
      const samples = await samplesOf(sound, undefined, window); if (!still()) return; const from = Math.floor(about.heard * 16000), parts = [], cutter = createStretches(part => parts.push(part), about.heard);
      for (let at = from; at < samples.length || parts.length;) {
        while (!parts.length && at < samples.length) { cutter.add(samples.subarray(at, Math.min(samples.length, at + BLOCK))); at += BLOCK; if (at >= samples.length) cutter.rest(); }
        const part = parts.shift(); if (!part) break; const text = String(await host.transcribe(part.audio) ?? "").trim(); if (!still()) return;
        about.heard = part.end; if (text) { const left = lengthOf(one.cuts, part.t, part.end); if (about.whole) about.whole.push({ t: part.t, end: part.end, text }); if (left > part.end - part.t - .05) about.lines.push({ t: part.t, end: part.end, text }); if (!one.first) store.change(one.id, { first: text.slice(0, LIMITS.first) }); drawOne(); drawWords(); }
        await keepAbout();
      }
      about.heard = one.seconds; await keepAbout(); writing(false); drawWords();
    } catch (error) { if (still()) { writing(false); drawWords(); setWords(ui.wordsay, plainTrouble(error) || "The words could not be written down."); } }
    finally { if (mine === turn) root.removeAttribute("data-writing"); }
  }

  // ---- cutting ----
  function cutting() {
    if (!surfer) return; surfer.pause(); const at = past(one.cuts, surfer.getCurrentTime()), long = one.seconds, size = Math.min(long, Math.max(.4, long * .2)), start = Math.min(at, long - size);
    drawCuts(); picked = regions.addRegion({ start, end: start + size, color: "rgb(241 204 116/.3)", minLength: Math.min(.1, long / 4) }); root.setAttribute("data-cutting", ""); ui.cutting.hidden = false; ui.tools.hidden = true; ui.play.classList.remove("rec-gold"); drawPicked(); picked.on("update", drawPicked); ui.from.focus({ preventScroll: true });
  }
  function drawPicked() { if (picked) setWords(ui.picked, `${clock(picked.start)} – ${clock(picked.end)}`); }
  function edge(side) {
    if (!picked) return; const at = surfer.getCurrentTime(), { start, end } = picked;
    if (side === "start") picked.setOptions({ start: at, end: end > at + .1 ? end : Math.min(one.seconds, at + 1) }); else if (at > .1) picked.setOptions({ start: start < at - .1 ? start : Math.max(0, at - 1), end: at }); drawPicked();
  }
  async function cut(rest) {
    if (!picked) return; const { start, end } = picked, wish = rest ? [[0, start], [end, one.seconds]] : [[start, end]], cuts = [...one.cuts, ...wish];
    if (lengthOf(tidy(cuts), 0, one.seconds) < LEAST) return say("Nothing would be left of it.", "error");
    const before = one.cuts, mine = turn; about.whole ??= about.lines.map(each => ({ ...each })); store.change(one.id, { cuts }); one = store.find(one.id); drawCuts(); drawOne(); { const on = past(one.cuts, start); surfer.setTime(on < one.seconds - .05 ? on : past(one.cuts, 0)); } say("Cut. You can bring it back at any time.");
    // Words that were cut are gone at once. A line that lost only a part of its sound is heard again.
    const again = []; about.lines = about.lines.flatMap(each => { const had = lengthOf(before, each.t, each.end), left = lengthOf(one.cuts, each.t, each.end); if (left > had - .05) return [each]; if (left < .5) return []; const next = { ...each, text: null }; again.push(next); return [next]; });
    drawWords(); await firstWords(); await keepAbout(); if (!again.length || mine !== turn) return;
    try {
      const sound = await store.sounds.sound(one.id), samples = host.hearing() ? null : await samplesOf(sound, undefined, window);
      for (const each of again) { if (mine !== turn) return; if (each.text === null) each.text = samples ? String(await host.transcribe(partsAsPcm(samples, kept(one.cuts, each.t, each.end))) ?? "").trim() : ""; }
    } catch { /* Better no words than the ones that were cut. */ }
    if (mine !== turn) return; about.lines = about.lines.filter(each => !again.includes(each) || each.text); drawWords(); await firstWords(); await keepAbout();
  }
  const tidy = cuts => { const sorted = cuts.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]), out = []; for (const [a, b] of sorted) { if (out.length && a <= out.at(-1)[1]) out.at(-1)[1] = Math.max(out.at(-1)[1], b); else out.push([a, b]); } return out; };
  async function firstWords() { store.change(one.id, { first: (about.lines.find(each => each.text)?.text ?? "").slice(0, LIMITS.first) }); one = store.find(one.id) ?? one; drawOne(); }
  async function bringBack() { if (!one.cuts.length) return; store.change(one.id, { cuts: [] }); one = store.find(one.id); if (about.whole) about.lines = about.whole; about.whole = null; drawCuts(); drawOne(); drawWords(); await firstWords(); await keepAbout(); say("It is whole again."); }

  // ---- taking it along ----
  async function fileOfSound(entry, sound) { const rate = rateFor(lengthOf(entry.cuts, 0, entry.seconds)), samples = await samplesOf(sound, rate, window); return host.save(fileNameOf(nameOf(entry), "wav"), wavOf(samples, kept(entry.cuts, 0, samples.length / rate), rate)); }
  const fileOfWords = (entry, { lines }) => host.save(fileNameOf(nameOf(entry), "txt"), new TextEncoder().encode(`${nameOf(entry)}\n${dated(entry.at)}\n\n${wordsOf(lines)}\n`));
  /** RECORDING-TALK-1: a file of one that need not be open. @returns its name, or null when nobody wanted it after all */
  async function saveOne(id, kind) {
    const entry = store.find(id); if (!entry) throw new Error("That recording is not here any more.");
    if (kind === "words") { const about = await store.sounds.about(id); if (!about?.lines?.some(line => line.text)) throw new Error("Nothing is written down in it yet. Open it once, and I write down what is said."); return fileOfWords(entry, about); }
    const clean = entry.clean ? await store.sounds.clean(id).catch(() => null) : null, sound = clean?.sound ?? await store.sounds.sound(id); if (!sound) throw new Error("The sound of this recording is not on this device."); return fileOfSound(entry, sound);
  }
  async function saveSound() {
    const entry = one, mine = turn; ui.save.disabled = true; say("I'm making the file…");
    try { const name = await fileOfSound(entry, heardNow()); if (mine === turn) say(name ? "The sound is saved." : ""); }
    catch (error) { if (mine === turn) say(plainTrouble(error) || "The file could not be made.", "error"); } finally { ui.save.disabled = false; }
  }
  async function saveWords() { try { const name = await fileOfWords(one, about); if (name) say("The words are saved."); } catch (error) { say(plainTrouble(error), "error"); } }
  async function openFile(file) {
    const clean = cleanNext; cleanNext = false; if (!file) return; if (store.full) return say("There are 200 recordings already. Delete one first.", "error"); if (file.size > LIMITS.file) return say("That sound file is too large. The most is 40 MB.", "error");
    closeOne(); const mine = turn; say("I'm opening the file…"); let samples; try { samples = await samplesOf(file, undefined, window); } catch { if (mine === turn) say("That file could not be read as sound. MP3, M4A, FLAC, WAV and OGG work.", "error"); return; }
    if (mine !== turn) return; const seconds = samples.length / 16000; if (seconds < LEAST) return say("There is no sound in that file.", "error"); if (seconds > LIMITS.minutes * 60) return say("That is longer than an hour. Cut it into shorter files first.", "error");
    const heights = createHeights(); for (let at = 0; at < samples.length; at += 16000) heights.add(samples.subarray(at, at + 16000)); const entry = store.add({ name: file.name.replace(/\.[^.]{1,5}$/, "").replace(/[_\s]+/g, " ").trim(), seconds });
    try { if (!entry) throw new Error(); await store.sounds.piece(entry.id, 0, new Blob([file], { type: file.type || "audio/mpeg" })); await store.sounds.describe(entry.id, { peaks: heights.all, lines: [], heard: 0 }); }
    catch { if (entry) await store.remove(entry.id); if (mine === turn) { show("home"); say("There was no room on this device to keep it.", "error"); } return; }
    if (mine === turn) await openOne(entry.id, { clean });
  }
  async function drop() {
    if (!sure) { setWords(ui.drop, "Delete it for good?"); sure = window.setTimeout(() => { sure = 0; setWords(ui.drop, "Delete"); }, 5000); return; }
    const { id } = one; closeOne(); await store.remove(id); show("home"); say("Deleted."); ui.record.focus({ preventScroll: true });
  }

  /** @param wish from parseRecorderRequest */
  function open(wish = { do: "open" }) {
    if (!root.open) { root.showModal(); root.scrollTop = 0; if (!take) { show("home"); say(""); } void store.tidy().catch(() => {}); } if (take) return; cleanNext = false;
    if (wish.do === "record") return void record(wish.name, wish.most); if (wish.do === "one") return void openOne(wish.id, wish); const [last] = store.all(); if (wish.do === "last" && last) return void openOne(last.id, { play: true }); if (wish.do === "clean" && last) return void openOne(last.id, { clean: true });
    cleanNext = /^clean/.test(wish.do);
    if (page !== "home") { closeOne(); show("home"); say(""); } (wish.do === "file" || cleanNext ? ui.toFile : ui.record).focus({ preventScroll: true });
  }
  ui.record.addEventListener("click", () => void record()); ui.toFile.addEventListener("click", () => ui.file.click()); ui.file.addEventListener("change", () => { const [file] = ui.file.files; ui.file.value = ""; void openFile(file); });
  ui.pause.addEventListener("click", () => pause()); ui.done.addEventListener("click", () => void finish());
  ui.all.addEventListener("click", () => { closeOne(); show("home"); say(""); ui.record.focus({ preventScroll: true }); });
  ui.play.addEventListener("click", () => { if (surfer?.isPlaying()) surfer.pause(); else void start(); });
  const skip = by => { if (!surfer) return; until = 0; const at = Math.max(0, Math.min(one.seconds - .05, surfer.getCurrentTime() + by)); surfer.setTime(by < 0 ? one.cuts.find(([a, b]) => at >= a && at < b)?.[0] || past(one.cuts, at) : past(one.cuts, at)); };
  ui.back.addEventListener("click", () => skip(-SKIP)); ui.on.addEventListener("click", () => skip(SKIP)); ui.speed.addEventListener("click", () => { speed = (speed + 1) % SPEEDS.length; drawSpeed(); });
  ui.clean.addEventListener("click", () => void cleaned()); ui.cut.addEventListener("click", cutting); ui.from.addEventListener("click", () => edge("start")); ui.to.addEventListener("click", () => edge("end")); ui.leave.addEventListener("click", drawCuts); ui.out.addEventListener("click", () => void cut(false)); ui.only.addEventListener("click", () => void cut(true)); ui.whole.addEventListener("click", () => void bringBack());
  ui.hear.addEventListener("click", () => { if (!picked) return; surfer.setTime(picked.start); void start(); until = picked.end; });
  ui.copy.addEventListener("click", async () => { try { await host.copy(wordsOf(about.lines)); say("Copied."); } catch { say("The words could not be copied.", "error"); } }); ui.save.addEventListener("click", () => void saveSound()); ui.saveWords.addEventListener("click", () => void saveWords()); ui.drop.addEventListener("click", () => void drop());
  ui.name.addEventListener("change", () => { if (!one) return; store.change(one.id, { name: ui.name.value.replace(/\s+/g, " ").trim().slice(0, LIMITS.name) }); one = store.find(one.id); ui.name.blur(); drawOne(); }); ui.name.addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); ui.name.blur(); } });
  root.addEventListener("keydown", event => { if (event.key !== " " || /^(?:INPUT|BUTTON|A)$/.test(event.target.tagName)) return; event.preventDefault(); if (page === "one") ui.play.click(); else if (page === "making") pause(); });
  ui.close.addEventListener("click", () => root.close());
  // Closing the page closes the microphone, and what was said is kept.
  root.addEventListener("close", () => { opening++; ui.record.disabled = false; if (take) void finish(); else if (live && !live.entry) live = null; closeOne(); writing(false); host.changed(); });
  // Android gives an app that was put away silence instead of sound.
  document.addEventListener("visibilitychange", () => { if (document.hidden && take && !take.paused && !host.behind()) pause("Paused, because Athena was put away."); });
  /** After something was renamed or deleted in the chat. */
  function refresh() {
    if (!root.open) return; if (page === "home") return drawList(); if (page !== "one" || !one) return;
    if (!store.find(one.id)) { closeOne(); return show("home"); } one = store.find(one.id); drawOne();
  }
  return Object.freeze({ open, refresh, /** PLAY-REAL-1: "play it slower". @returns the speed now, or 0 when no recording is open */ pace(by) { if (!root.open || page !== "one") return 0; const all = [...SPEEDS].sort((a, b) => a - b), at = Math.max(0, Math.min(all.length - 1, all.indexOf(SPEEDS[speed]) + by)); speed = SPEEDS.indexOf(all[at]); drawSpeed(); return all[at]; }, save: saveOne, stop: () => finish(), /** @param on whether the microphone should be heard */ hold(on) { if (take && take.paused === on) pause(); }, quiet() { surfer?.pause(); }, forget() { if (take) return false; closeOne(); store.forget(); if (root.open) show("home"); return true; }, get isOpen() { return root.open; }, get listening() { return !!take || !!live && !live.entry; } });
}
