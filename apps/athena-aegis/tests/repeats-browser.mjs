// REPEAT-1 browser proof, in the real page with a stand-in model: reminders that repeat the way people say it, buttons for a missing day,
// short sentences that change or bring back one, what a ringing one takes, and the same choices in the Reminders window.
// Usage: NODE_PATH=$(npm root -g) [SHARP=1] node tests/repeats-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";
const asked = [];
const app = await launch(process.argv[2] ?? "/tmp/repeats", { answer: said => { asked.push(said); return "Understood."; }, native: async (command, args) => {
  if (command === "set_reminder_notices_enabled") return args.enabled;
  if (command === "schedule_reminder_notices") return { scheduled: args.notices.length, permission: "granted", whenClosed: true };
  throw new Error("Not in this stand-in");
} });
// The page's own clock: a Wednesday, half past eleven in the morning. It can be moved on.
const init = () => {
  const Real = Date; let shift = new Real(2026, 11, 23, 11, 30).getTime() - Real.now(); globalThis.skip = ms => { shift += ms; };
  globalThis.Date = class extends Real { constructor(...given) { if (given.length) super(...given); else super(Real.now() + shift); } static now() { return Real.now() + shift; } };
};
const sharp = process.env.SHARP ? { deviceScaleFactor: 2 } : {}, PC = { viewport: { width: 1396, height: 889 } };
/** One window, and how to talk in it. Nothing here may reach her model. */
async function room(options, more) {
  const got = await app.open({ ...options, ...sharp }, { init, ...more }), { page } = got;
  const next = async act => { const before = asked.length, seen = await page.locator("#messages .message-athena").count(); await act(); await page.waitForFunction(n => document.querySelectorAll("#messages .message-athena").length > n, seen); assert.equal(asked.length, before, "she answers this without her model"); };
  const told = async (words, reply) => { await next(() => got.say(words)); assert.match(await got.lastReply(), reply, words); };
  const steps = () => page.$$eval("#messages .message:last-child .message-action-next", all => all.map(node => node.textContent));
  const press = async (name, reply) => { await next(() => page.getByRole("button", { name, exact: true }).last().click()); assert.match(await got.lastReply(), reply, name); };
  const read = key => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? "{}"), key);
  const held = async () => (await read("athena.reminders.v1")).reminders?.map(r => r.text) ?? [], repeats = async () => (await read("athena.routines.v1")).routines ?? [];
  return { ...got, told, steps, press, held, repeats };
}

