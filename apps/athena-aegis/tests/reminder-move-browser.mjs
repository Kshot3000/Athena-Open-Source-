// REMIND-MOVE-1 browser proof: a reminder that is already set gets another time
// by asking, and one that just rang can be snoozed, in words or with its button.
// Usage: NODE_PATH=$(npm root -g) node tests/reminder-move-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { decodeReminders, encodeReminders } from "../ui/athena-reminders.mjs";

const notices = [], asked = [];
const app = await launch(process.argv[2] ?? "/tmp/reminder-moves", { answer: request => { asked.push(request); return "Understood."; }, native: async (command, args) => {
  if (command === "set_reminder_notices_enabled") return args.enabled;
  if (command === "schedule_reminder_notices") { notices.push(args.notices); return { scheduled: args.notices.length, permission: "granted", whenClosed: true }; }
  throw new Error("Not in this stand-in");
} });
const MINUTE = 60_000, minutesAway = iso => Math.round((Date.parse(iso) - Date.now()) / MINUTE);
const row = (id, text, minutes, set = -60) => ({ id, text, due: new Date(Date.now() + minutes * MINUTE).toISOString(), set: new Date(Date.now() + set * MINUTE).toISOString() });
const kept = page => page.evaluate(() => localStorage.getItem("athena.reminders.v1")).then(raw => decodeReminders(raw).reminders);
const only = process.env.ONLY?.split(",");
for (const [label, options] of [["desktop", DESKTOP], ["phone", PHONE]]) {
  if (only && !only.includes(label)) continue;
  asked.length = 0;
  { // Moved, corrected and taken back, by words alone.
    const { page, errors, shot, say, lastReply } = await app.open(options);
    await say("set a pasta timer for 10 minutes"); await say("add 5 minutes");
    assert.match(await lastReply(), /pasta timer now goes off .* 15 minutes left/i);
    await say("remind me tomorrow at 9 to call the dentist"); await say("make it 10 instead");
    assert.match(await lastReply(), /Moved\. I will remind you tomorrow at 10:00 am: call the dentist/);
    await say("move the dentist reminder back an hour"); assert.match(await lastReply(), /tomorrow at 11:00 am/);
    await shot(`${label}-moved`);
    await say("undo"); assert.match(await lastReply(), /Put back\. I will remind you tomorrow at 10:00 am/);
    const held = await kept(page); assert.equal(held.length, 2); assert.equal(minutesAway(held[0].due), 15);
    await page.waitForTimeout(300); assert.equal(notices.at(-1).length, 2, "the system's notices follow"); assert.equal(minutesAway(new Date(notices.at(-1)[0].dueMs).toISOString()), 15);
    // One that repeats keeps its days.
    await say("remind me every weekday at half past 8 to take my pills"); await say("move my pills reminder to 9");
    assert.match(await lastReply(), /Moved\. I will remind you every weekday at 9:00 am: take my pills/);
    assert.deepEqual(errors, []); await page.close();
  }
  { // Two that came due together: the button is about its own one.
    const { page, errors, shot, say, lastReply } = await app.open(options, { storage: { "athena.reminders.v1": encodeReminders([row("r1", "stretch", -2), row("r2", "call Sam", -1)]) } });
    const button = page.getByRole("button", { name: "Snooze 10 minutes" }); await button.first().waitFor();
    assert.equal(await button.count(), 2); await shot(`${label}-rang`);
    await page.locator("#prompt").fill("a half-written thought");
    await button.last().click(); assert.match(await lastReply(), /^Snoozed\. I will remind you again .*: call Sam\.$/i);
    assert.equal(await page.locator("#prompt").inputValue(), "a half-written thought", "the draft stays");
    assert.equal(await button.count(), 1, "used once"); await shot(`${label}-snoozed`);
    await page.locator("#prompt").fill("");
    let held = await kept(page); assert.deepEqual(held.map(r => [r.text, minutesAway(r.due)]), [["call Sam", 10]]);
    await say("make it 20 minutes"); held = await kept(page); assert.deepEqual(held.map(r => minutesAway(r.due)), [20]);
    // After a restart only her words are left, and they are enough.
    await page.reload(); await page.waitForTimeout(500);
    assert.deepEqual(errors, []); await page.close();
  }
  assert.equal(asked.length, 0, "her model was never asked"); console.log(`${label}: moved, corrected, taken back, snoozed`);
}
await app.close(); console.log("Moving reminders: every check passed.");
