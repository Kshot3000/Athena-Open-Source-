// HOME-TALKS-1: what comes after the first answer in everyday talks at home.
import test from "node:test";
import assert from "node:assert/strict";
import { homeSooner, homeTalk } from "../ui/home-talks.mjs";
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

// QUIT-OR-STAY-1
test("quit or stay: the years, the money, the family, and what she would do", () => {
  const quit = "I can't decide if I should quit my job";
  assert.match(last(quit), /would you still be there in two years/); assert.match(last(quit, "I've been there for 10 years"), /^10 years make it hard/); assert.match(last(quit, "I've been there for 3 months"), /still short/);
  assert.match(last(quit, "the pay is good but I hate it"), /what do you really need in a month/); assert.match(last(quit, "i hate it"), /Sunday nights/); assert.match(last(quit, "my wife thinks I should stay"), /Does she know how bad it really is/);
  assert.match(last(quit, "the pay is good but I hate it", "what would you do"), /^I'd go, but not tomorrow/); assert.match(last(quit, "what would you do"), /^I'd look around/); assert.match(last(quit, "but i dont have another job"), /first the new one, then the letter/);
  for (const line of ["write a resignation letter, i want to quit my job", "how do i quit smoking"]) assert.equal(homeTalk(line, [], () => "x"), "", line);
});

// SAVE-MONEY-1
test("saving money: one sum, from the pay and the rent, and the same one to the end", () => {
  const save = "how do I save money";
  assert.match(last(save), /on the day your pay comes/); assert.match(last(save, "I make like 3000 a month"), /\*\*\$150 a month,\*\*[\s\S]*\$1,800/); assert.match(last(save, "i make 48000 a year"), /\*\*\$200 a month/); assert.match(last(save, "i make 800 a week"), /\*\*\$175 a month/);
  assert.match(last(save, "I make like 3000 a month", "rent is 1200"), /^\$1,200 of \$3,000 is 40 percent[\s\S]*\$1,800 is left[\s\S]*\*\*\$150 a month\*\*/); assert.match(last(save, "rent is 1200"), /^And what comes in/);
  assert.match(last(save, "I make like 3000 a month", "rent is 1200", "I eat out a lot"), /130 to 170 dollars/); assert.match(last(save, "I make like 3000 a month", "rent is 1200", "I eat out a lot", "where should I start"), /\*\*\$150\*\* every month/);
  assert.match(last(save, "theres nothing left"), /\*\*211\*\*/);
  for (const line of ["how do i save money on taxes", "save the document", "how do i save money on gas"]) assert.equal(homeTalk(line, [], () => "x"), "", line);
});

