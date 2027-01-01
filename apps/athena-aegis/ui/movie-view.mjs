/**
 * MOVIE-1: the page Edit videos. The clips stand in a row; the one that is
 * chosen shows its first and its last picture. movie.rs does the work.
 */
import { MOVIE, SHAPES, joinWavs, lengthOf, moment, moved, movieName, movieRequest, newCut, readMoment, sentences, shapeOf, sizeWords, split } from "./movie-logic.mjs";

/** The app lets a page show pictures as data only, not as a blob. */
function asPicture(raw) { const bytes = new Uint8Array(raw); let text = ""; for (let i = 0; i < bytes.length; i += 30000) text += String.fromCharCode(...bytes.subarray(i, i + 30000)); return `data:image/jpeg;base64,${btoa(text)}`; }

/**
 * @param host.missing() what is needed first, or ""  @param host.offered() whether this device can  @param host.get() opens Downloads
 * @param host.call(command, args, seen) asks movie.rs  @param host.speak(text) resolves to a WAV file of her voice
 * @param host.pieces [{ id, name }] she can play  @param host.piece(id) resolves to a WAV file of one
 */
export function createMovieView(root, host) {
  const document = root.ownerDocument, view = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-mov]")].map(node => [node.dataset.mov, node])), words = host.translate ?? (text => text);
  let cuts = [], at = 0, shape = "wide", chosen = false, music = null, voice = null, busy = "", made = null, prior = null, url = "", job = 0, looks = 0, nr = 0;
  const pictures = new Map();
  const say = (text = "", tone = "") => { for (const node of [ui.said, ui.told]) { node.textContent = text; node.dataset.tone = tone; } };
  const why = error => String(error?.message ?? error);
  const make = (tag, name = "", text = "") => { const node = document.createElement(tag); if (name) node.className = name; if (text) node.textContent = text; if (tag === "button") node.type = "button"; return node; };
  const dropFilm = () => { if (url) URL.revokeObjectURL(url); url = ""; made = null; ui.film.removeAttribute("src"); ui.film.load(); };
  /** Something changed, so the finished film no longer shows how it will be: the two pictures come back. */
  const changed = () => { prior = null; if (made) { dropFilm(); say("You changed something. Make it again to see it."); } render(); };

  /** One picture of a clip, asked for once. */
  function picture(cut, when) {
    const key = `${cut.id} ${when.toFixed(1)}`;
    if (!pictures.has(key)) { if (pictures.size > 240) pictures.clear(); pictures.set(key, host.call("movie_frame", { id: cut.id, at: when }).then(asPicture)); pictures.get(key).catch(() => pictures.delete(key)); }
    return pictures.get(key);
  }
  const put = (img, cut, when) => { const key = `${cut.id} ${when.toFixed(1)}`; if (img.dataset.of === key) return; img.dataset.of = key; picture(cut, when).then(u => { if (img.dataset.of === key) img.src = u; }, () => { if (img.dataset.of === key) img.removeAttribute("src"); }); };

  function renderStrip() {
    ui.strip.replaceChildren(...cuts.map((cut, i) => {
      const node = make("button", "mov-clip"), img = make("img"); img.alt = ""; node.setAttribute("aria-pressed", String(i === at)); node.setAttribute("aria-label", `${words("Clip")} ${i + 1}: ${cut.name}`); node.disabled = Boolean(busy);
      const name = make("span", "mov-clip-name", cut.name), long = make("small", "", moment(cut.to - cut.from)); name.translate = long.translate = false; put(img, cut, Math.min(cut.from + .3, cut.to)); node.append(img, name, long); node.addEventListener("click", () => { at = i; render(); }); return node;
    }));
    ui.strip.children[at]?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }
  function render() {
    const has = cuts.length > 0; root.dataset.state = has ? "cut" : "new"; ui.new.hidden = has; ui.work.hidden = !has; ui.get.hidden = !host.offered() || !host.missing(); ui.open.classList.toggle("mov-gold", ui.get.hidden);
    for (const node of [ui.open, ui.add]) node.disabled = Boolean(busy); if (!has) return;
    at = Math.min(at, cuts.length - 1); const cut = cuts[at]; renderStrip();
    ui.name.textContent = cut.name; for (const end of ["from", "to"]) { const slide = ui[end]; slide.max = String(cut.seconds); slide.value = String(cut[end]); slide.style.setProperty("--full", `${cut[end] / cut.seconds * 100}%`); slide.setAttribute("aria-valuetext", moment(cut[end])); if (document.activeElement !== ui[`${end}at`]) ui[`${end}at`].value = moment(cut[end]); }
    ui.sound.checked = cut.keep && cut.sound; ui.sound.disabled = !cut.sound || Boolean(busy); ui.soundwords.textContent = cut.sound ? "Keep its own sound" : "This clip has no sound"; pictureEnds();
    ui.earlier.disabled = busy || at === 0; ui.later.disabled = busy || at === cuts.length - 1;
    for (const key of ["remove", "half", "from", "to", "fromat", "toat", "song", "piece", "words", "speak", "shape", "size", "soft", "again", "nosong", "novoice", "loud", "voiceat"]) ui[key].disabled = Boolean(busy);
    ui.songname.textContent = music ? music.name : ""; ui.songset.hidden = !music; ui.loud.style.setProperty("--full", `${((music?.volume ?? 5) - 5) / .95}%`); ui.voiceset.hidden = !voice; if (voice) { ui.voiceat.max = String(Math.max(1, Math.floor(lengthOf(cuts)))); ui.voiceat.value = String(voice.at); ui.voiceat.style.setProperty("--full", `${voice.at / Number(ui.voiceat.max) * 100}%`); ui.voicewhen.textContent = moment(voice.at); }
    ui.shape.value = shape; ui.total.textContent = moment(lengthOf(cuts)); ui.make.textContent = busy === "make" ? "Stop" : made ? "Make it again" : "Make the video"; ui.make.disabled = Boolean(busy) && busy !== "make"; ui.only.disabled = Boolean(busy); ui.make.classList.toggle("mov-gold", !made); if (made && url) root.dataset.film = made.kind === "mp4" ? "video" : "sound"; else delete root.dataset.film;
    ui.save.hidden = !made; ui.save.disabled = Boolean(busy); ui.save.textContent = made?.kind === "mp3" ? "Save the sound" : "Save the video"; ui.done.hidden = !made || !url; ui.bar.hidden = busy !== "make";
  }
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
  const pick = () => ready() && during("open", "Opening…", async mine => {
    const got = await host.call("movie_pick", { kind: "video" }); if (!mine()) return; const over = take(got.clips);
    say(got.refused.length ? `${got.refused.join(", ")}: ${words("this could not be opened as a video.")}` : over ? "That is as many clips as fit in one video." : "", got.refused.length ? "error" : "");
  });
  const pickSong = () => during("song", "Opening…", async mine => { const got = await host.call("movie_pick", { kind: "sound" }); if (!mine()) return; if (got.refused.length) throw new Error("There is no music in that file."); say(""); if (got.clips[0]) { setMusic(got.clips[0]); } });
  function setMusic(clip) { music = { ...clip, volume: music?.volume ?? 45, at: 0 }; ui.loud.value = String(music.volume); changed(); }
  const pickPiece = id => during("song", "She plays it once for your video…", async mine => { const file = await host.piece(id); if (!mine()) return; const clip = await host.call("movie_sound", file); if (!mine()) return; say(""); setMusic({ ...clip, name: host.pieces.find(p => p.id === id)?.name ?? "" }); });
  const speak = () => { const text = ui.words.value.trim(), parts = sentences(text); if (!parts.length) { ui.words.focus(); return say("Write what she should say first."); } return during("voice", "She is saying it…", async mine => {
    const files = []; for (const part of parts) { files.push(new Uint8Array(await host.speak(part))); if (!mine()) return; } const clip = await host.call("movie_sound", joinWavs(files)); if (!mine()) return; voice = { ...clip, at: voice?.at ?? 0 }; changed();
    say(clip.seconds + voice.at > lengthOf(cuts) + .3 ? "Her words are longer than the video. What does not fit is cut off." : "Her words are in. The music gets quieter while she speaks.");
  }); };
  const build = soundOnly => during("make", soundOnly ? "Taking out the sound…" : "Making the video…", async mine => {
    dropFilm(); ui.bar.value = 0; render(); host.quiet();
    const got = await host.call("make_movie", { request: movieRequest({ cuts, shape, large: ui.size.value === "large", soft: ui.soft.checked, music, voice }, soundOnly) }, event => { if (mine()) { ui.bar.value = event.done; ui.said.textContent = `${words(soundOnly ? "Taking out the sound…" : "Making the video…")} ${Math.round(event.done * 100)}%`; } });
    if (!mine()) return; made = got; if (got.shown) { const bytes = await host.call("read_movie", { id: got.id, kind: got.kind }); if (!mine()) return; url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: got.kind === "mp3" ? "audio/mpeg" : "video/mp4" })); ui.film.src = url; ui.film.classList.toggle("mov-sound", got.kind === "mp3"); }
    say(`${words("Done")}: ${moment(got.seconds)}, ${words(sizeWords(got.bytes))}. ${words("Look at it, then save it.")}`); view.requestAnimationFrame(() => ui.done.scrollIntoView?.({ block: "nearest" }));
  });
  const save = () => made && during("save", "", async mine => { const name = await host.call("save_movie", { id: made.id, kind: made.kind, name: movieName(cuts, made.kind) }); if (mine()) say(name ? `${words("Saved")}: ${name}` : "Not saved."); });
  function stop() { if (busy !== "make") return; void host.call("stop_movie").catch(() => {}); }
  /** Everything of this film leaves the page and the device; the owner's files stay where they are. */
  let askedOver = -Infinity;
  function clear() { job++; busy = ""; cuts = []; at = 0; music = voice = null; chosen = false; ui.words.value = ""; dropFilm(); pictures.clear(); say(""); if (host.offered()) { nr++; const mine = nr; const again = left => host.call("clear_movie").catch(() => { if (left && mine === nr) view.setTimeout(() => again(left - 1), 600); }); void again(3); } render(); }

  for (const [id, name] of Object.entries(SHAPES)) { const o = make("option", "", name); o.value = id; ui.shape.append(o); }
  for (const piece of host.pieces) { const o = make("option", "", piece.name); o.value = piece.id; ui.piece.append(o); }
  ui.open.addEventListener("click", () => void pick()); ui.add.addEventListener("click", () => void pick()); ui.get.addEventListener("click", () => { root.close(); host.get(); });
  for (const end of ["from", "to"]) {
    ui[end].addEventListener("input", () => change(moved(cuts[at], end, Number(ui[end].value))));
    const typed = () => { const when = readMoment(ui[`${end}at`].value); if (when !== null) change(moved(cuts[at], end, when)); ui[`${end}at`].value = moment(cuts[at][end]); };
    ui[`${end}at`].addEventListener("change", typed); ui[`${end}at`].addEventListener("keydown", event => { event.stopPropagation(); if (event.key === "Enter") { event.preventDefault(); typed(); } });
  }
  ui.sound.addEventListener("change", () => change({ ...cuts[at], keep: ui.sound.checked }));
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
  root.addEventListener("close", () => { ui.film.pause(); });

  return {
    get isOpen() { return root.open; }, get running() { return busy === "make"; }, forget: clear, refresh: render,
    get count() { return cuts.length; },
    /** MOVIE-TALK-1: what was said about the video. @param wish from movieNext  @returns what she says */
    said({ do: what, seconds = 0, at: when, value }) {
      if (what === "cannot") return "That I can't do to a video. I can cut it, join it with others, make it tall, wide or square, and add music or my voice.";
      if (!root.open) this.open(); const need = host.missing(); if (need) return need.replace(/^She needs her/, "I need my"); if (busy) return busy === "make" ? "I'm still making it. One moment." : "One moment, the page is still working.";
      if (what === "add" || !cuts.length) { void pick(); return cuts.length ? "Choose the next video." : "There is no video here yet. Choose one first."; }
      const now = () => ({ cuts: [...cuts], at, shape, chosen, music: music && { ...music }, voice: voice && { ...voice } }), was = now(), cut = cuts[at], one = cuts.length > 1 ? "The clip" : "It", length = () => `${one} is ${moment(cuts[at].to - cuts[at].from)} long now.`;
      const moves = (end, to) => { if (to < 0 || to > cut.seconds || (end === "from" ? to >= cut.to : to <= cut.from)) return `${one} is only ${moment(cut.to - cut.from)} long.`; change(moved(cut, end, to)); prior = was; return length(); };
      if (what === "undo") { if (!prior) return "There is nothing to take back yet."; ({ cuts, at, shape, chosen, music, voice } = prior); prior = null; changed(); return "Taken back."; }
      if (what === "long") return `The video is ${moment(lengthOf(cuts))} long.`; if (what === "head") return moves("from", cut.from + seconds); if (what === "tail") return moves("to", cut.to - seconds); if (what === "keepfirst") return moves("to", cut.from + seconds); if (what === "keeplast") return moves("from", cut.to - seconds);
      if (what === "from" || what === "to") { const to = readMoment(when); return to === null ? "Say the moment like 0:20." : moves(what, to); } if (what === "span") { const from = readMoment(when), to = readMoment(value); if (from === null || to === null || from >= to || to > cut.seconds) return `${one} is only ${moment(cut.seconds)} long.`; change(moved(moved({ ...cut, from: 0, to: cut.seconds }, "to", to), "from", from)); prior = was; return length(); }
      if (what === "half") { const many = cuts.length; ui.half.click(); if (cuts.length === many) return "This clip is too short to cut in two."; prior = was; return "Two clips now. Move the ends to leave out what is between them."; }
      if (what === "sound") { if (!cut.sound) return "This clip has no sound."; change({ ...cut, keep: value }); prior = was; return value ? "Its own sound is back." : "It is silent now."; }
      if (what === "song") { void pickSong(); return "Choose the music. I turn it down while I speak and let it end softly."; } if (what === "nosong") { if (!music) return "There is no music in it."; music = null; changed(); prior = was; return "The music is out."; }
      if (what === "loud") { if (!music) return "There is no music in it yet."; music.volume = Math.max(5, Math.min(100, music.volume + value)); ui.loud.value = String(music.volume); changed(); prior = was; return value > 0 ? "The music is louder now." : "The music is quieter now."; }
      if (what === "say") { ui.words.value = value; void speak(); return `I'm putting “${value}” over it.`; } if (what === "voice") { ui.words.focus(); return "What should I say? Write it there, or tell me: say, and then the words."; } if (what === "novoice") { if (!voice) return "My voice is not in it."; voice = null; changed(); prior = was; return "My words are out."; }
      if (what === "shape") { shape = value; chosen = true; changed(); prior = was; return `The video is ${value} now.`; } if (what === "remove") { ui.remove.click(); if (cuts.length) prior = was; return cuts.length ? "That clip is out." : "The page is empty again."; } if (what === "again") { clear(); return "The page is empty again. Your own videos stay where they are."; }
      if (what === "only") { void build(true); return "I'm taking out the sound. Then listen to it, and say “save it”."; } if (what === "save" && made) { void save(); return "Choose where to keep it."; }
      void build(false); return what === "save" ? "I'm making the video first. Then look at it, and say “save it”." : "I'm making the video. Then look at it, and say “save it”.";
    },
    /** @param wish from parseMovieRequest */
    open(wish = {}) { if (!root.open) root.showModal(); if (!busy) say(host.missing()); render(); if (wish.focus === "voice" && cuts.length) ui.words.focus(); else if (wish.focus === "music" && cuts.length) ui.song.focus(); else root.querySelector("h2")?.focus({ preventScroll: true }); },
    /** One of her own films, sent over from the Studio. */
    async bring({ id, scene, name }) { this.open(); if (!ready()) return; await during("open", "Opening…", async mine => { const clip = await host.call("movie_made", { id, scene, name }); if (!mine()) return; take([clip]); say(""); }); },
  };
}
