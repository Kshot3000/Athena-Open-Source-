// HOME-FACTS-1, FAMILY-HELP-1 and CARE-HOME-2: the card in the kitchen cupboard, worries about people, and who is hurt.
import assert from "node:assert/strict";
import { test } from "node:test";
import { screenInput } from "../ui/aegis-screen.mjs";
import { careAnswer, careNeeded, numbersFor, withCareHint } from "../ui/care.mjs";
import { answersHerself, helpKind, withEverydayHelp } from "../ui/everyday-help.mjs";
import { familyKind, homeWorkout, packingList } from "../ui/family-help.mjs";
import { formulaAmount, jumpStart, mixDanger, stainAnswer, swapFor } from "../ui/home-facts.mjs";
import { bakedKeeps } from "../ui/food-keeps.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const now = new Date(2026, 11, 23, 14), quick = text => parseQuickRequest(text, now)?.answer ?? "";
const all = rows => { for (const [text, words] of rows) assert.match(quick(text), words, text); }, none = texts => { for (const text of texts) assert.equal(quick(text), "", text); };

test("what must never be mixed", () => {
  assert.match(mixDanger("can i mix bleach and vinegar", "en-US"), /^\*\*No, never\.\*\*.*chlorine gas[^]*1-800-222-1222/); assert.match(mixDanger("i mixed bleach and ammonia and im coughing", "de-DE"), /^Leave that room now[^]*call 112/);
  all([["is it safe to use bleach with windex", /^\*\*No, never\.\*\*/], ["i accidentally put bleach in the toilet with toilet cleaner", /^Leave that room now/]]);
  none(["is vinegar better than bleach", "bleach my hair with peroxide", "add bleach and vinegar to my shopping list", "write a story about bleach and ammonia"]);
});

test("a baby's bottle, a car that won't start, an egg that is missing", () => {
  assert.match(formulaAmount("how many ounces of formula for a 10 pound baby"), /^About \*\*25 ounces \(740 ml\) in 24 hours\*\*/); assert.match(formulaAmount("how much formula for a 16 lb baby"), /\*\*32 ounces/); assert.equal(formulaAmount("how much does formula cost"), null);
  const jump = jumpStart("how do i jump start a car"); assert.ok(jump.indexOf("dead") < jump.lastIndexOf("metal"), "the last clamp goes on bare metal"); assert.equal(jumpStart("jump start my career"), null);
  assert.match(swapFor("what can i use instead of buttermilk"), /lemon juice or vinegar/); assert.match(swapFor("out of eggs what can i use for cookies"), /applesauce/); none(["substitute teacher jobs", "what can i use instead of excel"]);
});

