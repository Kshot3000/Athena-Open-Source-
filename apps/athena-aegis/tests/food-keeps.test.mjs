import { test } from "node:test";
import assert from "node:assert/strict";
import { foodKeeps, reheats, babyMilk } from "../ui/food-keeps.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const now = new Date(2026, 11, 23, 12);
test("food that is too old is called that in the first words", () => {
  for (const text of ["chicken was in the fridge 5 days raw still ok?", "is steak ok after a week in the fridge", "raw ground beef in the fridge for 3 days is it bad", "hard boiled eggs in the fridge for 2 weeks ok?", "leftover turkey from thursday still good? its in the fridge", "i left the pizza out all night can i still eat it",
    "left chicken out for 3 hours is it safe", "milk was left out overnight is it ok"]) assert.match(foodKeeps(text, now) ?? "", /^Throw it away\./, text);
  assert.equal(parseQuickRequest("chicken was in the fridge 5 days raw still ok?", now).answer, foodKeeps("chicken was in the fridge 5 days raw still ok?", now));
});
test("food within its time is not wasted", () => {
  for (const text of ["can i eat soup thats been in the fridge for 3 days", "cooked chicken in the fridge for 2 days still good", "rice sat out for an hour is it still ok"]) assert.match(foodKeeps(text, now) ?? "", /should (?:still )?be fine/, text);
});
test("raw and cooked are told apart, and both are told when nobody says which", () => {
  assert.match(foodKeeps("is chicken still good after 3 days in the fridge", now), /^If it is raw, throw it away\. If it is cooked, it should still be fine today/);
  assert.match(foodKeeps("how long does cooked chicken last in the fridge", now), /^Cooked chicken keeps 3 to 4 days/);
  assert.match(foodKeeps("how long are eggs good in the fridge", now), /keep 3 to 5 weeks/);
});
test("a body, a recipe, a pet or a question about cooking goes to her", () => {
  for (const text of ["i ate chicken that was in the fridge 6 days", "how long do i cook chicken", "whats in my fridge", "good chicken recipe", "my dog ate chicken from the fridge", "is it ok to put hot soup in the fridge", "how long to thaw a turkey in the fridge", "the eggs sat out for 3 hours are they still ok", "is the fridge still good after 10 years", ""]) assert.equal(foodKeeps(text, now), null, text);
});

