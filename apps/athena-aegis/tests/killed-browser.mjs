// KILLED-ASK-1: the app is closed, or Android ends it, while she answers. The question waits in the Ask box next time.
//   NODE_PATH=$(npm root -g) node tests/killed-browser.mjs
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const SLOW = "how do bears sleep through a whole winter?";
const app = await launch(process.argv[2] ?? "/tmp/killed-browser", { answer: async prompt => { if (/winter/.test(prompt)) await new Promise(done => setTimeout(done, 20_000)); return "Owls see well at night."; } });
const held = page => page.evaluate(() => ({ draft: document.querySelector("#prompt").value, said: [...document.querySelectorAll("#messages .message.user .message-content")].map(part => part.textContent.trim()) }));
const settle = page => page.waitForFunction(() => !document.querySelector("#composer[data-sent]"));
for (const [name, size] of [["phone", PHONE], ["pc", DESKTOP]]) for (const keep of [true, false]) {
  const { page, errors } = await app.open(size, { storage: keep ? { "athena.keepConversations": "on" } : {} });
  const ask = async text => { await settle(page); await page.fill("#prompt", text); await page.press("#prompt", "Enter"); };
  const again = async () => { await page.reload(); await page.waitForTimeout(1200); };
  await ask("tell me about owls"); await page.waitForFunction(() => /Owls see well/.test(document.querySelector("#messages").textContent)); await page.waitForTimeout(600);
  await again();
  assert.equal((await held(page)).draft, "", `${name}: an answered question does not come back`);
  // Sent at once, before the box ever kept it as a draft.
  await ask(SLOW); await page.waitForTimeout(1200);
  assert.equal((await held(page)).draft, "", `${name}: the box is empty while she answers`);
  await again();
  // With chats not kept, nothing of it stays on the device.
  assert.equal((await held(page)).draft, keep ? SLOW : "", `${name}, chats ${keep ? "kept" : "not kept"}`);
  if (!keep) assert.doesNotMatch(await page.evaluate(() => JSON.stringify({ ...localStorage })), /winter/, `${name}: nothing is stored`);
  assert.deepEqual(errors, [], name); await page.close();
}
await app.close();
console.log("Killed: the question she was answering waits in the Ask box.");
