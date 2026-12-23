import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { phoneToolIntent } from "../ui/phone-speed.mjs";
import { firstRunReasoningSettings, loadReasoningSettings, saveReasoningSettings } from "../ui/reasoning.mjs";

test("phone ordinary chat offers no tools", () => {
  for (const text of [
    "Hello Athena, how are you?",
    "Write a poem about the sea.",
    "Explain how rainbows form in simple terms.",
    "Help me plan a software project.",
    "What is 17 times 23?",
    "Draft a professional message to a business partner.",
    "",
  ]) assert.equal(phoneToolIntent(text), false, text);
});

test("phone tool intent still catches weather, pages, files and explicit asks", () => {
  for (const text of [
    "What's the weather in Chicago?",
    "Will it rain tomorrow?",
    "How hot is it in Phoenix today?",
    "Fetch https://example.com/page and summarize it",
    "Check this website for me",
    "Look online for the release notes",
    "What is in my shared folder?",
    "Read the file notes.txt",
    "Search my files for the invoice",
    "Save a note file with today's plan",
    "Use your tools to check that",
  ]) assert.equal(phoneToolIntent(text), true, text);
});

test("a brief follow-up to a tool turn keeps tools, a long new topic does not", () => {
  assert.equal(phoneToolIntent("And tomorrow?", { previousUsedTools: true }), true);
  assert.equal(phoneToolIntent("And tomorrow?"), false);
  assert.equal(phoneToolIntent("x".repeat(200), { previousUsedTools: true }), false);
});

test("phone thinking is off by default, migrated once, then the owner wins", () => {
  const store = () => {
    const data = new Map();
    return { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  };
  assert.deepEqual(firstRunReasoningSettings("phone"), { level: "off" });
  assert.deepEqual(firstRunReasoningSettings("bundled"), { level: "low" });
  // A stored old-default "low" migrates to off exactly once.
  const storage = store();
  saveReasoningSettings({ level: "low" }, storage);
  assert.deepEqual(loadReasoningSettings(storage, "phone"), { level: "off" });
  // After the migration an explicit choice is respected.
  saveReasoningSettings({ level: "high" }, storage);
  assert.deepEqual(loadReasoningSettings(storage, "phone"), { level: "high" });
  // The PC bundled path never migrates.
  const pc = store();
  saveReasoningSettings({ level: "low" }, pc);
  assert.deepEqual(loadReasoningSettings(pc, "bundled"), { level: "low" });
});

test("app wiring: phone gate and motion hold are in app.js, no numbers under the Ask bar", () => {
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.match(app, /phoneToolIntent\(content,\{previousUsedTools\}\)/);
  assert.match(app, /platform==="android"\?"phone":"bundled"/);
  assert.doesNotMatch(app, /answer\.timings|Last turn:/);
  assert.match(app, /platform==="android"&&state\.busy/);
});

test("spoken current information requests enable tools", () => {
  for (const question of ["Who won last night?", "What's the latest on Midnight?", "Who is currently leading?", "Look up Apollo 11", "Google Apollo 11", "What computers are on sale at Target?", "What restaurant is this?", "What happened today?"])
    assert.equal(phoneToolIntent(question), true, question);
});
