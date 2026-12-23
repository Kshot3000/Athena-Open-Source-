// REMIND-CLOSED-1 browser proof: what she promises follows what the device
// answers. Usage: NODE_PATH=$(npm root -g) node tests/reminder-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { encodeReminders } from "../ui/athena-reminders.mjs";
let answer = { scheduled: 0, permission: "granted", whenClosed: true }; const sent = [], spoken = []; let voice = null;
const app = await launch(process.argv[2] ?? "/tmp/reminders", { answer: () => "Understood.", native: async (command, args) => {
  if (command === "set_reminder_notices_enabled") { sent.push(args.enabled); return args.enabled; }
  if (command === "schedule_reminder_notices") { sent.push(args.notices); return { ...answer, scheduled: args.notices.length }; }
  if (voice && command === "athena_voice_status") { await voice; return { available: true, reason: "Scripted voice." }; }
  if (voice && command === "athena_speak") { spoken.push(args); throw new Error("No sound in this stand-in"); }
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
  assert.match(await lastReply(), /Reminders appear while Athena is open/);
  // Said once, and again only when it changes.
  await say("remind me in 40 minutes to walk"); await page.waitForTimeout(400); assert.match(await lastReply(), /I will remind you .*: walk\.$/);
  answer = { scheduled: 1, permission: "granted", whenClosed: true }; await say("remind me in 50 minutes to eat"); await page.waitForTimeout(400); assert.match(await lastReply(), /: eat\. You will get a notification even if Athena is closed\./); assert.deepEqual(errors, []); console.log(`${label}: set, promised, cancelled, refused`);
}
// Missed while she was closed, and due before her voice has answered: it waits.
{
  let ready; voice = new Promise(done => { ready = done; });
  const missed = encodeReminders([{ id: "r1", text: "call the bank", due: new Date(Date.now() - 600_000).toISOString(), set: new Date(Date.now() - 1_200_000).toISOString() }]);
  const { page, errors, lastReply } = await app.open(DESKTOP, { storage: { "athena.reminders.v1": missed, "athena.voice.settings.v1": JSON.stringify({ autoSpeak: true }) } });
  assert.match(await lastReply(), /call the bank/i); assert.equal(await page.getByText("Her voice stopped").count(), 0); assert.equal(spoken.length, 0);
  ready(); for (let tries = 0; !spoken.length && tries < 50; tries++) await page.waitForTimeout(100);
  assert.ok(spoken.length > 0, "said once her voice is there"); assert.deepEqual(errors, []); console.log("missed: waits for her voice");
}
await app.close(); console.log("Reminders: every check passed.");
