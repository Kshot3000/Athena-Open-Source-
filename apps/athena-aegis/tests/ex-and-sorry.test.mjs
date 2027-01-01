import test from "node:test";
import assert from "node:assert/strict";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const NOW = new Date(2027, 0, 1, 21), says = (text, ...earlier) => parseQuickRequest(text, NOW, earlier.at(-1) ?? "", earlier)?.answer ?? "";

test("an old love that won't go away gets an answer that stays with it", () => {
  for (const said of ["I wonder what my ex is doing", "does my ex still think about me"]) assert.match(says(said), /^I can't know that, and not knowing/, said);
  for (const said of ["I miss my ex", "I can't stop thinking about my ex", "I'm still not over my ex"]) assert.match(says(said), /^Of course you do/, said);
  assert.match(says("3 months", "I miss my ex"), /still fresh/); assert.match(says("it's been two years", "I miss my ex"), /still has a grip/); assert.match(says("about a year", "I miss my ex"), /^A year is when/);
  assert.match(says("should I text my ex"), /what do you hope comes back/); assert.match(says("I already did", "should I text my ex"), /no disaster/); assert.match(says("I saw my ex with someone else"), /^Ouch/);
  for (const said of ["my ex won't let me see my kids", "I miss my dog", "my ex owes me money"]) assert.doesNotMatch(says(said), /Of course you do|hope comes back|^Ouch/, said);
});
test("saying sorry: what you did, whose fault it was, and no if", () => {
  for (const [said, o] of [["I don't know how to tell her I'm sorry", "her"], ["how do I apologize to my brother", "him"], ["I need to apologize to my wife for yelling at her", "her"], ["what's the best way to apologize to a friend", "them"]]) assert.match(says(said), new RegExp(`^Short, and about ${o}, not about you[\\s\\S]*your fault[\\s\\S]*"but" and "if"`), said);
  assert.match(says("how do I say sorry to them"), /They have a right/);
});
