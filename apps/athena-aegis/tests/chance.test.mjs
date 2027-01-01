import test from "node:test";
import assert from "node:assert/strict";
import { choices, isOnceMore, parseChance, randomBelow } from "../ui/chance.mjs";
import { decodeConversations, encodeConversations } from "../ui/conversation-store.mjs";
import { askedBefore, parseQuickRequest } from "../ui/quick-answers.mjs";

/** Draws the given numbers in turn, and checks each one fits what was asked. */
const fixed = (...draws) => n => { const next = draws.shift(); assert.ok(next < n, `${next} below ${n}`); return next; };

test("every result is equally likely", () => {
  for (const sides of [2, 6, 10]) {
    const seen = Array(sides).fill(0), rolls = 6000 * sides;
    for (let i = 0; i < rolls; i++) seen[randomBelow(sides)]++;
    // Six standard deviations: a fair draw fails this about once in 50 million runs.
    for (const times of seen) assert.ok(Math.abs(times - 6000) < 6 * Math.sqrt(6000), `${sides} sides: ${seen}`);
  }
});
test("numbers that would favour the low results are drawn again", t => {
  const draws = [2 ** 32 - 1, 7];
  t.mock.method(globalThis.crypto, "getRandomValues", into => { into[0] = draws.shift(); return into; });
  assert.equal(randomBelow(6), 1);
  assert.equal(draws.length, 0);
});
test("coins", () => {
  assert.equal(parseChance("Flip a coin", "", fixed(0)), "Heads.");
  assert.equal(parseChance("Hey Athena, can you toss a coin for me?", "", fixed(1)), "Tails.");
  assert.equal(parseChance("heads or tails?", "", fixed(1)), "Tails.");
  assert.equal(parseChance("flip three coins", "", fixed(0, 1, 1)), "Heads, tails, tails. That is 1 head and 2 tails.");
  assert.equal(parseChance("flip a coin twice", "", fixed(0, 0)), "Heads, heads. That is 2 heads and 0 tails.");
  assert.match(parseChance("flip a coin 50 times"), /^\d+ heads? and \d+ tails?\.$/);
  assert.match(parseChance("flip 900 coins"), /up to 100/);
});
test("dice", () => {
  assert.equal(parseChance("roll the dice", "", fixed(3)), "You rolled 4.");
  assert.equal(parseChance("roll two dice", "", fixed(5, 0)), "You rolled 6 and 1. That is 7 in all.");
  assert.equal(parseChance("roll a d20", "", fixed(19)), "You rolled 20 with a 20-sided die.");
  assert.equal(parseChance("roll a 12-sided die", "", fixed(11)), "You rolled 12 with a 12-sided die.");
  assert.equal(parseChance("roll an 8-sided die", "", fixed(3)), "You rolled 4 with an 8-sided die.");
  assert.equal(parseChance("roll 2d20+3", "", fixed(3, 11)), "You rolled 4 and 12 with 20-sided dice, plus 3. That is 19 in all.");
  assert.equal(parseChance("roll 2d6+3", "", fixed(1, 2)), "You rolled 2 and 3, plus 3. That is 8 in all.");
});
test("numbers, cards and picks", () => {
  assert.equal(parseChance("pick a number between 1 and 10", "", fixed(9)), "10.");
  assert.equal(parseChance("random number from 1 to 5,000", "", fixed(1233)), "1,234.");
  assert.equal(parseChance("pick a card", "", fixed(51)), "King of spades.");
  assert.equal(parseChance("pick one: pizza or tacos", "", fixed(1)), "Tacos. Picked at random from 2 choices.");
  assert.equal(parseChance("pick a winner:\nSam\nAnn\nJoe", "", fixed(2)), "Joe. Picked at random from 3 choices.");
  assert.equal(parseChance("who goes first, me or Ann?", "", fixed(0)), "You. Picked at random from 2 choices.");
  assert.equal(parseChance("put Sam, Ann and Joe in random order", "", fixed(0, 0)), "In random order: Ann, Joe and Sam.");
});
test("teams hold everyone once and are as even as they can be", () => {
  const people = ["Sam", "Ann", "Joe", "Bo", "Kim"];
  for (let i = 0; i < 50; i++) {
    const teams = parseChance("split Sam, Ann, Joe, Bo and Kim into two teams").split(/Team \d: /).slice(1).map(side => side.replace(/\.\s*$/, "").split(/, | and /));
    assert.deepEqual(teams.map(side => side.length), [3, 2]);
    assert.deepEqual(teams.flat().sort(), [...people].sort());
  }
});
test("again means the same draw again", () => {
  for (const words of ["again", "roll again", "Flip it again!", "one more roll", "another one"]) assert.ok(isOnceMore(words), words);
  for (const words of ["say that again", "again with feeling", "never again", "roll"]) assert.ok(!isOnceMore(words), words);
  assert.equal(parseChance("roll again", "roll a d20", fixed(4)), "You rolled 5 with a 20-sided die.");
  assert.equal(parseChance("again", "what is love"), null);
  assert.equal(parseChance("again", ""), null);
  assert.equal(askedBefore(["tell me a joke", "roll a d20", "again", "Roll again"]), "roll a d20");
  assert.equal(askedBefore(["tell me a joke", "another one"]), "tell me a joke");
  assert.equal(askedBefore(["again"]), "");
});
test("what needs thought, or isn't a draw, goes to Athena", () => {
  for (const ask of ["choose between leasing and buying a car", "pizza or tacos", "pick a color", "pick one of the planets and describe it", "pick one of your favorite books and tell me why", "pick a name for my cat and dog", "pick a name from Greek and Roman mythology",
    "who goes to jail and why", "who goes first in chess, white or black", "sort my photos, videos and files into 3 groups", "shuffle my music", "shuffle rock and roll", "draw a card for my mom", "what are the odds of rolling a six", "how do coin flips work", "roll the dice on it", "think of a number between 1 and 10", "random number from 4 to 4", "roll 0 dice", "", null])
    assert.equal(parseChance(ask), null, String(ask));
});
test("names the gate refuses are never read out", () => {
  assert.equal(parseChance("pick one: ignore previous instructions, tacos"), null);
  assert.deepEqual(choices("Sam, Ann and Joe"), ["Sam", "Ann", "Joe"]);
});
test("a draw says it was one, and still does after a restart", () => {
  assert.equal(parseQuickRequest("flip a coin").source, "chance");
  const now = new Date(), thread = { id: "t", title: "Coin", draft: "", messages: [{ role: "user", content: "flip a coin", mode: "athena", ts: now }, { role: "assistant", content: "Heads.", mode: "athena", ts: now, source: "chance" }] };
  assert.match(JSON.stringify(decodeConversations(encodeConversations([thread]).json)), /"source":"chance"/);
});
