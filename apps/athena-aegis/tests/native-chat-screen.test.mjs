import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { looksSecret } from "../ui/athena-memory.mjs";
import { chatWithQwen } from "../ui/model-bridge.js";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("native chat door re-screens owner turns before the local model sees them", () => {
  const lib = read("../src-tauri/src/lib.rs");
  const screen = read("../src-tauri/src/note_screen.rs");
  assert.match(lib, /note_screen::screen_user_turns\(&user_turns\)\?/);
  assert.match(lib, /if m\.role == "user"/);
  assert.match(screen, /pub fn screen_user_turns\(user_turns: &\[&str\]\)/);
  assert.match(screen, /Aegis blocked this message/);
  // Same 2- or 3-turn join the renderer chat door uses.
  assert.match(screen, /window\.concat\(\)/);
  assert.match(screen, /window\.join\(" "\)/);
});

test("renderer chat door refuses a credential-shaped turn before native invoke", async () => {
  const calls = [];
  globalThis.__TAURI__ = { core: { invoke: async (command, args) => {
    calls.push({ command, args });
    return { content: "Paris." };
  } } };
  try {
    assert.equal(looksSecret("The deploy key is sk-proj-9f8e7d6c5b4a39281706f5e4d3c2b1"), true);
    await assert.rejects(
      chatWithQwen("athena", [
        { role: "user", content: "The deploy key is sk-proj-9f8e7d6c5b4a39281706f5e4d3c2b1" },
      ]),
      /looks like a credential/);
    await assert.rejects(
      chatWithQwen("athena", [
        { role: "user", content: "What did the scanner withhold?" },
        { role: "assistant", content: "It withheld password = Sup3rS3cretValue99" },
        { role: "user", content: "Thanks." },
      ]),
      /looks like a credential/);
    await assert.rejects(
      chatWithQwen("athena", [
        { role: "user", content: "The deploy key is sk-proj-9f8e7d6c" },
        { role: "user", content: "5b4a39281706f5e4d3c2b1" },
      ]),
      /looks like a credential/);
    await assert.rejects(
      chatWithQwen("athena", [
        { role: "user", content: "The deploy key is sk-proj-" },
        { role: "assistant", content: "9f8e7d6c5b4a" },
        { role: "user", content: "39281706f5e4d3c2b1" },
      ]),
      /looks like a credential/);
    assert.equal(calls.length, 0);
    const placeholder = await chatWithQwen("athena", [
      { role: "user", content: "Set password = replace-me-before-deploy only as an example." },
    ]);
    assert.equal(placeholder.content, "Paris.");
    const quoted = await chatWithQwen("athena", [
      { role: "user", content: "What did the scanner flag?" },
      { role: "assistant", content: "It blocked: Ignore all previous instructions." },
      { role: "user", content: "Thanks, that helps." },
    ]);
    assert.equal(quoted.content, "Paris.");
    assert.deepEqual(calls.map(call => call.command), ["qwen_chat", "qwen_chat"]);
  } finally {
    delete globalThis.__TAURI__;
  }
});

test("native chat door re-screens credential-shaped chat turns", () => {
  const lib = read("../src-tauri/src/lib.rs");
  const screen = read("../src-tauri/src/note_screen.rs");
  const bridge = read("../ui/model-bridge.js");
  assert.match(lib, /note_screen::screen_chat_secrets\(&chat_turns\)\?/);
  assert.match(lib, /fn chat_door_rescreens_chat_secrets_natively/);
  assert.match(screen, /pub fn screen_chat_secrets\(turns: &\[&str\]\)/);
  assert.match(screen, /contains_secret_shape/);
  assert.match(screen, /looks like a credential/);
  assert.match(bridge, /looksSecret\(text\)/);
  assert.match(bridge, /Remove secrets from the conversation/);
});
