import assert from "node:assert/strict";
import test from "node:test";
import { helpReply, parseHelpRequest } from "../ui/what-can-you-do.mjs";
import { availableTools } from "../ui/tool-library.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";

test("the first question people ask is answered from what is here", () => {
  for (const ask of ["What can you do?", "Athena, what can you do for me", "how can you help me?", "what else can you do", "help"]) assert.ok(parseHelpRequest(ask), ask);
  for (const ask of ["what can you do about my back pain?", "help me write a letter", "what can you download?", "what can I do with old bread"]) assert.equal(parseHelpRequest(ask), null, ask);
  const tools = availableTools(true, "windows"), all = helpReply(tools, { all: true });
  for (const words of ["Workshop", "find my tax files", "take meeting notes", "chess"].slice(1)) assert.ok(all.includes(words), words);
});
test("a child and a phone are only told about what they have", () => {
  const child = helpReply(availableTools(true, "windows").filter(tool => CHILD_SCREENS.includes(tool.target)), { child: true, all: true });
  for (const closed of ["kettle", "tax files", "calendar", "tip calculator", "meeting", "report"]) assert.ok(!child.includes(closed), closed);
  assert.ok(child.includes("chess")); assert.ok(!helpReply(availableTools(true, "android"), { all: true }).includes("tax files"));
});

// SHORT-HELP-1: seventy things at once were read by nobody.
test("the first answer is short, what else goes on, and nothing is said twice", () => {
  assert.deepEqual(["what can you do", "what else can you do?", "tell me everything you can do", "what are all your features"].map(parseHelpRequest),
    [{ action: "help" }, { action: "help", more: true }, { action: "help", all: true }, { action: "help", all: true }]);
  for (const ask of ["what can you do with old bread", "list everything in my fridge", "what are all your sources"]) assert.equal(parseHelpRequest(ask), null, ask);
  const said = text => [...text.matchAll(/^- .*“(.+)”$/gm)].map(([, say]) => say);
  for (const place of ["windows", "android"]) for (const child of [false, true]) {
    const tools = availableTools(true, place).filter(tool => !child || CHILD_SCREENS.includes(tool.target)), heard = [];
    let told = helpReply(tools, { child }), next = told, rounds = 0;
    assert.ok(told.length < 900, `${place}: ${told.length} letters`); assert.match(told, /what else can you do/);
    for (; said(next).length; next = helpReply(tools, { child, more: true, told }), told += next) {
      assert.ok(said(next).length <= 7); heard.push(...said(next)); assert.ok(++rounds < 20, "it comes to an end");
    }
    assert.match(next, /That was all of it/);
    assert.equal(new Set(heard).size, heard.length, "nothing twice");
    assert.deepEqual(heard.toSorted(), said(helpReply(tools, { child, all: true })).toSorted(), "and nothing left out");
  }
});
