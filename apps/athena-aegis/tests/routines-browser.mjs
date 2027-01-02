// ROUTINE-1 browser proof: a routine made in plain words runs by itself, part
// by part, and waits for the owner.
// Usage: NODE_PATH=$(npm root -g) node tests/routines-browser.mjs [output folder]
import assert from "node:assert/strict";
import * as F from "./now-fixtures.mjs";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

// Tuesday, December 22 2026, 07:28. The page can move its clock on.
const clock = "{const Real=Date;let shift=new Real(2026,11,22,7,28).getTime()-Real.now();globalThis.skip=ms=>{shift+=ms;};globalThis.Date=class extends Real{constructor(...a){super(...(a.length?a:[Real.now()+shift]));}static now(){return Real.now()+shift;}};}";
const app = await launch(process.argv[2] ?? "/tmp/routines", { answer: words => `You asked: ${words}`, native: (command, args) => {
  if (command === "set_reminder_notices_enabled") return args.enabled;
  if (command === "schedule_reminder_notices") return { scheduled: args.notices.length, permission: "granted", whenClosed: true };
  // Sample weather and headlines, so this proves the run and not the sources.
  const found = { place: F.place, weather: F.weather(), news: F.news(["Sample headline one", "Sample headline two", "Sample headline three"]).replace(/<pubDate>.*?<\/pubDate>/g, "<pubDate>Tue, 22 Dec 2026 05:00:00 GMT</pubDate>") }[command === "now_feed" && args.kind];
  if (found) return { text: typeof found === "string" ? found : JSON.stringify(found), fetched_at: Date.now(), stale: false, note: "" };
  throw new Error("Not in this stand-in");
} });
async function morning() {
  // The one people ask for first: the weather beside her, then the calendar,
  // then the headlines in their own view, each put away before the next.
  const { page, errors, shot, say } = await app.open(DESKTOP, { init: clock, storage: { "athena.now.place.v1": JSON.stringify({ name: "Denver", region: "Colorado", latitude: 39.74, longitude: -104.98 }) } });
  await say("every weekday at 7:30 tell me the weather, my calendar and the news"); await page.waitForTimeout(300); await page.evaluate(() => skip(130_000));
  const seen = text => page.waitForFunction(text => [...document.querySelectorAll("#messages .message .message-content")].some(node => node.textContent.includes(text)), text, { timeout: 30_000 });
  await seen("What's the weather today?"); await page.waitForFunction(() => /°/.test(document.querySelector("#messages").textContent)); await page.waitForTimeout(1200); await shot("morning-weather");
  await seen("Nothing is on your calendar today"); await page.waitForSelector("#now[open]", { timeout: 30_000 }); await seen("Sample headline one"); await page.waitForTimeout(600); await shot("morning-news");
  assert.deepEqual(errors, []); console.log("morning: weather, calendar and news, one after the other");
}
await Promise.all([morning(), ...[["desktop", DESKTOP], ["phone", PHONE]].map(async ([label, options]) => {
  const { page, errors, calls, shot, say, lastReply } = await app.open(options, { init: clock });
  const wait = ms => page.waitForTimeout(ms), words = () => page.$$eval("#messages .message .message-content", nodes => nodes.map(node => node.textContent.trim())), until = (text, timeout = 25_000) => page.waitForFunction(text => document.querySelector("#messages").textContent.includes(text), text, { timeout });
  await say("add dentist today at 3pm to my calendar"); await wait(400);
  await say("every weekday at 7:30 tell me my calendar, a joke and my reminders"); await wait(400);
  assert.match(await lastReply(), /Every weekday at 7:30 am I will do this by myself: your calendar, a joke and your reminders\. The first time is today at 7:30 am\./); await shot(`${label}-made`);
  await say("remind me every day at 8pm to take my pills"); await wait(400); assert.match(await lastReply(), /You will get a notification even if Athena is closed/);
  const notices = calls.findLast(([command]) => command === "schedule_reminder_notices")[1].notices;
  assert.ok(notices.some(n => n.text === "take my pills") && notices.some(n => /^Open Athena for your calendar/.test(n.text)) && notices.length <= 32);
  await say("what are my reminders?"); await wait(300); assert.match(await lastReply(), /These repeat:\s*Every day at 8:00 pm: take my pills/);
  await say("every day at 9 send an email to Bob"); await wait(300); assert.match(await lastReply(), /By myself I only tell you things, and I send nothing without you\. Should I remind you instead/);
  // Its time comes while the owner is writing: she waits, and keeps the draft.
  await page.fill("#prompt", "a letter I am still wri"); await page.evaluate(() => skip(130_000)); await page.press("#prompt", "End"); await wait(6000);
  assert.ok(!(await words()).some(text => /Here is your routine/.test(text)), "nothing starts while the owner types");
  await until("Good morning. Here is your routine: your calendar, a joke and your reminders."); assert.equal(await page.textContent("#messages .message .message-source"), "Your routine · on this device"); await until("Dentist"); await shot(`${label}-running`);
  await until("These repeat"); await wait(3500); const run = await words(); assert.equal(run.length, 7); assert.equal(run[1], "What's on my calendar today?"); await shot(`${label}-done`);
  // The repeating reminder arrives in the chat, and does not start the routine again.
  await page.evaluate(() => skip(12.6 * 3_600_000)); await until("You asked me to remind you every day at 8:00 pm: take my pills."); assert.equal((await words()).length, 8);
  // By hand, in the chat that is open, ended by the owner's own question.
  await say("run my morning routine"); await until("Here is your routine"); await page.waitForFunction(() => [...document.querySelectorAll("#messages .message .message-content")].filter(node => /calendar today/.test(node.textContent)).length > 1); await say("what is 2 + 2"); await wait(9000); assert.match(await lastReply(), /4/);
  // Memory lists them, and Cancel ends one.
  await page.evaluate(() => document.querySelector("#nav-reminders").click()); await page.locator("#routine-list").scrollIntoViewIfNeeded(); assert.equal(await page.locator("#routine-list li").count(), 2); assert.deepEqual(await tooWide(page, "#memory-dialog, #routine-list li"), []); await shot(`${label}-memory`);
  await page.locator("#routine-list button").first().click(); assert.equal(await page.locator("#routine-list li").count(), 1); await page.click("[data-remind=close]");
  await say("stop reminding me to take my pills"); await wait(300); assert.match(await lastReply(), /Cancelled\. I will no longer remind you every day at 8:00 pm: take my pills/); assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem("athena.routines.v1"))).routines.length, 0);
  assert.deepEqual(errors, []); console.log(`${label}: made, waited, ran, reminded, stopped, cancelled`);
})]);
await app.close(); console.log("Routines: every check passed.");
