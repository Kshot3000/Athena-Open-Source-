// RESUME-TALK-1: the resume filled in by talking.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createResume } from "../ui/resume-store.mjs";
import { answerResumeTalk, parseResumeTalk, takeWhen } from "../ui/resume-talk.mjs";

/** Holds a talk right after the page was spoken of. Null is what goes on to other tools. */
function talk(rows, { owner = "", lately = {}, store = createResume() } = {}) {
  for (const [said, want, more] of rows) {
    const wish = parseResumeTalk(said, store.now, lately); if (want === null) { assert.equal(wish, null, said); continue; }
    assert.ok(wish, `${said}: not read`); const told = answerResumeTalk(wish, store, { owner, lately }); lately = told.lately; assert.match(told.text, want, said); if (more) assert.equal(told.save, more, said);
  }
  return store;
}

test("a whole resume, one sentence at a time", () => {
  const { now } = talk([
    ["my name is Dana Cole", /Dana Cole/], ["my email is dana@example.com and my phone number is 555 010 0199", /dana@example\.com and 555 010 0199/], ["I live in Springfield, Ohio", /Springfield, Ohio/],
    ["add my job at Target from 2019 to 2023", /^On your resume now: Target, 2019 – 2023\. What was your job there\?$/], ["cashier", /Cashier at Target, 2019 – 2023\. What did you do there\?/], ["I stocked shelves, trained new people and ran the register", /Stocked shelves, Trained new people, Ran the register/],
    ["I worked at Joe's Pizza as a cook from June 2023 to now", /Cook at Joe's Pizza, June 2023 – present/], ["I was a barista at Blue Cup in 2018", /Barista at Blue Cup, 2018/], ["it was 2017", /Barista at Blue Cup, 2017/],
    ["add skills: Excel, customer service", /Excel, Customer service/], ["and forklift driving", /Forklift driving/], ["I speak English and Spanish", /English, Spanish/], ["I graduated from Lincoln High School in 2015", /Lincoln High School, 2015/], ["I have a bachelor's degree in biology from Ohio State, 2019", /Bachelor's degree in biology, Ohio State, 2019/],
    ["what's missing", /^Nothing/], ["make it classic", /classic/], ["save it as a PDF", /PDF/, "pdf"], ["download it as word", /Word/, "word"],
  ]);
  // Newest first, as a resume is read.
  assert.deepEqual(now.jobs.map(one => one.at), ["Joe's Pizza", "Target", "Blue Cup"]); assert.deepEqual(now.schools.map(one => one.at), ["Ohio State", "Lincoln High School"]); assert.equal(now.look, "classic");
  assert.equal(now.jobs[1].did, "Stocked shelves\nTrained new people\nRan the register");
});

test("a mistake is put right, and taken back", () => {
  const { now } = talk([["add skills: Excel and Word", /Excel, Word/], ["take out Excel", /^Excel is off/], ["undo that", /^Taken back/], ["my phone number is 555 010 0199", /0199/], ["change my phone number to 555 010 0200", /0200/], ["I worked at Target as a cashier", /Cashier at Target/], ["change my job at Target to shift lead", /Shift lead at Target/], ["add my job at Target since 2020", /Shift lead at Target, 2020 – present/], ["remove it", /Target.*off your resume/]]);
  assert.equal(now.skills, "Excel, Word"); assert.equal(now.phone, "555 010 0200"); assert.equal(now.jobs.length, 0);
});

test("a name is asked for before it is saved, then it is saved", () => {
  talk([["save it", /^First your name/], ["Dana Cole", /only your name/]]);
  talk([["add skills: Excel", /Excel/], ["save it as a word document", /^First your name/], ["Dana Cole", /Word file/, "word"]]);
  assert.equal(talk([["add skills: Excel", /Excel/]], { owner: "Dana Cole" }).now.name, "Dana Cole");
});

test("naming the resume is enough at any time, and nothing else is taken", () => {
  const store = talk([["add my job at Subway to my resume", /Subway/]], { lately: null }); assert.match(answerResumeTalk(parseResumeTalk("what's on my resume", store.now, null), store).text, /- Subway/);
  const others = ["I worked for 3 hours today", "I work at home", "remind me to call mom at 5", "add milk to the shopping list", "my mom is sick", "I want to sell my car", "how do I get a job at Target", "I'm tired", "thanks", "what's the weather", "tell me a joke", "my dog is brown", "I went to the store", "my name is on the list", "turn it off", "turn it up", "make it louder"];
  talk(others.map(said => [said, null])); talk([["add skills: Excel", null], ["I worked at Target in 2019", null], ["my name is Dana Cole", null]], { lately: null });
});

test("from when to when", () => {
  for (const [said, when] of [["Target from 2019 to 2023", "2019 – 2023"], ["Target 2019-2023", "2019 – 2023"], ["Target from may 2019 until today", "May 2019 – present"], ["Target since 2020", "2020 – present"], ["Target in summer 2018", "Summer 2018"], ["Target for three years", "three years"], ["Target", ""]]) { const got = takeWhen(said); assert.deepEqual([got.text, got.when], ["Target", when], said); }
});
