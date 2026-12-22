import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MUSIC_LIMIT, clock, createPlayer, lyreNotes, musicAnswer, parseMusicRequest, renderLyre, songName } from "../ui/music-source.mjs";
import { SCENES, sceneById } from "../ui/music-scenes.mjs";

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

test("asking for music opens it, naming an artist does not pretend", () => {
  for (const text of ["play some music", "Athena, play me a song please", "put on some music", "Play music"]) assert.deepEqual(parseMusicRequest(text), { play: true }, text);
  for (const text of ["open the visualizer", "show me the music visualiser", "/music", "visualize my music", "open music"]) assert.deepEqual(parseMusicRequest(text), { play: false }, text);
  for (const text of ["play Taylor Swift", "play chess", "play the news", "write some music", "show me my files", "what music do you like", ""]) assert.equal(parseMusicRequest(text), null, text);
  assert.match(musicAnswer({ play: true }), /I make on this device/);
});

test("the lyre piece is in tune, never clips and ends", () => {
  const { left, right, rate } = renderLyre(22050); let top = 0, end = 0;
  for (let i = 0; i < left.length; i++) { assert.ok(Number.isFinite(left[i])); top = Math.max(top, Math.abs(left[i]), Math.abs(right[i])); if (i > left.length - 400) end = Math.max(end, Math.abs(left[i])); }
  assert.ok(top > 0.7 && top < 0.83, String(top)); assert.ok(end < 0.02, "fades out");
  // The first note alone is a low A, 55 Hz: find the lag where it repeats.
  const from = Math.floor(rate * 0.2), size = Math.floor(rate * 0.3), first = lyreNotes()[0]; assert.ok(Math.abs(first.hz - 55) < 0.01);
  let best = 0, lag = 0; for (let k = Math.floor(rate / 70); k < rate / 45; k++) { let sum = 0; for (let i = 0; i < size; i++) sum += left[from + i] * left[from + i + k]; if (sum > best) { best = sum; lag = k; } }
  assert.ok(Math.abs(rate / lag - 55) < 0.6, `${rate / lag} Hz`);
  assert.deepEqual(renderLyre(8000).left.slice(5000, 5010), renderLyre(8000).left.slice(5000, 5010), "the same every time");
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
  const code = read("ui/music-source.mjs") + read("ui/music-view.mjs") + read("ui/music-scenes.mjs");
  assert.doesNotMatch(code, /fetch\(|https?:|innerHTML|getUserMedia|invoke\(/);
});
