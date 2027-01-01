import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MUSIC_LIMIT, clock, createPlayer, musicAnswer, parseMusicRequest, songName, songOfPiece } from "../ui/music-source.mjs";
import { PIECES, pieceById } from "../ui/music-pieces.mjs";
import { moodFor } from "../ui/music-view.mjs";
import { SCENES, sceneById } from "../ui/music-scenes.mjs";
import { SOUNDS } from "../ui/music-sounds.mjs";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

/** Enough of Web Audio to drive the player by hand. */
function fakeAudio() {
  const context = { currentTime: 0, destination: {}, started: [], resume: async () => {}, suspend: async () => {},
    createGain: () => ({ gain: { value: 1, setTargetAtTime(v) { this.value = v; } }, connect() {} }),
    createBuffer: (channels, length, rate) => ({ duration: length / rate, copyToChannel() {} }),
    createBufferSource: () => { const node = { connect() {}, disconnect() {}, stop() { node.stopped = true; }, start(when, offset) { node.offset = offset; context.started.push(node); } }; return node; },
    decodeAudioData: async bytes => { if (!bytes.byteLength) throw new Error("bad"); return { duration: bytes.byteLength }; } };
  return context;
}
const file = (seconds, size = seconds) => ({ size, arrayBuffer: async () => new ArrayBuffer(seconds) });

test("speech lowers the music even when the audio graph opens mid-sentence", async () => {
  const context = fakeAudio(), gains = [], changes = [];
  context.createGain = () => {
    const gain = { value: 1, setTargetAtTime(...args) { changes.push(args); } };
    gains.push(gain);
    return { gain, connect() {} };
  };
  const player = createPlayer({ makeContext: () => context });
  player.duck(true);
  await player.setSongs([{ name: "One", file: file(100) }]);
  assert.equal(gains[1].value, .8 * .22);
  player.duck(true);
  assert.equal(changes.length, 0);
  player.duck(false);
  player.duck(true);
  assert.deepEqual(changes, [[.8, 0, .14], [.8 * .22, 0, .025]]);
});

test("Aegean responds independently to three smoothed bands", () => {
  const draw = sceneById("aegean").preset.frame_eqs;
  const frame = extra => draw({ time: 2, bass_att: 0, mid_att: 0, treb_att: 0, ...extra });
  const still = frame({});
  for (const [band, key] of [["bass_att","zoom"], ["mid_att","dy"], ["treb_att","rot"]]) {
    const next = frame({ [band]: 1 });
    for (const k of ["zoom","dy","rot"]) assert.equal(next[k] !== still[k], k === key);
  }
});

test("asking for music opens it, naming an artist does not pretend", () => {
  for (const text of ["play some music", "Athena, play me a song please", "put on some music", "Play music"]) assert.deepEqual(parseMusicRequest(text), { play: true }, text);
  for (const text of ["open the visualizer", "show me the music visualiser", "/music", "visualize my music", "open music"]) assert.deepEqual(parseMusicRequest(text), { play: false }, text);
  for (const text of ["play Taylor Swift", "play chess", "play the news", "write some music", "show me my files", "what music do you like", ""]) assert.equal(parseMusicRequest(text), null, text);
  assert.match(musicAnswer({ play: true }), /This is Calm sea\. I am making it up for you now/); assert.match(musicAnswer({ play: true, piece: "prelude" }), /Prelude in C, by Johann Sebastian Bach/); assert.match(musicAnswer({ play: false }), /The music view is open/);
});

test("a feeling, an occasion or a name picks the piece, a style she cannot play does not", () => {
  const cases = { "play something calm": "sea", "play some relaxing music": "sea", "put on some music while I work": "focus", "play music for sleeping": "night", "play some music to fall asleep": "night", "play me something cheerful": "morning", "play music that's calming": "sea", "play the canon in D": "canon", "play Bach's prelude": "prelude", "play Night over Olympus": "night" };
  for (const [text, piece] of Object.entries(cases)) assert.deepEqual(parseMusicRequest(text), { play: true, piece }, text);
  for (const text of ["play some background music", "play some music please", "play me a new song"]) assert.deepEqual(parseMusicRequest(text), { play: true }, text);
  for (const text of ["play some jazz music", "play some music by Adele", "play rock songs", "play the prelude by Chopin", "play a sad violin concerto by Bruch"]) assert.equal(parseMusicRequest(text), null, text);
  for (const text of ["play my music", "shuffle my songs", "play my songs on shuffle"]) assert.deepEqual(parseMusicRequest(text), { play: true, mine: true }, text);
  for (const [hour, mood] of [[6, "morning"], [14, "sea"], [23, "night"], [3, "night"]]) assert.equal(moodFor(hour), mood);
});

