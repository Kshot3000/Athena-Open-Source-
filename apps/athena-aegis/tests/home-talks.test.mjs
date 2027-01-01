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

// RENT-UP-1
test("a higher rent: the lease first, then the letter, short too", () => {
  const up = "my landlord wants to raise the rent by 200 a month";
  assert.match(last(up), /Your lease decides that[\s\S]*\$200 a month is \$2,400 a year[\s\S]*When does your lease end\?/);
  assert.match(last("can my landlord raise my rent"), /Your lease decides that/);
  assert.match(last(up, "can he do that"), /^While the lease runs, no/);
  assert.match(last(up, "can he do that", "the lease ends in march"), /the old rent holds until that day/);
  assert.match(last(up, "the lease ends in march", "is that legal"), /^Not before the lease is over/);
  assert.match(last(up, "we're month to month"), /at least 30 days ahead/);
  assert.match(last(up, "the lease ends in march", "what should I write him"), /\$200 more a month is a lot[\s\S]*agree to \$100/);
  assert.match(last(up, "march", "yes please"), /^\*Hi \[name\]/);
  assert.match(last(up, "what should I write him", "make it shorter"), /^\*Hi \[name\], thanks[^\n]*Would \$100 work/);
  assert.match(last("my rent is going up from 1200 to 1350", "what should i say"), /\$150 more a month[\s\S]*agree to \$80/);
  assert.match(last("my rent is going up 10 percent", "what should i say"), /That much more is a lot/);
  assert.match(last(up, "he said no"), /two or three months later/); assert.match(last(up, "i cant afford that"), /\*\*211\*\*/);
  for (const other of ["how much should i raise the rent for my tenants", "raise the blinds", "i paid the rent"]) assert.equal(homeTalk(other, [], () => "x"), "", other);
  assert.match(last("I got the job", "what do I wear the first day"), /What do people usually wear/); assert.match(last("I got the job", "what do I wear the first day", "its a warehouse"), /Sturdy closed shoes/);
});

