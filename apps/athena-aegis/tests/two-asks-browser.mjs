// TWO-ASKS-1 browser proof: two things asked in one sentence are both done.
// Usage: NODE_PATH=$(npm root -g) node tests/two-asks-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/two-asks", { answer: words => `You asked: ${words}`, native: command => {
  if (command === "set_reminder_notices_enabled") return true;
  if (command === "schedule_reminder_notices") return { scheduled: 1, permission: "granted", whenClosed: true };
  throw new Error("Not in this stand-in");
} });
await Promise.all([["desktop", DESKTOP], ["phone", PHONE]].map(async ([label, options]) => {
  const { page, errors, calls, shot, say, lastReply } = await app.open(options);
  const words = () => page.$$eval("#messages .message .message-content", nodes => nodes.map(node => node.textContent.trim()));
  const store = key => page.evaluate(key => localStorage.getItem(key) ?? "", key), settle = () => page.waitForTimeout(900);
  await say("remember that my dog is called Rex and remind me tomorrow at 6pm to walk him"); await settle();
  assert.match(await store("athena.memory.v1"), /My dog is called Rex\./); assert.doesNotMatch(await store("athena.memory.v1"), /remind/);
  assert.match(await store("athena.reminders.v1"), /"text":"walk him"/);
  assert.equal((await words()).length, 4);
  // The model gets the rest and nothing about the reminder it cannot set.
  await say("why does old paper smell sweet and remind me tomorrow at 5pm to take an umbrella"); await settle();
  assert.match(await store("athena.reminders.v1"), /"text":"take an umbrella"/); assert.equal(await lastReply(), "You asked: why does old paper smell sweet");
  assert.equal(await page.inputValue("#prompt"), ""); await shot(`${label}-both-done`);
  // No time: the rest is answered, and then she asks when.
  const chats = calls.filter(([command]) => /^qwen_chat/.test(command)).length, before = (await words()).length;
  await say("how does a kite stay up and remind me to buy milk"); await settle();
  await page.waitForFunction(() => /When should I remind you to buy milk\?/.test(document.querySelector("#messages")?.textContent));
  assert.equal(await page.inputValue("#prompt"), ""); assert.deepEqual((await words()).slice(before), ["how does a kite stay up", "You asked: how does a kite stay up", "remind me to buy milk", "When should I remind you to buy milk?"]);
  assert.equal(calls.filter(([command]) => /^qwen_chat/.test(command)).length, chats + 1); assert.doesNotMatch(await store("athena.reminders.v1"), /buy milk/);
  await shot(`${label}-asks-when`);
  await say("tomorrow at 9am"); await settle();
  assert.match(await store("athena.reminders.v1"), /"text":"buy milk"/); assert.match(await lastReply(), /^I will remind you tomorrow at 9:00 am: buy milk\./);
  // Two without a time are one with two things.
  await say("remind me to feed the cat and remind me to lock the door"); await settle();
  assert.equal(await lastReply(), "When should I remind you to feed the cat and lock the door?");
  assert.deepEqual(errors, []); console.log(`${label}: both done, and a missing time is asked for`);
}));
await app.close(); console.log("Two asks: every check passed.");
