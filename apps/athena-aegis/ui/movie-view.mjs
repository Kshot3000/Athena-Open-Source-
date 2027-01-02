/**
 * MOVIE-1: the page Edit videos. The clips stand in a row; the one that is
 * chosen shows its first and its last picture. movie.rs does the work.
 */
import { AT_ONCE, MOVIE_CANNOT, movieAnswer } from "./movie-source.mjs";
import { LARGEST, LIMITS, LOUDS, MOVIE, SHAPES, SPEEDS, joinWavs, lengthOf, longOf, louder, moment, moved, movieName, movieRequest, newCut, paced, placed, readMoment, sentences, shapeOf, sizeWords, split, turned, without } from "./movie-logic.mjs";
import { filmBar } from "./film-bar.mjs";
import { plainTrouble } from "./trouble.mjs";

/** The app lets a page show pictures as data only, not as a blob. */
function asPicture(raw) { const bytes = new Uint8Array(raw); let text = ""; for (let i = 0; i < bytes.length; i += 30000) text += String.fromCharCode(...bytes.subarray(i, i + 30000)); return `data:image/jpeg;base64,${btoa(text)}`; }

/**
 * @param host.missing() what is needed first, or ""  @param host.offered() whether this device can  @param host.get() opens Downloads
 * @param host.call(command, args, seen) asks movie.rs  @param host.speak(text) resolves to a WAV file of her voice
 * @param host.pieces [{ id, name }] she can play  @param host.piece(id) resolves to a WAV file of one
 */
