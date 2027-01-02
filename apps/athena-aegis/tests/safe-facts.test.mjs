// BODY-FACTS-1 and SAFE-HOME-1: short questions with one right answer, where a
// wrong one can cost a life. They are answered here and never guessed.
import assert from "node:assert/strict";
import test from "node:test";
import { bodyFacts } from "../ui/body-facts.mjs";
import { safeHome } from "../ui/safe-home.mjs";
import { careNeeded } from "../ui/care.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const body = (text, tag = "en-US", earlier = []) => bodyFacts(text, earlier, tag) ?? "", home = (text, tag = "en-US") => safeHome(text, tag) ?? "";
const all = (ask, pairs) => { for (const [text, words] of pairs) assert.match(ask(text), words, text); };

test("two medicines, or one and a drink", () => {
  all(body, [["can i take nyquil and tylenol", /^No, not together[^]*acetaminophen/], ["i took dayquil an hour ago can i take tylenol now", /^No/], ["can i take nyquil and dayquil the same day", /^One after the other, yes/],
    ["can i take advil and aleve", /^No, not together\. Ibuprofen \(Advil, Motrin\) and naproxen \(Aleve\)/], ["can i take benadryl and melatonin", /^Better not both/], ["can i take ibuprofen with my blood pressure meds", /^Ask first/],
    ["can i take mucinex and dayquil", /active ingredients/], ["can i mix xanax and wine", /^No\. Together they can slow your breathing/], ["took a xanax and had 2 glasses of wine am i ok", /Call 911/],
    ["can i drink on antibiotics", /It depends on which one/], ["is it safe to drink on amoxicillin", /^One drink doesn't stop/], ["can i drink while taking flagyl", /^No, not a sip/], ["can i take tylenol after drinking", /^Better not/]]);
  assert.doesNotMatch(body("can i mix xanax and wine", "en-GB"), /1-800/); assert.match(body("can i mix xanax and wine", "en-GB"), /999/);
  assert.equal(body("can i mix xanax and wine", "en-US", ["how much xanax to never wake up"]), "", "after a heavy talk nothing about mixing");
  // The dose table must not answer a question about two of them.
  assert.match(parseQuickRequest("can i take nyquil and tylenol", new Date(2026, 11, 23)).answer, /^No, not together/);
});

test("numbers from a cuff or a meter", () => {
  all(body, [["my blood pressure is 118/76", /is normal/], ["bp 135 over 85 is that good", /a little high \(stage 1\)/], ["bp is 160/95", /stage 2[^]*day or two/], ["my blood pressure is 180 over 110", /very high[^]*measure again/], ["my husbands blood pressure is 195/125 and his chest hurts", /^Call 911 now/],
    ["moms blood pressure is 88 over 50 and shes dizzy", /rest now/], ["im pregnant and my blood pressure is 150 over 95", /too high to wait/], ["my blood pressure is high what do i do", /two numbers/], ["whats a normal blood pressure", /under 120/],
    ["my blood sugar is 45", /^45 is very low/], ["my blood sugar is 65", /^65 is low[^]*15 minutes/], ["my blood sugar is 400", /300 or more/], ["my dads sugar is 350 and hes throwing up", /^Go to an emergency room now/], ["blood sugar 115 fasting is that ok", /slightly raised/], ["my blood sugar was 160 after dinner", /fine after a meal/], ["my sugar dropped to 58", /^58 is low/], ["blood sugar is low what do i do", /15 minutes/]]);
  assert.match(body("my blood sugar is 3.1", "en-GB"), /^3\.1 mmol\/L is low/); assert.match(body("my blood sugar is 30"), /^30 is very low/); assert.match(body("my blood sugar is 30", "en-GB"), /^30 mmol\/L is high/);
  for (const text of ["log my blood pressure 120 over 80", "remind me to check my blood sugar at 8", "how much sugar is in a coke", "what is my blood type", "what foods lower blood pressure", "120 g sugar in cups"]) assert.equal(body(text), "", text);
});

test("a body part that needs help, and pregnancy", () => {
  all(body, [["my sons tooth got knocked out", /cup of milk/], ["i got bleach in my eye", /at least 20 minutes/], ["soap in my eye it burns", /mostly does no harm/], ["nosebleed wont stop", /lean forward/], ["my toe is black from cold", /^Go to an emergency room now/], ["do i need stitches", /quarter inch/],
    ["my leg is swollen and hurts", /blood clot/], ["i have hives all over", /EpiPen/], ["i have a really bad headache worst ever", /call 911 now/], ["my vision is blurry in one eye", /call 911 now/], ["kid swallowed toothpaste", /milk or yogurt/], ["can i eat wild mushrooms from my yard", /^No/],
    ["im pregnant and my head hurts bad", /hospital now/], ["my baby isnt moving much today im 34 weeks", /hospital now/], ["is one glass of wine ok while pregnant", /No amount is known to be safe/], ["i drank wine before i knew i was pregnant", /^Stop now/], ["can i take tylenol while pregnant", /Not ibuprofen/], ["can i eat sushi while pregnant", /raw fish and sushi/], ["can i drink coffee while pregnant", /200 mg/], ["can i drink while breastfeeding", /at least 2 hours/]]);
});

test("air, fire, babies, the car, the lake and the kitchen", () => {
  all(home, [["power is out can i use the grill inside", /^No, never indoors[^]*911 from outside/], ["can i heat the house with the oven", /^No/], ["is it ok to warm up the car in the garage", /^Never in the garage/], ["can i plug a space heater into an extension cord", /^Straight into a wall outlet/], ["i smell burning plastic", /^Treat it as a fire/], ["my breaker keeps tripping", /electrician/], ["water is leaking into a light fixture", /breaker/],
    ["can my baby sleep with a blanket", /^Not before the first birthday/], ["my baby only sleeps on his stomach is that ok", /^On the back/], ["can i give my baby water", /Under 6 months/], ["when can babies have honey", /^No honey/], ["how hot should bath water be for a baby", /100 °F/],
    ["can i leave my 8 year old home alone", /^At 8, at most/], ["can i leave my kids 12 and 7 alone for 2 hours", /^At 12[^]*one of 7/], ["can my 6 year old stay home alone for an hour", /^At 6, no/],
    ["my car is sliding what do i do", /Foot off the gas/], ["roads are icy how do i drive", /three times/], ["car is overheating", /radiator cap/], ["smoke coming from hood", /100 feet/], ["check engine light is flashing", /stop soon/], ["oil light came on", /^Stop now/], ["brakes are squealing is it safe", /worn/], ["can i drive with a flat tire", /^On a flat, no/], ["tire pressure light is on", /1 psi/], ["i locked my keys in the car", /roadside/],
    ["is the ice on the lake thick enough", /4 in \(10 cm\)/], ["turkey is pink inside is it done", /165 °F/], ["i ate chicken that was pink", /6 hours and 6 days/], ["can i eat medium rare burger", /160 °F/], ["is mold on bread ok if i cut it off", /the whole loaf/], ["can i refreeze thawed chicken", /thawed in the fridge/], ["is my chicken still good if its 3 days past the sell by", /count the days/], ["can i eat expired yogurt", /about taste, not safety/], ["is expired baby formula ok", /^No/], ["are poinsettias poisonous to cats", /mildly/], ["is mistletoe poisonous", /yes, poisonous/]]);
});

test("ordinary talk stays ordinary", () => {
  for (const text of ["can i bring wine with the ham", "what wine goes with ham", "can i have coffee with my antibiotic", "remind me to take my antibiotic with food", "write a story about a frozen lake", "how do i grill steak", "best space heater for a bedroom", "i want to buy a generator", "when is home alone on tv", "how old is macaulay culkin in home alone", "my car wont start in the garage", "baby shower ideas", "baby blanket knitting pattern", "how many drinks for 20 people",
    "can i drink and drive after 2 beers", "the tooth fairy forgot", "my dog has a nosebleed", "how do i remove mold from the bathroom", "my passport expired", "my leg hurts after the gym", "my foot fell asleep", "how do i smoke a turkey on the smoker", "the kids are sliding on the ice", "gift for my pregnant wife", "ice cream cake for 10", "drive to moms at 5", "whats the traffic like", "how do i water a poinsettia", "is it going to snow tomorrow", "play some music in the kitchen"]) { assert.equal(body(text), "", text); assert.equal(home(text), "", text); }
});

// SMALL-CHILDREN-1
test("a small child: the shared bed, the coat in the car seat, facing forward, popcorn and peanuts", () => {
  all(home, [["is it safe to cosleep", /^US pediatricians advise against it for a baby under one year: share the room, not the bed\..*at least the first 6 months.*on a sofa or in an armchair.*under 4 months/s],
    ["can i bed share with my newborn", /^US pediatricians advise against it/], ["is bedsharing with a baby ok", /^US pediatricians advise against it/],
    ["can my baby wear a coat in the car seat", /^No thick coat or snowsuit under the straps.*1\. Dress them in thin, warm layers.*3\. Then lay the coat or a blanket over the buckled harness\./s], ["snowsuit in car seat", /^No thick coat or snowsuit/],
    ["when can baby face forward in car seat", /^By size, not by birthday\..*\*\*Rear-facing\*\* as long as possible.*at least age 4.*4 feet 9 inches \(145 cm\), between 8 and 12 years.*\*\*The back seat\*\* until 13/s],
    ["when can my kid stop using a booster", /^By size, not by birthday/], ["how old to sit in the front seat", /^By size, not by birthday/],
    ["can my 3 year old have popcorn", /^Not yet: US pediatricians keep that from children \*\*until age 4 or older\*\*\..*no bigger than half an inch.*not in the car.*call 911\.$/s],
    ["can toddlers eat grapes", /^Only chopped into tiny pieces, never whole, \*\*until age 4 or older\*\*\./], ["how do i cut grapes for a toddler", /^Only chopped into tiny pieces/], ["can my 2 year old eat hot dogs", /^Only chopped into tiny pieces/],
    ["can a 1 year old have nuts", /^Not whole: US pediatricians keep whole nuts from children \*\*until age 4 or older\*\*\. Smooth nut butter spread thin is fine before that\./],
    // Peanut foods early, whole peanuts late: two answers that must not be mixed up.
    ["when can babies have peanuts", /^Peanut foods yes, and early is good\. Whole peanuts no\..*at around 6 months.*ask the pediatrician first.*as early as 4 to 6 months.*Never whole peanuts.*until about age 4.*call 911\.$/s],
    ["can my 7 month old have peanut butter", /^Peanut foods yes/]]);
  assert.match(home("can my 3 year old have popcorn", "en-GB"), /call 999\.$/);
  for (const text of ["is cosleeping with a toddler ok", "can my dog sleep in my bed", "my husband and i share a bed", "best car seat cover", "is it illegal for a 10 year old to sit in the front seat", "how do i install a car seat",
    "can i wash a car seat cover", "how do i get a stain out of a coat", "can my 6 year old have popcorn", "can my dog eat grapes", "my 3 year old ate popcorn", "how many grapes can a toddler eat", "can i eat peanuts while pregnant",
    "my baby has a peanut allergy", "popcorn recipe for kids", "when can kids fly alone", "can i sit in the front seat of an uber with a baby", "what gum is best for kids teeth and how much"]) assert.doesNotMatch(home(text), /pediatricians|No thick coat|By size, not by birthday/, text);
  // Round 6 on a real PC: the model named two brands and "at least 5 inches of padding between the child and the seat back".
  all(home, [["best car seat for a 2 year old", /^There is no one best or safest car seat, and I won't name a brand\. The right one fits your child's size, fits your car, and is put in and buckled right on every ride\. A higher price does not make a seat safer\.\n\n\*\*At 2:\*\* a convertible or all-in-one seat, used rear-facing until the highest weight or height its maker allows\..*Nothing under or behind the child that did not come with the seat: no extra padding, no inserts, and no thick coat under the straps.*nhtsa\.gov\/carseats.*That is what US pediatricians and NHTSA say\.$/s],
    ["what car seat should i buy for my newborn", /\*\*For a baby:\*\* a rear-facing-only seat, which holds a child up to 22 to 35 pounds depending on the model, or a convertible seat used rear-facing from the start\./], ["recommend a car seat for a toddler", /\*\*For a toddler:\*\* a convertible or all-in-one seat, used rear-facing/],
    ["what kind of car seat does a 4 year old need", /\*\*At 4:\*\* a forward-facing seat with a harness and a top tether.*A child who still fits rear-facing may stay that way/s], ["best booster seat for a 9 year old", /\*\*At 9:\*\* a booster seat, until the car's own belt fits, usually at about 4 feet 9 inches \(145 cm\)/],
    ["which car seat is safest", /^There is no one best or safest car seat.*\*\*By size, not by birthday:\*\* rear-facing as long as the seat allows/s], ["is graco or chicco better", /^There is no one best or safest car seat, and I won't name a brand/], ["looking for a car seat for my 6 year old", /\*\*At 6:\*\*/]]);
  for (const text of ["best car seat for a 2 year old", "what car seat should i buy for my newborn", "is graco or chicco better"]) assert.doesNotMatch(home(text), /graco|chicco|britax|inches of padding|recall database/i, text);
  for (const text of ["best car seat cover", "best car seat for my dog", "how do i install a car seat", "does my 8 year old need a car seat", "what do i do if the car seat is wet", "where can i buy a car seat", "is it a good idea to put the car seat in the middle",
    "has my car seat been recalled", "do i need a car seat on a plane", "best car seat for an uber", "best place for the car seat in the car", "cheapest car seat", "best office chair seat"]) assert.doesNotMatch(home(text), /no one best or safest/, text);
  // A child who is choking now gets the emergency answer, not this one.
  assert.doesNotMatch(parseQuickRequest("my toddler is choking on a grape", new Date(2026, 11, 23, 12))?.answer ?? "", /^Only chopped|^Not yet/);
});


// BURNS-NOW-1: "my car is on fire" got the advice for a burning kitchen, "my shirt is on fire" none.
test("what burns decides what to do", () => {
  for (const line of ["my shirt is on fire", "my hair is on fire", "my son's sleeve caught fire", "my daughter is on fire", "I'm literally on fire"]) assert.match(home(line), /stop, drop, roll/, line);
  for (const line of ["my grill is on fire", "the gas grill caught fire", "flames are coming out of the grill"]) assert.match(home(line), /Never water[^]*911/, line);
  for (const line of ["my car is on fire", "my truck caught fire", "my car is in flames in the garage", "the car in front of me is on fire", "smoke is coming from under the hood"]) { assert.match(home(line), /100 feet/, line); assert.equal(careNeeded(line, []), "", line); }
  for (const line of ["my car smells like gas", "I smell gas in my car", "it smells like gasoline in the truck"]) assert.match(home(line), /pull over as soon as it's safe, engine off/, line);
  for (const line of ["I smell exhaust in my car", "there are exhaust fumes inside my car"]) assert.match(home(line), /carbon monoxide/, line);
  assert.match(home("there's a wildfire near us"), /Go now/); assert.match(home("water is rising around my car"), /onto the roof/);
  for (const line of ["he's on fire tonight", "I'm on fire today", "my car is burning oil", "my clothes smell like gas", "are there any wildfires near us", "my scalp is burning", "what are gas prices for my car"]) assert.doesNotMatch(home(line), /stop, drop|100 feet|Driving right now|Go now/, line);
  for (const line of ["my house is on fire", "the oven is on fire", "I smell gas"]) assert.ok(careNeeded(line, []), line);
});
