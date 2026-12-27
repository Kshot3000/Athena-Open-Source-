// HIDE-FACES-1: the words that start it, the sums on places, and what may be loaded.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { averaged, boxBetween, hiddenName, joinFaces, placeAt, spotAt, tell, tilesOf, unsaid } from "../ui/face-hide.mjs";
import { faceAnswer, parseFaceRequest } from "../ui/face-source.mjs";

const read = name => readFileSync(new URL(`../ui/${name}`, import.meta.url), "utf8"), near = (a, b, words) => assert.ok(Math.abs(a - b) < 1e-9, `${words ?? ""} ${a} is not ${b}`);

test("the plain words that ask for it, and how they want it", () => {
  const asks = {
    blur: ["Blur the faces in my photo", "can you blur out the faces in this picture?", "blur faces", "hide the kids' faces in a photo", "hide my daughter's face in this picture please", "cover everyone's faces in the photo", "blur everyone except me in this picture", "blur the other people in my photo", "make the faces in my photo unrecognizable", "Athena, censor all the faces in this image before I post it", "how do I blur a face in a photo", "anonymize my photo", "blur my little sister's face in a photo", "blur faces in a photo so nobody can recognize them", "face blur", "black out the face in this screenshot"],
    squares: ["pixelate the faces in my photo", "pixelate faces", "cover the faces in my picture with squares"],
    smiley: ["put a smiley over my son's face in this picture", "put emojis on the faces in my photo", "cover the faces in my photo with emojis", "put a smiley face over everyone else in this photo", "hide the faces in my picture with smileys"],
  };
  for (const [how, all] of Object.entries(asks)) for (const ask of all) assert.deepEqual(parseFaceRequest(ask), { how }, ask);
  for (const ask of ["blur the license plate in my photo", "hide my address in this picture", "blur out the phone number on this screenshot", "black out the names in this picture", "blur something in a photo"]) assert.deepEqual(parseFaceRequest(ask), { how: "blur", draw: true }, ask);
  for (const ask of ["difumina las caras en mi foto", "floute les visages sur ma photo", "mach die Gesichter auf meinem Foto unkenntlich", "die Gesichter auf dem Foto unkenntlich machen", "sfoca i volti nella mia foto", "desfoque os rostos na minha foto"]) assert.deepEqual(parseFaceRequest(ask), { how: "blur" }, ask);
  assert.deepEqual(parseFaceRequest("verpixle die Gesichter auf meinem Foto") ?? parseFaceRequest("verpixele die Gesichter auf meinem Foto"), { how: "squares" });
});
test("other faces, hiding and blurring stay where they were", () => {
  for (const ask of ["cover your face when you sneeze", "wash my face", "hide the faces", "blur the background of my photo", "how do I hide my face from cameras", "make a face", "hide my name", "whose face is in this photo", "who is in this picture", "describe the faces in my photo", "hide my photos", "cover the pot", "draw a smiley face", "put a smiley at the end", "why is my photo blurry", "hide the window", "make a picture of a face", "is face paint safe for kids", "hide my chats", "blur"]) assert.equal(parseFaceRequest(ask), null, ask);
});
test("with a photo in the chat, the short forms are about it", () => {
  for (const [ask, want] of [["hide the faces", { how: "blur" }], ["hide her face", { how: "blur" }], ["put a smiley on his face", { how: "smiley" }], ["pixelate everyone", { how: "squares" }], ["blur him", { how: "blur" }], ["blur the license plate", { how: "blur", draw: true }], ["blur my name", { how: "blur", draw: true }]]) { assert.equal(parseFaceRequest(ask), null, ask); assert.deepEqual(parseFaceRequest(ask, { photo: true }), want, ask); }
  for (const ask of ["hide my name", "blur the background", "what is this?", "who is this?", "hide this chat"]) assert.equal(parseFaceRequest(ask, { photo: true }), null, ask);
  assert.equal(new Set([faceAnswer({}, true), faceAnswer({}, false), faceAnswer({ draw: true }, true), faceAnswer({ draw: true }, false)]).size, 4);
});
test("the parts cover the whole photo and overlap", () => {
  for (const [W, H] of [[2560, 1707], [1200, 2560], [640, 480], [90, 60]]) {
    const tiles = tilesOf(W, H); assert.deepEqual(tiles[0], { part: 1, x: 0, y: 0, w: W, h: H });
    for (const part of new Set(tiles.map(tile => tile.part))) { const own = tiles.filter(tile => tile.part === part); near(Math.max(...own.map(({ x, w }) => x + w)), W); near(Math.max(...own.map(({ y, h }) => y + h)), H); const xs = [...new Set(own.map(({ x }) => x))]; for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] < own[0].w * .7, "a face at an edge is whole in the next part"); }
    assert.ok(tiles.length < 110, `${tiles.length}`);
  }
  assert.equal(tilesOf(200, 100).length, 1, "a tiny photo is looked at once");
});
test("one face found in several parts is one place, and a face cut by an edge is left to the other part", () => {
  const whole = { part: 1, x: 0, y: 0, w: 1000, h: 800 }, half = { part: 2, x: 0, y: 0, w: 500, h: 500 }, small = { part: 5, x: 200, y: 200, w: 200, h: 200 };
  const faces = joinFaces([{ tile: whole, sure: .8, x: 100, y: 100, w: 100, h: 100 }, { tile: half, sure: .9, x: 104, y: 98, w: 98, h: 100 }, { tile: half, sure: .9, x: 440, y: 300, w: 59, h: 90 }, { tile: small, sure: .55, x: 260, y: 260, w: 30, h: 30 }, { tile: whole, sure: .7, x: 900, y: 500, w: 100, h: 100 }], 1000, 800);
  assert.equal(faces.length, 2); const [face] = faces; assert.ok(face.round && face.hidden); near(face.x + face.w / 2, .153, "the surer one"); assert.ok(face.w * 1000 > 130 && face.h * 800 > 155, "the whole head, not only brow to chin");
  assert.ok(face.y * 800 < 80 && (face.y + face.h) * 800 > 210);
});
test("a tap finds the smallest place, or hides a spot; a drag draws a box", () => {
  const big = { x: .1, y: .1, w: .5, h: .5, round: true, hidden: true }, small = { x: .3, y: .3, w: .1, h: .1, round: true, hidden: false };
  assert.equal(placeAt([big, small], .35, .35), 1); assert.equal(placeAt([big, small], .15, .15), 0); assert.equal(placeAt([big, small], .9, .9), -1); assert.equal(placeAt([small], .41, .35), -1); assert.equal(placeAt([small], .41, .35, [.02, .02]), 0, "a finger may miss a little");
  const spot = spotAt([small], .8, .8, 1000, 500); near(spot.w, .1); near(spot.x + spot.w / 2, .8); near(spot.y + spot.h / 2, .8); assert.ok(spot.own && spot.hidden); assert.ok(spotAt([], .5, .5, 1000, 500).w * 1000 >= 70);
  const box = boxBetween(.6, .5, .4, 1.4, 1000, 500); for (const [side, want] of Object.entries({ x: .4, y: .5, w: .2, h: .5 })) near(box[side], want, side); assert.equal(box.round, false); assert.equal(boxBetween(.5, .5, .501, .9, 1000, 500), null);
});
test("a face becomes a few averages, and of writing in a box only one colour is left", () => {
  const picture = paint => { const data = new Uint8ClampedArray(32 * 16 * 4); for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) data.set([...paint(x, y), 255], (y * 32 + x) * 4); return data; };
  const stripes = averaged(picture((x, y) => x < 16 ? [200, 0, 0] : (x + y) % 2 ? [255, 255, 255] : [0, 0, 0]), 4, 2, 8); assert.equal(stripes.length, 4 * 2 * 4); assert.deepEqual([...stripes.slice(0, 4)], [200, 0, 0, 255]); assert.ok(Math.abs(stripes[12] - 127.5) <= 1, "fine detail is gone");
  // The same letters elsewhere in the box give the same squares, so nothing can be read back.
  const ink = from => unsaid(picture((x, y) => x >= from && x < from + 6 && y > 3 && y < 12 ? [0, 0, 0] : [255, 255, 255]), 12, 6); assert.deepEqual(ink(2), ink(20)); assert.ok(new Set(ink(2).filter((_, i) => i % 4 === 0)).size > 5, "it still looks hidden, not painted out");
  const clear = averaged(new Uint8ClampedArray(8 * 8 * 4), 1, 1, 8); assert.deepEqual([...clear], [0, 0, 0, 0], "a clear place stays clear");
});
test("what the page says fits what is there, and the name is one the save window takes", () => {
  const place = hidden => ({ hidden }); assert.match(tell([]), /^She finds no face/); assert.match(tell([place(true)]), /^One face is hidden.*none was missed/); assert.match(tell([place(true), place(true), place(false)]), /^2 faces are hidden/); assert.match(tell([place(true), { hidden: true, own: true }]), /^2 places are hidden.*no face was missed/); assert.match(tell([{ hidden: true, own: true }]), /^One place/); assert.match(tell([place(false)]), /^Nothing is hidden/);
  assert.equal(hiddenName("Kids: day/2.jpeg", "jpg"), "Kids day 2 hidden.jpg"); assert.equal(hiddenName("", "png"), "Photo hidden.png"); assert.ok(hiddenName("x".repeat(300), "jpg").length < 100);
});
test("the model is the pinned one, with its licence, and the worker has no way out", () => {
  const folder = new URL("../ui/vendor/faces/", import.meta.url), { files } = JSON.parse(readFileSync(new URL("manifest.json", folder), "utf8"));
  assert.deepEqual(readdirSync(folder).sort(), [...Object.keys(files), "manifest.json"].sort()); assert.equal(files["blaze_face_full_range.tflite"], "3698b18f063835bc609069ef052228fbe86d9c9a6dc8dcb7c7c2d69aed2b181b");
  for (const [name, sum] of Object.entries(files)) assert.equal(createHash("sha256").update(readFileSync(new URL(name, folder))).digest("hex"), sum, name);
  assert.match(readFileSync(new URL("LICENSE", folder), "utf8"), /Apache License\s+Version 2\.0/); assert.match(readFileSync(new URL("../../../THIRD_PARTY_NOTICES.md", import.meta.url), "utf8"), /BlazeFace/);
  const worker = read("face-worker.mjs"); assert.ok(worker.indexOf("has no network access") < worker.indexOf("import(")); for (const way of ["XMLHttpRequest", "WebSocket", "EventSource", "WebTransport"]) assert.ok(worker.includes(`"${way}"`));
  for (const name of ["face-hide.mjs", "face-source.mjs", "face-view.mjs", "face-worker.mjs"]) assert.doesNotMatch(read(name), /https?:|localStorage/, name);
  assert.match(read("app.js"), /function closedToChild[\s\S]{0,1800}parseFaceRequest/, "Photos is closed in a child's profile, and so is this");
});
