// PAPER-TALK-1, SHEET-TALK-1, CHART-TALK-1, WRITER-TALK-1, MOVIE-TALK-1: the sentence after the one that opened a page.
// made-things-browser.mjs plays whole conversations in the app. This holds the rules, and what they must leave alone.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { noteFromChat } from "../ui/athena-memory.mjs";
import { chartTalk, parsePieRequest, pieOf } from "../ui/chart-talk.mjs";
import { keepsDrawing } from "../ui/diagram-source.mjs";
import { parseListRequest } from "../ui/lists.mjs";
import { movieNext } from "../ui/movie-source.mjs";
import { collageNext, pagesIn, pagesNext, photoNext, photoSaid, scanExtra, scanLook } from "../ui/paper-talk.mjs";
import { pdfFollow } from "../ui/pdf-source.mjs";
import { sheetTalk } from "../ui/sheet-talk.mjs";
import { keepsWork, pictureNext } from "../ui/studio-talk.mjs";
import { writerNext } from "../ui/writer-source.mjs";

const all = (read, table) => { for (const [words, want] of table) assert.deepEqual(read(words), want, words); };
const BACKS = ["white", "cream", "blush", "sage", "sky", "night", "black", "soft"];

test("pages are named in many ways, and a page that is not there is told", () => {
  all(words => pagesIn(words, 5), [["page 2", [1]], ["the last page", [4]], ["the first two pages", [0, 1]], ["pages 1 to 3 and 5", [0, 1, 2, 4]], ["the second to last page", [3]], ["every page", [0, 1, 2, 3, 4]], ["even pages", [1, 3]], ["page 9", []], ["milk", null]]);
  const say = words => pagesNext(words, { count: 5 });
  all(say, [["turn the second page", { do: "turn", pages: [1], by: 90 }], ["rotate page 3 left", { do: "turn", pages: [2], by: 270 }], ["page 2 is upside down", { do: "turn", pages: [1], by: 180 }], ["can you delete the last page please", { do: "remove", pages: [4] }], ["keep only pages 1 to 3", { do: "part", pages: [0, 1, 2] }], ["put the last page first", { do: "move", pages: [4], to: 0 }], ["move page 2 after page 4", { do: "move", pages: [1], to: 4 }], ["swap pages 1 and 2", { do: "swap", pages: [0, 1] }], ["save it", { do: "save" }], ["undo that", { do: "undo" }], ["add another pdf", { do: "add" }], ["move the meeting to friday", null], ["delete my reminder", null], ["thank you", null]]);
  assert.deepEqual(pagesNext("turn it", { count: 2, at: 1 }), { do: "turn", pages: [1], by: 90 });
  all(pdfFollow, [["sign it", { task: "sign" }], ["add my signature", { task: "sign" }], ["make it smaller", { task: "smaller" }], ["put a password on it", { task: "guard" }], ["number the pages", { task: "number" }], ["what should I cook", null]]);
});
test("a scan, a collage and a photo take the next wish", () => {
  all(scanLook, [["make it black and white", "gray"], ["clean it up", "clean"], ["in color", "photo"], ["make it a song", null]]); assert.equal(scanExtra("fix the corners"), "edges");
  all(words => collageNext(words, { backs: BACKS }), [["make it square", { do: "shape", value: "square" }], ["no border", [{ do: "gap", value: 0 }]], ["a white border", [{ do: "gap", value: 3.5 }, { do: "back", value: "white" }]], ["make the background black", { do: "back", value: "black" }], ["write summer 2026 under it", { do: "words", value: "Summer 2026" }], ["shuffle them", { do: "mix" }], ["put milk on my list", null], ["make me laugh", null]]);
  all(words => photoNext(words), [["make it black and white", { fix: { gray: true } }], ["a bit brighter", { fix: { light: 20 } }], ["back to color", { fix: { gray: false } }], ["blur the background", { cut: "blur" }], ["blur the faces", { hide: { how: "blur" } }], ["undo that", { press: "undo" }], ["save it", { press: "save" }], ["next photo", null], ["what is this", null]]);
  assert.deepEqual(photoNext("next photo", { many: true }), { press: "next" }); assert.equal(photoSaid({ gray: false }), "It has its colors back.");
});
test("a document is written and dressed by talking", () => {
  all(writerNext, [["add a heading Desserts", { do: "heading", text: "Desserts" }], ["add a title: Summer party", { do: "title", text: "Summer party" }], ["write: Dear Tom, see you soon.", { do: "write", text: "Dear Tom, see you soon." }], ["add a list: cake, ice cream and plates", { do: "list", of: "bullet", text: "cake, ice cream and plates" }], ["replace Tom with Dana", { do: "replace", of: "Tom", text: "Dana" }], ["make it bold", { do: "mark", to: "bold", of: "it" }], ["center the title", { do: "align", to: "center", of: "title" }], ["make everything bigger", { do: "larger", of: "all" }], ["save it", { do: "save" }], ["save it as a pdf", { do: "print" }], ["write a poem about the sea", null], ["write my landlord a letter", null], ["change my alarm to 7", null], ["make a list of the planets", null]]);
});
test("a video is cut and dressed by talking, and what she can't do is said", () => {
  all(movieNext, [["cut the first 10 seconds", { do: "head", seconds: 10 }], ["trim two seconds off the end", { do: "tail", seconds: 2 }], ["make it half a minute long", { do: "keepfirst", seconds: 30 }], ["start it at 0:12", { do: "from", at: "0:12" }], ["cut it in half", { do: "half" }], ["mute it", { do: "sound", value: false }], ["make the music quieter", { do: "loud", value: -20 }], ["say: welcome to our home", { do: "say", value: "Welcome to our home" }], ["make it vertical", { do: "shape", value: "tall" }], ["make it an mp3", { do: "only" }], ["make it slower", { do: "speed", by: .5 }], ["speed it up", { do: "speed", by: 2 }], ["reverse it", { do: "cannot" }], ["save it", { do: "save" }], ["say hi to mom", null], ["turn this photo black and white", null]]);
});
test("a painted picture is changed by talking", () => {
  all(pictureNext, [["make it more purple", { change: "make it more purple" }], ["make it wide", { shape: "wide" }], ["add a boat", { change: "add a boat" }], ["make the sky darker", { change: "make the sky darker" }], ["another one", { again: true }], ["paint a picture of a famous singer", null], ["paint another picture of a cat", null], ["paint a lighthouse", null], ["make a painting of the sea", null], ["paint a boat on the water", { change: "paint a boat on the water" }], ["paint the sky red", { change: "paint the sky red" }], ["make the picture warmer", { change: "make the picture warmer" }], ["add some milk", null], ["add a subscription", null], ["no sound on my computer", null], ["make it bigger", null], ["make it 5 o'clock", null]]);
  for (const words of ["save it", "save the picture", "save it as powerpoint"]) assert.ok(keepsWork(words), words); assert.ok(!keepsWork("save my note"));
});
test("numbers in a chart follow what is said, and a pie is drawn from every number given", () => {
  const typed = "rent: 1200\nfood: 500"; assert.equal(chartTalk("add phone 60", { typed, look: "pie" }).typed, "rent: 1200\nfood: 500\nphone: 60", "written small beside names written small"); assert.equal(chartTalk("make it a pie", { typed, look: "bars" }).look, "pie"); assert.match(chartTalk("change food to 550", { typed, look: "bars" }).typed, /food: 550/);
  for (const words of ["set the thermostat to 70", "set a timer for 5", "change my alarm to 7", "add 7% to 200", "make a bar chart of rent 900, food 450", "add hulu 7.99 a month"]) assert.equal(chartTalk(words, { typed, look: "bars" }), null, words);
  const { pie } = parsePieRequest("make a pie chart of rent 1200, food 500 and gas 150"); assert.match(pieOf(pie), /pie showData\n {2}"rent" : 1200\n {2}"food" : 500\n {2}"gas" : 150/); assert.equal(parsePieRequest("make a pie"), null);
  assert.ok(keepsDrawing("save the chart as a picture")); assert.ok(!keepsDrawing("save my answer"));
});
test("a sheet is filled by talking, and its sums grow along", () => {
  const blank = sheetTalk("put rent 1200 in the first row", []); assert.equal(blank.say, "I added Rent with 1,200. The total is 1,200."); assert.ok(blank.steps.length);
  const cells = [["Item", "Amount"], ["Rent", "1200"], ["Groceries", "400"], ["Total", "=SUM(B2:B3)"]], texts = cells.map(row => [...row]); texts[3][1] = "1600";
  assert.match(sheetTalk("add netflix 15", cells, texts).say, /The total is 1,615\./); assert.match(JSON.stringify(sheetTalk("add netflix 15", cells, texts).steps), /SUM\(B2:B4\)/); assert.match(sheetTalk("what's the total", cells, texts).say, /1,600/); assert.ok(sheetTalk("make a chart of it", cells, texts).chart);
  for (const words of ["thank you", "remind me at 5", "what's the weather"]) assert.equal(sheetTalk(words, cells, texts), null, words);
});
test("an errand is not kept as a note, and a step is not bought", () => {
  const kept = content => noteFromChat([{ role: "user", content }]);
  for (const words of ["Change food to 550", "Blur the background", "swap the first and second"]) assert.equal(kept(words), null, words); for (const words of ["My locker code is 1234", "Print shop opens at 9", "Lower back hurts today"]) assert.equal(kept(words), words);
  assert.notEqual(parseListRequest("add a step for sugar")?.list, "shopping"); assert.equal(parseListRequest("add sugar")?.list, "shopping");
});
test("what everyday people ask of other tools is left to them, also right after such a page", () => {
  const asks = readFileSync(new URL("./everyday/requests.txt", import.meta.url), "utf8").split("\n").filter(line => line.includes("|") && !line.startsWith("#")).map(line => line.slice(line.indexOf("|") + 1).trim());
  const typed = "phone: 30\nshoes: 50", readers = { photo: words => photoNext(words, { many: true }), pdf: words => pagesNext(words, { count: 5 }) ?? pdfFollow(words), scan: words => scanLook(words) ?? scanExtra(words) ?? pagesNext(words, { count: 2, at: 0 }), collage: words => collageNext(words, { backs: BACKS }), movie: movieNext, writer: writerNext, picture: pictureNext, work: words => keepsWork(words) || null, chart: words => chartTalk(words, { typed, look: "bars" }) };
  // These are about that very thing, or about the page in sight.
  const own = { photo: /photo|picture|selfie|faces?|png|screenshot/i, pdf: /pdf/i, collage: /on my photo/, movie: /\b(?:my|a) video/, writer: /text bigger|print this|save this as a pdf/ };
  assert.ok(asks.length > 1000); for (const [name, read] of Object.entries(readers)) for (const words of asks) if (read(words)) assert.match(words, own[name] ?? /^$/, `${name} took “${words}”`);
});
