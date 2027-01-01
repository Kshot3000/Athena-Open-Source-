// THAT-SAID-2, VISITS-APART-1, TOLD-LIFE: what leans on the sentence before, and what was told a while ago.
import assert from "node:assert/strict";
import test from "node:test";
import { parseMemoryCommand } from "../ui/athena-memory.mjs";
import { parseCalendarRequest } from "../ui/calendar-source.mjs";
import { parseListRequest } from "../ui/lists.mjs";
import { thatSaid } from "../ui/that-said.mjs";
import { moreSaid } from "../ui/that-said-more.mjs";
import { parseToldAsk } from "../ui/told.mjs";
import { splitAsks } from "../ui/two-asks.mjs";

const NOW = new Date(2027, 0, 5, 10, 5), FLIGHT = "I put it on your calendar: Flight to Denver, on Friday, January 22 from 6:15 am to 7:15 am.", LEE = "I put it on your calendar: Mom: appointment with Dr. Lee, on Thursday, January 21 from 10:40 am to 11:40 am.";
const on = (said, before, answer = "") => moreSaid(said, before.at(-1), before, answer, NOW);

test("two meetings of one day are two entries, in the working half of the day", () => {
  const parts = splitAsks("I have a 9:30 with Dana and a 2pm with the design team today", NOW), made = parts.map(part => parseCalendarRequest(part, NOW));
  assert.deepEqual(made.map(each => [each.title, each.when.start.getHours(), each.when.start.getMinutes()]), [["Meeting with Dana", 9, 30], ["Meeting with the design team", 14, 0]]);
  assert.deepEqual(splitAsks("I have a meeting with Dana at 11:30 and the dentist at 3 today", NOW), ["add meeting with Dana to my calendar today at 11:30 am", "add dentist to my calendar today at 3 pm"]);
  for (const one of ["I have a headache and a 5 page paper today", "I have a meeting with Dana and Bob at 3 today", "I have a 10 minute break and a 2 hour class today", "I have a 9:30 with Dana and a 2pm with the team"]) assert.equal(splitAsks(one, NOW), null, one);
  // Said at 10:05: it has begun, it is not at half past nine at night. A dinner at 9:30 is.
  assert.equal(parseCalendarRequest("I have a meeting with Dana at 9:30 today", NOW).when.start.getHours(), 9); assert.equal(parseCalendarRequest("put dinner with Amy on my calendar today at 9:30", NOW).when.start.getHours(), 21);
});
test("what stands on the calendar a moment ago", () => {
  assert.deepEqual(on("when should I be at the airport", ["I'm flying to Denver on the 22nd at 6:15 am"], FLIGHT), { say: "my flight is at 6:15 am, when should i be at the airport" }); assert.ok(on("when should I be at the airport", ["x"], "17 days until Flight to Denver, on Friday, January 22 from 6:15 am to 7:15 am.")); assert.equal(on("when should I be at the airport", ["x"], LEE), null);
  assert.deepEqual(on("remind me the night before", ["x"], LEE), { say: "remind me on January 20 at 7 pm about mom's appointment with Dr. Lee the next day at 10:40 am" });
});
test("a job told, the trash, a tablet, and a bare remind me", () => {
  const filter = "I changed the furnace filter today";
  assert.deepEqual(on("remind me to change it every 3 months", [filter, "when did I change the furnace filter"]), { say: "remind me to change the furnace filter every 3 months" }); assert.equal(on("remind me to call him tomorrow", [filter]), null);
  assert.deepEqual(on("remind me", ["trash goes out every tuesday night"]), { say: "remind me every tuesday at 7 pm that trash goes out" }); assert.equal(on("remind me", ["I like the trash can"]), null);
  assert.match(on("remind me", ["the vet said 1 tablet every 12 hours for 10 days", "how many tablets is that"]).reply, /8 am and 8 pm/);
  assert.deepEqual(on("remind her at 8 in the morning", ["my mom takes her blood pressure pill at 8 and her cholesterol pill at night"]), { say: "remind me every day at 8 am about mom's blood pressure pill" });
  assert.deepEqual(on("remind me a week before", ["x"], "They last **45 days**, until Friday, February 19, if the first one is today. Ask for the refill a week before."), { say: "remind me a week before February 19 to get the refill" });
});
test("a number read out is known in the chat and kept only when asked", () => {
  const two = ["what's my confirmation number", "it's QX7P2L"]; assert.match(on(two[1], two.slice(0, 1)).reply, /as long as we are in this chat/);
  assert.match(on("what was my confirmation number", two).reply, /QX7P2L/); assert.deepEqual(on("remember that", two), { say: "remember that my confirmation number is QX7P2L" }); assert.equal(on("it's raining", ["what's my confirmation number"]), null);
});
test("a birthday with its year, blood pressure of yesterday, another clock", () => {
  const born = ["mom's birthday is march 3 1944"]; assert.match(on("how old will she be", born).reply, /83.*Wednesday, March 3, 2027/); assert.match(on("what day of the week is it", born).reply, /Wednesday/); assert.equal(on("how old is he", born), null); assert.equal(on("what day is it", born), null);
  assert.deepEqual(thatSaid("yesterday it was 138 over 85", ["mom's blood pressure was 142 over 88 this morning"]), { say: "is a blood pressure of 138 over 85 normal" });
  assert.deepEqual(thatSaid("what about 9am Tokyo", ["convert 3pm London time to my time"]), { say: "convert 9am Tokyo time to my time" });
});
test("asked later: who, when and what, read back as it was told", () => {
  const facts = ["my mom takes her blood pressure pill at 8 and her cholesterol pill at night", "Lisa is picking up mom on thursday", "Client wants the blue version, budget is 12k, deadline Feb 10", "I changed the furnace filter today"].map((text, at) => ({ text, ts: +NOW - at * 6e4 })), told = ask => parseToldAsk(ask, facts, NOW)?.answer ?? "";
  for (const [ask, want] of [["when did I change the furnace filter", "I changed the furnace filter"], ["who's picking her up", "Lisa"], ["when does she take the cholesterol one", "at night"], ["what was the budget again", "Budget is 12k"], ["when's the deadline", "Deadline Feb 10"]]) assert.ok(told(ask).includes(want), `${ask}: ${told(ask)}`);
  for (const ask of ["when did I change the oil", "who is running for president", "what's the weather", "what's the capital"]) assert.equal(told(ask), "", ask);
});
test("take notes, and a list that is put together", () => {
  assert.match(JSON.stringify(parseMemoryCommand("take notes: client wants the blue version")), /client wants/i); assert.doesNotMatch(JSON.stringify(parseMemoryCommand("take notes") ?? ""), /remember/);
  for (const said of ["put a shopping list together: milk, eggs", "put together a grocery list: milk, eggs", "I need a shopping list: milk, eggs"]) assert.deepEqual(parseListRequest(said)?.items, ["milk", "eggs"], said);
  assert.equal(parseListRequest("put my shopping list on the fridge"), null);
});
