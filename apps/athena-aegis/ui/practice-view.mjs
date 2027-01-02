/**
 * SLOW-SONG-1: the page. The song is a row of bars; a press goes to a place,
 * a pull over them marks the part that goes round and round. The sound is made
 * by practice-sound.mjs.
 */
import { KEY, RATE, SPEED, clock, createPractices, fileName, fineClock, fits, heights, heldKey, heldSpeed, keyWords, partOf, wavFile } from "./practice-logic.mjs";
import { SongError, createDeck, readSong } from "./practice-sound.mjs";
import { hearPractice } from "./practice-source.mjs";

const FINE = 6000, NEAR = 22, CLIMB = 5;

/**
 * @param host.save(name, bytes) resolves to the file's name, or null when the owner changed their mind
 * @param host.example() resolves to a song to try: { name, song }
 * @param host.quiet() stops her voice and other music  @param host.behind() whether it goes on while the window is away
 */
export function createPracticeView(root, host) {
  const document = root.ownerDocument, view = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-pra]")].map(node => [node.dataset.pra, node])), words = host.translate ?? (text => text), kept = createPractices(host.storage), pen = ui.wave.getContext("2d");
  const deck = createDeck({ ...host.deck, hidden: () => document.hidden, ended: () => render(), failed: error => { console.warn("practice", error); say("The sound could not be played on this device.", "error"); render(); } });
  let name = "", bars = null, speed = 100, steps = 0, part = null, begun = null, climb = false, close = false, sight = null, opening = 0, busy = false, saying = 0, frame = 0, pull = null, saving = false, before = 0, wanted = null, held = 0, closing = 0, channels = 2;
  const say = (text = "", tone = "", stays = false) => { clearTimeout(saying); for (const node of [ui.said, ui.told]) { node.textContent = text; node.dataset.tone = tone; } if (text && !stays) saying = view.setTimeout(() => { ui.said.textContent = ui.told.textContent = ""; }, 9000); };
  const keep = () => { if (bars) kept.keep({ name, length: deck.length, speed, steps, part }); }, press = (node, on) => node.setAttribute("aria-pressed", String(on));

  function render() {
    root.dataset.state = bars ? "song" : "new"; root.toggleAttribute("data-busy", busy || saving); ui.new.hidden = Boolean(bars); ui.song.hidden = !bars; ui.open.disabled = ui.example.disabled = ui.other.disabled = busy || saving; if (!bars) return;
    ui.name.textContent = name; ui.pace.textContent = `${speed}%`; ui.speed.value = String(speed); ui.speed.setAttribute("aria-valuetext", `${speed}%`); ui.speed.style.setProperty("--full", `${(speed - SPEED.least) / (SPEED.most - SPEED.least) * 100}%`); for (const node of ui.quick.children) press(node, Number(node.dataset.speed) === speed);
    ui.key.textContent = keyWords(steps); ui.lower.disabled = steps <= -KEY; ui.higher.disabled = steps >= KEY; ui.recorded.disabled = !steps; ui.part.textContent = part ? `${fineClock(part[0])} – ${fineClock(part[1])}` : begun !== null ? `${fineClock(begun)} –` : ""; ui.how.hidden = Boolean(part); ui.climb.closest("label").hidden = !part; ui.climb.checked = climb; ui.whole.disabled = !part && begun === null; press(ui.closer, close);
    ui.play.textContent = deck.playing ? "Pause" : "Play the song"; press(ui.play, deck.playing); ui.save.textContent = part ? "Save this part" : "Save as sound file"; for (const node of [ui.save, ui.play, ui.back, ui.speed, ui.from, ui.to]) node.disabled = saving; ui.long.textContent = clock(deck.length); ui.wave.setAttribute("aria-valuemax", String(Math.round(deck.length))); draw(); follow();
  }

  /* ---- The song as bars of light ---- */
  /** The stretch of the song that is on screen, in seconds. */
  function span() { const long = deck.length; if (!close) return [0, long]; if (sight) return sight; const [a, b] = part ?? [deck.time - 6, deck.time + 6], wide = Math.min(long, Math.max(4, (b - a) * 1.5)), from = Math.max(0, Math.min(long - wide, (a + b) / 2 - wide / 2)); return sight = [from, from + wide]; }
  function draw() {
    if (!bars) return; const wide = ui.wave.clientWidth, tall = ui.wave.clientHeight, sharp = Math.min(2, view.devicePixelRatio || 1), w = Math.round(wide * sharp), h = Math.round(tall * sharp); if (!w || !h) return; if (ui.wave.width !== w || ui.wave.height !== h) { ui.wave.width = w; ui.wave.height = h; }
    const now = deck.time; if (close && !pull && sight && deck.playing && (now < sight[0] || now > sight[1] - .2) && !part) sight = [Math.max(0, Math.min(deck.length - (sight[1] - sight[0]), now - .5)), 0].map((from, nr, all) => nr ? all[0] + sight[1] - sight[0] : from);
    // DISC-3D-1: the record turns with the song, also when it is moved by hand, and the arm goes from the edge of the record to its label.
    if (host.motion?.() ?? true) ui.record.style.transform = `rotate(${(now * 200 % 360).toFixed(1)}deg)`; ui.arm.style.transform = `rotate(${deck.playing || now > .05 ? (11.9 + 24.3 * now / Math.max(1, deck.length)).toFixed(2) : -4}deg)`;
    const [from, to] = span(), x = at => (at - from) / (to - from) * wide, mark = pull?.part ?? part; pen.setTransform(sharp, 0, 0, sharp, 0, 0); pen.clearRect(0, 0, wide, tall);
    if (mark) { const glow = pen.createLinearGradient(0, 0, 0, tall); glow.addColorStop(0, "#f1cc7430"); glow.addColorStop(1, "#f1cc7412"); pen.fillStyle = glow; pen.fillRect(x(mark[0]), 0, x(mark[1]) - x(mark[0]), tall); }
    const step = wide < 600 ? 4 : 6, thick = step - 2, middle = tall / 2;
    for (let left = 0; left + thick <= wide; left += step) {
      const a = from + left / wide * (to - from), b = from + (left + step) / wide * (to - from), first = Math.floor(a / deck.length * FINE), last = Math.max(first + 1, Math.ceil(b / deck.length * FINE)); let high = 0; for (let nr = first; nr < last && nr < FINE; nr++) high = Math.max(high, bars[nr]);
      const inside = !mark || a >= mark[0] - (b - a) / 2 && b <= mark[1] + (b - a) / 2, gone = b <= now && (!mark || a >= mark[0] - .01); pen.fillStyle = !inside ? "#6f93bf55" : mark ? gone ? "#ffe9b0" : "#d2a94e" : gone ? "#d6f3ff" : "#5b9be0"; const size = Math.max(2, high ** .8 * (tall - 16)); pen.beginPath(); pen.roundRect(left, middle - size / 2, thick, size, thick / 2); pen.fill();
    }
    if (mark) for (const [nr, at] of mark.entries()) { const place = x(at); if (place < -12 || place > wide + 12) continue; const inward = Math.max(1.5, Math.min(wide - 1.5, place)); pen.fillStyle = "#f1cc74"; pen.fillRect(inward - 1.5, 0, 3, tall); pen.beginPath(); pen.roundRect(nr ? inward - 13 : inward - 1.5, middle - 18, 14.5, 36, 5); pen.fill(); pen.fillStyle = "#3b2503"; for (const off of [-3, 1]) pen.fillRect(inward + (nr ? -6 : 6) + off, middle - 7, 1.5, 14); }
    if (begun !== null && !mark) { pen.fillStyle = "#f1cc74"; pen.fillRect(x(begun) - 1, 0, 2.5, tall); } const needle = x(now); if (needle >= -2 && needle <= wide + 2) { pen.fillStyle = "#8fe0ff44"; pen.fillRect(needle - 4, 0, 8, tall); pen.fillStyle = "#fff"; pen.fillRect(Math.min(wide - 2, Math.max(0, needle - 1)), 0, 2, tall); }
    const text = clock(now); if (ui.at.textContent !== text) { ui.at.textContent = text; ui.wave.setAttribute("aria-valuenow", String(Math.round(now))); ui.wave.setAttribute("aria-valuetext", `${text} / ${clock(deck.length)}`); }
  }
  /** Follows the sound while it plays, also behind another window, where nothing is drawn. */
  function follow() {
    view.cancelAnimationFrame(frame); clearInterval(held); if (!deck.playing) return; before = deck.time;
    held = view.setInterval(() => { const now = deck.time; if (climb && part && !pull && now < before - .2 && speed < 100) { setSpeed(speed + Math.min(CLIMB, 100 - speed)); before = deck.time; return; } before = now; }, 50);
    const look = () => { if (!deck.playing || !root.open) return; draw(); frame = view.requestAnimationFrame(look); }; frame = view.requestAnimationFrame(look);
  }

  /* ---- Changing how it sounds ---- */
  let later = 0; const tell = () => { clearTimeout(later); later = 0; deck.change({ speed: speed / 100, steps, part }); };
  /** While a slider is pulled the sound follows it a few times a second. */
  const soon = () => { later ||= view.setTimeout(tell, 140); };
  function setSpeed(next, pulled = false) { speed = heldSpeed(next); if (pulled) soon(); else tell(); keep(); render(); }
  function setKey(next) { steps = heldKey(next); tell(); keep(); render(); }
  function setPart(next) { part = next; begun = null; if (!part) climb = false; sight = null; tell(); keep(); render(); }
  const go = to => { if (close && !part) sight = null; deck.seek(to); before = to; draw(); };
  function markFrom() { const now = deck.time; if (part && now < part[1] - .5) return setPart(partOf(now, part[1], deck.length)); part = null; begun = now; climb = false; tell(); render(); say("Now press Ends here where the part is over."); }
  function markTo() { const now = deck.time, from = begun ?? (part ? part[0] : 0); if (now < from + .3) return say("The end has to come after the start.", "error"); say(""); setPart(partOf(from, now, deck.length)); }

  /* ---- Opening and playing ---- */
  /** @param load resolves to { name, song }  @param like what was asked for along with it */
  async function take(load, like = wanted) {
    if (saving) return; const mine = ++opening; busy = true; deck.stop(); say("Opening the song…", "", true); render();
    try {
      const got = await load(); if (mine !== opening) return; const high = heights(got.song.channels, FINE); channels = got.song.channels.length; deck.load(got.song); name = got.name; bars = high; const known = kept.find(name, deck.length); speed = heldSpeed(like?.speed ?? known?.speed ?? 100); steps = heldKey(like?.steps ?? known?.steps ?? 0); part = known?.part ?? null; begun = null; climb = close = false; sight = null; wanted = null; deck.change({ speed: speed / 100, steps, part }); if (part) deck.seek(part[0]); keep(); say(known && (known.part || known.speed !== 100 || known.steps) ? "This is how you left it last time." : "");
    } catch (error) { if (mine !== opening) return; if (!(error instanceof SongError)) console.warn("practice", error); say(error instanceof SongError ? error.message : "This song could not be opened. Please try again.", "error"); } finally { if (mine === opening) { busy = false; render(); if (bars && root.open) { root.scrollTop = 0; ui.play.focus({ preventScroll: true }); } } }
  }
  const songName = file => String(file.name ?? "").replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[_\s]+/g, " ").trim() || words("My song"), takeFile = (file, like) => take(async () => ({ name: songName(file), song: await readSong(file) }), like);
  async function play() { if (!bars || saving || busy) return; host.quiet(); const started = await deck.play(); if (!started) say("Press the gold button to hear the song."); render(); }
  function stop() { deck.stop(); render(); }
  async function save() {
    if (saving || !bars) return; const long = (part ? part[1] - part[0] : deck.length) / speed * 100, many = fits(long, channels); if (!many) return say("This is too long for one file. Mark a part and save that.", "error"); stop(); saving = true; render();
    try { const file = await deck.file({ part, single: many < channels, onward: done => { ui.said.textContent = `The sound file is being made… ${Math.round(done * 100)}%`; } }), saved = await host.save(fileName(name, speed, steps), wavFile(file.samples, file.channels, RATE)); say(saved ? `Saved as ${saved}.` : ""); } catch (error) { if (root.open) { console.warn("practice file", error); say("The sound file could not be made. Please try again.", "error"); } } finally { saving = false; render(); }
  }

  /* ---- Fingers, mouse and keys ---- */
  const placeOf = event => { const box = ui.wave.getBoundingClientRect(), [from, to] = span(); return { x: event.clientX - box.left, at: Math.max(0, Math.min(deck.length, from + (event.clientX - box.left) / box.width * (to - from))), of: at => (at - from) / (to - from) * box.width }; };
  ui.wave.addEventListener("pointerdown", event => { if (event.button || pull || saving) return; const { x, at, of } = placeOf(event), near = part?.map(end => Math.abs(of(end) - x)), end = near && Math.min(...near) <= NEAR ? near[0] <= near[1] && !(near[0] === near[1] && x > of(part[0])) ? 0 : 1 : null; pull = { id: event.pointerId, x, y: event.clientY, at, end, part: null, moved: false }; });
  view.addEventListener("pointermove", event => {
    if (pull?.id !== event.pointerId) return; const { x, at } = placeOf(event); if (!pull.moved) { if (Math.abs(x - pull.x) < 8) return; pull.moved = true; try { ui.wave.setPointerCapture(pull.id); } catch { /* The finger has just left. */ } }
    event.preventDefault(); if (close) span(); pull.part = pull.end === null ? partOf(pull.at, at, deck.length) : partOf(pull.end ? part[0] : at, pull.end ? at : part[1], deck.length); draw(); ui.part.textContent = pull.part ? `${fineClock(pull.part[0])} – ${fineClock(pull.part[1])}` : "";
  });
  view.addEventListener("pointerup", event => { if (pull?.id !== event.pointerId) return; const was = pull; pull = null; if (!was.moved) { if (part && (was.at < part[0] || was.at > part[1])) return say("Only the golden part is played. Press Whole song to hear the rest."); return go(was.at); } const seen = sight; setPart(was.part); if (close && seen) { sight = seen; draw(); } if (part && !deck.playing) go(part[0]); });
  // The finger was scrolling the page after all.
  view.addEventListener("pointercancel", event => { if (pull?.id === event.pointerId) { pull = null; render(); } });
  ui.wave.addEventListener("keydown", event => { const by = { ArrowLeft: -2, ArrowDown: -2, ArrowRight: 2, ArrowUp: 2, PageDown: -15, PageUp: 15 }[event.key], to = event.key === "Home" ? 0 : event.key === "End" ? deck.length : by && deck.time + by; if (to === undefined) return; event.preventDefault(); go(part ? Math.max(part[0], Math.min(part[1] - .1, to)) : to); });
  root.addEventListener("keydown", event => { if (event.key !== " " || !bars || /^(?:BUTTON|INPUT)$/.test(event.target.tagName)) return; event.preventDefault(); if (deck.playing) stop(); else void play(); });

  for (const value of SPEED.quick) { const node = document.createElement("button"); node.type = "button"; node.textContent = `${value}%`; node.translate = false; node.dataset.speed = String(value); node.addEventListener("click", () => setSpeed(value)); ui.quick.append(node); }
  ui.open.addEventListener("click", () => ui.file.click()); ui.other.addEventListener("click", () => ui.file.click()); ui.file.addEventListener("change", () => { const [file] = ui.file.files; ui.file.value = ""; if (file) void takeFile(file); }); ui.example.addEventListener("click", () => void take(host.example));
  ui.speed.addEventListener("input", () => setSpeed(Number(ui.speed.value), true)); ui.speed.addEventListener("change", () => setSpeed(Number(ui.speed.value))); ui.lower.addEventListener("click", () => setKey(steps - 1)); ui.higher.addEventListener("click", () => setKey(steps + 1)); ui.recorded.addEventListener("click", () => setKey(0));
  ui.from.addEventListener("click", markFrom); ui.to.addEventListener("click", markTo); ui.whole.addEventListener("click", () => setPart(null)); ui.climb.addEventListener("change", () => { climb = ui.climb.checked; if (climb && speed >= 100) setSpeed(70); }); ui.closer.addEventListener("click", () => { close = !close; sight = null; render(); });
  ui.play.addEventListener("click", () => { if (deck.playing) stop(); else void play(); }); ui.back.addEventListener("click", () => go(part ? Math.max(part[0], deck.time - 5) : deck.time - 5)); ui.save.addEventListener("click", () => void save()); ui.close.addEventListener("click", () => root.close());
  root.addEventListener("dragover", event => { if ([...event.dataTransfer?.types ?? []].includes("Files")) event.preventDefault(); }); root.addEventListener("drop", event => { const file = event.dataTransfer?.files?.[0]; if (!file) return; event.preventDefault(); event.stopPropagation(); void takeFile(file); });
  // The song leaves the memory with the page. "close" arrives late: a page that was opened again meanwhile goes on.
  root.addEventListener("close", () => { if (root.open) return; opening++; busy = false; stop(); clearTimeout(closing); closing = view.setTimeout(() => { if (root.open) return; deck.close(); bars = null; wanted = null; say(""); render(); }, 500); });
  document.addEventListener("visibilitychange", () => { if (deck.playing && document.hidden && !host.behind()) stop(); }); new view.ResizeObserver(() => draw()).observe(ui.wave);

  function carry(wish) {
    if (wish.do === "stop") stop(); else if (wish.do === "go") void play(); else if (wish.do === "top") { go(part ? part[0] : 0); void play(); } else if (wish.do === "from") markFrom(); else if (wish.do === "to") markTo(); else if (wish.do === "whole") setPart(null); else if (wish.do === "save") void save();
    else if (wish.do === "loop") { const now = deck.time; setPart(partOf(Math.max(0, begun ?? now - (wish.last ?? 10) * speed / 100), now, deck.length)); void play(); }
    else if (wish.jump) go(Math.max(part ? part[0] : 0, deck.time + wish.jump)); else if (wish.by) setSpeed(speed + wish.by); else if (wish.speed) setSpeed(wish.speed); else if (wish.shift) setKey(steps + wish.shift); else if (wish.steps !== undefined) setKey(wish.steps);
  }
  return {
    get isOpen() { return root.open; }, get loaded() { return Boolean(bars) && !busy && !saving; }, get running() { return deck.playing; }, get deck() { return deck; }, get now() { return { name, speed, steps, part, climb }; }, takesStop: text => deck.playing && hearPractice(text)?.do === "stop",
    forget() { kept.forget(); },
    /** @param wish from parsePracticeRequest  @param given a file or { name, load } that comes with it */
    open(wish = {}, given = null) {
      if (!root.open) root.showModal(); clearTimeout(closing); say(""); wanted = wish.speed || wish.steps ? { speed: wish.speed, steps: wish.steps } : null; if (given) void take(given.load, wanted); else if (bars && wanted) { if (wanted.speed) setSpeed(wanted.speed); if (wanted.steps) setKey(wanted.steps); wanted = null; } render(); root.scrollTop = 0; root.querySelector("h2").focus({ preventScroll: true });
    },
    /** Words spoken while the page is open. @returns whether they were for the song */
    hear(text) { if (!root.open || !bars || busy || saving) return false; const wish = hearPractice(text); if (!wish || wish.do === "stop" && !deck.playing) return false; carry(wish); return true; },
  };
}
