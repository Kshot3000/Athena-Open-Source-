/**
 * MUSIC-VIEW-1, MUSIC-2: the Music view. One page to choose from, one where
 * Butterchurn draws what plays. On a PC the music goes on when the view is
 * closed, with a small player beside the chats.
 * With motion paused the picture holds still and the music goes on.
 */
import { deviceStorage } from "./device-storage.mjs";
import { PIECES, pieceById } from "./music-pieces.mjs";
import { createStudio } from "./music-render.mjs";
import { SCENES, sceneById } from "./music-scenes.mjs";
import { createSongs, findSongs } from "./music-songs.mjs";
import { SOUNDS } from "./music-sounds.mjs";
import { clock, createPlayer, musicAnswer, songOfPiece } from "./music-source.mjs";
import { clockWords, takeUntil } from "./music-until.mjs";
import { createViewPace } from "./pace.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";

const SCENE_KEY = "athena.music.scene.v1", HOW_KEY = "athena.music.how.v1", TURN = 28000, REST = 4200, FEW = 200, GROWN = 24;
// Its lines are one dot wide. Drawn finer than this they lose their light on a large screen.
const FINEST = 1600;
const GLYPHS = { play: "M8 5.2v13.6L19 12z", pause: "M7 5h3.6v14H7zM13.4 5H17v14h-3.6z", next: "M6 5.4v13.2L15.4 12zM16 5h2.4v14H16z", back: "M18 5.4v13.2L8.6 12zM5.6 5H8v14H5.6z", stop: "M6.5 6.5h11v11h-11z",
  mixed: "M4 7h3.2c4.6 0 5 10 9.6 10H20M4 17h3.2c1.7 0 2.8-1.4 3.6-3M13.2 10c.8-1.6 1.9-3 3.6-3H20M17.6 4.4 20.2 7l-2.6 2.6M17.6 14.4l2.6 2.6-2.6 2.6", once: "M7 7h9.5A3.5 3.5 0 0 1 20 10.5v3a3.5 3.5 0 0 1-3.5 3.5h-9A3.5 3.5 0 0 1 4 13.5V12M9.6 4.4 7 7l2.6 2.6M12.8 10v4M11.6 10.8l1.2-.8",
  looks: "M12 3.5l1.7 5 5.3 1.5-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.5zM18.5 15.5v5M16 18h5", queue: "M4 6.5h12M4 11.5h12M4 16.5h7M16 14v6l4.5-3z", rest: "M12 4.2a7.8 7.8 0 1 0 0 15.6 7.8 7.8 0 0 0 0-15.6zM12 7.6V12l3 2", speaker: "M4 9.5v5h3.4L12 18.5v-13L7.4 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.7 7.7 0 0 1 0 11", note: "M9 17.5V6l10-2v11.5M9 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z" };
const SOLID = /^(?:play|pause|next|back|stop)$/;
/** The mood that fits the hour, when somebody only asks for "some music". */
export const moodFor = hour => hour >= 5 && hour < 11 ? "morning" : hour >= 20 || hour < 5 ? "night" : "sea";

