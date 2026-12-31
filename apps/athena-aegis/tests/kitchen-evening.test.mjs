import assert from "node:assert/strict";
import test from "node:test";
import { kitchenHelp } from "../ui/kitchen-help.mjs";
import { familyEvening, QUIZ } from "../ui/family-evening.mjs";
import { holidayTrouble } from "../ui/holiday-trouble.mjs";
import { familyPeace } from "../ui/family-peace.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { asTyped } from "../ui/typing.mjs";
import { answersHerself, helpHint, helpKind } from "../ui/everyday-help.mjs";
import { familyHint, familyKind } from "../ui/family-help.mjs";
import { screenInput } from "../ui/aegis-screen.mjs";

const now = new Date(2026, 11, 24, 14), said = text => parseQuickRequest(asTyped(text), now)?.answer ?? "";
const all = list => { for (const [text, words] of list) assert.match(said(text), words, text); };

test("The bird and the ham: temperatures, and when to throw it out", () => all([
  ["how do i carve a turkey", /20 minutes first[^]*the joint, not the bone/], ["how do i cut up a whole chicken", /joint/], ["how do i know when the ham is done", /140 °F[^]*145 °F[^]*165 °F/],
  ["i forgot to take the giblets out", /Plastic that melted[^]*throw out the turkey/], ["the plastic giblet bag melted in the turkey", /throw out/], ["my turkey is dry", /hot broth/],
  ["guests are here and the turkey is still raw", /Cut off the legs[^]*165 °F/], ["turkey isnt done and everyone is here", /400 °F/],
]));

test("Gravy, soup and potatoes", () => all([
  ["my gravy is lumpy", /fine sieve/], ["my gravy is too thin", /1 tablespoon of cornstarch[^]*cold water/], ["gravy is too thick", /splash at a time/], ["i put too much salt in the soup", /without salt/], ["ham is too salty", /simmer/],
  ["chili is too spicy for the kids", /sour cream/], ["i burned the bottom of the soup", /Don't stir, and don't scrape/], ["my rice burned", /slice of bread on the rice/], ["the cheese sauce split", /Off the heat/],
  ["my mashed potatoes are gluey", /worked too much/], ["potatoes are too runny", /steams off/], ["can i make mashed potatoes the day before", /up to two days/], ["how do i keep food warm for guests", /200 °F[^]*140 °F/],
]));

test("Baking that went wrong", () => all([
  ["cookies came out flat", /Chill the dough/], ["my cookies are hard how do i soften them", /slice of fresh bread/], ["brown sugar is rock hard", /damp paper towel/], ["my cake sank in the middle", /toothpick/], ["cake wont come out of the pan", /10 minutes/],
  ["my bread didnt rise", /warm water/], ["the butter is too hard to spread", /grate it/], ["the pie crust is burning but the inside is raw", /foil/], ["whipped cream wont whip", /30 % fat/], ["i overwhipped the cream", /by hand/], ["my cheesecake cracked", /sour cream/],
  ["how do i peel garlic fast", /knife/], ["my eggs wont peel", /ice/], ["how do i cut onions without crying", /freezer/], ["frosting is too runny", /powdered sugar/],
]));

