// LASTING-NOTES-1: what stays true of somebody's life is offered as a note, and only that.
import test from "node:test";
import assert from "node:assert/strict";
import { proposeMemory } from "../ui/memory-proposals.mjs";
import { wellSpelled } from "../ui/typing.mjs";

const offered = text => proposeMemory(text, [])?.note ?? null;
test("everyday facts that stay are offered", () => {
  for (const [said, note] of [["we adopted a cat, her name is Olive", "Our cat is called Olive."], ["we got a dog named Rex", "Our dog is called Rex."], ["we adopted a kitten called Luna!", "Our cat is called Luna."], ["my best friend Carla moved to Denver", "My best friend Carla lives in Denver."],
    ["I take blood pressure pills every morning", "I take blood pressure pills every morning."], ["I'm trying to eat less sugar", "I'm trying to eat less sugar."], ["I work nights at the hospital", "I work nights at the hospital."], ["my mom lives with us", "My mom lives with us."],
    ["I have two kids, Ben and Mia", "I have two kids, Ben and Mia."], ["i hate mushrooms", "I hate mushrooms."], ["I can't stand cilantro", "I can't stand cilantro."], ["I love hiking", "I love hiking."], ["I don't drink", "I don't drink."], ["we live in Ohio", "We live in Ohio."],
    ["my car is a 2015 Honda Civic", "My car is a 2015 Honda Civic."], ["I go to the gym on tuesdays", "I go to the gym on Tuesdays."], ["I'm hard of hearing, so keep it loud", "I'm hard of hearing."], ["my shoe size is 9", "My shoe size is 9."], ["my boss is called Linda", "My boss is called Linda."], ["I play guitar", "I play guitar."]]) assert.equal(offered(said), note, said);
});
test("a mood, a song, a loss, a hard illness and faith are not", () => {
  for (const said of ["I love this song", "I love you", "I hate mondays so much", "I hate my job today", "I love pizza so much right now", "my mom died last year", "my dad has dementia", "my mom has cancer", "I go to church on sundays", "I sing in the choir", "we got a dog today", "my boss is called in sick",
    "I work nights this week", "I don't eat breakfast today", "do I hate mushrooms?", "what if I hate mushrooms", "I take the bus every morning", "I take the trash out every monday", "I play with my kids", "we got a dog named after my grandpa", "I was born in the wrong century", "I drive a lot"]) assert.equal(offered(said), null, said);
});
// LASTING-NOTES-2: typed small, without the apostrophe, or with one more thing behind it.
test("facts are offered as people type them", () => {
  const typed = text => offered(wellSpelled(text));
  for (const [said, note] of [["my son mateo plays trumpet", "My son Mateo plays trumpet."], ["my mom lives with us now she has dementia", "My mom lives with us."], ["my grandma moved in with us last week", "My grandma lives with us."], ["im retired", "I'm retired."], ["i dont drink", "I don't drink."],
    ["we moved to denver last month", "We live in Denver."], ["i moved here from texas", "I moved here from Texas."], ["my sister lives in ohio", "My sister lives in Ohio."], ["my daughter is in third grade", "My daughter is in third grade."], ["my brother mark lives in boston", "My brother Mark lives in Boston."],
    ["i use a wheelchair", "I use a wheelchair."], ["i take care of my dad", "I take care of my dad."], ["i have a bad knee", "I have a bad knee."], ["my husband only speaks spanish", null], ["my wife works nights", "My wife works nights."]]) assert.equal(typed(said), note, said);
  for (const said of ["im an hour away", "im allergic to something", "we moved to accounting", "i moved to level 5", "we moved to the couch", "my son plays too loud", "my son goes to the store", "my wife is in the shower", "my daughter is in trouble", "i live with regret", "my dad has cancer and lives with us"]) assert.equal(typed(said), null, said);
});
