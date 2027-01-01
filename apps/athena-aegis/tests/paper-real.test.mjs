// PAPER-REAL-1: photos and PDFs as people really ask for them.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pagesReal, paperAlone, pdfAlone, photoAsk, photoFacts, photoReal } from "../ui/paper-real.mjs";
import { pagesNext, photoNext, photoSaid } from "../ui/paper-talk.mjs";
import { parsePdfRequest, pdfAnswer, pdfFollow } from "../ui/pdf-source.mjs";
import { parseFixRequest } from "../ui/fix-source.mjs";
import { trimmedBox } from "../ui/photo-fix.mjs";

/** As the chat asks: the older reader first, then this one, whose words the older reader knows. */
const pages = (said, state = {}, at = -1) => { const here = { count: 6, at }, first = pagesNext(said, here); if (first) return first; const real = pagesReal(said, state); return real && typeof real === "object" ? real : (real && pagesNext(real, here)) ?? pdfFollow(real ?? said) ?? pdfFollow(said); };
const photo = (said, state = {}) => { const seen = { region: "en-US", ...state }, first = photoNext(said, seen); if (first) return first; const real = photoReal(said, seen); return typeof real === "string" ? photoNext(real, seen) : real; };

test("pages of a PDF are turned, taken out and kept in the words people use", () => {
  for (const [said, wish] of [
    ["page 1 is sideways can you fix it", { do: "turn", pages: [0], by: 90 }], ["page 3 is upside down", { do: "turn", pages: [2], by: 180 }], ["turn them all the other way", { do: "turn", pages: [0, 1, 2, 3, 4, 5], by: 180 }],
    ["i don't need page 2", { do: "remove", pages: [1] }], ["page 2 can go", { do: "remove", pages: [1] }], ["only page 3 please", { do: "part", pages: [2] }], ["just pages 2 to 4", { do: "part", pages: [1, 2, 3] }],
    ["actually just keep the first three pages", { do: "part", pages: [0, 1, 2] }], ["i made a mistake", { do: "undo" }], ["add my photo to the end", { do: "add" }], ["combine it with my other pdf", { do: "add" }], ["the pages are in reverse order", { do: "reverse" }],
  ]) assert.deepEqual(pages(said), wish, said);
  assert.deepEqual(pages("its upside down now", {}, 2), { do: "turn", pages: [2], by: 180 }, "“it” is the page she turned last"); assert.deepEqual(pages("turn it again", {}, 2), { do: "turn", pages: [2], by: 90 });
});

test("signing, writing, numbers and the watermark go on where the last sentence stopped", () => {
  for (const [said, wish] of [["where do i sign", { do: "where" }], ["sign the last page", { do: "sign", page: "the last page" }], ["put the date next to it", { do: "date" }], ["check the box on page 1", { do: "tick", page: "page 1" }], ["write Paid on page 2", { do: "write", page: "page 2", words: "Paid" }], ["put my name on page 1", { do: "write", page: "page 1", words: "" }], ["make my signature bigger", { do: "mark", by: "larger", sign: true }]]) assert.deepEqual(pages(said), wish, said);
  assert.deepEqual(pages("put them at the top", { numbered: true }), { do: "number", place: "top" }); assert.deepEqual(pages("bottom right", { numbered: true }), { do: "number", place: "right" }); assert.equal(pages("put them at the top"), null, "without numbers “them” could be anything"); assert.match(pages("put them at the bottom left", { numbered: true }).say, /Say which one/);
  assert.deepEqual(pages("don't number the first page"), { do: "number", skip: true }); assert.deepEqual(pages("make it say copy instead", { stamped: true }), { task: "stamp", words: "COPY" });
  assert.deepEqual(pages("make it bigger", { held: true }), { do: "mark", by: "larger" }); assert.deepEqual(pages("make it smaller"), { task: "smaller" }, "the file, when nothing was just put on a page");
  for (const yes of ["yes", "yes do it", "ok go ahead", "put them on"]) assert.deepEqual(pages(yes, { card: true }), { do: "yes" }, yes); assert.equal(pages("yes"), null, "a yes needs a window that waits for it");
});

