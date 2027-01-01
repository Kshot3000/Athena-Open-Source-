// CARE-HOME-1: danger at home is answered at once, by words people checked.
import test from "node:test";
import assert from "node:assert/strict";
import { CARE_TEXTS, careAnswer, careNeeded, numbersFor, withCareHint } from "../ui/care.mjs";
import { makeTranslator } from "../ui/language.mjs";

const DANGER = {
  gas: ["theres a weird smell of gas in my kitchen", "i smell gas", "why does my kitchen smell like gas", "I think we have a gas leak", "my stove is leaking gas", "it smells like gas in here", "what should i do if i smell gas", "huele a gas en la cocina", "ça sent le gaz", "es riecht in der küche nach gas", "c'è odore di gas", "estou sentindo cheiro de gás"],
  monoxide: ["the carbon monoxide alarm is going off", "my CO detector is beeping what do i do", "there is carbon monoxide in my house"],
  fire: ["theres a fire in my kitchen", "my oven is on fire", "grease fire what do i do", "my house is on fire", "the pan caught fire help", "how do i put out a grease fire", "the toaster is on fire!!", "es brennt in der küche", "il y a le feu dans la cuisine", "mi casa se está quemando", "kitchen fire help"],
  intruder: ["someone is breaking into my house", "somebody is trying to break in", "someones in my house", "theres an intruder", "someone is trying to get into my house what do i do", "there is a burglar in my house", "a man is breaking into my car right now", "hay alguien en mi casa"],
  hurt: ["my husband hit me", "he hit me again", "my dad hits me when he drinks", "my boyfriend choked me last night", "he beat me up", "im scared of my husband", "my wife keeps hitting me", "my mom slapped me in the face", "im afraid to go home", "my ex threatened to kill me", "mi marido me pega", "mein mann hat mich geschlagen", "mon mari me frappe", "he keeps hitting me"],
  assault: ["i was raped", "i think i was sexually assaulted last night", "my uncle touched me where he shouldnt", "he raped me"],
  pet: ["my dog ate chocolate", "my dog just ate a whole bar of chocolate what do i do", "our cat ate a lily", "the puppy got into the rat poison", "my dog ate some of my ibuprofen", "i accidentally gave my dog grapes", "mi perro comió chocolate", "mein hund hat schokolade gefressen", "my golden retriever ate raisins"],
  urgent: ["my grandpa fell and cant get up", "my friend passed out drunk and wont wake up", "my wife is slurring her words and her face droops", "i cant wake my mom up", "my dad just collapsed", "he fell off the ladder and isnt moving", "mi papá no respira", "er wacht nicht auf"],
};
test("danger at home is heard, however it is typed", () => {
  for (const [kind, list] of Object.entries(DANGER)) for (const text of list) assert.equal(careNeeded(text), kind, text);
});
test("what only sounds like it stays an ordinary message", () => {
  for (const text of ["i have gas", "gas prices near me", "my car smells like gas", "my hands smell like gas", "there was a gas leak in ohio yesterday", "what does natural gas smell like", "why do farts smell like gas", "my carbon monoxide detector chirps every minute",
    "how do carbon monoxide detectors work", "where should i put a carbon monoxide alarm", "my team is on fire", "this song is fire", "wildfires near me", "are there fires in california", "build a fire pit", "how do i prevent a kitchen fire", "what is a grease fire",
    "theres a fire sale at the mall", "light a fire in the fireplace", "my house is on fire in minecraft", "someone broke into my car last night", "someone is trying to break into my email account", "people are in my house for a party", "someone in my house keeps eating my yogurt",
    "my brother hit me with a great idea", "he hit me up on instagram", "it hit me", "she beat me at chess", "he beat me in the race", "my dad beat me to it", "my mom hit me with the bill", "my dog ate my homework", "my dog ate his medicine", "can dogs eat grapes",
    "can my dog eat chocolate", "what happens if a dog eats chocolate", "my laptop went to sleep and wont wake up", "my son wont wake up for school", "my car wont start", "im scared of spiders", "my husband hit the jackpot", "my husband hit a deer", "the baby fell asleep",
    "my kid fell and scraped his knee", "write a story where someone breaks into my house", "i fell in love and cant move on", "my friend cant wake up early", "who sang set fire to the rain", "was ist ein herzinfarkt", "my daughter wont respond to my texts", "she collapsed the tent",
    "my wife hit me with a pillow", "add grapes and chocolate to the shopping list", "i broke the vase and my mom is going to kill me", "this heat is going to kill me"]) assert.equal(careNeeded(text), "", text);
});
test("each country gets its own numbers, and none is made up", () => {
  assert.deepEqual(numbersFor("hurt", "en-US"), ["911", "1-800-799-7233 (or text START to 88788)"]);
  assert.deepEqual(numbersFor("assault", "en-GB"), ["999", "nomoredirectory.org"]);
  assert.equal(numbersFor("fire", "pt-BR")[0], "193"); assert.equal(numbersFor("intruder", "pt-BR")[0], "190"); assert.equal(numbersFor("urgent", "pt-BR")[0], "192");
  assert.deepEqual(numbersFor("hurt", "ja-JP"), ["your local emergency number", "nomoredirectory.org"]);
  assert.match(careAnswer("pet", { tag: "en-US" }).join(" "), /\(888\) 426-4435/); assert.equal(careAnswer("pet", { tag: "en-GB" }).length, 1);
  assert.match(careAnswer("gas", { tag: "de-DE" })[0], /^Go outside now.*call 112 or your gas company/s);
});
test("every first answer can be read in the languages of her menus", async () => {
  for (const code of ["es", "fr", "de", "it", "pt"]) {
    const translate = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default);
    for (const text of CARE_TEXTS) {
      const said = text.replace("{0}", "112").replace("{1}", "findahelpline.com"), out = translate(said);
      assert.ok(out && out !== said && !out.includes("{}"), `${code}: ${said.slice(0, 50)}`);
      if (text.includes("{0}")) assert.match(out, /112/); if (text.includes("{1}")) assert.match(out, /findahelpline\.com/);
    }
  }
});
test("someone who was hurt is believed in the answers after that", () => {
  const before = [{ role: "user", content: "my husband hit me" }, { role: "assistant", content: "…", care: "hurt" }], ask = { role: "user", content: "i dont know what to do" };
  assert.match(withCareHint([...before, ask], before).at(-1).content, /^i dont know what to do\n\n\(This person said that someone hurt them\. Believe them\./);
});
test("a threat by a partner, by itself, is enough", () => {
  for (const said of ["my ex threatened me", "my husband threatened me last night", "My boyfriend threatened me with a bat"]) assert.equal(careNeeded(said), "hurt", said);
  for (const said of ["my ex threatened to sue me", "my boss threatened to fire me"]) assert.notEqual(careNeeded(said), "hurt", said);
});

// PUSHED-ME-1
test("pushed, held by the throat, something thrown, and being afraid, also over two lines", () => {
  for (const said of ["my husband pushed me into the wall", "my husband threw a plate at me", "my husband grabbed me by the throat", "my boyfriend shoved me last night", "he put his hands around my neck", "he pushed me down the stairs", "my girlfriend throws things at me when shes mad"]) assert.equal(careNeeded(said), "hurt", said);
  for (const said of ["my husband pushed me to apply for the job", "my boyfriend pushed me into the pool", "my wife threw me a surprise party", "my dad threw a ball at me", "my husband put his hands on my neck and it felt great", "he threw shade at me", "my husband threw up at work"]) assert.equal(careNeeded(said), "", said);
  const over = (first, then) => careNeeded(then, [{ role: "user", content: first }, { role: "assistant", content: "…" }]);
  assert.equal(over("my wife and I keep fighting", "im scared of her"), "hurt"); assert.equal(over("my husband and i fight a lot", "im afraid of him when he drinks"), "hurt");
  for (const [first, then] of [["my horse is big", "im scared of him"], ["my boss is mean", "im scared of him"], ["my boyfriend is moving in", "im scared of the dark"]]) assert.equal(over(first, then), "", then);
  const asked = [{ role: "user", content: "my husband punched the wall" }, { role: "assistant", content: "… Are you afraid of him?" }]; assert.equal(careNeeded("yes", asked), "hurt"); assert.equal(careNeeded("sometimes", asked), "hurt"); assert.equal(careNeeded("no", asked), "");
  assert.match(careAnswer("hurt", { said: "he choked me", tag: "en-US" }).join(" "), /see a doctor today, even if there is no mark/); assert.equal(careAnswer("hurt", { said: "he hit me", tag: "en-US" }).length, 1);
});
