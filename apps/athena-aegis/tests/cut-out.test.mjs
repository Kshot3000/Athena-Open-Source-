// CUT-OUT-1: the words that start it, the sums on a mask, and what may be loaded.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { boxOf, createFinder, cutName, share, together } from "../ui/cut-out.mjs";
import { cutAnswer, parseCutRequest } from "../ui/cut-source.mjs";
import { photoFile } from "../ui/photo-ask.mjs";

const read = name => readFileSync(new URL(`../ui/${name}`, import.meta.url), "utf8");

test("the plain words that ask for it, and what goes behind", () => {
  const asks = { none: ["Remove the background from my photo", "can you cut out the background of this picture?", "take the background out of a photo", "background remover", "Athena, get rid of the background in this image please", "cut the dog out of this photo", "cut out my daughter from this picture", "how do I make a picture transparent", "make the background of my photo transparent", "remove a photo background", "make a sticker from my photo", "cut something out of a photo"],
    white: ["put my photo on a white background", "make the background of this picture white", "change the background of my photo to white"], blur: ["blur the background of my photo", "Could you blur out the background in this picture?", "make the background of my selfie blurry"], gray: ["make the background of my photo black and white", "turn the background in this picture gray"] };
  for (const [behind, all] of Object.entries(asks)) for (const ask of all) assert.deepEqual(parseCutRequest(ask), { behind }, ask);
  for (const ask of ["quita el fondo de mi foto", "enlève le fond de ma photo", "entferne den Hintergrund von meinem Foto", "togli lo sfondo dalla mia foto", "remova o fundo da minha foto"]) assert.deepEqual(parseCutRequest(ask), { behind: "none" }, ask);
});
test("other things that are cut, removed or in the background stay where they were", () => {
  const others = ["cut out sugar", "cut the grass", "remove the background noise", "what is in the background of this photo?", "remove the background", "blur the background", "take a photo", "remove photos from my phone", "delete my photos", "cut out the last paragraph", "describe the picture", "how does background removal work", "run a job in the background", "do a background check", "make a picture of a dog", "crop my photo", "turn my photo", "remove the page from my pdf", "make my photo into a pdf", "cut the text out of this picture", "make me a picture with a white background"];
  for (const ask of others) assert.equal(parseCutRequest(ask), null, ask);
});
test("with a photo in the chat, the short forms are about it", () => {
  for (const [ask, behind] of [["remove the background", "none"], ["cut out the dog", "none"], ["cut him out", "none"], ["blur the background", "blur"], ["put it on a white background", "white"], ["make the background gray", "gray"]]) { assert.equal(parseCutRequest(ask), null); assert.deepEqual(parseCutRequest(ask, { photo: true }), { behind }, ask); }
  for (const ask of ["what is this?", "what's in the background?", "cut to the chase", "read the text"]) assert.equal(parseCutRequest(ask, { photo: true }), null, ask);
  assert.notEqual(cutAnswer(true), cutAnswer(false));
  const file = photoFile({ name: "Trip: day/2.png", url: "data:image/jpeg;base64,/9j/4A==" }); assert.deepEqual([file.name, file.type, file.size], ["Trip day 2.jpg", "image/jpeg", 4]);
});
test("taps add up, doubt becomes an edge, and the box fits what is kept", () => {
  assert.equal(together([]), null);
  const one = new Uint8Array(100), two = new Uint8Array(100); one[34] = 255; one[35] = 60; two[56] = 230;
  const all = together([one, two]); assert.deepEqual([all[34], all[35], all[56], all[0]], [255, 0, 255, 0]);
  assert.equal(one[56], 0, "a tap can be taken back"); assert.equal(share(one), .01);
  assert.deepEqual(boxOf(all, 10, 10, 0), { x: .4, y: .3, width: 7 / 10 - .4, height: 6 / 10 - .3 });
  assert.equal(boxOf(new Uint8Array(100), 10, 10), null);
  const edge = boxOf(new Uint8Array(100).fill(255), 10, 10); assert.deepEqual(edge, { x: 0, y: 0, width: 1, height: 1 }, "never past the photo");
});
test("the file name is one the save window takes", () => {
  assert.equal(cutName("Rex at the lake.jpeg"), "Rex at the lake cut out.png"); assert.equal(cutName("a:b\\c?.png"), "a b c cut out.png"); assert.equal(cutName(""), "Cut out.png"); assert.equal(cutName(".jpg"), "Cut out.png"); assert.ok(cutName("x".repeat(300)).length < 100);
});
test("answers find their tap, and closing lets go of all of them", async () => {
  const sent = []; let worker; const finder = createFinder(() => worker = { postMessage: message => sent.push(message), terminate() { this.gone = true; } });
  const looked = finder.look("photo"), found = finder.find(.2, .4); assert.deepEqual(sent.map(({ photo, tap }) => photo ?? tap), ["photo", { x: .2, y: .4 }]);
  worker.onmessage({ data: { id: 2, mask: "m" } }); worker.onmessage({ data: { id: 1, ready: true } }); assert.equal((await found).mask, "m"); assert.equal((await looked).ready, true);
  const open = finder.find(0, 0); finder.end(); await assert.rejects(open, /closed/); assert.equal(worker.gone, true);
});
test("the model is the pinned one, with its licence, and the worker has no way out", () => {
  const folder = new URL("../ui/vendor/cutout/", import.meta.url), { files } = JSON.parse(readFileSync(new URL("manifest.json", folder), "utf8"));
  assert.deepEqual(readdirSync(folder).sort(), [...Object.keys(files), "manifest.json"].sort());
  for (const [name, sum] of Object.entries(files)) assert.equal(createHash("sha256").update(readFileSync(new URL(name, folder))).digest("hex"), sum, name);
  assert.match(readFileSync(new URL("LICENSE", folder), "utf8"), /Apache License\s+Version 2\.0/); assert.match(readFileSync(new URL("../../../THIRD_PARTY_NOTICES.md", import.meta.url), "utf8"), /MagicTouch/);
  const worker = read("cut-worker.mjs"); assert.ok(worker.indexOf("has no network access") < worker.indexOf("import(")); for (const way of ["XMLHttpRequest", "WebSocket", "EventSource", "WebTransport"]) assert.ok(worker.includes(`"${way}"`));
  for (const name of ["cut-out.mjs", "cut-source.mjs", "cut-worker.mjs"]) assert.doesNotMatch(read(name), /https?:|localStorage/, name);
  assert.match(read("app.js"), /closedToChild[\s\S]{0,1600}parseCutRequest/, "Photos is closed in a child's profile, and so is this");
});