test("what only the page itself knows is asked of it", () => {
  for (const [said, wish] of [["what does page 3 say", { do: "read", page: "page 3" }], ["how big is the file", { do: "size" }], ["is it saved", { do: "saved" }], ["where did it go", { do: "place" }], ["take out the blank pages", { do: "blank" }], ["split it into single pages", { do: "single" }], ["split it in half", { do: "half" }], ["turn it into a word document", { do: "word" }], ["print it", { do: "print" }], ["email it to my landlord", { do: "send" }], ["save it as lease final", { do: "save", named: true }], ["go back to how it was", { do: "first" }]]) assert.deepEqual(pagesReal(said), wish, said);
  assert.deepEqual(pages("save it as jpgs"), { task: "pictures" }); assert.deepEqual(pages("also hide the name anna"), { task: "hide", words: "anna" });
});

test("a photo is cut, lit and written on in the words people use", () => {
  for (const [said, wish] of [
    ["it's still really dark", { light: 20 }], ["crop off the left side", { crop: true, trim: "left" }], ["a bit more off the bottom", { crop: true, trim: "bottom" }], ["make it fit instagram", { crop: true, shape: "1:1" }], ["i want to print it as a 5 by 7", { crop: true, shape: "7:5" }],
    ["put happy birthday mom at the top", { words: { text: "Happy birthday mom", at: [.5, 0] } }], ["turn it the other way", { turn: 2 }], ["give it a warm look", { warm: 20 }], ["it's blurry can you fix it", { cannot: true }],
  ]) assert.deepEqual(photo(said)?.fix, wish, said);
  for (const [said, press] of [["put it back how it was", "over"], ["i don't like it", "undo"], ["do the same to all of them", "all"], ["save it to my desktop", "save"], ["print it", "print"], ["send it to mom", "send"]]) assert.deepEqual(photo(said), { press }, said);
  assert.deepEqual(photo("take the background out"), { cut: "none" }); assert.deepEqual(photo("just keep the dog"), { cut: "none" }); assert.deepEqual(photo("blur it instead"), { cut: "blur" }); assert.deepEqual(photo("too much now", { toned: true }), { press: "less" }); assert.deepEqual(photoReal("make them all black and white", { many: true }), { all: "make it black and white" });
  assert.match(photoSaid({ crop: true, trim: "left" }), /^I took a strip off the left\./);
});

