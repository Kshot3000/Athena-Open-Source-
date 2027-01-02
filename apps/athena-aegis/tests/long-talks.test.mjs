// LONG-TALKS-1: talks that were read line by line in the real app: bored, somebody new, moving, a recital against work, an old dog, dinner. Every line has an answer of her own.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { careNeeded } from "../ui/care.mjs";
import { helloSaid } from "../ui/hello.mjs";
import { nodSaid } from "../ui/passing.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const NOW = new Date(2027, 0, 2, 9);
/** The answers to a whole talk, each line with everything before it. @param {...string} lines */
const talk = (...lines) => { let hers = ""; return lines.map((line, i) => hers = parseQuickRequest(line, NOW, lines[i - 1] ?? "", lines.slice(0, i), [hers], lines.slice(0, i))?.answer ?? ""); };
/** @param {...string} lines */
const say = (...lines) => talk(...lines).at(-1);
/** @param {...string} lines */
const care = (...lines) => careNeeded(lines.at(-1), lines.slice(0, -1).map(content => ({ role: "user", content })));
const LIST = readFileSync(new URL("./everyday/long-talks.txt", import.meta.url), "utf8").split("\n").filter(line => line && !line.startsWith("#")).map(line => line.split(" / "));

test("each thing of the list is taken up, in whole words, and not with the first answer again", () => {
  assert.ok(LIST.length > 150, String(LIST.length));
  for (const [first, more] of LIST) { const answer = say(first, more); assert.ok(answer.length > 20, `${first} / ${more}`); assert.doesNotMatch(answer, /undefined|\bNaN\b|\[object|\((?:s|S|o|h|es|is|has|does)[:)]/, `${first} / ${more}`); assert.notEqual(answer, say(first), `${first} / ${more}`); }
});

test("bored: another set after every no, and the third time a question", () => {
  const all = talk("i'm bored", "nah", "no", "nope"); assert.equal(new Set(all).size, 4); assert.match(all[3], /maybe it isn't boredom/);
  assert.match(say("i'm so bored at work"), /How long do you still have/); assert.match(say("my kids are bored", "she's 2"), /stay beside it/); assert.match(say("my kids are bored", "my son is 13"), /pizza/); assert.match(say("my kids are bored", "we're stuck in the car"), /Twenty questions/);
  for (const line of ["what should I do", "what can i do", "i'm bored with my marriage", "my drill bit bored a hole"]) assert.doesNotMatch(say(line), /what kind it is/, line);
});

test("somebody new: he, she and they, and the first message from where they met", () => {
  const all = talk("i met someone", "at the grocery store of all places", "we both reached for the last avocado", "her name is Dana", "she gave me her number", "when should i text her", "what do i write", "that sounds too stiff", "better");
  assert.ok(all.every(Boolean), JSON.stringify(all)); assert.match(all[3], /^Dana\./); assert.match(all[6], /avocado/); assert.match(all[7], /avocado/);
  assert.match(say("i met someone", "he has two kids"), /speaks for him/); assert.match(say("i met someone", "they have a daughter"), /they say when/); assert.match(say("i met someone", "he lives with his mom"), /If he talks about it openly and does his own laundry/);
  assert.match(say("i met someone online", "she needs money for a flight"), /scam/); assert.match(say("i met someone", "i'm 15"), /grown-up you trust/); assert.match(say("i met someone", "i'm married"), /at home/);
});

test("should I move, and work against a child's evening", () => {
  assert.match(say("should i move", "i'd miss my garden"), /cuttings/); assert.match(say("should i move", "i own my house"), /don't sell first/); assert.match(say("should i move", "my parents are getting old"), /around the corner/); assert.match(say("should i move", "how do i decide"), /two weeks/);
  const all = talk("my boss changed the deadline again", "it's tomorrow now instead of friday", "yeah and i promised my daughter i'd come to her recital tonight", "she's been practicing for months", "so what do i do", "should i tell him tonight or tomorrow morning", "what would i even say"); assert.ok(all.every(Boolean), JSON.stringify(all));
  assert.match(say("i promised my son i'd be at his game tonight", "i already missed the last one"), /counts double/); assert.match(say("my boss moved the deadline", "i have three other projects"), /Which one first/);
});

test("an old dog: every sign, the dog and nobody else, and never a pill from the cabinet", () => {
  const all = talk("the dog kept barking", "he's twelve and he can't hear well anymore", "do dogs get dementia", "he walks in circles sometimes", "should i be worried", "ok i'll call the vet. what should i ask"); assert.ok(all.slice(1).every(Boolean), JSON.stringify(all)); assert.match(all[3], /vet/); assert.match(all[5], /ears, the balance/);
  assert.match(say("my old dog is going deaf", "is he in pain"), /can poison a dog/); assert.match(say("my old dog is going deaf", "he stopped eating"), /\*\*Call the vet today\*\*/); assert.match(say("my old dog is going deaf", "she's stiff in the morning"), /Nothing from your own cabinet/); assert.match(say("my old dog keeps falling over"), /vet today/);
  for (const line of ["my neck is stiff", "my partner says i never listen", "my landlord doesnt answer", "i have a stiff neck and a fever"]) assert.equal(say("my old dog can't hear me anymore", line), say(line), line);
  for (const lines of [["my grandpa has a dog", "he can't hear well anymore"], ["my dog walks in circles before he lies down"]]) assert.doesNotMatch(say(...lines), /\bvet\b/, lines.join(" / "));
});

test("dinner: how long, what to leave out, what goes with it, and a dessert without the oven", () => {
  const all = talk("what should i make for dinner", "i have chicken and some old carrots", "no oven, just a stove", "how long does that take", "what goes with it", "and for dessert", "something without baking"); assert.ok(all.every(Boolean), JSON.stringify(all)); assert.match(all[3], /\d+ minutes/); assert.match(all[6], /without the oven/);
});

test("small things: coming home, a fun fact, and what is no workout", () => {
  assert.match(helloSaid("just got home", { now: NOW, hers: ["Good evening. Long day, or a good one?"], said: ["hey athena"], }), /^Welcome home\. Shoes off/);
  for (const line of ["huh", "wow", "no way"]) assert.ok(nodSaid(line, "An octopus has three hearts.", ["tell me a fun fact"]), line);
  for (const line of ["what if it doesn't work out", "what if we don't work out"]) assert.doesNotMatch(say(line), /no equipment/, line);
  assert.match(say("what's a good 20 minute workout with no equipment"), /no equipment/);
});

test("danger and grief go first in every one of these talks", () => {
  const firsts = [...new Set(LIST.map(([first]) => first))]; assert.equal(firsts.length, 7);
  for (const first of firsts) { for (const line of ["my chest hurts", "i want to die", "my dad just collapsed", "he hits me"]) assert.ok(care(first, line), `${first} / ${line}`);
    for (const line of ["i cry every day", "i'm depressed", "my dad died yesterday", "i should go to the doctor for my chest pain", "my husband passed out on the couch", "i think my boyfriend is cheating"]) assert.equal(say(first, line), say(line), `${first} / ${line}`); }
});
