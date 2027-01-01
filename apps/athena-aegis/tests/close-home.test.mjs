import assert from "node:assert/strict";
import test from "node:test";
import { carriedAnswer } from "../ui/carried-answer.mjs";
import { closeHome, oddMorning } from "../ui/close-home.mjs";
import { herLife } from "../ui/her-life.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const over = (reader, ...lines) => lines.map((line, at) => reader(line, lines.slice(Math.max(0, at - 4), at)));
const talk = (...lines) => over((line, earlier) => closeHome(line, earlier), ...lines), quick = (...lines) => over((line, earlier) => parseQuickRequest(line, new Date(2027, 0, 1), earlier.at(-1) ?? "", earlier, [], earlier)?.answer ?? null, ...lines);

test("A father who asks who you are", () => {
  const [news, who, words] = talk("my dad has alzheimers", "he asked me who i was", "i dont know what to say to him");
  assert.equal(news, null); assert.match(who, /illness talking, not him[^]*What did you say/); assert.match(words, /"Hi Dad, it's me,"[^]*Don't test him[^]*1-800-272-3900/);
  assert.match(talk("my dad has alzheimers", "he asked me who i was", "i said its me dad", "what do i say next time")[3], /^Keep it short/);
  assert.match(talk("my grandma has dementia", "she thought i was her sister", "what do i say")[2], /Hi Grandma[^]*Don't test her/); assert.equal(talk("he asked me who i was")[0], null);
});

test("A long day after a bad night", () => {
  assert.match(talk("good morning", "didnt sleep much", "got a long day ahead", "any advice")[3], /daylight[^]*Nap for 20 minutes[^]*don't drive/); assert.equal(talk("any advice")[0], null);
  assert.equal(talk("the baby was up all night", "what do i do")[1], null); assert.equal(talk("i didnt sleep much", "whats the weather", "what now")[2], null);
});

test("Nobody helps, a mother-in-law for a week, a stolen idea, a mean word", () => {
  const [, alone, would] = talk("im so tired of cooking every night", "nobody helps me", "what would you do"); assert.match(alone, /^That's not about cooking/); assert.match(would, /split the week/);
  assert.match(talk("my mother in law is coming for a week", "she criticizes everything", "how do i stay calm")[2], /win her over[^]*That's one way to do it/); assert.match(talk("my in laws are coming", "they judge me", "any tips")[2], /before they arrive\.[^]*What do they start with/);
  const theft = talk("i think my coworker is stealing my ideas", "he did it again today", "should i tell my boss")[2]; assert.match(theft, /in writing[^]*Tell him once, alone/); assert.equal(talk("my boss stole my idea", "what do i do")[1], null);
  assert.match(talk("i said something mean to my wife", "she wont talk to me", "how do i fix it")[2], /You didn't deserve it[^]*give her room/); assert.equal(talk("i said something mean to my wife and she is scared of me", "how do i fix it")[1], null);
});

test("A three-year-old at ten in the evening, and no timer is taken for it", () => {
  const [, hours, mind] = talk("my 3 year old wont go to bed", "its been 2 hours", "im losing my mind"); assert.match(hours, /^Two hours is long[^]*walk back, no talk/); assert.match(mind, /^Then you first/);
  for (const line of ["set a timer for 2 hours", "soup sat out for 4 hours", "play lofi for an hour", "i'm so tired of work"]) assert.equal(talk("my 3 year old wont go to bed", line)[1], null, line); assert.equal(talk("my 3 year old wont go to bed", "she has a fever", "its been 2 hours")[2], null);
});

test("Spanish for the third time, a first tent, and bears", () => {
  const [, quit, long] = talk("im trying to learn spanish", "i keep giving up", "how long will it take"); assert.match(quit, /five minutes a day/); assert.match(long, /about 690 hours in class for Spanish/);
  const [, bring, bears] = quick("im going camping for the first time", "what should i bring", "what about bears"); assert.match(bring, /tent up once at home/); assert.match(bears, /Nothing that smells in the tent[^]*don't run/); assert.equal(talk("we are going camping", "what about the weather")[1], null);
});

test("Five hundred dollars, and a job that starts on Monday", () => {
  const [, what, brakes] = talk("i won 500 dollars on a scratch ticket", "what should i do with it", "my car needs brakes"); assert.match(what, /say \$50[^]*more tickets/); assert.match(brakes, /^Then the \$500 already knows/);
  assert.equal(talk("i won 500 dollars on a scratch ticket", "remind me on monday that my car needs new tires")[1], null); assert.equal(talk("i won 500 dollars on a scratch ticket", "what can you do")[1], null);
  assert.match(talk("i got the job", "i start monday", "im nervous")[2], /picked you/); assert.equal(talk("im nervous")[0], null);
});

test("Names, and then the funny ones, no name twice", () => {
  const [calm, funny, more] = talk("whats a good name for a boat", "something funny", "more"); assert.match(calm, /Second Wind[^]*something funny\?$/); assert.match(funny, /Knot Working/); assert.match(more, /Unsinkable II/); assert.doesNotMatch(more, /Knot Working/);
  const [wifi, next, last] = talk("funny name for my wifi", "more", "more"); assert.match(wifi, /LAN Before Time/); assert.match(next, /Abraham Linksys/); assert.equal(last, null);
  for (const line of ["what's my dog's name", "remember my dog's name is Biscuit", "a name for my dog starting with b", "name for our daughters cat"]) assert.equal(talk(line)[0], null, line); assert.equal(talk("tell me a joke", "something funny")[1], null);
});

test("What she thinks of somebody is no verdict", () => { assert.match(herLife("what do you think of me"), /small window|sliver/); assert.match(herLife("do you think im a good person"), /small window|sliver/); assert.ok(!herLife("what do you think of my plan")); });
test("They are part of what the app answers by itself", () => assert.match(carriedAnswer("he asked me who i was", ["my dad has alzheimers"], { tag: "en-US" }), /illness talking/));
test("Good morning in the middle of the night", () => {
  const at = (hour, minute = 15) => new Date(2027, 0, 1, hour, minute); assert.match(oddMorning("Good morning!", at(0)), /12:15 at night/); assert.match(oddMorning("good morning athena", at(18, 5)), /6:05 in the evening/); assert.equal(oddMorning("good morning", at(8)), ""); assert.equal(oddMorning("good morning, whats the weather", at(0)), "");
  assert.match(parseQuickRequest("good morning", at(0))?.answer ?? "", /at night/);
});
