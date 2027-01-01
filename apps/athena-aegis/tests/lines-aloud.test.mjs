// LINES-ALOUD-1: a poem is said line by line, and a letter's last line ends before the next words begin.
import test from "node:test";
import assert from "node:assert/strict";
import { speechText } from "../ui/voice.mjs";
const said = text => speechText(text).text;
test("the lines of a poem get a pause, a stanza an end", () => {
  assert.equal(said("Roses are red\nViolets are blue\nSugar is sweet\nAnd so are you"), "Roses are red, Violets are blue, Sugar is sweet, And so are you");
  assert.equal(said("The moon is up\nThe lake is still\n\nA boat goes by."), "The moon is up, The lake is still. A boat goes by.");
  assert.equal(said("La luna sale\nsobre el lago\ny nadie duerme"), "La luna sale, sobre el lago, y nadie duerme");
});
test("a letter and a lead-in end where they end, everything else stays as it was", () => {
  assert.equal(said("Dear Tom,\n\nplease turn it down\n\nKind regards,\nSam\n\nShall I change it?"), "Dear Tom, please turn it down. Kind regards, Sam. Shall I change it?");
  assert.equal(said("She said \"good night.\"\n\nThen she left"), "She said \"good night.\" Then she left");
  assert.equal(said("This is a long sentence that wraps\nover two lines because of the writer."), "This is a long sentence that wraps over two lines because of the writer.");
  assert.equal(said("Hello"), "Hello", "what is still being written gets no end");
});

// STEPS-ALOUD-1
test("steps are counted the way somebody explains them", () => {
  assert.equal(speechText("Like this:\n1. Boil the water.\n2. Stir in the coffee\n3. Wait").text, "Like this: First, Boil the water. Second, Stir in the coffee. Third, Wait.");
  assert.equal(speechText("1. First, preheat the oven.\n2. Then mix it.\n3. Step 3: bake").text, "First, preheat the oven. Then mix it. Step 3: bake.");
  assert.equal(speechText("4. Pour it").text, "Fourth, Pour it."); assert.equal(speechText("11. Serve it").text, "11. Serve it.");
  assert.equal(speechText("- Milk\n- Eggs").text, "Milk. Eggs.");
  // An answer in German keeps its figures: her German voice says them.
  assert.match(speechText("1. Das Wasser ist heiß und der Kaffee ist fertig.\n2. Gieß es auf.").text, /^1\. Das Wasser/);
});
test("a bold line of its own ends there, with its text right under it", () => {
  assert.equal(speechText("**Notes**\nToo thick: a splash of broth.").text, "Notes. Too thick: a splash of broth.");
  assert.equal(speechText("Use **cold water**\nand stir.").text, "Use cold water and stir.");
});
