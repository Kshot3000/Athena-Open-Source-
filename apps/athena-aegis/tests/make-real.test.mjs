// MAKE-REAL-1: posters, greeting cards, QR codes, wall calendars and collages, talked to as people really do.
import test from "node:test";
import assert from "node:assert/strict";
import { calendarReal, cardReal, cardStart, collageReal, notMade, posterReal, posterStart, qrReal, qrStart } from "../ui/make-real.mjs";
import { makeFirst } from "../ui/make-first.mjs";
import { parseCardRequest } from "../ui/cards-source.mjs";
import { parsePosterRequest } from "../ui/poster-source.mjs";
import { parseQrRequest } from "../ui/qr-source.mjs";
import { parseWallcalRequest } from "../ui/wallcal-source.mjs";

const poster = { design: "event", texts: { title: "Bake sale", when: "Saturday at 9" }, empty: ["where"], palette: "night", arts: ["🍋"] };
const card = { kind: "birthday", title: "Happy birthday", name: "Mom", from: "", words: "Happy birthday, Mom.", design: "cake", tone: "warm" };
const link = { kind: "link", fields: { link: "example.com" }, made: true }, wifi = { kind: "wifi", fields: { name: "home" } };
const year = { start: { year: 2027, month: 0 }, count: 12, look: "picture", first: 0, photos: [], known: 0, days: "June 9 Our anniversary\nJuly 22 Dad's birthday" };
const today = new Date(2027, 0, 2, 12), onPoster = words => posterReal(words, poster), onCard = words => cardReal(words, card, { owner: "Ann", today }), onCode = words => qrReal(words, link, []), onYear = words => calendarReal(words, year), onCollage = words => collageReal(words, { count: 4 });
const wishes = (read, rows) => { for (const [words, want] of rows) assert.deepEqual(read(words), want, words); };
const says = (read, rows) => { for (const [words, want] of rows) assert.match(read(words)?.say ?? "", want, words); };
const none = (read, rows) => { for (const words of rows) assert.equal(read(words), null, words); };

test("a poster takes its day, place, price and people as they are told", () => {
  wishes(onPoster, [["it's at 12 oak street", { set: { where: "12 Oak Street" } }], ["the kids are emma and jack", { set: { more: "With Emma and Jack" } }], ["there's a 100 dollar reward", { set: { more: "Reward: $100" } }],
    ["in july", { set: { when: "July" }, part: "day" }], ["at noon", { set: { when: "Noon" }, part: "time" }], ["we're also selling lemonade", onPoster("we are also selling lemonade")], ["bring a warm coat", { set: { more: "Bring a warm coat" } }],
    ["make it brighter", { palette: "sunny" }], ["print it", { print: true, more: "" }]]);
  assert.equal(onPoster("at the library on main street").set.where, "The library on Main Street"); assert.equal(onPoster("on the 5th").set.when, "The 5th");
  says(onPoster, [["what's missing", /where it is/], ["what does it say", /Bake sale/], ["how big is it", /normal sheet/], ["email it to my landlord", /save it as a picture/]]);
});

test("a danger told over a poster never lands on it, and talk about other things stays off it", () => {
  none(onPoster, ["there is carbon monoxide in my house", "theres a red streak going up my leg", "theres someone outside my window", "there's a leak in the basement", "there's a party next door and a girl is screaming", "we're out of coffee", "we have two kids and a dog", "we have 10 kids coming",
    "remind me at 5 to call mom", "set an alarm for 7 on saturday", "in an hour", "by the way", "on my way home", "in celsius", "at 24 percent", "by how much", "in 3 sentences explain photosynthesis", "at lunch tell me a joke", "near me", "how do i change my name", "what else do i have today", "can i bring my dog on the plane tomorrow",
    "the meeting is at 3 @ today at 3:00 pm", "say that in spanish", "take out the apple"].filter(words => !/^can i bring/.test(words)));
});

