import test from "node:test";
import assert from "node:assert/strict";
import { badDay } from "../ui/bad-day.mjs";
import { carriedAnswer } from "../ui/carried-answer.mjs";

test("BAD-DAY-1: what people tell on a bad day gets an answer that helps", () => {
  const fence = ["my neighbors tree fell on my fence"], drive = ["i failed my driving test"], teen = ["my son is 16 and wants to get his license"], text = ["my boyfriend hasnt texted all day"];
  for (const [earlier, ask, want] of [
    [fence, "who pays", /^Mostly you do, or rather \*\*your own homeowners insurance.*\$500 to \$1,000/s],
    [["my neighbors tree fell on my car"], "who pays", /car insurance\*\*, if you have comprehensive/],
    [[...fence, "who pays"], "he says its not his problem", /^Annoying, but most likely he's even right.*dead or rotten and he knew/s],
    [[...fence, "who pays"], "she says its not her problem", /she's even right.*and she knew.*Did you ever tell her/s],
    [[], drive[0], /^Ah, that stings/], [drive, "third time", /^Then it's not you who can't drive/], [drive, "im so embarrassed", /^You don't have to be/], [[...drive, "third time"], "what can i do", /^Take the sheet/],
    [["my water bill doubled"], "i didnt change anything", /^Then it's most likely a leak.*food coloring.*10 minutes.*two hours/s], [["my water bill doubled"], "why", /^Most likely a leak/],
    [["my car got broken into"], "they took my laptop", /^Oh no.*Lock it.*email first.*homeowners or renters/s], [["my car got broken into", "they took my laptop"], "what do i do first", /^Lock it first/], [[], "someone stole my macbook", /icloud\.com\/find/],
    [teen, "im scared", /^Of course you are.*he gets better/s], [[...teen, "im scared"], "what should i do", /^Let him, but slowly.*six months.*9 or 10/s], [["my teenager got their permit"], "what should i do", /^Let them.*they watch you more than they listen.*Have? they|^Let them/s],
    [text, "is he cheating", /^I can't know that/], [[...text, "is he cheating"], "what should i do", /^One message.*Call once.*He can do something/s], [["my wife isnt answering"], "what should i do", /When she answers/],
  ]) { assert.match(badDay(ask, earlier) ?? "", want, ask); assert.equal(carriedAnswer(ask, earlier, { tag: "en-US" }), badDay(ask, earlier), ask); }
});

test("ten more: a used car, no insurance, a knee, Instagram, retirement, a loud neighbor, a dog alone, a sleepover, a plant, two rooms", () => {
  const car = ["i bought a used car yesterday", "the transmission is slipping"], hit = ["i got rear ended today"], app = ["my son turned 13 and wants instagram"];
  for (const [earlier, ask, want] of [
    [car, "can i give it back", /^Not automatically.*Buyers Guide.*attorney general/s], [hit, "the other guy had no insurance", /^Then your own insurance.*uninsured motorist/s], [[...hit, "he has no insurance"], "what now", /^Today two calls/], [[...hit, "he has no insurance"], "can i sue him", /^You can/],
    [["my knee hurts when i go down the stairs", "im 52"], "what could it be", /behind the kneecap.*From fifty on.*See somebody now/s], [["my knee hurts when i go down the stairs"], "what could it be", /just irritated/],
    [[...app, "all his friends have it"], "should i let him", /^You can, but not all at once.*teen account.*Is he sleeping less/s], [["my daughter is 10 and wants tiktok"], "should i let her", /^Not yet.*what she really wants/s], [["my kid wants snapchat"], "should i let them", /They don't want the app.*Are they sleeping less/s],
    [["i want to start saving for retirement", "im 45 and have nothing"], "is it too late", /^No\. You have 22 years until 67.*\$144,000.*\$7,500 a year.*\$25,500/s], [["i have nothing saved"], "where do i start", /^No\. Later than planned/],
    [["my upstairs neighbor stomps all night", "i talked to him already"], "now what", /^Then now on paper/], [["my dog barks when im at work", "the neighbors complained"], "how do i stop it", /^First find out which dog you have.*Don't scold/s],
    [["my daughter wants to go to a sleepover", "i dont know the parents"], "what should i ask them", /^Call them.*gun in the house.*code word/s], [["my plant is dying", "the leaves are yellow"], "i water it every day", /^Then you've found it/],
    [["my husband snores so loud", "i sleep on the couch now"], "what can we do", /^First this.*sleep apnea.*Does he ever stop/s], [["my partner snores", "we sleep in separate rooms"], "what can we do", /Do they ever stop/],
  ]) assert.match(badDay(ask, earlier) ?? "", want, ask);
  for (const [earlier, ask] of [[["i bought a used car yesterday"], "what should i do"], [["i got hit by a car"], "what now"], [["my upstairs neighbor is loud"], "now what"], [["my dog barks at the mailman"], "how do i stop it"], [["my son is 13"], "should i let him"], [["my husband snores"], "what can we do"], [["my garden is big"], "i water it every day"]]) assert.equal(badDay(ask, earlier), null, `${earlier} / ${ask}`);
});

test("what people say next: a private seller, no 401(k), a dog in panic, a child who is angry", () => {
  const car = ["i bought a used car yesterday", "the transmission is slipping", "can i give it back"], dog = ["my dog barks when im at work", "how do i stop it"], app = ["my son turned 13 and wants instagram", "should i let him"];
  for (const [earlier, ask, want] of [
    [car, "its from a private seller", /^Then it's harder.*transmission fluid/s], [[...car, "its from a private seller"], "he wont answer my calls", /^Then now in writing.*small claims/s],
    [["i want to start saving for retirement", "is it too late"], "my job has no 401k", /^Then you make your own.*\$7,500 a year.*\$41,500/s],
    [dog, "he starts right when i leave and scratches the door", /^Then it isn't boredom, it's panic/], [[...dog, "he starts right when i leave"], "can i give him something", /^Something from the vet, yes.*Nothing from your own cabinet/s],
    [app, "he says im ruining his life", /^Of course you are/], [[...app, "he says im ruining his life"], "what do i say", /^Not in the fight.*Later he'll remember/s],
  ]) assert.match(badDay(ask, earlier) ?? "", want, ask);
  for (const [earlier, ask] of [[["my boss is mad at me"], "what do i say"], [["i bought a used car"], "he wont answer"], [["my dog sleeps all day"], "right when i leave it rains"], [["i hate my job"], "my job has no 401k"]]) assert.equal(badDay(ask, earlier), null, ask);
});

test("grammar for they, and other lines stay with others", () => {
  for (const line of ["what should i do", "im scared"]) assert.doesNotMatch(badDay(line, ["my teenager got their permit"]), /they gets|they has|they watches|they listens/);
  assert.doesNotMatch(badDay("what should i do", ["my partner hasnt texted all day"]), /they answers|they's/);
  for (const [earlier, ask] of [[["my tree fell on my fence"], "who pays"], [["i failed my math test"], "third time"], [["i failed my driving test"], "what time is it"], [["my water bill is due"], "why"], [["my son is 16"], "im scared"], [["my boss hasnt texted"], "what should i do"], [[], "who pays"], [["they took my order"], "what do i do"]]) assert.equal(badDay(ask, earlier), null, `${earlier} / ${ask}`);
});
