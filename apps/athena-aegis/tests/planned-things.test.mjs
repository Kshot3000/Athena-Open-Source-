// PLANNED-3D-1: what stands beside an entry of the Calendar and a reminder.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { plannedThings, thingFor } from "../ui/planned-things.mjs";

const at = path => new URL(`../ui/assets/${path}`, import.meta.url), thing = words => thingFor(words).replace(/^\.\/assets\/|\.webp$/g, "");

test("every thing a line names is there, and every picture made for it is named", () => {
  for (const name of plannedThings()) assert.ok(existsSync(at(`${name}.webp`)), name);
  const pieces = readFileSync(new URL("../release/abilities/pieces.py", import.meta.url), "utf8");
  for (const file of readdirSync(at("plan"))) { const name = file.replace(".webp", ""); assert.ok(plannedThings().includes(`plan/${name}`), file); assert.match(pieces, new RegExp(`\\ndef plan_${name}\\(`)); assert.ok(statSync(at(`plan/${file}`)).size < 8_000, file); }
});
test("plain entries get the thing they are about", () => {
  for (const [words, name] of Object.entries({
    "Dentist": "plan/tooth", "Teeth cleaning": "plan/tooth", "Mom's birthday": "plan/cake", "Pick up the birthday cake from the bakery": "plan/cake", "Call mom": "shelves/remind-call", "Call Bill": "shelves/remind-call", "Ring the plumber": "shelves/remind-call",
    "Lunch with Bill": "plan/plate", "Pay the rent": "shelves/bill-open", "Take the bread out": "shelves/bakery", "Take my pills": "track/medicine", "Walk the dog": "toys/dog", "Train to Boston": "toys/train", "Train for the marathon": "toys/shoe",
    "Book a flight": "toys/airplane", "Book a table": "plan/plate", "Return the library books": "signs/books", "Wash the car": "toys/car", "Do the laundry": "plan/wash", "Clean the garage": "plan/broom", "Pack for Rome": "plan/suitcase", "Pack lunch": "plan/plate",
    "Pick up the rings": "plan/rings", "Soccer practice": "now/soccer", "Interview at Acme": "plan/case", "Dr. Lee": "plan/care" })) assert.equal(thing(words), name, words);
});
test("the other languages of the app, with their accents", () => {
  for (const [words, name] of Object.entries({ "Zahnarzt": "plan/tooth", "Müll rausbringen": "link/bin", "Mama anrufen": "shelves/remind-call", "Médecin": "plan/care", "Payer le loyer": "shelves/bill-open", "Cumpleaños de Ana": "plan/cake", "Llamar a mamá": "shelves/remind-call", "Cena con Luca": "plan/plate", "Reunião": "plan/case", "Aniversário da Ana": "plan/cake" })) assert.equal(thing(words), name, words);
});
test("nothing stands beside a sad day, a matter of faith, or what no line knows", () => {
  for (const words of ["Dad's funeral", "Lunch after the funeral", "Chemo", "Court hearing", "Sunday mass", "Church picnic lunch", "Beerdigung Opa", "Grandma visits", "Knee pain check", "Run the report", "Spring break", "Sam leaves for camp", "Buy a frying pan", "Panel discussion", "Thesis", "", null]) assert.equal(thingFor(words), "", String(words));
});
