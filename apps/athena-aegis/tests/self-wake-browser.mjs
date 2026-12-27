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
    const status = async () => ({ ...await invoke("qwen_status", {}), state: brain.state, description: brain.why, vision: false, photos_off: !!brain.blind });
    if (command === "qwen_status") return status();
    if (command === "start_qwen") { brain.starts++; if (brain.broken) { brain.state = "error"; brain.why = "Athena's brain stopped by itself. Start it again. If it keeps stopping, close other programs or restart this device."; return status(); } brain.state = "starting"; brain.why = ""; setTimeout(() => { brain.state = "ready"; }, brain.takes); return status(); }
    if (/^qwen_chat/.test(command)) { brain.asked++; if (brain.midway) { brain.midway = false; brain.state = "starting"; brain.why = "Loading"; setTimeout(brain.end, 1100); throw "Local model response interrupted"; } if (brain.state !== "ready") throw "Qwen did not respond on this device"; }
    return invoke(command, args);
  };
  brain.end = () => { brain.state = "error"; brain.why = brain.card ? "Athena's brain stopped by itself because a graphics card gave out. Start it again. If it keeps stopping, close other programs that use the graphics card." : "Athena's brain stopped by itself. Start it again. If it keeps stopping, close other programs or restart this device."; };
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
  // BRAIN-OFF-1: while she sleeps the list of brains says so and offers to switch her on, not off.
  const list = () => page.evaluate(() => ({ text: document.querySelector("#model-catalog").textContent, buttons: [...document.querySelectorAll("#model-catalog button")].map(node => node.textContent) }));
  let brains = await list(); assert.match(brains.text, /Switched off/); assert.doesNotMatch(brains.text, /In use/); assert.ok(brains.buttons.includes("Switch on") && !brains.buttons.includes("Switch off"), brains.buttons.join(", "));
  assert.equal(await page.isDisabled("#send-button"), true, "nothing typed yet"); await page.fill("#prompt", "tell me about owls please"); assert.equal(await page.isDisabled("#send-button"), false); await page.click("#send-button"); assert.match(await hint(), /^She is waking up\. Your message goes out as soon as she is awake\./);
  await answered("owls", 6);
  brains = await list(); assert.match(brains.text, /In use/); assert.ok(brains.buttons.includes("Switch off") && !brains.buttons.includes("Switch on"), brains.buttons.join(", "));
  await brain(() => { globalThis.brain.state = "not_installed"; globalThis.brain.why = "Qwen is not running."; globalThis.brain.starts = 0; });
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await page.waitForFunction(() => /Switched off/.test(document.querySelector("#model-catalog").textContent), null, { timeout: 15_000 });
  await page.evaluate(() => [...document.querySelectorAll("#model-catalog button")].find(node => node.textContent === "Switch on").click()); await page.waitForFunction(() => /Waking up/.test(document.querySelector("#model-catalog").textContent));
  assert.ok(!(await list()).buttons.includes("Switch off"), "nothing to switch off while she wakes"); await page.waitForFunction(() => /In use/.test(document.querySelector("#model-catalog").textContent), null, { timeout: 15_000 }); assert.equal(await brain(() => globalThis.brain.starts), 1);

  // As on a real PC: she ends in the middle of an answer, and for a moment still
  // looks as if she were loading. The question is not forgotten, and no alarm comes up.
  await brain(() => { globalThis.brain.starts = 0; globalThis.brain.takes = 1500; globalThis.brain.midway = true; globalThis.alarms = 0; new MutationObserver(() => { if (/That didn.t finish/.test(document.body.innerText)) globalThis.alarms++; }).observe(document.body, { subtree: true, childList: true, characterData: true }); });
  await ask("why is the sea salty"); await page.waitForFunction(() => /She is waking up again and will answer then\./.test(document.querySelector("#composer-hint").textContent));
  await answered("sea salty", 8); assert.deepEqual(await brain(() => [globalThis.brain.starts, globalThis.alarms]), [1, 0]); assert.equal(await page.inputValue("#prompt"), "");

  // One that keeps stopping is not started for ever: the reason and the button stand there.
  await brain(() => { globalThis.brain.starts = 0; globalThis.brain.broken = true; globalThis.brain.end(); });
  await ask("how tall is the eiffel tower"); const told = () => page.waitForFunction(() => /Her brain stopped/.test(document.body.innerText) && /Wake her up/.test(document.body.innerText), null, { timeout: 40_000 }), wake = () => page.locator("button:visible", { hasText: "Wake her up" }).first().click();
  await told(); await page.waitForTimeout(500);
  assert.equal(await brain(() => globalThis.brain.starts), 0, "twice in ten minutes was enough"); assert.equal(await page.inputValue("#prompt"), "how tall is the eiffel tower"); assert.equal(await count(), 8); await shot("told");
  // The button takes the question along, also when it did not work the first time.
  await wake(); await page.waitForFunction(() => /could not finish loading/.test(document.querySelector("#composer-hint").textContent)); await told(); assert.equal(await page.inputValue("#prompt"), "how tall is the eiffel tower");
  await brain(() => { globalThis.brain.broken = false; }); await wake(); await answered("eiffel tower", 10); assert.equal(await page.inputValue("#prompt"), "");

  // Her photo file was too much for this computer: that is what she says, not "get it in Settings".
  await brain(() => { globalThis.brain.blind = true; }); await ask("why do owls turn their heads"); await answered("turn their heads", 12);
  await page.evaluate(() => document.getElementById("nav-photos").click()); await page.waitForSelector("#photo-dialog[open]"); assert.match(await page.textContent("#photo-note"), /^She cannot look at photos right now: .* open her again\.$/); await shot("photos-off");
  assert.deepEqual(errors, []); console.log("Her brain stops, she wakes it herself, and the question gets its answer. ", (await lastReply()).slice(0, 40));

  // BRAIN-CARD-1: a graphics card gave out under an answer. The same, on a fresh start, and she says why.
  const second = await app.open({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" }, { init }), card = second.page;
  await card.evaluate(() => { globalThis.brain.midway = true; globalThis.brain.card = true; globalThis.brain.takes = 2500; });
  await card.fill("#prompt", "why do leaves turn red"); await card.press("#prompt", "Enter");
  await card.waitForFunction(() => /because a graphics card gave out\. She is waking up again and will answer then\./.test(document.querySelector("#composer-hint").textContent)); await second.shot("card");
  await card.waitForFunction(() => document.querySelectorAll("#messages .message").length === 2 && /leaves turn red/.test([...document.querySelectorAll("#messages .message .message-content")].at(-1).textContent), null, { timeout: 12_000 });
  assert.equal(await card.evaluate(() => globalThis.brain.starts), 1); assert.equal(await card.inputValue("#prompt"), ""); assert.deepEqual(second.errors, []);
} finally { await app.close(); }
