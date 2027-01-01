import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { firstWords, parseQuickRequest } from "../ui/quick-answers.mjs";

test("What is only told gets the right first words, and the question that the talk goes on with", () => {
  for (const [line, says] of [
    ["my grandma wants to give me her house", /big and loving offer[^]*Does she still live there\?$/], ["My parents want to give us their house.", /Do they still live there\?$/],
    ["my neighbor plays loud music every night", /up the wall/], ["my boss texts me at 10 pm", /not the office\. Do you answer/], ["i gained 20 pounds since i quit smoking", /^First of all: you quit/],
    ["my best friend didnt invite me to her wedding", /hear it from her/], ["my friend keeps cancelling on me", /Do they come up with a new day/], ["my brother owes me 500 bucks", /asked him for it/],
    ["my son got a bad grade and lied about it", /How did you find out/], ["my daughter is failing math", /Does she not get it/], ["my daughter wants a phone", /How old is she/],
    ["i lent my brother my credit card", /Do you have it back/], ["i got a promotion and now my friends work for me", /today you write the schedule/], ["so i just retired", /^Congratulations/],
  ]) assert.match(firstWords(line) ?? "", says, line);
});

test("Questions, tasks, grief and a body in danger are not taken", () => {
  for (const line of ["should i quit my job", "my son wants a tattoo?", "my dog died this morning", "my dad died", "my dad is in the hospital", "i want to die", "i feel like nobody likes me", "my wife had a baby and cries all day", "my car wont start", "remind me that my mother in law is coming", "how do i propose to my girlfriend", "my baby keeps falling asleep", "i want to start a timer", "my friend is getting a cat", "i want to write a letter", "my son has a boy scout meeting", "my dad keeps calling me", "im pregnant and bleeding", "i want to quit my job because my boss touched me", "my son hits me", "i got fired up for the game"]) assert.equal(firstWords(line), null, line);
});

test("Every answer is short, ends with a question and bends its words to the person", () => {
  const words = ["my wife says i dont listen", "my husband lost his job", "my kid is being bullied", "my friend is getting divorced", "my teenager is failing math", "my niece got suspended from school", "my grandpa is 90 and still drives", "my parents keep giving my kids candy", "my mom keeps falling", "my kid got suspended", "my kid is going to college", "my partner lost their job", "my kid wants a dog"].map(line => firstWords(line)).filter(Boolean);
  for (const said of words) { assert.ok(said.length < 200, said); assert.match(said, /\?$/); assert.doesNotMatch(said, /hers arg/); assert.doesNotMatch(said, /\b(?:does|was|has|is) they\b|\bthey (?:says|drives|has|is)\b|undefined/i, said); }
});

test("The phone asks it after every tool, and never for a child, a document or a big brain", () => {
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"), at = app.indexOf("const opener="), line = app.slice(at, app.indexOf("\n", at));
  assert.ok(at > app.indexOf("const quickRequest=") && at > app.indexOf("const pcRequest=")); for (const part of ['platform==="android"', "!childHere", "?.document", "firstWords(said"]) assert.ok(line.includes(part), part);
  assert.equal(parseQuickRequest("my grandma wants to give me her house", new Date(2027, 0, 1), "", []), null);
});
