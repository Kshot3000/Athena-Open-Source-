// REMIND-ASK-1 browser proof, in the real page with a stand-in model: she asks for the time that is missing and takes a press
// or a short answer, shows which one to cancel, brings back what was cancelled, and says whether a reminder is set.
// Usage: NODE_PATH=$(npm root -g) [SHARP=1] node tests/remind-ask-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";
const asked = [];
const app = await launch(process.argv[2] ?? "/tmp/remind-ask", { answer: said => { asked.push(said); return "Understood."; }, native: async (command, args) => {
  if (command === "set_reminder_notices_enabled") return args.enabled;
  if (command === "schedule_reminder_notices") return { scheduled: args.notices.length, permission: "granted", whenClosed: true };
  throw new Error("Not in this stand-in");
} });
// The page's own clock: a Wednesday, half past eleven in the morning.
const init = () => {
  const Real = Date, began = Real.now(), base = new Real(2026, 11, 23, 11, 30).getTime();
  globalThis.Date = class extends Real { constructor(...given) { if (given.length) super(...given); else super(base + Real.now() - began); } static now() { return base + Real.now() - began; } };
};
const sharp = process.env.SHARP ? { deviceScaleFactor: 2 } : {}, PC = { viewport: { width: 1396, height: 889 } };
/** One window, and how to talk in it. */
async function room(options, more) {
  const got = await app.open({ ...options, ...sharp }, { init, ...more }), { page } = got;
  const next = async act => { const before = asked.length, seen = await page.locator("#messages .message-athena").count(); await act(); await page.waitForFunction(n => document.querySelectorAll("#messages .message-athena").length > n, seen); assert.equal(asked.length, before, "her model is not asked"); };
  const told = async (words, reply) => { await next(() => got.say(words)); assert.match(await got.lastReply(), reply, words); };
  const steps = () => page.$$eval("#messages .message:last-child .message-action-next", all => all.map(node => node.textContent));
  const press = async (name, reply) => { await next(() => page.getByRole("button", { name, exact: true }).last().click()); assert.match(await got.lastReply(), reply, name); };
  const held = () => page.evaluate(() => (JSON.parse(localStorage.getItem("athena.reminders.v1") ?? "{}").reminders ?? []).map(r => r.text));
  return { ...got, told, steps, press, held };
}

