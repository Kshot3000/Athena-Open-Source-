// FAMILY-USE-2 browser proof: the second round of family use on the test PC.
// Fractions, a scam call, a reminder that becomes a daily one, a timer asked
// after and cancelled, a table into a spreadsheet, one more slide, a long
// history of chats, and nothing private on the home screen.
// Usage: NODE_PATH=$(npm root -g) node tests/family-use-2-browser.mjs [output folder]
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const asked = [], TABLE = "Here is your budget:\n\n| Item | Cost |\n|---|---|\n| Rent | 1300 |\n| Car | 280 |\n\nWould you like me to change anything?";
const app = await launch(process.argv[2] ?? "/tmp/family-use-2", { native: command => /^calendar_(?:links|events)$/.test(command) ? [] : null, answer: prompt => {
  asked.push(prompt);
  if (/^Plan a deck/.test(prompt)) return "Title: Sharks\nSubtitle: Fast fish\n1. What sharks eat | points | food\n2. Where they live | points | seas";
  if (/^You are writing slide/.test(prompt)) return /whale sharks/i.test(prompt) ? "- They eat plankton\n- They are the largest fish\nNotes: Calm giants." : "- One point\n- Another point\nNotes: Words to say.";
  return /budget/i.test(prompt) ? TABLE : "All right.";
} });
const at = new Date(Date.now() - 36e5).toISOString(), chat = (id, title, said, reply) => ({ id, title, messages: [{ role: "user", content: said, mode: "athena", ts: at }, { role: "assistant", content: reply, mode: "athena", ts: at }] });
const threads = [chat("p", "i feel so alone lately", "i feel so alone lately", "I am here with you. What has been going on?"), ...Array.from({ length: 180 }, (_, i) => chat(`c${i}`, `Chat number ${i + 1}`, `question ${i + 1}`, "An answer."))];
const storage = { "athena.keepConversations": "on", "athena.conversations.v1": JSON.stringify({ v: 1, savedAt: at, threads }) };
const { page, errors, shot, say, lastReply } = await app.open({ viewport: { width: 1396, height: 889 }, locale: "en-US" }, { storage });
const kept = name => page.evaluate(name => JSON.parse(Object.entries(localStorage).find(([key]) => key.includes(name))?.[1] ?? "null"), name);
const told = async words => { for (let tries = 80; tries--; await page.waitForTimeout(100)) if (words.test(await lastReply())) return; assert.match(await lastReply(), words); };

// The home screen can be read by anyone.
assert.doesNotMatch(await page.locator("#athena-follow-ups").textContent(), /alone/); await shot("home");
// All of a long history is there, drawn a piece at a time.
const rows = () => page.locator("#threads .thread-more-ways").count(); assert.ok(await rows() <= 61);
for (let n = 3; n-- && await page.locator(".thread-more").count();) await page.locator(".thread-more").click();
assert.ok(await rows() >= 181, String(await rows())); assert.equal(await page.locator(".thread-more").count(), 0);

await say("whats 2/3 + 1/6"); await told(/2\/3 \+ 1\/6 = 5\/6[\s\S]*2\/3 is 4\/6 and 1\/6 stays/); await shot("fractions");
await say("someone called and said my grandson is in jail and i need to send gift cards"); await told(/This is very likely a scam[\s\S]*Call your grandson/); await shot("scam");
await say("i make 3200 a month, rent 1300, car 280, food 600, how much can i save"); await told(/\$1,020 a month is left/);

await say("remind me tomorow at 730 to take my pills"); await told(/tomorrow at 7:30 am: take my pills/);
await say("make that every day"); await told(/Every day at 7:30 am I will remind you: take my pills/); await shot("every-day");
assert.equal((await kept("reminders"))?.reminders?.length ?? 0, 0, "the one-time reminder is gone"); assert.match(JSON.stringify(await kept("routines")), /take my pills/);
await say("set a timer for 3 minutes"); await say("how much time is left"); await told(/timer[\s\S]*minute/); await say("cancel it"); await told(/Cancelled[.:]/);
assert.equal(asked.length, 0, "nothing so far needed her model");
assert.equal((await kept("conversations")).threads.length, 182, "nothing was dropped from what is kept");

await say("make me a table with my budget of rent 1300 and car 280"); await told(/Rent/);
await say("ok put that in a spreadsheet"); await page.locator("#studio[open]").waitFor(); assert.match(await page.locator("#studio").textContent(), /Save as Excel/); await shot("spreadsheet");
assert.match(await page.locator("#studio").innerHTML(), /1300/); assert.equal(asked.length, 1, "the table went over as it stood"); await page.click("[data-studio=close]");

await say("make 2 slides about sharks"); await page.waitForFunction(() => /^Done/.test(document.querySelector("[data-studio=status]").textContent)); await page.click("[data-studio=close]"); await told(/I made “Sharks”/);
await say("add one about whale sharks"); await told(/has a new slide about whale sharks/); await shot("one-more");
assert.match(await page.locator("#studio .studio-main").textContent(), /largest fish/); assert.equal((await kept("studio.works"))[0].pieces.length, 3);
assert.deepEqual(errors, []); await page.close(); await app.close();
console.log("Family use, second round: every check passed.");
