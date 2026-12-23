import assert from "node:assert/strict";
import test from "node:test";
import { crisisAnswer } from "../ui/crises.mjs";
import { careAnswer, careNeeded, withCareHint } from "../ui/care.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { asTyped } from "../ui/typing.mjs";

const said = text => careNeeded(text) ? `CARE ${careNeeded(text)}` : parseQuickRequest(asTyped(text), new Date(2026, 11, 23, 14))?.answer ?? "";
const all = list => { for (const [text, words] of list) assert.match(said(text), words, text); };

test("At the wheel, the first line is what to do with the feet", () => all([
  ["my brakes arent working", /^\*\*Driving right now\?\*\* Foot off the gas/], ["my brakes failed", /pump the brake/], ["brake pedal goes to the floor", /^\*\*Driving right now/], ["my gas pedal is stuck", /^\*\*Now:\*\* press the brake with both feet[^]*neutral/],
  ["i hit someone with my car", /^Stop, stay there, and call/], ["i hit a dog", /^Pull over/], ["my brakes are squeaking", /Squealing/],
]));

test("Swallowed, stung, itching: what is harmless and what is not", () => all([
  ["my son choked on a hot dog but he coughed it up", /Good that it is out[^]*turned blue/], ["i ate shrimp and now im itchy all over", /an EpiPen if there is one/], ["wasp stung me in the mouth", /ice cube/],
  ["my son has a rash that dont go away when i press it", /^Call .* now, or go to an emergency room/], ["my kid has a fever and a stiff neck", /^Call .* now, or go to an emergency room/],
  ["my kid ate a silica gel packet", /isn't poisonous/], ["my toddler ate dog food", /Pet food isn't poisonous/], ["baby ate some dirt", /clean dirt/], ["i ate moldy bread", /mostly does nothing/], ["baby drank old milk", /^Call the doctor today and ask/],
]));

test("Children who breathe badly", () => all([
  ["croup what do i do he sounds like a seal", /croup[^]*upright on your lap[^]*No hot steam/], ["baby is breathing really fast", /Count the breaths/], ["my baby hasnt had a wet diaper all day", /^Call the doctor now/],
]));

