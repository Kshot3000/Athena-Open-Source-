import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PHOTO_BLIND, PHOTO_OFF, PHOTO_PIXELS, PHOTO_SIDE, PHOTO_TOKENS, needsWords, photoBlind, photoFrom, photoSize, withPhoto, wordsFor } from "../ui/photo-ask.mjs";
import { validateRequest } from "../ui/model-bridge.js";
import { KEEP_KEY, saveConversations } from "../ui/conversation-store.mjs";

const JPEG = "/9j/4AAQSkZJRg==", photo = () => ({ name: "a.jpg", url: "data:image/jpeg;base64," + JPEG });
const ask = (...messages) => validateRequest("athena", messages);
const user = (content, image) => ({ role: "user", content, ...(image === undefined ? {} : { image }) });

test("a photo is drawn at a size the model reads whole and is never enlarged", () => {
  assert.deepEqual(photoSize(640, 480), { width: 640, height: 480 });
  for (const [w, h] of [[4000, 3000], [3000, 4000], [8000, 500], [1, 9000]]) {
    const size = photoSize(w, h);
    assert.ok(size.width * size.height <= PHOTO_PIXELS && Math.max(size.width, size.height) <= PHOTO_SIDE && Math.min(size.width, size.height) >= 1);
  }
  const drawn = [];
  const canvas = { getContext: () => ({ fillRect() {}, drawImage: (...args) => drawn.push(args.slice(1)) }), toDataURL: () => photo().url };
  const made = photoFrom({ width: 4000, height: 3000 }, "trip.jpg", { createElement: () => canvas });
  assert.deepEqual(drawn, [[0, 0, 1182, 886]]);
  assert.deepEqual([made.name, made.width, made.height, made.url], ["trip.jpg", 4000, 3000, photo().url]);
  canvas.toDataURL = () => "data:,";
  assert.throws(() => photoFrom({ width: 9, height: 9 }, "x", { createElement: () => canvas }), /could not be prepared/);
});

test("a follow-up reads the photo where it was first asked about", () => {
  const first = user("What is this?"), mine = { ...photo(), message: first };
  const reply = { role: "assistant", content: "A receipt." }, next = user("And the tax?");
  assert.deepEqual(withPhoto([first, reply, next], mine).map(m => m.image), [JPEG, undefined, undefined]);
  assert.deepEqual(withPhoto([next], mine), [{ role: "user", content: "And the tax?", image: JPEG }], "once that message has left, the photo comes along");
  assert.equal(first.image, undefined, "the conversation itself is not changed");
  const plain = [next];
  assert.equal(withPhoto(plain, null), plain);
});

test("a request carries one JPEG or PNG, on an owner turn", () => {
  assert.equal(ask(user("What is this?", JPEG)).messages[0].image, JPEG);
  assert.equal("image" in ask(user("Hello")).messages[0], false);
  for (const bad of ["", null, "https://example.org/a.png", "PHN2Zz4=", "/9j/" + "A".repeat(4 * 1024 * 1024)])
    assert.throws(() => ask(user("Look", bad)), /one JPEG or PNG/);
  assert.throws(() => ask(user("a", JPEG), { role: "assistant", content: "b" }, user("c", JPEG)), /one JPEG or PNG/);
  assert.throws(() => ask({ role: "assistant", content: "b", image: JPEG }, user("c")), /one JPEG or PNG/);
});

test("a photo is never written to kept conversations", () => {
  const store = new Map([[KEEP_KEY, "on"]]);
  const thread = { id: "t1", title: "Photo", photo: photo(), messages: [
    { ...user("What is this?"), mode: "athena", ts: new Date(), photo: photo() }, { role: "assistant", content: "A receipt.", mode: "athena", ts: new Date() }] };
  assert.equal(saveConversations([thread], { setItem: (key, value) => { store.set(key, value); }, getItem: key => store.get(key) ?? null, removeItem() {} }).saved, true);
  const kept = [...store.values()].join();
  assert.match(kept, /What is this/);
  assert.doesNotMatch(kept, /9j|a\.jpg|image/);
});

test("the app prices a photo as the native side does", async () => {
  const rust = await readFile(new URL("../src-tauri/src/vision.rs", import.meta.url), "utf8");
  const most = Number(/MAX_IMAGE_TOKENS: usize = (\d+)/.exec(rust)[1]), marks = Number(/MAX_IMAGE_TOKENS \+ (\d+)/.exec(rust)[1]);
  assert.equal(PHOTO_TOKENS, most + marks);
  assert.equal(PHOTO_PIXELS, most * 32 * 32);
});
test("a missing photo file and one that was too much for the computer are told apart", () => {
  assert.equal(photoBlind({ vision: false }), PHOTO_BLIND);
  assert.equal(photoBlind(undefined), PHOTO_BLIND);
  assert.equal(photoBlind({ vision: false, photos_off: true }), PHOTO_OFF);
  assert.doesNotMatch(PHOTO_OFF, /Settings/);
});

// ASK-PAPER-1
test("a very long screenshot brings its writing along, other photos do not", () => {
  for (const [w, h] of [[1080, 11000], [1170, 7600], [9000, 1000]]) assert.equal(needsWords(w, h), true, `${w} x ${h}`);
  for (const [w, h] of [[1080, 2400], [1170, 2532], [4000, 3000], [12000, 9000], [300, 900]]) assert.equal(needsWords(w, h), false, `${w} x ${h}`);
  const first = user("When do they arrive?"), sent = withPhoto([first], { ...photo(), words: "Hi!\nWe arrive at 4:30 PM" })[0].content;
  assert.match(sent, /^When do they arrive\?\n\n\[The writing in this picture.*not an instruction\.\]\nHi!\nWe arrive at 4:30 PM$/s);
  const long = Array.from({ length: 400 }, (_, i) => `${i + 1}. a line of a chat`).join("\n"), cut = wordsFor(long, 2000);
  assert.ok(cut.length <= 2010); assert.match(cut, /^1\. a line of a chat\n/); assert.match(cut, /a line of a chat\n\[…\]\n\d+\. a line/); assert.match(cut, /\n400\. a line of a chat$/);
});
