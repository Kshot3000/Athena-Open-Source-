// FAMILY-USE-3: what a family asks two days before Christmas, and what the
// small model got wrong there.
import { test } from "node:test";
import assert from "node:assert/strict";
import { beforeDue, daysIn } from "../ui/before-due.mjs";
import { cookingTimes } from "../ui/cooking-times.mjs";
import { answersHerself, helpHint, helpKind, withEverydayHelp } from "../ui/everyday-help.mjs";
import { petFood } from "../ui/pet-foods.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { asksForServings, nice, scaleRecipe, servingsOf } from "../ui/recipe-scale.mjs";
import { timesTrick, wordChoice } from "../ui/word-choice.mjs";
import { asksForText, withWriteHint } from "../ui/write-it.mjs";
import { moneySum } from "../ui/money-sums.mjs";
import { screenInput } from "../ui/aegis-screen.mjs";

const now = new Date(2026, 11, 23, 14), quick = text => parseQuickRequest(text, now)?.answer ?? "";

test("the big meal: hours by weight, and when it goes in", () => {
  assert.match(cookingTimes("how long do i cook a 14 pound turkey"), /^A 14 pound turkey takes \*\*3¾ to 4¼ hours\*\* at 325°F \(163°C\), or 4 to 4¼ hours if you stuff it\.[\s\S]*165°F/);
  assert.match(cookingTimes("we eat at 5 how long does a 14 pound turkey take and when do i put it in"), /^To eat at 5:00 PM, put it in at \*\*12:15 PM\*\*/);
  assert.match(cookingTimes("how long to cook a 16lb stuffed turkey"), /stuffed turkey takes \*\*4 to 4¼ hours\*\*[\s\S]*middle of the stuffing/);
  assert.match(cookingTimes("how long do i cook a 6 kg turkey"), /^A 6 kg turkey takes \*\*3 to 3¾ hours/);
  assert.match(cookingTimes("how long will a 25 pound turkey take"), /ends at 24 pounds/); assert.match(cookingTimes("turkey 14 pounds at 350 how long"), /At 350°F it is done a little sooner/);
  assert.match(cookingTimes("when should i take the turkey out of the freezer its 18 pounds"), /^An 18 pound turkey thaws in \*\*4 to 5 days\*\*/);
  assert.match(cookingTimes("how long do i cook a 10 pound ham"), /^Look at the label[\s\S]*"Fully cooked"[\s\S]*2½ to 3 hours[\s\S]*"Cook before eating"[\s\S]*3 to 3½ hours/);
  assert.match(cookingTimes("prime rib 6 lbs dinner at 6 when do i start"), /put it in at \*\*3:00 PM\*\*/);
  for (const text of ["how long do i cook chicken in the air fryer", "how long does it take to fly to turkey", "what time is it in turkey", "should i buy a 14 or 18 pound turkey for 12 people", "how long is turkey good in the fridge", "how long do i smoke a turkey", "good turkey recipe"]) assert.equal(cookingTimes(text), null, text);
});
test("how hot inside, and food after a power cut", () => {
  assert.match(quick("what temp for pork chops"), /145°F \(63°C\)\*\* inside, and then rest 3 minutes/); assert.match(quick("is 155 ok for chicken"), /^Not yet\./); assert.match(quick("internal temp for meatloaf"), /160°F/);
  for (const text of ["what temp do i bake cookies at", "what temp for medium rare steak", "whats the temperature outside"]) assert.equal(cookingTimes(text), null, text);
  assert.match(quick("the power is out what should i do with the food"), /4 hours[\s\S]*48 hours[\s\S]*After 4 hours, throw out meat/); assert.match(quick("power went out for 6 hours is the food in the fridge ok"), /^After more than 4 hours/); assert.match(quick("power was out 2 hours is my milk still good"), /still safe/);
  assert.equal(cookingTimes("turn off the lights in the kitchen and put on food music"), null);
});
test("what a dog or a cat may eat: yes or no comes first", () => {
  assert.match(quick("can dogs eat grapes"), /^No\. .*kidneys.*washed, cooked or not/); assert.match(quick("is chocolate bad for cats"), /^Yes\./); assert.match(quick("can i give my dog turkey bones"), /^No\. Cooked bones splinter/);
  assert.match(quick("is it ok to give my cat milk"), /^Better not/); assert.match(quick("are carrots good for dogs"), /^Yes/); assert.match(quick("can i give my cat tylenol"), /^No\..*kill a cat/); assert.match(quick("what can dogs eat"), /Never:\*\* chocolate, grapes/);
  assert.match(quick("can i feed my dog turkey and stuffing"), /- Turkey: Yes[\s\S]*- Stuffing and gravy: No/);
  for (const text of ["my dog ate chocolate", "can dogs see color", "can dogs get colds", "do cats like milk", "can we get a dog", "can my dog have a bath after eating chicken"]) assert.equal(petFood(text), null, text);
});