test("Around the tree, the table and the car", () => all([
  ["how do i get candle wax off the table", /plastic card/], ["how do i get wax out of a candle holder", /freezer/], ["how do i get tree sap off my hands", /Hand sanitizer/], ["sap in my daughters hair", /oil or butter/], ["kitchen stinks like burnt popcorn", /vinegar/], ["my drain smells", /Never use vinegar together with, or soon after, bleach/],
  ["how do i tie a bow", /loop/], ["christmas lights half the string is out", /^Unplug it first/], ["tree is leaning how do i fix it", /two people/], ["how often do i water the tree", /1 quart a day for each inch/],
  ["how do i put on snow chains", /driven wheels[^]*30 mph/], ["do i need chains on the pass", /511/], ["how do i defrost my windshield fast", /^\*\*Never hot water/], ["door lock of the car is frozen", /de-icer/], ["thermostat is blank", /Batteries/], ["freezer is full of ice", /Never a knife/],
  ["how do i shut off the water to the house", /clockwise/], ["red wine on the carpet", /^Blot, don't rub/], ["gum in my hair", /peanut butter/],
]));

test("Words that only sound like it stay with her", () => {
  for (const text of ["how do i carve a pumpkin", "best carving knife set", "how do i make giblet gravy", "how much salt per day", "salt on the driveway", "i burned my tongue on the soup", "clear cookies in my browser", "keep the dog warm", "recipe for flat bread", "the sun didnt rise", "how do i tie a bow tie",
    "how do i tie my shoes", "the lights are out in half the house", "my headlight is out", "when do i water my lemon tree", "tree is leaning on my house", "bike chain fell off", "crack in my windshield", "turn off the thermostat at night", "they are shutting off our water because we are behind on the bill",
    "my phone is frozen", "my breath smells like garlic", "family tree is wrong", "curry recipe not too spicy", "put chains in my cart", "the wine is on the table", "remind me to turn off the water", "raspberry pi not working", "i smell gas"]) assert.equal(kitchenHelp(asTyped(text)), null, text);
  assert.equal(said("coffee in the pot"), ""); assert.equal(said("the wine is on the table"), "");
});

test("A quiz with true answers, new ones the next time, easy ones for children, and the answers only when asked", () => {
  const first = said("trivia questions for the family christmas"), key = said("ok show me the answers"), third = said("whats the answer to number 3"), second = said("more christmas trivia"), kids = said("christmas quiz for my 6 year old");
  assert.match(first, /^\*\*Christmas quiz, ten questions\*\*/); assert.notEqual(first, second); assert.match(kids, /for the children/);
  const lines = words => words.split("\n").filter(line => /^\d+\. /.test(line)); for (const words of [first, key, second, kids]) assert.equal(lines(words).length, 10);
  for (const [ask, answer, child] of QUIZ) { if (!child) assert.ok(!kids.includes(ask), ask); if (first.includes(ask)) assert.ok(!first.includes(`${answer}\n`), answer); }
  assert.equal(new Set(QUIZ.map(([ask]) => ask)).size, QUIZ.length);
  // The third question and the third answer belong together.
  for (let i = 0; i < 10; i++) { const found = QUIZ.find(([ask]) => lines(first)[i].endsWith(ask)); assert.ok(lines(key)[i].endsWith(found[1])); if (i === 2) assert.equal(third, `**3.** ${found[1]}.`); }
  for (const text of ["answer 14", "answer the phone", "what is the answer to life", "whats the answer to 5 plus 3"]) assert.equal(familyEvening(text), null, text);
});

test("Films, songs, games and the gift swap", () => {
  all([["christmas movies for kids", /The Polar Express\*\* \(2004\)/], ["white elephant ideas", /stolen three times/], ["how does white elephant work", /After its third steal/], ["games for christmas eve with family", /Hum the carol/], ["christmas songs list", /Silent Night/]]);
  for (const text of ["play christmas songs", "christmas movies near me", "trivia night near me", "romantic christmas movie for me and my wife", "what nba games are on christmas day", "write a christmas story for the kids", "lyrics to a good christmas song", "quiz me on fractions", "kids movie", "things to do on christmas day near me"]) assert.equal(familyEvening(text), null, text);
});

test("The oven dies, the power goes, the turkey doesn't fit", () => all([
  ["oven broke on christmas eve", /breaker[^]*never a whole bird[^]*165 °F/], ["power went out while the turkey is cooking", /outdoors only[^]*more than 2 hours\*\* has to go[^]*Never a grill or a camping stove inside/], ["turkey wont fit in the oven", /backbone/],
  ["my turkey is burning on the outside but raw inside", /foil/], ["turkey skin isnt crispy", /dry/], ["i burned the turkey", /cut off everything black/], ["burnt the cookies", /fine grater/], ["burnt the garlic", /fresh garlic/], ["stuffing is too dry", /broth/], ["the stuffing is soggy", /165 °F/],
  ["rolls are hard", /foil/], ["rice is mushy", /baking sheet/], ["pasta is stuck together", /hot water/], ["sauce is too sweet", /lemon/], ["the soup is bland", /salt, then something sour/], ["too much garlic in the dip", /longer/], ["yeast didnt foam", /110 to 115 °F/],
]));

test("A thing the kitchen doesn't have", () => {
  all([["i dont have a roasting pan", /onion/], ["how do i know if turkey is done without a thermometer", /neighbor/], ["i dont have a rolling pin", /wine bottle/], ["no measuring cups", /240 ml/], ["out of parchment paper", /No wax paper/], ["i dont have a can opener", /spoon/], ["how do i open a wine bottle without a corkscrew", /Push it in[^]*no knife/]]);
  for (const text of ["what temperature is a fever without a thermometer", "i dont have a thermometer is my son hot", "i lost my whisk broom", "best stand mixer", "which slow cooker should i buy", "buy a corkscrew", "i have no paper", "out of milk", "no oven dessert recipes"]) assert.equal(holidayTrouble(text), null, text);
});

test("Glass, stickers, glitter, the cat in the tree, snow", () => {
  all([["glass in the salad", /Throw out all food/], ["broken ornament glass on the carpet", /Shoes on[^]*soft bread/], ["jar wont open", /pop/], ["how do i chill wine fast", /handful of salt/], ["ran out of wrapping paper", /paper bag/], ["how do i get the price tag off", /hair dryer/], ["cat keeps climbing the tree", /No tinsel at all/], ["tree stand is leaking", /Unplug the lights first/],
    ["glitter everywhere", /lint roller/], ["my car is stuck in the snow", /First clear the tailpipe/], ["driveway is ice how do i melt it", /15 °F[^]*No hot water/]]);
  for (const text of ["im stuck in traffic", "cant open a jar file in java", "i broke the glass ceiling", "label a gmail message", "too much sugar is bad", "you are too sweet", "why does salt melt ice", "cat stuck in a tree", "cool down a fever fast", "microwave oven not working"]) assert.equal(holidayTrouble(text), null, text);
  // A hurt hand or a swallowed splinter comes before the clean floor.
  assert.match(said("i stepped on glass"), /emergency room/); assert.match(said("my kid swallowed glass"), /911/); assert.match(said("i burned my hand on the oven"), /cool running water/);
});

test("Fighting kids, in-laws, politics at the table, and how to say no: the words, not a question back", () => {
  all([["kids are fighting nonstop", /No judge[^]*no hitting, no names/], ["my kids keep fighting over the tablet", /Two rooms/], ["in laws are driving me crazy", /Your partner talks to them/], ["my mom keeps criticizing my cooking", /One person who is on your side/], ["uncle keeps talking politics at dinner", /Not today, uncle Bob/], ["my dad wont stop talking politics at christmas", /Not today, Dad/],
    ["how do i say no to hosting", /Bring something instead of an excuse/], ["how do i politely leave a party", /Go to the host/], ["how do i get out of a boring conversation", /your own/], ["how do i tell my mom we are not coming for christmas", /^Call, don't text[^]*"Mom, I want to tell you/]]);
  for (const text of ["my dad drinks too much what can i do", "my mother in law hits my son", "my kids are fighting at school what do i do", "my ex and i are fighting", "my dog is driving me crazy barking", "my boss is impossible", "are politics important", "the boys are fighting for the championship", "my family tree"]) assert.equal(familyPeace(text), null, text);
  for (const text of ["my boss is impossible", "my kids are fighting at school what do i do"]) assert.equal(familyKind(text), "people", text);
  for (const text of ["how do i cancel on my friend", "how do i get out of a dinner with my boss"]) { assert.equal(familyKind(text), "words", text); assert.ok(answersHerself(text), text); }
  for (const text of ["how do i cancel my netflix subscription", "how do i get out of debt", "how do i tell time", "how do i tell if eggs are bad", "how do i tell a joke", "how do i tell my boss im pregnant", "the boys are fighting for the championship"]) assert.equal(familyKind(text), "", text);
});

test("The first Christmas without somebody", () => {
  for (const text of ["first christmas without mom", "christmas without my dad is so hard", "my dad died last month"]) { assert.equal(helpKind(text), "gone", text); assert.ok(answersHerself(text)); }
  for (const text of ["first christmas without mom", "christmas without my dad is so hard"]) assert.match(helpHint(text), /light a candle/);
  // HARD-DAY-1: right after a death, and on a hard day, she just talks.
  for (const text of ["my dad died last month", "my grandpa died last night", "i had a fight with my wife", "i feel so lonely"]) assert.equal(helpHint(text), "", text);
  for (const text of ["first christmas without snow", "my grandpa died what do i do about his bank account", "write a card for a friend whose mom died", "my first christmas without the kids they are with their dad"]) assert.notEqual(helpKind(text), "gone", text);
  assert.equal(helpKind("im so tired of cooking lol"), "hard");
});

test("Every hidden line passes the same check as what people type", () => {
  for (const text of ["our kids are fighting nonstop again", "my in laws are driving me crazy", "uncle keeps talking politics at dinner", "how do i cancel on my friend"]) assert.deepEqual(screenInput(`${text}\n\n(${familyHint(text)})`), [], text);
  assert.deepEqual(screenInput(`first christmas without mom\n\n(${helpHint("first christmas without mom")})`), []);
});

// Round 3 on the test PC: each of these got an answer that did not fit who asked.
test("Round 3: no scraper, tired of cooking, two guests who fight, and a mother-in-law who is named", () => {
  assert.match(said("windshield is iced over no scraper"), /With no scraper:\*\* an old plastic card[^]*rubber spatula[^]*Nothing of metal/);
  assert.doesNotMatch(said("windshield is iced over"), /With no scraper/);
  for (const text of ["so tired of cooking lol", "im sick of cooking every night", "i dont feel like cooking tonight", "too tired to cook"]) assert.match(said(text), /^Every evening, for everyone[^]*Breakfast for dinner[^]*plan a week of dinners/, text);
  for (const text of ["im tired of cooking shows", "i am a chef and tired of cooking for a living", "tired of cooking, any restaurant near me"]) assert.doesNotMatch(said(text) ?? "", /Tonight nobody cooks/, text);
  for (const text of ["my husband and my uncle always fight about politics at dinner", "my dad and my brother argue about politics every christmas"]) assert.match(familyPeace(text), /^It's your table[^]*each of them alone[^]*Not at my table tonight, you two/, text);
  for (const text of ["uncle keeps talking politics at dinner", "my uncle and i always fight about politics"]) assert.match(familyPeace(text), /^You don't have to win/, text);
  assert.match(familyPeace("how do i tell my mother in law we are not hosting this year"), /With your mother-in-law, say it on the phone or face to face[^]*From your partner it lands softer/);
  assert.doesNotMatch(familyPeace("how do i tell my mother in law we are not hosting this year"), /Who asks you/);
  assert.match(familyPeace("how do i tell my family we are not hosting this year"), /Send the message to all early/);
  assert.match(familyPeace("how do i say no to hosting christmas"), /Who asks you\?/);
});
