// FAMILY-USE-4: the road, the plane, the table and the frozen turkey, two days before Christmas.
import assert from "node:assert/strict";
import { test } from "node:test";
import { screenInput } from "../ui/aegis-screen.mjs";
import { beforeBooked } from "../ui/before-due.mjs";
import { parseCalendarFollow } from "../ui/calendar-source.mjs";
import { usedEarlier } from "../ui/earlier-chats.mjs";
import { answersHerself, dietHint, helpHint, helpKind, magicHint, withDiet, withEverydayHelp } from "../ui/everyday-help.mjs";
import { parsePlayRequest, playAnswer } from "../ui/instrument-source.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const now = new Date(2026, 11, 23, 14), quick = (text, ...earlier) => parseQuickRequest(text, now, earlier.at(-1) ?? "", earlier)?.answer ?? "";
const all = rows => { for (const [text, words, ...earlier] of rows) assert.match(quick(text, ...earlier), words, text); }, none = texts => { for (const text of texts) assert.equal(quick(text), "", text); };

test("when to leave, and what the gas costs", () => {
  all([["driving 300 miles tmrw to my sister, when should we leave to be there by 2", /^Leave at \*\*8:45 AM\*\* to be there by 2:00 PM\. 300 miles are about \*\*5 hours\*\*/], ["how long does it take to drive 300 miles", /^300 miles are about \*\*5 hours\*\*/], ["how long to drive 60 miles at 70 mph", /50 minutes.*at 70 mph/],
    ["we have to drive 45 miles what time do we leave to be there at 9am", /^Leave at \*\*8:00 AM\*\*/], ["driving 900 km when should i leave to be there by 6pm", /^Leave at \*\*7:45 AM\*\*/],
    ["gas is 3.29 and car does 28 mpg how much is that", /^300 miles at 28 mpg takes about 10\.7 gallons\. At \$3\.29 a gallon that is \*\*\$35\.25\*\*, or \$70\.50 there and back/, "driving 300 miles tmrw to my sister"], ["how many gallons for 450 miles at 25 mpg", /18\.0 gallons/]]);
  none(["gas is 3.29 and car does 28 mpg how much is that", "how long does it take to run a marathon", "how long to charge a tesla for 300 miles", "i drove 300 miles yesterday", "how far is the moon"]);
  // Since MAP-TALK-1 running has a pace of its own, and is never told as driving.
  assert.match(quick("how long does it take to run 5 miles"), /of running/);
});

test("a flight that is cancelled, and what may come along", () => {
  all([["flight got cancelled what are my rights", /Your money back[^]*7 business days[^]*no US rule asks for that/], ["my flight is delayed 5 hours can i get a refund", /3 hours or more late/], ["our flight from paris was cancelled do they owe us a hotel", /From Europe[^]*250 to 600 euros/],
    ["can i bring a pie on the plane", /^\*\*Yes\.\*\*/], ["can i take gravy through security", /^\*\*Only a little\.\*\*.*3\.4 oz/], ["can i pack a power bank in my checked bag", /^\*\*Carry-on only\.\*\*/], ["can i bring wine and cookies in my carry on", /Cookies\*\*: yes[^]*Wine\*\*: checked bag/], ["can i bring wrapped presents on the plane", /open them/]]);
  none(["is my flight delayed", "how do i cancel my flight and get a refund", "can i bring my dog on the plane", "what can i bring on a plane", "is there wifi on the plane", "write an email to the airline, my flight was cancelled and i want a refund"]);
});

test("a table of guests", () => {
  all([["how much wine for 10 adults", /^About \*\*8 bottles\*\*.*\*\*4\*\*/], ["how big a turkey for 10 people", /\*\*10 pounds\*\*/], ["what size turkey for 8 adults and 4 kids", /\*\*10 pounds\*\*/], ["how many potatoes for mash for 9", /\*\*4½ pounds\*\*/], ["how much ham for 10 people", /\*\*3½ to 5 pounds\*\*/], ["how much prime rib for 8", /\*\*4 ribs\*\*/]]);
  none(["how many chairs for 9 people", "how many people live in turkey", "how many potatoes in a pound", "how much does wine cost for 10 people"]);
});

test("what is open, and the post", () => {
  all([["whats open on christmas day", /Most big stores are closed[^]*Walgreens/], ["is walmart open on christmas", /^Walmart is closed on Christmas Day/], ["is walmart open tomorow night", /^Walmart is open on Christmas Eve and closes at \*\*6 PM/], ["is it too late to mail cards", /^It is too late for Christmas Day itself[^]*December 17/]]);
  none(["is the library open on christmas", "can i open my presents on christmas eve", "is it too late to send an email"]);
  // Another year has other hours.
  assert.equal(parseQuickRequest("is walmart open on christmas", new Date(2027, 11, 23)), null);
});

