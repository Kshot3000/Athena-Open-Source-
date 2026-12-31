// PHOTO-FIX-1: the words that start it, the sums of a crop, and what a file is called.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fixAnswer, parseFixRequest } from "../ui/fix-source.mjs";
import { WHOLE, filterOf, fixedName, freshLook, growth, mirroredLook, pictureOf, pulled, sameLook, shapeRatio, shapedBox, sizeOf, turnedLook, unusedName, weight } from "../ui/photo-fix.mjs";
import { allWords } from "../ui/photo-fix-view.mjs";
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

test("PHOTO-MANY-1: many photos, and why they must be smaller", () => {
  for (const [ask, want] of [
    ["make a photo smaller for email", { under: 1e6 }], ["my picture is too large to send", { under: 1e6 }], ["make my photos smaller so I can email them", { under: 1e6, many: true }], ["make 10 photos smaller at once", { under: 1e6, many: true }], ["shrink all of my pictures for the website", { under: 1e6, many: true }], ["my photos are too big to email", { under: 1e6, many: true }],
    ["batch resize photos", { under: 1e6, many: true }], ["bulk resize images to 1280 px", { size: { long: 1280 }, many: true }], ["resize these 12 photos to 800 pixels wide", { size: { wide: 800 }, many: true }], ["convert all my pngs to jpg", { type: "jpg", many: true }], ["turn all my photos black and white", { gray: true, many: true }], ["edit my photos", { crop: true, many: true }], ["crop one of my photos", { crop: true }],
    ["remove the location and date from my photos", { clean: true, many: true }], ["strip gps data from a photo before I post it", { clean: true }], ["delete the exif data from this picture", { clean: true }], ["fix my photo", { crop: true }],
    ["réduis mes photos", { under: 1e6, many: true }], ["mach meine Fotos kleiner", { under: 1e6, many: true }], ["reduce todas mis fotos", { under: 1e6, many: true }], ["riduci le foto", { under: 1e6, many: true }], ["reduza minhas fotos", { under: 1e6, many: true }], ["riduci la foto", { under: 1e6 }],
  ]) assert.deepEqual(parseFixRequest(ask), want, ask);
  for (const ask of ["make some pictures of cats", "make 5 pictures of a sunset", "make a collage of 10 photos", "delete my photos", "all my photos are gone", "restore my photos", "get my photos from my phone", "make the picture bigger", "fix my picture frame", "enlarge the map", "find the place in my photo", "remove the date from my calendar", "what is the location of this photo"]) assert.equal(parseFixRequest(ask), null, ask);
  assert.match(fixAnswer({ under: 1, many: true }, false), /Save all/);
});
test("PHOTO-MANY-1: a passport picture is cut from the owner's photo and always stands up", () => {
  const shape = (ask, region) => { const { shape, passport, crop } = parseFixRequest(ask, { region }) ?? {}; return crop && [shape, passport]; };
  for (const ask of ["make a passport photo", "I need a passport photo", "crop my photo to passport size", "make a photo for my passport", "make an id photo from my picture", "visa photo"]) assert.deepEqual(shape(ask, "en-US"), ["1:1", "2 × 2 in"], ask);
  assert.deepEqual(shape("make a passport photo", "de-DE"), ["35:45", "35 × 45 mm"]); assert.deepEqual(shape("make a passport photo", "en-CA"), ["5:7", "50 × 70 mm"]); assert.deepEqual(shape("make a passport photo"), ["35:45", "35 × 45 mm"]);
  for (const ask of ["renew my passport", "what size is a passport photo", "make me a picture of a passport", "make a passport photo checklist"]) assert.equal(parseFixRequest(ask), null, ask);
  assert.equal(shapeRatio("35:45", 3000, 2000), 35 / 45, "also from a photo that lies down"); assert.deepEqual(sizeOf(3000, 2000, { ...freshLook(), box: shapedBox(WHOLE, "35:45", 3000, 2000) }), [1556, 2000]);
});
test("PHOTO-MANY-1: what she can't do to a photo is said, not promised", () => {
  for (const ask of ["sharpen my photo", "make my photo bigger", "enlarge this photo", "my picture is blurry", "remove red eyes from my photo", "make this picture hd", "sharpen my photos"]) { const wish = parseFixRequest(ask); assert.deepEqual(wish, { cannot: true }, ask); assert.match(fixAnswer(wish, true), /^I can't sharpen/); }
});
test("PHOTO-MANY-1: the same change for a photo of another shape and turn", () => {
  const flat = { width: 3000, height: 2000 }, tall = { width: 2000, height: 3000 }, square = { ...freshLook(), shape: "1:1", box: shapedBox(WHOLE, "1:1", 3000, 2000) };
  near(sameLook(square, 0, flat, 0, tall).box, shapedBox(WHOLE, "1:1", 2000, 3000)); near(sameLook({ ...square, box: { x: 0, y: 0, w: 1 / 3, h: .5 } }, 0, flat, 0, { width: 1500, height: 1000 }).box, { x: 0, y: 0, w: 1 / 3, h: .5 }, "the same sides, the same cut");
  const turned = turnedLook({ ...freshLook(1), light: 20, gray: true }); assert.equal(turned.turn, 2);
  const other = sameLook(turned, 1, flat, 3, flat); assert.deepEqual([other.turn, other.light, other.gray], [0, 20, true], "one turn more than it had");
  assert.deepEqual(sameLook({ ...freshLook(), box: { x: .1, y: .1, w: .5, h: .5 } }, 0, flat, 0, tall).box, { x: .1, y: .1, w: .5, h: .5 }, "a free cut takes the same shares");
});
test("PHOTO-MANY-1: no name twice, and an honest count", () => {
  const used = new Set(); assert.deepEqual(["a edited.jpg", "A edited.jpg", "a edited.jpg", "b.png"].map(name => unusedName(name, used)), ["a edited.jpg", "A edited 2.jpg", "a edited 3.jpg", "b.png"]);
  const words = more => allWords({ saved: 12, count: 12, where: "Holiday", before: 48e6, after: 9.3e6, ...more });
  assert.equal(words(), "All 12 photos saved in Holiday: 9.3 MB instead of 48.0 MB. Your own photos are unchanged."); assert.equal(words({ after: 60e6 }), "All 12 photos saved in Holiday. Your own photos are unchanged.");
  assert.equal(words({ saved: 11, missed: ["x.webp"] }), "11 of 12 photos saved in Holiday. Not opened: x.webp"); assert.match(words({ saved: 3, stopped: true }), /^3 of 12 .* You stopped the rest\.$/); assert.match(words({ saved: 3, broken: "The rest could not be saved there." }), /^3 of 12 .* could not be saved there\.$/);
  assert.equal(allWords({ saved: 0, count: 2, where: "x", missed: ["a", "b"] }), "None of these photos could be opened.");
});
test("PHOTO-MANY-1: the page can only add new files to the folder the owner picked", () => {
  const rust = readFileSync(new URL("../src-tauri/src/made_file.rs", import.meta.url), "utf8"), list = readFileSync(new URL("../src-tauri/src/lib.rs", import.meta.url), "utf8");
  assert.match(rust, /create_new\(true\)/); assert.match(rust, /blocking_pick_folder/); for (const command of ["made_folder", "made_folder_add"]) assert.match(list, new RegExp(`made_file::${command},`));
});
