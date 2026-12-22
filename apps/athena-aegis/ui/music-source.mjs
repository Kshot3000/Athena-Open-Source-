/**
 * MUSIC-VIEW-1: what plays. No drawing.
 *
 * Songs are files the owner picks. They are decoded in memory, never
 * copied, saved or sent. With none picked, Athena plays a short lyre
 * piece worked out here note by note; it is the same every time.
 */
export const MUSIC_LIMIT = 80 * 1024 * 1024;
export const LYRE_NAME = "Lyre in the evening";
const RATE = 44100, BEAT = 60 / 76, BARS = 20;

const NOTE = semis => 220 * 2 ** (semis / 12);
/** The notes: { at seconds, hz, gain, pan, long }. Dorian on A. */
export function lyreNotes() {
  const notes = [], mode = [0, 2, 3, 5, 7, 9, 10], step = n => mode[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7);
  const roots = [0, 0, 3, 4, 0, 5, 3, 4, 0, 2, 5, 4, 3, 1, 4, 4, 0, 3, 4, 0], tune = [7, 9, 11, 10, 9, 7, 8, null, 7, 6, 7, 9, 8, 7, 4, null, 11, 12, 11, 9, 10, 9, 7, null, 8, 9, 8, 6, 7, null, null, null];
  for (let bar = 0; bar < BARS; bar++) {
    const start = bar * 4 * BEAT, root = roots[bar], last = bar === BARS - 1;
    notes.push({ at: start, hz: NOTE(step(root) - 24), gain: 0.62, pan: 0, long: 5 });
    if (last) { for (const [i, n] of [0, 2, 4, 7].entries()) notes.push({ at: start + 0.09 * i, hz: NOTE(step(root + n)), gain: 0.34, pan: i / 3 - 0.5, long: 6 }); break; }
    [0, 4, 2, 7, 4, 9, 7, 4].forEach((n, i) => { if (bar || i > 1) notes.push({ at: start + i * BEAT / 2 + (i % 2) * 0.02, hz: NOTE(step(root + n) - 12), gain: 0.22 + (i % 4 ? 0 : 0.08), pan: Math.sin(i * 1.3) * 0.5, long: 2.6 }); });
    if (bar >= 2) for (let i = 0; i < 4; i++) { const n = tune[((bar - 2) * 4 + i) % tune.length]; if (n !== null) notes.push({ at: start + i * BEAT + 0.012, hz: NOTE(step(n)), gain: 0.4, pan: 0.15, long: 3.4 }); }
  }
  return notes;
}
/** Two channels of sound for the lyre piece: plucked strings (the
 * Karplus-Strong method), a soft frame drum and a little echo. */
export function renderLyre(rate = RATE) {
  const length = Math.ceil((BARS * 4 * BEAT + 4) * rate), left = new Float32Array(length), right = new Float32Array(length);
  let seed = 20261222; const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; };
  for (const { at, hz, gain, pan, long } of lyreNotes()) {
    const period = rate / hz, size = Math.floor(period - 0.5), slide = period - 0.5 - size, string = new Float32Array(size + 1), from = Math.floor(at * rate), count = Math.min(length - from, Math.floor(long * rate));
    let soft = 0, i = 0; for (let k = 0; k <= size; k++) { soft += (random() - soft) * 0.42; string[k] = soft; }
    const keep = Math.min(0.9995, 0.001 ** (1 / (hz * long))), l = gain * Math.sqrt((1 - pan) / 2), r = gain * Math.sqrt((1 + pan) / 2); let was = 0;
    for (let n = 0; n < count; n++) {
      const a = string[i], next = (i + 1) % (size + 1), b = string[next], tuned = a * (1 - slide) + b * slide, fade = Math.min(1, (count - n) / 2000);
      string[i] = keep * 0.5 * (tuned + was); was = tuned; i = next; left[from + n] += a * l * fade; right[from + n] += a * r * fade;
    }
  }
  for (let bar = 4; bar < BARS - 1; bar++) for (const [beat, loud] of [[0, 0.5], [1.5, 0.2], [2, 0.36]]) {
    const from = Math.floor((bar * 4 + beat) * BEAT * rate); for (let n = 0; n < rate * 0.4; n++) { const t = n / rate, hit = Math.sin(TAU * (62 * t + 1.6 * (1 - Math.exp(-t * 28)))) * Math.exp(-t * 10) * Math.min(1, n / 60) * loud; left[from + n] += hit; right[from + n] += hit; }
  }
  const back = Math.floor(rate * 0.31), other = Math.floor(rate * 0.43); let top = 0;
  for (let n = 0; n < length; n++) { if (n >= other) { const l = left[n - back], r = right[n - other]; left[n] += r * 0.24; right[n] += l * 0.24; } top = Math.max(top, Math.abs(left[n]), Math.abs(right[n])); }
  const level = 0.82 / top; for (let n = 0; n < length; n++) { left[n] *= level; right[n] *= level; }
  return { left, right, rate };
}
const TAU = Math.PI * 2;

