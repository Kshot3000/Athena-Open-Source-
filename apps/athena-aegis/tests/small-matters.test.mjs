import test from "node:test";
import assert from "node:assert/strict";
import { smallMatters, signHidden } from "../ui/small-matters.mjs";
import { carriedAnswer } from "../ui/carried-answer.mjs";

const US = { tag: "en-US" };
test("SMALL-MATTERS-1: nine small things people ask about", () => {
  const toast = ["i have to give a toast at my sisters wedding"], toilet = ["my toilet keeps running"];
  for (const [earlier, ask, want] of [
    [["my car needs new tires"], "the shop said 900 dollars", /^For four good ones, put on, it's the upper end of normal.*\$770, can you match it.*Lincoln/s],
    [["i need four new tires"], "they want $1,400", /^For an ordinary car that's a lot/],
    [["i need new tires"], "they want $300 for all four", /^No, for four that's cheap/],
    [["my truck needs new tires"], "$900", /\$670 to \$910 on a pickup/],
    [toilet, "i jiggled the handle", /^Then it's not the chain.*rubber flapper/s],
    [[...toilet, "i jiggled the handle"], "what else", /^Then look at the water.*food coloring/is],
    [[], toast[0], /^How nice that they asked you.*story with her/s],
    [toast, "i hate public speaking", /^Most people do.*somebody who loves her/s],
    [[...toast, "i hate public speaking"], "can you help me", /^Of course.*a small moment with her/s],
    [[], "i have to give a speech at my friends wedding", /since they met/],
    [["i think my coworker is stealing", "i saw him take money"], "should i tell my boss", /^Yes\. You saw it.*your boss, or HR/s],
    [["i think my coworker is stealing"], "should i say something", /only what you really know/],
    [["i saw my boss steal money"], "what should i do", /the next one up, or HR/],
    [["my mom is coming to stay for 2 weeks", "we always fight"], "how do i survive this", /^With a plan and with doors.*Give her something to do\*\* that she does well/s],
    [["im bloated all the time", "i eat pretty healthy"], "what could it be", /healthy food is often the one.*three weeks or more.*ovaries/s],
    [["i want to get a tattoo", "my first one"], "does it hurt", /^Yes, but not the way/],
    [["my son cant read well", "hes in second grade"], "should i be worried", /^Not scared, but don't wait.*evaluated.*What does he say/s],
    [["my kid struggles reading", "first grade"], "should i worry", /^Not worried, but awake.*What do they say/s],
  ]) {
    assert.match(smallMatters(ask, earlier) ?? "", want, ask);
    assert.equal(carriedAnswer(ask, earlier, US), smallMatters(ask, earlier), ask);
  }
});

test("a sign behind a tree, and a loan with excuses", () => {
  const sign = ["i got a parking ticket", "the sign was hidden by a tree"];
  assert.match(signHidden(sign[1], [sign[0]]), /^That's worth fighting/);
  assert.match(carriedAnswer("can i fight it", sign, US), /^Yes, and with good pictures.*I contest ticket number/s);
  assert.doesNotMatch(carriedAnswer("can i fight it", [sign[0]], US) ?? "", /covered by the branches/);
  assert.match(carriedAnswer("how do i get it back", ["my brother owes me 2000 dollars", "he keeps making excuses"], US), /^Then no more light hints.*the \$2000 back.*\$200 a month/s);
  assert.match(carriedAnswer("how do i get it back", ["my brother owes me 2000 dollars"], US), /^Keep it light/);
});

test("what people say next: two tires, parking, the flapper, the letter to school", () => {
  const car = ["my car needs new tires", "the shop said 900 dollars"], reads = ["my son cant read well", "hes in second grade", "should i be worried"];
  for (const [earlier, ask, want] of [
    [[car[0]], car[1], /^For four good ones/], [car, "its a honda civic", /^Then \$900 is on the high side.*\$420 to \$740/], [car, "can i just replace two", /^Yes, on most cars.*go on the back/], [car, "is that a lot", /^It's the upper end/],
    [["i failed my driving test"], "i always mess up parallel parking", /^That one's only four moves.*two feet.*back bumper.*a foot from the curb/s], [[], "how do i parallel park", /^That one's only four moves/],
    [["my water bill doubled", "why"], "the color showed up in the bowl", /^Then you've found it.*nothing is screwed/s], [["my water bill doubled", "the color showed up in the bowl"], "how do i change the flapper", /^Just like that/], [[], "how do i replace a toilet flapper", /^Ten minutes, and no tools/],
    [reads, "his dad had trouble too", /^Then say exactly that at school.*sentence from the dad/s], [[...reads, "his dad had trouble too"], "can you write the letter to the principal", /^Here it is.*in second grade.*runs in our family.*evaluate him/s], [["my grandson struggles with reading", "what can i do"], "write the letter", /I am the grandparent/],
  ]) assert.match(smallMatters(ask, earlier) ?? "", want, ask);
  for (const [earlier, ask] of [[["i like cars"], "i cant parallel park"], [car, "my rent is 900 dollars"], [["my son cant swim"], "his dad had trouble too"], [["my son cant read well"], "yes"], [[], "the color is in the bowl"]]) assert.equal(smallMatters(ask, earlier), null, ask);
});

test("other lines stay with others", () => {
  const toast = ["i have to give a toast at my sisters wedding"];
  for (const [earlier, ask] of [
    [["my car needs new tires"], "is that a lot"], [["i need new shoes", "they want $300"], "is that a lot"], [["my toilet is pink"], "what else"],
    [toast, "i hate mushrooms"], [toast, "my daughter is afraid of monsters"], [["my coworker is nice"], "should i tell my boss"],
    [["my mom is coming to stay for 2 weeks"], "what should i do"], [["im pregnant", "im bloated"], "what could it be"],
    [["my son wants a tattoo"], "does it hurt"], [["my son cant swim"], "should i worry"],
  ]) assert.equal(smallMatters(ask, earlier), null, `${earlier} / ${ask}`);
});

// TOAST-ON-1
test("a wedding toast: how long, and the two names", () => {
  const wedding = "I have to give a speech at my brother's wedding";
  assert.match(smallMatters("how long should it be", [wedding]), /^Two to three minutes, and never more than five/); assert.match(smallMatters("is 10 minutes too long", [wedding]), /^That's too long/); assert.match(smallMatters("I'm terrified", [wedding]), /^Most people are\./);
  for (const line of ["his name is Mike and he's marrying Sarah", "Mike and Sarah", "their names are mike and sarah"]) assert.match(smallMatters(line, [wedding]), /^Mike and Sarah, that sounds good together/, line);
  for (const line of ["he's funny and kind", "we grew up together", "he is nervous and happy"]) assert.equal(smallMatters(line, [wedding]), null, line);
});

// TOAST-WRITTEN-1
test("one true moment, and the toast is written in the person's own words", () => {
  const before = ["I have to give a speech at my brother's wedding", "his name is Mike and he's marrying Sarah"], story = "when i was ten he walked five miles in the snow to bring me my inhaler";
  const one = smallMatters(story, before); assert.match(one, /^\*Good evening, everybody\. I'm \[your name\], Mike's \[brother or sister\]/); assert.match(one, /\*When I was ten, he walked five miles in the snow to bring me my inhaler\.\*/); assert.match(one, /To Mike and Sarah!/);
  assert.match(smallMatters("he's always been like that", [...before, story]), /my inhaler\. He's always been like that\./);
  assert.match(smallMatters("she taught me to drive in dads old truck", ["toast at my sister's wedding"]), /\[her name\]/);
  for (const line of ["I'm so nervous about it", "the wedding is on saturday", "can you make it shorter", "i don't know what to say"]) assert.doesNotMatch(smallMatters(line, before) ?? "", /Good evening/, line);
});
