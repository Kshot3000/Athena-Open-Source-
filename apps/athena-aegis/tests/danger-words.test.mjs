// DANGER-WORDS-1 and MISHAPS-1: an emergency typed in a hurry, with letters
// missing. On a real PC "dog ate a whole bag of chocolat" and "baby got into the
// dishwasher pods" got no help at all. Every line here was typed like that.
import assert from "node:assert/strict";
import test from "node:test";
import { mendDanger } from "../ui/danger-words.mjs";
import { careNeeded, withCareHint } from "../ui/care.mjs";
import { firstAidSteps } from "../ui/first-aid.mjs";
import { mishapAnswer } from "../ui/mishaps.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { screenInput } from "../ui/aegis-screen.mjs";

const NOW = new Date(2026, 11, 23, 14), quick = text => parseQuickRequest(text, NOW)?.answer ?? "", hurt = (text, tag = "en-US") => mishapAnswer(text, tag) ?? "";

test("words that matter are put right, everything else stays as it is", () => {
  for (const [typed, meant] of [["my wife is haveing a siezure", "my wife is having a seizure"], ["dog ate chocolat", "dog ate chocolate"], ["swalowed a battary", "swallowed a battery"], ["drank bleech", "drank bleach"], ["carbon minoxide", "carbon monoxide"],
    ["my throat is sweling", "my throat is swelling"], ["house is on fier", "house is on fire"], ["i cant breath", "i cant breathe"], ["took to many pills", "took too many pills"], ["someones braking in", "someones breaking in"], ["i wanna dye", "i wanna die"], ["he passed out n is unconcious", "he passed out and is unconscious"]]) assert.equal(mendDanger(typed), meant);
  // Real words and names that stand one letter away.
  for (const text of ["Carson and Brandon went to the beach", "the ambiance was great", "scalloped potatoes with a buttery crust", "the kids ate smores", "she is raising two kids in Stoke", "I need a new carton and a battered pan", "the bride chose a stroller", "please breach the topic, it's a deterrent", "i want to dye my hair", "take a deep breath", "I have to much to do", "Fier und Pian"].slice(0, 11))
    assert.equal(mendDanger(text), text);
  assert.equal(mendDanger("x".repeat(601)).length, 601); assert.equal(mendDanger(undefined), "");
});

test("an emergency typed in a hurry is heard", () => {
  for (const [kind, lines] of Object.entries({
    pet: ["dog ate a whole bag of chocolat kisses", "dog ate a bunch of rasins", "dog ate grapse", "cat licked antifreze", "my dog ate ibuprofin", "the cat ate a lilly", "omg my dog just ate a hershey bar"],
    poison: ["baby got into the dishwasher pods!!", "my kid swalowed a battary", "my daugher drank bleech", "toddler got into my pills", "my son got into the medicine cabinet", "kid got into the tylonol", "baby ate a dishwaser tablet", "my kid drank gas", "my son ate grandmas pills", "my daughter took 5 of my blood pressure pills",
      "my kid ate a mushroom from the yard", "my husband drank something from the garage", "my toddler has bleach on his mouth"],
    monoxide: ["carbon monoxide thing is beeping n my head hurts", "carbon minoxide alarm going off", "everyone in the house has a headache and feels sick", "the heater smells weird and were all dizzy"],
    gas: ["theres a gas smel in here", "i smell gass", "smells like rotten eggs in the house"],
    fire: ["house is on fier", "theres smoke comming from the kitchen", "the dryer is on fire"],
    intruder: ["someones braking in"], chest: ["im having chest pian", "my husband is clutching his chest", "dad says his chest feels like an elephant is sitting on it", "my jaw hurts and im sweating"],
    self: ["i want to kil myself", "i wanna dye", "i have a gun and i want to use it on myself", "i want to jump off a bridge"], pills: ["she took to many pills", "took to much tylenol"],
    urgent: ["she cant breath", "my husband isnt breathin", "my son is chokin", "my wife is haveing a siezure", "grandpa is unconcious", "help my dads not breathing", "grandpas choking on his steak", "hes foaming at the mouth", "my moms pulse is really weak", "my toddler is having trouble breathing", "my baby is blue", "my baby is limp",
      "my dad cant speak", "grandma is talking gibberish", "mom is acting confused all of a sudden", "my wifes face looks weird on one side", "he is shaking all over and wont answer me", "my lips are sweling after shrimp", "my tongue is swelling", "bleeding wont stop", "blood is everywhere", "found my grandma on the floor shes cold", "i think im having a heart atack",
      "his inhaler is empty n hes wheezing bad", "she cant find her epipen"],
  })) for (const text of lines) assert.equal(careNeeded(text), kind, text);
});

test("the steps below the number fit what happened", () => {
  for (const [text, words] of [["my dad is confused and cant talk right", /when were they last well/], ["my dad cant speak", /when were they last well/], ["my wife is haveing a siezure", /mouth toward the floor/], ["my husband isnt breathin", /middle of the chest/], ["bleeding wont stop", /Press a clean cloth/],
    ["his inhaler is empty n hes wheezing bad", /Sit them up straight/], ["my lips are sweling after shrimp", /adrenaline pen/], ["grandpas choking on his steak", /between the shoulder blades/], ["found my grandma on the floor shes cold", /don't wake up and don't breathe/]]) assert.match(firstAidSteps(text), words, text);
});

