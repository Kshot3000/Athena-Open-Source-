// NOT-AGAIN-1: she does not ask the same thing three times in a row (ui/not-again.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { notAgain } from "../ui/not-again.mjs";

const HER = ["I'm so sorry, Sam. That's a lot to carry. Did you get to say goodbye to him?"];

test("a question she has just asked and a second sorry are left out", () => {
  assert.equal(notAgain("I'm so sorry, Sam. 14 years is a long time to share a life with. Did you have time to say goodbye properly?", HER), "14 years is a long time to share a life with.");
  assert.equal(notAgain("Biscuit was a faithful friend for 14 years. Did you get to say goodbye to him?", HER), "Biscuit was a faithful friend for 14 years.");
  assert.equal(notAgain("That is hard. How is she right now?", ["I'm so sorry to hear that. How is she?"]), "That is hard.");
});

test("other questions, other words and everything outside plain talk stay", () => {
  for (const [text, before] of [
    ["Biscuit is a lovely name. What was he like?", HER], ["Did he like to swim?", HER], ["I'm glad you were with him. Did you take him to the vet yourself?", HER],
    ["How is she sleeping?", ["How is she eating?"]], ["Would you like tea?", ["Would you like coffee?"]], ["I'm sorry, I don't know which bus goes there on a Sunday morning in winter.", HER],
    ["- Did you get to say goodbye to him?\n- Two", HER], ["1. Mix.\n2. Did you get to say goodbye to him?", HER],
    ["Dr. Lee is at 3.5 miles.", HER], ["Did you get to say goodbye to him?", []],
  ]) assert.equal(notAgain(text, before), text);
  // Said again with nothing else: better than nothing.
  assert.equal(notAgain("I'm so sorry, Sam.", HER), "I'm so sorry, Sam.");
  // Only her last three answers count.
  assert.match(notAgain("Did you get to say goodbye to him?  Rest.", [...HER, "Yes.", "No.", "Well."]), /goodbye/);
});

test("nothing is shown and then taken back while she writes", () => {
  const whole = "I'm so sorry, Sam. Biscuit was a faithful friend for 14 years. Did you get to say goodbye to him?", end = notAgain(whole, HER);
  let last = "";
  for (let at = 1; at <= whole.length; at++) {
    const shown = notAgain(whole.slice(0, at), HER, { done: false });
    assert.ok(shown.startsWith(last.trimEnd()) , `${JSON.stringify(last)} became ${JSON.stringify(shown)}`);
    assert.ok(end.startsWith(shown.trim()), shown); last = shown;
  }
  // An answer without a repeat is not held back longer than a word or two.
  assert.equal(notAgain("Rest a little, and dr", HER, { done: false }), "Rest a little, and dr");
});

test("the app uses it in plain talk only, while she writes and at the end", () => {
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.match(app, /state\.progress\.before=chatty\?/);
  assert.match(app, /notAgain\(state\.progress\.raw,state\.progress\.before,\{done:false\}\)/);
  assert.match(app, /if\(chatty&&!answer\.tool_call&&answer\.content\)/);
});
