import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { BUILTIN_SKILLS, importSkill, normalizeSkill, parseSkillRequest, readCustomSkills, skillForModel } from "../ui/skill-library.mjs";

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

test("a skill is asked for and put away in plain words", () => {
  const mine = [...BUILTIN_SKILLS, { id: "custom-1", name: "Standup notes", instructions: "Extract blockers." }];
  const use = text => { const found = parseSkillRequest(text, mine); return found?.do === "use" ? found.skill.name : found?.do ?? null; };
  assert.equal(use("Use the decision brief skill"), "Decision brief");
  assert.equal(use("Athena, please turn on my standup notes skill for this chat."), "Standup notes");
  assert.equal(use("switch to the editorial skill"), "Editorial pass");
  for (const text of ["Stop using the skill", "turn off that skill", "stop the decision brief skill please"]) assert.equal(use(text), "stop", text);
  // Ordinary sentences about skills are hers to answer.
  for (const text of ["What skill should I learn next?", "Use the juggling skill", "How do I improve my cooking skill?", "Stop using the juggling skill", "Which skills help in a job interview?"]) assert.equal(use(text), null, text);
});

test("a skill goes to the model with its name and in full", () => {
  const plan = BUILTIN_SKILLS.find(({ id }) => id === "plan");
  assert.ok(skillForModel(plan).includes(plan.name) && skillForModel(plan).endsWith(plan.instructions));
  for (const { line } of BUILTIN_SKILLS) assert.ok(line.length > 20 && line.length < 60 && !line.endsWith("."), line);
});

test("a skill on in a chat reaches the model, is named under the answer and is screened first", async () => {
  const app = await readFile(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.match(app, /if\(screenInput\(instructions\)\.length\)return "Aegis did not take this skill/);
  assert.match(app, /way=skill\?skillForModel\(skill\):""/);
  assert.match(app, /if\(way\)forModel=way\+/);
  assert.match(app, /\.\.\.\(skill\?\{skill:skill\.name\}:\{\}\)/);
});
