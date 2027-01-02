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
  assert.ok(list.length > 540, String(list.length));
  const none = list.filter(each => { const [first, next] = each.split(" / "); return !say(first) && !care(first) || Boolean(next) && !say(first, next) && !care(first, next); });
  assert.deepEqual(none, []);
});

const TALKS = ["my baby only sleeps when i hold her", "my son won't go to bed", "my teenager sleeps all day", "my son is a picky eater", "my son is constipated", "my son wets the bed", "my son stutters", "my 2 year old isn't talking yet",
  "my baby isn't crawling yet", "my son sucks his thumb", "my son still has a pacifier", "my son won't brush his teeth", "my son has nightmares", "my son is scared of the dark", "my son has tantrums", "my toddler bites", "my kids fight all the time",
  "my son won't listen", "my son won't do his homework", "my son keeps lying", "my son has no friends", "my son is on his ipad all day", "my son got in trouble at school", "how do i tell my kids about the divorce",
  // KID-DAYS-2
  "my son won't use the potty", "my son cries at daycare drop off", "my son is jealous of the new baby", "my son hates baths", "my son won't get dressed", "my son bites his nails", "my son only wants his mom", "my son runs away from me in parking lots", "my son is scared of thunder", "my son asks why all day long",
  // KID-DAYS-3
  "my son gets carsick", "my baby hates tummy time", "my toddler won't sit in the high chair", "my son can't tie his shoes", "my son is scared of dogs", "my son won't share", "my son is a sore loser", "my son won't say sorry", "my son is scared of the doctor", "my son has an imaginary friend", "my son repeats everything i say", "my son wants to be carried all the time"];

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

test("what belongs to every talk: I yelled, I spoil him, he gives in, for how long, every day", () => {
  const LATE = TALKS.slice(-22);
  for (const talk of LATE) for (const [next, sign] of [["i yelled at him today", /I was too loud/], ["my mom says i spoil him", /Comfort doesn't spoil/], ["my husband gives in", /one rule/], ["he's been doing it for a month", /what was new/], ["for years", /long time/], ["every day", /three words/]])
    assert.match(say(talk, next), sign, `${talk} / ${next}`);
  for (const talk of LATE) assert.doesNotMatch(say(talk, "is it dangerous") + say(talk, "should i see a doctor"), /^Yes\b.{0,40}good sign/, talk);
});

test("an answer fits what was said", () => {
  assert.match(say("my kid won't wear a coat"), /Take it along/); assert.match(say("my son says his socks hurt"), /seam/); assert.match(say("my toddler hits the baby"), /^\*\*When it happens/);
  assert.match(say("my 4 year old poops in his pants"), /pediatrician this week/); assert.match(say("my 3 year old started having accidents again"), /^A step back/); assert.match(say("my son only wants his dad"), /you want Daddy. Mommy's here/);
  // An age that was said isn't asked for again.
  assert.doesNotMatch(say("my 3 year old won't use the potty"), /How old/); assert.match(say("my son won't use the potty"), /How old is he, and what/);
});

test("a talk about a child doesn't take what has nothing to do with it", () => {
  for (const [talk, line] of [["my son runs away from me in parking lots", "the house is on fire"], ["my son hates baths", "water the plants tomorrow"], ["my son only wants his mom", "my wife carol is vegetarian"], ["my son only wants his mom", "my dad passed away"], ["my son cries at daycare drop off", "i feel nothing in my left foot"],
    ["my son is scared of thunder", "she can't find her epipen"], ["my son is scared of thunder", "she can't breathe"], ["my son won't use the potty", "can i give him honey"], ["my son wets the bed", "i had a fight with my mom"], ["my son is jealous of the new baby", "he hit me"]]) assert.doesNotMatch(say(talk, line), /then let the door|bowl on the bathroom|Out of the house, for an hour|Cry in the car|hold, then talk|sticker for sitting|runs in families|hand in between/i, `${talk} / ${line}`);
  // Somebody who says goodbye behind a locked bathroom door is no child who hates baths.
  assert.equal(say("my son won't come out of the bathroom and he said goodbye"), "");
});

test("What people add to the twelve newest talks, and what does not belong to them", () => {
  const last = (...lines) => parseQuickRequest(lines.at(-1), new Date(2027, 0, 2, 18), lines.at(-2) ?? "", lines.slice(0, -1))?.answer ?? null;
  assert.match(last("my son is a sore loser", "he says he's stupid"), /^Listen to that one/); assert.match(last("my son won't say sorry", "do i punish him"), /^Rather not as a punishment/); assert.match(last("my son won't share", "he takes everything from other kids"), /Can I have it when you're done/);
  assert.match(last("my son is scared of dogs", "he's 8"), /a plan of his own/); assert.match(last("my son repeats everything i say", "does it mean he's autistic"), /^I can't tell that[^]*pediatrician this week/); assert.match(last("my baby hates tummy time", "she falls asleep"), /always on the back/);
  for (const [first, line] of [["my son gets carsick", "thank you, that helped"], ["my son gets carsick", "how do i get to chicago"], ["my son is scared of dogs", "i have to go now"], ["my son is scared of dogs", "there is no other crossword to bring back"], ["my son won't share", "my baby coughs"], ["my son won't say sorry", "my wife is pregnant"], ["my son has an imaginary friend", "its stainless steel"], ["my son is scared of the doctor", "what is this"]]) assert.equal(last(first, line), null, `${first} / ${line}`);
  assert.match(last("my son gets carsick", "that didn't help"), /medicine/);
});
