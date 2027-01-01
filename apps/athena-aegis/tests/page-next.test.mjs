// PAGE-NEXT-1 and FAR-NEXT-1: what is said next about a card, a poster, a password, a QR code or a way.
import test from "node:test";
import assert from "node:assert/strict";
import { parseCardNext, parsePasswordNext, parsePosterNext, parseQrNext } from "../ui/page-next.mjs";
import { DESIGNS, newPoster, resized } from "../ui/poster-logic.mjs";
import { parseQrRequest } from "../ui/qr-source.mjs";
import { farNext, howFar, wayIn } from "../ui/how-far.mjs";
import { quickNext } from "../ui/quick-next.mjs";

const OTHER = ["what should I get her", "how old is the pope", "thank you", "tell me a joke", "I am tired", "what's the weather tomorrow", "add milk to my shopping list", "remind me to call mom at 5", "make me a sandwich recipe", "I love it"];

test("a greeting card is changed by saying so", () => {
  assert.deepEqual(parseCardNext("change the message to have a wonderful day!", true), { words: "Have a wonderful day!" });
  assert.deepEqual(parseCardNext("can you make it say “See you soon”", true), { words: "See you soon" });
  assert.deepEqual(parseCardNext("change the title to Hooray", true), { title: "Hooray" });
  assert.deepEqual(parseCardNext("sign it from Kim and Bob", true), { from: "Kim and Bob" }); assert.deepEqual(parseCardNext("it's for Emma", true), { name: "Emma" });
  assert.deepEqual(parseCardNext("make it funnier please", true), { tone: "funny" }); assert.deepEqual(parseCardNext("shorter", true), { tone: "short" }); assert.deepEqual(parseCardNext("another message", true), { more: true });
  assert.equal(parseCardNext("make it blue", true).design, "stars"); assert.equal(parseCardNext("put balloons on it", true).design, "balloons"); assert.deepEqual(parseCardNext("print it", true), { print: true }); assert.deepEqual(parseCardNext("save it", true), { save: true });
  for (const other of OTHER) assert.equal(parseCardNext(other, true), null, other);
});

test("a poster too", () => {
  assert.deepEqual(parsePosterNext("add the address 12 Main Street", true), { set: { where: "12 Main Street" } }); assert.deepEqual(parsePosterNext("the price is $20", true), { set: { price: "$20" } });
  assert.deepEqual(parsePosterNext("change saturday to sunday", true), { swap: ["saturday", "sunday"] }); assert.deepEqual(parsePosterNext("change the title to Yard Sale", true), { set: { title: "Yard Sale" } });
  assert.deepEqual(parsePosterNext("make the title bigger", true), { size: ["title", 1.25] }); assert.deepEqual(parsePosterNext("make it green", true), { palette: "leaf" }); assert.deepEqual(parsePosterNext("make it square", true), { shape: "square" });
  assert.deepEqual(parsePosterNext("add that we have toys and books", true), { set: { more: "Toys and books" } }); assert.deepEqual(parsePosterNext("add free coffee", true), { set: { more: "Free coffee" } });
  for (const other of ["write a poem about autumn", "write my landlord a letter", "add 12 and 30", "add a subscription", "add netflix 15.49 monthly", "add that to my notes", "put on something relaxing", "write this down: locker 14", "add 2 cups flour 3 eggs"]) assert.equal(parsePosterNext(other, true), null, other);
  assert.equal(parsePosterNext("make it green"), null, "no poster before");
  assert.deepEqual(parsePosterNext("save it as a picture", true), { save: "picture" }); assert.deepEqual(parsePosterNext("undo that", true), { undo: true });
  for (const other of OTHER) assert.equal(parsePosterNext(other, true), null, other);
});

test("larger words stay on the sheet and off their neighbors", () => {
  for (const design of Object.keys(DESIGNS)) {
    const poster = newPoster(design, { paper: "letter" });
    const title = poster.things.find(({ role }) => role === "title"); if (!title) continue; let now = title;
    for (let at = 0; at < 6; at++) now = resized(now, poster, 1.25, now.size * 1.25);
    assert.ok(now.w >= title.w && now.x - now.w / 2 >= 0 && now.x + now.w / 2 <= 1000 && now.y - now.h / 2 >= 0 && now.y + now.h / 2 <= poster.high, design);
    for (const one of poster.things) if (one.type === "words" && one.id !== title.id && one.y - one.h / 2 >= title.y + title.h / 2) assert.ok(now.y + now.h / 2 <= one.y - one.h / 2 + .01, design);
  }
});

