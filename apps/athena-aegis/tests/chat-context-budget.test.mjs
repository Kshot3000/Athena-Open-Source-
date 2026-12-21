// GROK-CONTEXT-BUDGET-1: chat history must fit the bundled runtime's
// token window, not just the IPC byte caps. Namespace import so each
// test fails on its own (not at module link) where an export is new.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as bridge from "../ui/model-bridge.js";
import { MAX_OUTPUT_TOKENS } from "../ui/reasoning.mjs";

const libRs = readFileSync(new URL("../src-tauri/src/lib.rs", import.meta.url), "utf8").replaceAll("\r\n", "\n");
const planRs = readFileSync(new URL("../src-tauri/src/context_plan.rs", import.meta.url), "utf8").replaceAll("\r\n", "\n");
const utf8 = new TextEncoder();
// The same conservative estimate the bridge documents, written out
// here so the overflow test does not trust the code under test.
const est = text => Math.ceil(utf8.encode(text).length / 3) + 8;
const CONTEXT = 4096, SYSTEM_RESERVE = 416, CONTINUITY_RESERVE = 384;

// About one full 768-token Qwen reply of English prose (~3,000 chars).
const longAnswer = "The fix is to check the return value before use. ".repeat(60);
function longChat(n) {
  const history = [];
  for (let i = 0; i < n; i++) {
    history.push({ role: "user", content: `Question ${i}: how do I handle errors in this function?` },
                 { role: "assistant", content: longAnswer });
  }
  return history;
}

test("five long answers no longer overflow the 4,096-token runtime window", () => {
  const history = longChat(5);
  const plan = bridge.prepareRecentMessages(history, "And what about retries?");
  const prompt = plan.messages.reduce((sum, m) => sum + est(m.content), 0);
  // main dd45f2e sent all 11 messages (~4,990 estimated tokens).
  assert.ok(prompt + SYSTEM_RESERVE + CONTINUITY_RESERVE + MAX_OUTPUT_TOKENS <= CONTEXT,
    `prompt ~${prompt} tokens + system ${SYSTEM_RESERVE} + output ${MAX_OUTPUT_TOKENS} exceeds ${CONTEXT}`);
  assert.ok(plan.omittedMessages > 0);
  assert.equal(plan.messages.at(-1).content, "And what about retries?");
  assert.equal(plan.messages[0].role, "user");
  // The newest exchanges survive, oldest go first, order is preserved.
  assert.equal(plan.messages.at(-2).content, longAnswer);
  assert.equal(plan.messages.at(-3).content, "Question 4: how do I handle errors in this function?");
  assert.equal(plan.messages.length + plan.omittedMessages, history.length + 1);
  assert.match(bridge.contextNotice(plan), /last \d completed exchange/);
});

test("trimmed history is still whole exchanges, user first, user last", () => {
  for (let n = 0; n <= 8; n++) {
    const plan = bridge.prepareRecentMessages(longChat(n), "next");
    plan.messages.forEach((m, i) => assert.equal(m.role, i % 2 === 0 ? "user" : "assistant"));
    assert.equal(plan.messages.at(-1).role, "user");
  }
});

test("short chats are unchanged: the 32-message cap still binds first", () => {
  const history = Array.from({ length: 20 }, (_, i) => [
    { role: "user", content: `${i} hello` }, { role: "assistant", content: "answer" }]).flat();
  const plan = bridge.prepareRecentMessages(history, "latest");
  assert.equal(plan.messages.length, 31);
  assert.equal(plan.omittedMessages, 10);
});

test("the current message is always sent, never trimmed away", () => {
  const big = "a".repeat(11_000); // under the 12,000-byte cap, over the token budget alone
  const plan = bridge.prepareRecentMessages(longChat(2), big);
  assert.deepEqual(plan.messages, [{ role: "user", content: big }]);
  assert.equal(plan.omittedMessages, 4);
  assert.match(bridge.contextNotice(plan), /only your current message/);
  assert.doesNotThrow(() => bridge.validateRequest("athena", plan.messages));
});

test("budget constants are exported and add up", () => {
  assert.equal(bridge.RUNTIME_CONTEXT_TOKENS, CONTEXT);
  assert.equal(bridge.SYSTEM_PROMPT_RESERVE_TOKENS, SYSTEM_RESERVE);
  assert.equal(bridge.CONTINUITY_RESERVE_TOKENS, CONTINUITY_RESERVE);
  assert.equal(bridge.HISTORY_TOKEN_BUDGET, CONTEXT - MAX_OUTPUT_TOKENS - SYSTEM_RESERVE - CONTINUITY_RESERVE);
  assert.equal(typeof bridge.estimateTokens, "function");
  assert.equal(bridge.estimateTokens("abc"), 1 + 8);
  assert.equal(bridge.estimateTokens("🧠"), 2 + 8); // 4 UTF-8 bytes
});

