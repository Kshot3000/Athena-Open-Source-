import test from "node:test";
import assert from "node:assert/strict";
import { dayTalk } from "../ui/day-talk.mjs";
import { notesReal } from "../ui/notes-real.mjs";
import { trackReal } from "../ui/track-real.mjs";

const NOW = new Date(2027, 0, 4, 9), read = (said, on) => { const got = dayTalk(said, on, NOW); return typeof got === "string" || !got ? got : got.as ?? got.say ?? got.parts; };

test("the morning: what there is, when to leave, a client at two", () => {
  assert.equal(read("morning what have i got today"), "what have i got today"); assert.equal(read("good morning athena, whats on my calendar"), "what's on my calendar"); assert.equal(read("morning"), null);
  const events = [{ title: "Dentist appointment", start: new Date(2027, 0, 4, 10), place: "" }], first = read("when do i need to leave for the 10 oclock", { events }); assert.match(first, /^Dentist appointment is today at 10 am\. How long is the way there\?/); assert.match(read("when should i leave for the dentist", { events }), /^Dentist/); assert.match(read("when do i need to leave for the 11 oclock", { events }), /^Nothing is on your calendar at 11/);
  assert.equal(read("25 minutes", { source: "calendar", answer: first, events }), "remind me today at 9:35 am to leave for Dentist appointment"); assert.match(read("an hour", { source: "calendar", answer: first, events }), /^Then it is time to go now/); assert.equal(read("25 minutes", { source: "calendar" }), null);
  assert.equal(read("i have a customer at 2 on main street"), "i have an appointment with a customer at 2 at main street"); assert.equal(read("i have a client coming at 3"), "i have an appointment with a client at 3"); assert.equal(read("i have a customer who never pays"), null);
  const entry = { title: "Appointment with a customer at main street", place: "" }; assert.equal(read("move him to 3", { entry }), "move it to 3"); assert.equal(read("move them to a folder called beach", { entry }), null); assert.match(read("what was his address", { entry }), /^Main street/); assert.match(read("whats the address", { entry: { title: "Dentist", place: "12 Oak Street" } }), /^12 Oak Street, for “Dentist”/);
});

test("a bedtime reminder knows its half of the day", () => {
  assert.equal(read("set bedtime reminder for 10"), "remind me at 10 pm to go to bed"); assert.equal(read("set bedtime reminder for 1030"), "remind me at 1030 pm to go to bed".replace("1030", "10:30")); assert.equal(read("set a medicine reminder for 8 am every day"), "remind me every day at 8 am to take my medicine"); assert.equal(read("set a new reminder for 5"), null);
  const on = { source: "reminder", lately: { ids: ["a"], kind: "set" }, open: [{ id: "a", text: "Go to bed", due: new Date(2027, 0, 4, 22).toISOString() }] }; assert.equal(read("make that 1030 on weekends", on), "remind me every weekend at 10:30 pm to go to bed"); assert.equal(read("make that 1030 on weekends"), null);
  assert.match(read("how much time", { asks: ["set a timer for that"], source: "reminder" }), /^No timer is running/); assert.equal(read("how much time"), null); assert.equal(read("how much longer", { source: "water" }), null);
});

test("lists: without commas, the same once more, which is longer", () => {
  const list = { name: "Packing for beach", things: ["Sunscreen", "Towels"] };
  assert.equal(read("sunscreen towels and swimsuits", { list }), "add sunscreen, towels and swimsuits"); assert.equal(read("sleeping bags flashlight and bug spray", { list }), "add sleeping bags, flashlight and bug spray"); assert.equal(read("sunscreen towels and swimsuits"), null); assert.equal(read("my sister and her kids", { list }), null);
  assert.equal(read("make the same list for the mountains", { list }), "make a list called Packing for mountains with Sunscreen and Towels"); assert.equal(read("make another one for my teacher", { list }), null);
  assert.match(read("text that to my husband", { list: { name: "Shopping", things: ["Dish soap", "Sponges"] } }), /“We need: dish soap, sponges”/); assert.equal(read("send it to my phone", { list }), null);
  assert.match(read("which list is longer", { list, lists: [{ name: "Shopping", left: 2 }, { name: "Packing", left: 3 }] }), /^Packing, with 3/);
});

test("a floor, its price, waste, tax and the estimate, every figure worked out", () => {
  const ask = (said, answer, asks = []) => dayTalk(said, { source: "exact", answer, asks }, NOW).say; let said = dayTalk("how much is 12 by 14 feet in square yards", {}, NOW).say;
  assert.match(said, /^\*\*18\.67 square yards\*\*\. 12 × 14 feet is 168 square feet/); said = ask("at 32 dollars a yard", said); assert.match(said, /^\*\*\$597\.44\*\*/); said = ask("add 10 percent for waste", said); assert.match(said, /^\*\*\$657\.18\*\*.*\$59\.74/); said = ask("and tax at 7 percent", said); assert.match(said, /^\*\*\$703\.18\*\*/);
  const asks = ["at 32 dollars a yard"]; const who = ask("write that up as an estimate", said, asks); assert.match(who, /^Who is the estimate for\? It will say: work, \$703\.18/); assert.equal(read("for the millers", { source: "invoice", answer: who }), "make an estimate for the millers for work 703.18"); for (const other of ["what is that", "play some music", "never mind", "yes"]) assert.equal(read(other, { source: "invoice", answer: who }), null, other);
  assert.match(read("how many square meters is 12 by 14 feet"), /15\.61 square meters/); assert.match(read("what is 4 by 5 meters in square feet"), /215\.28 square feet/);
  const carpet = "About **185 square feet** of carpet, which is 20.5 square yards. 12 × 14 feet is 168 square feet, with 10% more for cuts."; const price = ask("at 32 dollars a yard", carpet); assert.match(price, /\$656.*10% for waste in it already/); assert.match(ask("add 10 percent for waste", price), /^The 10% for waste is in it already/);
  // "$90.00 minus 10% is $81.00": which figure counts is known by the reader of sums, not guessed here.
  assert.equal(read("with 7 percent tax", { source: "exact", answer: "$90.00 minus 10% is $81.00. The 10% is $9.00." }), null);
  // A plain number gets no dollar sign, and tax on an area waits for the price.
  assert.equal(read("add 10 percent", { source: "exact", answer: "12 × 14 is **168**." }), null); assert.match(read("add 8% tax", { source: "exact", answer: "**18.67 square yards**" }), /price first/);
});

