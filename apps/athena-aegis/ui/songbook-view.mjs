/**
 * SHEET-MUSIC-1: the Sheet music page. The songs on the left, the open one as
 * real notes. She plays it on the recordings of the Instruments page while the
 * notes light up, in any key and at any speed, and it can be saved as a PDF.
 * abcjs draws the notes and knows when each one sounds; it is loaded when the
 * page first opens, and its own player, which would fetch sounds, never runs.
 * Nothing here is stored or sent.
 */
import { createSound } from "./instrument-sound.mjs";
import { INSTRUMENTS, instrumentById } from "./instrument-source.mjs";
import { SONGS } from "./songbook-list.mjs";
import { tuneThing } from "./tune-things.mjs";
import { KINDS, barsInLine, barsOf, fieldOf, hasParts, letterOf, liftInto, musicSize, reline, searchSongs, shape, songById, songOfDay, splitTunes, versesOf, wholesPerSecond } from "./songbook-source.mjs";
import { pdfLibrary } from "./pdf-library.mjs";
import { PAPERS } from "./cards-art.mjs";

const MODES = { m: "m", min: "m", aeo: "m", dor: " Dorian", mix: " Mixolydian", phr: " Phrygian", lyd: " Lydian", loc: " Locrian" }, AHEAD = .3, MOST_FILE = 600_000, MOST_TUNES = 300, SPEEDS = [50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150];
let engine; /** The program that draws notes. It is written as a plain script. */
const abcjs = document => engine ??= new Promise((done, fail) => { const script = document.createElement("script"); script.src = "./vendor/abcjs/abcjs-basic-min.js"; script.onload = () => document.defaultView.ABCJS ? done(document.defaultView.ABCJS) : fail(new Error("no notes")); script.onerror = () => fail(new Error("no notes")); document.head.append(script); }).catch(error => { engine = undefined; throw error; });

/**
 * @param host.save(name, bytes) resolves to the file's name, or null when the owner changed their mind
 * @param host.voiceLevel() how loud she speaks, `host.paper` "letter" or "a4", `host.phone`
 */
