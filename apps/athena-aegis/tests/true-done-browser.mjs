// TRUE-DONE-1 browser proof: her model may not say that something is done when
// nothing did it, "nvm cancel it" really cancels, and a letter she wrote becomes a file.
// Usage: NODE_PATH=$(npm root -g) node tests/true-done-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";
import { decodeReminders } from "../ui/athena-reminders.mjs";

let answer = "";
const asked = [], saved = [];
const app = await launch(process.argv[2] ?? "/tmp/true-done", { answer: request => { asked.push(request); return answer; }, native: async (command, args) => {
  if (command === "set_reminder_notices_enabled") return args.enabled;
  if (command === "schedule_reminder_notices") return { scheduled: args.notices.length, permission: "granted", whenClosed: true };
  if (command === "save_made_file") { saved.push([args.name, Buffer.from(args.data, "base64")]); return args.name; }
  throw new Error("Not in this stand-in");
} });
const { page, errors, shot, say, lastReply } = await app.open(DESKTOP);
const kept = () => page.evaluate(() => localStorage.getItem("athena.reminders.v1")).then(raw => decodeReminders(raw).reminders);

await say("remind me tomorrow at 9 to call the insurance"); assert.equal((await kept()).length, 1);
await say("nvm cancel it"); assert.match(await lastReply(), /cancel/i); assert.equal((await kept()).length, 0); assert.equal(asked.length, 0);

await say("remind me tomorrow at 9 to call the insurance");
answer = "Cancelled. I will not remind you tomorrow at 9:00 am: call the insurance.";
await say("i spoke to them already so that call is not needed any longer"); assert.equal(asked.length, 1);
assert.match(await lastReply(), /nothing has changed\. Your reminder is still set for tomorrow at 9:00 am: call the insurance\./);
assert.equal((await page.locator("body").innerText()).match(/^Cancelled\. I will not/gm).length, 1, "only the real one is there, the untrue answer is gone");
await shot("still-set");
await say("move it to 10:30"); assert.match(await lastReply(), /tomorrow at 10:30 am: call the insurance/); assert.equal(asked.length, 1);
await say("cancel it"); assert.equal((await kept()).length, 0); assert.equal(asked.length, 1);

answer = "I've added chicken and pasta to your shopping list.";
await say("what goes well with rice tonight"); assert.match(await lastReply(), /nothing has changed\. Say .add milk and eggs/);
answer = "Dear Sam, your message has been sent on. Kind regards, [your name]";
await say("write a letter to Sam about the parcel"); assert.match(await lastReply(), /Dear Sam/);
assert.match(JSON.stringify(asked.at(-1)), /Write the whole text now/);
assert.doesNotMatch(await page.locator("body").innerText(), /Write the whole text now/, "the line for the model is not shown");

// ANSWER-DOC-1: that letter as a Word document, word for word and without her model.
const before = asked.length;
await say("ok turn that letter into a word document"); await page.waitForSelector("#studio[open]");
assert.match(await page.locator(".studio-paper").innerText(), /^Letter to Sam about the parcel\s+Dear Sam, your message has been sent on/); await page.waitForTimeout(500); await shot("letter-in-studio");
assert.equal(await page.locator(".studio-paper h4").count(), 0, "no empty heading");
await page.getByRole("button", { name: "Save as Word" }).click(); await page.waitForFunction(() => /^Saved/.test(document.querySelector("[data-studio=status]").textContent));
assert.match(saved[0][0], /\.docx$/); assert.equal(saved[0][1].subarray(0, 2).toString(), "PK"); assert.equal(asked.length, before);
await page.click("[data-studio=close]"); assert.match(await lastReply(), /is in the Studio\. Press .Save as Word/);
assert.deepEqual(errors, []); await page.close(); await app.close();
console.log("True answers: every check passed.");
