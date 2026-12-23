// WAKE-SELF-1 browser proof: her brain ends in the middle of an answer and
// between two questions, and she comes back and answers without being asked.
// Usage: NODE_PATH=$(npm root -g) node tests/self-wake-browser.mjs [folder]
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/wake", { answer: prompt => `You asked: ${prompt.slice(-40)}` });
// The program that holds her brain, with a switch that ends it.
const init = () => {
  const core = globalThis.__TAURI__.core, invoke = core.invoke, brain = globalThis.brain = { state: "ready", why: "", starts: 0, takes: 900, broken: false, asked: 0 };
  core.invoke = async (command, args) => {
    const status = async () => ({ ...await invoke("qwen_status", {}), state: brain.state, description: brain.why });
    if (command === "qwen_status") return status();
    if (command === "start_qwen") { brain.starts++; if (brain.broken) { brain.state = "error"; brain.why = "Athena's brain stopped by itself. Start it again. If it keeps stopping, close other programs or restart this device."; return status(); } brain.state = "starting"; brain.why = ""; setTimeout(() => { brain.state = "ready"; }, brain.takes); return status(); }
    if (/^qwen_chat/.test(command)) { brain.asked++; if (brain.state !== "ready") throw "Qwen did not respond on this device"; }
    return invoke(command, args);
  };
  brain.end = () => { brain.state = "error"; brain.why = "Athena's brain stopped by itself. Start it again. If it keeps stopping, close other programs or restart this device."; };
};
try {
  const { page, errors, shot, lastReply } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { init });
  const ask = async words => { await page.fill("#prompt", words); await page.press("#prompt", "Enter"); }, hint = () => page.textContent("#composer-hint"), count = () => page.locator("#messages .message").count(), brain = change => page.evaluate(change);
  const answered = async (words, n) => { await page.waitForFunction(([words, n]) => document.querySelectorAll("#messages .message").length === n && [...document.querySelectorAll("#messages .message .message-content")].at(-1).textContent.includes(words), [words, n], { timeout: 12_000 }); };
  await ask("what is a quasar made of"); await answered("quasar", 2);

  // Gone when the next question comes: she wakes and answers it, once.
  await brain(() => { globalThis.brain.end(); globalThis.brain.starts = 0; globalThis.brain.takes = 2500; });
  await ask("why do cats purr at night"); await page.waitForFunction(() => /She is waking up again and will answer then\./.test(document.querySelector("#composer-hint").textContent)); await page.waitForTimeout(700); await shot("waking");
  assert.equal(await page.inputValue("#prompt"), "why do cats purr at night"); assert.equal(await page.locator("#oly-notice:visible, .oly-notice:visible").filter({ hasText: "stopped" }).count(), 0, "no alarm while she handles it");
  await answered("cats purr", 4); assert.equal(await brain(() => globalThis.brain.starts), 1); assert.equal(await page.inputValue("#prompt"), ""); await shot("answered");

  // Asleep: a question wakes her.
  await brain(() => { globalThis.brain.state = "not_installed"; globalThis.brain.why = "Qwen is not running."; globalThis.brain.takes = 900; });
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await page.waitForFunction(() => /Asleep/.test(document.body.innerText), null, { timeout: 15_000 });
  assert.equal(await page.isDisabled("#send-button"), true, "nothing typed yet"); await page.fill("#prompt", "tell me about owls please"); assert.equal(await page.isDisabled("#send-button"), false); await page.click("#send-button"); assert.match(await hint(), /^She is waking up\. Your message goes out as soon as she is awake\./);
  await answered("owls", 6);

  // One that keeps stopping is not started for ever: the reason and the button stand there.
  await brain(() => { globalThis.brain.starts = 0; globalThis.brain.broken = true; globalThis.brain.end(); });
  await ask("how tall is the eiffel tower"); await page.waitForFunction(() => /Her brain stopped/.test(document.body.innerText) && /Wake her up/.test(document.body.innerText), null, { timeout: 40_000 }); await page.waitForTimeout(500);
  assert.ok(await brain(() => globalThis.brain.starts) <= 1, "one more try at most"); assert.equal(await page.inputValue("#prompt"), "how tall is the eiffel tower"); assert.equal(await count(), 6); await shot("told");
  await brain(() => { globalThis.brain.broken = false; }); await page.locator("button:visible", { hasText: "Wake her up" }).first().click(); await page.waitForFunction(() => /Standing by/.test(document.body.innerText)); await page.press("#prompt", "Enter"); await answered("eiffel", 8);
  assert.deepEqual(errors, []); console.log("Her brain stops, she wakes it herself, and the question gets its answer. ", (await lastReply()).slice(0, 40));
} finally { await app.close(); }
