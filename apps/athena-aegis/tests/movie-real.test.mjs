// MOVIE-REAL-1 (issue 1384): what people really say about a video of their own.
import assert from "node:assert/strict";
import test from "node:test";
import { louder, movieRequest, newCut, placed } from "../ui/movie-logic.mjs";
import { movieTalking, toldOf } from "../ui/movie-does.mjs";
import { movieAlone, movieReal } from "../ui/movie-real.mjs";
import { movieNext, parseMovieRequest } from "../ui/movie-source.mjs";

const two = { count: 2, pieces: [{ id: "sea", name: "Calm sea" }] }, wish = (said, now = two) => movieReal(said, now)?.wish ?? movieNext(said);

test("MOVIE-REAL-1: with a video open, everyday words become a change to it", () => {
  for (const [said, want] of [
    ["make it louder", { do: "gain", by: 2 }], ["it's too quiet", { do: "gain", by: 2 }], ["make everything louder", { do: "gain", by: 2, clip: "all" }],
    ["make it half as long", { do: "share", value: .5 }], ["swap them", { do: "swap" }], ["delete the second clip", { do: "remove", clip: 2 }], ["redo", { do: "redo" }],
    ["fade in and out", { do: "soft", value: true }], ["play the last clip twice", { do: "double", clip: "last" }], ["use calm sea", { do: "piece", value: "sea" }],
    ["add another video to it", { do: "add" }], ["cut the first 5 seconds", { do: "head", seconds: 5 }],
  ]) assert.deepEqual(wish(said), want, said);
});
test("MOVIE-REAL-1: music and her voice are never taken for a title she cannot write", () => {
  for (const said of ["add music to it", "put some music on it", "put a song on it", "add music to the video"]) assert.equal(wish(said)?.do, "song", said);
  assert.equal(wish("add your voice to it")?.do, "voice"); for (const said of ["add a title to it", "put her name on it", "make it black and white"]) assert.equal(wish(said)?.do, "cannot", said);
});
test("MOVIE-REAL-1: what is missing is asked for, and a few words answer it", () => {
  const asked = movieReal("cut the beginning", two)?.ask; assert.deepEqual(asked, { do: "head" });
  assert.deepEqual(movieReal("5 seconds", { ...two, asked })?.wish, { do: "head", seconds: 5 }); assert.equal(movieReal("5 seconds", two), null, "without a question it is no answer");
});
test("MOVIE-REAL-1: questions about the work are answered from the page", () => {
  const state = { names: ["beach", "dog"], made: null, making: false, kept: "", limit: 0, long: 13, part: 0 };
  for (const [said, tell, words] of [["is it done", "done", /haven't started/], ["where did it go", "where", /no finished video yet/], ["did you change my original", "original", /^No\. .*never changed/]]) { const got = movieReal(said, two); assert.equal(got?.tell, tell, said); assert.match(toldOf(got, state), words); }
  assert.match(toldOf({ tell: "where" }, { ...state, made: { seconds: 13, bytes: 2e6 }, kept: "holiday.mp4" }), /saved as holiday\.mp4/);
});
test("MOVIE-REAL-1: in the chat a story, a complaint and a wish lead to the page", () => {
  for (const [said, focus] of [["I filmed my daughter's recital and want to cut out the beginning", "trim"], ["my video is too big to email", "limit"], ["can you combine these clips into one video", "join"], ["add another clip to my video", "join"], ["blur the faces in my video", "none"], ["there's too much wind noise in my video", "none"]]) assert.equal(movieAlone(said)?.focus, focus, said);
  assert.deepEqual(movieAlone("make my video louder")?.next, { do: "gain", by: 2 });
  for (const said of ["put some music on my holiday video", "add a voice to my video"]) assert.equal(movieAlone(said), null, `${said}: the older words open the page`);
  assert.equal(parseMovieRequest("put some music on my holiday video").focus, "music");
});
test("MOVIE-REAL-1: what is not about the owner's video stays with everything else", () => {
  for (const said of ["turn on the tv", "how do i make chili", "write a text to my landlord", "play some music", "set a timer for 5 minutes", "what movie should we watch", "make it shorter", "the video game is too loud", "put milk on the list"]) assert.equal(movieAlone(said), null, said);
  for (const said of ["turn on the tv", "how do i make chili", "set a timer for 5 minutes", "what's the weather", "remind me to call mom"]) assert.equal(movieReal(said, two), null, said);
});
test("MOVIE-REAL-1: louder has bounds, and the app is told how loud", () => {
  const cut = newCut({ id: "a", name: "a", seconds: 10, width: 1280, height: 720, sound: true });
  assert.equal(cut.loud, 1); assert.equal(louder(cut, 2).loud, 2); assert.equal(louder(cut, 100).loud, 8); assert.equal(louder(cut, 0).loud, .1);
  assert.equal(movieRequest({ cuts: [louder(cut, 4)], shape: "wide" }).clips[0].loud, 4); assert.deepEqual(placed([1, 2, 3], 2, 0), [3, 1, 2]);
});
test("MOVIE-REAL-1: a question and its answer go through one talk", async () => {
  const chat = { messages: [{ role: "assistant", source: "movie", content: "" }] }, did = [], state = { names: ["beach"], clip: 8, pieces: [], music: false };
  const view = { isOpen: true, count: 1, state, said: what => { did.push(what); return "Done."; }, open() {}, pause: () => false };
  const talk = movieTalking({ answerLocally: (to, asked, words, source) => to.messages.push({ role: "user", content: asked }, { role: "assistant", source, content: words }), view, offered: () => true, missing: () => "", awake: async () => true, urgent: said => /can't breathe/.test(said) }), hear = said => talk.hear(said, said, chat, {}, "");
  assert.equal(await hear("cut the end"), true); assert.match(chat.messages.at(-1).content, /How much/); assert.equal(await hear("3 seconds"), true); assert.deepEqual(did, [{ do: "tail", seconds: 3 }]);
  assert.equal(await hear("what's the capital of France"), false); assert.equal(await hear("make it louder, I can't breathe"), false, "a danger goes first");
});
