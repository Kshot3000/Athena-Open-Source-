import assert from "node:assert/strict";
import test from "node:test";
import { carriedAnswer } from "../ui/carried-answer.mjs";
import { near } from "../ui/life-turns.mjs";
import { nextSteps } from "../ui/next-steps.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const over = (reader, ...lines) => lines.map((line, at) => reader(line, lines.slice(Math.max(0, at - 4), at)));
const talk = (...lines) => over((line, earlier) => nextSteps(line, earlier, { tag: "en-US" }), ...lines), quick = (...lines) => over((line, earlier) => parseQuickRequest(line, new Date(2027, 0, 1), earlier.at(-1) ?? "", earlier, [], earlier)?.answer ?? null, ...lines);

test("Locked out, and a child alone inside comes before every locksmith", () => {
  const [out, flat, kid] = quick("i locked myself out", "its my apartment", "my kid is inside");
  assert.match(out, /is a child alone inside[^]*call 911 now[^]*whole price/); assert.match(flat, /building manager first/); assert.match(talk("i locked myself out", "my kid is inside", "shes 3 and she is crying")[2], /^Is 911 on the way/); assert.match(talk("i locked myself out", "the baby is inside", "hes not answering")[2], /hear nothing at all/); assert.match(kid, /^Call 911 now and say a child is alone inside[^]*keep talking/);
  assert.match(nextSteps("my baby is still inside", ["im locked out of my house"], { tag: "en-GB" }), /^Call 999 now/); assert.match(talk("we are locked out", "the stove is still on")[1], /^Call 911 now and say the stove/);
  assert.match(talk("i got locked out of my house and my toddler is inside")[0], /a child is alone inside/); assert.match(talk("im locked out of my house its freezing")[0], /^Ugh/);
  for (const lines of [["im locked out of my house", "how does the baby get in there"], ["im locked out of my facebook", "my kid is inside"], ["i locked myself out of my account"]]) assert.equal(talk(...lines).at(-1), null, lines.at(-1));
});

test("A deer, and a roof with no money for it", () => {
  const [, car, first] = talk("i hit a deer", "im ok but the car is not", "what do i do first"); assert.match(car, /have it towed/); assert.match(first, /Out of the traffic[^]*Call the police, 911 if/); assert.doesNotMatch(first, /555/);
  const [, rain, broke] = talk("my roof is leaking", "its raining hard", "i cant afford a roofer"); assert.match(rain, /stay off the roof/); assert.match(broke, /landlord's job[^]*Call 211/);
  assert.equal(talk("my roof is leaking", "we cant pay the rent this month")[1], null); assert.equal(talk("my roof is leaking", "it's raining in Paris")[1], null); assert.doesNotMatch(nextSteps("i cant afford it", ["my roof is leaking"], { tag: "en-GB" }), /211/);
});

test("A ticket, and ten miles over", () => {
  const [, fight, ten] = talk("i got a speeding ticket", "should i fight it", "i was only going 10 over"); assert.match(fight, /Don't pay yet[^]*traffic school/); assert.match(ten, /^That won't win it[^]*With 10 over/);
  assert.match(talk("i got a parking ticket", "should i just pay it")[1], /no sign, a broken meter/); for (const line of ["how much do i pay a year for netflix", "do I have to pay taxes", "should i pay off my credit card or save"]) assert.equal(talk("i got a speeding ticket", line)[1], null, line);
});

test("A friend's divorce, a puppy's teeth, a child on the way", () => {
  assert.match(talk("my best friend is getting divorced", "hes a mess", "what can i do for him")[2], /pizza[^]*gone quiet around him[^]*988/);
  const [, need, bites] = talk("were getting a puppy tomorrow", "what do we need", "he keeps biting my hands"); assert.match(need, /same food it eats now/); assert.match(bites, /let your hand go limp[^]*ignore him for half a minute/);
  for (const line of ["add milk to my shopping list", "what do I have to do today", "I have a habit of biting my nails", "what do I need to buy for pancakes"]) assert.equal(talk("we got a puppy", line)[1], null, line);
  const [, scared, first] = talk("my wife is pregnant", "im kind of scared", "what should i do first"); assert.match(scared, /^Of course you are/); assert.match(first, /first appointment[^]*400 to 800 micrograms/);
  for (const line of ["im scared of my husband", "im scared ill hurt my baby", "what do i say"]) assert.equal(talk("my wife is pregnant", line)[1], null, line); assert.equal(talk("my wife is pregnant", "shes bleeding", "what should i do")[2], null);
});

test("A tattoo at 16, work for two hands, and a mechanic with too much time", () => {
  assert.match(talk("my son wants a tattoo", "hes 16", "what do i tell him")[1], /^Then he can't just walk in[^]*18, or a parent/); assert.match(talk("my son wants a tattoo and hes only 16", "what do i tell him")[1], /^At 16 you have the law on your side[^]*he should hear/); assert.match(talk("my son wants a tattoo", "hes 16", "what do i tell him")[2], /^Don't start with no/); assert.match(talk("my daughter wants a tattoo", "shes 19", "should i let her")[2], /^Don't start with no/);
  assert.match(talk("im 24 and i dont know what to do with my life", "i hate my job", "i like working with my hands")[2], /apprenticeship\.gov/); assert.equal(talk("i like working with my hands")[0], null);
  const [, bored, was] = talk("i just retired", "now im bored", "i used to be a mechanic"); assert.match(bored, /What did you do before/); assert.match(was, /Repair caf/); assert.equal(talk("i just retired", "the kids are bored")[1], null);
});

test("A child who likes cheese, and ten minutes to find the keys", () => {
  assert.match(talk("my grandson wont eat vegetables")[0], /No fight at the table[^]*15 tries[^]*What does he like/); assert.match(talk("my kids hate vegetables")[0], /What do they like/); assert.equal(talk("my son wont eat vegetables or drink anything")[0], null);
  assert.match(talk("my grandson wont eat vegetables", "hes 5", "he likes cheese")[2], /melted cheese[^]*15 times/); for (const line of ["my brother really likes cheese", "she doesnt eat eggs or vegetables", "can i eat pasta"]) assert.equal(talk("my kid wont eat vegetables", line)[1], null, line);
  assert.match(talk("i cant find my keys", "i looked everywhere", "i need to leave in 10 minutes")[2], /two more minutes/); assert.equal(talk("i need to leave in 10 minutes")[0], null);
});

test("A bare \"what do I do\" belongs to the last thing said", () => {
  assert.equal(talk("i hit a deer", "i have a headache", "what should i do")[2], null); assert.ok(near(["my dog died", "he was old", "what now"], /died/)); assert.ok(!near(["my dog died", "play some music", "what now"], /died/));
});

test("They are part of what the app answers by itself", () => assert.match(carriedAnswer("should i fight it", ["i got a speeding ticket"], { tag: "en-US" }), /Don't pay yet/));
