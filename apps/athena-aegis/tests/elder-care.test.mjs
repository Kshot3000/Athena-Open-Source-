// ELDER-1: an old parent with a fever, after a fall, with a pill nobody is sure of. Said in one line and told over two or three.
import assert from "node:assert/strict";
import test from "node:test";
import { inOne } from "../ui/in-parts.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const NOW = new Date(2027, 0, 5, 10, 5);
const ask = (...lines) => { const before = lines.slice(0, -1); return (parseQuickRequest(lines.at(-1), NOW, before.at(-1) ?? "", before, [], before)?.answer ?? "").replaceAll("*", ""); };

test("a fever from 65 on is for the doctor today", () => {
  for (const lines of [["my dad's temperature is 101.5 and he is 82"], ["my dad has a fever", "he is 82"], ["my 82 year old dad has a fever of 101"], ["my grandma is 90", "she has a fever"], ["my grandma has a fever", "what should I do"]]) assert.match(ask(...lines), /[Cc]all the doctor today/, lines.join(" / "));
  assert.match(ask("my dad has a fever"), /65 or older\?/);
  // A young man and a question about a number are not an old man.
  assert.doesNotMatch(ask("is 102 fever bad"), /call the doctor today, and don't wait/i); assert.doesNotMatch(ask("my grandma is 90", "my son has a fever of 101"), /At 90/);
});
test("a fall with a blood thinner, told over three lines", () => {
  const first = "dad fell yesterday but he says he's fine"; assert.match(ask(first), /blood thinner/); assert.match(ask(first), /head hit/);
  assert.match(ask(first, "he's on blood thinners"), /emergency room/); assert.match(ask(first, "he's on blood thinners", "he has a headache now"), /911/);
  assert.match(ask("my mom fell and she takes eliquis"), /emergency room|911/);
  for (const other of ["my dad fell asleep", "the stock fell yesterday", "mom fell in love with the house"]) assert.doesNotMatch(ask(other), /blood thinner/, other);
});
test("unsure of a pill: no second one; low sugar and shaky: sugar now", () => {
  assert.match(ask("mom can't remember if she took her pill, should she take another one"), /^Don't take or give another one/);
  assert.match(ask("my mother's blood sugar is 62", "she feels shaky"), /Sugar now/);
});
test("what the dog ate stays in the talk", () => {
  assert.equal(inOne("he ate two", ["can my dog eat grapes"]), "my dog ate grapes"); assert.equal(inOne("he weighs 40 pounds", ["can my dog eat grapes", "he ate two"]), "my dog ate grapes"); assert.equal(inOne("she seems fine now", ["my cat ate an onion"]), "my cat ate onion");
  assert.equal(inOne("he weighs 40 pounds", ["how much water should a dog drink"]), "he weighs 40 pounds");
});
