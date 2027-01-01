import test from "node:test";
import assert from "node:assert/strict";
import { petSick } from "../ui/pet-sick.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const pet = (...lines) => petSick(lines.at(-1), lines.slice(0, -1));
const sent = (...lines) => { const earlier = lines.slice(0, -1); return parseQuickRequest(lines.at(-1), new Date(2027, 0, 1, 12), earlier.at(-1) ?? "", earlier, [], earlier)?.answer ?? null; };

test("Who goes now, who goes today, who can be watched at home", () => {
  for (const line of ["my dog is vomiting blood", "my cat threw up and cant stand up", "my puppy has bloody diarrhea", "our dog keeps retching and nothing comes up"]) assert.match(pet(line), /^\*\*Call a vet or an animal emergency hospital now, and go/, line);
  for (const line of ["my dog threw up 5 times today", "my cat keeps throwing up", "my puppy threw up and has diarrhea", "my dog has had diarrhea for 3 days"]) assert.match(pet(line), /^That's too much to just wait and see\. \*\*Call your vet today/, line);
  assert.match(pet("my dog threw up this morning"), /^Poor thing[^]*Leave out the next meal[^]*Call the vet today if/); assert.match(pet("my cat threw up"), /usual food in small portions[^]*too long for a cat/); assert.match(pet("my dog threw up chocolate"), /426-4435/);
  for (const line of ["my dog is vomiting blood", "my dog threw up 5 times today", "my dog threw up"]) assert.doesNotMatch(sent(line), /\b911\b/, line);
});

test("Told over several lines", () => {
  assert.match(sent("my dog threw up 5 times today", "he wont eat"), /^Then it's today, not tomorrow/); assert.match(sent("my dog threw up 5 times today", "he wont eat", "should i wait"), /^No, don't wait[^]*"My dog threw up 5 times today, and he won't eat\."/);
  assert.match(pet("my dog threw up this morning", "theres blood in it"), /^\*\*Call a vet/); assert.match(pet("my dog threw up this morning", "is that bad"), /^Once, and otherwise lively/); assert.match(pet("my dog threw up this morning", "hes acting normal", "what can i give him"), /^Water in small amounts/); assert.match(pet("my cat threw up", "she wont eat"), /^Then it's today/);
});

test("People, a rug, an old story: not this answer", () => {
  for (const lines of [["i threw up", "my dog is staring at me", "what do i do"], ["my dog threw up on my bed how do i clean it"], ["my dog threw up last year"], ["my dog is sick of his food"], ["my son threw up", "he wont eat"], ["my dog wont eat broccoli"], ["my dog is so funny", "should i get another"], ["my dog threw up", "what time is it"], ["what causes vomiting in dogs"]]) assert.equal(pet(...lines), null, lines.join(" / "));
});

test("the age, said by itself, is the age of the animal", () => {
  assert.match(petSick("she's 12", ["my cat threw up"]), /the old dry out quickly/); assert.match(petSick("he's 4", ["my dog is vomiting"]), /a good age for it/); assert.equal(petSick("he's 7", ["my kid is 5"]), null);
});
