import assert from "node:assert/strict";
import test from "node:test";
import { newPresent } from "../ui/new-presents.mjs";
import { weekOfDinners } from "../ui/week-of-dinners.mjs";
import { cardWords } from "../ui/card-words.mjs";
import { giftIdeas } from "../ui/gift-ideas.mjs";
import { afterChristmas } from "../ui/after-christmas.mjs";
import { linesOf } from "../ui/list-from-answer.mjs";
import { parseHowTo } from "../ui/pc-howto.mjs";
import { parseCalendarFollow, parseCalendarRequest, movedTo } from "../ui/calendar-source.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { asTyped } from "../ui/typing.mjs";
import { dietHint } from "../ui/everyday-help.mjs";
import { screenInput } from "../ui/aegis-screen.mjs";

const now = new Date(2026, 11, 25, 9), said = (text, before = "") => parseQuickRequest(asTyped(text), now, before)?.answer ?? "";
const all = list => { for (const [text, words] of list) assert.match(said(text), words, text); };
const none = list => { for (const text of list) for (const [name, read] of Object.entries({ newPresent, weekOfDinners, cardWords, giftIdeas, afterChristmas })) assert.equal(read(asTyped(text)), null, `${name}: ${text}`); };

test("What came out of the paper this morning", () => all([
  ["set up ipad for my 6 year old", /Screen Time/], ["my kid got a nintendo switch how do i set parental controls", /Parental Controls/i], ["parental controls xbox", /Family/],
  ["the tv wont connect to wifi", /password/i], ["how do i pair my new airpods", /iPhone[^]*this PC/], ["transfer pictures from old phone to new iphone", /iPhone/], ["no batteries for the toys and stores are closed", /remote/i],
  ["do i need a license for my new drone", /FAA|250/], ["the toy came with a missing piece", /box/], ["is a hoverboard safe to charge overnight", /[Nn]o|never|Never/], ["how do i check if a toy is recalled", /cpsc\.gov/i],
]));

test("AirPods go with the phone, and with this PC when it is named", () => {
  assert.equal(parseHowTo("how do i connect my airpods"), null); assert.match(parseHowTo("how do i connect my airpods to my laptop").answer, /Add device/); assert.match(parseHowTo("how do i pair my headphones").answer, /Add device/);
});

test("Seven dinners, one shopping list, and what the family won't eat", () => {
  const week = said("plan a week of dinners"), days = week.split("\n").filter(line => /^- \*\*\w+day:/.test(line));
  assert.equal(days.length, 7); assert.match(week, /\*\*Shopping list\*\* for 4 people:/); assert.ok(linesOf(week, "plan a week of dinners").length >= 12, "her lists can take it over");
  assert.match(said("for 6 people", "plan a week of dinners"), /for 6 people/); assert.doesNotMatch(said("no fish", "for 6 people"), /salmon|tuna|shrimp/i);
  assert.doesNotMatch(said("5 vegetarian dinners for the week"), /\b(?:beef|chicken|sausage|salmon|ham|turkey)\b/i);
  // Only trying the unfinished words must not turn the plan over.
  const first = weekOfDinners("plan a week of dinners", "", true); weekOfDinners("another one", "plan a week of dinners", false); weekOfDinners("another one", "plan a week of dinners", false);
  assert.notEqual(weekOfDinners("another one", "plan a week of dinners", true), first); assert.equal(weekOfDinners("another one", "tell me a joke"), null);
});

test("Words for a card, ready to copy", () => {
  assert.match(said("write a card for my moms 70th"), /^> Mom, happy 70th birthday!/); assert.match(said("what do i write in a card for my boss"), /^> /); assert.match(said("write a sympathy card"), /^> /);
  assert.notEqual(said("make it funny", "write a card for my moms 70th"), said("write a card for my moms 70th"));
  for (const text of ["write a card for my best friends mom she has cancer", "write a card for my sister who just lost her job", "business card for my shop", "credit card for my son"]) assert.equal(cardWords(text), null, text);
});

test("Gifts: for whom, and on the last day", () => {
  assert.match(said("what do i get my mother in law"), /^For a mother-in-law/); assert.match(said("gift ideas for a 4 year old"), /^- |\n- /); assert.match(said("secret santa ideas"), /^For a Secret Santa/); assert.match(said("i forgot to get my sister a present"), /^Nobody has to know/);
  for (const text of ["what do i get my dad who loves fishing", "my husband forgot to get me a present", "gifts for my wife under 50 dollars"]) assert.equal(giftIdeas(text), null, text);
});

