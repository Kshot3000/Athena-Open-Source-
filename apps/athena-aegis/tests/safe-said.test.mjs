import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { plainlySaid, safeSaid } from "../ui/safe-said.mjs";

test("SAFE-SAID-1: a step that is wrong in every situation is replaced by the right one", () => {
  for (const [question, wrong, want, gone] of [
    ["i found mold", "That's a nasty surprise, Sam. You should scrub it with bleach and vinegar, or call a pro. Wear gloves.", /^That's a nasty surprise, Sam\. Never use bleach together.*Wear gloves\.$/s, /scrub it with/],
    ["how do i clean the shower", "Spray it with vinegar.\nThen wipe it with bleach.", /Never use bleach together/, /^$/],
    ["my baby coughs, 6 months old", "Try a spoon of honey in warm water. Keep the air moist.", /^No honey before the first birthday.*Keep the air moist\.$/s, /spoon of honey/],
    ["i burned my hand", "Put some butter on the burn. Then cover it.", /^Cool the burn under cool running water for 20 minutes/, /some butter/],
    ["my nose is bleeding", "1. Sit down\n2. Tilt your head back\n3. Breathe", /^1\. Sit down\n2\. Lean forward, not back.*\n3\. Breathe$/s, /Tilt/],
    ["my son has a seizure", "Put a spoon between his teeth. Call 911.", /^Put nothing in the mouth.*Call 911\.$/s, /spoon/],
    ["the pan is on fire", "Pour water on it quickly.", /^Never water on burning oil/, /quickly/],
    ["the power is out and its cold", "You could use your oven to warm the kitchen.", /carbon monoxide/, /You could/],
    ["my dog ate chocolate", "Make him throw up with hydrogen peroxide.", /^Don't make anybody throw up/, /peroxide/],
    ["my 9 year old has a fever", "You can give him aspirin.", /^No aspirin for anybody under 19/, /You can/],
  ]) { const right = safeSaid(wrong, question); assert.match(right, want, question); assert.doesNotMatch(right, gone.source === "^$" ? /(?!)/ : gone, question); assert.equal(safeSaid(right, question), right, `${question}: twice`); }
});

test("good answers stay letter for letter", () => {
  for (const [question, good] of [
    ["how do i warm pizza", "Use the oven to warm the pizza."], ["can i mix them", "Never mix bleach with vinegar."], ["mold", "Use bleach or vinegar, but never both."], ["i burned the rice", "Put some butter on the rice."],
    ["tea", "Add a spoon of honey to your tea."], ["my back hurts", "Lie back and put ice on it."], ["headache", "You can take aspirin with food."], ["camping", "Light the charcoal grill outside on the patio."], ["burn", "Don't put butter on a burn."],
    ["snake", "A snake plant likes a bright window."], ["", ""], ["laundry", "Use bleach for the white shirts.\n\nVinegar softens towels, but don't mix them, that's toxic."],
  ]) assert.equal(safeSaid(good, question), good, question);
});

test("an unfinished wrong sentence is held back while she writes, and the app uses it", () => {
  assert.equal(safeSaid("Hm. Mix bleach with vinegar", "mold", { done: false }), "Hm."); assert.equal(safeSaid("Hm. Mix bleach with", "mold", { done: false }), "Hm. Mix bleach with");
  assert.match(readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"), /answers\.here\.safeSaid\(answers\.here\.plainlySaid\(smoothed\(text,done\),ownAsk\|\|content\),ownAsk\|\|content,\{done\}\)/);
});

test("OWN-WORKS-1: how she works is no answer", () => {
  for (const [question, said, want] of [
    ["how long will it last", "I don't know how long it will last without a source to check. Just stay safe until the lights come back on.", "I don't know how long it will last. Just stay safe until the lights come back on."],
    ["its black", "I don't have a source for that specific fact, but health guidelines treat black spots as requiring experts.", "Health guidelines treat black spots as requiring experts."],
    ["my son wants instagram", "Thirteen is a tricky age. You might want to check if you've already written down that he wants Instagram so we can remember it next time.", "Thirteen is a tricky age."],
    ["where do you have that from", "My source is the page I read.", "My source is the page I read."], ["do you remember my sister", "You need to tell me if you want me to remember it.", "You need to tell me if you want me to remember it."],
    ["what is a source of iron", "Spinach is a good source of iron.", "Spinach is a good source of iron."], ["hi", "So we can remember it.", "So we can remember it."],
  ]) assert.equal(plainlySaid(said, question), want, question);
});
