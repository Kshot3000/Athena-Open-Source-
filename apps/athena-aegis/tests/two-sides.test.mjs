import assert from "node:assert/strict";
import test from "node:test";
import { keyOf, sideOf } from "../ui/two-sides.mjs";

test("TWO-SIDES-1: a heading that names a side is known, in six languages", () => {
  for (const [side, heads] of Object.entries({ plus: ["Pros", "Pros:", "Advantages of renting", "The good", "Vorteile:", "Ventajas", "Avantages", "Vantaggi", "Vantagens"], minus: ["Cons:", "Disadvantages", "Drawbacks of buying", "Nachteile", "Desventajas", "Inconvénients", "Svantaggi", "Desvantagens"],
    tick: ["Do", "Dos", "What to do", "What helps", "Do this"], cross: ["Don't", "Don’ts", "What not to do", "What to avoid", "Avoid", "Mistakes to avoid"], care: ["Red flags", "Warning signs to watch for", "Risks", "Common risks"] })) for (const head of heads) assert.equal(sideOf(head), side, head);
});

test("other headings keep their star", () => {
  for (const head of ["", "Ingredients", "Steps", "Do you like it?", "Doctors nearby", "Consider this", "Professional tips", "Process", "Contact", "Goodbye", "Don't worry about the rest", "Avoiding traffic in the city", "Dove to go", "Risky places", "What to do in Chicago on a rainy day with two small kids and a dog"]) assert.equal(sideOf(head), "", head);
});

test("KEY-LINE-1: what an answer comes down to, a tip and a caution are known by their first words", () => {
  for (const [key, lines] of Object.entries({ short: ["In short: it works.", "Key takeaway: rest.", "The bottom line: buy.", "TL;DR: no.", "Answer: 5/6", "The result: 12.", "Fazit: gut.", "En resumen: sí.", "In breve: no."], tip: ["Tip: wear shoes.", "Pro tip: salt the water.", "Good to know: it is free.", "Astuce : du sel."], care: ["Important: call first.", "Warning: hot.", "Achtung: heiß.", "Importante: agua."] })) for (const line of lines) assert.equal(keyOf(line), key, line);
  for (const line of ["", "In short, it works.", "Tip:", "Tipping: 20 percent is common.", "The point is: go.", "Importantly, it is late.", "Summary of the book", `Tip: ${"long ".repeat(100)}`]) assert.equal(keyOf(line), "", line);
});