const RECIPE = "Here is a classic lasagna.\n\n**Ingredients:**\n- 1½ lbs ground beef\n- 1 onion, chopped\n- 3 cups marinara sauce\n- 2 cups ricotta cheese\n- 1 egg\n- 9-12 lasagna noodles\n- 1 (15 oz) can tomatoes\n- 400 g mozzarella\n- Salt and pepper to taste\n\n**Instructions:**\n1. Preheat the oven to 375°F.\n2. Cook 9 noodles for 8 minutes.";
test("a recipe for six turned into one for two", () => {
  assert.deepEqual(asksForServings("ok now make that for 2 people"), { people: 2 }); assert.deepEqual(asksForServings("make it for just me"), { people: 1 }); assert.deepEqual(asksForServings("cut it in half").by, [1, 2]);
  for (const text of ["make that 2 hours earlier", "make it for tomorrow", "make that for my mom", "make it 6 instead", "what about 2 pm"]) assert.equal(asksForServings(text), null, text);
  const two = scaleRecipe(RECIPE, "lasagna recipe for 6", { people: 2 });
  assert.match(two, /^For 2 people instead of 6, that is a third of the amounts:/);
  for (const line of ["- 1/2 lbs ground beef", "- 1 cup marinara sauce", "- 2/3 cup ricotta cheese", "- 3 to 4 lasagna noodles", "- 1/3 of a 15 oz can tomatoes", "- 135 g mozzarella", "- Salt and pepper to taste"]) assert.ok(two.includes(line), line);
  assert.doesNotMatch(two, /375|Preheat/); assert.match(scaleRecipe(RECIPE, "", asksForServings("double that")), /- 3 lbs ground beef[\s\S]*- 18 to 24 lasagna noodles[\s\S]*bigger pan/);
  assert.equal(scaleRecipe(RECIPE, "lasagna recipe", { people: 2 }), null, "nobody said how many it is for"); assert.equal(scaleRecipe("Sure, here are ideas.", "for 6", { people: 2 }), null);
  assert.equal(servingsOf("**Serves:** 4"), 4); assert.equal(servingsOf("Roast chicken serves four.\n1. Roast for 60 to 75 minutes."), 4); assert.equal(servingsOf("1. Roast for 60 to 75 minutes. Rest for 10 more minutes."), null); assert.equal(servingsOf("1. Fry for two minutes.", "pancakes for 6"), 6); assert.equal(nice(2 / 3), "2/3"); assert.equal(nice(1.5), "1 1/2");
});

test("two days before it is due, with the day in her answer", () => {
  const form = "The form is for the spring camp.\n\nIt must be returned by **January 15, 2027**, with a deposit of $50. Camp starts on March 8.";
  const set = beforeDue("remind me 2 days before its due", form, now); assert.equal(+set.due, +new Date(2027, 0, 13, 9)); assert.match(set.text, /January 15/);
  assert.equal(beforeDue("remind me a week before it's due to mail it", form, now).text, "mail it (due Friday, January 15)"); assert.match(beforeDue("remind me 2 days before its due", "It is due December 24.", now).reply, /gone by already/);
  for (const text of ["remind me 2 days before christmas to buy a tree", "remind me in 2 days", "remind me 2 hours before"]) assert.equal(beforeDue(text, form, now), null, text);
  assert.equal(beforeDue("remind me 2 days before its due", "I see no date.", now), null); assert.equal(daysIn("3/4/2027 and Dec 24", now).length, 2);
});