// BABY-CRIES-1
test("a crying baby: the age, fed, two hours, tired, and the doctor", () => {
  const baby = "my baby won't stop crying";
  assert.match(last(baby, "she's 2 months"), /hardest stretch[\s\S]*100\.4/); assert.match(last(baby, "he's 6 weeks old"), /hardest stretch/); assert.match(last(baby, "she's 3 months old"), /nearly made it/); assert.match(last(baby, "8 months"), /An ear or a cold/);
  assert.match(last(baby, "I already fed her"), /^Good, that's off the list\. Don't feed again[\s\S]*hair around a toe/); assert.match(last(baby, "i changed her diaper"), /off the list\. Now these/);
  assert.match(last(baby, "it's been two hours"), /call the doctor's number now/); assert.match(last(baby, "I'm so tired"), /^Of course you are[\s\S]*Don't sit down on the couch/); assert.match(last(baby, "nothing works"), /ten minutes/); assert.match(last(baby, "is it colic"), /One baby in five/);
  assert.match(last(baby, "should i call the doctor"), /not three months old yet/); assert.match(last(baby, "she finally fell asleep"), /You did that/); assert.match(homeSooner("she threw up", [baby]), /No water to a baby under six months/); assert.equal(homeSooner("she threw up", []), "");
});

// SORE-BACK-1
test("a sore back: where, from what, the leg, stretches, the doctor, since when", () => {
  const back = "my back hurts";
  assert.match(last(back, "from sitting all day"), /Get up every half hour/); assert.match(last(back, "i lifted a couch"), /a muscle is strained/); assert.match(homeSooner("from shoveling snow", [back]), /a muscle is strained/); assert.match(last(back, "lower back"), /does it go down into the leg/); assert.match(last(back, "between my shoulder blades"), /pressure in the chest/);
  assert.match(last(back, "it goes down my leg"), /sciatica[\s\S]*emergency room/); assert.match(last(back, "down both legs"), /^\*\*Both legs is different/); assert.match(last(back, "what stretches can I do"), /Knee to chest[\s\S]*The cat/); assert.match(last(back, "should I see a doctor"), /\*\*Emergency room, now:\*\*/);
  assert.match(last(back, "it's been three weeks"), /Make an appointment/); assert.match(last(back, "a year"), /Make an appointment/); assert.match(last(back, "since yesterday"), /still fresh/); assert.match(last(back, "two days"), /still fresh/);
});

// TRIP-1
test("a trip: the sum adds up, nothing known is asked again, and a named place stays with her model", () => {
  const trip = "can you help me plan a trip", warm = "somewhere warm in february", app = ask => parseQuickRequest(ask, new Date(), "", [])?.answer ?? "", after = (...lines) => homeTalk(lines.at(-1), lines.slice(0, -1), app);
  assert.match(after(trip), /Don't start with the place/); assert.match(after(trip, warm), /South Florida/); assert.match(after("where is it warm in february"), /South Florida/);
  const sum = after(trip, warm, "two adults and a kid", "we have about 2000 dollars"), all = [...sum.matchAll(/\$([\d,]+)/g)].map(hit => Number(hit[1].replace(",", "")));
  assert.match(sum, /^\$2,000, all in\. For 5 days and 4 nights[\s\S]*Three tickets/); assert.equal(all[1] + all[3] + all[5] + all[6], 2000);
  assert.match(after(trip, warm, "we live in ohio"), /^Columbus to Orlando is about 800 miles/); assert.match(after(trip, warm, "from denver"), /^Denver to Phoenix/); assert.match(after(trip, warm, "two adults and a kid", "we live in ohio", "we have about 2000 dollars", "5 days"), /the numbers stand[\s\S]*plan the days/);
  for (const state of ["ohio", "michigan", "new york", "north carolina", "missouri", "texas", "california", "washington", "west virginia", "iowa", "georgia", "pennsylvania"]) assert.match(after(trip, warm, `we live in ${state}`), / is about [\d,]+ miles/, state);
  assert.match(after(trip, "4 of us", "a weekend"), /^Then don't fly/); assert.match(after(trip, "when should i book"), /five to six weeks/);
  for (const line of ["plan a trip to rome", "plan a business trip", "what should i pack for my trip", "remind me to book the trip", "help me plan a trip to italy in march"]) assert.equal(homeTalk(line, [], () => "x"), "", line);
  // The app gives four lines to the other readers and eight to these talks.
  const said = [trip, warm, "two adults and a kid", "we live in ohio", "we have about 2000 dollars", "5 days", "where should we go"]; assert.match(parseQuickRequest("when should i book", new Date(), said.at(-1), said.slice(-4), [], said)?.answer ?? "", /five to six weeks/);
});

// SCHOOL-NO-1
test("a child who doesn't want to go to school: age, stomach, somebody mean, and the message", () => {
  const no = "my kid doesn't want to go to school";
  assert.match(last(no), /Ask small, and not in the morning[\s\S]*How old are they/); assert.match(last("my daughter refuses to go to school"), /is she really afraid[\s\S]*How old is she/); assert.match(last(no, "he's 8"), /From one to ten/); assert.match(last(no, "she's 6"), /goodbye short/); assert.match(last(no, "he's 14"), /group chats/);
  assert.match(last(no, "he says his stomach hurts every morning"), /he isn't making it up[\s\S]*gone on Saturday/); assert.match(last(no, "I think someone is mean to him"), /The teacher tomorrow[\s\S]*Shall I write the message/); assert.match(last(no, "she won't tell me"), /she doesn't know how to say it/); assert.match(last(no, "its been three weeks"), /Longer than a week/);
  const sent = last(no, "he says his stomach hurts every morning", "I think someone is mean to him", "yes please"); assert.match(sent, /^\*Dear \[name\],\*[\s\S]*his stomach hurts on school mornings\. I think another child is being mean to him[\s\S]*Keep a copy/);
  assert.match(last("my daughter refuses to go to school", "what do I say to the teacher"), /My daughter \[name\][\s\S]*who she is with/);
  for (const line of ["my daughter wants to go to law school", "what time does school start", "my son doesn't want to go to college"]) assert.equal(homeTalk(line, [], () => "x"), "", line);
});

// INSTRUMENT-1
test("learning an instrument: the age, lessons, the first song, sore fingers, which one", () => {
  const guitar = "I want to learn guitar";
  assert.match(last(guitar), /Three chords/); assert.match(last("i want to learn piano"), /right hand first/); assert.match(last(guitar, "I'm 50"), /^50 is a good age[\s\S]*light strings/); assert.match(last(guitar, "do I need lessons"), /three or four lessons/); assert.match(last(guitar, "how long until I can play a song"), /one to two months/);
  assert.match(last(guitar, "my fingers hurt"), /10 to 15 minutes a day, then stop/); assert.match(last(guitar, "my wrist hurts"), /the wrist may not/); assert.match(last(guitar, "which guitar should i buy"), /stay in tune/); assert.match(last("i want to learn piano", "i dont have one"), /88 keys/); assert.match(last("my fingers hurt"), /^O/);
  for (const line of ["teach me piano", "play me a song on the piano", "how do i tune a guitar"]) assert.equal(homeTalk(line, [], () => "x"), "", line);
});

// LOSE-WEIGHT-1
test("losing weight: the pounds, no gym, breakfast, hungry, and nothing of it for a child or an eating disorder", () => {
  const thin = "I need to lose weight";
  assert.match(last(thin), /A pound or two a week/); assert.match(last(thin, "about 30 pounds"), /4 to 7 months[\s\S]*first ten as the goal/); assert.match(last(thin, "I don't like the gym"), /^Then don't go/); assert.match(last(thin, "what should I eat for breakfast"), /Two eggs/); assert.match(last(thin, "im always hungry"), /how diets end/); assert.match(last(thin, "should i try ozempic"), /come from a doctor/); assert.match(last(thin, "i always give up"), /too much at once/);
  for (const more of ["I'm 15", "i'm pregnant", "i throw up after eating"]) assert.equal(homeTalk("about 30 pounds", [thin, more], () => "x"), "", more);
  assert.equal(homeTalk("my daughter wants to lose weight", [], () => "x"), "");
});

test("the days of a trip: the road is counted, and a long drive isn't done in one day", () => {
  const trip = ["can you help me plan a trip", "somewhere warm in february", "two adults and a kid", "we live in ohio", "we have about 2000 dollars"];
  const week = homeTalk("plan the days", [...trip, "a week"], () => ""); assert.equal(week.match(/^\*\*Day \d:\*\*/gm).length, 7); assert.match(week, /Day 1:\*\* Drive eight hours, not more[\s\S]*3 full days there/); assert.match(homeTalk("plan the days", [...trip, "5 days"], () => ""), /only one full day/);
  assert.equal(homeTalk("plan the days", trip, () => ""), "", "not before the days are known");
});

// INTERVIEW-ON-1
test("a job interview: the kind of job, being fired, what to bring, nervous, a weakness, a first job", () => {
  const talk = "I'm nervous about my job interview tomorrow";
  assert.match(last(talk), /^That's normal[\s\S]*Three stories/); assert.match(last("I have a job interview tomorrow"), /Tell me about yourself[\s\S]*ask me a question like they would/); assert.match(last("should i send a thank you note after an interview"), /^Yes, the same evening/); assert.match(last("what should I wear to a job interview"), /^One step neater/); assert.match(last("what should i bring to an interview"), /copies of your resume/); assert.equal(last("what time is my interview"), ""); assert.match(last(talk, "it's for a warehouse job"), /lift and stand all day/); assert.match(last(talk, "it's for a warehouse job", "what will they ask me"), /lift and stand[\s\S]*These five/);
  assert.match(last(talk, "what do I say about being fired"), /I was let go[\s\S]*Don't hide it/); assert.match(last(talk, "what should I bring"), /copies of your resume/); assert.match(last(talk, "im so nervous"), /^That's normal/); assert.match(last(talk, "what if they ask about my weakness"), /^A real one/);
  assert.match(last(talk, "how do i answer why i left my last job"), /nowhere further to go/); assert.match(last(talk, "i've never had a job"), /invited you anyway/); assert.match(last(talk, "how much money should i ask for"), /What range/); assert.match(last(talk, "should i send a thank you note"), /three sentences/);
  assert.match(last(talk, "what do I say about being fired", "I was late too often"), /I was let go because I was late too often[\s\S]*That's why I'm here/); assert.match(last(talk, "i was let go", "i got into a fight with my boss"), /calmer/); assert.match(last(talk, "what if they ask about why i was fired", "they never told me why"), /didn't give a reason/); assert.equal(homeTalk("i was late too often", [talk], () => "x"), "");
  for (const line of ["interview with the vampire", "remind me of the job interview at 9", "I have to interview someone for the podcast"]) assert.equal(homeTalk(line, [], () => "x"), "", line);
  assert.equal(homeTalk("what do i need for the exam tomorrow", [talk], () => "x"), "");
});

// COUPLE-FIGHT-1, I-HIT-HER-1, WALL-HIT-1
test("fights with a partner: money, not listening, tonight, and nobody is sent to sit down together after a blow", () => {
  const fight = "my wife and I keep fighting";
  assert.match(last(fight), /feel alone with it|What do you two fight about/); assert.match(last(fight, "mostly about money"), /One evening a month[\s\S]*ask her once/); assert.match(last(fight, "she says I don't listen"), /Phone in another room[\s\S]*turn toward her/); assert.match(last(fight, "she says I don't listen", "what should I do tonight"), /You said I don't listen/);
  assert.match(last(fight, "about the dishes"), /never about the dishes/); assert.match(last(fight, "its always about the kids"), /Not in front of them/); assert.match(last("me and my husband had a fight", "he never helps"), /let him do it his way/); assert.match(last("i had a fight with my wife", "i yelled at her"), /^Then go first/);
  const hit = last(fight, "i hit her"); assert.match(hit, /^It's good that you say it[\s\S]*She comes first[\s\S]*1-800-799-7233/); assert.match(last(fight, "i hit her", "what should i do"), /^Today three things/); assert.match(last("i almost hit my husband"), /before it happened/);
  assert.equal(last("my husband and i fight a lot", "he hit me", "what should i do"), "", "care.mjs and the model with its hint, not an evening with a list");
  assert.match(last("my husband punched the wall"), /Are you afraid of him\?$/); assert.doesNotMatch([hit, last("my husband punched the wall"), last(fight, "she just walks away")].join(" "), /\((?:she|her)\)/i);
  for (const line of ["how do i make pancakes", "how do i talk to my teenager"]) assert.equal(homeTalk(line, [fight], () => "x"), "", line);
  for (const line of ["i hit my wife with a pillow", "I hit my husband's car by accident", "my wife and I had a baby"]) assert.equal(homeTalk(line, [], () => "x"), "", line);
});

// GARDEN-START-1, TICKET-LETTER-1
test("a garden from the balcony to the first seeds, and the letter against a parking ticket", () => {
  const garden = "I want to start a garden", ticket = "I got a parking ticket";
  assert.match(last(garden), /yard or a balcony/); assert.match(last(garden, "I only have a balcony"), /grows in pots/); assert.match(last(garden, "in my backyard"), /811/); assert.match(last(garden, "it gets sun in the afternoon"), /^Afternoon sun/); assert.match(last(garden, "its shady"), /eat the leaves of/); assert.match(last(garden, "full sun"), /you can have anything/); assert.match(last(garden, "how often do i water"), /two inches deep/);
  assert.match(last(ticket, "I was only gone for five minutes"), /one minute over counts like an hour/); const letter = last(ticket, "the meter was broken", "how do I write the letter"); assert.match(letter, /I contest this ticket\. The meter at this place did not work/); assert.doesNotMatch(letter, /minor|honest mistake/); assert.match(last(ticket, "but i paid"), /receipt/); assert.match(last(ticket, "what happens if i dont pay"), /late fee/);
  for (const line of ["sign a PDF", "10 minute ab workout", "the app is laggy"]) assert.equal(homeTalk(line, [ticket], () => "x"), "", line);
  assert.match(last("my wifi is so slow", "only in the bedroom", "the router is in the basement"), /through the ceiling/);
});

// HOUSE-FIRST-1
test("a first house: the price is worked out from pay, savings and debts, and a price named is checked against it", () => {
  const house = "I want to buy a house", told = [house, "we have 20000 saved", "I make 65000 a year"];
  assert.match(last(house), /What you earn in a year/); assert.match(last(house, "we have 20000 saved"), /what do you earn in a year/); assert.match(last(...told), /About \*\*\$185,000\*\*[\s\S]*\$1,517[\s\S]*\$5,550 for closing, \$9,500 down, and \$5,000 stays yours/);
  assert.match(last(...told, "400 a month car payment"), /stays at about \*\*\$185,000/); assert.match(last(...told, "can we afford a 250000 house"), /\$2,080 a month\*\*[\s\S]*no, not with these numbers/); assert.match(last(...told, "what about $150,000"), /yes, that fits/);
  assert.match(last("how much house can I afford", "we make 120k together", "we have $60,000 saved", "student loans 900 a month"), /\$345,000\*\*[\s\S]*\$2,700/); assert.match(last(house, "I earn 25 an hour", "i have 4000 in savings"), /What's missing is the start[\s\S]*\*\*\$12,500\*\*/); assert.match(last("can I afford a house on 50000 a year"), /How much have you saved/);
  assert.match(last(house, "my credit score is 640"), /FHA/); assert.match(last(house, "do i need 20 percent down"), /^Not 20 percent/); assert.match(last(house, "should we rent or buy"), /five years or more/); assert.match(last(house, "what do I do first"), /preapproval/);
  // The price found costs what lenders allow, to the dollar: loan, tax and insurance, and the insurance under 20 percent down.
  const loan = 185000 - 9450, month = loan * .006 / (1 - 1.006 ** -360) + 185000 * .016 / 12 + loan * .005 / 12; assert.ok(month <= 65000 * .28 / 12 && month > 65000 * .28 / 12 - 45, String(month));
  for (const line of ["I want to buy a house plant", "get a dog house", "i make 23.50 an hour how much is that a year", "365 divided by 7", "how do I start a fire"]) assert.equal(homeTalk(line, [house], () => "x"), "", line);
});

// MOM-FORGETS-1
test("a parent who forgets: what belongs to a doctor, suddenly is today, and a child is somebody else", () => {
  const mom = "my mom keeps forgetting things";
  assert.match(last(mom), /what she wanted in the kitchen[\s\S]*belongs to a doctor/); assert.match(last(mom, "she lives alone"), /The stove/); assert.match(last(mom, "I'm worried about her"), /care about her/); assert.match(last(mom, "she doesn't want to go to the doctor"), /mostly it's fear/); assert.match(last(mom, "is it alzheimers"), /nobody can from a few lines/); assert.match(last(mom, "how do i tell her"), /quiet moment/);
  const dad = "my dad is getting forgetful"; for (const line of ["since yesterday", "it started yesterday", "its only since last night"]) assert.match(last(dad, line), /^Sudden is something else[\s\S]*Call 911 now if\*\* his face/, line); assert.match(last(dad, "he got lost yesterday"), /call his doctor this week[\s\S]*in his pocket/); assert.match(last(dad, "he drives every day"), /Ride along/); assert.match(last("my wife keeps forgetting stuff", "she's 45"), /^At 45 it's seldom/);
  assert.match(last("my mom is turning 80", "she lives alone", "she keeps forgetting things"), /It's frightening/); assert.equal(last("my son is 8", "he keeps forgetting things"), ""); assert.equal(homeTalk("my son keeps forgetting things", [], () => "x"), ""); assert.doesNotMatch(last("i hit my husband", "what should i do"), /him decision/);
});

// NEW-CITY-1, CAR-NOISE-1, RAISE-1, and 3 am
test("new in a city, a noise in the car, a raise, and the middle of the night", () => {
  const city = "I just moved to a new city", car = "my car makes a weird noise", raise = "I got a raise";
  assert.match(last(city), /being recognized/); assert.match(last(city, "I don't know anyone"), /seeing the same people/); assert.match(last(city, "I'm kind of shy"), /Then not the party/); assert.match(last(city, "i miss my old friends"), /^Of course you do/); assert.match(last(city, "any tips"), /for this week/);
  assert.match(last(car), /When\*\* it does that/); assert.match(last(car, "it's a grinding when I brake"), /metal on metal/); assert.match(last(car, "it's a squealing when I brake", "is it safe to drive"), /gently and this week/); assert.match(last(car, "it's a grinding when I brake", "can i drive it to work"), /^No further than/); assert.match(last(car, "it's a squealing when I brake", "how much will it cost"), /\$250 to \$500 an axle/); assert.match(last("my car is making a loud knocking sound", "can i still drive it"), /^No\./); assert.match(last("there's a weird noise coming from my car", "it's like a humming", "left gets louder"), /probably right/);
  for (const line of ["I got a speeding ticket", "when do babies start talking", "can i drive to chicago in 2 hours", "how do I stop a draft under the door"]) assert.equal(homeTalk(line, [car], () => "x"), "", line);
  assert.match(last(raise), /^Congratulations/); assert.match(last(raise, "what should I do with the extra money"), /full match at work/); assert.match(last(raise, "it's 300 dollars a month"), /\$3,600 a year/); assert.match(last(raise, "it's 300 dollars a month", "I have 5000 in credit card debt"), /\$210 a month[\s\S]*under 3 years/); assert.match(last(raise, "5 percent"), /\$2,500 a year for every \$50,000/); assert.equal(homeTalk("I didn't get the raise", [], () => "x"), "");
  assert.match(last("I can't sleep", "it's 3 am"), /worst hour/); assert.match(last("I can't sleep", "it's 3 am", "what should I do"), /tomorrow at ten/); assert.match(last("I can't sleep", "nothing helps"), /^Just this/); assert.equal(homeTalk("I have to work on christmas", ["I can't sleep"], () => "x"), "");
});

// NEIGHBOR-DOG-1, DOG-CHOICE-1, FORGOT-IT-1, FIRST-DATE-1, FLYING-1, KID-PARTY-1, WET-PHONE-1, NEST-EMPTY-1, BEHIND-1, KID-PHONE-1
test("ten more talks go on from what was said, line after line", () => {
  const talks = [
    ["my neighbor's dog barks all night", /wears anybody down/, ["I already talked to him", /Write to him once/], ["should I call the police", /^Not 911/], ["what do I write him", /it's your neighbor/], ["is it even legal", /barking dog ordinance/], ["how do I sleep", /white noise/]],
    ["I forgot our anniversary", /^$/, ["it was yesterday", /give it back to you/], ["she's really mad", /^Of course she is hurt[\s\S]*while she is angry/], ["what do I do now", /wear something nice/], ["I already said sorry", /Does she talk to you/], ["are flowers enough", /gas station/]],
    ["I want to get a dog", /Good wish/, ["I live in an apartment", /does the lease allow it/], ["I work all day", /comes at noon/], ["what breed should I get", /wet Tuesday/], ["how much does a dog cost", /\$145 to \$505/], ["shelter or breeder", /Start at the shelter/], ["we have two kids", /How old are they/]],
    ["I have a first date tonight", /How nice/, ["we're going to a coffee shop", /Good choice/], ["I'm really nervous", /just as nervous/], ["what do I talk about", /Ask for stories/], ["what should I wear", /Clean shoes/], ["what if they don't like me", /cost you one coffee/]],
    ["I'm scared of flying", /good company/, ["my flight is tomorrow morning", /check in/], ["what if there's turbulence", /three passengers/], ["how do I calm down", /Breathe out long/], ["is it really safe", /^Yes, really/], ["can I take something", /your doctor/]],
    ["my daughter's birthday party is on saturday", /How old is the child/, ["she's turning 6", /^6 is the best age/], ["we have 10 kids coming", /^10 is a small herd/], ["what games can we play", /Freeze dance/], ["yes please", /^Six notes/], ["how long should the party be", /Two hours/], ["what do I need", /is there an allergy/], ["what if it rains", /goes inside/]],
    ["my phone won't charge", /lint/, ["I tried another cable", /isn't the cable/], ["it got wet yesterday", /film on the little contacts/], ["what now", /^Today: the wireless/], ["should I put it in rice", /^No rice/]],
    ["my daughter is leaving for college", /so well that she goes/, ["I already miss her", /cereal aisle/], ["how often should I call her", /on a day she picks/], ["she never calls", /no news/]],
    ["I'm behind on everything at work", /sheet of paper/, ["I have like 50 emails", /Sort by sender/], ["my boss wants a report by friday", /until Friday/], ["I don't know where to start", /First an hour for the report/], ["what do I tell my boss", /A, B and C/], ["I'm so overwhelmed", /tired head/]],
    ["my son wants a phone", /one of his own/, ["he's 10", /^At 10 a phone that calls/], ["all his friends have one", /oldest sentence/], ["what do you think", /^I'd give him a phone/], ["what rules should we have", /let him add/]],
  ];
  for (const [first, opening, ...rest] of talks) { const lines = [first]; assert.match(homeTalk(first), opening, first); for (const [line, want] of rest) { assert.match(homeTalk(line, lines), want, `${first} / ${line}`); lines.push(line); } }
  assert.match(homeTalk("my 13 year old wants an iphone"), /^At 13/); assert.match(homeTalk("it got wet", ["my phone won't charge"]), /Tap it on your palm/); assert.match(homeTalk("they won't talk to me", ["I forgot our anniversary"]), /while they are angry/);
  assert.match(homeTalk("what should I talk about on a first date"), /^Ask for stories/); assert.match(homeTalk("how long should a birthday party for my 4 year old be"), /^An hour and a half[\s\S]*Bubbles/);
  assert.match(homeTalk("should I invest it", ["I got a raise", "I have credit card debt"]), /^Later, yes/);
});
test("those ten talks leave alone what isn't theirs", () => {
  for (const line of ["I want to get a dog bed", "I want to have a hot dog", "my son called me on his phone", "my son went out", "the kids are going out tonight", "I'm behind on my rent", "I had a great first date", "my daughter wants to go to a party", "my son got hurt at the birthday party", "my neighbor's dog died", "I hate flying ants", "my kid needs a phone charger", "my daughter wants a new iphone case", "I'm nervous about the flight simulator"]) assert.equal(homeTalk(line), "", line);
  for (const [first, line] of [["I'm scared of flying", "is it safe to cosleep"], ["my daughter's birthday party is on saturday", "what time is it in Tokyo"], ["my daughter's birthday party is on saturday", "what should I cook tonight"], ["my phone won't charge", "I spilled coffee on my shirt"], ["my phone won't charge", "how much is tesla stock"], ["I have a first date tonight", "should I pay off debt or save"], ["I'm behind on everything at work", "how do I ask my boss for a raise"], ["I want to get a dog", "what are good habits for students"]]) assert.equal(homeTalk(line, [first]), "", line);
});

test("no placeholder is ever left in an answer: herself, himself, themselves", () => {
  const talk = ["my mom keeps asking the same questions", "for about six months"]; const said = homeTalk("is it alzheimers", talk) ?? ""; assert.match(said, /decide herself/); assert.match(homeTalk("is it alzheimers", ["my dad keeps asking the same questions", "for about six months"]) ?? "", /decide himself/);
  assert.doesNotMatch(said, /\((?:she|her|herself)\)/i);
});

test("\"too much work\" about a dessert is not about a job", () => {
  assert.equal(homeTalk("too much work", ["i'm making tacos", "okay what about dessert"]) ?? "", ""); assert.match(homeTalk("too much work", ["my boss gave me two new projects"]) ?? "", /^Then first a minute of quiet/); assert.match(homeTalk("too much work") ?? "", /^Then first a minute of quiet/);
});

test("an interview and nervous in one sentence: the nerves first, the questions after", () => {
  const line = "I have an interview tomorrow and I'm nervous"; assert.match(homeTalk(line), /^That's normal, and they expect it/); assert.match(homeTalk("what will they ask", [line]), /Tell me about yourself/); assert.match(homeTalk("I have an interview tomorrow"), /^\*\*These five/);
});

test("a long drive after a bad night, somebody's new baby, a room to paint, a pet on your feet, an allergy told", () => {
  const talk = (...lines) => homeTalk(lines.at(-1), lines.slice(0, -1)) ?? "";
  for (const lines of [["i slept terribly", "the neighbors had a party", "i have to drive to my sister's today"], ["i only slept 3 hours and i have to drive to work"], ["can i drive if i only slept 2 hours"]]) assert.match(talk(...lines), /^After a night like that, please don't just set off/);
  assert.match(talk("i'm so tired", "i have to drive home"), /^How tired\?/); assert.match(talk("i slept terribly", "i have to drive to my sister's", "it's four hours"), /^That's too long for a night like that/); assert.match(talk("i'm so tired", "i have to drive home", "20 minutes"), /^Short doesn't make it safe/);
  for (const lines of [["i have to drive to my sister's today"], ["i have to drive to my sister's", "it's four hours"], ["he drives me crazy"], ["i slept 8 hours", "i have to drive to work"], ["i'm so tired of this"]]) assert.equal(talk(...lines), "", lines.join(" / "));
  // "She" who is tired is the mother. Nothing goes into the crib.
  assert.match(talk("she just had a baby", "a girl", "she's really tired"), /^Then the best present is sleep\.[\s\S]*Go lie down/); assert.match(talk("my sister had a baby", "what should i bring her"), /^Dinner\./); assert.match(talk("my friend had a baby what should i bring"), /^Dinner\./); assert.match(talk("she just had a baby", "i have a cold"), /^Then wait with the visit/);
  for (const line of ["my cat had babies", "my sister had a baby shower", "she had a baby blue dress on", "my dog had a baby bird in his mouth", "my friend has a baby and a toddler"]) assert.equal(talk(line), "", line);
  assert.equal(talk("she just had a baby", "what can i give my 2 year old for a cough"), ""); for (const line of ["chat", "shorter", "goodnight", "she's vegetarian"]) assert.equal(talk("my dog sat on my feet all evening", line), "", line); assert.equal(talk("i want to paint the bedroom", "how long do i cook rice"), "");
  const room = ["i'm thinking about painting the bedroom", "something calm", "we have a gray floor", "my husband wants green"];
  assert.match(talk(...room), /^It depends on the green/); assert.match(talk(...room, "is that too dark"), /^Not if you take it two shades lighter/); assert.match(talk(...room, "where do i start"), /^You can do this[\s\S]*bedroom[\s\S]*1978/); assert.doesNotMatch(talk(...room), /cardboard/);
  assert.match(talk("my dog sat on my feet all evening"), /What's your dog's name\?$/); assert.match(talk("my cat is sleeping on my lap", "luna"), /^Luna!/); assert.equal(talk("why does my dog sleep on my feet"), ""); assert.equal(talk("my dog is lying on the floor and won't get up"), "");
  assert.match(talk("he's allergic to eggs"), /no eggs for him/); assert.match(talk("my daughter is allergic to tree nuts"), /no tree nuts for her/); assert.equal(talk("i'm allergic to mornings"), "");
});

test("BROKEN-IN-1: after a break-in, who is still inside hears to get out, and then what comes next", () => {
  const talk = (...lines) => homeTalk(lines.at(-1), lines.slice(0, -1)), start = "somebody broke into my house";
  assert.equal(talk(start), ""); assert.match(talk(start, "yes im inside"), /^Then go now, by the nearest door[\s\S]*Lock yourself in a room/); assert.match(talk("we got robbed", "i think hes still here"), /^Then go now/);
  assert.match(talk(start, "im out"), /^Good, that was the most important part/); assert.match(talk(start, "can i go back in"), /^Not before the police/); assert.match(talk(start, "the police just left"), /^Then the house is yours again/);
  assert.match(talk(start, "my passport is gone"), /^I'm sorry\. Papers first/); assert.match(talk(start, "they took my grandfather's medals"), /old pictures/);
  for (const line of ["what should i cook tonight", "im at home depot", "someone called me"]) assert.equal(talk(start, line), "", line);
  assert.equal(talk("someone broke into my car", "yes im inside"), "");
});

test("HOME-TALKS-2: a pet that doesn't eat, and when the vet has to see it", () => {
  const talk = (...lines) => homeTalk(lines.at(-1), lines.slice(0, -1));
  assert.match(talk("my dog won't eat today"), /^One skipped meal happens[\s\S]*more than a day/); assert.match(talk("my cat won't eat"), /a whole day without food is too long for a cat/); assert.match(talk("my puppy skipped breakfast"), /if a second meal goes by, call the vet today/);
  const dog = ["my dog won't eat today", "he's nine", "he drank some water"];
  assert.match(talk(...dog.slice(0, 2)), /^A good age, he has some reserve/); assert.match(talk(...dog), /^That's the good half/); assert.match(talk(...dog, "should i be worried"), /^Not yet/);
  // What was told decides: thirst, something eaten, a whole day, a very young or a weak animal.
  assert.match(talk(...dog, "he ate something in the yard yesterday"), /Call your vet today/); assert.match(talk("my dog won't eat", "he ate something in the yard", "he's four", "should i be worried"), /^A little, yes/);
  assert.match(talk("my dog won't eat", "he drinks a lot"), /kidneys or diabetes/); assert.match(talk("my dog won't eat", "he's really weak"), /^Yes, call the vet today/); assert.match(talk("my dog won't eat", "she's 10 weeks old"), /^So young/);
  assert.match(talk("my cat won't eat", "since yesterday"), /A whole day without food is the line for a cat/); assert.match(talk("my dog won't eat", "for two days"), /time to call the vet today/); assert.match(talk("my dog won't eat", "he ate a little"), /^Good!/);
  for (const line of ["my dog won't eat his pills", "my son won't eat", "my dog won't eat and he threw up", "my dog won't eat broccoli"]) assert.equal(talk(line), "", line);
  assert.match(talk("my cat hasn't eaten since yesterday"), /^Yes\. A whole day/); assert.match(talk("my dog hasn't eaten in two days"), /time to call the vet today/); assert.match(talk("my dog stopped eating and just lies there"), /^Yes, call the vet today/);
  assert.match(last("my dog won't get up", "he's just lying there"), /don't wait for the morning/); assert.doesNotMatch(last("my dog won't walk past the vet"), /emergency/);
});

test("HOME-TALKS-2: a speeding ticket is not paid before the court was asked", () => {
  const ticket = ["i got a speeding ticket", "it was 15 over", "first one ever"];
  assert.match(last(...ticket.slice(0, 1), "180 dollars"), /^And that's only the part you see/); assert.match(last(...ticket.slice(0, 2)), /^15 over is an ordinary ticket/); assert.match(last(...ticket), /traffic school/);
  assert.match(last(...ticket, "should i just pay it"), /^Not yet[\s\S]*15 over/); assert.match(last(...ticket, "will my insurance go up"), /24% more on average/); assert.match(last(...ticket, "what do i say"), /The number of the court/);
  assert.match(last(ticket[0], "i was going 70 in a 40"), /^30 over is no small ticket/); assert.match(last(ticket[0], "i was going 70 in a 40", "should i just pay it"), /^Not before a traffic lawyer/); assert.match(last(ticket[0], "what happens if i ignore it"), /^Please don't/);
  assert.match(last("will a speeding ticket raise my insurance"), /^Mostly yes/); assert.match(last(ticket[0], "should i pay it"), /^It depends on what it costs you/);
});

test("HOME-TALKS-2: lunch at work keeps to what was said, and no list comes twice", () => {
  const lunch = ["what can i have for lunch at work", "i hate salad", "no microwave there"];
  assert.match(last(lunch[0]), /^Things that survive a bag/); const lists = [1, 2, 3].map(n => last(...lunch.slice(0, n))); assert.equal(new Set(lists).size, 3);
  assert.doesNotMatch(last(...lunch, "i'm vegetarian"), /turkey|[Cc]hicken|[Tt]una|salmon|Chili/); assert.match(last(...lunch, "i'm vegetarian"), /^Vegetarian:/); assert.doesNotMatch(last(...lunch, "i'm vegan"), /cheese|egg|[Yy]ogurt|[Cc]hicken|turkey|[Tt]una|salmon/);
  assert.doesNotMatch(last(...lunch, "i'm allergic to nuts", "something else"), /nuts|peanut|[Pp]esto/i); assert.match(last(...lunch, "something warm"), /thermos/); assert.match(last(...lunch, "there's no fridge"), /^Two hours without cooling/); assert.equal(homeTalk("i hate running", lunch), "");
});

test("HOME-TALKS-2: a mother who visits, and a first big dinner", () => {
  const mom = ["my mom's coming for a week", "she criticizes everything"];
  assert.match(last(mom[0]), /bracing yourself/); assert.match(last(...mom), /One sentence, always the same/); assert.match(last(...mom, "my cooking"), /give her the kitchen/); assert.match(last(...mom, "the house is a mess"), /Two hours are enough/);
  assert.match(last(...mom, "how do i survive this"), /^With a plan/); assert.match(last(...mom, "she means well i guess"), /both can be true/); assert.match(last("my dad is visiting next week", "he wants to stay longer"), /if he asks for more/); assert.match(last("my in laws are coming for christmas", "they're really critical"), /What do they pick on most/);
  for (const line of ["my mom is coming tomorrow for her surgery", "remind me my mom is coming tomorrow", "is my mom coming tomorrow"]) assert.doesNotMatch(last(line), /company/, line);
  const feast = ["it's my first thanksgiving hosting", "twelve people"];
  assert.match(last(feast[0]), /^Your first one!/); assert.match(last(...feast), /^12, a full table/); assert.match(last(...feast, "when do i start cooking it"), /^For 12 you need about 12 pounds[\s\S]*What time/); assert.match(last(...feast, "when do i start cooking it", "at 4"), /^To eat at 4:00 PM, put it in at/);
  assert.match(last(...feast, "what can people bring"), /five bags of rolls/); assert.match(last(...feast, "what can people bring", "yes please"), /^Here it is/); assert.match(last(...feast, "my sister is vegan"), /stuffed squash/);
  for (const line of ["show me my photos from thanksgiving", "i'm alone for thanksgiving", "i'm making dinner for my wife", "what should i cook for thanksgiving"]) assert.equal(homeTalk(line, []), "", line);
});