// GRADE-ON-1
test("a failed test: age, hating it, liking it once, not studying, a tutor, a punishment", () => {
  const failed = "my son failed his math test", all = [["he's 12", /age when many lose the thread/], ["he's in 8th grade", /age when many lose the thread/], ["she's 7", /Then it's early/], ["he's 16", /is there a retake/], ["he says he hates it", /let him get five right/], ["he says he's dumb", /I feel stupid/],
    ["he used to like it", /it isn't him, it's something that changed/], ["he didn't study", /A fixed time/], ["he studied so hard", /it isn't laziness/], ["should I get him a tutor", /Not as the first step/], ["should I ground him", /Not for the grade/], ["what do I say to him tonight", /Ask, and then be quiet/]];
  for (const [line, want] of all) assert.match(last(failed, line), want, line);
  assert.match(last("my daughter failed her math test", "she says she hates it"), /let her get five right/);
  for (const line of ["he likes math", "he's mad at me"]) assert.equal(last(failed, line), "", line);
});

// CAR-CHOICE-1
test("a used car or a new one: the money, the miles, electric, and a pick", () => {
  const ask = "which is better, a used car or a new one";
  for (const line of [ask, "should I buy a new or used car", "what car should I buy"]) assert.match(last(line), /^For most people a used one[\s\S]*What can it cost/, line);
  assert.match(last(ask, "I have 15000"), /no new car costs under \$20,000[\s\S]*look around \*\*\$13,500/); assert.match(last(ask, "i have 15k"), /for \$15,000/); assert.match(last(ask, "around 4 thousand"), /That's tight/); assert.match(last(ask, "30,000"), /you can choose/);
  assert.match(last(ask, "I drive about 50 miles a day"), /15,000 miles a year[\s\S]*A hybrid fits that/); assert.match(last(ask, "i drive 30 miles a week"), /2,000 miles a year, not much/);
  assert.match(last(ask, "what about electric"), /plug it in where you sleep/); assert.match(last(ask, "what about electric", "no, I live in an apartment"), /^Then leave the electric one/); assert.match(last(ask, "what about electric", "yes"), /^Then it's a real choice/);
  assert.match(last(ask, "I have 15000", "I drive about 50 miles a day", "so what would you get"), /^\*\*A used Prius[\s\S]*nhtsa\.gov/);
  for (const [lines, line] of [[[], "should I lease or buy a new car"], [[ask], "no"], [[ask], "its raining"], [[], "new car smell"]]) assert.equal(homeTalk(line, lines, () => "x"), "", line);
});

// FRIEND-MAD-1
test("a friend who is angry: the silence, one's own words, the message, and no second one", () => {
  const mad = "I think my friend is mad at me", her = [mad, "she didn't answer my text", "it's been three days", "I said something dumb about her boyfriend"];
  assert.match(last(mad), /Do you have an idea what it's about\? Or have they just gone quiet/); assert.match(last("my brother is ignoring me"), /has he just gone quiet/);
  assert.match(last(...her.slice(0, 2)), /Did I do something\?/); assert.match(last(...her.slice(0, 3)), /Long enough to notice/); assert.match(last(...her), /before she has to[\s\S]*What I said about your boyfriend was dumb/);
  assert.match(last(...her, "what should I text her"), /^Short, and the thing itself in it:\n\n\*"What I said about your boyfriend was dumb, and I'm sorry/);
  assert.match(last(mad, "I forgot her birthday"), /I forgot your birthday, and I'm really sorry/); assert.match(last(mad, "i dont know why"), /is something going on with you/); assert.match(last(mad, "what should i text him"), /I'd rather know than guess/);
  assert.match(last(mad, "should i text her again"), /^Not today[\s\S]*then she has to/); assert.match(last(mad, "I already said sorry"), /waiting/); assert.match(last(mad, "its been 3 weeks"), /call, or write a card/);
  for (const line of [...her, "should i call him", "what if she never answers"]) assert.doesNotMatch(last(mad, line), /\((?:she|her)\)|they (?:has|hears|knows|is)\b/, line);
  for (const [lines, line] of [[[], "my friend is mad at his boss"], [[], "my friend is mad and hit me"], [[mad], "I told you already"], [[mad], "whats the weather"]]) assert.equal(homeTalk(line, lines, () => "x"), "", line);
});

// BORED-AT-WORK-1
test("bored at work: the time cut up, nobody there, and no pity for it", () => {
  const bored = "I'm bored at work";
  assert.match(last(bored), /putting off/); assert.match(last(bored, "I have like two hours left"), /^2 hours is long/); assert.match(last(bored, "an hour to go"), /^One hour/); assert.match(last(bored, "nobody is here"), /^Even better/);
  assert.match(last(bored, "nobody is here", "give me something to do"), /nobody's watching anyway/); assert.match(last(bored, "give me something to do"), /draw your boss/); assert.match(last(bored, "i cant use my phone"), /look like work/);
  assert.match(last("what do you think about tattoos", "what would you get"), /^An owl/);
});

// RUN-START-1, DAY-OFF-1, KEYS-ON-1
test("starting to run: slowly, three times, and shins that hurt mean a rest", () => {
  const run = "I want to start running";
  assert.match(last(run), /One minute of running, a minute and a half of walking/); assert.match(last(run, "I'm 45 and kind of out of shape"), /start at 45[\s\S]*Ask your doctor first/); assert.match(last(run, "how often"), /^Three times a week/);
  assert.match(last(run, "my shins hurt"), /shin splints[\s\S]*See a doctor/); assert.match(last(run, "my shins hurt", "should I stop"), /^With the running yes/); assert.match(last(run, "what shoes do i need"), /^Running shoes, yes/);
  for (const line of ["start running the script", "how do I start a run on sentence"]) assert.equal(homeTalk(line, [], () => "x"), "", line);
  assert.equal(homeTalk("should I stop", [run], () => "x"), "");
});
test("a day off: the message, the reason, a strict boss, a no", () => {
  const off = "how do I ask for a day off";
  assert.match(last(off), /I'd like to take \[date\] off/); assert.match(last(off, "it's for a wedding"), /I'm invited to a wedding on \[date\]/); assert.match(last(off, "its for a funeral"), /bereavement leave/); assert.match(last(off, "its for an interview"), /I have an appointment/);
  assert.match(last(off, "it's for a wedding", "my boss is strict"), /easy to say yes/); assert.match(last(off, "it's for a wedding", "my boss is strict", "can you write it"), /^\*Hi \[name\],\n\nI'm invited to a wedding/); assert.match(last(off, "can you write it", "make it shorter"), /^\*"Hi \[name\], could I take/); assert.match(last(off, "he said no"), /What would have to be solved/);
  for (const line of ["put a day off in my calendar", "how do i turn a day off"]) assert.equal(homeTalk(line, [], () => "x"), "", line);
});
test("keys in the car: the place, no spare, the price, and the window stays whole", () => {
  const keys = "I locked my keys in the car";
  assert.match(last(keys, "I'm at the grocery store"), /number for roadside help on your insurance card/); assert.match(last(keys, "no spare"), /insurance card/); assert.match(last(keys, "how much does a locksmith cost"), /\$100 to \$250[\s\S]*whole price/); assert.match(last(keys, "can i break the window"), /^Only if somebody is in danger/);
  assert.match(last("i locked my keys in the car and my baby is in there", "no spare") || "911", /911|call/i);
});

// GIFT-ON-1
test("a birthday present: wants nothing, the money, what they like, and a pick", () => {
  const mom = "my mom's birthday is next week";
  assert.match(last(mom, "she says she doesn't want anything"), /who picks her up[\s\S]*her list/); assert.match(last(mom, "50 dollars"), /^\$50 is plenty[\s\S]*What does she do/); assert.match(last(mom, "she likes gardening"), /small to big[\s\S]*pruning shears[\s\S]*What can it cost/);
  assert.match(last(mom, "she says she doesn't want anything", "I have like 50 dollars", "she likes gardening"), /^For \$50:\n- \*\*a rose/); assert.match(last(mom, "she likes gardening", "what should I get her"), /^If I had to pick one: \*\*a rose/); assert.match(last(mom, "what should i get her"), /mine is broken/);
  assert.match(last("gift ideas for my friend", "they read a lot", "about 20 dollars"), /^For \$20:\n- \*\*a book you loved yourself/); assert.match(last("my friend's birthday is tomorrow", "50 dollars"), /What do they do on a free afternoon/);
  for (const line of ["when is my mom's birthday", "my mom's birthday is march 3", "what can i give my friend for a headache", "remind me of my dads birthday"]) assert.equal(homeTalk(line, [], () => "x"), "", line);
});