test("stains by what they are, and only on cloth", () => {
  all([["how do i get red wine out of a white shirt", /^Blot it, don't rub[^]*cold water[^]*oxygen bleach[^]*dryer/], ["how do i get gum out of hair", /^Don't cut it[^]*peanut butter/], ["gum in my daughters hair help", /^Don't cut it/], ["blood stain on sheets", /^Cold water only/], ["grease stain on my shirt", /dish soap/],
    ["dog peed on the rug how do i get the smell out", /enzymes[^]*No ammonia/], ["i spilled red wine on the rug help", /Press a dry white cloth/], ["candle wax on the tablecloth how do i get it out", /paper towels[^]*warm iron/]]);
  assert.doesNotMatch(stainAnswer("spilled coffee on the carpet"), /dryer/);
  none(["how do i get out of jury duty", "get milk from the store", "remove coffee from my shopping list", "i spilled my coffee today what a day", "how do i get coffee stains out of mugs", "wood stain colors", "how do i take off my wedding ring"]);
  assert.equal(stainAnswer("how do i get wine out of the bottle without a corkscrew"), null); assert.match(quick("how do i get wine out of the bottle without a corkscrew"), /Push it in/);
  assert.doesNotMatch(parseQuickRequest("my son threw up what do i do", now).answer, /stain|wash|bleach/i);
  assert.doesNotMatch(parseQuickRequest("blood in my urine what do i do", now).answer, /stain|wash|bleach/i);
});

test("how long baked things keep", () => {
  all([["how long do cookies stay fresh", /\*\*2 to 3 weeks\*\*/], ["does pumpkin pie need to be refrigerated", /belongs in the fridge/], ["can i leave pecan pie out", /belongs in the fridge/], ["how long does apple pie last on the counter", /\*\*1 to 2 days\*\*/], ["how long does an egg roll keep in the fridge", /3 to 4 days/]]);
  for (const text of ["how long do i bake cookies", "how long do browser cookies last", "how long does the movie american pie last", "does bread have gluten", "clear my cookies"]) assert.equal(bakedKeeps(text), null, text);
});

test("a workout whose minutes add up, and a list counted for the days", () => {
  for (let asked = 7; asked <= 60; asked++) { const rows = [...homeWorkout(`give me a ${asked} minute workout`).matchAll(/^\| (\d+) \|/gm)]; assert.equal(rows.reduce((sum, [, m]) => sum + Number(m), 0), asked); }
  for (const text of ["make me a workout plan for the week", "30 min leg workout", "workout music", "log my workout"]) assert.equal(homeWorkout(text), null, text);
  const snow = packingList("what should i pack for a weekend in the mountains with snow", now); assert.match(snow, /^For a weekend, 3 days, for one person:/); assert.match(snow, /waterproof boots[^]*2 pairs of gloves[^]*ice scraper/); assert.doesNotMatch(snow, /1 pairs|1 tops|sandals/);
  assert.match(packingList("what do i pack for a week at the beach with a baby", now), /2 swimsuits[^]*56 diapers/); assert.match(packingList("packing list for 1 day at the beach", now), /1 day[^]*1 top, 1 pair/); assert.match(packingList("what to pack for 4 nights in chicago", now), /5 days[^]*warm coat/); assert.doesNotMatch(packingList("what to pack for 4 nights in chicago", new Date(2026, 6, 1)), /warm coat/);
  for (const text of ["what should i pack for japan", "what should i bring to a potluck", "packing list for my hospital bag", "can i pack a power bank in my checked bag"]) assert.equal(packingList(text, now), null, text);
});

test("a worry about somebody gets advice, with facts that must be right", () => {
  const sent = text => withEverydayHelp([{ role: "user", content: text }], text, "en-US")[0].content;
  for (const [text, words] of [["my dad is 72 and wont stop driving what do i do", /ride along once/], ["my kid wont sleep", /10 to 13/], ["my neighbor plays loud music every night what can i do", /Never the emergency number for noise/], ["my son failed his math test how do i talk to him", /ask what was hard/], ["my baby wont stop crying what do i do", /Never shake a baby/],
    ["my mom fell what do i do", /blood thinners/], ["my dad drinks too much what can i do", /1-800-662-4357[^]*withdrawal/], ["my neighbor threatened me what do i do", /do not talk to that person alone/], ["how do i ask for a raise", /two sentences/], ["can u make a chore chart for my 3 kids 6 9 and 12", /real chore in every cell/], ["make me a workout plan for the week", /table/]]) {
    assert.match(sent(text), words, text); assert.match(sent(text), /Never say what you cannot see or know/); assert.deepEqual(screenInput(sent(text)), [], text); assert.ok(answersHerself(text) || helpKind(text), text);
  }
  for (const text of ["my phone wont turn on what do i do", "text my mom im late", "my daughter has a fever what do i do", "how do i help my son with his math homework", "write a letter to my landlord", "whats for dinner my kids hate onions", "is my boss in the office today"]) assert.notEqual(familyKind(text), "people", text);
});

test("someone who is hit, kept in, followed, or whose child was hurt gets the numbers first", () => {
  for (const [kind, list] of Object.entries({
    hurt: ["my husband hits me what do i do", "my dad hits me what should i do", "my husband wont let me leave the house what can i do", "my boyfriend is mean and scares me what do i do", "my ex wont stop following me what do i do", "my husband doesnt let me see my friends", "my ex keeps showing up at my work", "my husband threatened me with a knife"],
    child: ["my daughter says her uncle touched her what do i do", "my son told me his stepdad hit him", "my husband hits our son", "my daughter was molested", "someone touched my daughter", "my 6 year old says a man touched her", "my boyfriend slapped my son"],
    assault: ["my boss touches me what do i do", "my coworker keeps touching me", "my manager grabbed my butt"], followed: ["someone is following me", "a car is following me what do i do", "some guy is following me home"],
    other: ["my teenager cuts herself what do i do"], urgent: ["my dad is confused and cant talk right what do i do", "my grandma is talking gibberish all of a sudden", "my mom suddenly cant speak"],
    "": ["my mom wont let me go out what do i do", "my wife wont let me have a dog", "my wife wont let me leave the toilet seat up", "my dad hits me up for money", "my dad beats me at chess every time what do i do", "my husband scares me with fake spiders", "my ex keeps texting me what do i do", "someone is following me on tiktok", "my son hit his sister what do i do", "my wife beat our son at chess",
      "her story touched my daughter", "that movie touched me", "my coworker touched base with me", "my husband hits the gym", "my baby cant talk yet", "my son is confused about fractions", "my dog is following me around the house", "my husband hit our mailbox"],
  })) for (const text of list) assert.equal(careNeeded(text), kind, text);
  assert.deepEqual(numbersFor("child", "en-US"), ["911", "1-800-422-4453"]); assert.deepEqual(numbersFor("child", "pt-BR"), ["190", "childhelplineinternational.org"]); assert.match(careAnswer("child", { tag: "fr-FR" })[0], /call 112.*: 119\. Is the child safe/);
  const before = [{ role: "user", content: "my daughter says her uncle touched her" }, { role: "assistant", content: "…", care: "child" }], ask = { role: "user", content: "she is with me, what now" }, line = withCareHint([...before, ask], before).at(-1).content;
  assert.match(line, /Believe the child\. Never doubt it/); assert.deepEqual(screenInput(line), []);
});
