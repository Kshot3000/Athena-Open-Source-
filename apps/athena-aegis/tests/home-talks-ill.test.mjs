// AFTER-CARE-1: what is asked after "I burned my hand", "I hit my head", "my son is throwing up".
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { careNeeded } from "../ui/care.mjs";
import { parseQuickRequest, petNext } from "../ui/quick-answers.mjs";

const NOW = new Date(2027, 0, 2, 18);
/** @param {...string} lines */
const say = (...lines) => parseQuickRequest(lines.at(-1), NOW, lines.at(-2) ?? "", lines.slice(0, -1))?.answer ?? "";

test("each line of the list gets an answer of her own", () => {
  const list = readFileSync(new URL("./everyday/after-care.txt", import.meta.url), "utf8").split("\n").filter(line => line && !line.startsWith("#"));
  assert.ok(list.length > 450, String(list.length));
  const none = list.filter(each => { const [first, next] = each.split(" / "); return !say(first, next) && !careNeeded(next, [{ role: "user", content: first }]); });
  assert.deepEqual(none, []);
});

test("what is an emergency is called one", () => {
  for (const lines of [
    ["i hit my head", "i see double"], ["my baby hit his head", "his eyes look weird"], ["i hit my head", "i dont remember falling"], ["my son bumped his head at school", "he seems confused"],
    ["my nose is bleeding", "i feel dizzy"], ["i got stung by a bee", "my throat feels tight"], ["a wasp stung me", "my lips are swelling"], ["my dad got stung by a wasp", "he's dizzy"],
    ["my kid swallowed a coin", "she's drooling"], ["my tooth hurts", "i cant open my mouth and i cant swallow"], ["i have a headache", "my neck is stiff"], ["my baby has a cold", "she's 4 months old"],
  ]) assert.match(say(...lines), /911/, lines.join(" / "));
  for (const lines of [
    ["my kid swallowed a coin", "maybe it was a battery"], ["my toddler swallowed a marble", "maybe it was a magnet"], ["my toddler swallowed a marble", "she's coughing"], ["my grandma hit her head", "she's on blood thinners"],
    ["my son is throwing up", "it was green"], ["i burned my arm with hot water", "it's turning white"], ["i cut my finger", "i cant feel the tip"], ["i twisted my ankle", "my toes are numb"], ["i burned my hand", "it's on my face too"],
    ["a wasp stung me", "in the mouth"], ["i cut my hand on broken glass", "its been bleeding for 20 minutes"],
  ]) assert.match(say(...lines), /emergency room|911/i, lines.join(" / "));
  assert.match(say("my dog ate chocolate", "she's shaking"), /^\*\*To a vet right now/);
});

test("no ibuprofen after a knock on the head, also when the headache came later", () => {
  for (const lines of [["i hit my head", "can i take ibuprofen"], ["my son bumped his head at school", "can i give him motrin"], ["i hit my head", "i have a headache", "what can i take"], ["i hit my head", "i have a headache", "can i take advil"]]) {
    assert.match(say(...lines), /acetaminophen/i, lines.join(" / ")); assert.match(say(...lines), /no ibuprofen|Better not today/i, lines.join(" / "));
  }
  assert.match(say("i have a headache", "what can i take"), /Ibuprofen \(Advil\)/);
});

test("small children get their own answer", () => {
  assert.match(say("my baby has diarrhea", "since yesterday"), /^\*\*Under a year old, call the doctor today/);
  assert.match(say("my son is throwing up", "can i give him imodium"), /^\*\*No, not without the doctor/);
  assert.match(say("my baby has a bad cough", "can she have honey"), /before the first birthday|Under 1 year never/);
  assert.match(say("my daughter has a cough", "she's 2"), /no cough medicine/);
  assert.match(say("my baby hit his head", "he's 8 months"), /^\*\*Under a year old, call the doctor now/);
});

test("the number of days decides", () => {
  assert.match(say("i have a bad cough", "for 3 weeks"), /^\*\*Three weeks is the line/); assert.match(say("i have a bad cough", "since monday"), /That's early/);
  assert.match(say("my nose is bleeding", "its been 10 minutes"), /still normal/); assert.match(say("my nose is bleeding", "its been half an hour"), /^\*\*Then go to an emergency room now/);
  assert.match(say("i have a headache", "for 3 days"), /call a doctor today or tomorrow/); assert.match(say("my son is throwing up", "for 2 days"), /call the doctor today/);
});

test("a first sentence in other words gets the answer of the plain one", () => {
  assert.match(say("i woke up with a sore throat"), /throat/); assert.equal(say("my wisdom tooth hurts"), say("my tooth hurts"));
  assert.match(say("my kid got stung by a bee"), /^\*\*Look at them first/);
  for (const line of ["how do bees sting", "write a story about a boy who burned his hand", "why do i get a cold every winter"]) assert.notEqual(say(line), say("i have a cold"), line);
});

test("everyday lines in between stay what they are", () => {
  for (const first of ["i cut my finger", "my nose is bleeding", "i got stung by a bee", "i sprained my ankle", "i have a cold", "i have a headache", "my son is throwing up", "i have a bad cough", "my dog ate chocolate", "i burned my hand"]) {
    for (const line of ["open maps", "how long do i cook rice", "how do i get to the airport", "how long is a pomodoro", "when does it get dark tomorrow", "how do i get rid of this popup", "should i get a cat or a dog", "does my son have an egg allergy", "how long until my wife's birthday", "clear my afternoon", "how do i write a good email", "why is my computer so slow", "i have a dentist appointment on monday at 2", "sign a pdf", "no it's fine forget it", "my computer has a virus"])
      assert.equal(say(first, line), say("i like the sea", line), `${first} / ${line}`);
  }
});

test("the same words never come twice", () => {
  const first = say("i cut my finger", "its pretty deep"); assert.ok(first); assert.notEqual(say("i cut my finger", "its pretty deep", "its really deep"), first);
});

test("a pet that ate something: each line says more, and the vet stays first", () => {
  const first = "my dog ate chocolate", said = ["he's 20 pounds", "it was dark chocolate", "he seems fine", "should i make him throw up", "he threw up", "the vet is closed"].map(line => petNext(line, [first]));
  assert.equal(new Set(said).size, said.length); for (const each of said) assert.match(each, /vet/i);
  assert.equal(petNext("open maps", [first]), ""); assert.equal(petNext("he's 20 pounds", []), "");
});
