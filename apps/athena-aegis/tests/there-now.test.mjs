// WORLD-TIMES-1: the clock of another place, in the words people use for it.
import test from "node:test";
import assert from "node:assert/strict";
import { armyTime, thereNow } from "../ui/there-now.mjs";
import { partsOf, placeZone, titled, wideOf } from "../ui/place-zones.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { placeTimes } from "../ui/time-places.mjs";

// 2:30 in the afternoon in Chicago, the day before New Year's Eve.
const now = new Date(Date.UTC(2026, 11, 30, 20, 30)), HOME = "America/Chicago";
const ask = (words, asks = [], at = now) => thereNow(words, at, asks, HOME)?.answer ?? null;

test("countries, states and towns behind a state all have a clock", () => {
  for (const [place, zone] of [["Florida", "America/New_York"], ["LA", "America/Los_Angeles"], ["Brazil", "America/Sao_Paulo"], ["São Paulo", "America/Sao_Paulo"], ["Iceland", "Atlantic/Reykjavik"], ["the UK", "Europe/London"], ["Austin, Texas", "America/Chicago"], ["El Paso, Texas", "America/Denver"], ["Paris, Texas", "America/Chicago"], ["Paris, France", "Europe/Paris"], ["Springfield Illinois", "America/Chicago"], ["Portland OR", "America/Los_Angeles"], ["Portland, Maine", "America/New_York"], ["London, Ontario", "America/Toronto"], ["Perth, Australia", "Australia/Perth"], ["Atlanta, Georgia", "America/New_York"], ["Tbilisi, Georgia", "Asia/Tbilisi"]]) assert.equal(placeZone(place), zone, place);
  for (const place of ["Australia", "Canada", "the US", "my sister in Berlin", "the morning", "general", "Springfield, Australia", "then cook this with me", "help me or", ""]) assert.equal(placeZone(place), null, place);
  assert.equal(wideOf("Canada").length, 5); assert.match(partsOf("Lubbock, Texas"), /El Paso/); assert.equal(partsOf("Dallas, Texas"), "");
  assert.equal(titled("the uk"), "the UK"); assert.equal(titled("austin, tx"), "Austin, TX"); assert.equal(titled("são paulo"), "São Paulo");
});
test("every zone in the lists is one this device knows", () => {
  for (const place of ["yangon", "kathmandu", "kyiv", "ho chi minh city", "greece", "nepal", "tonga", "kazakhstan", "newfoundland", "yukon"]) assert.doesNotThrow(() => new Intl.DateTimeFormat("en-US", { timeZone: placeZone(place) }), place);
});
test("what time it is there, with the part that has another time", () => {
  assert.equal(ask("what time is it in Ohio"), "It is 3:30 PM on Wednesday in Ohio.");
  assert.equal(ask("what time is it for my sister in Berlin"), "It is 9:30 PM on Wednesday in Berlin.");
  assert.equal(ask("what time is it in Texas"), "It is 2:30 PM on Wednesday in Texas. The far west of Texas, around El Paso, is an hour behind that.");
  assert.match(ask("what time is it in Australia"), /^- Sydney and Melbourne: \*\*7:30 AM\*\* on Thursday\n- Brisbane: \*\*6:30 AM\*\*/);
  assert.match(ask("world clock"), /- Tokyo: \*\*5:30 AM\*\* on Thursday/);
});
test("whether to call now, and the good hours when not", () => {
  assert.equal(ask("is it too late to call my mom in California"), "It is 12:30 PM on Wednesday in California, so this is a fine time to call.");
  assert.equal(ask("is it too early to call Manila"), "It is 4:30 AM on Thursday in Manila, so it is the middle of the night there. Better not call now.");
  const said = parseQuickRequest("can I call my friend in Tokyo right now", now).answer;
  assert.match(said, /^It is 5:30 AM on Thursday in Tokyo, so it is still early there\. Better wait a little\.\n\nGood hours for both of you:/);
  // Jordan is a person here, and a doctor has no time zone.
  for (const words of ["is it too late to call Jordan", "is it too late to call the doctor", "can I call London from this phone", "is it too late to call him"]) assert.equal(ask(words), null, words);
  assert.match(ask("is it too late to call Tom in Jordan"), / in Jordan, so /);
  assert.match(parseQuickRequest("the call is at 14:00 CET, what time is that in New York", now).answer, /is \*\*8:00 AM\*\* in New York/);
});
test("the day there, and day or night", () => {
  assert.equal(ask("what day is it in Tokyo"), "It is Thursday, December 31, 2026 in Tokyo, a day ahead of you. The time there is 5:30 AM.");
  assert.match(ask("is it tomorrow in Tokyo"), /^Yes\. /); assert.match(ask("is it already Monday in Japan"), /^No\. /);
  assert.match(ask("is it new year in Tokyo yet"), /^No\. /); assert.match(ask("is it new year in Tokyo yet", [], new Date(+now + 864e5)), /^Yes\. .*January 1, 2027/);
  assert.equal(ask("when is new year in Sydney"), "The new year begins in Sydney at **7:00 AM** on Thursday, December 31, 2026, your time.");
  assert.match(ask("is it night in China"), /so it is the middle of the night there\.$/); assert.match(ask("are people awake in India"), /asleep\.$/);
  // The clock does not know when the sun rises.
  assert.match(ask("is it dark in Paris"), /depends on the season\.$/); assert.match(ask("is it dark in Dubai"), /it is night there\.$/);
  assert.equal(ask("when is it morning in Sydney"), "Morning in Sydney, about 6 AM to 12 PM there, is **1 PM to 7 PM** your time. It is 7:30 AM there now.");
});
test("the zone, summer time, and some hours on or back", () => {
  assert.equal(ask("what time zone is Denver in"), "Denver is on Mountain Standard Time. That is 1 hour behind you. It is 1:30 PM there now.");
  assert.match(ask("does Arizona have daylight saving time"), /^No\. Arizona keeps the same time all year\./); assert.match(ask("does Germany change the clocks"), /^Yes\. In Germany the clocks go forward next on Sunday, March 28, 2027\.$/);
  assert.match(ask("what time will it be in London in 3 hours"), /^It will be 11:30 PM on Wednesday in London\./); assert.match(ask("what time was it in Tokyo 5 hours ago"), /^It was 12:30 AM on Thursday/); assert.match(ask("what time will it be in Tokyo in half an hour"), /^It will be 6:00 AM/);
});
test("then another place, and the place named before", () => {
  assert.equal(ask("what about Tokyo", ["what time is it in London?"]), "It is 5:30 AM on Thursday in Tokyo.");
  assert.equal(ask("and Paris?", ["what time is it in London", "what about Tokyo"]), "It is 9:30 PM on Wednesday in Paris.");
  assert.match(ask("and Phoenix", ["what time zone is Denver in"]), /^Phoenix is on Mountain/);
  assert.equal(ask("what time is it there", ["what's the weather in Paris"]), "It is 9:30 PM on Wednesday in Paris.");
  assert.match(ask("is it too late to call him", ["what time is it in Manila"]), /in Manila, so it is the middle of the night/);
  for (const [words, asks] of [["what about Tokyo", ["how old is Tom"]], ["what about Tokyo", []], ["what about dinner", ["what time is it in Paris"]], ["and then cook this with me", ["what time is it in Paris"]], ["what time is it there", []]]) assert.equal(ask(words, asks), null, words);
});
test("an hour named in a sentence about something else", () => {
  const turned = words => placeTimes(words, now, placeZone, HOME);
  assert.equal(turned("the game is at 7pm eastern, what time is that"), "7:00 PM Eastern time is **6:00 PM** here. You are 1 hour behind Eastern time.");
  assert.equal(turned("when is it 9am in London"), "9:00 AM in London is **3:00 AM** here. You are 6 hours behind London.");
  assert.equal(turned("if it's 5pm in Ohio what time is it in Oregon"), "5:00 PM in Ohio is **2:00 PM** in Oregon. Oregon is 3 hours behind Ohio.");
});
test("military time, both ways", () => {
  for (const [words, said] of [["what's 1700 in regular time", "17:00 is **5:00 PM**."], ["convert 0830 to regular time", "08:30 is **8:30 AM**."], ["what is 00:15 in 12 hour time", "00:15 is **12:15 AM**."], ["military time for 5pm", "5:00 PM is **17:00**, said as 1700 hours."], ["12am in 24 hour time", "12:00 AM is **00:00**, said as 0000 hours."], ["midnight in military time", "Midnight is **00:00**, said as 0000 hours."]]) assert.equal(armyTime(words), said, words);
  for (const words of ["what's 1700", "what is 2560 in regular time", "what time is 1200", "13pm in military time"]) assert.equal(armyTime(words), null, words);
});
test("what is not about a clock goes on to Athena", () => {
  for (const words of ["what time is it in space", "is it late in the season", "what's dinner time", "what's my time", "is it dark in here", "what time does the store open in Chicago", "what is it like in Tokyo", "what's quality time in France", "when is it noon", "in Tokyo", "what time is it in the morning"]) assert.equal(ask(words, []), null, words);
});