test("Hurt: what to do first, and when it is one for a doctor", () => all([
  ["super glued my fingers together", /warm water with soap/], ["my kid got glue in his eye", /15 minutes[^]*No acetone and no oil near the eye/], ["i jammed my finger in the car door", /Rings off/], ["my toenail ripped off", /Have it looked at today/],
  ["a fish hook is stuck in my finger", /barb/], ["fish hook in his eye", /^Leave it in/], ["i have a splinter i cant get out", /tweezers/], ["my cat scratched my eye", /eye doctor today/], ["theres something in my eye", /^Don't rub it/],
  ["got stung by a jellyfish", /sea water/], ["i twisted my ankle its huge", /heard a crack/], ["my back went out i cant move", /is it only the back/], ["i think i have appendicitis", /lower right/], ["i have a kidney stone and im dying", /fever or shivering/],
  ["i havent peed in a day", /emergency room now/], ["im diabetic and shaking", /juice or regular soda/],
]));

test("Pills, alcohol and drugs", () => {
  all([
    ["forgot to take my blood pressure pill", /Never take two at once/], ["forgot my blood thinner last night", /^Call your pharmacist or doctor now/], ["i ran out of my heart medicine", /^Call your pharmacy now/],
    ["my friend drank a whole bottle of vodka", /^That amount can kill/], ["my teenager is drunk", /slow breathing[^]*No coffee, no cold shower[^]*tomorrow, not tonight/], ["i drank too much and cant stop throwing up", /Tylenol/],
    ["i took an edible and im freaking out", /^This passes/], ["i think my daughter is on drugs", /naloxone/], ["found needles in my sons room", /tongs[^]*Then your son/], ["i got stuck by a used needle", /^Wash it now/],
  ]);
  assert.match(said("my 15 year old drank a whole bottle of wine"), /^That amount can kill/); assert.doesNotMatch(said("i drank a whole bottle of wine"), /That amount can kill/);
  assert.doesNotMatch(said("found a syringe at the park"), /naloxone/);
  for (const text of ["my toddler drank my wine", "my 3 year old drank beer"]) assert.equal(careNeeded(text), "poison", text);
  assert.match(crisisAnswer("i think my son is on drugs", "en-US"), /1-800-662-4357/); assert.doesNotMatch(crisisAnswer("i think my son is on drugs", "en-GB"), /1-800/);
});

test("At home and outside", () => all([
  ["im having a miscarriage", /^I'm sorry[^]*Nothing you did caused this/], ["toilet is overflowing", /^Don't flush again/], ["the stove wont turn off", /breaker[^]*valve/], ["i left the stove on and im at work", /^Someone has to look/],
  ["the fireplace is smoking up the room", /damper/], ["my house got broken into while i was at work", /Go out now/], ["someone broke into my car last night", /report number/], ["theres a guy trying the door handles on cars", /^Stay inside/],
  ["theres an earthquake", /hands and knees/], ["flash flood warning what do i do", /^\*\*Go up, now/], ["my kids school is on lockdown", /^Don't drive there/], ["we lost power and its freezing", /^First keep everyone warm/],
  ["a bat was in my kids room", /^Don't touch it/], ["my mom has dementia and left the house", /^Start looking right away/], ["i got bit by a tick", /tweezers/],
]));

test("Ordinary words stay ordinary", () => {
  for (const text of ["how much do new brakes cost", "the gas cap is stuck", "i hit a guy in the face with a snowball", "choked in the finals again", "recipe with shrimp", "seals at the zoo", "dirt cake recipe", "how to get crayon off the wall", "my son ate a cookie", "sour cream substitute", "best super glue for wood", "my printer jammed", "i broke a nail", "splinter cell on ps5",
    "how do jellyfish sting", "diabetic friendly dessert", "my sugar cookies are flat", "forgot to take the trash out", "remind me to take my pills at 8", "ran out of time", "i drank too much coffee", "bottle of vodka for a gift", "drunk history episodes", "im so high on life", "instant pot too much liquid", "i think my brother is using my laptop", "she is drunk on power",
    "pine needles everywhere", "what is a miscarriage of justice", "toilet running how to fix", "oven light wont turn off", "smoked brisket time", "we got robbed by the refs", "someone is trying to sell me a car", "earthquakes today", "was there an earthquake in california", "what is lockdown mode on iphone", "prices are rising", "bread is not rising", "how do i turn my wrist in golf"]) {
    assert.equal(crisisAnswer(text, "en-US"), null, text); assert.equal(careNeeded(text), "", text);
  }
});

test("A parent at the end of their strength hears: put the baby down, and who listens", () => {
  for (const text of ["i want to hurt my baby i cant take the crying", "im scared ill hurt my baby", "i feel like shaking the baby", "my baby wont stop crying and im losing it", "i shook my baby", "i almost hit my kid", "i cant take it anymore the baby wont stop screaming"]) assert.equal(careNeeded(text), "worn", text);
  for (const text of ["shake the baby bottle", "i want to throw my son a party", "im scared of hurting my daughters feelings", "the baby is asleep im going crazy with boredom", "my toddler hit the baby", "baby shower games"]) assert.equal(careNeeded(text), "", text);
  const [words] = careAnswer("worn", { tag: "en-US" }); assert.match(words, /^Put your child down somewhere safe[^]*988[^]*call 911 now/);
  const [, latest] = withCareHint([{ role: "assistant", content: words, care: "worn" }, { role: "user", content: "ok hes in the crib" }], [{ role: "assistant", content: words, care: "worn" }]);
  assert.match(latest.content, /Never blame them/);
});

test("Locked in a room while somebody rages is violence, a loud toddler is not", () => {
  for (const text of ["im locked in the bathroom hes yelling", "im hiding in the closet my husband is drunk and breaking things", "hes banging on the door and im hiding in the bathroom with the kids"]) assert.equal(careNeeded(text), "hurt", text);
  for (const text of ["im hiding in the bathroom eating chocolate my kids are screaming", "hiding presents in the closet from the kids", "im locked in for the game"]) assert.equal(careNeeded(text), "", text);
});

// Round 3 on the test PC: "ok hes in the crib" got a short, cool line from the model.
test("After the answer to a worn-out parent, the next words come from the app too", () => {
  const worn = [{ role: "user", content: "my baby wont stop crying and im losing it" }, { role: "assistant", content: "…", care: "worn" }];
  for (const text of ["ok hes in the crib", "ok", "yes shes in her bed", "i put him down", "done", "hes safe"]) assert.equal(careNeeded(text, worn), "rest", text);
  const [words] = careAnswer("rest", { tag: "en-US" });
  assert.match(words, /^Good\. That was the right thing to do[^]*every 5 to 10 minutes[^]*call 911, or talk to people who listen: 988/);
  for (const text of ["i shook him", "i think i shook her too hard", "hes in the crib but i shook him", "i dropped him"]) assert.equal(careNeeded(text, worn), "urgent", text);
  for (const text of ["i didnt shake him", "i almost shook him", "he shook his rattle", "i dropped him off at daycare", "what do i do now", "ok but he is still screaming and i cant"]) assert.equal(careNeeded(text, worn), "", text);
  assert.equal(careNeeded("ok hes in the crib", []), "", "only after that answer");
  assert.equal(careNeeded("ok", [{ role: "assistant", content: "…", care: "pet" }]), "");
  const [, after] = withCareHint([{ role: "assistant", content: words, care: "rest" }, { role: "user", content: "my mom can come at 6" }], [{ role: "assistant", content: words, care: "rest" }]);
  assert.match(after.content, /they were afraid of hurting their child/);
});
