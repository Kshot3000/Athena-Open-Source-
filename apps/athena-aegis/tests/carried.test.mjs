// CARRIED-1, SAME-TABLE-1: what was said a few lines before belongs to the question.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { carried, withCarried } from "../ui/carried.mjs";
import { withDiet } from "../ui/everyday-help.mjs";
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
