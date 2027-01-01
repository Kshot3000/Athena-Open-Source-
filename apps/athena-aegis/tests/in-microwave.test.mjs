import test from "node:test";
import assert from "node:assert/strict";
import { inMicrowave } from "../ui/in-microwave.mjs";

// MICROWAVE-SAFE-1
test("what may go in the microwave, and what may not", () => {
  const all = {
    "^Better not\\. Foil": ["can I put foil in the microwave", "Can you microwave aluminum foil?", "is it safe to put tin foil in the microwave"],
    "^No\\. Metal": ["can you put metal in the microwave", "can I put a fork in the microwave"],
    "^Metal throws": ["why can't you put metal in the microwave", "what happens if you microwave a fork"],
    "^Foam, no": ["can I microwave styrofoam", "is styrofoam microwave safe"],
    "^Only if it says": ["is it safe to microwave plastic", "can I put tupperware in the microwave", "will plastic melt in the microwave"],
    "^Paper towels": ["can I microwave a paper plate", "can I microwave a paper towel"],
    "^No\\. Brown bags": ["can I microwave food in a paper bag"],
    "^Glass and ceramic, yes": ["can I put glass in the microwave", "is this bowl microwave safe"],
    "^Yes, with care": ["can I boil water in the microwave", "can I microwave water"],
    "^Beaten in a mug": ["can I microwave an egg", "can I make eggs in the microwave"],
    "^No\\. Steam": ["can I microwave a hard boiled egg", "can I microwave an egg in the shell"],
    "^Look at the bottom": ["how do I know if a plate is microwave safe"],
    "^\\*\\*Keep out": ["what can't go in the microwave", "what should you never put in the microwave"],
  };
  for (const [start, asks] of Object.entries(all)) for (const ask of asks) assert.match(inMicrowave(ask), new RegExp(start), ask);
});

test("\"can I put foil in it\" belongs to the microwave she was asked about, food and baby milk do not", () => {
  const asks = ["how do microwaves work"];
  assert.match(inMicrowave("can I put foil in it", asks), /^Better not/);
  assert.match(inMicrowave("what about plastic", asks), /^Only if/);
  assert.match(inMicrowave("what about styrofoam?", ["can I microwave plastic"]), /^Foam, no/);
  assert.match(inMicrowave("and foil", ["can I microwave plastic"]), /^Better not/);
  for (const ask of ["and my sister", "what about my sister", "what about dinner", "what about the oven"]) assert.equal(inMicrowave(ask, asks), "", ask);
  for (const ask of ["can I put foil in it", "can I put foil in the air fryer", "can I microwave chicken", "can I microwave breast milk", "my microwave is broken", "how do microwaves work", "how long do I microwave a potato", "write a poem about a fork in the microwave", "can I use plastic"]) assert.equal(inMicrowave(ask), "", ask);
});
