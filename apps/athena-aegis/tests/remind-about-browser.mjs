// REMIND-ABOUT-1 browser proof, in the real page with a stand-in model: "dinner is at 6, remind me at 5"
// sets a reminder and her model is not asked; a sentence that only runs on into "remind me" still goes to her.
// Usage: NODE_PATH=$(npm root -g) node tests/remind-about-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";
const asked = [], sent = [];
const app = await launch(process.argv[2] ?? "/tmp/remind-about", { answer: said => { asked.push(said); return "Understood."; }, native: async (command, args) => {
  if (command === "set_reminder_notices_enabled") return args.enabled;
  if (command === "schedule_reminder_notices") { sent.push(args.notices); return { scheduled: args.notices.length, permission: "granted", whenClosed: true }; }
  throw new Error("Not in this stand-in");
} });
// The page's own clock: a Wednesday, half past eleven in the morning.
const { page, errors, shot, say, lastReply } = await app.open(DESKTOP, { init: () => {
  const Real = Date, began = Real.now(), base = new Real(2026, 11, 23, 11, 30).getTime();
  globalThis.Date = class extends Real { constructor(...given) { if (given.length) super(...given); else super(base + Real.now() - began); } static now() { return base + Real.now() - began; } };
} });
await page.waitForTimeout(400);
const told = async (said, reply) => { const before = asked.length; await say(said); await page.waitForTimeout(500); assert.match(await lastReply(), reply, said); assert.equal(asked.length, before, `${said}: her model is not asked`); };
await told("dinner is at 6, remind me at 5", /^I will remind you today at 5:00 pm: dinner is at 6\./);
assert.equal(sent.at(-1).at(-1).text, "dinner is at 6"); await shot("dinner");
await told("pizza is in the oven. remind me in 15 minutes", /^I will remind you .*: pizza is in the oven\./);
await told("I have a dentist appointment at 2pm, remind me at 1", /today at 1:00 pm: dentist appointment at 2pm\./);
await told("my flight is at 7am tomorrow, remind me at 5", /tomorrow at 5:00 am: my flight is at 7am tomorrow\./);
await told("dinner is at 6, remind me at 5 to set the table", /today at 5:00 pm: set the table \(dinner is at 6\)\./);
// A time that has gone by is said under the Ask bar, and the words stay in the box to be changed.
{ const before = asked.length; await say("lunch is at 12, remind me at 11"); await page.waitForTimeout(500);
  assert.match(await page.textContent("#composer-hint"), /already passed/); assert.equal(await page.inputValue("#prompt"), "lunch is at 12, remind me at 11"); assert.equal(asked.length, before); }
// What she holds now, in her own list.
await told("what are my reminders", /I hold 5 reminders[\s\S]*pizza is in the oven[\s\S]*dentist appointment at 2pm[\s\S]*dinner is at 6[\s\S]*tomorrow at 5:00 am: my flight/);
// REFUSED-LINE-1: the line about the hour that had passed belonged to those words, and is gone now.
assert.equal(await page.textContent("#composer-hint"), ""); await shot("list");
// A sentence that only runs on is hers to answer, as before.
const before = asked.length; await say("my kids remind me in the morning that I am old"); await page.waitForTimeout(600);
assert.equal(asked.length, before + 1, "this one goes to her model"); assert.equal(await lastReply(), "Understood.");
assert.deepEqual(errors, []);
await app.close(); console.log("Remind about: every check passed.");
