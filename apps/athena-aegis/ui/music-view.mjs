/**
 * MUSIC-VIEW-1: the Music view. Butterchurn draws what the player plays.
 * With motion paused the picture holds still and the music goes on.
 */
import { deviceStorage } from "./device-storage.mjs";
import { LYRE_NAME, clock, createPlayer, musicAnswer, songName } from "./music-source.mjs";
import { SCENES, sceneById } from "./music-scenes.mjs";
import { createViewPace } from "./pace.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";

const SCENE_KEY = "athena.music.scene.v1", TURN = 28000, REST = 4200;

export function createMusic(root, host) {
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act) => { const node = make("button", "", text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["canvas", "files", "choose", "lyre", "welcome", "status", "name", "clock", "seek", "volume", "play", "back", "next", "scenes", "auto", "close"].map(name => [name, root.querySelector(`[data-music="${name}"]`)]));
  const player = createPlayer({ onChange: render, ...(host.makeContext ? { makeContext: host.makeContext } : {}) });
  let engine = null, pending = null, scene = SCENES[0], auto = true, frame = 0, turned = 0, drawn = false, seeking = false, rest = 0, shown = -1;
  try { const kept = SCENES.find(s => s.id === deviceStorage().getItem(SCENE_KEY)); if (kept) { scene = kept; auto = false; } } catch { /* Start with the first. */ }

  ui.scenes.prepend(...SCENES.map(s => { const node = button(s.name, () => { auto = false; keep(s.id); use(s); }); node.dataset.scene = s.id; return node; }));
  const keep = id => { try { if (id) deviceStorage().setItem(SCENE_KEY, id); else deviceStorage().removeItem(SCENE_KEY); } catch { /* It lasts until the app closes. */ } };

  function openEngine() {
    return pending ??= Promise.all([import("./vendor/butterchurn/butterchurn.min.js"), takeBack(ui.canvas)]).then(([{ default: library }]) => {
      engine = library.createVisualizer(player.context, ui.canvas, { width: 800, height: 600, pixelRatio: 1, textureRatio: 1, meshWidth: host.phone ? 24 : 48, meshHeight: host.phone ? 18 : 36 });
      engine.connectAudio(player.tap); engine.loadPreset(scene.preset, 0); fit(); turned = performance.now(); drawn = false;
    }).catch(() => { root.dataset.scene = "off"; ui.status.textContent = "This device cannot draw the visuals. The music still plays."; });
  }
  function fit() {
    if (!engine) return; const ratio = pace.sharpness * Math.min(devicePixelRatio || 1, host.phone ? 0.75 : 1.5), w = Math.round(ui.canvas.clientWidth * ratio), h = Math.round(ui.canvas.clientHeight * ratio);
    if (!w || !h || ui.canvas.width === w && ui.canvas.height === h) return; ui.canvas.width = w; ui.canvas.height = h; engine.setRendererSize(w, h); drawn = false;
  }
  function use(next) { scene = next; turned = performance.now(); engine?.loadPreset(scene.preset, host.motion() ? 2.6 : 0); drawn = false; render(); }
  const pace = createViewPace(() => fit());
  function loop(now) {
    frame = requestAnimationFrame(loop); player.duck(host.voiceLevel() > 0.02);
    if (Math.floor(player.time) !== shown) renderTime();
    if (!engine || !pace.due(now)) return; const moving = host.motion() && player.playing;
    if (moving && auto && now - turned > TURN) use(SCENES[(SCENES.indexOf(scene) + 1) % SCENES.length]);
    if (moving || !drawn) { engine.render(); drawn = true; }
  }
  // The controls step back while the music plays and nobody touches them.
  function stir() { root.removeAttribute("data-rest"); clearTimeout(rest); rest = setTimeout(() => { if (player.playing && !root.contains(document.activeElement?.closest?.("input:focus-visible,button:focus-visible"))) root.setAttribute("data-rest", ""); }, REST); }

  function renderTime() { shown = Math.floor(player.time); if (!seeking) { ui.seek.max = String(Math.max(1, Math.floor(player.length))); ui.seek.value = String(shown); } ui.seek.setAttribute("aria-valuetext", `${clock(player.time)} of ${clock(player.length)}`); ui.clock.textContent = player.length ? `${clock(player.time)} / ${clock(player.length)}` : ""; }
  function render() {
    const song = player.song; root.toggleAttribute("data-song", !!song); ui.welcome.hidden = !!song;
    ui.name.textContent = song ? player.loading ? `Opening ${song.name}…` : song.name : "";
    ui.play.textContent = player.playing ? "Pause" : "Play music"; ui.play.disabled = !player.length; ui.seek.disabled = !player.length;
    ui.back.hidden = ui.next.hidden = player.songs.length < 2;
    for (const node of ui.scenes.querySelectorAll("[data-scene]")) node.setAttribute("aria-pressed", String(node.dataset.scene === scene.id));
    ui.auto.setAttribute("aria-pressed", String(auto)); renderTime();
  }
  async function start(begin) {
    ui.status.textContent = ""; player.wake(); const opened = openEngine(), problem = await begin(); await opened;
    ui.status.toggleAttribute("data-quiet", !problem && root.dataset.scene !== "off");
    if (problem) ui.status.textContent = problem; else if (player.song && !root.dataset.scene) ui.status.textContent = `Playing ${player.song.name}.`; stir();
  }
  function choose(files) {
    const songs = [...files].filter(f => /^audio\//.test(f.type) || /\.(?:mp3|m4a|aac|flac|wav|ogg|opus|webm)$/i.test(f.name)).map(file => ({ name: songName(file.name), file }));
    if (!songs.length) { ui.status.removeAttribute("data-quiet"); ui.status.textContent = "Those are not music files. MP3, M4A, FLAC, WAV and OGG work."; return; }
    void start(() => player.setSongs(songs));
  }
  const lyre = () => void start(() => player.lyre());
  function open(request = { play: false }) {
    if (!root.open) root.showModal(); cancelAnimationFrame(frame); frame = requestAnimationFrame(loop); render(); stir(); if (player.song) void openEngine();
    if (request.play) lyre(); return musicAnswer(request);
  }
  function close() { if (root.open) root.close(); }

  ui.choose.addEventListener("click", () => ui.files.click());
  root.querySelector("[data-music=more]").addEventListener("click", () => ui.files.click());
  ui.files.addEventListener("change", () => { if (ui.files.files.length) choose(ui.files.files); ui.files.value = ""; });
  ui.lyre.textContent = `Play "${LYRE_NAME}"`; ui.lyre.addEventListener("click", lyre);
  ui.play.addEventListener("click", () => { player.toggle(); stir(); });
  ui.back.addEventListener("click", () => void start(() => player.next(-1))); ui.next.addEventListener("click", () => void start(() => player.next(1)));
  ui.seek.addEventListener("input", () => { seeking = true; ui.clock.textContent = `${clock(Number(ui.seek.value))} / ${clock(player.length)}`; });
  ui.seek.addEventListener("change", () => { seeking = false; player.seek(Number(ui.seek.value)); });
  ui.volume.addEventListener("input", () => player.setVolume(Number(ui.volume.value) / 100));
  ui.auto.addEventListener("click", () => { auto = !auto; keep(auto ? "" : scene.id); turned = performance.now(); render(); });
  ui.close.addEventListener("click", close);
  for (const kind of ["pointermove", "pointerdown", "keydown", "focusin"]) root.addEventListener(kind, stir);
  root.addEventListener("keydown", e => { if (e.key === " " && !/^(?:BUTTON|INPUT)$/.test(e.target.tagName)) { player.toggle(); e.preventDefault(); } });
  root.addEventListener("dragover", e => { e.preventDefault(); }); root.addEventListener("drop", e => { e.preventDefault(); if (e.dataTransfer?.files.length) choose(e.dataTransfer.files); });
  root.addEventListener("close", () => { cancelAnimationFrame(frame); clearTimeout(rest); player.stop(); ui.status.textContent = ""; });
  restWhenClosed(root, ui.canvas, () => { if (!engine) return false; engine.disconnectAudio(player.tap); engine = pending = null; return true; });
  new ResizeObserver(fit).observe(ui.canvas); render();
  return Object.freeze({ open, close, choose, use: id => use(sceneById(id)), player, get isOpen() { return root.open; }, get scene() { return scene; }, get engine() { return engine; } });
}
