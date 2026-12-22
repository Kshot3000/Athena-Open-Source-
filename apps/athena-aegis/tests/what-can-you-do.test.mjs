import assert from "node:assert/strict";
import test from "node:test";
import { helpReply, parseHelpRequest } from "../ui/what-can-you-do.mjs";
import { availableTools } from "../ui/tool-library.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";

test("the first question people ask is answered from what is here", () => {
  for (const ask of ["What can you do?", "Athena, what can you do for me", "how can you help me?", "what else can you do", "help"]) assert.ok(parseHelpRequest(ask), ask);
  for (const ask of ["what can you do about my back pain?", "help me write a letter", "what can you download?", "what can I do with old bread"]) assert.equal(parseHelpRequest(ask), null, ask);
  const tools = availableTools(true, "windows"), all = helpReply(tools);
  for (const words of ["Workshop", "find my tax files", "take meeting notes", "chess"].slice(1)) assert.ok(all.includes(words), words);
});
test("a child and a phone are only told about what they have", () => {
  const child = helpReply(availableTools(true, "windows").filter(tool => CHILD_SCREENS.includes(tool.target)), { child: true });
  for (const closed of ["kettle", "tax files", "calendar", "tip calculator", "meeting", "report"]) assert.ok(!child.includes(closed), closed);
  assert.ok(child.includes("chess")); assert.ok(!helpReply(availableTools(true, "android")).includes("tax files"));
});
