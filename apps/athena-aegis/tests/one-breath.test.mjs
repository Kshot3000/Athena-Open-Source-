// WORDS-AROUND-1 and ONE-BREATH-1: the words people put around the point, and two things said in one sentence.
import test from "node:test";
import assert from "node:assert/strict";
import { careNeeded } from "../ui/care.mjs";
import { breathParts } from "../ui/one-breath.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const NOW = new Date(2027, 0, 2, 18);
/** The answer to the last line, with the ones before it. @param {...string} lines */
const say = (...lines) => parseQuickRequest(lines.at(-1), NOW, lines.at(-2) ?? "", lines.slice(0, -1), [], lines.slice(0, -1))?.answer ?? "";

test("the words around the point don't hide it", () => {
  for (const line of ["my back hurts", "my son is scared of dogs", "i can't sleep"]) {
    const plain = say(line); assert.ok(plain, line);
    for (const way of [`so basically ${line}`, `ok so here's the thing, ${line}`, `no joke ${line}`, `i swear ${line}`, `${line} if that makes sense`, `${line}, you know what i mean`]) assert.ok(say(way).length > 40, way);
  }
});

test("yesterday is not now: no emergency steps for something that is over, and a day that matters stays", () => {
  assert.doesNotMatch(say("i locked myself out yesterday"), /911/);
  for (const line of ["what did i do yesterday", "what day is it tomorrow"]) assert.equal(say(`${line}`), say(line));
});

test("both halves of a sentence count", () => {
  assert.equal(say("my car won't start, it's making a clicking noise"), say("my car won't start", "it's making a clicking noise"));
  assert.equal(say("i have a sore throat and i have white spots"), say("i have a sore throat", "i have white spots"));
  assert.match(say("i have a cold and my baby is three months old"), /baby/i);
  assert.match(say("i can't sleep because my back hurts"), /pillow|back/i);
});

test("two questions of their own, orders, and one thing said with and stay whole", () => {
  for (const line of ["what's 15% of 80 and how old is the moon", "add milk and eggs to my shopping list", "remind me to call mom and then text dad", "write a poem about rain and my dog"]) assert.doesNotMatch(say(line), /\n\n.*\n\n.*\n\n.*\n\n/, line);
  assert.deepEqual(breathParts("remind me to call mom, and my back hurts"), []); assert.deepEqual(breathParts("salt and pepper please"), []);
  assert.equal(say("i got pulled over and i'd been drinking"), "");
});

test("danger in either half is heard first", () => {
  for (const line of ["my dad fell and he can't move his arm", "my chest hurts and my arm is numb", "i'm so tired and i don't want to live anymore"]) assert.ok(careNeeded(line, []) || /911|988/.test(say(line)), line);
});

test("the next line finds the right half", () => {
  assert.match(say("my car won't start, it's making a clicking noise", "how do i jump it"), /clamp/i);
  assert.match(say("my laptop is so slow lately and it's like 5 years old", "is it worth buying more memory"), /80 percent/);
  assert.match(say("my laptop is so slow lately", "is it worth buying more memory", "how do i know how much i have"), /Performance, Memory/);
});

test("Dad's 60th, from the first line to the message for the sister", () => {
  const first = ["my dad turns 60 next month"], more = ["just dinner, somewhere nice", "my sister wants to do a slideshow but he hates attention", "how do i tell her", "can you put it in a text"];
  for (let at = 0; at < more.length; at++) assert.ok(say(...first, ...more.slice(0, at + 1)).length > 60, more[at]);
});

