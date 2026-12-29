import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { joinWavs, lengthOf, moment, moved, movieName, movieRequest, newCut, pieceWav, readMoment, sentences, shapeOf, sizeWords, split } from "../ui/movie-logic.mjs";
import { movieAnswer, parseMovieRequest } from "../ui/movie-source.mjs";
import { parsePackRequest } from "../ui/pack-ask.mjs";

const clip = { id: "a", name: "Beach: day 1.MOV", seconds: 10, width: 1920, height: 1080, sound: true };
test("MOVIE-1: moments are written and read the way people do", () => {
  assert.deepEqual([0, 7.5, 65, 3723.04].map(moment), ["0:00.0", "0:07.5", "1:05.0", "1:02:03.0"]);
  assert.deepEqual(["65", "1:05", "0:07,5", " 1:02:03 ", "", "soon", "1:2:3:4"].map(readMoment), [65, 65, 7.5, 3723, null, null, null]);
});
test("MOVIE-1: the ends of a clip never cross and never leave it", () => {
  const cut = newCut(clip); assert.deepEqual([cut.from, cut.to, cut.keep], [0, 10, true]);
  assert.equal(moved(cut, "from", 99).from, 9.9); assert.equal(moved(cut, "to", 99).to, 10); assert.equal(moved({ ...cut, from: 4 }, "to", 1).to, 4.1); assert.equal(moved(cut, "from", -3).from, 0);
  const two = split(cut, 4); assert.deepEqual(two.map(c => [c.from, c.to]), [[0, 4], [4, 10]]); assert.equal(lengthOf(two), 10); assert.equal(split(cut, 9.95), null);
  assert.deepEqual([clip, { width: 1080, height: 1920 }, { width: 700, height: 720 }, undefined].map(shapeOf), ["wide", "tall", "square", "wide"]);
});
test("MOVIE-1: the app sends ids and numbers, never a name, a path or a command", () => {
  const got = movieRequest({ cuts: [newCut(clip), { ...newCut(clip), keep: false }], shape: "wide", large: false, soft: true, music: { id: "m", name: "C:\\song.mp3", volume: 45, at: 0 }, voice: { id: "v", seconds: 3, at: 2 } });
  assert.deepEqual(got, { clips: [{ id: "a", from: 0, to: 10, sound: true }, { id: "a", from: 0, to: 10, sound: false }], shape: "wide", large: false, soft: true, music: { id: "m", volume: .45, at: 0 }, voice: { id: "v", volume: 1.15, at: 2 }, sound_only: false });
  assert.equal(movieRequest({ cuts: [], music: null, voice: null }, true).sound_only, true);
});
test("MOVIE-1: long words are said in pieces her voice can take", () => {
  assert.deepEqual(sentences("This was our summer. We loved it! Did you?"), ["This was our summer.", "We loved it!", "Did you?"]);
  const long = sentences(`${"a word or two, ".repeat(60)}end`); assert.ok(long.length > 3 && long.every(p => p.length <= 220)); assert.equal(long.join(" ").replace(/\s+/g, " "), `${"a word or two, ".repeat(60)}end`);
  assert.ok(sentences("x".repeat(900)).every(p => p.length <= 220)); assert.deepEqual(sentences(" ... "), []);
});
test("MOVIE-1: her pieces become one sound file, with a breath between them", () => {
  const one = pieceWav([new Float32Array(1000).fill(.5), new Float32Array(1000).fill(-2)], 1000), all = joinWavs([one, one], .1), v = new DataView(all.buffer);
  assert.equal(new DataView(one.buffer).getInt16(46, true), -32767); assert.equal(all.length, 44 + 4000 * 2 + 400); assert.equal(v.getUint32(40, true), 8400); assert.equal(v.getUint32(24, true), 1000); assert.equal(v.getInt16(44 + 4100, true), 0); assert.throws(() => joinWavs([new Uint8Array(60)]), /no sound/);
});
test("MOVIE-1: saved files get a name every drive takes", () => {
  assert.equal(movieName([clip], "mp4"), "Beach day 1 edited.mp4"); assert.equal(movieName([{ name: "..." }], "mp3"), "My video sound.mp3"); assert.deepEqual([5e5, 23.4e6, 2.35e9].map(sizeWords), ["under 1 MB", "23 MB", "2.4 GB"]);
});
test("MOVIE-1: asks about the owner's own videos open the page, making a new one does not", () => {
  const asks = { "": ["edit my video", "open the video editor", "Can you edit a video for me?"], trim: ["trim my video", "cut the end off this video", "make this video shorter", "remove the first 10 seconds of my video", "mute this clip", "Video schneiden", "cortar un vídeo", "couper une vidéo"], join: ["join two videos together", "Combine these clips into one video please", "put these videos together", "unir vídeos"], music: ["add music to my video", "put a song on my vacation video", "set my video to music", "Musik unter mein Video legen", "Pon música a mi vídeo", "Mets de la musique sur ma vidéo", "Metti musica al mio video", "Coloque música no meu vídeo", "put music on my video"], voice: ["add a voice over to my video", "narrate this video"], sound: ["take the sound out of a video", "convert this video to mp3", "extract the audio from my video"], save: ["convert my video to mp4", "make my video vertical"] };
  for (const [focus, all] of Object.entries(asks)) for (const ask of all) assert.deepEqual(parseMovieRequest(ask), { focus }, ask);
  for (const ask of ["make a video of a lighthouse", "make a video about cats", "make me a short video", "how do I edit videos on my iPhone", "what is the best video editor", "cut the video call short politely", "play a video", "watch this video", "summarize this video", "add music to my playlist", "add eggs to my list", "edit this", "cut this in half", "write a movie script", "find my videos", "delete my video", "what movies are on tonight"]) assert.equal(parseMovieRequest(ask), null, ask);
  assert.match(movieAnswer({ focus: "join" }, ""), /in the order/); assert.match(movieAnswer({ focus: "" }, "She needs her video program first: x"), /^I need my/);
});
test("MOVIE-1: the download has names people use, and its text says the real size", () => {
  const packs = JSON.parse(readFileSync(new URL("../src-tauri/packs.json", import.meta.url), "utf8")), pack = (packs.packs ?? packs).find(p => p.id === "video-editor");
  for (const ask of ["download the video editor", "install ffmpeg"]) assert.equal(parsePackRequest(ask, [{ id: pack.id, title: pack.title, kind: pack.kind }])?.pack.id, "video-editor");
  assert.equal(Math.round(pack.files[0].bytes / 1e6), 169); assert.match(readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"), new RegExp(`${pack.title} under Downloads, 169 MB, once`)); assert.match(pack.files[0].name, /lgpl/); assert.match(pack.license, /^LGPL/);
});
