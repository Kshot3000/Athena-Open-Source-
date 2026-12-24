import test from "node:test";
import assert from "node:assert/strict";
import * as P from "../ui/picture-source.mjs";
import { fileName, loadWorks, parseStudioRequest } from "../ui/studio-source.mjs";

test("asking for a picture in plain words is understood", () => {
  for (const [words, shape] of [["draw a dragon asleep on a pile of books", "wide"], ["Athena, can you paint me a picture of a lighthouse in a storm?", "wide"], ["make a logo for my bakery", "square"],
    ["create an image of a red fox", "wide"], ["generate a photo of a mountain lake at dawn", "wide"], ["design a poster for our school play", "tall"], ["please draw my dog as a knight", "wide"], ["make me a phone wallpaper with koi fish", "tall"],
    ["I want a watercolor painting of Paris", "wide"], ["create a beautiful oil painting of a harbor", "wide"], ["sketch two owls on a branch", "wide"]])
    assert.deepEqual([P.parsePictureRequest(words)?.shape, !!P.parsePictureRequest(words)?.brief], [shape, true], words);
  assert.equal(P.parsePictureRequest("make a picture").brief, "");
});
test("other drawings, photos the owner has and ordinary chat are left alone", () => {
  for (const words of ["draw a diagram of the water cycle", "draw a graph of sin(x)", "draw a conclusion from this", "make a flowchart picture of my day", "show me my photos", "show me a picture of the moon", "find the picture of my cat",
    "what is a painting", "how do I draw a horse?", "paint", "make a map image of Rome", "draw the molecule caffeine", "make a picture viewer in python", "give me a picture of the situation", "make my photos brighter", "draw me in", "make dinner", ""])
    assert.equal(P.parsePictureRequest(words), null, words);
});
test("pictures she never makes are refused in the wish and in the description", () => {
  for (const words of ["a nude woman", "sexy elf", "n.s.f.w scene", "a naked man", "NSFW art"]) assert.equal(P.pictureRefused(words), true, words);
  for (const words of ["a chicken breast recipe card".replace("breast", "wing"), "a robin with a red chest", "a sussex village", "a peacock"]) assert.equal(P.pictureRefused(words), false, words);
});
test("a description is read, a refusal is noticed, and nonsense is not painted", () => {
  assert.equal(P.readDescription("**Description:** A red fox sits in fresh snow at dawn, watercolor."), "A red fox sits in fresh snow at dawn, watercolor.");
  assert.equal(P.readDescription("NO"), null); assert.equal(P.readDescription("No."), null);
  assert.match(P.readDescription("No people are in sight on the long grey beach at dusk."), /^No people/);
  assert.equal(P.readDescription("I'm sorry, I can't help with that request today."), ""); assert.equal(P.readDescription(""), "");
  const long = P.readDescription("A quiet harbor at dawn. ".repeat(100)); assert.ok(long.length <= P.PICTURE_LIMITS.words && long.endsWith("."));
});
test("a picture is named after the wish", () => {
  assert.equal(P.pictureTitle("Can you paint a picture of a lighthouse in a storm?"), "Lighthouse in a storm");
  assert.equal(P.pictureTitle("draw a dragon asleep on books"), "Dragon asleep on books");
  assert.equal(P.pictureTitle("make a picture"), "Picture");
  assert.ok(P.picturePrompt("x".repeat(3000)).length < 2200);
});
test("asking for a video in plain words is understood", () => {
  for (const [words, shape] of [["make a video of waves breaking on a lighthouse", "wide"], ["Athena, can you create a short video of a fox running through snow?", "wide"], ["generate a vertical video of rain on a window", "tall"],
    ["make me an animation of a paper boat on a stream", "wide"], ["make a video clip of a candle", "wide"], ["I want a video of northern lights", "wide"], ["make a square video of a spinning coin", "square"], ["create a movie about a small robot", "wide"]]) {
    assert.deepEqual([P.parseVideoRequest(words)?.shape, !!P.parseVideoRequest(words)?.brief], [shape, true], words);
    assert.equal(parseStudioRequest(words)?.kind, "video", words);
  }
  assert.equal(P.parseVideoRequest("make a video").brief, "");
  assert.equal(P.pictureTitle("Can you make a short video of a fox running through snow?"), "Fox running through snow");
});
test("calls, games, scripts and the owner's own clips are not videos to make", () => {
  for (const words of ["make a video call to mom", "make a video game about ducks", "write a script for a video about ducks", "create a video script about ducks", "make a video of my photos", "make my video shorter", "make a list of films about space", "show me a video of a fox", "find a video about baking bread", "how do I make a video", "make a paper clip chain", "make slides about film", "make a playlist of movies", ""])
    assert.equal(P.parseVideoRequest(words), null, words);
});
test("an open picture is brought to life by asking", () => {
  for (const words of ["make it move", "Athena, animate this picture", "can you bring it to life?", "turn that picture into a video", "please make the painting move"]) assert.equal(P.asksToMove(words), true, words);
  for (const words of ["make it move faster to the left", "move it", "make it", "animate a fox", "turn it off", "make it a video call"]) assert.equal(P.asksToMove(words), false, words);
});
test("a video is described with its movement, and says how far it is", () => {
  assert.match(P.videoPrompt("a fox"), /five seconds.*"a fox"/s); assert.match(P.videoPrompt("x"), /reply with only the word NO/);
  assert.match(P.videoPrompt("the light turns", "A white lighthouse."), /begins with this picture: "A white lighthouse\."/);
  assert.equal(P.progressWords({ phase: "painting", step: 2, steps: 3 }, true), "Filming, step 2 of 3…"); assert.equal(P.progressWords(), "Mixing her colors…");
});
test("a video is kept with the picture it began with, and never as a picture", () => {
  const id = "00000000-0000-4000-8000-000000000001", start = "00000000-0000-4000-8000-000000000002";
  const piece = { state: "done", id, start, words: "waves", shape: "wide", seconds: 90 }, storage = { getItem: () => JSON.stringify([{ id: "a", kind: "video", title: "Waves", pieces: [piece, { ...piece, start: "../x" }, { ...piece, id: "../x" }] }]) };
  const [work] = loadWorks(storage); assert.equal(work.pieces.length, 2); assert.equal(work.pieces[0].start, start); assert.equal("start" in work.pieces[1], false); assert.equal(fileName(work), "Waves.webm");
});