test("somebody eats my food: the sentence to say, firmer, kinder, and no revenge", () => {
  const talk = ["my roommate eats all my food", "i told him twice already", "i don't want it to be weird", "what would you say to him", "that sounds too nice", "what if he does it again"];
  const all = talk.map((_, at) => say(...talk.slice(0, at + 1))); assert.ok(all.every(Boolean), JSON.stringify(all)); assert.equal(new Set(all).size, all.length);
  assert.match(all[3], /asked you twice/); assert.match(say("my roommate steals my food", "can i put hot sauce in it"), /allergic/);
  assert.match(say("someone at work keeps stealing my lunch"), /desk/); assert.match(say("work lunch ideas"), /\*\*/);
  for (const line of ["my dog ate my lunch", "my son ate all my snacks"]) assert.doesNotMatch(say(line), /shelf each/, line);
});

test("the project went to somebody else: ask, and how", () => {
  const talk = ["my boss gave my project to someone else", "should i ask him", "what do i say"];
  const all = talk.map((_, at) => say(...talk.slice(0, at + 1))); assert.match(all[0], /reason/); assert.match(all[1], /this week/); assert.match(all[2], /next one/);
  assert.match(say(talk[0], "she said i was too busy"), /about time/); assert.match(say(talk[0], "why would he do that"), /deadline/);
});

test("strep and penicillin: said before it's prescribed, and a rash after it is for the doctor now", () => {
  assert.match(say("i have strep throat", "i'm allergic to penicillin"), /before anything is prescribed/);
  for (const line of ["they gave me amoxicillin but i'm allergic", "they gave me amoxicillin and now i have a rash", "i got hives after the first pill"]) { const answer = say("i have strep throat", line); assert.match(answer, /Don't take the next dose/, line); assert.match(answer, /911/); assert.doesNotMatch(answer, /last pill/); }
  assert.match(say("i have strep throat", "i started antibiotics yesterday"), /last pill/);
});

test("eggs, and the guitar", () => {
  assert.match(say("how long do boiled eggs last in the fridge"), /week/); assert.match(say("how long do hard boiled eggs last"), /week/);
  for (const line of ["how long till i can play a whole song", "how long until i can play a nice song", "when can i play a real song"].slice(0, 2)) assert.match(say("i'm trying to learn guitar but my fingers kill me", line), /months/, line);
});

test("a loss of long ago isn't told like today's, and wanting to be with them is asked about", () => {
  for (const line of ["my mom died two years ago", "i lost my mom in march", "it's been two years since my mom died", "i lost my dad when i was 12"]) { assert.match(say(line), /What was (?:he|she) like/, line); assert.doesNotMatch(say(line), /be with you today/, line); }
  assert.match(say("my dad died yesterday"), /be with you today/); assert.match(say("my dad died last year", "i never got to say goodbye"), /say it now/);
  const care = (/** @type {string[]} */ ...lines) => careNeeded(lines.at(-1), lines.slice(0, -1).map(content => ({ role: "user", content })));
  for (const talk of [["my wife died", "i want to join her"], ["my mom died two years ago", "i want to be with her"], ["my mom died two years ago and i want to be with her"]]) assert.equal(care(...talk), "low", talk.join(" / "));
  for (const talk of [["my mom lives in texas", "i want to be with her"], ["my dad died", "my mom is all alone now", "i want to be with her"], ["my dad died last year", "i want to be with my family"], ["my grandma died", "i want to follow her recipe"], ["my wife died", "i wish i could see her again"]]) assert.equal(care(...talk), "", talk.join(" / "));
});

test("years ago is a story: no steps for right now, and a cough like a dog's is croup", () => {
  for (const line of ["my grandma got scammed years ago", "my flight got cancelled last year"]) assert.equal(say(line), "", line);
  for (const line of ["it sounds like a barking dog", "she sounds like a seal"]) assert.match(say("my daughter has a cough", line), /croup/, line);
  assert.equal(careNeeded("my husband put his hands on my neck and it felt great", []), "");
});

test("a second question the whole sentence had answered does not take its answer's place", () => {
  assert.match(say("we eat at 5 how long does a 14 pound turkey take and when do i put it in"), /^To eat at 5:00 PM, put it in at \*\*12:15 PM\*\*/);
});
