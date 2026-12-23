import { test } from "node:test";
import assert from "node:assert/strict";
import { answerName, documentFrom, onlyTheText, thenDocument, titleFrom, wantsDocument } from "../ui/answer-document.mjs";
import { makeFile } from "../ui/studio-files.mjs";
import { parseStudioRequest, workMarkdown } from "../ui/studio-source.mjs";

test("asking for her last answer as a Word document is told from asking for a new one", () => {
  for (const text of ["ok turn that invitation into a word document", "save this as a word doc", "can you put that in a document for me", "make it a word file", "export that as docx please", "Turn the letter into a Word document so I can print it."])
    assert.equal(wantsDocument(text), true, text);
  for (const text of ["make a document about cats", "turn that into a spreadsheet", "put this in my notes", "open the document", "make that document shorter", "how do I turn a pdf into a word document", "turn it into a poem"])
    assert.equal(wantsDocument(text), false, text);
  assert.ok(parseStudioRequest("make a document about cats"));
});
const INVITE = "Here is your invitation:\n\n**You are invited!**\n\nDear friends,\nJoin us at 3 pm.\n\n- Cake\n- Games\n\nWarmly,\n[Your name]\n\nWould you like me to change it?";
test("the words stay as she wrote them, without what was said around them", () => {
  assert.doesNotMatch(onlyTheText(INVITE), /Here is|Would you/);
  const made = documentFrom(INVITE, "Party");
  assert.equal(made.title, "You are invited!");
  assert.deepEqual(made.pieces[0].blocks.map(block => [block.type, block.text]), [["p", "Dear friends,\nJoin us at 3 pm."], ["ul", "Cake"], ["ul", "Games"], ["p", "Warmly,\n[Your name]"]]);
  assert.equal(documentFrom("Dear Sam, thank you.", "Letter to Sam").title, "Letter to Sam");
  const parts = documentFrom("# Trip\n\nIntro.\n\n## Day 1\n\nRome.\n\n## Day 2\n\n| A | B |\n|---|---|\n| 1 | 2 |");
  assert.deepEqual([parts.title, ...parts.pieces.map(piece => piece.heading)], ["Trip", "", "Day 1", "Day 2"]);
  assert.equal(parts.pieces[2].blocks[0].type, "table");
  assert.equal(documentFrom("  "), null);
});
test("the title comes from what was asked for", () => {
  for (const [ask, title] of [["write a letter to Sam about the parcel", "Letter to Sam about the parcel"], ["write my landlord a letter, the heating is broken", "Letter"], ["can you make a birthday invitation for my son, he turns 6", "Birthday invitation for my son"], ["hello", ""]])
    assert.equal(titleFrom(ask), title);
});
test("a part without a heading leaves no empty heading in the file", async () => {
  const work = { kind: "document", subtitle: "", ...documentFrom(INVITE) };
  assert.doesNotMatch(workMarkdown(work), /^##\s*$/m);
  const bytes = await makeFile(work, "docx");
  assert.equal(String.fromCharCode(...bytes.slice(0, 2)), "PK");
});

test("make it shorter and save it as Word: hers first, then the app's", () => {
  for (const [text, first] of [["make it shorter and save it as word", "make it shorter"], ["write a letter to my landlord about the heating and put it in a word document", "write a letter to my landlord about the heating"], ["write a poem about cats, then save it as a word file", "write a poem about cats"]]) assert.equal(thenDocument(text), first, text);
  for (const text of ["turn that into a word document", "save it as word", "write a story about a man who made it and saved it", "make it shorter", ""]) assert.equal(thenDocument(text), "", text);
});
test("a line of hers in front of the letter stays out of the file", () => {
  const letter = "Dear Ms. Smith,\n\nMy son is sick with the flu.\n\nKind regards,\n[your name]";
  assert.equal(onlyTheText(`I have not set any reminder for you.\nHere is the letter:\n\n${letter}`), letter);
  assert.equal(onlyTheText(`Here is the letter:\n${letter}`), letter);
  assert.equal(onlyTheText(letter), letter);
  const list = "I need these things:\n- milk\n- eggs"; assert.equal(onlyTheText(list), list);
});
test("a file is named after the subject, not after the last hurried words", () => {
  const chat = (...texts) => { const messages = [...texts, "The answer."].map((content, i) => ({ role: i % 2 ? "assistant" : "user", content })); return answerName(messages, messages.length - 1); };
  for (const [name, ...texts] of [
    ["Plan dinners for the week", "plan dinners for the week", "How many people, and is there anything you avoid?", "4 people, cheap, we eat anything"],
    ["Plan dinners for the week", "plan dinners for the week. 4 people, cheap, we eat anything"],
    ["Meal plan for the week and a grocery list", "can u make me a meal plan for the week and a grocery list? 4 people, cheap"],
    ["Packing list for Lisbon", "i need a packing list for lisbon!! spring, 2 people", "Here it is.", "make it shorter"],
    ["Quasar", "what is a quasar", "A bright core.", "and a black hole?"],
    ["How to change a tire", "what is a quasar", "A bright core.", "how do i change a tire"],
    ["My car makes a noise when I brake", "plan dinners for the week", "Here.\n\nWould you like a shopping list?", "my car makes a noise when i brake"],
    ["Compare iPhone and samsung", "compare iphone and samsung as a table"],
    ["5 vegetarian dinners for the week", "remind me an hour before", "Done.", "5 vegetarian dinners for the week as a table"],
  ]) assert.equal(chat(...texts), name);
  assert.equal(answerName([], 0), "");
  // What is to be done is not the name of a thing.
  for (const [ask, title] of [["list the planets", ""], ["email my boss", ""], ["make me a to-do list", "To-do list"], ["a wedding speech for my brother", "Wedding speech for my brother"]]) assert.equal(titleFrom(ask), title);
});
