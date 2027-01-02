import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { joinWavs, lengthOf, longOf, moment, moved, movieName, movieRequest, newCut, paced, pieceWav, readMoment, sentences, shapeOf, sizeWords, split, turned, without } from "../ui/movie-logic.mjs";
import { movieAnswer, movieNext, parseMovieRequest } from "../ui/movie-source.mjs";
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
  assert.deepEqual(got, { clips: [{ id: "a", from: 0, to: 10, sound: true, turn: 0, speed: 1, loud: 1 }, { id: "a", from: 0, to: 10, sound: false, turn: 0, speed: 1, loud: 1 }], shape: "wide", large: false, soft: true, music: { id: "m", volume: .45, at: 0 }, voice: { id: "v", volume: 1.15, at: 2 }, sound_only: false, limit: null });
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
  for (const [focus, all] of Object.entries(asks)) for (const ask of all) assert.equal(parseMovieRequest(ask)?.focus, focus, ask);
  for (const ask of ["make a video of a lighthouse", "make a video about cats", "make me a short video", "how do I edit videos on my iPhone", "what is the best video editor", "cut the video call short politely", "play a video", "watch this video", "summarize this video", "add music to my playlist", "add eggs to my list", "edit this", "cut this in half", "write a movie script", "find my videos", "delete my video", "what movies are on tonight"]) assert.equal(parseMovieRequest(ask), null, ask);
  assert.match(movieAnswer({ focus: "join" }, ""), /in the order/); assert.match(movieAnswer({ focus: "" }, "She needs her video program first: x"), /^I need my/);
});
test("MOVIE-1: the download has names people use, and its text says the real size", () => {
  const packs = JSON.parse(readFileSync(new URL("../src-tauri/packs.json", import.meta.url), "utf8")), pack = (packs.packs ?? packs).find(p => p.id === "video-editor");
  for (const ask of ["download the video editor", "install ffmpeg"]) assert.equal(parsePackRequest(ask, [{ id: pack.id, title: pack.title, kind: pack.kind }])?.pack.id, "video-editor");
  assert.equal(Math.round(pack.files[0].bytes / 1e6), 169); assert.match(readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"), new RegExp(`${pack.title} under Downloads, 169 MB, once`)); assert.match(pack.files[0].name, /lgpl/); assert.match(pack.license, /^LGPL/);
});

test("MOVIE-TURN-1: a clip is turned and paced, and the film is as long as it then plays", () => {
  const cut = newCut(clip); assert.deepEqual([turned(cut).turn, turned(turned(cut, 270)).turn, turned(cut, 180).turn], [90, 0, 180]); assert.deepEqual([cut, turned(cut), turned(cut, 180)].map(shapeOf), ["wide", "tall", "wide"]);
  assert.equal(longOf(paced(cut, 2)), 5); assert.equal(lengthOf([paced(cut, .5), cut]), 30); assert.deepEqual([paced(cut, 1 / 3).speed, paced(cut, 900).speed, paced(cut, 0).speed], [.33, 20, .1]); assert.ok(split(paced(turned(cut), 2), 4).every(c => c.turn === 90 && c.speed === 2), "both halves stay turned");
  assert.deepEqual(without(cut, 3, 5).map(c => [c.from, c.to]), [[0, 3], [5, 10]]); assert.deepEqual(without(cut, 0, 5).map(c => [c.from, c.to]), [[5, 10]]); assert.deepEqual(without(cut, 0, 10), []);
  const sent = movieRequest({ cuts: [paced(turned(cut), 2)], shape: "tall", large: false, soft: false, limit: 20 }); assert.deepEqual([sent.clips[0].turn, sent.clips[0].speed, sent.limit], [90, 2, 20]);
});
test("MOVIE-TURN-1: what people say about a video that is not open yet is kept for when it is chosen", () => {
  const turn = value => ({ do: "turn", value }), asks = [["my video is sideways", "turn", turn(90)], ["rotate a video 90 degrees to the left", "turn", turn(270)], ["my video is upside down", "turn", turn(180)], ["fix my sideways video", "turn", turn(90)], ["Video drehen", "turn", turn(90)], ["slow down a video", "speed", { do: "speed", by: .5 }], ["can you make my video go twice as fast?", "speed", { do: "speed", value: 2 }], ["put my video in slow motion", "speed", { do: "speed", value: .5 }], ["make a timelapse from my video", "speed", { do: "speed", value: 8 }],
    ["this video is too big to email", "limit", { do: "limit" }], ["make my video smaller", "limit", { do: "limit" }], ["compress my video to 10 mb", "limit", { do: "limit", value: 10 }], ["get my video under 1 gb", "limit", { do: "limit", value: 1000 }], ["réduire une vidéo", "limit", { do: "limit" }], ["cut the first 10 seconds off a video", "trim", { do: "head", seconds: 10 }], ["cut out 0:10 to 0:20 from my video", "trim", { do: "dropspan", at: "0:10", value: "0:20" }], ["make a video smaller and faster", "trim", { do: "both", of: [{ do: "limit" }, { do: "speed", by: 2 }] }]];
  for (const [ask, focus, next] of asks) { const wish = parseMovieRequest(ask); assert.equal(wish?.focus, focus, ask); assert.deepEqual(wish.next, next, ask); assert.match(movieAnswer(wish, ""), /^Choose your video, and I /, ask); }
  assert.equal(parseMovieRequest("make my video smaller").own, true); assert.equal(parseMovieRequest("make a video smaller").own, undefined); assert.equal(parseMovieRequest("convert mov to mp4").focus, "save"); assert.equal(parseMovieRequest("cut out the middle of a video").focus, "trim");
  for (const ask of ["turn a video into a gif", "add subtitles to my video", "make a video black and white", "reverse a video", "save a picture from a video", "put a title on my video"]) { assert.deepEqual(parseMovieRequest(ask), { focus: "cannot" }, ask); assert.match(movieAnswer({ focus: "cannot" }, ""), /^That I can't do[^]*get Kdenlive/); }
  assert.match(movieAnswer({ focus: "cannot" }, "Editing videos works in Athena on a Windows PC."), /on a Windows PC I can/);
  for (const ask of ["this movie is too slow", "the film was too fast", "that movie is too long", "speed up the video call", "turn off the video", "turn my video off", "turn the video up", "play a video", "make a timelapse of a flower", "send a video to mom", "the video is great"]) assert.equal(parseMovieRequest(ask), null, ask);
});
test("MOVIE-TURN-1: the next sentence turns, paces and shrinks the video on the page", () => {
  for (const [ask, wish] of [["turn it again", { do: "turn", value: 90 }], ["no, the other way", { do: "turn", value: 180 }], ["rotate it 180", { do: "turn", value: 180 }], ["a bit faster", { do: "speed", by: 1.25 }], ["much slower", { do: "speed", by: .25 }], ["it's too fast", { do: "speed", by: .5 }], ["back to normal speed", { do: "speed", value: 1 }], ["make it 2x", { do: "speed", value: 2 }], ["make it 50% faster", { do: "speed", value: 1.5 }], ["three times slower", null], ["under 5 mb", { do: "limit", value: 5 }], ["it's still too big", { do: "limit" }], ["any size", { do: "limit", value: 0 }], ["remove the part from 10 to 20 seconds", { do: "dropspan", at: "10", value: "20" }], ["cut from 0:10 to 0:20", { do: "span", at: "0:10", value: "0:20" }], ["cut out the middle", { do: "middle" }], ["turn it up", { do: "loud", value: 20 }], ["turn it off", null], ["make it 10", null], ["make it a gif", { do: "cannot" }], ["cut the first 5 seconds and turn it", { do: "both", of: [{ do: "head", seconds: 5 }, { do: "turn", value: 90 }] }]]) assert.deepEqual(movieNext(ask), wish, ask);
});