/** "03 - Clair_de_lune.mp3" to "Clair de lune". */
export function songName(file) {
  const bare = String(file).replace(/^.*[\\/]/, "").replace(/\.[a-z0-9]{2,4}$/i, "").replace(/_/g, " ").replace(/^\d{1,3}\s*[-.]\s+/, "").replace(/\s+/g, " ").trim();
  return bare.slice(0, 120) || "Untitled";
}
export const clock = seconds => `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.floor(Math.max(0, seconds) % 60)).padStart(2, "0")}`;

/** Plays decoded songs. `tap` carries the sound before the volume, so the
 * picture does not shrink when it is turned down. */
export function createPlayer({ makeContext = () => new AudioContext(), onChange = () => {} } = {}) {
  let context = null, tap = null, out = null, source = null, songs = [], index = -1, buffer = null, began = 0, offset = 0, playing = false, volume = 0.8, ducked = false, ticket = 0;
  function ready() { if (!context) { context = makeContext(); tap = context.createGain(); out = context.createGain(); out.gain.value = volume; tap.connect(out); out.connect(context.destination); } return context; }
  const level = () => { if (out) out.gain.setTargetAtTime(volume * (ducked ? 0.22 : 1), context.currentTime, 0.12); };
  const time = () => buffer ? Math.min(buffer.duration, playing ? context.currentTime - began : offset) : 0;
  function cut() { if (!source) return; source.onended = null; try { source.stop(); } catch { /* It had not begun. */ } source.disconnect(); source = null; }
  function run(at) {
    cut(); source = context.createBufferSource(); source.buffer = buffer; source.connect(tap); offset = Math.min(Math.max(0, at), Math.max(0, buffer.duration - 0.05)); began = context.currentTime - offset; playing = true;
    source.onended = () => { source = null; void next(1); }; source.start(0, offset); void context.resume(); onChange();
  }
  async function load(song) {
    if (song.file) { if (song.file.size > MUSIC_LIMIT) throw new Error("too-big"); return context.decodeAudioData(await song.file.arrayBuffer()); }
    if (!song.sound) { const { left, right, rate } = renderLyre(); song.sound = context.createBuffer(2, left.length, rate); song.sound.copyToChannel(left, 0); song.sound.copyToChannel(right, 1); }
    return song.sound;
  }
  /** Start a song. Resolves "" when it plays, or why it does not. */
  async function play(i) {
    const mine = ++ticket; ready(); cut(); playing = false; index = i; buffer = null; offset = 0; onChange();
    try { const sound = await load(songs[i]); if (mine !== ticket) return ""; buffer = sound; run(0); return ""; }
    catch (error) { if (mine !== ticket) return ""; onChange(); return error?.message === "too-big" ? `${songs[i].name} is too large. Songs up to 80 MB work.` : `${songs[i].name} could not be read as music.`; }
  }
  async function next(by) { if (songs.length) return play((index + by + songs.length) % songs.length); return ""; }
  return Object.freeze({
    play, next,
    /** Wake the sound inside a tap, before anything slow. */
    wake() { void ready().resume(); },
    setSongs(list) { songs = list; return play(0); },
    lyre() { songs = [{ name: LYRE_NAME, by: "Athena" }]; return play(0); },
    toggle() { if (!buffer) return; if (playing) { offset = time(); playing = false; cut(); onChange(); } else run(offset >= buffer.duration - 0.1 ? 0 : offset); },
    seek(at) { if (!buffer) return; if (playing) run(at); else { offset = at; onChange(); } },
    setVolume(n) { volume = Math.min(1, Math.max(0, n)); level(); },
    /** Lower the music while Athena speaks. */
    duck(on) { if (on !== ducked) { ducked = on; level(); } },
    stop() { ticket++; cut(); playing = false; buffer = null; offset = 0; index = -1; songs = []; void context?.suspend(); onChange(); },
    get time() { return time(); }, get length() { return buffer?.duration ?? 0; }, get playing() { return playing; }, get loading() { return index >= 0 && !buffer; },
    get song() { return songs[index] ?? null; }, get songs() { return songs; }, get index() { return index; }, get context() { return context; }, get tap() { return tap; },
  });
}

/** { play } for "play some music" and "open the visualizer". Asking for a
 * named artist or song is not this: she has no music service. */
export function parseMusicRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 80 || /[\n\r]/.test(raw)) return null;
  const text = raw.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").replace(/[?.!\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would) you )?(?:please )?/, "").replace(/ please$/, "");
  if (/^(?:play|put on)(?: me| us)? (?:some |a |any |a bit of |a little |your )?(?:music|song|tune|lyre|relaxing music|calm music|background music|something)(?: for me| for us)?$/.test(text)) return { play: true };
  if (/^\/music$/.test(text) || /^(?:open|show(?: me)?|start|launch|pull up|bring up)(?: the| a| my| your)? (?:music|music player|(?:music |audio |sound )?visuali[sz]er|music visuals|music view)$/.test(text) || /^visuali[sz]e (?:some |my |the |a )?(?:music|song|songs)$/.test(text)) return { play: false };
  return null;
}
export const musicAnswer = request => request.play ? "This is a short lyre piece I make on this device. To hear your own songs, choose them in the music view." : "The music view is open. Choose songs from this device, or have me play the lyre.";
