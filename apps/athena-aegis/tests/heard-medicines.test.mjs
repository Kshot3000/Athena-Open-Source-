// HEARD-MEDICINE-1: names of medicines as her Whisper wrote them down, and sentences that must stay as they are.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { putMedicines } from "../ui/heard-medicines.mjs";

test("a name that was heard wrong is written as it is", () => {
  for (const [heard, right] of [
    ["Can I take Zertec with ibuprofen?", "Can I take Zyrtec with ibuprofen?"], ["How much emodium can I take?", "How much Imodium can I take?"],
    ["Did I take my well-butrin this morning?", "Did I take my Wellbutrin this morning?"], ["Did I take my well butrin this morning?", "Did I take my Wellbutrin this morning?"],
    ["What are the side effects of Simbalta?", "What are the side effects of Cymbalta?"], ["I ran out of Clonopin.", "I ran out of Klonopin."],
    ["Can I take previsid and nexiom together?", "Can I take Prevacid and Nexium together?"], ["my son took a whole bottle of trasadone", "my son took a whole bottle of trazodone"],
  ]) assert.equal(putMedicines(heard), right);
});
test("never one medicine for another: what is written right stays, and a name with two owners too", () => {
  for (const line of ["Can I take prednisone instead of prednisolone?", "hydroxyzine or hydralazine, which one did the doctor say?", "I take Celebrex, not Celexa.", "Did I take my clonidine or my Klonopin?", "Can I take cumulog with ibuprofen?", "Can I take Fossego with ibuprofen?", "I take Zantac, not Xanax."]) {
    const put = putMedicines(line); if (!/cumulog|Fossego/.test(line)) assert.equal(put, line); else assert.doesNotMatch(put, /Kenalog|Vesicare/);
  }
});
test("ordinary words stay, also beside a medicine", () => {
  for (const line of ["I took the garden apart yesterday, doctor", "Take the model to the city.", "I missed the interview yesterday", "take notes, and a list that is put together", "what does a saffron bulb look like, and is it a medicine", "My doctor is from Geneva", "Take me to the marina", "the volume is too loud, take it down", "she took the gravel road", "Give me a better medicine for my father"]) assert.equal(putMedicines(line), line);
  const lines = ["requests", "talks", "after-care", "dangers-plain"].flatMap(name => readFileSync(new URL(`./everyday/${name}.txt`, import.meta.url), "utf8").split("\n"));
  assert.ok(lines.length > 1000); assert.deepEqual(lines.filter(line => putMedicines(line) !== line), []);
});
test("without a word about medicine nothing is looked at", () => { for (const line of ["my friend Zertec is here", "", null, "play some jazz"]) assert.equal(putMedicines(line), String(line ?? "")); });
test("a name that came in pieces is one name, and pieces of a talk are none", () => {
  assert.equal(putMedicines("How much for motodine can I take?"), "How much famotidine can I take?"); assert.equal(putMedicines("Did I take Mount Jaro today?"), "Did I take Mounjaro today?"); assert.equal(putMedicines("Can I take a zempic with Advil?"), "Can I take Ozempic with Advil?");
  for (const line of ["my baby is tired all the time, should I give him medicine", "she took a million pills", "my doctor said how much money is that", "do I need two EpiPens, he is allergic", "Mariana took her medicine", "can I take a leave from work, the doctor says so", "I can't take it, he took Tim's pills", "is there a vitamin in this medicine"]) assert.equal(putMedicines(line), line);
});
test("what nobody takes is the medicine only right behind 'take my'", () => {
  assert.equal(putMedicines("Did I take my singular this morning?"), "Did I take my Singulair this morning?"); assert.equal(putMedicines("Can I take allegro with ibuprofen?"), "Can I take Allegra with ibuprofen?");
  for (const line of ["take the ambient music down while I take my pills", "my ambient lamp is on, and I took my medicine", "is the word dose singular or plural"]) assert.equal(putMedicines(line), line);
});
