import test from "node:test";
import assert from "node:assert/strict";
import { BUILTIN_SKILLS, importSkill, normalizeSkill, readCustomSkills } from "../ui/skill-library.mjs";

test("built-in skills have distinct identifiers and fit the draft parser", () => {
  assert.equal(new Set(BUILTIN_SKILLS.map(skill => skill.id)).size, BUILTIN_SKILLS.length);
  for (const skill of BUILTIN_SKILLS) assert.deepEqual(normalizeSkill(skill.name, skill.instructions), {
    name: skill.name, instructions: skill.instructions
  });
});

test("the Document analysis skill scopes its citation demand to supplied excerpts", () => {
  // #188 review: the skill reaches the model as a user-turn draft and can
  // be invoked with no excerpt attached; unscoped, its "cite the filename
  // and line numbers for each material claim" re-imposes exactly the
  // invented-citation / evidence-missing refusal #188 scoped away.
  const doc = BUILTIN_SKILLS.find(skill => skill.id === "document");
  assert.ok(doc, "document skill exists");
  assert.match(doc.instructions, /when excerpts were supplied/);
  assert.match(doc.instructions, /never invent a filename or line number/);
  assert.match(doc.instructions, /If no excerpt was supplied, answer from knowledge plainly/);
});

test("Markdown import keeps instructions and extracts the skill name", () => {
  assert.deepEqual(importSkill("\ufeff---\r\nname: 'Brief'\r\ncategory: writing\r\n---\r\nWrite a brief.", "SKILL.md"), {
    name:"Brief", instructions:"Write a brief."
  });
  assert.deepEqual(importSkill("# Meeting review\nReview the notes.", "other.md"), {
    name:"Meeting review", instructions:"# Meeting review\nReview the notes."
  });
  assert.throws(() => normalizeSkill("Huge", "漢".repeat(2001)), /UTF-8 bytes/);
});

test("stored skills preserve valid entries when another item is malformed", () => {
  const item = {id:"custom-meeting",name:"Meeting",instructions:"Organize the notes."};
  assert.deepEqual(readCustomSkills(JSON.stringify([null, {id:"custom-bad"}, item])), [item]);
  assert.deepEqual(readCustomSkills("!corrupt"), []);
});
