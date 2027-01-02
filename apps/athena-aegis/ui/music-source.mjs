/**
 * MUSIC-VIEW-1: what plays. No drawing.
 *
 * Songs are files the owner picks. They are decoded in memory, never
 * copied, saved or sent. Athena has pieces of her own too (MUSIC-2,
 * music-pieces.mjs).
 */
import { kept as keptForm, RegExp } from "./kept-pattern.mjs";
import { PIECES, notesOf, pieceById } from "./music-pieces.mjs";
import { ENDLESS } from "./music-sounds.mjs";
import { opensOutside } from "./music-talk.mjs";
import { clockWords, fadeAt, takeUntil } from "./music-until.mjs";

export const MUSIC_LIMIT = 80 * 1024 * 1024;

/** "03 - Clair_de_lune.mp3" to "Clair de lune". */
export function songName(file) {
  const bare = String(file).replace(/^.*[\\/]/, "").replace(/\.[a-z0-9]{2,4}$/i, "").replace(/_/g, " ").replace(/^\d{1,3}\s*[-.]\s+/, "").replace(/\s+/g, " ").trim();
  return bare.slice(0, 120) || "Untitled";
}
export const clock = seconds => `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.floor(Math.max(0, seconds) % 60)).padStart(2, "0")}`;

/** What the player needs to play one of her pieces. */
export const songOfPiece = piece => ({ name: piece.name, by: piece.by ?? (piece.sound ? ENDLESS : "Athena"), piece: piece.id, scene: piece.scene, art: piece.art });
const freshSeed = () => (Date.now() ^ Math.floor(Math.random() * 2 ** 31)) >>> 0;

/** The softest she turns the music when asked. The slider goes to silence. */
export const QUIETEST = 0.05;
/** Plays decoded songs. `tap` carries the sound before the volume, so the
 * picture does not shrink when it is turned down. `render` turns the notes of
 * a piece into sound. */