test("The days until New Year", () => all([
  ["whats a good side w ham", /^With a ham:[^]*potatoes/i], ["what goes with salmon", /^With salmon:/], ["leftover turkey ideas", /3 to 4 days/], ["i ate too much my stomach hurts", /slow walk[^]*low on the right/],
  ["heartburn after dinner what helps", /head end of the bed[^]*could be your heart/], ["how do i cure a hangover", /no acetaminophen[^]*can't be woken/], ["what do i do with the christmas tree after christmas", /Never into the fireplace/], ["when should i take down the christmas tree", /Twelfth Night/],
  ["what time does the ball drop", /11:59 PM Eastern[^]*8:59 PM Pacific/], ["dog is scared of fireworks", /Never your own pills/], ["is it safe to shoot fireworks in the street", /Never light it again/], ["what is kwanzaa", /December 26 to January 1[^]*Umoja/], ["what is boxing day", /December 26/],
  ["when is hanukkah next year", /December 24, 2027/], ["when is hanukkah 2028", /December 12/], ["how do i keep a new years resolution", /Never two in a row/], ["i got a present i dont like what do i say", /Thank them/], ["my daughter hates her present", /First the feeling/],
]));

test("The hard ones: a forgotten day, Santa, an evening alone", () => {
  all([["i forgot our anniversary", /I forgot our anniversary\. I'm sorry/], ["i forgot my wifes birthday", /I forgot your birthday/], ["im lonely this christmas", /I'm here/], ["in laws are coming and i am stressed", /Give away two/]]);
  const santa = said("my 9 year old asked if santa is real"); assert.match(santa, /^\*For the grown-ups/); assert.match(santa, /What do you think/);
  assert.equal(said("is santa real"), "", "that is a child, and stays with the careful line for her model"); assert.equal(afterChristmas("im alone in the house and heard a noise"), null);
});

test("Passports: by plane, by car, on a ship, and at home", () => {
  all([["do i need a passport for mexico", /On a plane you need one[^]*smaller passport card/], ["can i go to canada without a passport", /On a plane you need one/], ["do you need a passport for puerto rico", /You don't need one/], ["do i need a passport to fly to hawaii", /It's a state/], ["do i need a passport for a cruise to the bahamas", /birth certificate/], ["do i need a passport to drive to alaska", /Through Canada, yes/]]);
  assert.match(said("my passport expires in february can i go to cancun in january"), /^\*\*Yes\*\*/); assert.equal(said("do i need a passport for france"), "");
});

test("Half the house is dark, sweet potatoes, and a text about a package", () => {
  all([["half the lights in my house are out", /brighter[^]*main breaker[^]*power company/i], ["how long do sweet potatoes take", /425/], ["got a text my package cant be delivered click here", /very likely a scam/], ["half the christmas lights are out", /^Unplug it first/]]);
  assert.equal(said("how long do sweet potatoes take to grow"), ""); assert.equal(said("text my wife that the package cant be delivered"), "");
  const eggs = dietHint("my son max is allergic to eggs what can i bake for his party"); assert.match(eggs, /applesauce/); assert.deepEqual(screenInput(eggs), []);
});

test("Moms 70th is on the 26th, and then: actually make it 530", () => {
  const event = parseCalendarRequest(asTyped("moms 70th is on the 26th at 6pm put it on my calendar"), now); assert.equal(event.title, "Mom's 70th");
  const just = { id: "a", title: event.title, start: new Date(2026, 11, 26, 18), end: new Date(2026, 11, 26, 19), allDay: false }, to = text => { const got = parseCalendarFollow(asTyped(text), now, [just], just); return got && movedTo(just, got.when, now).start.toString().slice(16, 21); };
  assert.equal(to("actually make it 530"), "17:30"); assert.equal(to("make it 530 pm"), "17:30"); assert.equal(to("make it 5:30"), "17:30"); assert.equal(to("make it 575"), null);
  assert.equal(parseCalendarRequest(asTyped("dentist jan 4 1130 am"), now).when.start.getHours(), 11);
});

test("What only sounds like it goes to her model", () => none([
  "the ham radio wont connect with my pc", "whats good with a side of humor", "im so full of ideas", "what goes with a blue dress", "ball drop in bowling", "what time is the game on new years", "write a story about fireworks", "how do i draw fireworks",
  "when do i plant a tree", "the tree fell on my car", "how do i store potatoes", "store hours for lights", "where do i put the wifi router", "new years eve dinner menu", "i want to spend christmas alone", "i forgot my password", "my son asked about dinosaurs",
  "what do i do with leftover paint", "leftover rice is it safe", "my son hates school", "we got a gift card", "im overwhelmed at work", "my dog ate too much", "i have heartburn every day", "how do i change the resolution", "switch the lights on", "how many cards are in a deck",
  "i need new tires", "what is a drone strike", "how do i play the card game war", "what did you get for christmas", "dinner reservations for the week", "is my phone listening",
]));