{ // The window of a PC.
  const { page, errors, shot, steps, told, press, held, say, lastReply } = await room(PC);
  await told("remind me later to call the bank", /When should I remind you to call the bank\?/);
  assert.deepEqual(await steps(), ["In 1 hour", "Tonight at 8", "Tomorrow at 9"]); await shot("when");
  // A half-written question in the Ask bar stays there.
  await page.fill("#prompt", "what about");
  await press("In 1 hour", /I will remind you today at 12:30 pm: call the bank\./); assert.equal(await page.inputValue("#prompt"), "what about"); await page.fill("#prompt", "");
  assert.deepEqual(await held(), ["call the bank"]);
  await told("remind me to call my mom", /When should I remind you to call your mom\?/); await told("at 3", /today at 3:00 pm: call my mom\./);
  await told("make sure I leave by 4", /When should I remind you to leave by 4\?/); assert.deepEqual(await steps(), ["15 minutes before", "30 minutes before", "1 hour before"]);
  await press("15 minutes before", /today at 3:45 pm: leave by 4\./);
  await told("remind me next week to email Sam", /Which day next week should I remind you to email Sam\?/); await press("Monday", /Monday, December 28 at 9:00 am: email Sam\./);
  // No time, and then something else: that is answered as always, and nothing is set.
  await told("remind me about the oven", /When should I remind you about the oven\?/);
  { const before = asked.length; await say("how does a kite stay up"); await page.waitForTimeout(600); assert.equal(asked.length, before + 1); assert.equal(await lastReply(), "Understood."); assert.deepEqual(await steps(), []); }
  assert.equal((await held()).length, 4);
  // Four are set. "That one" is not clear, so they are there to press.
  await told("cancel my reminder", /Which one: “call the bank”/); assert.deepEqual(await steps(), ["call the bank", "call my mom", "leave by 4", "email Sam"]); await shot("which");
  await press("call my mom", /Cancelled\. I will not remind you today at 3:00 pm: call my mom\./); assert.deepEqual(await held(), ["call the bank", "leave by 4", "email Sam"]); assert.deepEqual(await steps(), ["Put it back"]); await shot("cancelled");
  await press("Put it back", /Put back\. I will remind you today at 3:00 pm: call my mom\./); assert.equal((await held()).length, 4);
  await told("remind me every day at 8 to take my pills", /Every day at 8:00 am I will remind you/);
  await told("cancel all my reminders", /Cancelled all 4 reminders\. I will no longer repeat/); assert.deepEqual(await held(), []);
  await told("undo", /Put back, all 5\./); assert.equal((await held()).length, 4);
  // Asked after them.
  await told("did I set a reminder for the bank?", /Yes, I will remind you today at 12:30 pm: call the bank\./);
  await told("when are you reminding me about my pills", /I will remind you every day at 8:00 am: take my pills\./);
  await told("do I have a reminder about the dentist", /No, I hold no reminder about the dentist\. Tell me when, and I will set one\./); await shot("none");
  await press("Tomorrow at 9", /tomorrow at 9:00 am: the dentist\./);
  // A timer and an alarm have times to press as well.
  await told("start a timer for the pasta", /How long should the pasta timer run\?/); await press("10 minutes", /^Your pasta timer is set: 10 minutes, until/);
  await told("set a reminder", /What should I remind you of\?/); await told("never mind", /All right, no reminder\./);
  assert.deepEqual(errors, []); await page.close();
}
{ // Her brain is not running yet: she asks all the same, and the Ask button takes the answer.
  const { page, errors, told, press, held, lastReply } = await room(PC, { status: { state: "stopped" } });
  const by = async (said, reply) => { await page.fill("#prompt", said); await page.click("#send-button:enabled"); await page.waitForTimeout(400); assert.match(await lastReply(), reply, said); };
  await by("remind me later to call the bank", /When should I remind you to call the bank\?/); await by("at 3", /today at 3:00 pm: call the bank\./);
  await told("remind me soon to stretch", /When should I remind you to stretch\?/); await press("In 10 minutes", /today at 11:4\d am: stretch\./);
  assert.equal((await held()).length, 2); assert.deepEqual(errors, []); await page.close();
}
{ // In German the buttons are German, and the owner's own words stay as they are.
  const { page, errors, steps, told, press, shot } = await room({ ...PC, locale: "de-DE" }, { storage: { "athena.language.v1": "de" } });
  await told("remind me later to call the bank", /./); await page.waitForFunction(() => /In 1 Stunde/.test(document.querySelector("#messages")?.textContent)); assert.deepEqual(await steps(), ["In 1 Stunde", "Heute Abend um 20 Uhr", "Morgen um 9 Uhr"]); await shot("german");
  await press("In 1 Stunde", /call the bank/); await told("remind me tomorrow to water the plants", /water the plants/); await told("what are my reminders", /call the bank/); await told("cancel my reminder", /call the bank/); assert.deepEqual(await steps(), ["call the bank", "water the plants"]);
  await press("water the plants", /water the plants/); await page.waitForFunction(() => [...document.querySelectorAll("#messages .message-action-next")].some(b => b.textContent === "Zurückholen"));
  assert.deepEqual(errors, []); await page.close();
}
{ // On a phone the buttons fit the width.
  const { page, errors, steps, told, shot } = await room(PHONE);
  await told("remind me later to call the bank", /When should I remind you/); assert.equal((await steps()).length, 3);
  assert.ok(await page.evaluate(() => [...document.querySelectorAll("#messages .message-action-next")].every(b => { const box = b.getBoundingClientRect(); return box.left >= 0 && box.right <= innerWidth && box.height >= 24; })), "every button is in sight"); await shot("phone");
  assert.deepEqual(errors, []); await page.close();
}
await app.close(); console.log("Remind ask: every check passed.");