export function createMovieView(root, host) {
  const document = root.ownerDocument, view = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-mov]")].map(node => [node.dataset.mov, node])), words = host.translate ?? (text => text);
  let cuts = [], at = 0, shape = "wide", chosen = false, music = null, voice = null, busy = "", limit = 0, wanted = null, made = null, prior = null, later = null, kept = "", url = "", job = 0, looks = 0, nr = 0;
  const pictures = new Map();
  const say = (text = "", tone = "") => { for (const node of [ui.said, ui.told]) { node.textContent = text; node.dataset.tone = tone; } };
  const why = error => plainTrouble(error);
  const make = (tag, name = "", text = "") => { const node = document.createElement(tag); if (name) node.className = name; if (text) node.textContent = text; if (tag === "button") node.type = "button"; return node; };
  const dropFilm = () => { if (url) URL.revokeObjectURL(url); url = ""; made = null; ui.film.removeAttribute("src"); ui.film.load(); wind(0); };
  /** Something changed, so the finished film no longer shows how it will be: the two pictures come back. */
  const changed = () => { prior = later = null; if (made) { dropFilm(); say("You changed something. Make it again to see it."); } render(); };

  const keyOf = (cut, when) => `${cut.id} ${when.toFixed(1)} ${cut.turn}`;
  /** One picture of a clip, asked for once, turned the way the clip is. */
  function picture(cut, when) {
    const key = keyOf(cut, when);
    if (!pictures.has(key)) { if (pictures.size > 240) pictures.clear(); pictures.set(key, host.call("movie_frame", { id: cut.id, at: when, turn: cut.turn }).then(asPicture)); pictures.get(key).catch(() => pictures.delete(key)); }
    return pictures.get(key);
  }
  const put = (img, cut, when) => { const key = keyOf(cut, when); if (img.dataset.of === key) return; img.dataset.of = key; picture(cut, when).then(u => { if (img.dataset.of === key) img.src = u; }, () => { if (img.dataset.of === key) img.removeAttribute("src"); }); };

  function renderStrip() {
    ui.strip.replaceChildren(...cuts.map((cut, i) => {
      const node = make("button", "mov-clip"), img = make("img"); img.alt = ""; node.setAttribute("aria-pressed", String(i === at)); node.setAttribute("aria-label", `${words("Clip")} ${i + 1}: ${cut.name}`); node.disabled = Boolean(busy);
      const name = make("span", "mov-clip-name", cut.name), long = make("small", "", moment(longOf(cut))); name.translate = long.translate = false; put(img, cut, Math.min(cut.from + .3, cut.to)); node.append(img, name, long); node.addEventListener("click", () => { at = i; render(); }); return node;
    }));
    ui.strip.children[at]?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }
  /** A list shows what it offers, and a value that was said instead ("under 7 MB"). */
  function choose(select, value, name) { let own = select.querySelector("[data-own]"); const offered = [...select.options].some(o => !o.dataset.own && o.value === String(value)); if (offered) own?.remove(); else { if (!own) { own = make("option"); own.dataset.own = "1"; select.append(own); } own.value = String(value); own.textContent = name; } select.value = String(value); }
  function render() {
    const has = cuts.length > 0; root.dataset.state = has ? "cut" : "new"; ui.new.hidden = has; ui.work.hidden = !has; ui.get.hidden = !host.offered() || !host.missing(); ui.open.classList.toggle("mov-gold", ui.get.hidden);
    for (const node of [ui.open, ui.add]) node.disabled = Boolean(busy); if (!has) return;
    at = Math.min(at, cuts.length - 1); const cut = cuts[at]; renderStrip();
    ui.name.textContent = cut.name; for (const end of ["from", "to"]) { const slide = ui[end]; slide.max = String(cut.seconds); slide.value = String(cut[end]); slide.style.setProperty("--full", `${cut[end] / cut.seconds * 100}%`); slide.setAttribute("aria-valuetext", moment(cut[end])); if (document.activeElement !== ui[`${end}at`]) ui[`${end}at`].value = moment(cut[end]); }
    pictureEnds();
    ui.earlier.disabled = busy || at === 0; ui.later.disabled = busy || at === cuts.length - 1;
    for (const key of ["remove", "half", "from", "to", "fromat", "toat", "turn", "speed", "level", "limit", "song", "piece", "words", "speak", "shape", "size", "soft", "again", "nosong", "novoice", "loud", "voiceat"]) ui[key].disabled = Boolean(busy);
    ui.songname.textContent = music ? music.name : ""; ui.songset.hidden = !music; ui.loud.style.setProperty("--full", `${((music?.volume ?? 5) - 5) / .95}%`); ui.voiceset.hidden = !voice; if (voice) { ui.voiceat.max = String(Math.max(1, Math.floor(lengthOf(cuts)))); ui.voiceat.value = String(voice.at); ui.voiceat.style.setProperty("--full", `${voice.at / Number(ui.voiceat.max) * 100}%`); ui.voicewhen.textContent = moment(voice.at); }
    choose(ui.speed, cut.speed, `${cut.speed}× speed`); choose(ui.level, !cut.sound ? "none" : cut.keep ? cut.loud : 0, cut.sound ? `Sound at ${Math.round(cut.loud * 100)}%` : "This clip has no sound"); if (!cut.sound) ui.level.disabled = true; choose(ui.limit, limit, `Under ${limit} MB`); ui.shape.value = shape; ui.total.textContent = moment(lengthOf(cuts)); ui.make.textContent = busy === "make" ? "Stop" : made ? "Make it again" : "Make the video"; ui.make.disabled = Boolean(busy) && busy !== "make"; ui.only.disabled = Boolean(busy); ui.make.classList.toggle("mov-gold", !made); if (made && url) root.dataset.film = made.kind === "mp4" ? "video" : "sound"; else delete root.dataset.film;
    ui.save.hidden = !made; ui.save.disabled = Boolean(busy); ui.save.textContent = made?.kind === "mp3" ? "Save the sound" : "Save the video"; ui.done.hidden = !made || !url; ui.bar.hidden = busy !== "make";
  }
  /** REEL-3D-1: while it is made the film runs from the left reel onto the right one. At rest the left one is full. */
  const reels = [...root.querySelectorAll(".mov-reel")];
  function wind(part) { const turning = host.motion?.() ?? true; reels.forEach((reel, i) => { reel.style.setProperty("--wound", (Math.sqrt(.2 + .6 * (i ? part : 1 - part))).toFixed(3)); reel.style.setProperty("--turned", turning ? `${Math.round(part * (i ? 900 : 1100))}deg` : "0deg"); }); }
  /** The two ends, as soon as the slider rests a moment. */
  function pictureEnds() { clearTimeout(looks); const cut = cuts[at]; looks = view.setTimeout(() => { if (cuts[at] !== cut) return; put(ui.first, cut, cut.from); put(ui.last, cut, Math.max(cut.from, cut.to - .1)); }, 140); }
  const change = cut => { cuts[at] = cut; changed(); };

  /** Runs one thing at a time and says what went wrong. */
  async function during(what, text, work) {
    if (busy) return; const mine = ++job; busy = what; say(text); render();
    try { await work(() => mine === job); } catch (error) { if (mine === job) { const said = why(error); say(said === "cancelled" ? "Stopped." : said, said === "cancelled" ? "" : "error"); } }
    finally { if (mine === job) { busy = ""; render(); } }
  }
  function ready() { const need = host.missing(); if (need) say(need, "error"); return !need; }
  function take(clips) { const first = !cuts.length, room = MOVIE.clips - cuts.length; cuts.push(...clips.slice(0, room).map(newCut)); at = Math.max(0, cuts.length - Math.min(clips.length, room)); if (first && !chosen) shape = shapeOf(cuts[0]); if (clips.length) changed(); return clips.length > room; }
  const pick = async () => { if (!ready()) return; await during("open", "Opening…", async mine => {
    const got = await host.call("movie_pick", { kind: "video" }); if (!mine()) return; const over = take(got.clips);
    say(got.refused.length ? `${got.refused.join(", ")}: ${words("this could not be opened as a video.")}` : over ? "That is as many clips as fit in one video." : "", got.refused.length ? "error" : "");
  });
    // What was asked for before there was a video happens now.
    if (wanted && cuts.length && !busy) { const wish = wanted, told = ui.said.dataset.tone === "error" ? `${ui.said.textContent} ` : ""; wanted = null; say(told + words(said(wish))); }
  };
  const pickSong = () => during("song", "Opening…", async mine => { const got = await host.call("movie_pick", { kind: "sound" }); if (!mine()) return; if (got.refused.length) throw new Error("There is no music in that file."); say(""); if (got.clips[0]) { setMusic(got.clips[0]); } });
  function setMusic(clip) { music = { ...clip, volume: music?.volume ?? 45, at: 0 }; ui.loud.value = String(music.volume); changed(); }
  const pickPiece = id => during("song", "She plays it once for your video…", async mine => { const file = await host.piece(id); if (!mine()) return; const clip = await host.call("movie_sound", file); if (!mine()) return; say(""); setMusic({ ...clip, name: host.pieces.find(p => p.id === id)?.name ?? "" }); });
  const speak = () => { const text = ui.words.value.trim(), parts = sentences(text); if (!parts.length) { ui.words.focus(); return say("Write what she should say first."); } return during("voice", "She is saying it…", async mine => {
    const files = []; for (const part of parts) { files.push(new Uint8Array(await host.speak(part))); if (!mine()) return; } const clip = await host.call("movie_sound", joinWavs(files)); if (!mine()) return; voice = { ...clip, at: voice?.at ?? 0 }; changed();
    say(clip.seconds + voice.at > lengthOf(cuts) + .3 ? "Her words are longer than the video. What does not fit is cut off." : "Her words are in. The music gets quieter while she speaks.");
  }); };
  /** TUNE-1: the sound of a film is heard from a record of hers, not from the browser's own gray bar. */
  function tune() {
    if (ui.tune.hidden) return; const { paused, currentTime, duration } = ui.film, long = Number.isFinite(duration) ? duration : made?.seconds ?? 0;
    ui.hear.querySelector("path").setAttribute("d", paused ? "M8 5.2v13.6L19 12z" : "M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"); ui.hear.setAttribute("aria-label", words(paused ? "Listen" : "Pause")); ui.tune.dataset.on = String(!paused);
    ui.seek.max = String(long || 1); ui.seek.value = String(currentTime); ui.seek.setAttribute("aria-valuetext", moment(currentTime)); ui.when.textContent = `${moment(currentTime)} / ${moment(long)}`;
  }
  for (const name of ["play", "pause", "ended", "timeupdate", "loadedmetadata"]) ui.film.addEventListener(name, tune);
  filmBar(ui.film, { words });
  ui.hear.addEventListener("click", () => { if (ui.film.paused) void ui.film.play().catch(() => {}); else ui.film.pause(); });
  ui.seek.addEventListener("input", () => { ui.film.currentTime = Number(ui.seek.value); tune(); });
  const build = soundOnly => during("make", soundOnly ? "Taking out the sound…" : "Making the video…", async mine => {
    dropFilm(); ui.bar.value = 0; wind(0); render(); host.quiet();
    const got = await host.call("make_movie", { request: movieRequest({ cuts, shape, large: ui.size.value === "large", soft: ui.soft.checked, music, voice, limit }, soundOnly) }, event => { if (mine()) { ui.bar.value = event.done; wind(event.done); ui.said.textContent = `${words(soundOnly ? "Taking out the sound…" : "Making the video…")} ${Math.round(event.done * 100)}%`; } });
    if (!mine()) return; made = got; if (got.shown) { const bytes = await host.call("read_movie", { id: got.id, kind: got.kind }); if (!mine()) return; url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: got.kind === "mp3" ? "audio/mpeg" : "video/mp4" })); ui.film.src = url; ui.tune.hidden = got.kind !== "mp3"; ui.film.hidden = !ui.tune.hidden; tune(); ui.done.dataset.fresh = "1"; }
    say(`${words("Done")}: ${moment(got.seconds)}, ${words(sizeWords(got.bytes))}. ${words("Look at it, then save it.")}`); view.requestAnimationFrame(() => ui.done.scrollIntoView?.({ block: "nearest" }));
  });
  const save = () => made && during("save", "", async mine => { const name = await host.call("save_movie", { id: made.id, kind: made.kind, name: movieName(cuts, made.kind) }); if (!mine()) return; if (name) kept = name; say(name ? `${words("Saved")}: ${name}` : "Not saved."); });
  function stop() { if (busy !== "make") return; void host.call("stop_movie").catch(() => {}); }
  /** Everything of this film leaves the page and the device; the owner's files stay where they are. */
  let askedOver = -Infinity;
  function clear() { job++; busy = ""; cuts = []; at = 0; music = voice = wanted = null; limit = 0; chosen = false; kept = ""; prior = later = null; ui.soft.checked = false; ui.words.value = ""; dropFilm(); pictures.clear(); say(""); if (host.offered()) { nr++; const mine = nr; const again = left => host.call("clear_movie").catch(() => { if (left && mine === nr) view.setTimeout(() => again(left - 1), 600); }); void again(3); } render(); }

  for (const [id, name] of Object.entries(SHAPES)) { const o = make("option", "", name); o.value = id; ui.shape.append(o); }
  for (const [value, name] of Object.entries(SPEEDS).sort((a, b) => a[0] - b[0])) { const o = make("option", "", name); o.value = value; ui.speed.append(o); }
  for (const [value, name] of Object.entries(LOUDS).sort((a, b) => a[0] - b[0])) { const o = make("option", "", name); o.value = value; ui.level.append(o); }
  for (const mb of LIMITS) { const o = make("option", "", mb === 20 ? "Under 20 MB, for email" : `Under ${mb} MB`); o.value = String(mb); ui.limit.append(o); }
  for (const piece of host.pieces) { const o = make("option", "", piece.name); o.value = piece.id; ui.piece.append(o); }
  ui.open.addEventListener("click", () => void pick()); ui.add.addEventListener("click", () => void pick()); ui.get.addEventListener("click", () => { root.close(); host.get(); });
  for (const end of ["from", "to"]) {
    ui[end].addEventListener("input", () => change(moved(cuts[at], end, Number(ui[end].value))));
    const typed = () => { const when = readMoment(ui[`${end}at`].value); if (when !== null) change(moved(cuts[at], end, when)); ui[`${end}at`].value = moment(cuts[at][end]); };
    ui[`${end}at`].addEventListener("change", typed); ui[`${end}at`].addEventListener("keydown", event => { event.stopPropagation(); if (event.key === "Enter") { event.preventDefault(); typed(); } });
  }
  /** Turned, the first clip may need another shape around it, unless the owner chose one. */
  const turnBy = by => { const cut = turned(cuts[at], by); if (at === 0 && !chosen) shape = shapeOf(cut); change(cut); };
  ui.turn.addEventListener("click", () => turnBy(90)); ui.speed.addEventListener("change", () => change(paced(cuts[at], Number(ui.speed.value)))); ui.level.addEventListener("change", () => { const loud = Number(ui.level.value); change(loud ? louder({ ...cuts[at], keep: true }, loud) : { ...cuts[at], keep: false }); }); ui.limit.addEventListener("change", () => { limit = Number(ui.limit.value); changed(); });
  const swap = by => { [cuts[at], cuts[at + by]] = [cuts[at + by], cuts[at]]; at += by; changed(); }; ui.earlier.addEventListener("click", () => swap(-1)); ui.later.addEventListener("click", () => swap(1));
  ui.remove.addEventListener("click", () => { cuts.splice(at, 1); if (cuts.length) changed(); else clear(); });
  ui.half.addEventListener("click", () => { const cut = cuts[at], two = cuts.length < MOVIE.clips && split(cut, (cut.from + cut.to) / 2); if (!two) return say("This clip is too short to cut in two."); cuts.splice(at, 1, ...two); changed(); say("Two clips now. Move the ends to leave out what is between them."); });
  ui.song.addEventListener("click", () => void pickSong()); ui.piece.addEventListener("change", () => { const id = ui.piece.value; ui.piece.value = ""; if (id) void pickPiece(id); }); ui.nosong.addEventListener("click", () => { music = null; changed(); }); ui.loud.addEventListener("input", () => { music.volume = Number(ui.loud.value); changed(); });
  ui.speak.addEventListener("click", () => void speak()); ui.words.maxLength = MOVIE.words; ui.words.addEventListener("keydown", event => event.stopPropagation()); ui.novoice.addEventListener("click", () => { voice = null; changed(); }); ui.voiceat.addEventListener("input", () => { voice.at = Number(ui.voiceat.value); changed(); });
  ui.shape.addEventListener("change", () => { shape = ui.shape.value; chosen = true; changed(); }); ui.size.addEventListener("change", changed); ui.soft.addEventListener("change", changed);
  ui.make.addEventListener("click", () => { if (busy === "make") stop(); else void build(false); }); ui.only.addEventListener("click", () => void build(true)); ui.save.addEventListener("click", () => void save()); ui.again.addEventListener("click", () => {
    // A film with its cuts and her voice is a lot to lose to one slip, so that takes a second press.
    const time = view.performance.now(); if (cuts.length && time - askedOver > 6000) { askedOver = time; say("Press Start over once more to take everything out."); return; }
    askedOver = -Infinity; clear();
  }); ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { ui.film.pause(); }); ui.done.addEventListener("animationend", () => { delete ui.done.dataset.fresh; }); wind(0);

  /** MOVIE-TALK-1: what was said about the video. @param wish from movieNext  @returns what she says */
  function said({ do: what, seconds = 0, at: when, value, by, of, clip, to, after }) {
    if (what === "cannot") return MOVIE_CANNOT;
    if (!root.open) open(); const need = host.missing(); if (need) return need.replace(/^She needs her/, "I need my"); if (busy) return busy === "make" ? "I'm still making it. One moment." : "One moment, the page is still working.";
    if (what === "add" || !cuts.length) { if (what !== "add") wanted = AT_ONCE.has(what) ? { do: what, seconds, at: when, value, by, of } : null; void pick(); return cuts.length ? "Choose the next video." : wanted ? movieAnswer({ next: wanted }, "") : "There is no video here yet. Choose one first."; }
    const now = () => ({ before: prior, soft: ui.soft.checked, cuts: [...cuts], at, shape, chosen, limit, music: music && { ...music }, voice: voice && { ...voice } }), was = now(), cut = cuts[at], one = cuts.length > 1 ? "The clip" : "It", length = () => `${one} is ${moment(longOf(cuts[at]))} long now.`;
    // "The first ten seconds" are ten seconds as it plays; a moment like 0:20 is the one beside the picture.
    const played = seconds * cut.speed, moves = (end, to) => { if (to < 0 || to > cut.seconds || (end === "from" ? to >= cut.to : to <= cut.from)) return `${one} is only ${moment(longOf(cut))} long.`; change(moved(cut, end, to)); prior = was; return length(); };
    const restore = old => { ({ cuts, at, shape, chosen, limit, music, voice } = old); ui.soft.checked = old.soft; if (music) ui.loud.value = String(music.volume); changed(); };
    // Step by step: behind each step stands the one before it.
    if (what === "undo") { if (!prior) return "There is nothing to take back yet."; const back = prior; restore(back); prior = back.before; later = was; return "Taken back."; }
    /* asked in English only */
    if (what === "redo") { if (!later) return "There is nothing to do again."; const again = later; restore(again); prior = { ...was, before: again.before }; return "Done again."; }
    // MOVIE-REAL-1: "mute the second clip", "make them all louder".
    const many = cuts.length, spot = nth => nth === "last" ? many - 1 : nth === "next" ? at + 1 : nth === "before" ? at - 1 : nth === "other" ? many === 2 ? 1 - at : -1 : nth - 1, there = nth => spot(nth) >= 0 && spot(nth) < many;
    const few = many === 1 ? "There is only one clip here." : `There are ${many} clips here. Say which one, like “the ${many === 2 ? "second" : "third"} clip”.`;
    if (clip === "all") { let back = ""; for (let i = 0; i < cuts.length; i++) { at = i; const count = cuts.length; back = said({ do: what, seconds, at: when, value, by, of }); i += Math.max(0, cuts.length - count); } at = Math.min(was.at, cuts.length - 1); render(); prior = was; return many === 1 ? back : `I did that to ${many === 2 ? "both" : `all ${many}`} clips. The video is ${moment(lengthOf(cuts))} long.`; }
    if (what === "swap") {
      const a = clip === undefined ? 0 : spot(clip), b = clip === undefined ? many - 1 : spot(value); if (many < 2) return few; if (clip !== undefined && (!there(clip) || !there(value) || a === b)) return few;
      const row = [...cuts]; if (clip === undefined) row.reverse(); else [row[a], row[b]] = [row[b], row[a]]; cuts = row; at = 0; changed(); prior = was; return many === 2 ? `“${cuts[0].name}” comes first now.` : clip === undefined ? "They play in the other order now." : "Those two changed places.";
    }
    if (clip !== undefined) { if (!there(clip)) return few; at = spot(clip); render(); if (what === "pick") { return `That is clip ${at + 1}, “${cuts[at].name}”. It is ${moment(longOf(cuts[at]))} long.`; } const back = said({ do: what, seconds, at: when, value, by, of, to, after }); if (prior) prior = { ...prior, at: was.at }; return back; }
    if (what === "move" || what === "beside") {
      if (many < 2) return few; let goal = at + (by ?? 0); if (what === "beside") { if (!there(value) || spot(value) === at) return few; goal = spot(value) + (after ? 1 : 0) - (at < spot(value) ? 1 : 0); } else if (to) goal = to === "first" ? 0 : many - 1;
      if (goal < 0 || goal >= many || goal === at) return goal <= 0 ? "It is the first one already." : goal >= many - 1 ? "It is the last one already." : "It stands there already."; cuts = placed(cuts, at, goal); at = goal; changed(); prior = was; return goal === 0 ? "It comes first now." : goal === many - 1 ? "It comes last now." : `It is clip ${goal + 1} now.`;
    }
    if (what === "double") { if (many >= MOVIE.clips) return "That is as many clips as fit in one video."; cuts.splice(at + 1, 0, { ...cut }); changed(); prior = was; return `It plays twice now. The video is ${moment(lengthOf(cuts))} long.`; }
    if (what === "share") { change(moved(cut, "to", cut.from + (cut.to - cut.from) * value)); prior = was; return `I kept the first half. ${length()} If you meant faster, say “undo that” and “make it twice as fast”.`; }
    if (what === "give") { const more = seconds * cut.speed, edge = when === "from" ? cut.from - more : cut.to + more; if (when === "from" ? cut.from <= 0 : cut.to >= cut.seconds) return when === "from" ? "It begins where the filming began already." : "It goes to the very end already."; change(moved(cut, when, edge)); prior = was; return length(); }
    if (what === "soft") { if (ui.soft.checked === value) return value ? "It fades in and out already." : "It has no fades."; ui.soft.checked = value; changed(); prior = was; return !value ? "The fades are gone." : many > 1 ? "Each clip comes softly out of the dark now and goes back into it, so the video begins and ends that way too." : "It comes softly out of the dark now and fades out at the end."; }
    if (what === "gain") {
      if (!cut.sound) return "This clip has no sound."; const next = louder({ ...cut, keep: true }, value ?? cut.loud * by); if (next.loud === cut.loud && cut.keep) return value ? "It is as loud as it was filmed already." : by > 1 ? "That is as loud as I can make it." : "That is as quiet as I can make it. To silence it, say “mute it”.";
      change(next); prior = was; const its = many > 1 ? "The sound of this clip" : "Its sound"; return next.loud === 1 ? `${its} is as loud as it was filmed.` : `${its} is ${(value ?? by) > 1 ? "louder" : "quieter"} now. You hear it when the video is made.`;
    }
    if (what === "piece") { void pickPiece(value); return `I play “${host.pieces.find(p => p.id === value)?.name ?? "it"}” for your video. One moment.`; }
    if (what === "voiceat") { if (!voice) return "My voice is not in it yet. Say “say:” and the words."; const end = Math.max(0, lengthOf(cuts) - voice.seconds); if (value !== "end" && value >= lengthOf(cuts)) return `The video is only ${moment(lengthOf(cuts))} long.`; voice.at = value === "end" ? Math.floor(end) : value; changed(); prior = was; return `I start speaking at ${moment(voice.at)} now.`; }
    /* for every language */
    if (what === "long") return `The video is ${moment(lengthOf(cuts))} long.`; if (what === "head") return moves("from", cut.from + played); if (what === "tail") return moves("to", cut.to - played); if (what === "keepfirst") return moves("to", cut.from + played); if (what === "keeplast") return moves("from", cut.to - played);
    if (what === "from" || what === "to") { const to = readMoment(when); return to === null ? "Say the moment like 0:20." : moves(what, to); } if (what === "span") { const from = readMoment(when), to = readMoment(value); if (from === null || to === null || from >= to || to > cut.seconds) return `${one} is only ${moment(cut.seconds)} long.`; change(moved(moved({ ...cut, from: 0, to: cut.seconds }, "to", to), "from", from)); prior = was; return length(); }
    if (what === "both") { const answers = of.map(said); prior = was; return answers.join(" "); }
    if (what === "turn") { turnBy(value); prior = was; return value === 180 ? "I turned it all the way around." : value === 270 ? "I turned it a quarter to the left. If that is still wrong, say “turn it again”." : "I turned it a quarter to the right. If that is still wrong, say “turn it again”."; }
    if (what === "speed") { change(paced(cut, value ?? cut.speed * by)); prior = was; const now = cuts[at].speed, long = moment(longOf(cuts[at])); return now === 1 ? `It plays at its normal speed and is ${long} long.` : `It plays at ${now}× speed now and is ${long} long.`; }
    if (what === "limit") {
      if (value === 0) { limit = 0; changed(); prior = was; return "The file can be as large as it needs to be."; }
      const next = value ?? (limit ? LIMITS.filter(mb => mb < limit).at(-1) : 20); if (!next) return `It stays under ${limit} MB already. Say a size if it has to be smaller, like “under 3 MB”.`; if (next > LARGEST) return `The largest I can promise is under ${LARGEST} MB.`;
      limit = next; changed(); prior = was; return `The finished file stays under ${next} MB. Say “make it” when you are ready.`;
    }
    if (what === "middle") return "Tell me from when to when, like “cut out 0:10 to 0:20”.";
    if (what === "dropspan") {
      const from = readMoment(when), to = readMoment(value), ends = `${moment(cut.from)} to ${moment(cut.to)}`; if (from === null || to === null || from >= to) return "Say the two moments like “cut out 0:10 to 0:20”."; if (from >= cut.to || to <= cut.from) return `That part is not in this clip. It goes from ${ends}.`;
      const left = without(cut, from, to); if (!left.length) return "That would leave nothing of it. Say “remove this clip” to take it out."; if (cuts.length - 1 + left.length > MOVIE.clips) return "That is as many clips as fit in one video.";
      cuts.splice(at, 1, ...left); changed(); prior = was; return `That part is out. The video is ${moment(lengthOf(cuts))} long now.`;
    }
    if (what === "half") { const many = cuts.length; ui.half.click(); if (cuts.length === many) return "This clip is too short to cut in two."; prior = was; return "Two clips now. Move the ends to leave out what is between them."; }
    if (what === "sound") { if (!cut.sound) return "This clip has no sound."; change({ ...cut, keep: value }); prior = was; return value ? "Its own sound is back." : "It is silent now."; }
    if (what === "song") { void pickSong(); return "Choose the music. I turn it down while I speak and let it end softly."; } if (what === "nosong") { if (!music) return "There is no music in it."; music = null; changed(); prior = was; return "The music is out."; }
    if (what === "loud") { if (!music) return "There is no music in it yet."; music.volume = Math.max(5, Math.min(100, music.volume + value)); ui.loud.value = String(music.volume); changed(); prior = was; return value > 0 ? "The music is louder now." : "The music is quieter now."; }
    if (what === "say") { ui.words.value = value; void speak(); return `I'm putting “${value}” over it.`; } if (what === "voice") { ui.words.focus(); return "What should I say? Write it there, or tell me: say, and then the words."; } if (what === "novoice") { if (!voice) return "My voice is not in it."; voice = null; changed(); prior = was; return "My words are out."; }
    if (what === "shape") { shape = value; chosen = true; changed(); prior = was; return `The video is ${value} now.`; } if (what === "remove") { ui.remove.click(); if (cuts.length) prior = was; return cuts.length ? "That clip is out." : "The page is empty again."; } if (what === "again") { clear(); return "The page is empty again. Your own videos stay where they are."; }
    if (what === "only") { void build(true); return "I'm taking out the sound. Then listen to it, and say “save it”."; } if (what === "save" && made) { void save(); return "Choose where to keep it."; }
    void build(false); return what === "save" ? "I'm making the video first. Then look at it, and say “save it”." : "I'm making the video. Then look at it, and say “save it”.";
  }
  function open(wish = {}) { if (!root.open) root.showModal(); wanted = cuts.length ? null : wish.next ?? null; if (!busy) say(host.missing()); render(); if (wish.focus === "voice" && cuts.length) ui.words.focus(); else if (wish.focus === "music" && cuts.length) ui.song.focus(); else root.querySelector("h2")?.focus({ preventScroll: true }); }

  return {
    get isOpen() { return root.open; }, get running() { return busy === "make"; }, forget: clear, refresh: render,
    get count() { return cuts.length; },
    /** What the page holds, for what is asked about it. */
    get state() { const cut = cuts[at]; return { names: cuts.map(c => c.name), long: lengthOf(cuts), clip: cut ? longOf(cut) : 0, made: made && { kind: made.kind, bytes: made.bytes, seconds: made.seconds }, making: busy === "make", part: ui.bar.value, busy: Boolean(busy), kept, limit, music: Boolean(music), pieces: host.pieces, undo: Boolean(prior) }; },
    /** The finished film on the page. */
    play() { if (!root.open) open(); ui.done.scrollIntoView?.({ block: "nearest" }); void ui.film.play().catch(() => {}); }, pause() { if (ui.film.paused) return false; ui.film.pause(); return true; }, stop,
    said,
    /** @param wish from parseMovieRequest */
    open,
    /** One of her own films, sent over from the Studio. */
    async bring({ id, scene, name }) { open(); if (!ready()) return; await during("open", "Opening…", async mine => { const clip = await host.call("movie_made", { id, scene, name }); if (!mine()) return; take([clip]); say(""); }); },
  };
}