test("what she can't do to a photo is said, and never for a sentence about something else", () => {
  for (const said of ["get rid of the trash can", "remove the stranger on the right", "take the people out of the background", "cut out the person on the left"]) assert.match(photoReal(said).say, /^I can't take something out/, said);
  for (const said of ["smooth out my wrinkles", "make me look thinner"]) assert.match(photoReal(said).say, /^I don't change faces/, said); assert.match(photoReal("make the sky bluer").say, /whole photo/);
  for (const said of ["remove milk from my shopping list", "delete the dentist reminder", "how do i get rid of a cold", "take out the last sentence", "delete my notes from last week", "remove the tax", "delete page 9", "what time is it", "thank you"]) { const got = photoReal(said, { many: true }); assert.ok(!got?.say && !got?.fix, said); }
  for (const said of ["call mom", "rename this chat to milk", "double it", "right", "what's the weather like", "add milk to my list", "thank you"]) { const got = pagesReal(said, { numbered: true, stamped: true, held: true }); assert.ok(!got || typeof got === "string", said); }
});

test("without a page open, the right page opens", () => {
  for (const [said, task] of [["i took a picture of my receipt and need it as a pdf", "photos"], ["the pdf has a password i know it how do i get rid of it", "unlock"], ["i have a form to fill out", "fill"], ["someone sent me a contract to sign", "sign"], ["i scanned a bunch of papers and need them in one file", "join"]]) assert.equal(parsePdfRequest(paperAlone(said))?.task, task, said);
  for (const [said, wish] of [["make my picture fit an 8x10 frame", { crop: true, shape: "10:8" }], ["my picture won't upload its too big", { under: 1e6 }], ["flip my photo its backwards", { mirror: true }], ["i need a picture for my linkedin", { crop: true, shape: "1:1" }], ["fix a blurry photo", { cannot: true }]]) assert.deepEqual(parseFixRequest(paperAlone(said)), wish, said);
  for (const said of ["how do i sign my son up for soccer", "my photo album is full", "when was the first photo taken", "its too dark in here", "crop it", "make it brighter", "turn it into a poem", "can you read this", "save it"]) assert.equal(paperAlone(said), null, said);
});

test("with a photo or a PDF in the chat, “it” is that one, and her own words stay hers", () => {
  assert.equal(paperAlone("make it brighter", { photo: true }), "make this photo brighter"); assert.equal(paperAlone("it's too dark", { photo: true }), "this photo's too dark"); assert.equal(paperAlone("turn it into a pdf", { photo: true }), "turn this photo into a pdf"); assert.equal(paperAlone("make it a poster", { photo: true }), "make a poster");
  for (const said of ["make it shorter", "make it better", "turn it into a poem", "turn it off", "make it 5", "save that as a pdf", "save it", "turn that into a word document", "make it friday"]) assert.equal(paperAlone(said, { photo: true }), null, said);
  assert.equal(pdfAlone("sign it"), "sign this pdf"); assert.equal(pdfAlone("combine it with my other pdf"), "merge this pdf"); assert.equal(parsePdfRequest("merge this pdf", { here: true }).task, "join"); for (const said of ["make it shorter", "make it smaller", "turn it into a word document", "sum it up"]) assert.equal(pdfAlone(said), null, said);
});

test("when, where and how large: what the file says, and no more", () => {
  for (const [said, ask] of [["when was this taken", "when"], ["what day was this photo taken", "when"], ["where was this photo taken", "where"], ["how big is it", "size"], ["what size is this picture", "size"], ["when is it", ""], ["where is it", ""], ["how big is the sun", ""]]) assert.equal(photoAsk(said), ask, said);
  assert.match(photoFacts("when", { when: "Jul 14, 2026", from: "photo" }), /^It was taken on Jul 14, 2026\./); assert.match(photoFacts("when", { when: "Jul 14, 2026", from: "name" }), /^The file's name says/); assert.match(photoFacts("when", {}), /doesn't say/);
  assert.match(photoFacts("where", {}), /^I don't read places/); assert.match(photoFacts("size", { wide: 3000, high: 2000, size: "1.2 MB" }), /^It is 3000 by 2000 pixels, and the file is 1\.2 MB\./); assert.equal(photoFacts("size", {}), "");
});

test("a strip goes off the side that was named, and a photo never gets smaller than its frame", () => {
  const near = (box, want) => { for (const key of ["x", "y", "w", "h"]) assert.ok(Math.abs(box[key] - want[key]) < 1e-9, `${key}: ${box[key]}`); }, all = { x: 0, y: 0, w: 1, h: 1 };
  near(trimmedBox(all, "left"), { x: .2, y: 0, w: .8, h: 1 }); near(trimmedBox(all, "bottom"), { x: 0, y: 0, w: 1, h: .8 }); near(trimmedBox(all, "right", true), { x: 0, y: 0, w: .5, h: 1 });
  let box = all; for (let i = 0; i < 40; i++) box = trimmedBox(box, "top"); assert.ok(box.h > .01 && box.y + box.h <= 1.0001);
});

test("what she says of the pages is known in every language, and “merge this” has its own answer", () => {
  assert.match(pdfAnswer("join", true), /Add files/); const source = readFileSync(new URL("../ui/pdf-view.mjs", import.meta.url), "utf8"), said = [...source.slice(source.indexOf("async function done(wish)"), source.indexOf("// ── The same file, smaller")).matchAll(/return (?:[^"`;]*\? )?"([A-Z][^"]{8,})"/g)].map(([, text]) => text);
  assert.ok(said.length > 10, String(said.length)); for (const code of ["de", "es", "fr", "it", "pt"]) { const pack = readFileSync(new URL(`../ui/lang/${code}.mjs`, import.meta.url), "utf8"); for (const text of said) assert.ok(pack.includes(`\n  ${JSON.stringify(text)}:`), `${code}: ${text}`); }
});
