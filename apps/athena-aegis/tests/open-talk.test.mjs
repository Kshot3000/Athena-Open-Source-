import assert from "node:assert/strict";
import test from "node:test";
import { openTalk } from "../ui/open-talk.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

import { helpKind, withDiet } from "../ui/everyday-help.mjs";
const last = (...lines) => openTalk(lines.at(-1), lines.slice(-5, -1)), same = (...lines) => assert.equal(last(...lines), null, lines.join(" / "));

test("A mini stroke that is over still goes to the hospital today", () => {
  assert.match(last("my mom had a mini stroke"), /^I'm sorry, that's a scare[^]*go to an emergency room now, also if she feels completely fine/); assert.match(last("my mom had a mini stroke", "she says shes fine now", "should she see a doctor"), /^Yes, today, also if she feels fine/); assert.match(last("i think i had a tia"), /Don't drive yourself/);
  same("what is a mini stroke"); same("my dad had a mini stroke years ago"); same("my mom had a cold", "should she see a doctor");
});

test("Hard sentences: firing, a smell, a wedding too far, a first period", () => {
  assert.match(last("i have to fire someone tomorrow", "ive never done it", "how do i say it"), /today is your last day/); assert.match(last("i have to lay off my assistant", "its the budget, i feel bad", "what do i say"), /cutting your position/);
  assert.match(last("my coworker smells bad", "everyone talks about it", "should i tell him"), /^Yes, one person, alone[^]*How well do you know him/); assert.match(last("my sister is getting married and i cant afford the trip", "she will be so hurt", "how do i tell her"), /^Early, by phone[^]*She may be hurt/);
  assert.match(last("my daughter got her first period", "im a single dad", "what do i say"), /as normal as a loose tooth[^]*You don't have to be a woman/); assert.doesNotMatch(last("my daughter got her first period", "what do i say"), /You don't have to be a woman/);
});

test("The lent card: lock it, and no false report", () => {
  const said = last("i lent my brother my credit card", "now theres 900 dollars on it", "what do i do"); assert.match(said, /^First stop it[^]*Don't report it as stolen if it wasn't[^]*\$150 every month/); same("i gave my brother my card number for the library", "what do i do");
});

test("Dreams, a messy house, a hidden phone, hair, vegan, a teenager's phone", () => {
  assert.match(last("i keep having the same nightmare", "i wake up sweating", "what does it mean"), /^Most likely no secret message[^]*Change it/); same("my son has the same nightmare every night", "what does it mean");
  assert.match(last("my house is a mess all the time", "i have two little kids", "how do i keep up"), /you choose/); assert.match(last("my boyfriend hides his phone", "what should i do"), /^That's an awful feeling, and I can't tell you whether it's true/); same("i think my boyfriend is cheating", "im scared of him", "what should i do");
  assert.match(last("im thinking about dyeing my hair at home", "its dark brown and i want blonde", "is that a bad idea"), /yes, a bad one/); same("im dyeing my hair red", "is that a bad idea");
  const green = parseQuickRequest("where do i start", new Date(2027, 0, 1, 12), "i dont know how to cook without meat", ["i want to go vegan", "i dont know how to cook without meat"], [], ["i want to go vegan", "i dont know how to cook without meat"])?.answer; assert.match(green, /vitamin B12/); assert.doesNotMatch(green, /scrambled/); assert.doesNotMatch(last("i want to go vegetarian", "i dont know how to cook without meat", "where do i start"), /oat or soy milk/);
  assert.match(last("my teenager wont get off his phone", "i took it away and he screamed at me", "did i overreact"), /^No\.[^]*drops his friends/); assert.match(last("my teenager wont get off his phone", "i took it away and he screamed at me", "what do i do"), /^A limit is your job/); same("my phone wont charge", "what do i do");
});

test("A sign proves nothing, and a phone somebody can't put down is not broken", () => {
  const sign = last("i think my boyfriend is cheating", "he hides his phone"); assert.match(sign, /By itself it proves nothing/);
  assert.match(last("i think my boyfriend is cheating", "he hides his phone", "what should i do"), /^Then ask\.[^]*Ask, don't search[^]*tonight\.$/); same("he hides his phone"); same("i think my boss is cheating at golf", "he comes home late");
  for (const line of ["my teenager wont get off his phone", "my husband wont put his phone away", "my son wont stop playing on his computer", "my kid wont give back my tablet"]) assert.equal(helpKind(line), "", line);
  for (const line of ["my phone wont charge", "my tv wont turn on", "my toilet wont stop running", "my laptop wont stop playing sounds"]) assert.equal(helpKind(line), "fix", line);
});

test("Vegan stays vegan in the next line", () => {
  const said = (first, line) => withDiet([{ role: "user", content: first }, { role: "assistant", content: "Good." }, { role: "user", content: line }], line).at(-1).content;
  assert.match(said("i want to go vegan", "i dont know how to cook without meat"), /dish is vegan: no meat, poultry, fish, eggs/); assert.match(said("i want to eat better", "i dont know how to cook without meat"), /vegetarian/); assert.match(said("im not going vegan", "what can i cook without meat"), /is vegetarian/);
});
