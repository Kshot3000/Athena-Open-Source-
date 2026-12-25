// GREETINGS-1: the few sentences for a card, in seven languages.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { screenInput } from "../ui/aegis-screen.mjs";
import { greeting, withGreetings } from "../ui/greetings.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const sent = text => withGreetings([{ role: "user", content: text }], text).at(-1).content;
test("the sentences of a card, with the person they are for", () => {
  for (const [text, words] of [["translate merry christmas grandma we miss you to spanish", "**¡Feliz Navidad, abuela! ¡Te extrañamos mucho!**"], ["how do you say happy birthday in italian", "**Buon compleanno!**"], ["merry christmas and a happy new year in german", "**Frohe Weihnachten! Frohes neues Jahr!**"], ["translate merry christmas everyone to french", "**Joyeux Noël à tous\u202f!**"], ["can you translate \"i love you mom\" into tagalog please", "**Mahal na mahal kita, Nanay!**"], ["say thank you everyone in polish", "**Dziękuję wszystkim!**"], ["translate thank you so much to portuguese", "**Muito obrigado!**"]]) assert.ok(greeting(text)?.startsWith(words), `${text}: ${greeting(text)}`);
  assert.match(greeting("translate we miss you to spanish"), /te echamos de menos/); assert.match(greeting("translate thank you to portuguese"), /obrigada/);
  assert.equal(parseQuickRequest("translate good morning to Spanish").answer, "**¡Buenos días!**");
});
test("\"n polish\" means the words of the message before", () => {
  const before = "translate merry christmas grandma we miss you to spanish";
  for (const text of ["n polish", "and in polish?", "same in polish please", "what about polish"]) assert.equal(parseQuickRequest(text, new Date(), before)?.answer, "**Wesołych Świąt, babciu! Bardzo za tobą tęsknimy!**", text);
  assert.equal(greeting("in polish", "whats the weather"), null);
});
test("anything else is left to her model, with the right words for the parts that are known", () => {
  for (const text of ["how do you say thank you in japanese", "whats new in german", "translate the letter to spanish", "what is in polish sausage", "happy birthday", "translate where is the bathroom to French", "write merry christmas on a cake"]) { assert.equal(greeting(text), null, text); assert.equal(sent(text), text); }
  const text = "translate merry christmas from the smith family thank you for the gifts to spanish"; assert.equal(greeting(text), null);
  assert.match(sent(text), /In Spanish, "merry christmas" is "Feliz Navidad", "thank you" is "Gracias"/); assert.equal(screenInput(sent(text)).length, 0);
  // "Te extrañamos" is said to one person, so it is never offered for several.
  for (const several of ["translate we love you all to spanish", "translate merry christmas mom and dad we miss you to spanish", "translate merry christmas everyone we miss you to polish"]) { assert.equal(greeting(several), null, several); assert.doesNotMatch(sent(several), /extrañ|queremos|tęskn/); }
});
test("no other request on the everyday list is taken for a greeting", () => {
  const lines = readFileSync(new URL("./everyday/requests.txt", import.meta.url), "utf8").split("\n").filter(line => line.includes(" | ") && !line.startsWith("#") && !/^(?:quick|sayin) \|/.test(line)).map(line => line.split(" | ")[1]);
  assert.deepEqual(lines.filter(line => greeting(line)), []);
});
