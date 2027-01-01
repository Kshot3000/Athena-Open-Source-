import test from "node:test";
import assert from "node:assert/strict";
import { dayByDay } from "../ui/day-by-day.mjs";
import { carriedAnswer } from "../ui/carried-answer.mjs";
import { petSwallowed } from "../ui/pet-swallowed.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

test("a call to the IRS, a hamster, a visit after a birth", () => {
  for (const [earlier, ask, want] of [
    [["i have to call the irs", "i hate calling"], "what do i need", /whole number.*800-829-1040.*scam/s],
    [["my kid wants a hamster"], "is it a lot of work", /^Ten minutes a day.*With a child/s],
    [["my kid wants a hamster", "is it a lot of work"], "how long do they live", /one and a half to three years/],
    [["my sister had a baby"], "what should i bring", /^Dinner.*If there are older kids/s],
    [["my sister had a baby", "she has two other kids"], "what should i bring", /present for the big ones/],
  ]) { assert.match(dayByDay(ask, earlier) ?? "", want, ask); assert.equal(carriedAnswer(ask, earlier, { tag: "en-US" }), dayByDay(ask, earlier), ask); assert.equal(dayByDay(ask, [...earlier, ask]), null); }
  for (const [earlier, ask] of [[["my kid wants a dog"], "how long do they live"], [["my sister had a party"], "what should i bring"], [["i called my mom"], "what do i need"], [[], "what should i bring"]]) assert.equal(dayByDay(ask, earlier), null, ask);
});

test("a pet that swallowed a thing goes to the vet, and not when something shows", () => {
  const sock = ["my dog ate a sock"];
  assert.match(petSwallowed("my dog ate a sock"), /^Call your vet now.*Don't make it throw up/s);
  assert.match(petSwallowed("my cat swallowed a hair tie"), /don't pull it/); assert.match(petSwallowed("my dog ate a chicken bone"), /sharp/);
  assert.match(petSwallowed("when should i worry", sock), /^Now, and not first when something shows/);
  assert.match(petSwallowed("will he poop it out", sock), /^Now.*nobody can see from outside/s);
  assert.match(petSwallowed("he seems fine", sock), /call the vet all the same/);
  assert.match(petSwallowed("she threw up twice", ["my cat swallowed a hair tie"]), /^Then go to a vet.*now.*seen her/s);
  assert.match(petSwallowed("hes choking", sock), /^Look into the mouth now/);
  assert.match(petSwallowed("what do i do", sock), /^Call your vet now/);
  assert.match(parseQuickRequest("when should i worry", new Date(2027, 0, 1), sock[0], sock, null, sock)?.answer ?? "", /^Now, and not first/);
  for (const said of ["my dog chewed up a sock", "my dog ate my homework", "my dog ate his dinner", "my dog ate off my plate", "two years ago my dog ate a sock", "my son ate a cookie", "my dog loves his ball"]) assert.equal(petSwallowed(said), null, said);
  assert.equal(petSwallowed("what time is it", sock), null); assert.equal(petSwallowed("im tired", sock), null);
});
