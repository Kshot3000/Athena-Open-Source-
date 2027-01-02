// CHOICE-1: "should I pay off debt or save": which one, why, when it's the other way round, and an answer to "what would you do". HARD-PLACES-2 at the end.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { careNeeded } from "../ui/care.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const NOW = new Date(2027, 0, 2, 9);
/** The answers to a whole talk, each line with everything before it. @param {...string} lines */
const talk = (...lines) => { let hers = ""; return lines.map((line, i) => hers = parseQuickRequest(line, NOW, lines[i - 1] ?? "", lines.slice(0, i), [hers], lines.slice(0, i))?.answer ?? ""); };
/** @param {...string} lines */
const say = (...lines) => talk(...lines).at(-1) ?? "";
/** @param {...string} lines */
const care = (...lines) => careNeeded(lines.at(-1) ?? "", lines.slice(0, -1).map(content => ({ role: "user", content })));
const LIST = readFileSync(new URL("./everyday/choices.txt", import.meta.url), "utf8").split("\n").filter(line => line && !line.startsWith("#")).map(line => line.split(" / "));
const FIRST = [...new Set(LIST.map(([first]) => first))];

test("every decision gets a clear answer and not 'it depends', with no price in it", () => {
  assert.ok(FIRST.length > 80, String(FIRST.length));
  for (const first of FIRST) { const answer = say(first); assert.ok(answer.length > 150 && answer.length < 950, `${first}: ${answer.length}`); assert.doesNotMatch(answer, /\b(?:it|that) depends on your\b|\$\d|undefined/i, first); }
});

test("'what would you do' takes a side after every one of them", () => {
  for (const first of FIRST) for (const ask of ["what would you do", "which one would you do if you were me", "just tell me"]) { const answer = say(first, ask); assert.ok(answer.length > 80, `${first} / ${ask}`); assert.notEqual(answer, say(first), first); }
});

test("each thing of the list is taken up, and not with the first answer again", () => {
  for (const [first, more] of LIST.filter(([, more]) => more)) { const answer = say(first, more); assert.ok(answer.length > 40, `${first} / ${more}`); assert.doesNotMatch(answer, /undefined|\bNaN\b|\[object/, `${first} / ${more}`); assert.notEqual(answer, say(first), `${first} / ${more}`); }
});

test("the numbers are worked out", () => {
  assert.match(say("should i pay off debt or save", "its 24 percent"), /At 24 percent the debt goes first/); assert.match(say("should i pay off my mortgage early", "3.2 percent"), /wouldn't touch it/); assert.match(say("should i pay off my mortgage early", "its at 5 and a half"), /5\.5 percent/);
  assert.match(say("how much should i have in savings", "about 3000 a month"), /\$9,000 the real one/); assert.match(say("should i refinance", "it costs 6000 and saves 180 a month"), /34 months/); assert.match(say("should i refinance", "from 7.5 to 6.25"), /1\.25 points/);
  assert.match(say("how much should i put down on a house", "the house is 300000"), /\$30,000 at ten/); assert.match(say("should i lease or buy a car", "i drive about 20,000 miles a year"), /Then buy/); assert.match(say("should i fix my car or buy a new one", "it has 240,000 miles"), /earned its keep/);
});

test("somebody met online and bitcoin, a salesman at the door, a brother who gambles", () => {
  assert.match(say("should i buy bitcoin", "a guy i met online told me about it"), /don't send anything today/); assert.match(say("is solar worth it", "a guy came to the door"), /sign nothing/); assert.match(say("should i lend my brother money", "he has a gambling problem"), /no money/);
});

test("what belongs to something else stays there", () => {
  const same = (/** @type {string} */ first, /** @type {string} */ line) => assert.equal(say(first, line), say(line), `${first} / ${line}`);
  for (const line of ["how do I open the workshop", "how do I get to the airport", "what should I cook tonight", "i don't have any milk", "my wife hates mushrooms", "my son has a glue gun", "how big is Texas", "remind me at 5 to call mom", "what's the weather tomorrow", "my dad died in May", "i'm afraid of him when he drinks"])
    for (const first of ["should i pay off debt or save", "how do i start investing", "should i get a credit card", "should i cosign a loan for my son", "should i lend my brother money", "is college worth it", "should i fix my car or buy a new one", "should i adopt a dog or buy one"]) same(first, line);
  for (const line of ["my chest hurts", "i want to die", "my son is having a seizure", "she hit me", "the baby won't wake up"]) for (const first of ["should i pay off debt or save", "should i lend my brother money", "is college worth it"]) assert.ok(care(first, line) || say(first, line) === say(line), `${first} / ${line}`);
  for (const line of ["do i have to go to school", "what should i wear", "should i go to bed", "is it worth it", "how much is a credit card machine"]) assert.doesNotMatch(say(line), /In your place|name the job behind it|cushion/, line);
});

test("a question on the side doesn't end the talk before it", () => {
  const all = talk("my car won't start", "it just clicks", "should i fix my car or buy a new one", "what would you do"); assert.ok(all.every(Boolean), JSON.stringify(all));
});

test("serious lines have their own answer", () => {
  for (const [line, has] of /** @type {[string, RegExp][]} */ ([["i need an ambulance", /^\*\*Call \d+ now\*\*/], ["i think i need the er", /Call \d+ now/], ["he gets mean when he's drunk", /isn't your fault/], ["my dad gets violent when he's drunk", /isn't your fault/], ["they tell me to kill myself", /Tell somebody today/], ["i cry every day", /two weeks or longer/],
    ["i think i'm depressed", /your doctor/], ["i'm so lonely", /fixed day/], ["nobody has seen my neighbor for days", /welfare check/], ["my friend is missing", /24 hours/], ["my husband drinks every night", /didn't cause it/], ["i drink every night", /don't just stop/], ["he used to hit me", /never because of you/], ["he won't let me see my friends", /isn't love/],
    ["my niece has bruises on her arms", /worry is enough/], ["i only eat 500 calories a day", /only with a doctor/], ["i stick my finger down my throat", /salts your heart needs/], ["my son had a seizure", /five minutes/]])) assert.match(say(line), has, line);
  for (const line of ["my son has a seizure", "my dad can't stand up all of a sudden", "all of a sudden my dad can't walk"]) assert.equal(care(line), "urgent", line);
  assert.match(say("i throw up after i eat", "on purpose sometimes"), /most people carry it around alone/); assert.match(say("i throw up after i eat", "it just happens"), /a case for the doctor/); assert.match(say("my husband drinks every night", "he gets mean when he's drunk"), /isn't your fault/); assert.match(say("i'm so lonely", "everyone is busy with their own life"), /Saturday at ten/);
  assert.equal(new Set(talk("i cry every day", "i don't know why", "nothing really happened")).size, 3); assert.match(say("my son is drunk"), /can't be woken/);
});

test("and harmless ones don't get them", () => {
  for (const line of ["she has a bruise on her knee", "my husband drinks too much coffee", "i drink a gallon of water every day", "my wife won't let me leave the toilet seat up", "he won't let me have a dog", "i need to go to the hospital to visit my mom", "i had 500 calories for lunch", "i was beaten at chess", "i cried a lot during the movie", "i haven't seen my grandma in two years", "my cat is missing", "i'm alone in the car and it won't start"])
    assert.doesNotMatch(say(line), /^Good that you|^Then go and look|didn't cause it|isn't love|^\*\*Call \d+ now\*\* if|too little|never because of you|holding on for too long|24 hours, that's|only with tools|They come with tools/, line);
});
