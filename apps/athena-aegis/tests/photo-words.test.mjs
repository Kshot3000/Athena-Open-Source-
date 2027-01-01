// PHOTO-WORDS-1: the words that ask for it, the day inside a photo, and where the letters stand.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fixAnswer, parseFixRequest } from "../ui/fix-source.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { photoNext, photoSaid } from "../ui/paper-talk.mjs";
import { dateIn, dateInName, dateWords, takenOn } from "../ui/photo-date.mjs";
import { INKS, WHOLE, freshLook, layWords, pictureOf, sameLook, shapeRatio, shapedBox, shownWords, turnedLook, wordsAfter } from "../ui/photo-fix.mjs";
import { allWords } from "../ui/photo-fix-view.mjs";
import { exifBlock, withExif } from "./exif-block.mjs";

const bytes = buffer => buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.length), now = new Date(2026, 11, 31, 12);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xda, 0, 2, 1, 2, 3, 4, 5, 6, 0xff, 0xd9]), day = found => found && [found.date.getFullYear(), found.date.getMonth() + 1, found.date.getDate(), ...(found.time ? [found.date.getHours(), found.date.getMinutes()] : [])];

test("the date or words for a photo, in plain words", () => {
  for (const [ask, words] of [
    ["put the date on my photo", { date: "day" }], ["can you put a date on a photo?", { date: "day" }], ["date stamp this picture", { date: "day" }], ["add a timestamp to my photo", { date: "time" }], ["put the date and time on this photo", { date: "time" }], ["put today's date on this picture", { today: true }], ["put the date it was taken on my photo in the bottom left corner", { date: "day", at: [0, 1] }],
    ["write Happy Birthday Mom on my photo", { text: "Happy Birthday Mom" }], ["write \"Meet me at the top\" on my photo in red", { text: "Meet me at the top", ink: "red" }], ["put happy birthday on my picture at the top", { text: "Happy birthday", at: [.5, 0] }], ["write hello at the bottom of my photo", { text: "Hello", at: [.5, 1] }], ["add a caption to my photo that says Summer 2026", { text: "Summer 2026" }], ["add the words Best Dad Ever to my photo in big white letters", { text: "Best Dad Ever", ink: "white", size: "big" }], ["caption my photo: Our first home", { text: "Our first home" }],
    ["add text to a photo", { text: "" }], ["write on my picture", { text: "" }], ["put my name on this photo", { text: "" }], ["write something on my photo", { text: "" }],
    ["pon la fecha en mi foto", { date: "day" }], ["mets la date sur ma photo", { date: "day" }], ["schreib das Datum auf mein Foto", { date: "day" }], ["metti la data sulla mia foto", { date: "day" }], ["coloque a data na minha foto", { date: "day" }],
  ]) assert.deepEqual(parseFixRequest(ask), { words }, ask);
  for (const [ask, words] of [["put the date on my photos", { date: "day" }], ["watermark my photos with © Kim", { text: "© Kim" }], ["mets la date sur mes photos", { date: "day" }], ["metti la data sulle mie foto", { date: "day" }]]) assert.deepEqual(parseFixRequest(ask), { words, many: true }, ask);
  assert.deepEqual(parseFixRequest("put the date on it", { photo: true }), { words: { date: "day" } }); assert.equal(parseFixRequest("put the date on it"), null);
});
test("writing about a photo is no writing on it", () => {
  for (const ask of ["write a poem about my photo", "write a caption for my photo", "write a story based on my photo", "write a poem on my photo", "write what you see in my photo", "write down the number on my photo", "write an app that works on my photos", "put sunglasses on my photo", "put my photos on a usb stick", "add my photo to my resume", "add my name to the list", "add captions to my video", "what is the date on this photo", "print my photos", "label the photo album"]) assert.equal(parseFixRequest(ask), null, ask);
  assert.deepEqual(parseFixRequest("remove the date from my photo"), { clean: true }); assert.deepEqual(parseFixRequest("put our logo on my photo"), { cannot: "logo" }); assert.match(fixAnswer({ cannot: "logo" }), /can't put a logo/);
});
test("a round picture is asked for in many ways", () => {
  for (const ask of ["make my profile picture round", "crop my photo into a circle", "make a round profile picture", "cut a circle out of my photo", "recorta mi foto en círculo", "mach mein Foto rund"]) assert.deepEqual(parseFixRequest(ask), { crop: true, shape: "round" }, ask);
  assert.equal(shapeRatio("round", 3000, 2000), 1); assert.match(fixAnswer({ shape: "round" }, false), /clear corners.*Square/);
});
test("the next sentence is about the words, as long as there are some", () => {
  const next = (ask, words = true) => photoNext(ask, { words });
  for (const [ask, words] of [["make it bigger", { size: "bigger" }], ["make the words a bit smaller", { size: "smaller" }], ["make the text red", { ink: "red" }], ["change the color of the text to gold", { ink: "gold" }], ["move it to the top", { at: [.5, 0] }], ["at the bottom please", { at: [.5, 1] }], ["put the date in the top left corner", { at: [0, 0] }], ["take the date off", { off: "date" }], ["remove the text", { off: "text" }], ["change the text to Our first home", { text: "Our first home" }], ["change the date to July 4, 2025", { day: "July 4, 2025" }], ["change the date to today", { today: true }], ["it should say Merry Christmas", { text: "Merry Christmas" }]]) assert.deepEqual(next(ask), { fix: { words } }, ask);
  assert.deepEqual(next("turn it to the left"), { fix: { turn: 3 } }); assert.deepEqual(next("make it black and white"), { fix: { gray: true } }); assert.deepEqual(next("make it bigger", false), { fix: { cannot: true } }); assert.deepEqual(next("remove the date from my photo", false), { fix: { clean: true } }); assert.equal(next("make the text bigger", false), null, "her own letters");
  for (const ask of ["what does the text say", "write a poem", "make the sky blue", "text my brother", "remind me to water the plants"]) assert.equal(next(ask), null, ask);
  assert.equal(photoSaid({ words: { at: [0, 0] } }), "Moved."); assert.equal(photoSaid({ words: { text: "Hi" } }), "It says “Hi” now. Drag it where you want it.");
});
test("the day a photo was taken is read out of the file", async () => {
  for (const little of [true, false]) assert.deepEqual(day(dateIn(bytes(withExif(JPEG, "2025:07:14 15:30:12", { little })), now)), [2025, 7, 14, 15, 30]);
  assert.deepEqual(day(dateIn(bytes(withExif(JPEG, "1998:12:24 08:05:00", { tag: 0x9004 })), now)), [1998, 12, 24, 8, 5], "a scanned one");
  const block = exifBlock("2024:02:29 10:00:00"), size = Buffer.alloc(4); size.writeUInt32BE(block.length); const png = Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), Buffer.from([0, 0, 0, 0]), Buffer.from("IDAT\0\0\0\0"), size, Buffer.from("eXIf"), block, Buffer.alloc(4)]); assert.deepEqual(day(dateIn(bytes(png), now)), [2024, 2, 29, 10, 0]);
  size.writeUInt32LE(block.length); const webp = Buffer.concat([Buffer.from("RIFF\0\0\0\0WEBPEXIF"), size, block]); assert.deepEqual(day(dateIn(bytes(webp), now)), [2024, 2, 29, 10, 0]);
  // No date, no real date, a day that has not come, and files that are cut off or nonsense.
  for (const broken of [JPEG, withExif(JPEG, "0000:00:00 00:00:00"), withExif(JPEG, "2025:02:30 10:00:00"), withExif(JPEG, "2031:01:01 10:00:00"), withExif(JPEG, "2025:07:14 15:30:12").subarray(0, 50), Buffer.alloc(0), Buffer.from("GIF89a"), Buffer.alloc(300, 0xff)]) assert.equal(dateIn(bytes(broken), now), null);
  const file = (name, data) => new File([data], name); assert.equal((await takenOn(file("IMG-20241225-WA0007.jpg", withExif(JPEG, "2025:07:14 15:30:12")), now)).from, "photo"); const named = await takenOn(file("IMG-20241225-WA0007.jpg", JPEG), now); assert.deepEqual([named.from, day(named)], ["name", [2024, 12, 25]]); assert.equal(await takenOn(file("beach.jpg", JPEG), now), null);
});
test("a name can say the day, and a number that is none does not", () => {
  for (const [name, want] of [["PXL_20261224_153012345.jpg", [2026, 12, 24, 15, 30]], ["Screenshot 2026-12-24 at 15.30.12.png", [2026, 12, 24, 15, 30]], ["IMG_20261224_0012.jpg", [2026, 12, 24]], ["2019.01.02.jpg", [2019, 1, 2]]]) assert.deepEqual(day(dateInName(name, now)), want, name);
  for (const name of ["IMG_0412.jpg", "DSC20261341.jpg", "202612241530991234.jpg", "20280101.jpg", "", null]) assert.equal(dateInName(name, now), null, String(name));
  assert.equal(dateWords(new Date(2025, 6, 14, 15, 30), "en-US"), "Jul 14, 2025"); assert.match(dateWords(new Date(2025, 6, 14, 15, 30), "en-US", true), /3:30/); assert.equal(dateWords(new Date(2025, 6, 14), "de"), "14.07.2025");
});
/** Letters half as wide as they are high, and a note of what is drawn. */
const pen = () => ({ font: "", drawn: [], measureText(text) { return { width: text.length * Number(/ (\d+(?:\.\d+)?)px/.exec(this.font)[1]) * .5 }; } });
test("the words stay on the picture, however long they are and wherever they are pulled", () => {
  for (const [W, H] of [[1500, 1000], [1000, 1500], [90, 60]]) for (const x of [0, .5, 1]) for (const y of [0, 1]) for (const text of ["Hi", "Happy Birthday Mom from all of us at the lake in the long warm summer of the year 2026", "W".repeat(120)]) for (const round of [false, true]) {
    const at = layWords(pen(), { text, x, y, size: .2, ink: "white" }, W, H, round), words = JSON.stringify([W, H, x, y, text.length, round, at]); assert.ok(at.x - at.w / 2 >= 0 && at.x + at.w / 2 <= W && at.y - at.h / 2 >= 0 && at.y + at.h / 2 <= H, words);
    if (round) assert.ok(Math.hypot(Math.abs(at.x - W / 2) + at.w / 2, Math.abs(at.y - H / 2) + at.h / 2) <= Math.min(W, H) / 2 + 1, words);
  }
  const words = { text: "Our first home", x: .3, y: .4, size: .1 }, small = layWords(pen(), words, 300, 200), large = layWords(pen(), words, 3000, 2000); assert.deepEqual(small.lines, large.lines); assert.ok(Math.abs(small.x * 10 - large.x) < 1e-6 && Math.abs(small.size * 10 - large.size) < 1e-6, "what is seen small is what is saved large"); assert.equal(layWords(pen(), { text: " " }, 10, 10), null);
});
test("wishes about the words, one after another", () => {
  let words = wordsAfter(null, { date: "day" }); assert.deepEqual([words.x, words.y, words.size], [1, 1, .055], "a date begins small in the corner"); words = { ...words, stamp: "Jul 14, 2025" };
  assert.equal(shownWords(words), "Jul\u00a014,\u00a02025"); assert.equal(shownWords(wordsAfter(words, { text: "Lake" })), "Lake · Jul\u00a014,\u00a02025"); assert.equal(shownWords(wordsAfter(wordsAfter(words, { text: "Lake" }), { day: "July 4" })), "Lake · July 4"); assert.equal(shownWords(wordsAfter(wordsAfter(words, { text: "Lake" }), { off: "date" })), "Lake"); assert.equal(shownWords(wordsAfter(words, { off: "text" })), "", "the only thing there is goes");
  const gone = wordsAfter(words, { off: "date" }); assert.equal(wordsAfter(gone, { text: "New" }).y, 1); assert.equal(wordsAfter(gone, { text: "New" }).x, .5, "new words begin in the middle"); assert.equal(wordsAfter(gone, { text: "N", typed: true }).x, 1, "but not while somebody types");
  let size = wordsAfter(null, { text: "x" }); for (let i = 0; i < 20; i++) size = wordsAfter(size, { size: "bigger" }); assert.equal(size.size, .3); for (let i = 0; i < 40; i++) size = wordsAfter(size, { size: "smaller" }); assert.equal(size.size, .03); assert.deepEqual(wordsAfter(size, { at: [null, 0], ink: "red" }).x, .5);
  const look = { ...freshLook(), words }; assert.equal(turnedLook(look).words, words, "turning the photo leaves them where they are seen"); assert.equal(sameLook(look, 0, { width: 3, height: 2 }, 0, { width: 2, height: 3 }).words, words);
});
test("a saved picture has the words, and a round one clear corners or white ones", async () => {
  const made = []; const document = { createElement: () => { const steps = [], own = { ...pen() }; made.push(steps); return { width: 0, height: 0, getContext: () => new Proxy(own, { get: (_, key) => own[key] ?? ((...args) => { steps.push([key, ...args]); }), set: (_, key, value) => { own[key] = value; if (key === "globalCompositeOperation") steps.push([value]); return true; } }), toBlob: (done, type) => done(new Blob(["x"], { type })) }; } };
  const look = { ...freshLook(), shape: "round", box: shapedBox(WHOLE, "round", 3000, 2000), words: wordsAfter(null, { text: "Hi" }) }, photo = { width: 3000, height: 2000 };
  const got = await pictureOf(photo, look, { type: "png" }, document); assert.deepEqual([got.width, got.height], [2000, 2000]); const order = made[0].map(([step]) => step); assert.ok(order.indexOf("drawImage") < order.indexOf("destination-in") && order.indexOf("destination-in") < order.indexOf("fillText")); assert.ok(!order.includes("destination-over")); assert.equal(made[0].find(([step]) => step === "fillText")[1], "Hi");
  await pictureOf(photo, look, { type: "jpg" }, document); assert.ok(made[1].some(([step]) => step === "destination-over")); await pictureOf(photo, freshLook(), {}, document); assert.ok(!made[2].some(([step]) => step === "fillText" || step === "destination-in"));
});
test("many photos: those without a date are counted, and every new line is there in every language", async () => {
  const done = { saved: 3, count: 3, where: "Holiday", before: 1, after: 1 }; assert.equal(allWords(done), "All 3 photos saved in Holiday. Your own photos are unchanged."); assert.match(allWords({ ...done, undated: 1 }), /unchanged\. One photo does not say when it was taken, so it has no date on it\.$/); assert.match(allWords({ ...done, undated: 2 }), / 2 photos do not say/);
  const view = readFileSync(new URL("../ui/photo-fix-view.mjs", import.meta.url), "utf8"), page = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8"), lines = [...view.matchAll(/"((?:Drag the|Write your|Move the circle|This photo does not|Looking for the date)[^"]+)"/g)].map(([, words]) => words); assert.ok(lines.length >= 7, String(lines.length)); assert.deepEqual([...page.matchAll(/data-ink="(\w+)"/g)].map(([, ink]) => ink), [...INKS]);
  for (const words of [{ date: "day" }, { today: true }, { text: "" }, { text: "Hi" }]) for (const here of [true, false]) lines.push(fixAnswer({ words }, here));
  lines.push(fixAnswer({ words: { date: "day" }, many: true }, false), fixAnswer({ shape: "round" }, true), fixAnswer({ shape: "round" }, false), fixAnswer({ cannot: "logo" }), "Taken 14 juil. 2025. Drag the date to where you want it.", "Its name says Dec 25, 2024. Drag the date to where you want it.", allWords({ ...done, undated: 1 }), allWords({ ...done, undated: 2, before: 48e6, after: 9e6 }));
  for (const code of ["de", "es", "fr", "it", "pt"]) { const say = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); for (const line of lines) { const got = say(line); assert.ok(got && got !== line, `${code}: ${line}`); assert.doesNotMatch(got, /\b(?:photos? saved|unchanged|photo)\b(?=.*\b(?:the|your)\b)/, got); } }
});