export function createSongbookView(root, host) {
  const document = root.ownerDocument, view = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-sb]")].map(node => [node.dataset.sb, node])), sound = createSound({ quiet: () => host.voiceLevel?.() > .02 ? .4 : 1 });
  const files = new Map(), own = []; let song = null, abc = "", kind = "all", key = 0, speed = 100, instrument = INSTRUMENTS[0], show = { verse: null, all: false, names: false, guitar: false };
  let events = [], lit = [], notes = [], wholes = 0, run = null, ticket = 0, saying = 0, busy = false, width = 0;
  const say = (text, tone = "") => { clearTimeout(saying); ui.said.textContent = text; ui.said.dataset.tone = tone; if (text) saying = setTimeout(() => say(""), 9000); };
  const small = () => root.clientWidth <= 820 || root.clientHeight <= 520;

  // --- The list.
  const pictureOf = one => `url(./assets/${tuneThing(one)}.webp)`;
  const all = () => [...own, ...SONGS];
  function list() {
    ui.kinds.querySelector("[data-kind=own]").hidden = !own.length;
    for (const button of ui.kinds.children) button.setAttribute("aria-pressed", String(button.dataset.kind === kind));
    const found = searchSongs(ui.search.value, all().filter(one => kind === "all" || one.kind === kind));
    ui.list.replaceChildren(...found.map(one => { const button = document.createElement("button"), item = document.createElement("li"); button.type = "button"; button.textContent = one.title; button.translate = false; button.style.setProperty("--thing", pictureOf(one)); if (one === song) button.setAttribute("aria-current", "true"); button.addEventListener("click", () => void choose(one, { focus: true })); item.append(button); return item; }));
    ui.none.hidden = found.length > 0;
    const box = ui.list.parentNode, open = ui.list.querySelector("[aria-current]"); if (open) { const top = open.offsetTop - box.scrollTop; if (top < 0 || top + open.offsetHeight > box.clientHeight) box.scrollTop = open.offsetTop - box.clientHeight / 3; }
  }
  const page = name => { root.dataset.page = name; };

  // --- One song.
  async function textOf(one) { if (one.abc) return one.abc; if (!files.has(one.file)) files.set(one.file, fetch(`./assets/songbook/${one.file}.abc`).then(answer => { if (!answer.ok) throw new Error("missing"); return answer.text(); }).then(splitTunes).catch(error => { files.delete(one.file); throw error; })); return (await files.get(one.file)).find(text => Number(fieldOf(text, "X")) === one.number); }
  async function choose(one, { play = false, guitar = false, focus = false, instrument: wish = "" } = {}) {
    stop(); const mine = ++ticket; if (one !== song) key = 0; if (wish) { instrument = instrumentById(wish); ui.instrument.value = instrument.id; }
    try {
      const [text, notesProgram] = await Promise.all([textOf(one), abcjs(document)]); if (mine !== ticket || !root.open) return;
      song = one; abc = text; page("sheet"); if (guitar) show = { ...show, guitar: true, all: false }; if (guitar) show.names = false; verses();
      ui.name.textContent = song.title; ui.name.style.setProperty("--thing", pictureOf(song)); ui.by.textContent = creditOf(abc); list(); draw(notesProgram); ui.scroll.scrollTop = 0; if (focus && small()) ui.name.focus({ preventScroll: true }); say(""); if (play) await start(0);
    } catch { if (mine === ticket) say("That song could not be opened.", "error"); }
  }
  /** "Words: John Newton, 1779. Music: ..." without where the setting was printed. */
  const creditOf = text => fieldOf(text, "C").replace(/\s*(?:Setting|composite)\b.*$/, "").replace(/ and Setting:/, ":").replace(/ 'untitled'(?: by)?/g, "").trim();

  const wants = () => { const verse = show.verse ?? (small() ? 1 : "all"); return { all: show.all && hasParts(abc), verse: Number(verse) > versesOf(abc) ? 1 : verse }; };
  /** Which words are shown: one verse on a phone, all of them where there is room. */
  function verses() {
    const many = versesOf(abc), choices = many > 1 ? [["all", "All verses"], ...Array.from({ length: many }, (_, at) => [String(at + 1), `Verse ${at + 1}`]), ["none", "No words"]] : [["1", "Words"], ["none", "No words"]];
    ui.verse.replaceChildren(...choices.map(([id, words]) => { const node = document.createElement("option"); node.value = id; node.textContent = words; return node; })); const { verse } = wants(); ui.verse.value = verse === "all" && many < 2 ? "1" : String(verse); ui.verse.hidden = !many;
  }
  const mostBars = across => Math.max(1, Math.min(across > 1000 ? 5 : 4, Math.round(across / (wants().verse === "all" ? 215 : 180))));
  const strings = () => show.guitar && !wants().all;
  function options(across, bars) { return { add_classes: true, staffwidth: across, paddingleft: 0, paddingright: 0, paddingtop: 6, paddingbottom: 10, visualTranspose: key, ...strings() ? { tablature: [{ instrument: "guitar", label: "", tuning: ["E,", "A,", "D", "G", "B", "e"] }] } : { wrap: { minSpacing: 1.3, maxSpacing: 2.6, preferredMeasuresPerLine: bars } }, format: { vocalfont: "DM Sans 13", gchordfont: "DM Sans 13", wordsfont: "DM Sans 13" } }; }
  /** Fewer bars in a line until the longest words fit; a bar that is still too wide is drawn smaller. */
  function fit(program, box, text, across, scale, extra) {
    const drawn = () => [...box.querySelectorAll("svg")].map(svg => [svg, Number(svg.getAttribute("width")), Number(svg.getAttribute("height"))]); let made;
    for (let most = mostBars(across); most > 0; most--) { const bars = barsInLine(barsOf(abc), most); made = program.renderAbc(box, strings() ? reline(text, bars) : text, { ...options(across / scale, bars), ...extra })[0]; if (drawn().every(([, wide]) => wide * scale <= across + 3)) break; }
    for (const [svg, wide, high] of drawn()) { const by = Math.min(scale, across / wide); if (!svg.getAttribute("viewBox")) svg.setAttribute("viewBox", `0 0 ${wide} ${high}`); svg.setAttribute("width", wide * by); svg.setAttribute("height", high * by); } return made;
  }
  function draw(program = view.ABCJS) {
    if (!song || !program) return; unlight(); width = ui.scroll.clientWidth; const across = Math.min(1080, width - 8), scale = small() ? 1 : 1.08;
    const visible = fit(program, ui.notes, shape(abc, wants()), across, scale, { selectionColor: "currentColor", clickListener: from });
    large();
    // What sounds is always every part, also when only the tune is shown.
    const whole = program.renderAbc("*", shape(abc, { all: true, verse: "none" }), { visualTranspose: key })[0], { tracks, totalDuration } = whole.setUpAudio({ midiTranspose: key });
    wholes = totalDuration; notes = tracks.flatMap((track, part) => track.filter(one => one.cmd === "note").map(one => ({ at: one.start, long: Math.max(.02, one.duration - (one.gap || 0)), pitch: one.pitch, force: one.volume / 127 * (part ? .62 : 1), lead: part === 0 }))).sort((a, b) => a.at - b.at);
    visible.setUpAudio({ midiTranspose: key }); visible.setTiming(60); const timed = visible.noteTimings, end = timed.at(-1)?.milliseconds || 1; events = timed.filter(one => one.type === "event" && one.elements).map(one => ({ at: one.milliseconds / end * wholes, nodes: one.elements.flat(), chars: one.startCharArray ?? [], pitches: one.midiPitches ?? [] }));
    const svg = ui.notes.querySelector("svg"); svg?.setAttribute("aria-hidden", "true"); if (show.names && !wants().all) name(); room();
    const { root: letter = "C", acc = "", mode = "" } = visible.getKeySignature(); ui.key.textContent = `${letter}${{ sharp: "♯", flat: "♭" }[acc] ?? acc.replace("#", "♯").replace(/^b$/, "♭")}${MODES[mode.toLowerCase().slice(0, 3)] ?? ""}`;
    mark();
  }
  /** The letter of every note of the tune, on the side its stem does not go. */
  function name() {
    for (const { nodes, pitches } of events) { const group = nodes.find(node => node.classList.contains("abcjs-v0")); if (!group || group.dataset.named) continue; const head = [...group.querySelectorAll("path[data-name]")].find(path => /^[_^=]*[A-Ga-g][,']*$/.test(path.dataset.name)); if (!head) continue; group.dataset.named = "true"; const box = head.getBBox(), high = Number(/abcjs-p(-?\d+)/.exec(group.getAttribute("class"))?.[1] ?? 0) >= 6, text = document.createElementNS("http://www.w3.org/2000/svg", "text"); text.textContent = letterOf(head.dataset.name, pitches[0]?.pitch); text.setAttribute("class", "sb-letter"); text.setAttribute("x", box.x + box.width / 2); text.setAttribute("y", high ? box.y - 5 : box.y + box.height + 12); group.append(text); }
  }
  /** A short song on a large sheet is drawn larger, as far as all of it stays in sight. */
  function large() {
    const all = [...ui.notes.querySelectorAll("svg")], sizes = all.map(svg => [Number(svg.getAttribute("width")), Number(svg.getAttribute("height"))]); if (small() || !all.length) return;
    const by = Math.min(1.6, (ui.scroll.clientWidth - 8) / Math.max(...sizes.map(([wide]) => wide)), (ui.scroll.clientHeight - 30) / sizes.reduce((sum, [, high]) => sum + high, 0)); if (!(by > 1)) return;
    all.forEach((svg, at) => { svg.setAttribute("width", sizes[at][0] * by); svg.setAttribute("height", sizes[at][1] * by); });
    ui.notes.style.height = "auto";
  }
  /** Letters under low notes push the words down a little. */
  function room() { ui.notes.dataset.names = String(show.names && !wants().all); }
  function mark() {
    const parts = hasParts(abc); ui.all.hidden = !parts; ui.all.setAttribute("aria-pressed", String(wants().all)); ui.names.setAttribute("aria-pressed", String(show.names && !wants().all)); ui.guitar.setAttribute("aria-pressed", String(show.guitar && !wants().all));
    ui.speed.textContent = `${speed}%`; ui.slower.disabled = speed === SPEEDS[0]; ui.faster.disabled = speed === SPEEDS.at(-1); ui.lower.disabled = key <= -11; ui.higher.disabled = key >= 11; ui.playWords.textContent = run ? "Stop" : "Hear it"; ui.play.dataset.on = String(Boolean(run)); ui.scroll.setAttribute("aria-label", song ? `The notes of ${song.title}` : "");
  }
  /** Something about the picture changes; the music goes on from where it was. */
  function again(change) { const at = run ? place() : -1; stop(); change(); draw(); if (at >= 0) void start(at); }

  // --- Playing. Notes are handed to the sound a moment ahead, so they are never late.
  const place = () => run ? Math.max(run.from, run.from + (run.began ? sound.now - run.began : 0) * run.pace) : 0;
  async function start(from) {
    stop(); const mine = run = { from, began: 0, pace: wholesPerSecond(abc) * speed / 100, next: 0, shown: -1, timer: 0 }; mark(); sound.open();
    try { await Promise.all([sound.ready(instrument), sound.ready(INSTRUMENTS[0])]); } catch { if (run === mine) { run = null; mark(); say("The sound could not be opened.", "error"); } return; }
    if (run !== mine || !root.open) return; const lift = liftInto(notes.filter(one => one.lead).map(one => one.pitch), instrument);
    mine.began = sound.now + .12; mine.next = notes.findIndex(one => one.at >= from - 1e-6); if (mine.next < 0) return stop();
    const feed = () => {
      if (run !== mine) return; const until = mine.from + (sound.now + AHEAD - mine.began) * mine.pace;
      // The tune is on the chosen instrument, what goes under it on the piano.
      while (mine.next < notes.length && notes[mine.next].at <= until) { const one = notes[mine.next++], at = mine.began + (one.at - mine.from) / mine.pace, on = one.lead ? instrument : INSTRUMENTS[0], pitch = one.pitch + (one.lead ? lift : 0); if (pitch >= on.low && pitch <= on.high) sound.play(on, pitch, one.force, { at, until: at + Math.max(.09, one.long / mine.pace * .96) }); }
      const now = place(); light(now); if (now > wholes + mine.pace * .3) stop();
    };
    feed(); mine.timer = view.setInterval(feed, 40);
  }
  function stop() { if (!run) return; view.clearInterval(run.timer); run = null; sound.hush(.12); unlight(); mark(); }
  function unlight() { for (const node of lit) node.classList.remove("sb-now"); lit = []; }
  function light(now) {
    let at = run.shown; if (at >= 0 && events[at].at > now) at = -1; while (at + 1 < events.length && events[at + 1].at <= now + 1e-6) at++; if (at === run.shown || at < 0) return; run.shown = at; unlight(); lit = events[at].nodes; for (const node of lit) node.classList.add("sb-now");
    const box = lit[0]?.getBoundingClientRect(), frame = ui.scroll.getBoundingClientRect(); if (!box) return; const top = box.top - frame.top; if (top < 40 || box.bottom > frame.bottom - 90) ui.scroll.scrollTo({ top: ui.scroll.scrollTop + top - Math.min(110, frame.height * .22), behavior: host.motion?.() === false ? "auto" : "smooth" });
  }
  /** A note was pressed: she begins there. */
  function from(element) { const at = events.find(one => one.chars.includes(element?.startChar)); if (at) void start(at.at); }

  // --- On paper.
  const PAGE = 1650, EDGE = 110;
  async function sheet() {
    const program = await abcjs(document), room = document.createElement("div"), [w, h] = PAPERS[host.paper] ?? PAPERS.a4, tall = Math.round(PAGE * h / w), scale = 1.9, across = (PAGE - EDGE * 2) / scale; room.className = "sb-paper"; root.append(room);
    try {
      fit(program, room, shape(abc, wants()), across, 1, { oneSvgPerLine: true, paddingtop: 0, paddingbottom: 4, format: { vocalfont: "Times New Roman 13", gchordfont: "Times New Roman 13 bold" } });
      const pages = [], fresh = () => { const canvas = document.createElement("canvas"); canvas.width = PAGE; canvas.height = tall; const c = canvas.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, PAGE, tall); c.fillStyle = "#111"; pages.push(canvas); return c; }; let c = fresh(), y = EDGE;
      c.textAlign = "center"; c.font = "600 54px 'Times New Roman', serif"; c.fillText(song.title, PAGE / 2, y + 40, PAGE - EDGE * 2); y += 84; c.font = "26px 'Times New Roman', serif"; for (const line of broken(c, creditOf(abc), PAGE - EDGE * 2)) { c.fillText(line, PAGE / 2, y + 22); y += 34; } y += 34;
      // A song that runs a few bars onto another page is drawn a little smaller instead.
      const k = musicSize([...room.querySelectorAll("svg")].map(svg => svg.getBoundingClientRect().height * scale).filter(Boolean), { top: y, edge: EDGE, tall });
      for (const svg of room.querySelectorAll("svg")) {
        const { width: wide, height: high } = svg.getBoundingClientRect(); if (!high) continue; svg.setAttribute("xmlns", "http://www.w3.org/2000/svg"); svg.setAttribute("width", wide * scale); svg.setAttribute("height", high * scale); svg.setAttribute("style", "color:#111");
        const picture = new view.Image(); picture.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new view.XMLSerializer().serializeToString(svg))}`; await picture.decode();
        if (y + high * scale * k > tall - EDGE && y > EDGE) { c = fresh(); y = EDGE; } c.drawImage(picture, EDGE + (PAGE - EDGE * 2) * (1 - k) / 2, y, wide * scale * k, high * scale * k); y += high * scale * k + 14 * k;
      }
      const { PDFDocument } = await pdfLibrary(), made = await PDFDocument.create(); for (const canvas of pages) { const blob = await new Promise(done => canvas.toBlob(done, "image/png")); made.addPage([w, h]).drawImage(await made.embedPng(new Uint8Array(await blob.arrayBuffer())), { x: 0, y: 0, width: w, height: h }); canvas.width = canvas.height = 0; }
      made.setTitle(song.title); made.setProducer("Athena"); made.setCreator("Athena"); return made.save();
    } finally { room.remove(); }
  }
  function broken(c, text, wide) { const lines = []; let line = ""; for (const word of text.split(" ").filter(Boolean)) { if (line && c.measureText(`${line} ${word}`).width > wide) { lines.push(line); line = word; } else line = line ? `${line} ${word}` : word; } if (line) lines.push(line); return lines; }
  const fileName = title => `${title.replace(/[<>:"/\\|?*\p{C}]/gu, " ").replace(/\s+/g, " ").replace(/^[\s.]+|[\s.]+$/g, "").slice(0, 60) || "Sheet music"}.pdf`;

  // --- The buttons.
  ui.kinds.replaceChildren(...[...Object.entries(KINDS), ["own", "Your files"]].map(([id, words]) => { const button = document.createElement("button"); button.type = "button"; button.dataset.kind = id; button.textContent = words; button.addEventListener("click", () => { kind = id; list(); ui.list.parentNode.scrollTop = 0; }); return button; }));
  ui.instrument.replaceChildren(...INSTRUMENTS.map(one => { const node = document.createElement("option"); node.value = one.id; node.textContent = one.name; return node; }));
  ui.search.addEventListener("input", list); ui.find.addEventListener("submit", event => { event.preventDefault(); const first = ui.list.querySelector("button"); if (first && ui.search.value.trim()) first.click(); });
  ui.play.addEventListener("click", () => { if (run) stop(); else if (song) void start(0); });
  ui.lower.addEventListener("click", () => again(() => { key--; })); ui.higher.addEventListener("click", () => again(() => { key++; }));
  const pace = by => { const at = place(), on = Boolean(run); speed = SPEEDS[Math.min(SPEEDS.length - 1, Math.max(0, SPEEDS.indexOf(speed) + by))]; if (on) void start(at); else mark(); };
  ui.slower.addEventListener("click", () => pace(-1)); ui.faster.addEventListener("click", () => pace(1));
  ui.instrument.addEventListener("change", () => { const at = place(), on = Boolean(run); instrument = instrumentById(ui.instrument.value); if (on) void start(at); });
  ui.verse.addEventListener("change", () => again(() => { show.verse = /^\d/.test(ui.verse.value) ? Number(ui.verse.value) : ui.verse.value; }));
  ui.all.addEventListener("click", () => again(() => { show.all = !wants().all; if (show.all) show.names = show.guitar = false; }));
  ui.names.addEventListener("click", () => again(() => { show.names = wants().all || !show.names; if (show.names) show.all = false; }));
  ui.guitar.addEventListener("click", () => again(() => { show.guitar = wants().all || !show.guitar; if (show.guitar) show.all = false; }));
  ui.back.addEventListener("click", () => { stop(); page("list"); ui.list.querySelector("[aria-current]")?.focus(); });
  ui.save.addEventListener("click", async () => { if (busy || !song) return; busy = ui.save.disabled = true; try { if (await host.save(fileName(song.title), await sheet())) say("Saved as a PDF. You can print it now."); } catch { say("That could not be saved.", "error"); } finally { busy = ui.save.disabled = false; } });
  ui.open.addEventListener("click", () => ui.file.click());
  ui.file.addEventListener("change", async () => {
    const file = ui.file.files?.[0]; ui.file.value = ""; if (!file) return; if (file.size > MOST_FILE) return say("That file is too large. It may hold up to 600 KB.", "error");
    const tunes = splitTunes(await file.text()).slice(0, MOST_TUNES); if (!tunes.length) return say("There is no song in that file. It must be music in the ABC writing, with the ending .abc.", "error");
    const fresh = tunes.map((text, at) => ({ id: `own-${own.length + at}`, title: (fieldOf(text, "T") || file.name.replace(/\.\w+$/, "")).slice(0, 120), kind: "own", abc: text })); own.unshift(...fresh); kind = tunes.length > 1 ? "own" : kind; ui.search.value = ""; list(); await choose(fresh[0], { focus: true });
  });
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { ticket++; stop(); say(""); sound.close(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
  let later = 0; new view.ResizeObserver(() => { if (root.open && song && Math.abs(ui.scroll.clientWidth - width) > 6 && ui.scroll.clientWidth) { clearTimeout(later); later = setTimeout(() => { if (root.open) again(() => {}); }, 160); } }).observe(ui.scroll);

  return {
    get isOpen() { return root.open; }, get playing() { return Boolean(run); }, get song() { return root.open && song ? { id: song.id, title: song.title, kind: song.kind } : null; },
    /** @param wish what parseSongbookRequest or parseSongRequest found. With nothing, the song that was open, or the one of the day. */
    open(wish = {}) {
      if (!root.open) { page("list"); root.showModal(); } root.scrollTop = 0; if (wish.kind) { kind = wish.kind; ui.search.value = ""; } if (wish.missing) { kind = "all"; ui.search.value = ""; } list();
      const asked = wish.song && songById(wish.song); if (asked) { kind = "all"; ui.search.value = ""; void choose(asked, wish); return; }
      // Beside the list there is room for a song; on a phone the list is the page.
      if (!small()) void choose(wish.kind ? SONGS.find(one => one.kind === wish.kind) : song ?? songById(songOfDay()));
    },
  };
}