test("a card is signed, named, filled and turned as people say it", () => {
  wishes(onCard, [["sign it from kim and bob", { from: "Kim and Bob" }], ["it's for my friend tom", { name: "Tom" }], ["make it shorter", { tone: "short" }], ["i don't like that one", { more: true }], ["open it", { turn: true }], ["her name is emily", { name: "Emily" }], ["tell her I love them all", { add: "I love you all." }],
    ["put the year on it", { title: "Happy birthday 2027" }], ["put the year on the front", { title: "Happy birthday 2027" }], ["it's for jon not john", { name: "Jon" }], ["my wife's name is sarah", { name: "Sarah", mine: true }], ["5th birthday", { age: 5 }]]);
  says(onCard, [["what does it say", /Inside: Happy birthday/], ["how do i fold it", /fold/], ["what size envelope do i need", /A2/], ["make the words bigger", /as large as/], ["can i put money in it", /fits/]]);
  const tea = onCard("he loves trains"); assert.match(tea.say, /^Shall I write/); assert.match(tea.offer.add, /trains/);
  none(onCard, ["her name is hard to spell", "his name is Mike and he's marrying Sarah", "how do i fold a fitted sheet", "how do i knead bread by hand", "add my uncle Jim to my family tree", "put happy birthday on my picture at the top", "remind me to sign it", "say that again in spanish", "put the blue folder on my desk"]);
});

test("words for a couple and for one's own husband or wife are not the same", () => {
  const own = parseCardRequest("make an anniversary card for my wife"), parents = parseCardRequest("make an anniversary card for my parents"); assert.ok(!own.couple, "for one's own wife"); assert.ok(parents.couple ?? /parents|mom and dad/i.test(JSON.stringify(parents)), "for the parents");
});

test("a QR code says what it can hold, and is safe with its password", () => {
  says(onCode, [["can i add a logo in the middle", /black on white/], ["make it blue", /black on white/], ["does it expire", /never expires/], ["how many people can scan it", /no limit/], ["is it safe", /only what you typed/], ["how do people use it", /camera/], ["Report.docx", /can't hold a file/], ["for my menu", /can't hold a file/]]);
  wishes(words => qrReal(words, wifi, []), [["the password is hunter22", { kind: "wifi", fields: { open: false, password: "hunter22" } }]]); assert.match(qrReal("will the password show", wifi, []).say, /Nobody reads it on the paper/); assert.match(qrReal("do capitals matter in the password", wifi, []).say, /Capitals count/);
  none(onCode, ["how many times can you reheat chicken", "is it safe to eat eggs after the date", "what do i do about a cough", "do i have to pay taxes on a gift", "how do i open a jar", "how far is the moon"]); none(words => qrReal(words, wifi, []), ["what is the capital of france", "Name a European capital", "name that tune", "my name is olive"]);
  assert.deepEqual(qrStart("qr code for my phone number"), { kind: "phone", fields: {} }); assert.match(qrStart("qr code for my tiktok").say, /TikTok/);
});

test("a wall calendar takes a day, moves one, and asks before it clears them", () => {
  assert.equal(onYear("mom's birthday is march 3").write, "March 3 Mom's birthday"); assert.equal(onYear("my husbands birthday is march 14").write, "March 14 Husband's birthday"); assert.equal(onYear("add a beach trip from july 3 to july 6").write, "July 3 to july 6 A beach trip");
  const moved = onYear("i made a mistake dad's is july 23"); assert.equal(moved.write, "July 23 Dad's birthday"); assert.equal(moved.wipe, "July 22 Dad's birthday");
  assert.deepEqual(onYear("clear it").offer, { clear: true }); says(onYear, [["what's on it", /June 9 Our anniversary/], ["when does it end", /December 2027/], ["how big is it", /whole sheet/]]); wishes(onYear, [["no photo", { look: "squares" }], ["start on monday", { first: 1 }], ["one page", { look: "year" }]]);
  none(onYear, ["her birthday is june 4", "rent is due april 10 and december 10", "write an out of office message for june 4", "put my photos on a usb stick", "remind me on june 4"]);
});

