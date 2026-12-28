// REMIND-MEND-1 browser proof, in the real page with a stand-in model: other words for a reminder, a day off, a pause and its end,
// the buttons when she asks until when, undo, and the pause in the Reminders window. PC and phone.
// Usage: NODE_PATH=$(npm root -g) [SHARP=1] node tests/reminder-mend-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";
const asked = [];
const app = await launch(process.argv[2] ?? "/tmp/reminder-mend", { answer: said => { asked.push(said); return "Understood."; }, native: async (command, args) => {
  if (command === "set_reminder_notices_enabled") return args.enabled;
  if (command === "schedule_reminder_notices") return { scheduled: args.notices.length, permission: "granted", whenClosed: true };
  throw new Error("Not in this stand-in");
} });
// The page's own clock: a Monday, ten in the morning.
const init = () => {
  const Real = Date, shift = new Real(2026, 11, 28, 10, 0).getTime() - Real.now();
  globalThis.Date = class extends Real { constructor(...given) { if (given.length) super(...given); else super(Real.now() + shift); } static now() { return Real.now() + shift; } };
};
const sharp = process.env.SHARP ? { deviceScaleFactor: 2 } : {};
async function run(label, options, more = {}) {
  const got = await app.open({ ...options, ...sharp }, { init, ...more }), { page, errors, shot } = got;
  const next = async act => { const before = asked.length, seen = await page.locator("#messages .message-athena").count(); await act(); await page.waitForFunction(n => document.querySelectorAll("#messages .message-athena").length > n, seen); assert.equal(asked.length, before, "she answers this without her model"); };
  const told = async (words, reply) => { await next(() => got.say(words)); assert.match(await got.lastReply(), reply, words); };
  const steps = () => page.$$eval("#messages .message:last-child .message-action-next", all => all.map(node => node.textContent));
  const press = async (name, reply) => { await next(() => page.getByRole("button", { name, exact: true }).last().click()); assert.match(await got.lastReply(), reply, name); };
  const read = async key => (await page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? "{}"), key)), once = async () => (await read("athena.reminders.v1")).reminders?.map(r => r.text) ?? [], repeats = async () => (await read("athena.routines.v1")).routines ?? [];

  await told("remind me tomorrow at 9 to call mom", /^I will remind you tomorrow at 9:00 am: call mom\./);
  await told("no, call dad, not mom", /^Changed\. I will remind you tomorrow at 9:00 am: call dad\.$/); assert.deepEqual(await once(), ["call dad"]);
  await told("undo", /^Put back\. I will remind you tomorrow at 9:00 am: call mom\.$/); assert.deepEqual(await once(), ["call mom"]);
  await told("change my mom reminder to call grandma and ask about sunday lunch", /^Changed\. I will remind you tomorrow at 9:00 am: call grandma and ask about sunday lunch\.$/i);
  await told("rename my grandma reminder to call grandma", /^Changed\. I will remind you tomorrow at 9:00 am: call grandma\.$/);
  await told("add ask about lunch to my grandma reminder", /: call grandma, and ask about lunch\.$/); await shot(`${label}-words`);
  await told("don't remind me to call grandma tomorrow", /^Cancelled\. I will not remind you tomorrow at 9:00 am: call grandma/); assert.deepEqual(await steps(), ["Put it back"]); await press("Put it back", /^Put back/);

  await told("remind me every day at 8 to take my pills", /^Every day at 8:00 am I will remind you: take my pills\./);
  await told("skip tomorrow", /^Not tomorrow: take my pills\. The next time is on Wednesday at 8:00 am\.$/); assert.deepEqual((await repeats())[0].off, [["2026-12-29", "2026-12-29"]]);
  await told("undo", /^As it was: every day at 8:00 am, take my pills\.$/); assert.equal((await repeats())[0].off, undefined);
  await told("remind me every 2 hours to drink water", /drink water/);
  await told("rename my pills reminder to take my vitamins", /^All right, every day at 8:00 am: take my vitamins\. The next time is tomorrow at 8:00 am\.$/);
  await told("pause my water reminder", /^Until when\?/); assert.deepEqual(await steps(), ["Just today", "For a week"]); await shot(`${label}-until-when`);
  await press("For a week", /^Paused until Monday, January 4: drink water\. The next time is on Monday at 9:00 am\.$/);
  await told("don't remind me to take my vitamins tomorrow", /^Not tomorrow: take my vitamins\./); await shot(`${label}-skipped`);
  await told("what are my reminders", /Every 2 hours from 9:00 am to 9:00 pm: drink water \(paused until Monday, January 4\)/i);
  await page.evaluate(() => document.querySelector("#nav-reminders").click()); await page.waitForSelector("#reminders[open]");
  const rows = await page.$$eval("#reminders [data-remind=repeats] li small", all => all.map(node => node.textContent)); assert.match(rows[0], / · not on Tuesday, December 29$/); assert.match(rows[1], / · paused until Monday, January 4$/);
  assert.deepEqual(await tooWide(page, "#reminders li, #reminders ul"), []); await shot(`${label}-window`); await page.keyboard.press("Escape");
  await told("turn my water reminder back on", /^It comes again as before: drink water\. The next time is today at 11:00 am\.$/);
  assert.deepEqual(errors, []); await page.close(); console.log(`${label}: words, undo, a day off, a pause, back on`);
}
await run("pc", { viewport: { width: 1396, height: 889 } });
await run("phone", PHONE);
await app.close();
