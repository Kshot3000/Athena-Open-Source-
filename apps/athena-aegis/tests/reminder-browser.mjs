// REMIND-CLOSED-1 browser proof: what she promises follows what the device
// answers. Usage: NODE_PATH=$(npm root -g) node tests/reminder-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
let answer = { scheduled: 0, permission: "granted", whenClosed: true }; const sent = [];
const app = await launch(process.argv[2] ?? "/tmp/reminders", { answer: () => "Understood.", native: async (command, args) => {
  if (command === "set_reminder_notices_enabled") { sent.push(args.enabled); return args.enabled; }
  if (command === "schedule_reminder_notices") { sent.push(args.notices); return { ...answer, scheduled: args.notices.length }; }
  throw new Error("Not in this stand-in");
} });
for (const [label, options, before] of [["desktop", DESKTOP, "granted"], ["phone", PHONE, "unknown"]]) {
  answer = { scheduled: 0, permission: before, whenClosed: before === "granted" }; sent.length = 0;
  const { page, errors, shot, say, lastReply } = await app.open(options); await page.waitForTimeout(400);
  assert.equal(sent[0], true, "on until it is turned off");
  // On a phone, the first reminder brings up the system's question; it is answered yes.
  answer = { scheduled: 1, permission: "granted", whenClosed: true };
  await say("remind me in 20 minutes to stretch"); await page.waitForTimeout(500);
  assert.match(await lastReply(), /stretch\. You will get a notification even if Athena is closed\./); assert.equal(sent.at(-1)[0].text, "stretch"); await shot(`${label}-set`);
  await say("cancel the reminder to stretch"); await page.waitForTimeout(300); assert.deepEqual(sent.at(-1), []);
  answer = { scheduled: 0, permission: "denied", whenClosed: false }; await say("remind me in 30 minutes to drink water"); await page.waitForTimeout(500);
  assert.match(await lastReply(), /Reminders appear while Athena is open/); assert.deepEqual(errors, []); console.log(`${label}: set, promised, cancelled, refused`);
}
await app.close(); console.log("Reminders: every check passed.");
