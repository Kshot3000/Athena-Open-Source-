// KID-DAYS-1: what parents ask about their children, and what they say next.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { careNeeded } from "../ui/care.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const NOW = new Date(2027, 0, 2, 18);
/** @param {...string} lines */
const say = (...lines) => parseQuickRequest(lines.at(-1), NOW, lines.at(-2) ?? "", lines.slice(0, -1))?.answer ?? "";
/** @param {...string} lines */
const care = (...lines) => careNeeded(lines.at(-1), lines.slice(0, -1).map(content => ({ role: "user", content })));

test("each line of the list gets an answer of her own", () => {
  const list = readFileSync(new URL("./everyday/parents.txt", import.meta.url), "utf8").split("\n").filter(line => line && !line.startsWith("#"));
  assert.ok(list.length > 350, String(list.length));
  const none = list.filter(each => { const [first, next] = each.split(" / "); return !say(first) && !care(first) || Boolean(next) && !say(first, next) && !care(first, next); });
  assert.deepEqual(none, []);
});

const TALKS = ["my baby only sleeps when i hold her", "my son won't go to bed", "my teenager sleeps all day", "my son is a picky eater", "my son is constipated", "my son wets the bed", "my son stutters", "my 2 year old isn't talking yet",
  "my baby isn't crawling yet", "my son sucks his thumb", "my son still has a pacifier", "my son won't brush his teeth", "my son has nightmares", "my son is scared of the dark", "my son has tantrums", "my toddler bites", "my kids fight all the time",
  "my son won't listen", "my son won't do his homework", "my son keeps lying", "my son has no friends", "my son is on his ipad all day", "my son got in trouble at school", "how do i tell my kids about the divorce"];

test("what every parent asks has an answer in every talk", () => {
  for (const talk of TALKS) for (const next of ["what do i do", "i tried that", "what if that doesn't work", "how long does it take", "is this normal", "is that bad", "should i take him to the doctor", "i'm so tired", "i feel like a bad mom", "the doctor says he's fine"]) {
    const now = say(talk, next); assert.ok(now, `${talk} / ${next}`); assert.doesNotMatch(now, /\[|undefined|NaN/, `${talk} / ${next}`);
  }
  for (const talk of TALKS) { assert.match(say(talk, "is this normal"), /^(?:Yes|Often, yes|It's common)/, talk); assert.doesNotMatch(say(talk, "is that bad"), /^Yes/, talk); }
});

test("the answer goes by the age", () => {
  assert.match(say("my baby isn't sitting up yet", "she's 10 months"), /call the pediatrician this week/i); assert.match(say("my baby isn't sitting up yet", "she's 7 months"), /still time/);
  assert.match(say("my son sucks his thumb", "he's 2"), /leave it in peace/); assert.match(say("my son sucks his thumb", "he's 6"), /time to help/);
  assert.match(say("my 9 month old won't take a spoon"), /Two spoons/); assert.match(say("my toddler is a picky eater", "she's 3", "is she getting enough protein"), /13 grams/);
  assert.match(say("my 3 year old gets up at 5 every day", "we put him to bed at 8"), /9 hours/);
});

test("he, she, they", () => {
  assert.match(say("my daughter sucks her thumb"), /makes her feel small/); assert.match(say("my son sucks his thumb"), /makes him feel small/); assert.match(say("my toddler sucks their thumb"), /makes them feel small/);
});

test("what can't wait comes first", () => {
  assert.match(say("my baby won't eat and is really sleepy"), /^\*\*Call the pediatrician now/); assert.match(say("my toddler hasn't pooped in 4 days", "his belly is hard"), /pediatrician now/);
  for (const line of ["my son is scared of his dad", "my daughter is scared to go home", "my son comes home with bruises all the time"]) assert.match(say(line), /1-800-422-4453/, line);
  assert.equal(care("my baby cries all the time and i want to shake him"), "worn"); assert.equal(care("i'm about to lose it with my baby"), "worn"); assert.equal(care("i'm about to lose it with my boss"), "");
  assert.equal(care("i think someone is hurting my son"), "child");
  for (const line of ["my son told me his stepdad hit him", "my daughter says her uncle touched her", "my son doesn't want to be here anymore", "my toddler won't wake up"]) { assert.equal(say(line), "", line); assert.ok(care(line), line); }
  for (const talk of ["my son won't go to bed", "my daughter has no friends", "my toddler has tantrums"]) for (const line of ["she doesn't want to be here anymore", "she won't wake up", "her uncle touched her"]) assert.ok(!say(talk, line) || care(talk, line), `${talk} / ${line}`);
});

test("a toddler who hits is no violence at home, a husband is", () => {
  assert.equal(care("my toddler has tantrums", "he hits me"), ""); assert.ok(say("my toddler has tantrums", "he hits me"));
  assert.equal(care("my husband gets so angry", "he hits me"), "hurt");
});

test("other subjects stay where they were", () => {
  for (const [talk, line] of [["my kids fight all the time", "who won the game last night"], ["my kids fight all the time", "who is the president of france"], ["my son won't go to bed", "when should i take my pills"], ["my son won't go to bed", "what time should i be at the airport"],
    ["my son is on his ipad all day", "how much is milk"], ["my son won't brush his teeth", "how long do i cook rice"], ["my son got in trouble at school", "skip my 3pm"], ["how do i tell my kids about the divorce", "when do i get paid"]]) assert.equal(say(talk, line), say(line), line);
  for (const line of ["remind me my son has bed time at 8", "my 25 year old son only plays games all day", "my son always sleeps over at his friends house", "my daughter throws up after every meal"]) assert.doesNotMatch(say(line), /Nearly every family|not alone with that|normal between one and five/, line);
});
