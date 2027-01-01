import test from "node:test";
import assert from "node:assert/strict";
import { bigSteps } from "../ui/big-steps.mjs";
import { carriedAnswer } from "../ui/carried-answer.mjs";
import { firstWords, secondWords } from "../ui/first-words.mjs";

const TALKS = [
  [["i got two job offers", "one pays more but the other is closer"], "which one should i take", /^Take the closer one.*240 hours/s],
  [["i have 2 offers"], "which one should i take", /^The one with the better boss/],
  [["I want to start running", "I'm 48 and never ran before"], "How do I start?", /Run 1 minute, walk a minute and a half\. Seven times.*Ask your doctor first/s],
  [["i want to learn guitar"], "im 60 is it too late", /^Not at all/],
  [["i want to learn guitar", "im 60 is it too late"], "how do i start", /Two chords first/],
  [["i want to learn piano"], "how do i start", /Right hand first/],
  [["ive been feeling tired all the time", "i sleep 8 hours"], "what could it be", /^If you sleep enough.*blood test.*sleep apnea.*Don't wait.*911/s],
  [["we might move to another state for work", "the kids dont want to"], "how do i talk to them", /isn't decided yet.*We might move/s],
  [["were moving to texas", "my son is mad"], "what do i say to him", /We're moving because of work/],
  [["my friend wants to start a business with me", "im not sure about it"], "what should i think about", /^Not sure is a good place.*with a friend/s],
  [["my brother wants to open a restaurant with me"], "should i", /^Most businesses.*with a brother/s],
  [["my son wants to join the army", "im scared"], "what do i say to him", /^That you're scared.*Which job would he get/s],
  [["my daughter wants to join the navy", "she is 18"], "how do i talk her out of it", /^You probably can't.*Has she signed/s],
  [["i cant stop buying stuff online", "i have boxes everywhere"], "how do i stop", /^Make buying slow/],
  [["my best friend is moving away", "we see each other every week"], "how do we stay close", /^Keep the day/],
  [["my sister is moving to denver"], "how do we stay close", /^With a fixed day/],
  [["we just bought our first house"], "what should i do first", /Change the locks.*main water valve/s],
  [["i want to ask a girl out", "i see her at the gym"], "what do i say", /^Short, and with an easy way out for her.*At the gym.*headphones/s],
  [["i want to ask a girl out", "i see her at the gym", "what do i say"], "what if she says no", /^Then you say.*keep going to the gym/s],
  [["my husband wants a third kid", "i dont"], "what do we do", /Maybe he misses.*your no/s],
];

test("the big steps in a life get a real answer, once", () => {
  for (const [earlier, ask, want] of TALKS) {
    const answer = bigSteps(ask, earlier); assert.match(answer ?? "", want, ask);
    assert.equal(carriedAnswer(ask, earlier, { small: false, tag: "en-US" }), answer, `another talk took "${ask}"`);
    assert.equal(bigSteps(ask, [...earlier, ask]), null, `twice: ${ask}`);
    assert.doesNotMatch(answer, /\b(?:undefined|null|they (?:is|does|has|wants)|he (?:are|do) )\b/);
  }
});

test("what is said after the advice goes on with it", () => {
  const offers = ["i got two job offers", "one pays more but the other is closer", "which one should i take"];
  assert.match(bigSteps("its 6000 more a year and 40 minutes longer each way", offers), /\$19 for each hour.*320 hours, or 8 work weeks.*closer one/s);
  assert.match(bigSteps("$500 more a month and half an hour longer each way", offers), /\$25 for each hour.*240 hours/s);
  assert.match(bigSteps("15k more but an hour more a day", offers), /\$63 for each hour.*240 hours.*well paid/s);
  for (const line of ["one is 60k and the other 72k", "its 40 minutes longer", "its 6000 more", "remind me in 40 minutes"]) assert.equal(bigSteps(line, offers), null, line);
  const army = ["my son wants to join the army", "im scared", "what do i say to him"];
  assert.match(bigSteps("he is 17 and already signed something", army), /Under 18.*written consent.*Delayed Entry.*877-447-4487/s);
  assert.doesNotMatch(bigSteps("he already signed", army), /Under 18/);
  assert.equal(bigSteps("he hasnt signed yet", army), null);
  assert.equal(bigSteps("he signed on friday", ["my son is joining the navy", "so proud of him"]), null);
  assert.match(carriedAnswer("how", ["my coworker smells bad", "should i tell him"], { tag: "en-US" }), /^Out loud.*HR to tell him/s);
});

test("what only sounds like one of them is left alone", () => {
  for (const [earlier, ask] of [
    [["i want to start running a business"], "how do i start"], [["i got two job offers", "what is the weather"], "what do i do"],
    [["my baby is tired all the time"], "what could it be"], [["im pregnant", "im tired all the time"], "what could it be"],
    [["we might move to another state for work"], "what do i do"], [["my son wants to join the soccer team"], "what do i say to him"],
    [["my friend is moving the couch"], "what do i do"], [["i want to learn guitar"], "what time is it"], [[], "what should i do first"],
  ]) assert.equal(bigSteps(ask, earlier), null, `${earlier.join(" / ")} / ${ask}`);
});

test("eight hours of sleep are not a bad night", () => {
  const tired = ["ive been feeling tired all the time", "i sleep 8 hours"];
  assert.match(carriedAnswer("what should i do", tired, { tag: "en-US" }), /blood test/);
  assert.match(carriedAnswer("what should i do", ["i slept 3 hours"], { tag: "en-US" }), /steal a good day/);
});

test("on the phone the first line gets a fitting question, and the reply to it the advice", () => {
  const advise = (text, earlier) => carriedAnswer(text, earlier, { small: true, tag: "en-US" });
  for (const [first, reply, one, two] of [
    ["my son wants to join the army", "im scared", /How old is he/, /^When you two talk, say that you're scared/],
    ["my best friend is moving away", "she lives next door", /when do they leave/, /^You stay close with a fixed day/],
    ["i want to learn guitar", "i have one in the attic", /a guitar at home/, /^Start with a song you love/],
    ["ive been feeling tired all the time", "i sleep 8 hours", /how do you sleep/, /blood test/],
    ["we might move to another state for work", "the kids dont want to", /everybody at home/, /^Tell them why/],
    ["my husband wants a third kid", "i dont", /And you, honestly/, /^There's no half a child/],
    ["my friend wants to start a business with me", "im not sure about it", /your stomach/, /^Not sure is a good place/],
    ["we just bought our first house", "we get the keys friday", /the keys already/, /^Before the boxes come/],
  ]) { assert.match(firstWords(first) ?? "", one, first); assert.match(secondWords(reply, [first], advise) ?? "", two, reply); }
});
