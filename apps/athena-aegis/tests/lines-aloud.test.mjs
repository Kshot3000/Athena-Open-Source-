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