async function chat() {
  const { page, errors, shot, steps, told, press, held, repeats } = await room(PC);
  await told("remind me every month to pay the rent", /^On which day of the month should I remind you to pay the rent\?$/);
  assert.deepEqual(await steps(), ["The 1st", "The 15th", "The last day"]); await shot("which-day");
  await page.fill("#prompt", "what about"); await press("The 1st", /^On the 1st of every month at 9:00 am I will remind you: pay the rent\. The first time is on Friday, January 1 at 9:00 am\./);
  assert.equal(await page.inputValue("#prompt"), "what about", "a half-written question stays"); await page.fill("#prompt", ""); await shot("monthly");
  // Changed in a few words, and back.
  await told("make it the 5th", /^All right, on the 5th of every month at 9:00 am: pay the rent\. The next time is on Tuesday, January 5/); await told("undo", /^As it was: on the 1st of every month at 9:00 am, pay the rent\.$/);
  await told("at 6pm", /on the 1st of every month at 6:00 pm/); assert.equal((await repeats()).length, 1);
  await told("cancel that", /^Cancelled\. I will no longer remind you on the 1st of every month at 6:00 pm: pay the rent\.$/); assert.deepEqual(await repeats(), []); assert.deepEqual(await steps(), ["Put it back"]);
  await press("Put it back", /^Put back\. It repeats as before\.$/); assert.equal((await repeats()).length, 1);
  // It may have been meant once.
  await told("remind me on the 15th of the month to call the bank", /every month at 9:00 am I will remind you: call the bank.*say “just once”/); assert.deepEqual(await steps(), ["Just once"]); await shot("just-once");
  await press("Just once", /I will remind you Friday, January 15 at 9:00 am: call the bank\./); assert.deepEqual(await held(), ["call the bank"]); assert.equal((await repeats()).length, 1);
  await told("make that every month", /^On the 15th of every month at 9:00 am I will remind you: call the bank/); assert.deepEqual(await held(), []); await told("undo", /^It is a single reminder again, Friday, January 15 at 9:00 am: call the bank\.$/); assert.deepEqual(await held(), ["call the bank"]); assert.equal((await repeats()).length, 1);
  await told("remind me twice a week to work out", /^Which two days should I remind you to work out\?$/); await told("never mind", /^All right, no reminder\.$/);
  await told("remind me twice a week to work out", /^Which two days/); await told("tuesdays and saturdays at 7am", /^Every Tuesday and Saturday at 7:00 am I will remind you: work out\./);
  await told("cancel all my routines", /^Cancelled all your routines \(2\)\.$/); assert.deepEqual(await steps(), ["Put them back"]); await press("Put them back", /^Put back/); assert.equal((await repeats()).length, 2); await told("cancel all my routines", /^Cancelled/);
  // Every two hours: it rings in few words, and what is said then is about this one or about all.
  await told("remind me every 2 hours to drink water", /^Every 2 hours from 9:00 am to 9:00 pm I will remind you: drink water\. The first time is today at 1:00 pm\./); await told("from 8 to 6", /every 2 hours from 8:00 am to 6:00 pm: drink water\. The next time is today at 12:00 pm\./);
  const rings = async () => { await page.evaluate(() => skip(2 * 3_600_000)); await page.waitForFunction(() => /^You asked me to remind you: drink water\./.test([...document.querySelectorAll("#messages .message-athena .message-content")].at(-1)?.textContent.trim() ?? ""), null, { timeout: 25_000 }); };
  await rings(); await shot("rings"); await told("not on weekends", /^All right, every weekday, every 2 hours from 8:00 am to 6:00 pm: drink water\./);
  await rings(); await told("stop that", /^Cancelled\. I will no longer remind you every weekday, every 2 hours/); assert.deepEqual(await repeats(), []); assert.deepEqual(await steps(), ["Put it back"]);
  // A look-up can repeat like that too.
  await told("tell me the news on the first monday of every month at 8", /^On the first Monday of every month at 8:00 am I will do this by myself: the news\./);
  assert.deepEqual(errors, []); await page.close(); console.log("chat: asked, pressed, changed, undone, rang, stopped");
}
async function form(label, options, more = {}) {
  const { page, errors, shot, repeats, held } = await room(options, more);
  await page.evaluate(() => document.querySelector("#nav-reminders").click()); await page.waitForSelector("#reminders[open]");
  const type = async line => { await page.fill("[data-remind=what]", line); return page.evaluate(() => { const of = name => document.querySelector(`[data-remind=${name}]`); return [of("day").value, of("time").value, of("repeat").selectedOptions[0].value, of("status").textContent]; }); };
  // On a phone the day and the time lie under the line that says when.
  const byHand = async () => { if (!await page.isVisible("[data-remind=day]")) await page.click("[data-remind=when]"); };
  const add = async () => { await page.click("[data-remind=add] [type=submit]"); assert.equal(await page.inputValue("[data-remind=what]"), "", await page.textContent("[data-remind=status]")); };
  assert.deepEqual((await type("pay the rent on the 1st of every month")).slice(0, 3), ["2027-01-01", "09:00", "month"]); await shot(`${label}-month`); await add();
  assert.deepEqual((await type("recycling every other thursday at 7")).slice(0, 3), ["2026-12-24", "07:00", "week2"]); await add();
  assert.deepEqual(await type("drink water every 2 hours"), ["2026-12-23", "13:00", "own", "Every 2 hours from 9:00 am to 9:00 pm"]); assert.equal(await page.locator("[data-remind=repeat] option:not([hidden])").count(), 8); await shot(`${label}-own`); await add();
  assert.equal(await page.locator("[data-remind=repeat] option:not([hidden])").count(), 7, "only for a line that needs it");
  // By hand, without a word about when.
  await type("renew my passport"); await byHand(); await page.fill("[data-remind=day]", "2027-03-03"); await page.fill("[data-remind=time]", "10:00"); await page.selectOption("[data-remind=repeat]", "year"); await add();
  // Another time by hand turns what was read into a plain one.
  await type("stretch every 30 minutes from 9 to 5"); await byHand(); await page.fill("[data-remind=time]", "16:00"); await page.dispatchEvent("[data-remind=time]", "change"); assert.equal(await page.inputValue("[data-remind=repeat]"), ""); await add(); assert.deepEqual(await held(), ["stretch"]);
  assert.deepEqual((await repeats()).map(r => [r.text, r.every?.unit, r.times.length]), [["pay the rent", "month", 1], ["recycling", "week", 1], ["drink water", undefined, 7], ["renew my passport", "year", 1]]);
  await page.locator("#routine-list").scrollIntoViewIfNeeded(); assert.match(await page.textContent("#routine-list"), /every year on March 3 at 10:00 am/); await shot(`${label}-list`);
  assert.deepEqual(await tooWide(page), []); assert.deepEqual(errors, []); await page.close(); console.log(`${label}: the window takes the same`);
}
/** REMIND-OFFER-1: told in passing, it goes to her model, and one press or "yes, remind me" makes a reminder of it. */
async function offer() {
  const { page, errors, shot, say, lastReply, steps, press, told, held, repeats } = await room(PC), tells = async words => { const before = asked.length; await say(words); await page.waitForFunction(() => /Understood\./.test([...document.querySelectorAll("#messages .message-content")].at(-1)?.textContent ?? "") && !document.querySelector("#messages .message:last-child .message-action-next:disabled")); assert.equal(asked.length, before + 1, "her model answers it"); assert.equal(await lastReply(), "Understood."); };
  await tells("I need to water the plants every Sunday"); await page.waitForFunction(() => document.querySelector("#messages .message:last-child .message-action-next")); assert.deepEqual(await steps(), ["Remind me"]); await shot("offer");
  await press("Remind me", /^Every Sunday at 9:00 am I will remind you: water the plants\./); assert.equal((await repeats()).length, 1);
  await told("My car payment is due Friday", /Shall I put it on your calendar\?$/); await told("yes, remind me", /Friday.* at 9:00 am: car payment due\./); assert.deepEqual(await held(), ["car payment due"]);
  await tells("I have to work every Saturday"); await page.waitForTimeout(400); assert.deepEqual(await steps(), []);
  assert.deepEqual(errors, []); await page.close(); console.log("offer: one press, or yes");
}
async function german() {
  const { page, errors, steps, say } = await room(PC, { storage: { "athena.language.v1": "de" } });
  await say("remind me twice a week to work out"); await page.waitForFunction(() => document.querySelectorAll("#messages .message:last-child .message-action-next").length === 2);
  assert.deepEqual(await steps(), ["Montag und Donnerstag", "Dienstag und Freitag"]); await page.locator("#messages .message:last-child .message-action-next").first().click(); await page.waitForFunction(() => JSON.parse(localStorage.getItem("athena.routines.v1") ?? "{}").routines?.length === 1);
  await page.evaluate(() => document.querySelector("#nav-reminders").click()); assert.deepEqual((await page.$$eval("[data-remind=repeat] option", all => all.map(o => o.textContent))).slice(4), ["Alle 2 Wochen", "Jeden Monat", "Jedes Jahr", "Wie geschrieben"]);
  assert.match(await page.textContent("[data-remind=repeats] li small"), /^Jede Woche: Montag und Donnerstag, 9:00$/);
  assert.deepEqual(errors, []); await page.close(); console.log("German: buttons and choices");
}
const only = (process.env.ONLY ?? "chat,offer,desktop,phone,german").split(",");
if (only.includes("chat")) await chat();
if (only.includes("offer")) await offer();
await Promise.all([only.includes("desktop") && form("desktop", PC), only.includes("phone") && form("phone", PHONE), only.includes("german") && german()]);
await app.close(); console.log("Repeating reminders: every check passed.");