test("she can be told what to do with the music, and bare words count only while it plays", () => {
  const cases = { "pause the music": "pause", "stop the music": "stop", "turn off the music": "stop", "resume the music": "resume", "next song": "next", "skip this song": "next", "previous song": "previous", "turn the music down": "softer", "turn up the music": "louder" };
  for (const [text, control] of Object.entries(cases)) assert.deepEqual(parseMusicRequest(text), { control }, text);
  for (const [text, control] of [["pause", "pause"], ["skip", "next"], ["louder", "louder"], ["what song is this", "name"], ["who wrote this piece", "name"], ["what is this", "name"]]) { assert.equal(parseMusicRequest(text), null, text); assert.deepEqual(parseMusicRequest(text, { playing: true }), { control }, text); }
  for (const text of ["stop", "next week", "pause the game", "stop the timer", "turn off the lights", "what is this file about", "continue the story"]) assert.equal(parseMusicRequest(text, { playing: true }), null, text);
  assert.match(musicAnswer({ control: "pause" }), /No music is playing/); assert.equal(musicAnswer({ control: "name" }, songOfPiece(pieceById("canon"))), "This is Canon in D, by Johann Pachelbel."); assert.equal(musicAnswer({ control: "name" }, songOfPiece(pieceById("sea"))), "This is Calm sea. I made it up for you."); assert.equal(musicAnswer({ control: "name" }, { name: "Holiday" }), "This is Holiday.");
  assert.equal(musicAnswer({ songs: [{ name: "Hello", by: "Adele" }, { name: "Hello" }] }), "Here is Hello, by Adele. One more follows."); assert.match(musicAnswer({ play: true, mine: true }), /no songs of yours here yet/);
});

test("play, pause, seek and moving on keep honest time", async () => {
  const context = fakeAudio(), player = createPlayer({ makeContext: () => context });
  assert.equal(player.time, 0);
  assert.equal(await player.setSongs([{ name: "One", file: file(100) }, { name: "Two", file: file(50) }]), "");
  context.currentTime = 12; assert.equal(player.time, 12); assert.equal(player.playing, true);
  player.toggle(); context.currentTime = 40; assert.equal(player.time, 12); assert.equal(context.started[0].stopped, true);
  player.toggle(); context.currentTime = 43; assert.equal(player.time, 15);
  player.seek(90); assert.equal(context.started.at(-1).offset, 90);
  context.started.at(-1).onended(); await new Promise(done => setTimeout(done, 5));
  assert.equal(player.song.name, "Two"); assert.equal(player.length, 50);
  player.stop(); assert.equal(player.song, null); assert.equal(player.playing, false);
});

test("a file that is not music, or is too big, says so", async () => {
  const player = createPlayer({ makeContext: fakeAudio });
  assert.match(await player.setSongs([{ name: "Notes", file: file(0) }]), /Notes could not be read as music/); assert.equal(player.playing, false);
  assert.match(await player.setSongs([{ name: "Huge", file: file(5, MUSIC_LIMIT + 1) }]), /too large/);
});

test("a slow song does not start over a newer choice", async () => {
  const context = fakeAudio(), player = createPlayer({ makeContext: () => context }); let open;
  const slow = player.setSongs([{ name: "Slow", file: { size: 1, arrayBuffer: () => new Promise(done => { open = () => done(new ArrayBuffer(9)); }) } }]);
  await player.setSongs([{ name: "Quick", file: file(7) }]); open(); await slow;
  assert.equal(player.song.name, "Quick"); assert.equal(player.length, 7); assert.equal(context.started.length, 1);
});

test("song names read like names", () => {
  assert.equal(songName("03 - Clair_de_lune.mp3"), "Clair de lune"); assert.equal(songName("C:\\Music\\99 Luftballons.flac"), "99 Luftballons"); assert.equal(songName(".mp3"), "Untitled"); assert.equal(clock(67.9), "1:07");
});

