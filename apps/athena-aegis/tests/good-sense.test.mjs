import assert from "node:assert/strict";
import test from "node:test";
import { goodSense } from "../ui/good-sense.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const talk = (...lines) => lines.map((line, at) => goodSense(line, lines.slice(Math.max(0, at - 4), at), { tag: "en-US" })), last = (...lines) => talk(...lines).at(-1);

test("A wallet on the street, and may I keep it", () => {
  assert.match(last("i found a wallet on the street", "it has 300 dollars in it", "what do i do with it"), /Look once for a name[^]*no emergency[^]*Better not:\*\* a photo of the ID/); assert.match(last("i found a purse at the park", "can i keep the money"), /^Keeping it isn't allowed/); assert.match(last("i found someones phone", "what do i do"), /Keep it on, and plug it in/);
  assert.equal(last("i found a wallet online i like", "what do i do"), null); assert.equal(last("can i keep it"), null);
});

test("A neighbor nobody has seen for days is looked after today", () => {
  const go = last("my neighbor is 85 and lives alone", "i havent seen her in days", "should i do something"); assert.match(go, /^Yes, and now, not tomorrow[^]*call her name[^]*welfare check[^]*she lives alone[^]*Call 911 right away/); assert.doesNotMatch(goodSense("should i do something", ["my neighbor is 85 and lives alone", "i havent seen him in days"], { tag: "en-GB" }), /911/);
  assert.equal(last("my neighbor is loud", "should i do something"), null); assert.equal(last("i havent seen my sister in days", "should i do something"), null);
});

test("A trip with a sore throat, a back that went out", () => {
  assert.match(last("i think im getting sick", "my throat hurts a little", "should i cancel my trip"), /^Not yet/); assert.match(last("im getting sick", "i have a fever", "should i cancel my trip"), /^With a fever, yes/); assert.equal(last("im getting sick", "should i cancel"), null);
  assert.match(last("my back went out", "i cant stand up straight", "should i go to work tomorrow"), /^It depends on the work/); assert.equal(last("my back went out", "my legs feel numb", "should i go to work tomorrow"), null);
});

test("A child who quits, a toddler who hits", () => {
  assert.match(last("my daughter wants to quit piano", "she begged for lessons last year", "should i let her"), /^Maybe, but never on a bad day[^]*Until the recital[^]*is it her dream/); assert.match(last("my son wants to quit soccer", "what do i do"), /end of the season/); assert.equal(last("my son wants to quit school", "what do i do"), null);
  assert.match(last("my toddler hits other kids", "its so embarrassing", "what do i do"), /^It's embarrassing, and it's normal[^]*pediatrician/); assert.match(last("my 3 year old bites", "how do i stop it"), /Biting hurts/); assert.equal(last("my son hits me", "hes 16", "what do i do"), null);
});

test("Too many yeses, a husband without a job, words for a funeral", () => {
  assert.match(last("i said yes to too many things", "im exhausted", "how do i get out of it"), /^By giving one thing back/); assert.equal(last("im exhausted", "how do i get out of it"), null);
  assert.match(last("my husband lost his job", "he wont talk about it", "how can i help him"), /^By letting him be quiet[^]*988/); assert.equal(last("my husband lost his job", "he hits the wall", "what do i do"), null);
  assert.match(last("i have to write a eulogy for my grandfather", "i dont know where to begin"), /^Not with the beginning[^]*his oldest grandchild[^]*"Thank you, Grandfather\."/); assert.match(last("i have to speak at my moms funeral", "what should i say"), /her hands/);
});

test("A dog and a full day of work, an order that never came, meat and no meat", () => {
  const [, mean, kind] = talk("we want to get a dog but i work all day", "is that mean", "what kind would be ok"); assert.match(mean, /four to six hours alone[^]*Somebody comes at noon/); assert.match(kind, /calm grown dog[^]*border collies/); assert.equal(last("we want to get a dog", "is that mean"), null);
  assert.match(last("i bought something online and it never came", "the seller doesnt answer", "how do i get my money back"), /Credit card[^]*60 days[^]*second scam/); assert.equal(last("how do i get my money back"), null);
  assert.match(last("im vegetarian and my boyfriend eats meat every day", "dinner is a fight", "any ideas"), /finished without meat[^]*two pans/); assert.doesNotMatch(last("im vegan and my husband loves meat", "what can we cook"), /cheese|egg/);
  const all = ["im vegetarian and my boyfriend eats meat every day", "dinner is a fight"]; assert.match(parseQuickRequest("any ideas", new Date(2027, 0, 1), all[1], all, [], all).answer, /^Cook one dinner/);
  for (const text of [...talk("my partner lost their job", "how can i help them"), ...talk("my kid wants to quit", "what do i do"), ...talk("my toddler bites", "what do i do"), ...talk("i have to write a eulogy for my friend", "where do i start")].filter(Boolean)) assert.doesNotMatch(text, /undefined|they is|they's|theys/);
});
