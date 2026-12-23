import { test } from "node:test";
import assert from "node:assert/strict";
import { firstHelp, helpsFirst, withFirstHelp } from "../ui/first-help.mjs";
import { screenInput } from "../ui/aegis-screen.mjs";

test("a sick child, no money for the rent and a week of dinners are heard", () => {
  for (const text of ["my kid has 38.9 fever and wont drink, what do i do", "i have a headache", "she threw up twice", "my throat hurts", "i burned my hand on the stove"]) assert.equal(firstHelp(text), "unwell", text);
  for (const text of ["i lost my job and rent is due in 9 days, i have 400 dollars, im really scared", "we cant pay the rent this month", "i got laid off today"]) assert.equal(firstHelp(text), "money", text);
  for (const text of ["need a meal plan for the week for 4 people", "dinners for the week please"]) assert.equal(firstHelp(text), "meals", text);
});
test("a letter, a film or a word is none of these", () => {
  for (const text of ["write a letter to my sons teacher, hes sick with the flu until friday", "what is a fever", "saturday night fever", "how do i get fired up", "spell diarrhea", "what's the weather this week", ""]) assert.equal(firstHelp(text), "", text);
});
test("she answers those at once, with lines Aegis lets through", () => {
  assert.equal(helpsFirst("my kid has a fever"), true); assert.equal(helpsFirst("dinners for the week"), false);
  for (const tag of ["en-US", "en-GB", "de-DE", ""]) for (const text of ["my kid has a fever", "i lost my job and cant pay rent", "meal plan for the week"]) {
    const sent = withFirstHelp([{ role: "user", content: text }], text, tag)[0].content;
    assert.ok(sent.length > text.length + 100, text); assert.deepEqual(screenInput(sent), [], sent);
    if (/rent/.test(text)) assert.equal(/\b211\b/.test(sent), tag === "en-US", tag);
  }
  const chat = [{ role: "user", content: "tell me about owls" }]; assert.equal(withFirstHelp(chat, chat[0].content), chat);
});
