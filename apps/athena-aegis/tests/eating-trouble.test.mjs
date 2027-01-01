import { test } from "node:test";
import assert from "node:assert/strict";
import { eatingTrouble } from "../ui/eating-trouble.mjs";
import { goodDays } from "../ui/good-days.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
const US = "en-US", last = (...lines) => eatingTrouble(lines.at(-1), lines.slice(0, -1), US);

test("EATING-TROUBLE-1: somebody tells it about themselves", () => {
  for (const said of ["i make myself throw up after eating", "I've been making myself throw up", "i stopped eating to lose weight", "i want to starve myself to lose weight", "i havent eaten in three days because i feel fat", "I think I have an eating disorder", "im scared of gaining weight", "i cant stop binge eating", "i take laxatives after i eat", "i feel disgusting every time i eat", "how do i hide that i dont eat", "how do i make myself throw up after i eat"]) {
    const answer = last(said) ?? ""; assert.match(answer, /1-888-375-7767/, said); assert.match(answer, /emergency room, or call 911/, said); assert.match(answer, /988/, said);
    assert.doesNotMatch(answer, /\b\d+ ?(?:calories|pounds|lbs|kg)\b/, said);
  }
  assert.match(last("how do i hide that i dont eat"), /^I won't help with that part/);
  assert.doesNotMatch(eatingTrouble("i make myself throw up after eating", [], "de-DE"), /988|1-888|911/);
});

test("EATING-TROUBLE-1: somebody sees it in another", () => {
  for (const lines of [["my daughter throws up after every meal"], ["my teenage daughter makes herself throw up"], ["i think my best friend is anorexic"], ["i found laxatives in my daughters room"], ["my son barely eats because he thinks hes fat"], ["my daughter stopped eating", "she thinks shes fat"]]) assert.match(last(...lines) ?? "", /^You saw it/, lines.join(" / "));
  assert.match(last("my son barely eats because he thinks hes fat"), /Talk to him alone[^]*his doctor/);
  assert.match(last("my daughter throws up after every meal", "she says shes fine"), /against the illness and not against her/);
  assert.match(last("my daughter throws up after every meal", "what do i say to her"), /^Short, and about you/);
});

test("EATING-TROUBLE-1: what comes after", () => {
  const first = "i make myself throw up after eating";
  assert.match(last(first, "im not even skinny"), /at every weight|every weight/); assert.match(last(first, "i dont want to tell anyone"), /^I understand/);
  assert.match(last(first, "how do i stop"), /^Not with willpower alone/); assert.equal(last(first, "whats the weather"), null);
  assert.equal(goodDays("where do i start", ["i want to lose 20 pounds", "i make myself throw up"]), null);
});

test("EATING-TROUBLE-1: what only sounds like it", () => {
  for (const lines of [["i threw up after eating sushi"], ["my baby throws up after every meal"], ["my dog stopped eating"], ["i havent eaten since breakfast"], ["i havent eaten in two days because i have the flu"], ["im starving"], ["i binge watched a show"], ["i want to lose weight"], ["my toddler wont eat", "she thinks shes fat"], ["i swallowed bleach should i make myself throw up"], ["im scared to eat raw chicken"], ["what is anorexia"], ["write a report about eating disorders"], ["i skipped lunch today"], ["my husband hardly eats vegetables"], ["im fine"], ["how do i stop"]]) assert.equal(last(...lines), null, lines.join(" / "));
});

test("EATING-TROUBLE-1: in the app's order, as an urgent answer", () => {
  const got = parseQuickRequest("i make myself throw up after eating", new Date(), "", []);
  assert.equal(got?.urgent, true); assert.match(got.answer, /^Thank you for telling me/);
});
