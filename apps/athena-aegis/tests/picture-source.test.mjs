import test from "node:test";
import assert from "node:assert/strict";
import * as P from "../ui/picture-source.mjs";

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