export function createMusic(root, host) {
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const current = (node, on) => { if (on) node.setAttribute("aria-current", "true"); else node.removeAttribute("aria-current"); };
  const button = (text, act) => { const node = make("button", "", text); node.type = "button"; node.addEventListener("click", act); return node; };
  const glyph = name => { const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path"); svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); svg.classList.add("music-glyph"); if (SOLID.test(name)) svg.classList.add("music-solid"); path.setAttribute("d", GLYPHS[name]); svg.append(path); return svg; };
  const ui = Object.fromEntries([...root.querySelectorAll("[data-music]")].map(node => [node.dataset.music, node]));
  const chip = host.chip ? Object.fromEntries(["open", "play", "stop"].map(name => [name, host.chip.querySelector(`[data-chip=${name}]`)])) : null;
  const studio = host.studio ?? createStudio(), player = createPlayer({ onChange: render, render: notes => studio.render(notes), ...(host.makeContext ? { makeContext: host.makeContext } : {}) });
  const songs = createSongs({ ...host.native, changed: song => { for (const row of root.querySelectorAll(".music-row")) if (row.song === song) dress(row); if (player.song === song) { render(); announce(); } } });
  let engine = null, pending = null, scene = SCENES[0], auto = true, turned = 0, drawn = false, seeking = false, rest = 0, beat = 0, shown = -1, most = FEW, was = null, told = "", card = 0, starting = 0;
  try { const kept = SCENES.find(s => s.id === deviceStorage().getItem(SCENE_KEY)); if (kept) { scene = kept; auto = false; } } catch { /* Start with the first. */ }
  try { const how = JSON.parse(deviceStorage().getItem(HOW_KEY)) ?? {}; if (Number.isFinite(how.volume)) player.setVolume(how.volume); player.mixed = how.mixed === true; } catch { /* As it comes. */ }
  const remember = () => { try { deviceStorage().setItem(HOW_KEY, JSON.stringify({ volume: player.volume, mixed: player.mixed })); } catch { /* It lasts until the app closes. */ } };
  const keep = id => { try { if (id) deviceStorage().setItem(SCENE_KEY, id); else deviceStorage().removeItem(SCENE_KEY); } catch { /* The same. */ } };
  // A song shows its own cover. A mood of hers has a painted one, any other piece a thing on blue enamel, and a song without a cover is a record.
  const picture = song => song?.cover ?? `./assets/${song?.art ?? "play/vinyl"}.webp`;
  function cover(node, song) { const url = song ? picture(song) : ""; if (node.dataset.url === url) return; node.dataset.url = url; const thing = Boolean(url) && !song.cover && !song.art?.includes("cover-"); node.toggleAttribute("data-thing", thing); node.style.backgroundImage = !url ? "" : thing ? `url("${url}"),var(--enamel)` : `url("${url}")`; }

  // What there is to choose from.
  ui.moods.append(...PIECES.filter(p => p.own).map(piece => { const node = button("", () => piecePlay(piece.id)); node.className = "music-mood"; node.dataset.mood = piece.id; node.style.backgroundImage = `url("${picture(piece)}")`; node.append(make("strong", "", piece.name), make("span", "", piece.line)); return node; }));
  ui.known.append(...PIECES.filter(p => !p.own).map((piece, i, all) => row(songOfPiece(piece), () => start(() => player.setSongs(all.map(songOfPiece), i)), piece.line)));
  ui.sounds.append(...SOUNDS.map((sound, i, all) => row(songOfPiece(sound), () => start(() => player.setSongs(all.map(songOfPiece), i)), sound.line)));
  ui.ends.append(...[[15, "15 minutes"], [30, "30 minutes"], [45, "45 minutes"], [60, "1 hour"], [120, "2 hours"], [480, "8 hours"]].map(([minutes, words]) => button(words, () => { player.stopAt(Date.now() + minutes * 60000); panel(""); })));
  function row(song, act, line = "") {
    const item = make("li"), node = button("", act), words = make("span", "music-words"); node.className = "music-row"; node.song = song; node.append(make("i", "music-cover"), words); words.append(make("strong"), make("small")); node.line = line; dress(node); item.append(node); return item;
  }
  /** Put a song's name, maker and cover on its row. The owner's own names stay as they are. */
  function dress(node) {
    const { song } = node, [name, by] = node.querySelector(".music-words").children; name.textContent = song.name; by.textContent = song.piece && pieceById(song.piece).sound ? node.line : node.line ? `${song.by} · ${node.line}` : [song.by, song.album].filter(Boolean).join(" · ") || song.where || (song.away ? "Not on this PC yet" : ""); if (!song.piece) node.translate = false;
    cover(node.querySelector(".music-cover"), song); current(node, player.song === song || Boolean(song.piece) && player.song?.piece === song.piece);
  }
  ui.scenes.append(...SCENES.map(s => { const node = button("", () => { auto = false; keep(s.id); use(s); }); node.dataset.scene = s.id; node.style.backgroundImage = `url("./assets/music/${s.id}.webp")`; node.append(make("span", "", s.name)); return node; }));
  const seen = new IntersectionObserver(rows => { for (const { isIntersecting, target } of rows) if (isIntersecting) { seen.unobserve(target); songs.look(target.song); } }, { rootMargin: "200px" });
  function mine() {
    const all = songs.all, asked = ui.find.value.trim(), list = asked ? findSongs(all, asked).length ? findSongs(all, asked) : all.filter(s => `${s.name} ${s.by} ${s.where ?? ""}`.toLowerCase().includes(asked.toLowerCase())) : all;
    root.toggleAttribute("data-mine", all.length > 0); ui.find.hidden = all.length < 13; ui.folder.hidden = !songs.canKeep || host.child?.() === true; ui.folder.textContent = songs.place ? "Another folder" : "Choose a folder"; ui.forget.hidden = !songs.place; ui.mine.hidden = !all.length;
    ui.hint.hidden = !all.length && !songs.place; ui.hint.textContent = !all.length ? songs.place ? `There are no songs in ${songs.place.name}.` : "" : asked && !list.length ? "No song is called that." : songs.place ? `${all.length} songs · ${songs.place.name}${songs.place.more ? ", the first ones" : ""}` : all.length === 1 ? "1 song" : `${all.length} songs`;
    seen.disconnect(); const rows = list.slice(0, most).map((song, i) => row(song, () => start(() => player.setSongs(list, i))));
    if (list.length > most) { const more = make("li"); more.append(button("Show more", () => { most += FEW; mine(); })); rows.push(more); } ui.mine.replaceChildren(...rows); for (const node of ui.mine.querySelectorAll(".music-row")) seen.observe(node);
  }

  // The drawing.
  function openEngine() {
    // Each step has the graphics driver build something, so each gets a picture of its own.
    const picture = () => new Promise(done => setTimeout(() => requestAnimationFrame(done), 0));
    return pending ??= Promise.all([import("./vendor/butterchurn/butterchurn.min.js"), takeBack(ui.canvas)]).then(async ([{ default: library }]) => {
      const made = library.createVisualizer(player.context, ui.canvas, { width: 800, height: 600, pixelRatio: 1, textureRatio: 1, meshWidth: host.phone ? 24 : 48, meshHeight: host.phone ? 18 : 36 });
      await picture(); made.connectAudio(player.tap); fit(made); await picture(); made.loadPreset(scene.preset, 0); await picture(); engine = made; fit(); turned = performance.now(); drawn = false;
    }).catch(() => { root.dataset.scene = "off"; say("This device cannot draw the visuals. The music still plays."); });
  }
  function fit(on = engine) {
    if (!on) return; const ratio = Math.min(FINEST / (ui.canvas.clientWidth || 1), pace.sharpness * Math.min(devicePixelRatio || 1, host.phone ? 0.75 : 1.5)), w = Math.round(ui.canvas.clientWidth * ratio), h = Math.round(ui.canvas.clientHeight * ratio);
    if (!w || !h || ui.canvas.width === w && ui.canvas.height === h) return; ui.canvas.width = w; ui.canvas.height = h; on.setRendererSize(w, h); drawn = false;
  }
  function use(next) { scene = next; turned = performance.now(); engine?.loadPreset(scene.preset, host.motion() ? 2.6 : 0); drawn = false; render(); }
  const pace = createViewPace(() => fit());
  const onStage = () => root.dataset.page === "stage";
  function loop(now) {
    if (!onStage()) return; pace.next(loop);   // only the stage has a picture that moves
    if (!engine || !pace.due(now)) return; const moving = host.motion() && player.playing && !player.held;
    if (moving && auto && now - turned > TURN) use(SCENES[(SCENES.indexOf(scene) + 1) % SCENES.length]);
    if (moving) { engine.render(); drawn = true; }
    // A picture that holds still is shown grown, not as its first thin line.
    else if (!drawn) { for (let i = 0; i < GROWN; i++) engine.render({ elapsedTime: 1 / 30 }); drawn = true; }
  }
  /** Runs while there is a song, also when the view is closed: lower for her voice, silent while the owner speaks, and the coming piece made in time. */
  function tick() { if (player.fade()) return; player.hold(Boolean(host.hearing?.())); player.prepare(); if (root.open && Math.floor(player.time) !== shown) renderTime(); }
  // The controls step back while the music plays and nobody touches them.
  function stir() { root.removeAttribute("data-rest"); clearTimeout(rest); rest = setTimeout(() => { if (onStage() && player.playing && ui.looks.hidden && ui.queue.hidden && ui.rest.hidden && !root.contains(document.activeElement?.closest?.("input:focus-visible,button:focus-visible"))) root.setAttribute("data-rest", ""); }, REST); }
  function page(name) { if (root.dataset.page !== name) { root.dataset.page = name; drawn = false; } pace.stop(); if (root.open) pace.next(loop); if (name === "home") panel(""); if (name === "stage" && player.context) void openEngine(); render(); stir(); }
  function panel(name) { for (const one of ["looks", "queue", "rest"]) { ui[one].hidden = one !== name || !ui[one].hidden; ui[`show-${one}`].setAttribute("aria-expanded", String(!ui[one].hidden)); } if (!ui.queue.hidden) coming(); stir(); }
  function coming() {
    const { song, coming: next } = player; ui.coming.replaceChildren(...next.slice(0, 40).map(i => row(player.songs[i], () => void start(() => player.play(i)))));
    if (player.endless) { ui.coming.replaceChildren(make("li", "music-note", "It goes on until you stop it.")); return; }
    if (song?.piece && (player.once || pieceById(song.piece).own || next.length < 2)) { const note = make("li", "music-note", pieceById(song.piece).own && !player.once ? "When this one ends, she makes up another like it. Next changes the mood." : "It begins again when it ends."); ui.coming.replaceChildren(note); }
    for (const node of ui.coming.querySelectorAll(".music-row")) songs.look(node.song);
  }

  function say(text, quiet = false) { told = text; ui.status.textContent = text; ui.status.toggleAttribute("data-quiet", quiet); }
  function renderTime() { shown = Math.floor(player.time); if (!seeking) { ui.seek.max = String(Math.max(1, Math.floor(player.length))); ui.seek.value = String(shown); ui.at.textContent = clock(player.time); } ui.seek.style.setProperty("--full", `${100 * ui.seek.value / ui.seek.max}%`); ui.seek.setAttribute("aria-valuetext", `${clock(player.time)} of ${clock(player.length)}`); ui.long.textContent = player.length ? clock(player.length) : ""; }
  const press = (node, name, on) => { if (node.dataset.is !== name) { node.dataset.is = name; node.replaceChildren(glyph(name)); } if (on !== undefined) node.setAttribute("aria-pressed", String(on)); };
  function name(node, words) { if (node.getAttribute("aria-label") !== words) { node.setAttribute("aria-label", words); node.title = words; } }
  function render() {
    const { song } = player, own = song?.piece && pieceById(song.piece).own; root.toggleAttribute("data-song", !!song); root.toggleAttribute("data-loading", player.loading); root.toggleAttribute("data-playing", player.playing); root.toggleAttribute("data-endless", player.endless);
    if (!player.playing && !player.loading) root.removeAttribute("data-rest");   // it ended by itself, and nobody moved the mouse
    if (!song && !starting && onStage()) root.dataset.page = "home"; ui.home.hidden = !onStage();
    ui.name.textContent = song?.name ?? ""; ui.name.translate = Boolean(song?.piece); ui.by.textContent = !song ? "" : player.loading ? own ? "Making it up for you…" : "Opening…" : player.held ? "Waiting while you talk" : player.until ? ends() : [song.by, song.album].filter(Boolean).join(" · "); ui.by.translate = Boolean(song?.piece) || player.loading || player.held || Boolean(player.until); cover(ui.cover, song);
    press(ui.play, player.playing ? "pause" : "play"); name(ui.play, player.playing ? "Pause" : "Play music"); press(ui.back, "back"); press(ui.next, "next"); press(ui.mixed, "mixed", player.mixed); press(ui.once, "once", player.once); press(ui["show-looks"], "looks"); press(ui["show-queue"], "queue"); press(ui["show-rest"], "rest"); ui["show-rest"].toggleAttribute("data-on", Boolean(player.until)); ui.unend.hidden = !player.until; press(ui.speaker, "speaker");
    ui.play.disabled = ui.seek.disabled = !player.length; ui.mixed.disabled = player.songs.length < 2 || Boolean(own) || player.endless; ui.once.disabled = player.endless; ui.seek.disabled ||= player.endless; ui.volume.value = String(Math.round(player.volume * 100)); ui.volume.style.setProperty("--full", `${ui.volume.value}%`);
    for (const node of ui.scenes.children) node.setAttribute("aria-pressed", String(node.dataset.scene === scene.id)); ui.auto.setAttribute("aria-pressed", String(auto));
    for (const node of root.querySelectorAll(".music-mood")) current(node, Boolean(song) && node.dataset.mood === song.piece); for (const node of root.querySelectorAll(".music-row")) current(node, node.song === song || Boolean(song?.piece) && node.song.piece === song.piece);
    if (song !== was) { was = song; if (song) { if (song.scene && auto) use(sceneById(song.scene)); songs.look(song); if (!ui.queue.hidden) coming(); } announce(); }
    if (song && !beat) beat = setInterval(tick, 250); else if (!song && beat) { clearInterval(beat); beat = 0; } renderTime(); renderChip();
  }
  const ends = () => `Plays until ${clockWords(player.until)}`;
  /** The new song's name, large for a moment, and to the system's own player. */
  function announce() {
    clearTimeout(card); const { song } = player; if (song) past = song; root.removeAttribute("data-card"); if (song) { const [title, by] = ui.card.children; title.textContent = song.name; by.textContent = player.until && player.endless ? ends() : song.by ?? ""; root.setAttribute("data-card", ""); card = setTimeout(() => root.removeAttribute("data-card"), 7000); }
    const system = globalThis.navigator?.mediaSession; if (!system || !globalThis.MediaMetadata) return; try { system.metadata = song ? new MediaMetadata({ title: song.name, artist: song.by ?? "", album: song.album ?? "", artwork: [{ src: new URL(picture(song), document.baseURI).href }] }) : null; } catch { /* The system shows nothing then. */ }
  }
  function renderChip() {
    const system = globalThis.navigator?.mediaSession; if (system) system.playbackState = !player.song ? "none" : player.playing ? "playing" : "paused"; if (!chip) return;
    const { song } = player; host.chip.hidden = !song || root.open; if (!song) return; const words = chip.open.querySelector("span"); words.textContent = song.name; words.translate = Boolean(song.piece); chip.open.title = song.name; cover(chip.open.querySelector(".music-cover"), song);
    press(chip.play, player.playing ? "pause" : "play"); name(chip.play, player.playing ? "Pause" : "Play music"); press(chip.stop, "stop");
  }

  async function start(begin) {
    say(""); starting++; player.wake(); page("stage"); let problem; try { problem = await begin(); } finally { starting--; }
    if (problem) { say(problem); if (!player.length) page("home"); } else if (player.song && !told) say(`Playing ${player.song.name}.`, true); stir();
  }
  function piecePlay(id) { const piece = pieceById(id), all = piece.sound ? SOUNDS : PIECES.filter(p => !p.own); const moods = PIECES.filter(p => p.own); return start(() => piece.own ? player.setSongs(moods.map(songOfPiece), moods.indexOf(piece)) : player.setSongs(all.map(songOfPiece), all.indexOf(piece))); }
  function choose(files) {
    const chosen = songs.add(files); if (!chosen.length) { say("Those are not music files. MP3, M4A, FLAC, WAV and OGG work."); return; } mine(); void start(() => player.setSongs(songs.all, 0));
  }
  let folderRead = null;
  /** The kept folder, read once. */
  const readFolder = () => folderRead ??= songs.open(false).then(mine, () => mine());
  async function pickFolder() { ui.folder.disabled = true; try { folderRead = songs.open(true); await folderRead; say(""); } catch (error) { say(typeof error === "string" ? error : "Your music folder could not be opened. Choose it again."); } ui.folder.disabled = false; mine(); }

  function show(name) { if (!root.open) root.showModal(); void readFolder(); page(player.song ? name : "home"); }
  // MUSIC-REAL-1: how loud it was before "turn it down", and the last thing that was asked for, for "start it again".
  let loud = null, before = null, past = null;
  function control(what, request) {
    if (what === "softer" || what === "level" && request.to < player.volume) { if (loud === null || loud <= player.volume) loud = player.volume; }
    if (what === "back") { const to = loud ?? Math.min(1, player.volume + 0.2); loud = null; player.muted = false; player.setVolume(to); remember(); render(); return; }
    if (what === "follow") { player.follow(request.songs.map(song => player.songs.find(s => song.piece && s.piece === song.piece) ?? song)); return; }
    if (what === "until") { if (player.song) player.stopAt(request.until); return; } if (what === "stay") { player.stopAt(null); return; }
    if (what === "pause") { if (player.playing) player.toggle(); } else if (what === "resume") { if (!player.playing) player.toggle(); } else if (what === "stop") player.stop(); else if (what === "louder" || what === "softer") { const by = request?.by ?? 0.2; player.step(what === "louder" ? by : -by); remember(); render(); }
    else if (what === "level") { player.setVolume(request.to); remember(); render(); } else if (what === "mute") player.muted = true; else if (what === "unmute") { player.muted = false; if (!player.playing) player.toggle(); }
    else if (what === "again") { if (!player.endless) player.again(); } else if (what === "repeat") { if (!player.endless) player.once = request.on; } else if (what === "seek") { if (!player.endless) player.seek(Math.min(Math.max(0, player.length - 1), Math.max(0, request.to ?? player.time + request.by))); }
    else if (what === "mix") { if (!few()) { player.mixed = request.on; remember(); } }
    else if (what === "next" && player.song && player.songs.length < 2) another();
    else if (what === "next" || what === "previous") { if (player.song) void player.next(what === "next" ? 1 : -1); }
  }
  /** Nothing to mix: one song, or moods that she makes up as she goes. */
  const few = () => player.songs.length < 2 || player.endless || Boolean(player.song?.piece && pieceById(player.song.piece).own);
  /** "Something else", and this was the only song: the owner's others, or the pieces she knows. */
  function another() { const { song } = player, own = songs.all.length > 1 && !song.piece, all = own ? songs.all : PIECES.filter(p => !p.own).map(songOfPiece), at = all.findIndex(s => s === song || Boolean(song.piece) && s.piece === song.piece); void player.setSongs(all, (at + 1) % all.length); }
  /** Do what was asked. Gives the words Athena answers with. */
  function open(asked = { play: false }) {
    // An end that was set stays when she is asked for something else.
    const request = asked.play ? { ...asked, until: asked.until ?? player.until } : asked;
    if (request.control) { const { song, volume: was } = player; if (request.control === "unmute" && player.playing && !player.muted) return musicAnswer({ control: "volume" }, song, player.volume, null); control(request.control, request); const { time, length, once, muted } = player; return musicAnswer(request, request.control === "stop" ? song : player.song, player.volume, player.until, { time, length, once, muted, was, few: few(), next: player.songs[player.coming[0]] }); }
    if (request.wanted || request.service) return musicAnswer(request, null, 1, null, { child: host.child?.() === true });
    if (request.play) { player.once = false; before = asked; loud = null; }
    if (request.play && !(request.mine && !songs.all.length)) player.stopAt(request.until);
    if (request.pieces) { show("home"); const list = request.pieces.map(id => songOfPiece(pieceById(id))); void start(() => player.setSongs(list, 0)); return musicAnswer({ ...request, songs: list }); }
    if (request.songs) { show("home"); void start(() => { if (request.mixed) player.mixed = true; return player.setSongs(request.songs, request.at ?? 0); }); return musicAnswer(request); }
    if (request.mine) { const all = songs.all; show("home"); if (!all.length) return musicAnswer(request); player.mixed = true; const first = Math.floor(Math.random() * all.length), line = [all[first], ...all.filter((_, i) => i !== first)]; void start(() => player.setSongs(line, 0)); return musicAnswer({ ...request, songs: line }); }
    // "How do I add my own music": the page opens at its own part, because it covers the chat with the answer in it.
    if (!request.play) { show("home"); if (request.own) { page("home"); requestAnimationFrame(() => root.querySelector(".music-own").scrollIntoView({ block: "start" })); } return musicAnswer(request); } const wanted = { ...request, piece: request.piece ?? moodFor(new Date().getHours()) }; show("home"); void piecePlay(wanted.piece); return musicAnswer(wanted);
  }
  /** "Play Hello by Adele", when the owner has it. */
  function find(asked) { const cut = takeUntil(asked), mine = cut && ownSong(cut.rest); return ownSong(asked) ?? (mine && { ...mine, until: cut.until }); }
  function ownSong(asked) { const hit = /^(?:(?:hey )?athena,? )?(?:please )?(?:play|put on)(?: me)? (.{3,70}?)(?: please)?[.!?]*$/i.exec(String(asked ?? "").trim()); if (!hit) return null; const found = findSongs(songs.all, hit[1]); return found.length ? { play: true, songs: found } : null; }
  function close() { if (root.open) root.close(); }

  ui.choose.addEventListener("click", () => ui.files.click()); ui.files.addEventListener("change", () => { if (ui.files.files.length) choose(ui.files.files); ui.files.value = ""; });
  ui.folder.addEventListener("click", () => void pickFolder()); ui.forget.addEventListener("click", () => void songs.forget().catch(() => {}).then(mine)); ui.find.addEventListener("input", () => { most = FEW; mine(); });
  ui.play.addEventListener("click", () => { player.toggle(); stir(); }); ui.back.addEventListener("click", () => player.time > 4 ? player.seek(0) : void start(() => player.next(-1))); ui.next.addEventListener("click", () => void start(() => player.next(1)));
  ui.mixed.addEventListener("click", () => { player.mixed = !player.mixed; remember(); if (!ui.queue.hidden) coming(); }); ui.once.addEventListener("click", () => { player.once = !player.once; });
  ui.now.addEventListener("click", () => page(onStage() ? "home" : "stage")); ui.home.addEventListener("click", () => page("home")); ui["show-looks"].addEventListener("click", () => { if (!onStage()) page("stage"); panel("looks"); }); ui["show-queue"].addEventListener("click", () => { if (!onStage()) page("stage"); panel("queue"); }); ui["show-rest"].addEventListener("click", () => { if (!onStage()) page("stage"); panel("rest"); }); ui.unend.addEventListener("click", () => { player.stopAt(null); panel(""); });
  ui.seek.addEventListener("input", () => { seeking = true; ui.at.textContent = clock(Number(ui.seek.value)); ui.seek.style.setProperty("--full", `${100 * ui.seek.value / ui.seek.max}%`); }); ui.seek.addEventListener("change", () => { seeking = false; player.seek(Number(ui.seek.value)); });
  ui.volume.addEventListener("input", () => { player.setVolume(Number(ui.volume.value) / 100); ui.volume.style.setProperty("--full", `${ui.volume.value}%`); }); ui.volume.addEventListener("change", remember);
  ui.auto.addEventListener("click", () => { auto = !auto; keep(auto ? "" : scene.id); turned = performance.now(); render(); }); ui.close.addEventListener("click", close); ui.canvas.addEventListener("click", () => panel(""));
  if (chip) { chip.open.addEventListener("click", () => { show("stage"); }); chip.play.addEventListener("click", () => player.toggle()); chip.stop.addEventListener("click", () => player.stop()); }
  try { for (const [name, act] of Object.entries({ play: () => control("resume"), pause: () => control("pause"), stop: () => control("stop"), nexttrack: () => control("next"), previoustrack: () => control("previous") })) globalThis.navigator?.mediaSession?.setActionHandler(name, act); } catch { /* No keys on this system. */ }
  for (const kind of ["pointermove", "pointerdown", "keydown", "focusin"]) root.addEventListener(kind, stir);
  root.addEventListener("keydown", e => { if (e.key === " " && !/^(?:BUTTON|INPUT)$/.test(e.target.tagName)) { player.toggle(); e.preventDefault(); } });
  root.addEventListener("dragover", e => { e.preventDefault(); root.setAttribute("data-drop", ""); }); root.addEventListener("dragleave", e => { if (!root.contains(e.relatedTarget)) root.removeAttribute("data-drop"); }); root.addEventListener("drop", e => { e.preventDefault(); root.removeAttribute("data-drop"); if (e.dataTransfer?.files.length) choose(e.dataTransfer.files); });
  root.addEventListener("close", () => { pace.stop(); clearTimeout(rest); if (host.phone || !chip) player.stop(); say(""); renderChip(); });
  restWhenClosed(root, ui.canvas, () => { if (!engine) return false; engine.disconnectAudio(player.tap); engine = pending = null; return true; });
  new ResizeObserver(() => fit()).observe(ui.canvas); mine(); render();
  return Object.freeze({ open, close, choose, find, readFolder,
    /** What musicReal leans on. */
    get here() { const { song, playing, loading, until } = player; if (song) past = song; return { song, on: playing || loading, until, queue: song ? player.songs : [], songs: songs.all, before, past, lower: loud !== null, volume: player.volume, folder: songs.canKeep && host.child?.() !== true, place: songs.place?.name ?? "" }; },
    use: id => { auto = false; use(sceneById(id)); }, player, songs, get isOpen() { return root.open; }, get scene() { return scene; }, get engine() { return engine; } });
}