test("work: who the invoice is for, and the miles", () => {
  const who = read("bill him 450 for the deck repair"); assert.match(who, /^Who is it for\?/); assert.equal(read("dave", { source: "invoice", answer: who }), "bill Dave 450 for the deck repair"); assert.equal(read("its for mrs bell", { source: "invoice", answer: who }), "bill Mrs Bell 450 for the deck repair"); assert.equal(read("play some music", { source: "invoice", answer: who }), null);
  const miles = { source: "track", answer: "48 work miles this month, from your journal." }; assert.match(read("whats that worth at 70 cents a mile", miles), /^\*\*\$33\.60\*\*, for 48 miles/); assert.equal(read("how many this month", { source: "track", answer: "Shall I put that in your journal? Then I can add up your work miles when you ask.", asks: ["i drove 48 miles for work today"] }), "how many work miles did i drive this month");
  assert.match(read("i paid the electric bill"), /isn't among your bills here yet/); assert.equal(read("i paid the electric bill", { bills: ["Electric"] }), null);
  assert.equal(read("on what mostly", { source: "track", answer: "$100 this week, since Monday.", asks: ["how much did i spend this week"] }), "what did i spend the most on this week"); assert.match(read("is that more than last week", { source: "track", answer: "Nothing is written down yet about spending." }), /nothing to compare/);
  const offered = trackReal("i drove 48 miles for work today", { book: { of: () => [], last: () => null, find: () => null, limits: [], spentOn: () => [], wroteOf: () => [] }, now: NOW }); assert.match(JSON.stringify(offered), /work miles/);
});

test("a test on Friday: she asks what it is on, then teaches that, and cards on it", () => {
  const first = read("help me study for my bio test on friday"); assert.match(first, /What is the bio test on\?/); assert.equal(read("its on photosynthesis", { source: "learn", answer: first }), "teach me about photosynthesis"); assert.equal(read("the french revolution", { source: "learn", answer: first }), "teach me about the french revolution"); for (const other of ["never mind", "what time is it", "play some music", "set a timer for 5 minutes"]) assert.equal(read(other, { source: "learn", answer: first }), null, other);
  const asks = ["its on photosynthesis"]; assert.equal(read("make flash cards for it", { asks }), "make flash cards about photosynthesis"); assert.equal(read("only 5", { asks, source: "flash", answer: "I am writing the cards now." }), "make 5 flash cards about photosynthesis"); assert.equal(read("whats the first one", { asks, source: "flash", answer: "I am writing the cards now." }), "quiz me");
});

test("a fraction that was just worked out", () => {
  const on = { source: "exact", answer: "3/8 + 1/4 = 5/8\n\nGive both the same bottom number, 8: 3/8 stays and 1/4 is 2/8. Then add the tops: 3 + 2 = 5, so 5/8." }, how = read("show me how", on); assert.match(how, /^Give both the same bottom number/); for (const answer of [on.answer, how]) { assert.equal(read("and as a percent", { ...on, answer }), "what is 5/8 as a percent"); assert.equal(read("whats that of 60", { ...on, answer }), "what is 5/8 of 60"); }
});

test("the moon, chess, music, a poster's color", () => {
  assert.match(read("how long would it take to drive there", { source: "solar", answer: "The Moon is about 248,000 miles from us today." }), /about 166 days/); assert.match(read("how long would it take to drive to the sun"), /about 177 years/); assert.equal(read("how long would it take to drive there"), null); assert.equal(read("when is the next one", { source: "sky", answer: "The next full Moon is on January 22" }), "when is the next full moon");
  assert.deepEqual(read("another one but easier", { source: "chess" }), ["new game", "make it easier"]); assert.equal(read("off", { playing: true }), "stop the music"); assert.equal(read("off"), null); assert.equal(read("what about rain sounds", { source: "music" }), "play rain sounds"); assert.equal(read("use a different color", { source: "poster", answer: "The colors are Leaf green now." }), "make it blue");
});

test("a note that says where something is", () => {
  const notes = [{ id: "1", text: "The wifi code is on the fridge.", ts: 1 }], seen = { ids: ["1"] };
  assert.match(notesReal("its in the drawer now", { notes, seen }).reply, /Shall I change it to “The wifi code is in the drawer”\?/); assert.match(notesReal("change that its in the drawer now", { notes, seen }).reply, /^Changed\. The note now says: “The wifi code is in the drawer\.”/); assert.equal(notesReal("its in the drawer", { notes, seen }), null);
});

test("everyday sentences stay with their own tools", () => {
  for (const said of ["what time is it", "add milk to my list", "how are you", "i paid attention", "what about tomorrow", "only 5", "start", "show me how", "its on the table", "off we go", "who won", "where", "set a reminder for 5", "move it to 3", "write me a poem", "20 minutes", "jenny"]) assert.equal(dayTalk(said, {}, NOW), null, said);
});