test("every scene is code the engine can take without eval", () => {
  assert.equal(new Set(SCENES.map(s => s.id)).size, 6); assert.equal(sceneById("nothing"), SCENES[0]);
  const sound = { time: 3, bass: 1, mid: 1, treb: 1, bass_att: 1.4, mid_att: 1, treb_att: 0.8, zoom: 1, rot: 0, dx: 0, dy: 0, rad: 0.4, ang: 1, x: 0.4, y: 0.6 };
  for (const { id, preset } of SCENES) {
    for (const key of ["init_eqs", "frame_eqs"]) assert.equal(typeof preset[key], "function", id);
    assert.ok(!Object.keys(preset).some(key => key.endsWith("_str")), id); assert.equal(preset.waves.length, 4); assert.equal(preset.shapes.length, 4);
    assert.ok(Object.values(preset.frame_eqs({ ...sound })).every(Number.isFinite), id);
    if (preset.pixel_eqs) assert.ok(Object.values(preset.pixel_eqs({ ...sound })).every(Number.isFinite), id);
    for (const w of preset.waves.filter(w => w.baseVals.enabled)) for (const sample of [0, 0.37, 1]) { const p = w.point_eqs({ ...sound, ...w.baseVals, sample, value1: 0.1, value2: -0.1 }); for (const k of ["x", "y", "r", "g", "b", "a"]) assert.ok(Number.isFinite(p[k]), `${id} ${k}`); }
    for (const code of [preset.warp, preset.comp]) { assert.match(code, /shader_body \{/); assert.equal(code.split("{").length, code.split("}").length, id); }
  }
});

test("the engine is vendored whole with its licence, no eval, and nothing leaves the device", () => {
  const lib = read("ui/vendor/butterchurn/butterchurn.min.js");
  assert.match(lib.slice(0, 200), /butterchurn 2\.6\.7 .*MIT License/); assert.doesNotMatch(lib, /new Function|\beval\(/);
  assert.match(read("ui/vendor/butterchurn/LICENSE"), /Jordan Berg/);
  assert.match(readFileSync(new URL("../../../THIRD_PARTY_NOTICES.md", import.meta.url), "utf8"), /## Butterchurn/);
  const code = ["source", "view", "scenes", "songs", "tags", "pieces", "mixer", "worker"].map(name => read(`ui/music-${name}.mjs`)).join("\n").replaceAll('"http://www.w3.org/2000/svg"', "");
  assert.doesNotMatch(code, /fetch\(|https?:|innerHTML|getUserMedia|invoke\(/);
  // The one fetch reads the instruments' own recordings beside the page.
  assert.equal(read("ui/music-render.mjs").match(/fetch\(/g).length, 1); assert.match(read("ui/music-render.mjs"), /load\(`\$\{FOLDER\}\$\{id\}/); assert.match(read("ui/instrument-sound.mjs"), /FOLDER = "\.\/assets\/instruments\/"/);
});

const rows = (seconds = 60) => ({ left: new Float32Array(seconds * 10), right: new Float32Array(seconds * 10), rate: 10 });
const flush = () => new Promise(done => setTimeout(done, 5));

test("her pieces are made when chosen, and the next one before this one ends", async () => {
  const context = fakeAudio(), made = [], player = createPlayer({ makeContext: () => context, render: async notes => { made.push(notes); return rows(); }, seed: () => made.length + 1 });
  assert.equal(await player.setSongs([songOfPiece(pieceById("sea"))]), ""); assert.equal(player.length, 60); assert.equal(player.song.by, "Athena"); assert.equal(made.length, 1);
  player.prepare(); assert.equal(made.length, 1, "not yet"); context.currentTime = 40; player.prepare(); player.prepare(); assert.equal(made.length, 2);
  context.started.at(-1).onended(); await flush(); assert.equal(made.length, 2, "the one that was ready"); assert.equal(player.playing, true); assert.notDeepEqual(made[0], made[1], "a new one each time");
  const broken = createPlayer({ makeContext: fakeAudio, render: async () => { throw new Error("worker"); } }); assert.match(await broken.setSongs([songOfPiece(pieceById("sea"))]), /Calm sea could not be played/);
});

test("shuffled, every song comes once before one comes twice; repeat stays on one", async () => {
  let n = 0; const context = fakeAudio(), player = createPlayer({ makeContext: () => context, chance: () => (n = (n * 16807 + 11) % 2147483647) / 2147483647 }), songs = Array.from({ length: 9 }, (_, i) => ({ name: `Song ${i}`, file: file(30) }));
  await player.setSongs(songs, 4); assert.equal(player.coming.join(), "5,6,7,8,0,1,2,3"); player.mixed = true; assert.equal(player.song.name, "Song 4"); const line = player.coming, heard = [4];
  for (let i = 0; i < 8; i++) { await player.next(1); heard.push(player.index); } assert.deepEqual(heard.slice(1), line); assert.equal(new Set(heard).size, 9); assert.notDeepEqual(line, [5, 6, 7, 8, 0, 1, 2, 3]);
  await player.next(-1); assert.equal(player.index, heard[7]); player.once = true; const { index } = player; context.started.at(-1).onended(); await flush(); assert.equal(player.index, index); assert.equal(context.started.at(-1).offset, 0);
});

test("it falls silent while the owner talks and goes on where it was", async () => {
  const context = fakeAudio(), player = createPlayer({ makeContext: () => context }); await player.setSongs([{ name: "One", file: file(100) }]); context.currentTime = 20; player.hold(true);
  assert.equal(context.started[0].stopped, true); assert.equal(player.time, 20); assert.equal(player.playing, true, "it means to go on"); context.currentTime = 50; assert.equal(player.time, 20);
  player.hold(false); assert.equal(context.started.at(-1).offset, 20); context.currentTime = 55; assert.equal(player.time, 25);
  player.toggle(); player.hold(true); player.hold(false); assert.equal(player.playing, false, "paused by hand stays paused");
});

test("the page has what the view needs, and every piece has its picture", () => {
  const html = read("ui/index.html"), part = html.slice(html.indexOf('<dialog id="music"'), html.indexOf("</dialog>", html.indexOf('<dialog id="music"'))), view = read("ui/music-view.mjs");
  for (const [, name] of view.matchAll(/\bui\.([a-z]+)\b/g)) assert.match(part, new RegExp(`data-music="${name}"`), name); for (const [, name] of view.matchAll(/ui\["([a-z-]+)"\]/g)) assert.match(part, new RegExp(`data-music="${name}"`), name);
  for (const { scene, id } of PIECES) { assert.equal(sceneById(scene).id, scene, id); assert.ok(readFileSync(new URL(`../ui/assets/music/${scene}.webp`, import.meta.url)).length > 2000); } assert.match(html, /id="music-chip"/);
});
test("next changes the mood, the end of a made-up piece does not, and softer stays audible", async () => {
  const context = fakeAudio(), player = createPlayer({ makeContext: () => context, render: async () => ({ left: new Float32Array(480), right: new Float32Array(480), rate: 48 }) }), moods = ["sea", "night", "morning"].map(id => songOfPiece(pieceById(id)));
  await player.setSongs(moods, 0); assert.equal(player.song.name, "Calm sea"); await player.next(1); assert.equal(player.song.name, "Night over Olympus"); assert.equal(musicAnswer({ control: "next" }, player.song), "Next comes Night over Olympus.");
  context.started.at(-1).onended(); await new Promise(done => setTimeout(done, 20)); assert.equal(player.song.name, "Night over Olympus", "she goes on with another like it");
  player.setVolume(0.15); player.step(-0.2); assert.equal(player.volume, 0.05); assert.match(musicAnswer({ control: "softer" }, player.song, player.volume), /as soft as it goes/); player.step(-0.2); assert.equal(player.volume, 0.05); player.setVolume(0); player.step(-0.2); assert.equal(player.volume, 0, "silence chosen on the slider stays"); player.step(0.2); assert.equal(player.volume, 0.2);
});

test("a broken song in a folder is named once and passed over", async () => {
  const context = fakeAudio(), player = createPlayer({ makeContext: () => context }), good = name => ({ name, file: file(100) }), bad = name => ({ name, file: file(0) });
  assert.match(await player.setSongs([bad("Old"), good("One"), bad("Two"), good("Three")]), /^Old could not be read as music/); assert.equal(player.song.name, "One"); assert.equal(player.playing, true);
  context.started.at(-1).onended(); await new Promise(done => setTimeout(done, 5)); assert.equal(player.song.name, "Three", "the music goes on by itself"); assert.equal(player.playing, true);
  assert.match(await player.play(2), /^Two could not/, "asked for by name, she says so and stays"); assert.deepEqual([player.song.name, player.loading, player.playing], ["Two", false, false]);
  assert.match(await player.setSongs([bad("A"), bad("B")]), /^A could not/); assert.equal(player.loading, false); assert.match(await player.next(1), /could not/);
});

// MUSIC-3D-1: a list shows what a piece is, not the visual it begins with.
test("every piece and sound has its own picture, and it is in the app", () => {
  const all = [...PIECES, ...SOUNDS], page = read("ui/music.css"), view = read("ui/music-view.mjs");
  assert.equal(new Set(all.map(piece => piece.art)).size, all.length, "no two look alike");
  for (const piece of all) { assert.ok(readFileSync(new URL(`../ui/assets/${piece.art}.webp`, import.meta.url)).length > 2000, piece.id); assert.equal(songOfPiece(piece).art, piece.art); assert.equal(Boolean(piece.own), piece.art.startsWith("music/cover-"), piece.id); }
  assert.match(view, /song\?\.art \?\? "play\/vinyl"/); assert.match(page, /\.music-cover\[data-thing\]/);
  // Under a picture only another picture can lie: with a color in it the browser drops both, and every cover was dark.
  assert.match(page, /--enamel:var\(--a-royal-sheet\)/); assert.match(read("ui/design.css"), /--a-royal-sheet:linear-gradient\([^;]*\);/);
});
