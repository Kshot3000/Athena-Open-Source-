// CARRIED-1, SAME-TABLE-1: what was said a few lines before belongs to the question.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { carried, carriedAnswer, withCarried } from "../ui/carried.mjs";
import { withDiet } from "../ui/everyday-help.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { noteFromSentence } from "../ui/memory-proposals.mjs";

const talk = lines => lines.flatMap((content, at) => [{ role: "user", content }, ...at < lines.length - 1 ? [{ role: "assistant", content: "All right." }] : []]);
const kind = (...lines) => carried(talk(lines), lines.at(-1)), sent = (beside, ...lines) => beside(talk(lines), lines.at(-1)).at(-1).content;

test("somebody ill who asks whether to go is told how long to stay home", () => {
  for (const [want, ...lines] of [["airway", "I think I have the flu", "should I still go to my mom's birthday"], ["airway", "my son has a fever", "can he go to school tomorrow"], ["gut", "we all threw up last night", "can we still have people over for dinner"],
    ["strep", "I have strep", "when can I go back to work"], ["airway", "I have covid, can I visit my grandma"]]) assert.equal(kind(...lines), want, lines.join(" / "));
  assert.match(sent(withCarried, "I think I have the flu", "should I still go to my mom's birthday"), /no fever for 24 hours without medicine/);
  for (const lines of [["I got my flu shot", "should I go to the gym"], ["what's the difference between a cold and the flu", "should I go to the store"], ["I have the flu", "should I go to the doctor"], ["I have a cold", "I feel better now", "can I visit my mom"],
    ["I have a cold", "what should I watch"], ["I'm cold", "should I go inside"], ["he has a cold beer", "can I come"], ["my dog has diarrhea", "can I go out"]]) assert.equal(kind(...lines), "", lines.join(" / "));
});
test("a first run is a minute long, not a few miles", () => {
  for (const lines of [["I want to start running"], ["I want to start running", "I'm 45 and pretty out of shape"], ["I want to start running", "how often"], ["I want to start running", "what shoes"]]) assert.equal(kind(...lines), "running", lines.join(" / "));
  for (const lines of [["how do I start running the server"], ["I want to start running a business", "how often should I post"], ["I want to start running", "what's the weather tomorrow"], ["I want to start running", "tell me a joke"]]) assert.equal(kind(...lines), "", lines.join(" / "));
});
test("a guest's diet stays with the dish named in another line", () => {
  const diet = (...lines) => /no beef, pork/.test(sent(withDiet, ...lines)), plan = ["I'm making lasagna tonight", "my sister is coming over, she's vegetarian"];
  assert.ok(diet(...plan)); assert.ok(diet(...plan, "what could I swap the meat for")); assert.ok(diet(...plan, "what's a good movie for after", "what could I serve with the lasagna"));
  assert.ok(!diet(...plan, "what's a good movie for after")); assert.ok(!diet(...plan, "she can't make it after all", "what could I serve with the lasagna")); assert.ok(!diet("my sister is vegetarian")); assert.ok(!diet("I had pizza", "what is a vegetarian"));
});
test("tonight's supper is no note for good", () => {
  for (const said of ["I'm making lasagna tonight", "I'm making pasta", "I'm making pancakes for breakfast", "I'm working on a report today"]) assert.equal(noteFromSentence(said), null, said);
  for (const said of ["I'm writing a book", "I'm making a video game", "I'm planning a trip to Rome", "I'm learning Spanish"]) assert.ok(noteFromSentence(said), said);
});
test("the app puts them beside the question", () => assert.match(readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"), /withCarried\(withEverydayHelp\(messages,question\),question\)/));

test("ill, the app itself says to stay home, and what to tell them", () => {
  const says = (...lines) => carriedAnswer(lines.at(-1), lines.slice(0, -1), { small: false, tag: "en-US" }), flu = ["I think I have the flu", "should I still go to my mom's birthday"];
  assert.match(says(...flu), /^I'd stay home this time\. The flu .*24 hours without medicine.*A call today/s); assert.match(says(...flu, "she's 78"), /kindest thing you can do for her\. At 78, the flu/);
  assert.match(says(...flu, "what do I tell her"), /come down with the flu, .*sorry to miss it/); assert.match(says(flu[0], "what do I tell my boss"), /staying home today/); assert.match(says("my son has a fever", "can he go to school tomorrow"), /^I'd keep them home/);
  assert.match(says("we all threw up last night", "can we still have people over for dinner"), /^I'd call it off.*two whole days/s); assert.match(says("I have strep", "when can I go back to work"), /antibiotic for a full day/); assert.match(says("I have covid, can I visit my grandma"), /COVID passes/);
  for (const lines of [[flu[0], "can I have ice cream"], [flu[0], "can I go for a walk"], [flu[0], "can I work from home"], [flu[0], "should I call my mom"], ["should I go to my mom's birthday"], [...flu, "what's a good movie"], [flu[0], "I'm fine again", "can I visit my mom"]]) assert.equal(says(...lines), null, lines.join(" / "));
  assert.match(parseQuickRequest(flu[1], new Date(2027, 0, 1), "", flu).answer, /stay home/);
});
test("on the phone the words for a landlord, a boss and a wedding come from the app, on a PC from her model", () => {
  const rent = ["my landlord wants to raise my rent by 300 dollars"], boss = ["my boss yelled at me in front of everyone"], toast = ["my best friend asked me to be the maid of honor", "we met in kindergarten"];
  for (const [want, ...lines] of [[/in writing first, often 30/, ...rent, "can he just do that"], [/smaller raise.*don't offer to move out/s, ...rent, "what should I say to him"], [/raised your voice at me/, ...boss, "should I say something tomorrow"], [/Three to five minutes/, ...toast, "how long should the speech be"], [/known the bride since we met in kindergarten/, ...toast, "help me start it"]]) {
    assert.match(carriedAnswer(lines.at(-1), lines.slice(0, -1), { small: true, tag: "en-US" }), want); assert.equal(carriedAnswer(lines.at(-1), lines.slice(0, -1), { small: false }), null);
    const beside = small => withCarried(talk(lines), lines.at(-1), "en-US", small).at(-1).content; assert.ok(beside(false).length > lines.at(-1).length + 50); assert.equal(beside(true), lines.at(-1));
  }
  for (const lines of [rent, [...rent, "I've lived here 6 years"], [...rent, "tell me a joke"], boss, ["I want to raise the rent for my tenants", "how do I tell them"], [...toast, "what dress should I wear"]]) assert.equal(carriedAnswer(lines.at(-1), lines.slice(0, -1), { small: true }), null, lines.join(" / "));
});
