import assert from "node:assert/strict";
import test from "node:test";
import { sideOf } from "../ui/two-sides.mjs";

test("TWO-SIDES-1: a heading that names a side is known, in six languages", () => {
  for (const [side, heads] of Object.entries({ plus: ["Pros", "Pros:", "Advantages of renting", "The good", "Vorteile:", "Ventajas", "Avantages", "Vantaggi", "Vantagens"], minus: ["Cons:", "Disadvantages", "Drawbacks of buying", "Nachteile", "Desventajas", "Inconvénients", "Svantaggi", "Desvantagens"],
    tick: ["Do", "Dos", "What to do", "What helps", "Do this"], cross: ["Don't", "Don’ts", "What not to do", "What to avoid", "Avoid", "Mistakes to avoid"], care: ["Red flags", "Warning signs to watch for", "Risks", "Common risks"] })) for (const head of heads) assert.equal(sideOf(head), side, head);
});

test("other headings keep their star", () => {
  for (const head of ["", "Ingredients", "Steps", "Do you like it?", "Doctors nearby", "Consider this", "Professional tips", "Process", "Contact", "Goodbye", "Don't worry about the rest", "Avoiding traffic in the city", "Dove to go", "Risky places", "What to do in Chicago on a rainy day with two small kids and a dog"]) assert.equal(sideOf(head), "", head);
});