test("the frozen turkey, and \"it\" from the message before", () => {
  const bird = "how long do i cook a 14 pound turkey", ice = "its still frozen!! xmas is friday";
  all([[ice, /6 to 8 hours from fully frozen[^]*3 to 4 days, which is too long now[^]*5¾ to 6½ hours[^]*Never fry a frozen turkey/, bird], ["what time do i put it in if we eat at 5", /^To eat at 5:00 PM, put it in at \*\*12:15 PM\*\*[^]*still frozen when it goes in\*\*.*10:00 AM/, bird, ice], ["we eat at 5 when do i put it in, 14 pounds", /12:15 PM/, bird],
    ["can i cook a frozen turkey", /^Yes, that works\./], ["my 20 lb turkey is still frozen and dinner is tomorrow", /10 to 12 hours/], ["how long do i cook it", /10 pound ham/, "i bought a 10 pound ham"]]);
  assert.match(quick("what time is it", bird), /^It is/); assert.equal(quick("when should i put it in the mail", bird), ""); assert.equal(quick("my computer is still frozen", bird), ""); assert.equal(quick("its still frozen"), "");
});

test("grams of sugar in cups, and how many weeks that is", () => {
  all([["how much sugar is 200g in cups", /about 1 cup/], ["200 grams of butter is how many cups", /7\/8 cup/], ["n how many weeks is that", /^68 days are 9 weeks and 5 days\.$/, "how many days until march 1"]]); assert.equal(quick("how much is 200g in cups"), "");
});

test("a lost wallet, lights at night, a dry tree", () => {
  all([["lost my wallet what do i do first", /^Lock your cards first/], ["is it safe to leave the tree lights on overnight", /^Better not\./], ["tree is dropping needles everywhere", /dry tree burns very fast/]]);
  none(["i lost weight", "is it ok to leave the lights on for my plants overnight", "found my wallet", "why do trees drop leaves"]);
});

test("\"remind me an hour before\" is about what just went on the calendar", () => {
  const flight = { title: "Mom flight arrives", start: new Date(2026, 11, 24, 15, 40), end: new Date(2026, 11, 24, 16, 40), allDay: false }, set = text => beforeBooked(text, flight, now);
  assert.equal(+set("remind me an hour before").due, +new Date(2026, 11, 24, 14, 40)); assert.match(set("remind me an hour before").text, /^Mom flight arrives \(Thursday, December 24 at 3:40 PM\)$/); assert.equal(+set("remind me 30 minutes before").due, +new Date(2026, 11, 24, 15, 10));
  assert.match(set("remind me the day before").reply, /gone by already/); assert.equal(set("remind me in an hour"), null); assert.equal(beforeBooked("remind me an hour before", null, now), null); assert.equal(beforeBooked("remind me an hour before", { ...flight, allDay: true }, now), null);
  assert.equal(parseCalendarFollow("delete moms flight", now, [flight])?.do, "drop"); assert.equal(parseCalendarFollow("delete the news", now, [flight]), null);
});

test("what somebody doesn't eat, and what a child believes", () => {
  assert.match(dietHint("5 vegetarian dinners for the week"), /^Every single dish is vegetarian: no beef.*turkey/); assert.match(dietHint("menu for christmas, my daughter is vegan"), /^What you name for that person is vegan/); assert.match(dietHint("my son has a peanut allergy what snacks can i bring to the party"), /^Every single dish is without nuts/);
  for (const text of ["is honey vegan", "what is a vegan", "write a poem about vegetarians", "dinner ideas"]) assert.equal(dietHint(text), "", text);
  assert.match(magicHint("how do reindeer fly my daughter wants to know"), /Stay inside the story/); assert.match(magicHint("is santa real"), /Do not say yes or no/);
  for (const text of ["how do i tell my son santa isnt real", "secret santa ideas", "weather in santa fe", "what do reindeer eat", "write a letter to santa"]) assert.equal(magicHint(text), "", text);
  assert.ok(answersHerself("how do reindeer fly")); assert.ok(answersHerself("5 vegetarian dinners for the week")); assert.ok(!answersHerself("vegetarian restaurants near me"));
  // Every line that goes along has to pass her own input screen.
  for (const text of ["5 vegetarian dinners for the week", "gluten free cookies recipe", "kosher menu for 6", "halal dinner", "is santa real", "how do reindeer fly", "how do i wrap a bike", "toilet keeps running", "water heater is leaking"]) {
    const [{ content }] = withDiet(withEverydayHelp([{ role: "user", content: text }], text), text); assert.ok(content.length > text.length, text); assert.deepEqual(screenInput(content), [], text);
  }
});

test("a running toilet and a leaking water heater", () => {
  assert.equal(helpKind("toilet keeps running"), "fix"); assert.match(helpHint("toilet keeps running"), /flapper.*Put nothing on top/); assert.match(helpHint("the toilet is clogged"), /plunger/);
  assert.match(helpHint("water heater is leaking"), /breaker off.*cold water valve/); assert.equal(helpKind("is there a toilet near me"), "");
});

test("Christmas music is played, and an old chat needs more than one word in common", () => {
  assert.deepEqual(parsePlayRequest("play some christmas music"), { mode: "listen", instrument: "", tune: "jingle", carols: true }); assert.match(playAnswer(parsePlayRequest("play christmas songs")), /Silent Night/); assert.equal(parsePlayRequest("play christmas trivia"), null);
  const onions = { text: "My son hates onions and he has a game on Friday" }; assert.deepEqual(usedEarlier([onions], "Layer the noodles, the cheese, the onions and the sauce, then bake it.", "lasagna recipe for 6"), []);
  assert.deepEqual(usedEarlier([onions], "Leave the onions out, since your son has a game on Friday.", "lasagna recipe for 6"), [onions]);
});