export function createPlayer({ makeContext = () => new AudioContext(), onChange = () => {}, render = null, seed = freshSeed, chance = Math.random } = {}) {
  let context = null, tap = null, out = null, source = null, songs = [], index = -1, buffer = null, began = 0, offset = 0, playing = false, volume = 0.8, ducked = false, ticket = 0, held = false, mixed = false, once = false, order = [], ahead = null, until = null, set = 0, faded = 1, muted = false, failed = false;
  function ready() { if (!context) { context = makeContext(); tap = context.createGain(); out = context.createGain(); out.gain.value = target(); tap.connect(out); out.connect(context.destination); } return context; }
  const target = () => muted ? 0 : volume * faded * (ducked ? 0.22 : 1);
  // Quick attack for the first word, about 420 ms to recover 95% afterwards.
  const level = () => { if (out) out.gain.setTargetAtTime(target(), context.currentTime, ducked ? 0.025 : 0.14); };
  // A mood she makes up goes on with another piece like it. Only "next" changes the mood.
  const own = song => Boolean(song?.piece && pieceById(song.piece).own);
  // Rain and the like go round and round: one minute, laid end to end.
  const endless = song => Boolean(song?.piece && pieceById(song.piece).sound), round = at => endless(songs[index]) ? at % buffer.duration : Math.min(buffer.duration, at);
  const time = () => buffer ? round(playing && !held ? context.currentTime - began : offset) : 0;
  function cut() { if (!source) return; source.onended = null; try { source.stop(); } catch { /* It had not begun. */ } source.disconnect(); source = null; }
  function run(at) {
    cut(); offset = Math.min(Math.max(0, at), Math.max(0, buffer.duration - 0.05)); playing = true; if (held) { onChange(); return; }
    source = context.createBufferSource(); source.buffer = buffer; source.loop = endless(songs[index]); source.connect(tap); began = context.currentTime - offset;
    source.onended = () => { source = null; if (once) run(0); else void (own(songs[index]) ? play(index) : next(1)); }; source.start(0, offset); void context.resume(); onChange();
  }
  async function make(song) {
    if (song.file) { if (song.file.size > MUSIC_LIMIT) throw new Error("too-big"); return context.decodeAudioData(await song.file.arrayBuffer()); }
    const rows = await render(notesOf(pieceById(song.piece), seed())), sound = context.createBuffer(2, rows.left.length, rows.rate); sound.copyToChannel(rows.left, 0); await new Promise(done => setTimeout(done, 0)); sound.copyToChannel(rows.right, 1); return sound; // 30 MB, in two goes
  }
  /** Start a song. Resolves "" when it plays, or why it does not. */
  async function play(i) {
    const mine = ++ticket, song = songs[i], kept = ahead?.song === song ? ahead.sound : null; ready(); cut(); playing = failed = false; index = i; buffer = null; offset = 0; ahead = null; onChange();
    try { const sound = await (kept ?? make(song)); if (mine !== ticket) return ""; buffer = sound; run(0); return ""; }
    catch (error) { if (mine !== ticket) return ""; failed = true; onChange(); return error?.message === "too-big" ? `${song.name} is too large. Songs up to 80 MB work.` : song.file ? `${song.name} could not be read as music. MP3, M4A, FLAC, WAV and OGG work.` : `${song.name} could not be played.`; }
  }
  // Played by chance, every song still comes once before one comes twice.
  function mix() { order = songs.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const k = Math.floor(chance() * (i + 1)); [order[i], order[k]] = [order[k], order[i]]; } const at = order.indexOf(index); if (at > 0) [order[0], order[at]] = [order[at], order[0]]; }
  const after = by => { if (!mixed) return (index + by + songs.length) % songs.length; const at = order.indexOf(index); return order[(at + by + order.length) % order.length]; };
  // FILES-AS-THEY-ARE-1: one broken song in a folder does not end the music. The next one that plays comes instead.
  async function next(by) { let why = ""; for (let tried = 0; tried < songs.length; tried++) { const mine = ticket + 1; why = await play(after(by)); if (!why || ticket !== mine) return ""; } return why; }
  async function begin(at) { const mine = ticket + 1, why = await play(at); if (why && songs.length > 1 && ticket === mine) await next(1); return why; }
  return Object.freeze({
    play, next,
    /** Wake the sound inside a tap, before anything slow. */
    wake() { void ready().resume(); },
    setSongs(list, at = 0) { muted = false; level(); songs = list; index = at; mix(); return begin(at); },
    /** More songs behind the ones that are there. */
    add(list) { songs = [...songs, ...list]; mix(); onChange(); },
    /** These come right after the one that plays now, in this order, also when the rest is mixed. */
    follow(list) { const now = songs[index]; if (!now) return; const line = [...(mixed ? order.map(i => songs[i]) : songs)].filter(s => s === now || !list.includes(s)), at = line.indexOf(now), fresh = list.filter(s => s !== now); songs = [...line.slice(0, at + 1), ...fresh, ...line.slice(at + 1)]; index = at; order = songs.map((_, i) => i); once = false; ahead = null; onChange(); },
    toggle() { if (!buffer) { if (failed) void play(index); return; } if (playing) { offset = time(); playing = false; cut(); onChange(); } else run(offset >= buffer.duration - 0.1 ? 0 : offset); },
    seek(at) { if (!buffer) return; if (playing) run(at); else { offset = at; onChange(); } },
    setVolume(n) { volume = Math.min(1, Math.max(0, n)); muted = false; level(); },
    /** Silent, and going on. The volume stays what it was. */
    set muted(on) { muted = Boolean(on); level(); onChange(); }, get muted() { return muted; },
    /** The same song from its first note, also when it was paused. */
    again() { if (buffer) run(0); },
    /** One step louder or softer, never so soft that nothing is heard. */
    step(by) { this.setVolume(by < 0 ? Math.min(volume, Math.max(QUIETEST, volume + by)) : volume + by); },
    /** Lower the music while Athena speaks. */
    duck(on) { if (on !== ducked) { ducked = on; level(); } },
    /** Fall silent while the owner talks to her, and go on after that. */
    hold(on) { if (on === held) return; if (on) { offset = time(); held = true; cut(); } else { held = false; if (playing && buffer) run(offset); } onChange(); },
    /** Work out the coming piece before this one ends, so nothing waits. */
    prepare() { const song = songs[own(songs[index]) ? index : after(1)]; if (once || !playing || !song?.piece || ahead || endless(songs[index]) || !buffer || buffer.duration - time() > 25) return; const sound = make(song); ahead = { song, sound }; sound.catch(() => { ahead = null; }); },
    set mixed(on) { mixed = Boolean(on); mix(); onChange(); }, get mixed() { return mixed; }, set once(on) { once = Boolean(on); onChange(); }, get once() { return once; },
    /** Play until this time, softer at the very end; null to go on. */
    stopAt(at, now = Date.now()) { until = at; set = now; faded = at === null ? 1 : faded; level(); onChange(); },
    /** Called now and then. True when the time has come and she stopped. */
    fade(now = Date.now()) { if (until === null) return false; if (now >= until) { this.stop(); return true; } const next = fadeAt(now, until, set); if (next !== faded) { faded = next; level(); } return false; },
    get until() { return until; }, get endless() { return endless(songs[index]); },
    stop() { ticket++; until = null; faded = 1; once = muted = false; level(); cut(); playing = false; buffer = null; offset = 0; index = -1; songs = []; ahead = null; void context?.suspend(); onChange(); },
    get time() { return time(); }, get length() { return buffer?.duration ?? 0; }, get playing() { return playing; }, get held() { return held; }, get volume() { return volume; }, get loading() { return index >= 0 && !buffer && !failed; },
    /** What follows, in the order it will be played. */
    get coming() { const line = mixed ? order : songs.map((_, i) => i), at = line.indexOf(index); return [...line.slice(at + 1), ...line.slice(0, Math.max(0, at))]; },
    get song() { return songs[index] ?? null; }, get songs() { return songs; }, get index() { return index; }, get context() { return context; }, get tap() { return tap; },
  });
}

