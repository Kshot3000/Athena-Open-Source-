// PLANNED-3D-1: what stands beside an entry of the Calendar and a reminder.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dressAnswer, paidThing, plannedThings, thingFor, toldThing } from "../ui/planned-things.mjs";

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
    "Book a flight": "toys/airplane", "Book a table": "plan/plate", "Return the library books": "signs/books", "Wash the car": "plan/car", "Do the laundry": "plan/wash", "Clean the garage": "plan/broom", "Pack for Rome": "plan/suitcase", "Pack lunch": "plan/plate",
    "Pick up the rings": "plan/rings", "Soccer practice": "now/soccer", "Interview at Acme": "plan/case", "Dr. Lee": "plan/care" })) assert.equal(thing(words), name, words);
});
test("the other languages of the app, with their accents", () => {
  for (const [words, name] of Object.entries({ "Zahnarzt": "plan/tooth", "Müll rausbringen": "link/bin", "Mama anrufen": "shelves/remind-call", "Médecin": "plan/care", "Payer le loyer": "shelves/bill-open", "Cumpleaños de Ana": "plan/cake", "Llamar a mamá": "shelves/remind-call", "Cena con Luca": "plan/plate", "Reunião": "plan/case", "Aniversário da Ana": "plan/cake" })) assert.equal(thing(words), name, words);
});
test("nothing stands beside a sad day, a matter of faith, or what no line knows", () => {
  for (const words of ["Dad's funeral", "Lunch after the funeral", "Chemo", "Court hearing", "Sunday mass", "Church picnic lunch", "Beerdigung Opa", "Knee pain check", "Run the report", "Spring break", "Sam leaves for camp", "Buy a frying pan", "Panel discussion", "Thesis", "", null]) assert.equal(thingFor(words), "", String(words));
});

test("a bill shows what it is for, in six languages, and an unknown name is an envelope", () => {
  const paid = words => paidThing(words).replace(/^\.\/assets\/|\.webp$/g, "");
  const WANT = { Rent: "toys/house", Electricity: "house/power", Water: "plan/tap", Internet: "plan/router", Phone: "near/phone", "Car insurance": "plan/car", "Home insurance": "now/shield", "Pet insurance": "toys/dog", "Health insurance": "now/heart", Netflix: "house/tvon", Spotify: "music/phones",
    "Xbox Game Pass": "plan/pad", iCloud: "weather/cloud", Gas: "plan/flame", "Gas station": "plan/flame", Gym: "track/exercise", Trash: "link/bin", "Credit card": "plan/card", "Student loan": "plan/cap", "Property tax": "toys/house", Taxes: "track/money", Dentist: "plan/tooth", "House cleaning": "plan/broom",
    Miete: "toys/house", Strom: "house/power", Autoversicherung: "plan/car", Hausratversicherung: "now/shield", Handyvertrag: "near/phone", Luz: "house/power", Alquiler: "toys/house", Loyer: "toys/house", "Électricité": "house/power", Affitto: "toys/house", Aluguel: "toys/house",
    Mom: "shelves/bill-open", "Jim's share": "shelves/bill-open", "Funeral fund": "shelves/bill-open", "": "shelves/bill-open" };
  for (const [words, want] of Object.entries(WANT)) assert.equal(paid(words), want, words);
  // In the calendar the same words are about the day, not the money.
  assert.equal(thing("Drink water"), "track/water");
});

test("a note in her memory shows what it is about, a sad one is a plain sheet", () => {
  const told = words => toldThing(words).replace(/^\.\/assets\/|\.webp$/g, "");
  const WANT = { "My name is Sam": "shelves/memory-name", "I prefer short answers": "shelves/memory-answers", "The wifi password is olive42": "plan/router", "The gate code is 4411": "shelves/lock-shield", "My dog is called Biscuit and he eats at 7": "toys/dog", "Dad's birthday is October 9": "plan/cake",
    "I am allergic to peanuts": "track/medicine", "The drill is in the garage": "shelves/memory-place", "My favorite color is green": "toys/shape_heart", "My sister lives in Denver": "signs/family", "Anna moved to Oslo": "toys/house", "Ich heiße Anna": "shelves/memory-name", "Mi hermana vive en Madrid": "signs/family",
    "My dad died in May": "near/paper", "I go to church on Sunday": "near/paper", "Blue is 12": "near/paper" };
  for (const [words, want] of Object.entries(WANT)) assert.equal(told(words), want, words);
});

test("somebody of the family comes last, and never beside a sad line", () => {
  assert.equal(thingFor("Grandma visits"), "./assets/signs/family.webp"); assert.equal(thingFor("Dad's birthday"), "./assets/plan/cake.webp");
  for (const words of ["Grandma's funeral", "Mom died a year ago", "Dad passed away"]) assert.equal(thingFor(words), "", words);
});
test("her answer about the owner's day shows what each line is about, other answers stay plain", () => {
  const list = lines => ({ dataset: {}, children: lines.map(textContent => ({ textContent, dataset: {}, style: { setProperty(name, value) { this[name] = value; } } })) });
  const dress = (source, lines) => { const ul = list(lines); dressAnswer({ querySelectorAll: () => [ul] }, source); return [ul.dataset.things, ...ul.children.map(item => item.style["--thing"]?.match(/assets\/(.+)\.webp/)[1] ?? "")]; };
  assert.deepEqual(dress("calendar", ["3 pm to 4 pm: Dentist", "all day: Blue"]), ["true", "plan/tooth", ""]);
  assert.deepEqual(dress("calendar", ["Today: until 3 pm and after 4 pm"]), [undefined, ""], "nothing known: the list stays as it is");
  assert.deepEqual(dress("bills", ["Rent: $1,200.00"]).slice(0, 1), ["true"]);
  assert.deepEqual(dress("list", ["milk", "apples"]), ["true", "shelves/dairy", "shelves/produce"]);
  assert.deepEqual(dress("now", ["Dentist"]), [undefined, ""]); assert.deepEqual(dress(undefined, ["Dentist"]), [undefined, ""]);
});
