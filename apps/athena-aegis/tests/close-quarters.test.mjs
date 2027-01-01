import assert from "node:assert/strict";
import test from "node:test";
import { closeQuarters } from "../ui/close-quarters.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const talk = (...lines) => lines.map((line, at) => closeQuarters(line, lines.slice(Math.max(0, at - 4), at))), last = (...lines) => talk(...lines).at(-1);

test("Candy from Grandma, and an allergy that is no matter of taste", () => {
  assert.match(last("my mom keeps giving my kids candy", "i told her not to", "how do i say it without a fight"), /^Alone, not in front of the kids[^]*the candy gives me trouble[^]*Give her a yes/); assert.match(last("my mother in law gives my son peanut cookies", "hes allergic", "what do i say"), /^This one isn't about rules, it's about health/); assert.equal(last("my mom gives good hugs", "what do i say"), null);
});

test("A parent in a home: the answer goes with the question", () => {
  const no = last("i feel guilty for putting my dad in a home", "he cries when i leave", "did i do the wrong thing"); assert.match(no, /^No\. You made a hard decision[^]*ten minutes after you've gone[^]*his child, and not his nurse/); assert.match(last("i put my mom in a nursing home", "was it the right thing"), /^Yes\. You/); assert.match(last("we moved my grandma into assisted living", "how do i stop feeling guilty"), /^You made[^]*her family, and not her nurse/);
  assert.equal(last("i put my mom in a nursing home", "she has bruises", "did i do the wrong thing"), null); assert.equal(last("did i do the wrong thing"), null);
});

test("A child and the dark, a bad review", () => {
  assert.match(last("my kid is scared of the dark", "hes 5", "what helps"), /^Take it seriously[^]*night light[^]*in his own bed/); assert.match(last("my daughter is afraid of monsters", "how can i help her"), /To her the fear is real/); assert.equal(last("my son is scared of dogs", "what helps"), null);
  assert.match(last("i got a bad review at work", "my boss says im too slow", "what now"), /^Tonight, nothing[^]*took too long/); assert.equal(last("the restaurant got a bad review", "what now"), null);
});

test("A roommate and the dishes, a wife who isn't heard, a copied idea", () => {
  assert.match(last("my roommate never does the dishes", "i always end up doing them", "what do i say"), /"Can we talk about the dishes[^]*washes their own/); assert.match(last("my roommate never takes out the trash", "what do i do"), /about the trash[^]*one week, in turns/); assert.equal(last("my roommate doesnt pay rent", "what do i do"), null);
  assert.match(last("my wife says i dont listen", "i do listen", "what should i do"), /^You may hear every word, and she/); assert.match(last("my friend copied my wedding idea", "im so mad", "should i say something"), /^Sleep one night on it/);
});

test("First paint, first snow, money that never stays", () => {
  assert.match(last("i want to paint my bedroom", "ive never done it before", "what do i need"), /two gallons[^]*before 1978/); assert.match(last("im going to paint the bathroom", "what do i need"), /satin/); assert.equal(last("i want to paint a picture", "what do i need"), null);
  assert.match(last("its snowing and i have to drive to work", "i have never driven in snow", "any tips"), /Three times the usual distance[^]*exhaust pipe/); assert.equal(last("its snowing", "any tips"), null);
  const all = ["i want to save money but i always spend it", "i get paid on fridays"]; assert.match(parseQuickRequest("help me", new Date(2027, 0, 1), all[1], all, [], all).answer, /^Then don't let it get to you[^]*Friday morning/); assert.equal(last("i want to save 300 dollars", "what do i do"), null);
  for (const text of [...talk("my partner says i never listen", "what do i do"), ...talk("my child is scared of the dark", "what helps"), ...talk("my sister in law copied our wedding colors", "what do i do"), ...talk("i moved my wife into memory care", "am i a bad person")].filter(Boolean)) assert.doesNotMatch(text, /undefined|they (?:is|feels|tells|wants|wakes|calls)\b|they's/);
});

test("a cat on the table gets a better place, and no bait on the table", () => {
  for (const line of ["How can I keep my cat off the table?", "my cat keeps jumping on the counter", "how do i stop my cat from jumping on the kitchen table"]) assert.match(closeQuarters(line), /^Give them a better place, and make the table boring/, line);
  assert.match(closeQuarters("how do i stop him", ["my cat keeps getting on the table"]), /^Give him a better place/); assert.equal(closeQuarters("put the cat on the table of contents"), null); assert.equal(closeQuarters("how do i stop it", ["my timer is ringing"]), null);
});

test("basil lives one season and is repotted once", () => {
  assert.match(closeQuarters("how do i keep my basil alive"), /one season/); assert.match(closeQuarters("my basil keeps dying"), /too many plants in one pot/); assert.match(closeQuarters("when should i repot it", ["how do i keep my basil alive"]), /^Once, soon after you bring it home/); assert.match(closeQuarters("how often should i water it", ["my basil is dying"]), /^Go by the finger/);
  assert.equal(closeQuarters("when should i repot it", ["my orchid is dying"]), null); assert.equal(closeQuarters("can i keep basil pesto in the fridge"), null);
});
