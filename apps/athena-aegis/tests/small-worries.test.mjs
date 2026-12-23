import assert from "node:assert/strict";
import test from "node:test";
import { smallWorry } from "../ui/small-worries.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { asTyped } from "../ui/typing.mjs";

const now = new Date(2026, 11, 27, 10), said = text => parseQuickRequest(asTyped(text), now)?.answer ?? "";
const all = list => { for (const [text, words] of list) assert.match(said(text), words, text); };

test("Water from the roof is not a burst pipe", () => {
  all([["my roof is leaking", /^1\. Bucket and towels[^]*Call a roofer/], ["rain is coming in through the ceiling", /small hole in the middle/], ["ice on my roof is dripping inside", /No valve helps here[^]*Never climb up/], ["ice dam on my roof", /roof rake/]]);
  all([["pipe burst in the basement", /^Stop the water, then the power/], ["water is pouring through the ceiling", /main valve/]]);
  assert.equal(said("the roof of my mouth hurts"), "");
});

test("A wet phone, a wet laptop, an account somebody took", () => all([
  ["my phone fell in water", /\*\*off\*\*[^]*No rice/], ["phone fell in the toilet", /charging hole down/], ["i dropped my laptop in the bath", /^\*\*Is it still plugged in\? Don't reach into the water/], ["spilled coffee on my laptop", /switch it off at once/],
  ["someone hacked my facebook", /facebook\.com\/hacked[^]*Never call a number/], ["my instagram got hacked", /instagram\.com\/hacked/], ["i cant log in to my email", /Caps Lock[^]*No one from these companies calls you/],
]));

test("Money: a charge, a subscription, debt, tax day", () => {
  all([["how do i dispute a charge on my card", /60 days/], ["theres a charge on my card i dont recognize", /Lock the card/], ["how do i cancel a subscription", /where you \*\*pay\*\* for it/], ["how do i pay off my christmas credit card debt", /highest percent[^]*nfcc\.org/],
    ["when are taxes due", /^\*\*April 15, 2027\*\*/], ["when do i get my w2", /February 1, 2027/]]);
  assert.equal(smallWorry("when are taxes due", new Date(2027, 5, 1)), null, "next year's day is not known here"); assert.equal(smallWorry("when are taxes due", now, "en-GB"), null);
});

test("Children: lice, pink eye, teeth, bedtime, screens", () => all([
  ["my son has lice", /7 to 9 days[^]*may finish the day/], ["my daughter has pink eye", /A newborn: at once[^]*School or daycare/], ["my baby is teething what helps", /fridge[^]*benzocaine[^]*necklaces/], ["my baby has hiccups", /^Babies have them all the time/],
  ["what time should a 7 year old go to bed", /9 to 12 hours[^]*7:00 PM and 10:00 PM/], ["what time should my 3 year old go to bed if she gets up at 630", /10 to 13 hours[^]*Up at 6:30 AM[^]*5:30 PM and 8:30 PM/], ["how much sleep does a teenager need", /8 to 10 hours/],
  ["how much screen time for a 5 year old", /^\*\*About 1 hour a day\*\*/], ["how much tv is ok for a 1 year old", /^\*\*None\*\*, except video calls/], ["screen time for my 10 year old", /no number/],
]));

test("Around the house and in the cold", () => all([
  ["how do i get rid of mice", /never sweep or vacuum/], ["there are ants in my kitchen", /^\*\*Don't spray\.\*\*/], ["bed bugs what do i do", /^Don't throw anything out[^]*Never\*\* alcohol/], ["how do i get rid of fruit flies", /apple cider vinegar/],
  ["how do i unclog the toilet without a plunger", /^\*\*Don't flush again\*\*[^]*never boiling/], ["washer smells bad", /rubber ring[^]*Never bleach together with vinegar/], ["how often should i change my furnace filter", /arrow toward the furnace/],
  ["how do i shovel snow without hurting my back", /\*\*Push\*\* the snow[^]*call 911/], ["how cold is too cold to walk the dog", /Below 20 °F/], ["how do i boil eggs", /12 minutes/], ["i lost my keys", /in your hand/],
  ["i cant sleep", /^Then don't force it/], ["my husband snores so loud", /On the side[^]*sleep apnea/], ["how do i stop hiccups", /48 hours/], ["lost my luggage", /Before you leave the airport[^]*\$4,700/], ["out of office message for the holidays", /Monday, January 4/],
]));

test("What only sounds like it", () => {
  for (const text of ["find my 2024 w2", "should i pay off my credit card or save", "where are my keys", "i lost my keys in the car", "how do i reset my windows password", "i cant log into my bank", "my computer mouse isnt working", "kids bedtime story",
    "how much sleep do i need", "why do we get hiccups", "i cant sleep because my back hurts", "is my phone waterproof", "spilled coffee on my shirt", "dispute a parking ticket", "cancel my dentist appointment", "set up out of office in outlook", "the washer is leaking",
    "ants in my pants", "how do i set up screen time on the iphone", "the national debt", "play the keys of a piano", "fruit fly genetics experiment", "what is a w2", "boiled egg calories", "how long do boiled eggs keep", "how do i shovel faster in minecraft game"]) assert.equal(smallWorry(asTyped(text), now), null, text);
});