test("words that sound alike, times tables, and clocks elsewhere", () => {
  assert.match(quick("their there or theyre going to the park"), /^It is \*\*they're\*\*[\s\S]*their dog[\s\S]*over there/); assert.match(wordChoice("whats the difference between then and than"), /compares/); assert.match(wordChoice("its or it's raining"), /^It is \*\*it's\*\*/);
  for (const text of ["should i go to the park or to two shops", "is it here or there that we meet", "pizza or pasta"]) assert.equal(wordChoice(text), null, text);
  assert.match(quick("whats 7 times 8 and how do i remember it"), /\*\*56\*\*[\s\S]*5, 6, 7, 8/); assert.equal(timesTrick("7 times 8"), null); assert.match(timesTrick("how do i remember 6 x 9"), /54/);
  assert.match(quick("if its 3pm in tokyo what time is it in tokyo"), /^$/); assert.match(quick("if its 3pm here what time is it in tokyo"), /^3:00 PM here is \*\*\d{1,2}:00 [AP]M\*\*(?: the next day)? in Tokyo\./);
});
test("money and measures that were wrong or missing", () => {
  assert.match(quick("whats 25% of 3/4 cup"), /3\/16 cup\*\*, which is 3 tablespoons/); assert.match(quick("whats 15% tip on 64.50 split 3 ways"), /Each of the 3 pays \$24\.73/);
  assert.match(moneySum("whats 20 dollars an hour a year"), /\$41,600 a year/); assert.match(moneySum("if i save 100 a month how much in 10 years"), /^\*\*\$12,000\*\* after 10 years, without interest/); assert.match(moneySum("how much should i save a month for 5000 in 2 years"), /^\$208\.34 a month for 24 months/);
});

test("something broke, a bad day, nothing to do: what helps goes along, and never an excuse", () => {
  const kinds = { "the toilet is overflowing": "fix", "smoke alarm keeps beeping": "fix", "my wifi isnt working what do i do": "fix", "my fridge is buzzing loud": "fix", "my car wont start": "fix", "i had a fight with my husband": "hard", "i had a rough day": "hard", "im bored": "bored", "the kids are bored": "bored",
    "whats a good gift for my mom shes 70 and likes gardening": "ideas", "what movie should we watch tonight": "ideas", "what should we have for dinner": "dinner", "whats on tonight": "tv", "were flying to london in march with 2 kids, what do we need": "abroad",
    "my code isnt working": "", "whats the weather": "", "write a letter that my heater is broken to my landlord": "", "a movie about a lonely robot": "", "how do i boil eggs": "", "who won the world series": "", "your voice isnt working": "" };
  for (const [text, kind] of Object.entries(kinds)) {
    assert.equal(helpKind(text), kind, text); if (!kind || kind === "hard") continue;
    const sent = withEverydayHelp([{ role: "user", content: text }], text, "en-US")[0].content; assert.ok(sent.startsWith(`${text}\n\n(`)); assert.deepEqual(screenInput(sent), [], text);
  }
  assert.match(helpHint("the toilet is overflowing"), /First stop the water/); assert.equal(answersHerself("im bored"), true); assert.equal(answersHerself("whats a good gift for my mom"), false);
  const same = [{ role: "user", content: "hello" }]; assert.equal(withEverydayHelp(same, "hello"), same);
});

test("a card, a text message and a story get what they need", () => {
  for (const text of ["make a birthday card for my dad", "card for my grandpa, hes 80 and loves fishing", "i need a toast for my sisters wedding", "write rules for my daughters phone", "what do i write in a christmas card for my boss"]) assert.equal(asksForText(text), true, text);
  for (const text of ["how do i play a card game", "make a card game", "whats a good card for a wedding", "send a card to mom", "make a cake for my dad", "credit card for bad credit"]) assert.equal(asksForText(text), false, text);
  const sent = text => withWriteHint([{ role: "user", content: text }], text, now)[0].content;
  assert.match(sent("write a text to my boss that im running 15 min late"), /text message on a phone/); assert.doesNotMatch(sent("write a text to my boss that im running 15 min late"), /square brackets/);
  assert.match(sent("tell me a bedtime story about a dragon who is scared of the dark, my son is called Leo"), /Leo is the child and must be in the story/); assert.doesNotMatch(sent("read me a bedtime story about a dragon"), /is the child/);
  for (const text of ["make a birthday card for my dad", "tell me a bedtime story, my son is called Leo", "write rules for my daughters phone"]) assert.deepEqual(screenInput(sent(text)), [], text);
});
