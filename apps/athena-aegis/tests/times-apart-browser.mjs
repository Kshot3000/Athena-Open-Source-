// SEVERAL-TIMES-1 browser proof, in the real page of a PC and a phone with a stand-in model: a reminder at two times, three
// alarms and two calls at two times are all set and all said back, and her model is not asked.
// Usage: NODE_PATH=$(npm root -g) node tests/times-apart-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
const asked = [];
const app = await launch(process.argv[2] ?? "/tmp/times-apart", { answer: said => { asked.push(said); return "Understood."; }, native: async (command, args) => {
  if (command === "set_reminder_notices_enabled") return args.enabled;
  if (command === "schedule_reminder_notices") return { scheduled: args.notices.length, permission: "granted", whenClosed: true };
  throw new Error("Not in this stand-in");
} });
for (const [name, size] of [["desktop", DESKTOP], ["phone", PHONE]]) {
  // The page's own clock: a Wednesday, half past eleven in the morning.
  const { page, errors, shot, say, lastReply } = await app.open(size, { init: () => {
    const Real = Date, began = Real.now(), base = new Real(2026, 11, 23, 11, 30).getTime();
    globalThis.Date = class extends Real { constructor(...given) { if (given.length) super(...given); else super(base + Real.now() - began); } static now() { return base + Real.now() - began; } };
  } });
  await page.waitForTimeout(400);
  const told = async (said, ...replies) => { await say(said); await page.waitForTimeout(700); const all = await page.textContent("#messages"); for (const reply of replies) assert.match(all, reply, said); };
  await told("remind me at 9 and at 5 to take my pills", /tomorrow at 9:00 am: take my pills\./, /today at 5:00 pm: take my pills\./); await shot(`${name}-pills`);
  await told("set alarms for 6, 6:15 and 6:30", /tomorrow at 6:00 am: your alarm\./, /tomorrow at 6:15 am: your alarm\./, /tomorrow at 6:30 am: your alarm\./);
  await told("remind me to call mom at 3 and dad at 4", /today at 3:00 pm: call mom\./, /today at 4:00 pm: call dad\./);
  await say("what are my reminders"); await page.waitForTimeout(500);
  assert.match(await lastReply(), /I hold 7 reminders/); await shot(`${name}-list`);
  assert.deepEqual(asked, []); assert.deepEqual(errors, []);
}
await app.close(); console.log("Several times: every check passed.");
