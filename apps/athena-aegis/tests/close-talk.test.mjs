import assert from "node:assert/strict";
import test from "node:test";
import { closeTalk } from "../ui/close-talk.mjs";
import { aboutHerLife, herLife } from "../ui/her-life.mjs";
import { carried } from "../ui/carried.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const talk = (options, ...lines) => lines.map((line, at) => closeTalk(line, lines.slice(Math.max(0, at - 4), at), { tag: "en-US", ...options }));
const PC = {}, PHONE = { small: true };

test("A craving gets help for the next five minutes", () => {
  const [quit, day, now, slip] = talk(PC, "im trying to quit smoking", "day 3", "i really want one right now", "i had one"); assert.equal(quit, null); assert.equal(day, null);
  assert.match(now, /fades within a few[^]*day 3[^]*Breathe ten times[^]*1-800-QUIT-NOW/); assert.match(slip, /^One slip doesn't undo it/);
  assert.doesNotMatch(talk({ tag: "en-GB" }, "i quit smoking", "i want a cigarette so bad")[1], /1-800/); assert.match(talk(PC, "i quit vaping 20 days ago", "i need a vape")[1], /come 20 days without/);
  for (const lines of [["my son is trying to quit smoking", "i want one right now"], ["i quit my job", "i want one right now"], ["im trying to quit smoking", "i had a good day"], ["im trying to quit smoking", "i want a recipe for soup"]]) assert.equal(talk(PC, ...lines)[1], null, lines.join(" / "));
});

test("A raise is worked out from what they earn", () => {
  const [how, years, which, pay] = talk(PC, "how do i get a raise", "ive been there 3 years", "what number should i say", "i make 52000"); assert.match(how, /three things you did[^]*What would it take/); assert.match(years, /^That helps/); assert.match(which, /3 to 4 percent[^]*What do you make now/);
  assert.match(pay, /\$53,560 to \$54,080[^]*\$57,200[^]*\$62,400/); assert.doesNotMatch(pay, /Look up what others/, "said already");
  assert.match(talk(PC, "how do i ask my boss for a raise", "how much should i ask for, i make 22 an hour")[1], /From \$22\.00 an hour[^]*\$24\.20/); assert.match(talk(PC, "should i ask for a raise", "i make 52k")[1], /\$57,200/);
  assert.equal(talk(PC, "i got a raise", "what should i cook")[1], null); assert.equal(talk(PC, "my rent got raised", "how much should i ask for")[1], null); assert.equal(talk(PC, "should i ask for a raise", "i make 3 cakes")[1], null);
});

test("Dinner burned, and a child's big question", () => {
  const [oh, plan, again] = talk(PHONE, "i burned dinner", "everyone is hungry", "what now"); assert.match(oh, /plan B\?$/); assert.match(plan, /Scrambled eggs and toast/); assert.equal(again, null, "not twice");
  assert.equal(talk(PC, "i burned dinner")[0], null, "the PC's model does this well"); assert.match(talk(PC, "i burned dinner", "what now")[1], /in 15 minutes/); assert.equal(talk(PHONE, "i burned my hand making dinner")[0], null);
  const [ask, five, say] = talk(PC, "my son asked me where babies come from", "hes 5", "what do i say"); assert.match(ask, /the womb[^]*How old is he\?$/); assert.match(five, /just right for him/); assert.match(say, /^Just this: "A baby grows/);
  assert.match(talk(PC, "my daughter asked me where babies come from", "shes 7")[1], /sperm[^]*what she asks next/); assert.match(talk(PC, "my 11 year old daughter asked where babies come from")[0], /^At 11, she can have the real facts/);
  const kid = talk(PC, "my kid asked how babies are made", "how does the baby get in there", "how does it come out"); assert.match(kid[0], /How old are they\?$/); assert.match(kid[1], /sperm/); assert.match(kid[2], /special opening/);
  assert.match(talk(PHONE, "my sister is coming to visit", "we havent talked in two years", "what do i say when she gets here")[2], /glad you're here[^]*her life/); assert.equal(talk(PHONE, "my sister is coming to visit", "what do i say when she gets here")[1], null);
});

test("Asked about her own life she says what is true", () => {
  const ways = { lonely: "do you ever get lonely", away: "what do you do when im not here", miss: "did you miss me", sleep: "do you sleep at night", tired: "do you get tired of me asking stuff", feelings: "are you happy", love: "do you love me", care: "so you dont care about me", real: "are you a real person", friends: "do you have any friends", like: "do you like me", here: "are you there", doing: "what are you doing", aware: "are you conscious" };
  for (const [kind, line] of Object.entries(ways)) { assert.equal(aboutHerLife(line), kind, line); assert.doesNotMatch(herLife(line), /\bI(?:'ll| will)? (?:wait|waited|was waiting|miss|missed|thought of) you\b|always in my thoughts/); }
  assert.match(parseQuickRequest("do you ever get lonely", new Date(), "", []).answer, /^No, never/); assert.notEqual(herLife("do you miss me", ["did you miss me"]), herLife("do you miss me")); assert.match(herLife("thats kinda sad", ["what do you do when im not here"]), /^That's kind of you/);
  for (const line of ["what are you doing tomorrow", "are you happy with the recipe", "do you have a recipe for bread", "do you have kids menu ideas", "thats kinda sad", "nobody cares about me", "do you feel like pizza tonight", "what do you do for a living in alaska", "how are you", "are you sure"]) assert.equal(herLife(line), "", line);
  // It was taken for the owner's own loneliness, and got tips for finding friends.
  const user = content => ({ role: "user", content }); assert.equal(carried([user("do you ever get lonely"), user("what do you do when im not here")], "what do you do when im not here"), ""); assert.equal(carried([user("im so lonely"), user("how do i meet people")], "how do i meet people"), "friends");
});