// LEFTOVERS-WARM-1
test("food that stood out is answered without a question mark, and tonight is not last night", () => {
  for (const text of ["left the ham out all night", "soup sat out for 4 hours", "lunch meat was in the car all day", "the turkey has been out since last night"]) assert.match(foodKeeps(text, now) ?? "", /^Throw it away\./, text);
  assert.match(foodKeeps("can i leave the ham out overnight", now), /^No\. Put it in the fridge within two hours\./);
  assert.match(foodKeeps("can i leave pizza out for an hour", now), /^Yes, that is fine\./);
  assert.match(foodKeeps("how long can turkey stay out", now), /^No more than two hours, and only one hour when it is over 90°F/);
  const party = foodKeeps("how long can food sit out at a party", now);
  assert.match(party, /^No more than two hours/); assert.match(party, /140°F \(60°C\) or more/); assert.match(party, /Set cold dishes on ice/); assert.match(party, /instead of topping up/);
  assert.doesNotMatch(foodKeeps("how long can cooked chicken sit out", now), /party/);
  // No dish is named: it may be chips.
  assert.match(foodKeeps("left the snacks out for 5 hours", now) ?? foodKeeps("left the food out for 5 hours", now), /^If it is something that spoils, .* throw it away\..*chips, cookies and whole fruit are fine\.$/);
  assert.match(foodKeeps("can i eat turkey after 5 days", now), /^Throw it away\. Raw turkey keeps 1 to 2 days in the fridge and cooked turkey 3 to 4 days/);
  for (const text of ["can i leave food out for santa", "can we leave cookies and milk out for santa", "can i leave butter out", "left the dishes out overnight", "left the dog out all night", "we were out for 4 hours", "left the lights on all night",
    "left dinner out for the kids", "can i leave seed out for the birds", "should i leave the oven on overnight"]) assert.equal(foodKeeps(text, now), null, text);
  assert.equal(parseQuickRequest("left the ham out all night", now).answer, foodKeeps("left the ham out all night", now));
});
test("how to warm up yesterday's dinner, each dish its own way", () => {
  const rule = /165°F \(74°C\) on a food thermometer\. That is the US food safety rule\.$/;
  for (const [text, begins] of [["how do i reheat mashed potatoes", /^Mashed potatoes dry out/], ["how to reheat stuffing", /sprinkle a few spoonfuls of broth/], ["how do i reheat turkey without drying it out", /^1\. Slice it/],
    ["how do i reheat ham", /325°F \(165°C\)/], ["best way to warm up mac and cheese", /splash of milk/], ["reheating pizza", /dry pan/], ["how do i reheat fried chicken", /air fryer/], ["can i reheat rice", /steams all through/],
    ["how do i heat up leftovers", /^Cover it/], ["how to warm the green bean casserole up", /^Covered with foil/]]) {
    assert.match(reheats(text) ?? "", begins, text); assert.match(reheats(text), rule, text);
  }
  // Gravy and soup boil: the sign a cook can see.
  for (const text of ["can i reheat gravy", "how do i reheat chicken soup", "reheat turkey gravy"]) assert.match(reheats(text), /^In a pot on the stove, stirring, until it \*\*boils\*\*/, text);
  // Bread and pie were never a danger, and roast beef is honest about the rule.
  assert.doesNotMatch(reheats("how do i reheat rolls"), /165/); assert.doesNotMatch(reheats("how to reheat pie"), /165/);
  assert.match(reheats("reheat prime rib"), /^Heated all the way through, to the 165°F \(74°C\) of the US food safety rule, it turns grey and dry\./);
  assert.match(reheats("can i warm the ham up in the crock pot"), /^Better not from cold: a slow cooker warms food too slowly\..*165°F \(74°C\).*140°F \(60°C\) or more/);
  for (const text of ["how do i heat up the house", "preheat the oven for cookies", "can i reheat coffee", "how to warm up before running", "how do i warm up the car", "how do i warm up my voice", "can i reheat breast milk",
    "how many times can you reheat chicken", "can you reheat rice twice", "Slow cooker on warm for mashed potatoes and gravy. Put the food in hot, it doesnt heat it up", "the dog ate reheated ham", "how do i reheat a relationship",
    "how long do i heat up a frozen pizza recipe", "my hands wont warm up"]) assert.equal(reheats(text), null, text);
  assert.equal(parseQuickRequest("how do i reheat mashed potatoes", now).answer, reheats("how do i reheat mashed potatoes"));
});
test("a baby's milk has its own times", () => {
  // The two-hour rule of the kitchen threw away good breast milk.
  assert.match(babyMilk("breast milk sat out for 3 hours is it still good"), /^It should still be fine, if it was freshly pumped and the room was 77°F \(25°C\) or cooler\./);
  for (const text of ["breast milk left out 5 hours", "thawed breast milk sat out for 3 hours", "warmed breast milk sat out for 3 hours", "pumped milk was on the counter overnight"]) assert.match(babyMilk(text) ?? "", /^Throw it away\./, text);
  const breast = babyMilk("how long is breast milk good in the fridge");
  for (const fact of [/up to \*\*4 hours\*\* on the counter/, /up to \*\*4 days\*\* in the fridge/, /about 6 months in the freezer at its best, and up to 12 months/, /within 24 hours from the fridge/, /Never freeze it again/, /That is from the CDC\.$/]) assert.match(breast, fact);
  assert.match(babyMilk("can i refreeze breast milk"), /^No\. Thawed breast milk is never frozen again\./);
  assert.equal(parseQuickRequest("can i refreeze breast milk", now).answer, babyMilk("can i refreeze breast milk"));
  assert.match(babyMilk("formula sat out for 3 hours"), /^Throw it away\. Formula that is mixed:/);
  assert.match(babyMilk("formula left out for an hour"), /^It is fine, and once the baby has started the bottle it is good for an hour\./);
  const formula = babyMilk("how long is formula good for");
  for (const fact of [/within \*\*2 hours\*\* of mixing/, /within \*\*1 hour\*\* once the baby has started the bottle/, /use it within 24 hours/, /throw away what is left in the bottle after a feeding/]) assert.match(formula, fact);
  assert.match(babyMilk("can i microwave breast milk"), /^Not in the microwave: it heats unevenly/);
  assert.match(babyMilk("how do i warm a bottle of formula"), /^To warm it, hold the closed bottle under warm running water.*Never use the microwave/s);
  // Both kinds when nobody says which.
  assert.match(babyMilk("baby drank half the bottle can i save the rest"), /Freshly pumped breast milk keeps:.*Formula that is mixed:/s);
  for (const text of ["my baby drank formula that sat out 4 hours", "baby is throwing up formula", "how much formula for a 2 month old", "best formula for gassy baby", "whats the formula for the area of a circle", "excel formula for sum",
    "what can be worked out is a formula", "is the formula still right", "how long does it take to learn the quadratic formula", "how long do i boil baby bottles", "how do i clean baby bottles", "can i mix breast milk and formula",
    "how long does a formula 1 race last", "can i drink wine and breastfeed", "how long is milk good after opening"]) assert.equal(babyMilk(text), null, text);
  // The kitchen's rule no longer answers for a baby.
  assert.equal(foodKeeps("breast milk sat out for 3 hours is it still good", now), null);
  assert.match(parseQuickRequest("can i refreeze thawed turkey", now).answer, /^If it thawed in the fridge and is still cold, yes/);
});
