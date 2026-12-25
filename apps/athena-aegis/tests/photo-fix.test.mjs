// PHOTO-FIX-1: the words that start it, the sums of a crop, and what a file is called.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fixAnswer, parseFixRequest } from "../ui/fix-source.mjs";
import { WHOLE, filterOf, fixedName, freshLook, growth, mirroredLook, pictureOf, pulled, shapeRatio, shapedBox, sizeOf, turnedLook, weight } from "../ui/photo-fix.mjs";
import { keepWhole, wholePhoto } from "../ui/photo-ask.mjs";

const near = (got, want, words) => { for (const key of Object.keys(want)) assert.ok(Math.abs(got[key] - want[key]) < 1e-9, `${words ?? ""} ${key}: ${got[key]} is not ${want[key]}`); };

test("plain words for a photo, and what they ask for", () => {
  for (const [ask, want] of [
    ["Crop this picture", { crop: true }], ["can you crop my photo to a square?", { crop: true, shape: "1:1" }], ["crop my photo to 16:9", { crop: true, shape: "16:9" }], ["crop the picture to 4x6", { crop: true, shape: "3:2" }], ["make my picture 5 by 7", { crop: true, shape: "7:5" }], ["photo editor", { crop: true }],
    ["rotate this photo", { turn: 1 }], ["rotate my photo to the left", { turn: 3 }], ["rotate my picture 90 degrees counterclockwise", { turn: 3 }], ["turn my photo upside down", { turn: 2 }], ["my photo is sideways", { turn: 1 }], ["mirror my selfie", { mirror: true }], ["flip the picture vertically", { turn: 2, mirror: true }], ["straighten my photo", { lean: true }],
    ["make this picture smaller", { under: 1e6 }], ["shrink my photo for email", { under: 1e6 }], ["compress my photo to under 2 mb", { under: 2e6 }], ["make my picture less than 500 kb", { under: 5e5 }], ["resize this photo to 800 pixels wide", { size: { wide: 800 } }], ["resize my picture to 1,200 px", { size: { long: 1200 } }], ["resize my photo to 800x600", { crop: true, shape: "4:3", size: { long: 800 } }],
    ["Turn this photo black and white please", { gray: true }], ["make this picture a little brighter", { light: 25 }], ["my picture came out too dark", { light: 25 }], ["convert my photo to png", { type: "png" }], ["convert a webp to jpg", { type: "jpg" }], ["png to jpg", { type: "jpg" }], ["convert this heic to jpg", { heic: true }],
    ["recorta la foto", { crop: true }], ["mets ma photo en noir et blanc", { gray: true }], ["dreh mein Bild", { turn: 1 }], ["riduci la foto", { under: 1e6 }], ["clareie a foto", { light: 25 }],
  ]) assert.deepEqual(parseFixRequest(ask), want, ask);
});
test("other things stay where they were", () => {
  for (const ask of ["turn my photo into a puzzle", "turn my photo into text", "turn my photos into a pdf", "make a picture of a sunset", "make a black and white picture of a cat", "turn on the picture frame", "take a photo", "crop rotation", "crop my hedge", "rotate my tires", "show me my photos", "how do I crop a photo in Word", "compress this pdf", "change my profile picture", "make a square", "what size is a 4x6 photo", "turn my photo into a cartoon", "brighten the living room", "crop it", "turn it around", "make it smaller", "remove the background from my photo"]) assert.equal(parseFixRequest(ask), null, ask);
});
test("with a photo in the chat, the short forms are about it", () => {
  for (const [ask, want] of [["crop it", { crop: true }], ["crop this to a square", { crop: true, shape: "1:1" }], ["rotate it to the left", { turn: 3 }], ["it's upside down", { turn: 2 }], ["make it black and white", { gray: true }], ["make it a bit brighter", { light: 25 }], ["save it as a png", { type: "png" }]]) assert.deepEqual(parseFixRequest(ask, { photo: true }), want, ask);
  for (const ask of ["what is this?", "read it to me", "turn it into a poem", "is it too late?"]) assert.equal(parseFixRequest(ask, { photo: true }), null, ask);
  assert.notEqual(fixAnswer({}, true), fixAnswer({}, false)); assert.match(fixAnswer({ heic: true }, true), /can't open HEIC/);
});
test("a pull moves the held sides, never past the photo", () => {
  const box = { x: .2, y: .2, w: .4, h: .4 };
  near(pulled(box, { x: 0, y: 0 }, .9, -.9, null, 3, 2), { x: .6, y: 0, w: .4, h: .4 }); near(pulled(box, { x: 1, y: 0 }, .1, .3, null, 3, 2), { x: .2, y: .2, w: .5, h: .4 });
  near(pulled(box, { x: -1, y: -1 }, -.9, .1, null, 3, 2), { x: 0, y: .3, w: .6, h: .3 }); assert.ok(pulled(box, { x: 1, y: 1 }, -2, -2, null, 3, 2).w > 0);
  // A square stays square in pixels, whichever side is pulled and however far.
  for (const hold of [{ x: 1, y: 1 }, { x: -1, y: 1 }, { x: 1, y: 0 }, { x: 0, y: -1 }]) for (const by of [-2, -.1, .07, 2]) {
    const got = pulled(shapedBox(box, "1:1", 3000, 2000), hold, by, by, 1, 3000, 2000), words = JSON.stringify([hold, by, got]);
    assert.ok(Math.abs(got.w * 3000 - got.h * 2000) < 1e-6, words); assert.ok(got.w > 0 && got.x >= -1e-9 && got.y >= -1e-9 && got.x + got.w <= 1 + 1e-9 && got.y + got.h <= 1 + 1e-9, words);
  }
});
test("a shape is as large as it can be and stands up with the photo", () => {
  near(shapedBox(WHOLE, "1:1", 3000, 2000), { x: 1 / 6, y: 0, w: 2 / 3, h: 1 }); assert.equal(shapeRatio("4:3", 3000, 2000), 4 / 3); assert.equal(shapeRatio("4:3", 2000, 3000), 3 / 4); assert.equal(shapeRatio("free", 1, 1), null);
  assert.deepEqual(sizeOf(3000, 2000, { ...freshLook(), box: shapedBox(WHOLE, "16:9", 3000, 2000) }), [3000, 1688]);
});
test("turning and mirroring take the box along", () => {
  let look = { ...freshLook(), lean: 4, box: { x: .1, y: .2, w: .3, h: .4 } };
  near(turnedLook(look).box, { x: .4, y: .1, w: .4, h: .3 }); near(mirroredLook(look).box, { x: .6, y: .2, w: .3, h: .4 }); assert.equal(mirroredLook(look).lean, -4);
  assert.equal(turnedLook(mirroredLook(look)).turn, 3, "what is seen turns to the right, also in a mirror");
  const four = [1, 2, 3, 4].reduce(turnedLook, look); assert.equal(four.turn, 0); near(four.box, look.box);
  assert.deepEqual(sizeOf(3000, 2000, turnedLook(freshLook())), [2000, 3000]);
});
test("the picture never gets more pixels than the photo has", () => {
  assert.deepEqual(sizeOf(3000, 2000, freshLook(), { long: 800 }), [800, 533]); assert.deepEqual(sizeOf(3000, 2000, freshLook(), { high: 500 }), [750, 500]); assert.deepEqual(sizeOf(300, 200, freshLook(), { wide: 800 }), [300, 200]);
  const [w, h] = sizeOf(8000, 6000, freshLook(), {}, 12e6); assert.ok(w * h <= 12.01e6 && Math.abs(w / h - 4 / 3) < .001);
  assert.equal(growth(0, 3, 2), 1); assert.ok(growth(10, 3, 2) > 1.2); assert.equal(growth(10, 3, 2), growth(-10, 3, 2)); assert.ok(sizeOf(3000, 2000, { ...freshLook(), lean: 10 })[0] < 3000);
});
test("a picture that must fit loses quality first and size after", async () => {
  const made = [], document = { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (own, key) => own[key] ?? (() => {}), set: (own, key, value) => (own[key] = value, true) }), toBlob(done, type, quality) { made.push([this.width, quality]); done(new Blob([new Uint8Array(Math.round(this.width * this.height * quality))], { type })); } }) };
  const got = await pictureOf({ width: 1000, height: 1000 }, freshLook(), { under: 5e5 }, document); assert.ok(got.bytes.length <= 5e5); assert.deepEqual(made.map(([, quality]) => quality).slice(0, 4), [.9, .8, .68, .9]); assert.equal(got.width, 800);
  assert.equal((await pictureOf({ width: 100, height: 50 }, freshLook(), {}, document)).width, 100);
  await assert.rejects(pictureOf({ width: 100, height: 50 }, freshLook(), {}, { createElement: () => ({ ...document.createElement(), toBlob: done => done(null) }) }));
});
test("names, weights and filters", () => {
  assert.equal(fixedName("Rex at the lake.jpeg", "jpg"), "Rex at the lake edited.jpg"); assert.equal(fixedName("a:b\\c?.png", "png"), "a b c edited.png"); assert.equal(fixedName("", "jpg"), "Photo edited.jpg"); assert.ok(fixedName("x".repeat(300), "jpg").length < 100);
  assert.equal(weight(340_400), "340 KB"); assert.equal(weight(2_140_000), "2.1 MB"); assert.equal(filterOf(freshLook()), "none"); assert.equal(filterOf({ light: 25, gray: true }), "brightness(1.25) grayscale(1)");
});
test("a crop is made of the chosen file, not of the chat's small picture", () => {
  const photo = { name: "Beach.png", url: "data:image/jpeg;base64,/9j/4A==" }, file = { name: "Beach.png" };
  assert.equal(wholePhoto(photo).type, "image/jpeg"); assert.equal(wholePhoto(keepWhole(photo, file)), file); assert.equal("file" in photo, false, "nothing more is kept with the chat");
});
test("the save window knows both kinds, and a child's profile has none of it", () => {
  const rust = readFileSync(new URL("../src-tauri/src/made_file.rs", import.meta.url), "utf8"); for (const type of ["jpg", "png"]) assert.match(rust, new RegExp(`\\("${type}", `));
  assert.match(readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"), /closedToChild[\s\S]{0,1700}parseFixRequest/);
});