test("source parity: context size and output cap match lib.rs", () => {
  // CONTEXT-1: the window is chosen per device in context_plan.rs; the
  // base and the cap there are the bounds the renderer budgets within.
  assert.match(libRs, /"--ctx-size", &context,/);
  assert.match(libRs, /let context = context_plan::device_context\(\);/);
  const constant = name => {
    const m = planRs.match(new RegExp(`pub const ${name}: usize = ([\\d_]{1,9});`));
    assert.ok(m, name);
    return Number(m[1].replaceAll("_", ""));
  };
  assert.equal(constant("BASE_CONTEXT_TOKENS"), bridge.RUNTIME_CONTEXT_TOKENS);
  assert.equal(constant("MAX_CONTEXT_TOKENS"), bridge.MAX_CONTEXT_TOKENS);
  const out = libRs.match(/const MAX_OUTPUT_TOKENS: i64 = (\d{1,7});/);
  assert.ok(out);
  assert.equal(Number(out[1]), MAX_OUTPUT_TOKENS);
});

test("source parity: every native system prompt fits the reserve", () => {
  const start = libRs.indexOf("fn system_prompt(");
  const end = libRs.indexOf("_ => Err(", start);
  assert.ok(start > 0 && end > start);
  const body = libRs.slice(start, end);
  const prompts = [...body.matchAll(/Ok\(\s{0,40}"((?:[^"\\]|\\[\s\S]){1,4000})"\)/g)]
    .map(m => m[1].replace(/\\\n\s{0,80}/g, ""));
  assert.equal(prompts.length, 2, "athena + aegis prompts");
  // SYSTEM-RESERVE-1 review: trusted_prompt_for appends a brevity line
  // on Android, and that assembled phone prompt is what the reserve
  // must hold — the base literals alone hid a 406-token phone prompt
  // behind a 384 reserve (and 272 behind 256 before it).
  const brevity = libRs.match(/format!\("\{base\}([^"]{1,400})"\)/);
  assert.ok(brevity, "phone brevity append in trusted_prompt_for");
  for (const prompt of prompts) {
    assert.ok(prompt.length > 100);
    for (const assembled of [prompt, prompt + brevity[1]]) {
      assert.ok(est(assembled) <= SYSTEM_RESERVE,
        `system prompt ~${est(assembled)} tokens exceeds the ${SYSTEM_RESERVE}-token reserve`);
    }
  }
});

test("parity regexes stay linear on hostile input (bounded quantifiers)", () => {
  const hostile = 'Ok(  "' + "\\x".repeat(50_000) + '"--ctx-size",' + " ".repeat(50_000);
  const t0 = performance.now();
  [...hostile.matchAll(/Ok\(\s{0,40}"((?:[^"\\]|\\[\s\S]){1,4000})"\)/g)];
  hostile.match(/"--ctx-size",\s{0,8}"(\d{1,7})"/);
  assert.ok(performance.now() - t0 < 1000);
});

test("CONTEXT-1: a device-sized window keeps more history, within bounds", () => {
  const history = longChat(12);
  const base = bridge.prepareRecentMessages(history, "next");
  const pc = bridge.prepareRecentMessages(history, "next", { contextTokens: 16384 });
  assert.ok(pc.messages.length > base.messages.length + 6,
    `16k kept ${pc.messages.length} messages vs ${base.messages.length}`);
  const prompt = pc.messages.reduce((sum, m) => sum + est(m.content), 0);
  assert.ok(prompt + SYSTEM_RESERVE + CONTINUITY_RESERVE + MAX_OUTPUT_TOKENS <= 16384);
  assert.equal(bridge.historyTokenBudget(16384), bridge.HISTORY_TOKEN_BUDGET + 12288);
  // Missing, malformed or out-of-range windows fall back to the base.
  for (const bad of [undefined, null, "16384", 1024, 4096.5, 1e9, NaN, -1]) {
    assert.equal(bridge.historyTokenBudget(bad), bridge.HISTORY_TOKEN_BUDGET, String(bad));
  }
  assert.equal(bridge.servingContextTokens(65536), 65536);
});
