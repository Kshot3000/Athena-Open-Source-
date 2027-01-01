import test from "node:test";
import assert from "node:assert/strict";
import { houseFacts } from "../ui/house-facts.mjs";
import { quitSmoking } from "../ui/quit-smoking.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

// HOUSE-FACTS-1
test("small questions about the house have one right answer", () => {
  const all = {
    "after about 4 hours": ["how long does paint take to dry", "How long between coats of paint?"],
    "As hot as their label": ["what temperature should I wash towels", "should I wash towels in hot water"],
    "After three to five uses": ["how often should I wash my towels"], "Once a week": ["how often should I change my sheets", "how often should you wash your bedding"],
    "2 tablespoons of ground coffee": ["how do I make coffee without a coffee maker", "my coffee maker broke"],
    "flapper": ["how do I fix a running toilet", "my toilet won't stop running", "why is my toilet running"],
    "turn it like a screw": ["how do I get a ring off a swollen finger", "my ring is stuck", "I can't get my ring off"],
    "gives a little": ["how do I know if an avocado is ripe"], "4 to 5 minutes": ["how long do I boil corn on the cob"],
    "two parts water": ["how do I cook rice", "how to make rice on the stove"], "One a day": ["is it okay to eat eggs every day"],
    "97 to 99 °F": ["what's a normal temperature", "what is a fever"], "little dish soap is fine": ["how do I clean a cast iron pan", "can I use soap on cast iron"],
    "sticker inside the driver's door": ["how do I check my tire pressure", "what should my tire pressure be"], "low heat": ["can I put jeans in the dryer"],
    "don't look at the clock": ["why do I wake up at 3am", "why do I keep waking up at 3 am every night"],
    "next to the engine": ["how do I check my oil", "how do you check the engine oil", "where is the dipstick"], "Less salt": ["how do I lower my blood pressure", "how can I lower my blood pressure naturally"],
    "comes straight out of your paycheck": ["what is a 401k", "how does a 401k work"], "an IRA you open yourself": ["what's the difference between a 401k and an IRA", "401k vs IRA"],
    "before the insurance pays": ["what is a deductible", "what's a copay"], "Pay everything on time": ["how do I improve my credit score", "how do I build credit"],
    "soil is dry": ["how do I take care of a cactus"], "57 inches": ["how do I hang a picture"],
    "divide by 5": ["how far away is lightning", "how do I know how far away the storm is"], "Always on the back": ["how do I get my baby to sleep", "my baby won't sleep", "how do I get my 3 month old to sleep"],
    "Never scold": ["how do I potty train my son", "when should I start potty training"],
  };
  for (const [words, asks] of Object.entries(all)) for (const ask of asks) { assert.ok(houseFacts(ask).includes(words), ask); assert.equal(parseQuickRequest(ask, new Date(), "", [])?.answer, houseFacts(ask), ask); }
  assert.match(houseFacts("is it too late for coffee", new Date(2027, 0, 1, 9)), /^\*\*No, go ahead/); assert.match(houseFacts("is it too late for coffee", new Date(2027, 0, 1, 19)), /^\*\*For most people, yes/);
});

test("what only sounds like it goes on as before", () => {
  for (const ask of ["my toilet is overflowing", "my toilet is clogged", "how do I make rice pudding", "how long does nail polish take to dry", "write a story about a running toilet", "what temperature is a fever in a baby", "how do I hang myself", "my phone keeps ringing", "how often should I wash my dog", "how do I cook rice in the microwave", "how long do I boil eggs", "I want to eat eggs every day on a diet"]) assert.equal(houseFacts(ask), "", ask);
});

// QUIT-SMOKING-1
test("who wants to stop smoking or drink less gets what really helps", () => {
  const ask = (...lines) => parseQuickRequest(lines.at(-1), new Date(2027, 0, 1), lines.at(-2) ?? "", lines.slice(0, -1))?.answer ?? "";
  for (const said of ["how do I quit smoking", "I want to quit smoking this year", "my new year's resolution is to quit smoking", "help me stop vaping"]) assert.match(ask(said), /Pick a day[^]*over in a few minutes/, said);
  assert.match(quitSmoking("how do I quit smoking", [], "en-US"), /1-800-QUIT-NOW/); assert.doesNotMatch(quitSmoking("how do I quit smoking", [], "en-GB"), /1-800/);
  assert.match(ask("I quit smoking yesterday"), /hardest stretch/); assert.match(ask("I haven't smoked in 3 months"), /proud/);
  assert.match(ask("how do I quit smoking", "does the patch work"), /^Yes, they raise your chances/); assert.match(ask("how do I quit smoking", "I really want a cigarette"), /^Hold on for five minutes/);
  for (const said of ["how do I drink less", "I want to stop drinking", "I want to cut back on drinking", "my new year's resolution is to drink less"]) assert.match(ask(said), /don't stop from one day to the next/, said);
  assert.match(ask("I want to stop drinking", "about a six pack every night"), /don't stop tonight/);
  for (const said of ["I need a cigarette", "does the patch work", "I want to drink less coffee", "I want to quit my job", "how do I stop drinking so much soda"]) assert.equal(quitSmoking(said), "", said);
  for (const said of ["I want to drink less coffee", "how do I stop drinking soda"]) assert.doesNotMatch(ask(said), /one day to the next/, said);
  assert.match(ask("how old is my dog in human years"), /one of 7 about \*\*49\*\*/);
});