const CALLED = /^(?:play|put on|start)(?: me| us)? (?:some |a |any |the |your |a bit of |a little )?(?:(.{0,40}?) )?(?:music|song|songs|tune|tunes|playlist|sounds?|piece)(?: ((?:for|to|while|when|during|in|that's|that is|which is|that) .{1,40}))?$/;
/** What the owner asks of the music:
 *  { play, piece } for "play some music" and "play something calm",
 *  { play: false } for "open the visualizer", and
 *  { control } for "pause the music". `playing` is whether there is a song now:
 *  only then are bare words like "next song" about the music. Asking for a named
 *  artist or song is not this: she has no music service. */
export function parseMusicRequest(content, { playing = false, piece = null, now = new Date() } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 90 || /[\n\r]/.test(raw)) return null;
  const ending = withEnd(raw, rest => parseMusicRequest(rest, { playing, piece }), now); if (ending) return ending;
  const text = raw.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").replace(/[?.!\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would) you )?(?:please )?/, "").replace(/,? please$/, "");
  const it = `(?:the |this |that |my )?(?:music|song|tune|track|playback|piece${playing ? "|sounds?|rain|waves|noise|(?:white|brown) noise" : ""})`, is = pattern => keptForm(`^(?:${pattern})$`).test(text);
  if (is(`(?:pause|hold|mute|quiet) ${it}|${playing ? "pause(?: it)?|quiet" : "$^"}`)) return { control: "pause" };
  if (is(`(?:stop|end|turn off|switch off|shut off|kill|close) ${it}|turn ${it} off|stop playing(?: ${it})?${playing ? "|stop it" : ""}`)) return { control: "stop" };
  if (is(`(?:resume|continue|unpause|restart) ${it}|(?:keep|go on) playing(?: ${it})?${playing ? "|resume|unpause|play on|go on|continue" : ""}`)) return { control: "resume" };
  if (is(`(?:play |go to |skip to )?(?:the )?next (?:song|track|tune|piece)|skip (?:this |the )?(?:song|track|tune|piece)|skip ${it}${playing ? "|(?:play |go to |skip to )?(?:the )?next one|skip (?:this |the )?one|next|skip|skip it|another one" : ""}`)) return { control: "next" };
  if (is(`(?:play |go back to |go to )?(?:the )?(?:previous|last) (?:song|track|tune|piece)|go back a (?:song|track|piece)${playing ? "|previous|go back one" : ""}`)) return { control: "previous" };
  if (is(`(?:turn|crank) (?:up ${it}|${it} up)|(?:make )?${it} louder${playing ? "|louder|turn it up|(?:a bit |a little )?louder" : ""}`)) return { control: "louder" };
  if (is(`turn (?:down ${it}|${it} down)|(?:make )?${it} (?:softer|quieter)${playing ? "|softer|quieter|turn it down|(?:a bit |a little )?(?:softer|quieter)" : ""}`)) return { control: "softer" };
  // "Something calmer" is another piece than the one she plays now.
  if (playing) {
    const other = /^(?:(?:play |put on |i want |i'd like |how about |maybe )?(?:something|music|a (?:song|piece|tune))|make (?:it|the music|this)|(?:a (?:bit|little) ))? ?(?:a (?:bit|little) |much |even )*(calmer|more calm|more relaxing|more peaceful|gentler|slower|mellower|happier|livelier|faster|brighter|more (?:upbeat|cheerful|lively|energetic))(?: please)?$/.exec(text)?.[1];
    if (other) { const moods = /^(?:happ|live|fast|bright)|upbeat|cheerful|lively|energetic/.test(other) ? ["morning", "focus"] : ["sea", "night"]; return { play: true, piece: moods.find(id => id !== piece) }; }
  }
  if (playing && is(`what(?:'s| is) (?:this|playing|this (?:song|music|tune|piece)|the (?:song|name of this (?:song|piece))|this called|that (?:song|music|piece))(?: called)?(?: now| right now)?|(?:who|what) (?:made|wrote|composed|is) this(?: song| music| piece)?|(?:which|what) (?:song|piece|music|tune) is (?:this|that|it|playing)(?: now| right now)?`)) return { control: "name" };
  if (is("/music") || is("(?:open|show(?: me)?|start|launch|pull up|bring up)(?: the| a| my| your)? (?:music|music player|(?:music |audio |sound )?visuali[sz]er|music visuals|music view)") || is("visuali[sz]e (?:some |my |the |a )?(?:music|song|songs)")) return { play: false };
  const sound = soundOf(text); if (sound) return sound;
  if (PIANO.test(text)) return null; // Her piano pieces, not a mood with a harp in it: parseMusicKind.
  if (is("(?:play|put on|shuffle)(?: me)?(?: some of| all| all of)? my (?:own )?(?:music|songs|tunes|music folder|music library|library)(?: on shuffle)?")) return { play: true, mine: true };
  const own = PIECES.filter(p => p.own), classic = PIECES.find(p => !p.own && p.words.test(text)); if (classic && /^(?:play|put on|start)\b/.test(text) && !/ by (?!(?:johann |sebastian |j\.? ?s\.? )*(?:bach|pachelbel))/.test(text)) return { play: true, piece: classic.id };
  if (is("(?:play|put on)(?: me| us)? something(?: nice| new| for me| for us)?")) return { play: true };
  const named = own.find(p => text === `play ${p.name.toLowerCase()}`); if (named) return { play: true, piece: named.id };
  const feel = /^(?:play|put on)(?: me| us)? (?:something|anything) (?:(?:more|a bit|a little|very|really) )?(.{2,40})$/.exec(text), hit = CALLED.exec(text), asked = feel?.[1] ?? hit?.[1] ?? "", what = hit?.[2] ?? ""; if (!feel && !hit) return null;
  const mood = own.find(p => p.words.test(asked)) ?? own.find(p => p.words.test(what)); if (mood) return { play: true, piece: mood.id };
  // What it is for never matters if she has no mood for it: "music for a party" still gets music.
  // Words that say nothing about which music, such as "some background music", get her own; a style she cannot play does not.
  return !asked || /^(?:background|some|your|own|ambient|instrumental|new|random|good|other|more|me|us|you|please|a|the|lyre)(?: (?:background|own|new|good|me|us|you))*$/.test(asked) ? { play: true } : null;
}
/** A sentence with an end in it, "play rain for 30 minutes": what is left of it, and until when. */
function withEnd(said, parse, now) {
  const cut = takeUntil(said, now), request = cut && parse(cut.rest); if (!request || request.control) return null; if (!request.play) return request;
  // Music to fall asleep to is quiet unless something else was named.
  return { ...request, ...(cut.doze && !request.piece && !request.pieces && !request.mine ? { piece: "night" } : {}), until: cut.until };
}

const HEAR = "(?:(?:play|put on|start|turn on|give me)(?: me| us)?|(?:i want|i'd like|i would like|let me|let's) (?:to )?(?:hear|listen to)|let's hear|(?:make|do) (?:the |a )?(?:sound|noise) of)";
const SOUND = "(?:sounds?|noises?|ambience|ambiance|audio)";
const HEARD = Object.freeze({
  rain: `(?:soft |gentle |light |heavy |steady |falling |relaxing |calming )*(?:rain|rainfall|raindrops|falling rain)(?: ${SOUND})?(?: on (?:a|the) (?:roof|tin roof|window|tent))?`,
  waves: `(?:soft |gentle |slow |crashing |relaxing |calming )*(?:(?:ocean|sea|beach|seaside)(?: waves?)? ${SOUND}|(?:ocean |sea |beach )?waves(?: ${SOUND})?|surf ${SOUND})`,
  white: `(?:white|static) noise(?: ${SOUND})?`, brown: `(?:brown noise|(?:a )?fan ${SOUND}|(?:deep|low) noise)`,
});
const OF = { rain: "(?:falling |heavy |gentle )?rain|raindrops|rain on (?:a|the) (?:roof|window)", waves: "(?:ocean|sea|beach)(?: waves)?|waves|surf|sea", brown: "(?:a )?fan", white: "static" };
const NOT_HERS = "thunder\\w*|storm|fire|fireplace|campfire|forest|woods|jungle|birds?|birdsong|wind|river|stream|creek|water|waterfall|crickets?|frogs?|night|summer night|cafe|café|coffee shop|city|traffic|train|airplane|plane|heartbeat|womb|whales?|cat purring|pink";
/** "Play the sound of rain", "ocean sounds", "white noise": one of the sounds
 *  she can make. One she cannot is said so, with those she can. */
function soundOf(text) {
  const bare = text.replace(/ (?:for|while|to help|so|to) (?:me|us|my|the|i|we|sleep\w*|work\w*|study\w*|fall\w*|relax\w*|bed|baby|a)\b.*$/, "");
  const alone = /^(?:some )?(?:(?:(rain)|(?:ocean|sea|wave|(waves))) sounds?|(white|brown) noise)$/.exec(bare); if (alone) return { play: true, piece: alone[1] ?? alone[3] ?? "waves" };
  const asked = pattern => keptForm(`^${HEAR} (?:some |the |a |an |of |me )*(?:${pattern})$`).exec(bare);
  for (const [id, words] of Object.entries(HEARD)) if (asked(`${words}|${SOUND} of (?:the )?(?:${OF[id]})`)) return { play: true, piece: id };
  if (asked(`(?:nature|sleep|sleeping|sleepy|relaxing|calming|soothing|ambient|background|peaceful|natural) ${SOUND}`)) return { play: true, piece: "rain" };
  const other = asked(`(${NOT_HERS}) ${SOUND}|${SOUND} of (?:the |a )?(${NOT_HERS})`); return other ? { play: false, lacks: `${other[1] ?? other[2]} sounds` } : null;
}

const PIANO = /\bpiano (?:music|songs?|pieces?|tunes?)\b|\bsomething on the piano\b/;
const MAKERS = { bach: ["prelude"], "johann sebastian bach": ["prelude"], pachelbel: ["canon"], beethoven: ["elise", "ode"], "ludwig van beethoven": ["elise", "ode"], brahms: ["lullaby"], "johannes brahms": ["lullaby"] };
const OTHERS = "mozart|chopin|vivaldi|debussy|tchaikovsky|handel|haydn|schubert|schumann|liszt|verdi|wagner|satie|ravel|dvorak|grieg|rachmaninoff|strauss|mendelssohn|puccini|einaudi";
const STYLES = "jazz|smooth jazz|blues|rock|classic rock|hard rock|soft rock|pop|k-?pop|metal|heavy metal|punk|country|hip[- ]?hop|rap|r ?(?:&|and|n) ?b|soul|funk|disco|techno|edm|electronic|electronica|trance|dubstep|drum and bass|synthwave|reggae|reggaeton|salsa|bossa nova|indie|grunge|lo-?fi|chillhop|gospel|opera|swing|big band|motown|bollywood|mariachi|(?:19)?[5-9]0'?s|(?:20)?00'?s|oldies|top 40";
// Words with another meaning on their own: "play house", "play a movie".
const MORE_STYLES = "house|dance|trap|latin|alternative|worship|movie|film|video game|anime|electro|club|marching band", TUNE = "(?: (?:music|songs?|tunes?|pieces?|playlist|stuff))";
/** Asked by kind or by composer: the pieces she knows, or honestly that she
 *  has none. Asked last, so a song of the owner's own always comes first. */
export function parseMusicKind(content, { now = new Date() } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 90 || /[\n\r]/.test(raw)) return null;
  const ending = withEnd(raw, rest => parseMusicKind(rest), now); if (ending) return ending;
  const text = raw.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").replace(/[?.!\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would) you )?(?:please )?/, "").replace(/,? please$/, "");
  // "Give me a rap" asks her to write one.
  const hit = /^give /.test(text) ? null : keptForm(`^${HEAR} (?:some |a |any |the |something |a bit of |a little )*(.{3,40})$`).exec(text); if (!hit) return null;
  const about = hit[1].replace(/^(?:nice|good|great|famous|old|relaxing|calm|soft|quiet|gentle|beautiful|slow|happy|sad) /, ""), sort = pattern => new RegExp(`^(?:${pattern})${TUNE}?$`).test(about);
  const maker = new RegExp(`^(?:(?:music|songs?|pieces?) )?(?:(?:by|from) )?(${Object.keys(MAKERS).join("|")}|(?:[a-z]+ )?(?:${OTHERS}))(?: (?:music|songs?|pieces?))?$`).exec(about)?.[1];
  if (maker) return Object.hasOwn(MAKERS, maker) ? { play: true, pieces: MAKERS[maker] } : { play: false, lacks: maker.replace(/(^|\s)[a-z]/g, letter => letter.toUpperCase()), maker: true };
  if (sort("classical|classic|orchestral|baroque")) return { play: true, pieces: ["prelude", "canon", "elise", "lullaby", "ode"] };
  if (PIANO.test(text)) return { play: true, pieces: ["prelude", "elise", "lullaby", "greensleeves"] };
  if (sort("lullaby|lullabies|baby|bedtime")) return { play: true, pieces: ["lullaby"] };
  if (sort("romantic|love|wedding")) return { play: true, pieces: ["canon", "elise"] };
  if (sort("folk|traditional")) return { play: true, pieces: ["greensleeves", "grace"] };
  return sort(STYLES) || new RegExp(`^(?:${MORE_STYLES})${TUNE}$`).test(about) ? { play: false, lacks: hit[1].replace(/^(?:nice|good|great) /, "") } : null;
}

/** `more` is what the player knows: { time, length, once, next, muted, few }, and `child` for a child's profile. */
export function musicAnswer(request, song = null, volume = 1, stops = null, more = {}) {
  if (request.until && request.play) return `${musicAnswer({ ...request, until: null, ends: true }, song, volume)} It plays until ${clockWords(request.until)}.`;
  if (request.control === "until") return song ? `The music plays until ${clockWords(stops)}. It gets softer at the end.` : "No music is playing. Say \"play rain for 30 minutes\" and I will stop it for you.";
  if (request.control === "stay") return "The music goes on until you stop it.";
  if (request.control === "left") return !song ? "No music is playing." : stops ? `The music plays until ${clockWords(stops)}.` : "The music goes on until you stop it.";
  if (request.service) return `I cannot play inside ${request.service}.${opensOutside(request.service) && !more.child ? ` Say "open ${request.service}" and I will open it for you.` : " I can make up something calm, bright or steady, or play your own songs."}`;
  if (request.wanted) return `I cannot play ${request.wanted}, because I have no music service. If you have the song as a file, add it in Music and I will play it by name.${more.child ? "" : " Shall I look for it on YouTube in your browser?"}`;
  if (request.lacks) return request.maker ? `I know nothing by ${request.lacks}. I know pieces by Bach, Pachelbel, Beethoven and Brahms, and I can play your own songs.` : / sounds$/.test(request.lacks) ? `I cannot make ${request.lacks} yet. I have rain, sea waves, white noise and brown noise.` : `I cannot play ${request.lacks}, because I have no music service. I can make up something calm, bright or steady, or play your own songs. Choose here.`;
  if (request.control) {
    if (!song && request.control !== "stop") return "No music is playing. Say \"play some music\" and I will make some for you.";
    const piece = song?.piece && pieceById(song.piece), at = Math.round(volume * 100);
    if (/^(?:seek|length|again|repeat)$/.test(request.control) && piece?.sound) return "It goes on until you stop it.";
    if (/^(?:seek|length|again)$/.test(request.control) && !more.length) return "It is still opening. Ask me again in a moment.";
    if (request.control === "level" || request.control === "volume") return more.muted ? "The music is muted. Say \"unmute\" to hear it again." : at ? `The music is at ${at}%.` : "The music is silent now. Say \"louder\" to hear it again.";
    if (request.control === "seek" || request.control === "length") return `It is at ${clock(more.time)} of ${clock(more.length)}.`;
    if (request.control === "repeat") return request.on ? `${song.name} repeats until you say "stop repeating".` : "It no longer repeats.";
    if (request.control === "mix") return more.few ? "There is nothing to mix right now. Choose songs of your own in Music." : request.on ? "The songs come in a mixed order now." : "The songs come in their own order now.";
    if (request.control === "coming") return piece?.sound ? "It goes on until you stop it." : more.once ? "This one again, because it repeats." : piece?.own ? "When this one ends, I make up another like it." : more.next && more.next !== song ? more.next.by ? `Next comes ${more.next.name}, by ${more.next.by}.` : `Next comes ${more.next.name}.` : "It begins again when it ends.";
    return { back: at >= 100 ? "Back to full volume." : `Back to ${at}%.`, mute: "The music is muted. Say \"unmute\" to hear it again.", unmute: "The music is back.", again: "From the beginning.", pause: "I paused the music.", stop: song ? "I stopped the music." : "No music is playing.", resume: "The music goes on.", next: `Next comes ${song?.name}.`, previous: `Back to ${song?.name}.`, louder: volume >= 1 ? more.was < 0.995 ? "Louder. That is all the way up." : "That is as loud as it goes." : "Louder.", softer: volume <= QUIETEST ? "That is as soft as it goes." : "Softer.", name: song ? song.piece && pieceById(song.piece).sound ? `This is ${song.name}.` : song.piece && pieceById(song.piece).own ? `This is ${song.name}. I made it up for you.` : song.by ? `This is ${song.name}, by ${song.by}.` : `This is ${song.name}.` : "" }[request.control];
  }
  if (request.mine && !request.songs?.length) return "There are no songs of yours here yet. Drop some on this page, or choose them, and I will play them.";
  if (request.songs) { const [first, second] = request.songs; return `${first.by ? `Here is ${first.name}, by ${first.by}.` : `Here is ${first.name}.`}${second ? ` ${request.songs.length - 1 === 1 ? "One more follows" : `${request.songs.length - 1} more follow`}.` : ""}`; }
  const piece = pieceById(request.piece ?? "sea"); if (!request.play) return "The music view is open. Choose one of my pieces, or songs from this device.";
  if (piece.sound) return request.ends ? `Here is ${piece.name}.` : `Here is ${piece.name}. It goes on until you stop it.`;
  return piece.own ? `This is ${piece.name}. I am making it up for you now, so nobody has heard it before.` : `Here is ${piece.name}, by ${piece.by}.`;
}
