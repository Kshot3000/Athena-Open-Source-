// TOLD-ME-1 browser proof, in the real page with a stand-in model: what the owner told her is
// answered by the app, also after a restart, and her model is not asked.
// Usage: NODE_PATH=$(npm root -g) node tests/told-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
const asked = [];
const app = await launch(process.argv[2] ?? "/tmp/told", { answer: said => { asked.push(said); return "Good to know."; } });
for (const size of [DESKTOP, PHONE]) {
  const name = size === DESKTOP ? "desktop" : "phone", { page, errors, shot, say, lastReply } = await app.open(size);
  await page.waitForTimeout(400);
  const held = () => page.evaluate(() => JSON.parse(localStorage.getItem("athena.memory.v1") ?? "{}").notes?.map(n => n.text) ?? []);
  const told = async (said, reply) => { const before = asked.length; await say(said); await page.waitForTimeout(500); assert.match(await lastReply(), reply, said); assert.equal(asked.length, before, `${said}: her model is not asked`); };
  const chat = async said => { const before = asked.length; await say(said); await page.waitForTimeout(700); assert.equal(asked.length, before + 1, `${said}: this one is hers`); };
  await told("where did I park", /^You have not told me where you parked\./);
  // Told in passing: she offers to keep it, and knows it in this chat either way.
  await chat("I parked on level 3");
  assert.deepEqual(await held(), [], "nothing is kept by itself");
  await told("where did I park", /^On level 3\. You told me that today at /);
  await page.locator(".memory-proposal-keep").last().click();
  assert.deepEqual(await held(), ["I parked on level 3."]);
  await told("remember that mom's birthday is May 3", /^I will remember that/);
  await told("how long until mom's birthday", /^\d+ days?.* Mom's birthday is \w+day, May 3|^Mom's birthday is today/);
  await told("remember my name is Sam", /^I will remember that/);
  await shot(`${name}-told`);
  await chat("where is my package");
  // The next day the car stands somewhere else.
  await told("remember I parked in section B", /“I parked in section B”\. It takes the place of “I parked on level 3”\.$/);
  assert.deepEqual(await held(), ["Mom's birthday is May 3.", "My name is Sam.", "I parked in section B."]);
  // After a restart the chat is gone and the notes are not.
  await page.reload(); await page.waitForTimeout(900);
  await told("where's my car", /^In section B\. You told me that today at /);
  await told("what's my name", /^Your name is Sam\.$/);
  await told("have you seen my wallet", /^You have not told me where your wallet is\./);
  await shot(`${name}-after-restart`);
  assert.deepEqual(errors, []);
  await page.close();
}
await app.close(); console.log("Told me: every check passed.");
