// TIMER-STATUS-1 browser proof: asked after a timer or an alarm in everyday
// words, the app answers from its own clock and her model is never asked.
// Usage: NODE_PATH=$(npm root -g) node tests/timer-status-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const asked = [];
const app = await launch(process.argv[2] ?? "/tmp/timer-status", { answer: request => { asked.push(request); return "Understood."; }, native: async (command, args) => {
  if (command === "set_reminder_notices_enabled") return args.enabled;
  if (command === "schedule_reminder_notices") return { scheduled: args.notices.length, permission: "granted", whenClosed: true };
  throw new Error("Not in this stand-in");
} });
const only = process.env.ONLY?.split(",");
for (const [label, options] of [["desktop", DESKTOP], ["phone", PHONE]]) {
  if (only && !only.includes(label)) continue;
  asked.length = 0;
  const { page, errors, shot, say, lastReply } = await app.open(options);
  await say("is there a timer running?"); assert.equal(await lastReply(), "No timer is running.");
  await say("remind me at 5pm tomorrow to call the dentist");
  await say("what timers are running"); assert.equal(await lastReply(), "No timer is running.", "a reminder is not a timer");
  await say("set a pasta timer for 10 minutes"); await say("how's my timer doing");
  assert.match(await lastReply(), /^Your pasta timer has (?:10|9) minutes left\.$/);
  await say("how much time is left?"); assert.match(await lastReply(), /^Your pasta timer has (?:10|9) minutes left\.$/);
  await say("set an eggs timer for 4 minutes"); await say("check the timers");
  assert.match(await lastReply(), /^2 timers are running:\s*your eggs timer, [34] minutes left\s*your pasta timer, (?:10|9) minutes left$/);
  await say("how much longer on the eggs timer"); assert.match(await lastReply(), /^Your eggs timer has [34] minutes left\.$/);
  await shot(`${label}-timers`);
  await say("cancel that one"); assert.match(await lastReply(), /^Cancelled\. .*your eggs timer\.$/, "“that one” is the one she just named");
  await say("is my alarm set"); assert.equal(await lastReply(), "No alarm is set.");
  await say("wake me up at 6"); await say("do I have an alarm set for tomorrow");
  assert.match(await lastReply(), /^Your wake-up alarm is set for (?:today|tomorrow) at 6:00 am\.$/);
  await say("stop timer"); assert.match(await lastReply(), /^Cancelled\. .*your pasta timer\.$/);
  await say("is the timer still going"); assert.equal(await lastReply(), "No timer is running.");
  assert.deepEqual(errors, []); assert.equal(asked.length, 0, "her model was never asked");
  await page.close(); console.log(`${label}: timers and alarms answered by the app`);
}
await app.close(); console.log("Asking after timers: every check passed.");