test("another password, longer or of another kind", () => {
  const words = { kind: "words", length: 5 }, signs = { kind: "characters", length: 20, signs: true };
  assert.deepEqual(parsePasswordNext("another one", signs), signs); assert.equal(parsePasswordNext("make it longer", signs).length, 26); assert.equal(parsePasswordNext("shorter", words).length, 4);
  assert.equal(parsePasswordNext("without symbols", signs).signs, false); assert.equal(parsePasswordNext("16 characters", signs).length, 16); assert.equal(parsePasswordNext("easier to remember", signs).kind, "words"); assert.equal(parsePasswordNext("a PIN", words).kind, "pin");
  assert.deepEqual(parsePasswordNext("copy it", words), { copy: true }); assert.equal(parsePasswordNext("longer"), null, "no password before");
  for (const other of OTHER) assert.equal(parsePasswordNext(other, words), null, other);
});

test("a QR code: the network's name is heard, a new password whole", () => {
  assert.deepEqual(parseQrRequest("make a QR code for my wifi, network Home password sunny123").fields, { name: "Home", password: "sunny123" });
  const last = { kind: "wifi", fields: { name: "Home" } };
  assert.deepEqual(parseQrNext("change the password to rainy456!", last), { kind: "wifi", fields: { name: "Home", open: false, password: "rainy456!" }, secret: "rainy456!" });
  assert.equal(parseQrNext("change the name to Garden", last).fields.name, "Garden"); assert.match(JSON.stringify(parseQrNext("make one for my website example.com", last)), /example\.com/);
  assert.equal(parseQrNext("change the password to x"), null); for (const other of OTHER) assert.equal(parseQrNext(other, last), null, other);
});

test("the next question about a way", () => {
  const ask = "how far is it from Chicago to Milwaukee", way = wayIn(ask); assert.match(howFar(ask), /85 miles/);
  const there = farNext("and to Detroit?", way); assert.match(there.answer, /^Chicago to Detroit is about 240 miles/); assert.equal(there.way.to.name, "Detroit");
  assert.match(farNext("what time would I get there if I leave at 3", there.way).answer, /at 3:00 PM, you would be in Detroit between 6:\d\d PM and 7:\d\d PM/); assert.match(farNext("what time will I arrive if I leave at 10 pm", there.way).answer, /the next day/);
  assert.match(farNext("how long by plane", there.way).answer, /in the air/); assert.match(farNext("there and back", there.way).answer, /^There and back is roughly 520 to 620 miles/); assert.match(farNext("what about from Dallas", there.way).answer, /^Dallas to Detroit/);
  assert.equal(farNext("Paris", way), null, "a bare name may be a new subject"); for (const other of [...OTHER, "and my mom is coming", "what is Detroit known for", "and to be honest I am tired"]) assert.equal(farNext(other, way), null, other);
});

test("weekends until a day, and somebody's birthday by its date", () => {
  const last = { ask: "how many days until March 3", answer: "62 days. It falls on Wednesday, March 3, 2027." };
  assert.match(quickNext("how many weekends is that", last, ask => ask === last.ask ? last.answer : null).answer, /^9 weekends/);
  assert.equal(quickNext("and until my birthday on March 9", last), "how many days until March 9");
});

test("letters in another color, and what a sign says with figures in it", () => {
  const next = said => parsePosterNext(said, true);
  assert.deepEqual(next("make the letters red"), { ink: "#c81e28", of: "", named: "red" }); assert.deepEqual(next("make the title blue"), { ink: "#1d4fb8", of: "title", named: "blue" }); assert.equal(next("red letters").named, "red");
  assert.deepEqual(next("make it red"), { palette: "berry" }, "the whole sheet, as before");
  assert.deepEqual(next("add back Tuesday at 9"), { set: { more: "Back Tuesday at 9" } }); assert.deepEqual(next("add open again monday at 8"), { set: { more: "Open again Monday at 8" } });
  for (const said of ["add 2 and 2", "add call mom at 5 to my calendar", "add milk to my shopping list", "put the kids to bed"]) assert.equal(next(said), null, said);
});
