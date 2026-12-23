import { test } from "node:test";
import assert from "node:assert/strict";
import { foodKeeps } from "../ui/food-keeps.mjs";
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
