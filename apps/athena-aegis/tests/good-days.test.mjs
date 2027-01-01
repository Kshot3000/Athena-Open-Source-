import { test } from "node:test";
import assert from "node:assert/strict";
import { goodDays } from "../ui/good-days.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
const last = (...lines) => goodDays(lines.at(-1), lines.slice(0, -1));

test("GOOD-DAYS-1: eight talks that aren't about trouble", () => {
  for (const [lines, want] of [
    [["whats a good hobby for someone like me"], /^Depends on what you're missing/],
    [["whats a good hobby", "im 60 and retired"], /the best time for it/],
    [["whats a good hobby", "im 60 and retired", "i dont like sports"], /half the list is gone\. And you have something now.*mornings/],
    [["whats a good hobby", "i hate sports"], /^Good, then half the list is gone\. {2}?My three/],
    [["i got a promotion today", "i get to lead a team", "im nervous about it"], /^Good\. The ones who aren't nervous/],
    [["i got promoted", "what do i do first"], /^First listen, for two weeks/],
    [["i want to lose 20 pounds", "i hate the gym", "where do i start"], /20 pounds are about 3 to 5 months[^]*No gym needed, ever/],
    [["how do i lose weight"], /^With one thing[^]*talk to your doctor first/],
    [["my wife is mad at me", "i forgot to pick up the kids", "what do i do"], /^Two apologies[^]*to your wife[^]*Show her the alarm[^]*She doesn't need flowers, she needs/],
    [["i forgot to pick up my son", "how do i fix it"], /to the other one[^]*They don't need flowers, they need/],
    [["my best friend from school found me on facebook", "we havent talked in 30 years", "what do i write"], /^Short, warm/],
    [["my dad is turning 80", "any ideas"], /^At 80 [^]*knows him[^]*His first house[^]*What does he love/],
    [["ideas for an 80th birthday"], /knows them[^]*they take to bed[^]*What do they love/],
    [["the power went out", "its dark and im alone", "how long will it last"], /outage map[^]*not quite alone/],
    [["the power went out", "how long will it last"], /medical device/],
  ]) assert.match(last(...lines) ?? "", want, lines.join(" / "));
});

test("GOOD-DAYS-1: lunch alone again, and what comes after", () => {
  assert.match(last("i ate lunch alone again"), /^That's a long half hour/);
  assert.match(last("i feel like nobody likes me", "i ate lunch alone again"), /^Again\./);
  assert.match(last("nobody likes me", "whats wrong with me"), /^Nothing that I can see/);
  assert.match(last("i ate lunch alone", "what should i do"), /^Small, and with one person/);
});

test("GOOD-DAYS-1: what only sounds like it", () => {
  for (const lines of [
    ["half the christmas lights are out", "how long will it last"], ["bedroom light is off", "how long will it last"], ["make a card for my mom's 70th birthday", "any ideas"],
    ["im 15 and want to lose 20 pounds", "where do i start"], ["my dog needs to lose 10 pounds", "where do i start"], ["im pregnant", "how do i lose weight"],
    ["is it ok to eat dinner alone"], ["my cat ate alone"], ["write a story where nobody likes me"], ["what do i do"], ["im nervous"], ["whats a good hobby shop near me"],
  ]) assert.equal(last(...lines), null, lines.join(" / "));
});

test("GOOD-DAYS-1: in the app's own order, and never ahead of somebody in danger", () => {
  const answer = parseQuickRequest("where do i start", new Date(), "i want to lose 20 pounds", ["i want to lose 20 pounds"]);
  assert.match(JSON.stringify(answer ?? ""), /With one thing, not with everything/);
});

test("GOOD-DAYS-1: one or two lines later", () => {
  for (const [lines, want] of [
    [["whats a good hobby", "i dont like sports", "birds sound nice"], /^Good choice[^]*binoculars[^]*Tomorrow morning/],
    [["whats a good hobby", "i dont like sports", "birds sound nice", "what do i need"], /^\*\*To begin: a window/],
    [["whats a good hobby", "baking"], /heavy pot/],
    [["i got promoted", "im nervous about it", "the people"], /^Then you're worried about the right thing/],
    [["i got promoted", "theyre older than me"], /^Then they have what you don't/],
    [["i want to lose 20 pounds", "where do i start", "mostly soda"], /ten teaspoons/],
    [["i want to lose 20 pounds", "where do i start", "mostly soda", "i cant stop drinking it"], /^Of course not, it's sugar/],
    [["i want to lose 20 pounds", "where do i start", "mostly beer"], /without a doctor/],
    [["my friend from school found me", "we havent talked in 30 years", "what do i write", "we used to skip class and go fishing"], /think of how we used to skip class and go fishing\./],
    [["i ate lunch alone again", "a while"], /^Then it's not one bad day/], [["i ate lunch alone again", "i started a new job two months ago"], /^Ah, that explains a lot/],
    [["my dad is turning 80", "any ideas", "he loves trains"], /the whole day: trains[^]*heritage railways/],
  ]) assert.match(last(...lines) ?? "", want, lines.join(" / "));
  for (const lines of [["mostly soda"], ["i cant stop"], ["whats a good hobby", "what do i need"], ["the people"], ["we used to go fishing"], ["my dad is turning 80", "he loves trains"], ["a while"], ["i want to lose 20 pounds", "where do i start", "i cant stop drinking it"]]) assert.equal(last(...lines), null, lines.join(" / "));
});
