// HOME-TALKS-1: what comes after the first answer in everyday talks at home.
import test from "node:test";
import assert from "node:assert/strict";
import { homeTalk } from "../ui/home-talks.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const NOW = new Date(2027, 0, 1, 14);
const last = (...lines) => parseQuickRequest(lines.at(-1), NOW, lines.at(-2) ?? "", lines.slice(0, -1))?.answer ?? "";
test("a flat tire: the nuts are loosened on the ground, and nobody changes it on a highway", () => {
  for (const line of ["i have a spare", "ive never done this", "I have a spare in the trunk"]) assert.match(last("i got a flat tire", line), /[Ll]oosen (?:each nut|the nuts)[\s\S]*(?:still on the ground|before you lift)/, line);
  assert.match(last("i got a flat tire", "im on the highway"), /don't change it there/); assert.match(last("i got a flat tire", "i dont have a spare"), /sealant[\s\S]*Don't drive on the flat/);
});
test("a weak battery is no broken phone, and a swollen one is a danger", () => {
  assert.match(last("my phone keeps dying"), /nearly always the battery/); assert.match(last("my phone keeps dying", "its 3 years old"), /most likely just the battery/);
  assert.match(last("my phone keeps dying", "its 3 years old", "should i get a new one or a new battery"), /^A new battery[\s\S]*swollen battery can catch fire/); assert.match(last("my phone keeps dying", "its 6 years old", "should i get a new one or a new battery"), /^That hangs on the updates/);
});
test("a burned pot is cleaned, and burned food is saved as before", () => {
  assert.match(last("i burned the bottom of my pot"), /comes clean/); assert.match(last("i burned the bottom of my pot", "its stainless steel"), /baking soda[\s\S]*never together with vinegar/); assert.match(last("i burned the bottom of my pot", "its stainless steel", "i dont have baking soda"), /coarse salt[\s\S]*never mix vinegar with bleach/);
  assert.match(last("i burned the bottom of my pot", "cast iron"), /rusts/); assert.match(last("I burned the bottom of the soup"), /don't scrape the bottom/);
});
test("no heat: in writing, then the city, then warm without an oven", () => {
  const first = last("how do i ask my landlord to fix the heat"), second = last("how do i ask my landlord to fix the heat", "hes ignoring me"), third = last("how do i ask my landlord to fix the heat", "hes ignoring me", "its been 2 weeks");
  assert.match(first, /In writing/); assert.match(second, /311[\s\S]*Don't just stop paying/); assert.match(third, /Never the oven[\s\S]*carbon monoxide/);
});
test("the other talks go on where they were", () => {
  for (const [lines, want] of [[["the sink is clogged", "i tried the plunger"], /bucket right under the bend[\s\S]*Not in the same sink/], [["the sink is clogged", "i tried the plunger", "no i dont have a snake"], /wire hanger/], [["the sink is clogged", "the toilet too"], /main pipe/],
    [["my neighbor keeps parking in front of my driveway", "i already asked him nicely"], /picture every time/], [["my neighbor keeps parking in front of my driveway", "what should i say this time"], /I've asked you nicely/], [["my neighbor keeps parking in front of my driveway", "he got really angry"], /no more talks at the door/],
    [["whats a good first car for my daughter", "around 8 thousand"], /enough for a good one. Keep about a tenth of it back for tires/], [["whats a good first car for my daughter", "3000 dollars"], /That's tight/], [["whats a good first car for my daughter", "is a honda civic reliable"], /a Civic is one/], [["whats a good first car for my daughter", "how many miles is too many"], /12,000 a year/],
    [["how do i boil eggs", "how long for soft ones"], /6 to 7 minutes/], [["how do i boil eggs", "and how do i peel them"], /thick end/], [["i cant sleep", "my mind wont stop"], /paper, one line for each/], [["i cant sleep", "what time should i stop drinking coffee"], /nine hours before bed/],
    [["my dog barks all day when im at work", "shes 2"], /half an hour outside/], [["my dog barks all day when im at work", "hes 14"], /let the vet look at him/], [["i have a stain on my couch", "its coffee"], /Blot, don't rub/], [["i have a stain on my couch", "its coffee", "its microfiber"], /no water, that leaves rings/],
    [["my son got a bad grade in math", "hes 12", "how do i talk to him without yelling"], /How was that for you/], [["im moving next month", "what do people forget"], /first-night box/], [["my wifi is slow", "only in the bedroom"], /it's the walls/], [["my wifi is slow", "only in the bedroom", "do i need a new router"], /^Not yet/],
    [["i have a job interview tomorrow and im nervous", "its for a warehouse", "what should i wear"], /sturdy closed shoes/], [["what can i make with chicken and rice", "i have broccoli too"], /last \*\*5 to 6 minutes/], [["what can i make with chicken and rice", "how long in the oven"], /165 degrees/]]) assert.match(last(...lines), want, lines.join(" / "));
});
test("nothing is said twice, and other things are left alone", () => {
  const talk = ["my wifi is slow", "only in the bedroom"]; assert.notEqual(last(...talk, "only in the bedroom"), last(...talk));
  for (const [lines, line] of [[["i got a flat tire"], "im scared of my husband"], [["i got a flat tire"], "i dont know how to tell my wife"], [["my neighbor keeps parking in front of my driveway"], "i have a headache"], [["whats a good first car for my daughter"], "2020"], [["my dog barks all day when im at work"], "she is 84"], [["i have a stain on my couch"], "milk eggs bread butter"], [["the sink is clogged"], "Everything is back where it was."], [["i cant sleep", "set a timer for 5 minutes"], "my mind wont stop"],
    [[], "write a letter to my landlord about the broken heater"], [[], "my son got a bad grade and lied about it"], [[], "ive never done this"], [[], "its 3 years old"]]) assert.equal(homeTalk(line, lines, () => "x"), "", `${lines.join(" / ")} / ${line}`);
});
