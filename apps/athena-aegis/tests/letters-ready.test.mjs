// LETTER-READY-1: the letters everybody writes stand at once, with nothing made up and a blank where something is missing.
import test from "node:test";
import assert from "node:assert/strict";
import { readyLetter } from "../ui/letters-ready.mjs";
import { letterReal } from "../ui/letter-real.mjs";

const has = (ask, ...parts) => { const text = readyLetter(ask); assert.ok(text, `no letter: ${ask}`); assert.doesNotMatch(text, /undefined|null|\[\]|\$\{/, ask); for (const part of parts) assert.ok(text.includes(part), `${ask}\n${text}\nwants: ${part}`); return text; };

test("the landlord, the boss, the school", () => {
  has("write an email to my landlord that the heater is broken since monday", "Subject: Heater is broken", "has been broken since Monday", "[your address]", "[your name]");
  has("Send an email to my landlord about the broken heater.", "is broken");
  has("write a letter to my landlord, we have no hot water for 3 days", "no hot water", "for 3 days");
  has("email my boss that im sick and cant come in today", "I'm sick and can't come in today.");
  has("write an email to my boss asking for friday off", "Could I take Friday off?");
  has("email my son's teacher that he'll be out tomorrow with a cold", "[your son's name] won't be in school tomorrow. He has a cold.");
  has("write a letter to my sons teacher, hes sick with the flu until friday", "until Friday. He has the flu.");
  has("write an email to the school that tommy will be out tomorrow", "Tommy won't be in school tomorrow");
  has("write a two weeks notice", "My last day will be [");
});

test("neighbors, lost bags, thanks and what is only passed on", () => {
  has("write a letter to my neighbor about their dog barking at night", "Your dog barks a lot at night");
  has("write an email to the airline about my lost bag", "[flight number]");
  has("email sarah that lunch is at noon", "Hi Sarah,", "Lunch is at noon.");
  has("email mom and dad that we land at 6", "Dear Mom and Dad,");
});

test("what needs more than a fixed letter stays with her model", () => {
  for (const ask of ["write a letter to my mom", "write a letter to my landlord about the heating and put it in a word document", "write an email to Bob saying I am late and remind me at 5", "write an email to my landlord that the heater is broken and he doesnt answer my calls", "write an email to my landlord that the heater is broken, i need it fixed by monday", "write a serious letter to my landlord about the broken heater", "how do I write a letter to my landlord", "write a poem about my landlord", "what is a letter of complaint", "read my email", "write a letter to my landlord in spanish", ""]) assert.equal(readyLetter(ask), "", ask);
});

test("BLANK-NAMED-1: what is told afterwards goes into the blanks", () => {
  const start = "email my son's teacher that he'll be out tomorrow with a cold", messages = [{ role: "user", content: start }, { role: "assistant", content: letterReal(start, { messages: [], raw: start }).reply }];
  const told = line => letterReal(line, { messages, raw: line })?.reply ?? "";
  assert.match(told("his name is Leo"), /Subject: Leo tomorrow[\s\S]*Leo won't be in school[\s\S]*\[your name\]/);
  assert.match(told("the teachers name is mrs lopez"), /Dear Mrs\. Lopez,/);
  assert.match(told("my name is Ana"), /Ana$/);
  const heat = "write an email to my landlord that the heater is broken", home = [{ role: "user", content: heat }, { role: "assistant", content: readyLetter(heat) }];
  assert.match(letterReal("my address is 12 oak street apt 4", { messages: home, raw: "my address is 12 oak street apt 4" }).reply, /The heater at 12 Oak Street Apt 4 is broken\./);
});

test("with a mail account linked the mail card writes it, and her owner's name stands under it", () => {
  const ask = "write an email to my boss asking for friday off";
  assert.ok(!letterReal(ask, { messages: [], raw: ask, linked: true })?.reply?.startsWith("Subject:"));
  assert.match(letterReal(ask, { messages: [], raw: ask, owner: "Dana" }).reply, /Dana$/);
});

test("a name told with its title stands in the letter", () => {
  has("write a letter to my sons teacher Ms. Smith, hes sick with the flu until friday", "Dear Ms. Smith,");
  has("email my daughter's teacher mrs jones that she is sick today", "Dear Mrs. Jones,");
  has("write an email to my landlord Mr. O'Brien that the heater is broken", "Dear Mr. O'Brien,");
  has("write an email to my professor Dr. Lee asking for an extension on my essay", "Dear Dr. Lee,");
  has("write a letter to my sons teacher, hes sick with the flu until friday", "Dear [teacher's name],");
});