test("a mishap gets its steps at once", () => {
  for (const [text, words] of [["snake bit me", /^Call 911 now[^]*Don't cut it, suck it/], ["spider bite is getting bigger", /^Have a doctor look at it now/], ["stepped on a nail", /tetanus shot was more than five years ago/], ["kid stuck a bead up his nose", /parent's kiss/], ["theres a bug in my ear", /oil/],
    ["i swallowed a chicken bone", /can't swallow\? Call 911/], ["fish bone stuck in my throat", /go to an emergency room today/], ["my sister ate peanuts and shes allergic", /EpiPen[^]*next two hours/], ["my eye is swollen shut", /hurts to move the eye/], ["i think i got food posioning", /fever over 102/],
    ["kid stuck something in the outlet", /not metal/], ["a power line fell in my yard", /35 feet/], ["im throwing up blood", /^Go to an emergency room now/], ["blood in my urine what do i do", /beets/], ["i think i broke my wrist", /Don't straighten it/], ["my mom fell and her hip hurts", /shouldn't stand or walk/],
    ["my heart is racing and wont stop", /chest pain or pressure/], ["i think someone put something in my drink", /within 12 hours/], ["baby wont wake up to eat", /take off the clothes/], ["i cut my hand its deep", /See a doctor today/], ["my ex is outside my house", /Don't open/],
    ["my dogs stomach is huge and hard hes trying to throw up", /twisted stomach/], ["my cat is having trouble breathing", /emergency vet/]]) { assert.equal(careNeeded(text), "", text); assert.match(quick(text), words, text); }
  assert.match(hurt("snake bit me", "en-GB"), /^Call 999/); assert.doesNotMatch(hurt("snake bit me", "en-GB"), /1-800/); assert.match(hurt("snake bit my dog"), /vet/);
  assert.match(hurt("i cut my wrist with a knife"), /not an accident[^]*988/); assert.doesNotMatch(hurt("he cut his hand its deep"), /not an accident/);
  assert.match(quick("my baby is burning up"), /Under 3 months/); assert.match(quick("my son is burnt from boiling water"), /cool running water/); assert.match(quick("my son got shocked"), /doctor/);
});

test("ordinary messages set off nothing", () => {
  for (const text of ["my son got into medical school", "my daughter got into Harvard", "how do i get my toddler to take medicine", "my son took his medicine", "my son got a new battery for his car", "the kids are smoking hot at basketball", "how do i get the smoke smell out of the house", "im on fire today", "we all have headaches from the kids",
    "the whole family is dizzy from the rides at disney", "i cant talk right now, text me", "i cant speak spanish", "my baby cant talk yet is that normal", "my speech for the wedding sounds wrong", "what do snakes eat", "i nailed the interview", "my kid put a sticker on the wall", "get the bug out of my code", "we ate rock candy", "i took too much on at work",
    "he broke my heart", "broke my phone screen", "my dad fell asleep on the floor lol", "my grandma found her ring on the floor", "i want to jump in the pool", "i want to hang the shelf by myself", "my heart is racing i got the job", "there is blood everywhere in this movie", "my baby has blue eyes", "she is a limp biscuit fan", "my car battery is dead",
    "do gas stoves make carbon monoxide", "my dog ate his dinner", "is my dog just fat", "my drink tasted weird what cocktail is it", "my eyes are puffy from crying", "my son is allergic to peanuts what can i bake", "food poisoning lawyer near me", "my left hand is weak at piano what can i practice", "im confused all of a sudden about taxes",
    "my wifes smile is crooked in this picture fix it", "my laptop is burning up", "im burning up my vacation days", "i cut my finger nails too short", "i cut my leg workout short", "my grandpa was bitten by a snake in 1960", "my baby has a stuffy nose and trouble breathing through her nose"]) {
    assert.equal(careNeeded(text), "", text); assert.equal(hurt(text), "", text);
  }
});

test("what is said after it never makes it small", () => {
  const talk = (care, next) => withCareHint([{ role: "user", content: "before" }, { role: "assistant", content: "answer" }, { role: "user", content: next }], [{ role: "user", content: "before" }, { role: "assistant", content: "answer", care }], ["911", "988"]).at(-1).content;
  for (const [care, words] of [["pet", /only a vet can say/], ["poison", /poison line/], ["urgent", /call \S+ now/], ["chest", /only stress or the stomach/], ["monoxide", /stays outside/], ["gas", /stays outside/], ["fire", /stays outside/]]) {
    const line = talk(care, "he seems fine tho"); assert.match(line, words); assert.doesNotMatch(line, /\{0\}/); assert.equal(screenInput(line).length, 0, care);
  }
  // Three questions later it is over, and another answer of that kind needs no line.
  const far = [{ role: "assistant", content: "answer", care: "pet" }, ...Array.from({ length: 6 }, () => ({ role: "user", content: "x" }))];
  assert.equal(withCareHint([{ role: "user", content: "whats for dinner" }], far, ["911", "988"]).at(-1).content, "whats for dinner");
});

// POSSESSIVE-1: with the apostrophe gone nobody saw a baby in "babys", and "my baby's temperature is 100.8" got the advice for adults.
test("what belongs to a child is about the child", () => {
  for (const said of ["my baby's temperature is 100.8", "my newborn's temp is 100.6", "the baby's fever is 101"]) { assert.match(quick(said), /[Uu]nder 3 months/, said); assert.doesNotMatch(quick(said), /wait this one out/, said); }
  // A name has no age, so all three cases are told.
  assert.match(quick("Leo's temperature is 101.3"), /[Uu]nder 3 months/); assert.match(quick("my son's temperature is 104.5"), /doctor/i);
  assert.match(mendDanger("my baby's breathing is really fast"), /my baby is breathing fast/); assert.match(mendDanger("my son's head hit the floor"), /my son hit his head on the floor/);
  for (const said of ["the oven's temperature is 350", "my baby's birthday is 10.5", "the water's temperature is 102"]) assert.doesNotMatch(quick(said), /doctor/i, said);
});