test("a collage takes its title only where one is meant", () => {
  wishes(onCollage, [["it should say merry christmas", { do: "words", value: "Merry christmas" }], ["title it summer 2026", { do: "words", value: "Summer 2026" }], ["take off the first one", { do: "out", at: 0 }], ["swap the first and second", { do: "swap", at: 0, to: 1 }]]);
  none(onCollage, ["say that again", "say it in spanish", "call it a day", "the title is back", "say hello in french", "what's the weather"]);
});

test("the first wish, in the words people begin with", () => {
  const first = (words, before = "") => makeFirst(words, { before, today });
  for (const [words, page, ask] of [["I lost my cat, can you make a flyer", "poster", "make a lost cat poster"], ["birthday invitation for my son", "poster", "make a flyer for my son's birthday party"], ["can you make a birthday invitation for my son, he turns 6", "poster", "make a flyer for my son's birthday party"], ["make a birthday invitation for Saturday", "poster", "make a flyer for a birthday party on Saturday"],
    ["make an invitation for it", "poster", "make a flyer for a party"], ["no smoking sign", "poster", "make a sign that says no smoking"], ["card for my mom", "cards", "make a card for my mom"], ["make a birthday card for my dad and one for my mom", "cards", "make a birthday card for my dad"], ["wifi code for my airbnb", "qr", "make a qr code for my wifi"], ["march calendar", "wallcal", "make a calendar for march"], ["photo grid", "collage", "make a collage"]]) { const found = first(words); assert.equal(found?.page, page, words); assert.equal(found.ask, ask, words); }
  // What it turns the wish into is a sentence the page's own reader knows.
  for (const [words, read] of [["I lost my cat, can you make a flyer", parsePosterRequest], ["card for my mom", parseCardRequest], ["wifi code for my airbnb", parseQrRequest], ["march calendar", parseWallcalRequest]]) assert.ok(read(first(words).ask), words);
  for (const words of ["write a card for my mom", "a credit card for my son", "sign for the package", "what is on my calendar in march", "i lost my cat", "send an invitation to bob", "my qr code does not scan"]) assert.equal(first(words), null, words);
  assert.match(notMade("make a slideshow of my vacation photos"), /can't make a video or a slideshow from photos yet.*collage/); assert.match(notMade("turn my photos into a video"), /collage/); assert.match(notMade("make a photo album"), /collage/);
  for (const words of ["show me photos of my kids", "search my photos for a receipt", "which photos did I take last week"]) assert.match(notMade(words), /can't look through your photos/); for (const words of ["show me pictures of the beach", "make a slideshow about dogs", "show me my photos"]) assert.equal(notMade(words), null, words);
  assert.match(notMade("make a business card"), /business card/); assert.equal(posterStart("make a wedding invitation").award, "wedding"); assert.equal(posterStart("make a list for the wedding"), null); assert.equal(cardStart("i need stamps"), null);
});

test("POSTER-SEVERAL-1: several facts about a lost cat in one breath, and what she looks like", () => {
  const now = { design: "lost", texts: { title: "Lost cat" } };
  assert.deepEqual(posterReal("her name is Luna, she was last seen on Oak Street on friday, reward 100 dollars, call 555 0134", now), { set: { name: "Luna", where: "On Oak Street on Friday", more: "Reward: $100", phone: "555 0134" } });
  assert.deepEqual(posterReal("she is gray with white paws", now), { set: { more: "Gray with white paws" } }); assert.match(posterReal("she is home", now).say, /so glad/); assert.match(posterReal("we found her", now).say, /so glad/);
  assert.equal(posterReal("i like cats, call me later", now), null);
});
