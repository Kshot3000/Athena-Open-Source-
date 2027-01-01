// CAL-TALK-3 browser proof, in the real page with a stand-in model: her own calendar changes at once by plain sentences and one press
// takes it back, she asks which of two and when, "it" stays the same entry, and a reminder is set before something by its name.
// Usage: NODE_PATH=$(npm root -g) [SHARP=1] node tests/calendar-change-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";
const asked = [];
const app = await launch(process.argv[2] ?? "/tmp/calendar-change", { answer: said => { asked.push(said); return "Understood."; }, native: async (command, args) => {
  if (command === "calendar_links") return [];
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
/** One window, how to talk in it, its buttons, and what is held. */
async function room(options, more) {
  const got = await app.open({ ...options, ...sharp }, { init, ...more }), { page } = got;
  const next = async (act, reply, name) => { const seen = await page.locator("#messages .message-athena").count(); await act(); await page.waitForFunction(n => document.querySelectorAll("#messages .message-athena").length > n, seen); await page.waitForTimeout(120); if (reply) assert.match(await got.lastReply(), reply, name); };
  const type = async words => { await page.fill("#prompt", words); await page.click("#send-button:enabled"); };
  const told = async (words, reply) => { const before = asked.length; await next(() => type(words), reply, words); assert.equal(asked.length, before, `${words}: without her model`); };
  const hers = async words => { const before = asked.length; await next(() => type(words), /Understood\./, words); assert.equal(asked.length, before + 1, words); };
  const steps = () => page.$$eval("#messages .message:last-child .message-action-next", all => all.map(node => node.textContent));
  const press = (name, reply) => next(() => page.getByRole("button", { name, exact: true }).last().click(), reply, name);
  const held = () => page.evaluate(() => (JSON.parse(localStorage.getItem("athena.calendar.v1") ?? "{}").events ?? []).map(e => `${e.title} ${new Date(e.start).getDate()}. ${new Date(e.start).getHours()}`).sort());
  const reminders = () => page.evaluate(() => (JSON.parse(localStorage.getItem("athena.reminders.v1") ?? "{}").reminders ?? []).map(r => `${r.text.slice(0, 12).toLowerCase()} ${new Date(r.due).getDate()}. ${new Date(r.due).getHours()}`));
  return { ...got, told, hers, steps, press, held, reminders };
}

{ // The window of a PC.
  const { page, errors, shot, told, hers, steps, press, held, reminders } = await room(PC);
  for (const said of ["add dentist friday at 2", "add team meeting today at 3", "add budget meeting monday at 2", "add lunch with Mara friday at noon"]) await told(said, /It is on your calendar/);
  // A reminder before it, by its name. It moves along, and goes and comes back with it.
  await told("remind me an hour before the dentist", /I will remind you Friday, December 25 at 1:00 pm/); await told("push the dentist back an hour", /^Changed\. It is on your calendar: Dentist, on Friday from 3 pm to 4 pm\. The reminder moved along with it\.$/); assert.deepEqual(await reminders(), ["dentist (fri 25. 14"]); assert.deepEqual(await steps(), ["Change it back"]);
  await press("Change it back", /^Changed back\. It is on your calendar: Dentist, on Friday from 2 pm to 3 pm\.$/); assert.deepEqual(await reminders(), ["dentist (fri 25. 13"]);
  await told("cancel the dentist", /^It is off your calendar: Dentist, on Friday from 2 pm to 3 pm\. I took away the reminder for it too\. I only took it off here\. Cancelling it with them is still up to you\.$/); assert.deepEqual(await reminders(), []); await shot("cancelled");
  await told("undo", /^Put back\. It is on your calendar: Dentist/); assert.deepEqual(await reminders(), ["dentist (fri 25. 13"]);
  // "It" stays the same entry.
  await told("make it 30 minutes", /from 2 pm to 2:30 pm/); await told("rename it to Dr. Lee", /^Changed\. It is on your calendar: Dr\. Lee, on Friday from 2 pm to 2:30 pm/); await told("it's at Rosa's", /at Rosa's/); await told("what time was that again", /^Dr\. Lee, on Friday from 2 pm to 2:30 pm/);
  // Two meetings: she asks which. A half-written question in the Ask bar stays there.
  await told("cancel the meeting", /^I found more than one\. Which do you mean\?/); assert.deepEqual(await steps(), ["Team meeting", "Budget meeting"]); await shot("which");
  await page.fill("#prompt", "what about"); await press("Budget meeting", /^It is off your calendar: Budget meeting, on Monday/); assert.equal(await page.inputValue("#prompt"), "what about"); await page.fill("#prompt", "");
  // When should it be?
  await told("reschedule the team meeting", /^When should it be\? Now it is Team meeting, today from 3 pm to 4 pm\.$/); assert.deepEqual(await steps(), ["1 hour later", "The next day", "A week later"]); await shot("when"); await press("The next day", /Team meeting, tomorrow from 3 pm to 4 pm/);
  await told("reschedule the team meeting", /^When should it be\?/); await told("monday at 9", /Team meeting, on Monday from 9 am to 10 am/); await told("the team meeting got moved to 10", /Team meeting, on Monday from 10 am to 11 am/);
  // A whole day: what is there first, and nothing goes before a yes.
  await told("clear my friday", /^You have 2 things on Friday:[\s\S]*Should I take them off\?$/); assert.equal((await held()).length, 3); assert.deepEqual(await steps(), ["Take them off"]); await shot("clear");
  await press("Take them off", /^All 2 are off your calendar on Friday\.$|^Both are off your calendar on Friday\.$/); assert.deepEqual(await held(), ["Team meeting 28. 10"]); assert.deepEqual(await steps(), ["Put them back"]); await press("Put them back", /^Put back, (?:all 2|both)\.$/); assert.equal((await held()).length, 3);
  // These only sound like it.
  for (const words of ["the light is off", "make it shorter", "cancel my netflix"]) await hers(words);
  assert.equal((await held()).length, 3); assert.deepEqual(errors, []); await page.close();
}
{ // Her brain is not running: it changes all the same.
  const { page, errors, told, held } = await room(PC, { status: { state: "stopped" } });
  await told("add dentist friday at 2", /Dentist/); await told("move the dentist to 4", /Changed\./); await told("the dentist was cancelled", /^It is off your calendar: Dentist, on Friday from 4 pm to 5 pm\.$/); assert.deepEqual(await held(), []); assert.deepEqual(errors, []); await page.close();
}
{ // In German the buttons are German, and the names stay as they are.
  const { page, errors, told, steps } = await room({ ...PC, locale: "de-DE" }, { storage: { "athena.language.v1": "de" } }), shows = text => page.waitForFunction(text => [...document.querySelectorAll("#messages .message-action-next")].some(b => b.textContent === text), text);
  await told("add team meeting today at 3", null); await told("add budget meeting monday at 2", null); await told("cancel the meeting", null); assert.deepEqual(await steps(), ["Team meeting", "Budget meeting"]); await told("the first one", null); await shows("Zurückholen"); await told("reschedule the budget meeting", null); await shows("1 Stunde später"); assert.deepEqual(errors, []); await page.close();
}
{ // On a phone the buttons fit the width.
  const { page, errors, told, steps, shot } = await room(PHONE);
  await told("add dentist friday at 2", /Dentist/); await told("reschedule the dentist", /When should it be/); assert.equal((await steps()).length, 3); assert.deepEqual(await tooWide(page, "#messages .message, #messages .message-action-next"), []); await shot("phone"); assert.deepEqual(errors, []); await page.close();
}
for (const [name, options] of [["pc", PC], ["phone", PHONE]]) { // CAL-HOUR-1: by the hour, with another meeting on the same day.
  const { page, errors, shot, told, steps, press, held } = await room(options);
  for (const said of ["add dentist today at 3", "add meeting with Bob today at 5", "add flight to Denver saturday at 9:30am"]) await told(said, /It is on your calendar/);
  await told("when is my 3pm", /^Dentist, today from 3 pm to 4 pm\.$/); await told("move my 3pm meeting to 4", /^Changed\. It is on your calendar: Dentist, today from 4 pm to 5 pm\.$/); await told("push it back 30 minutes", /from 4:30 pm to 5:30 pm\. That is at the same time as Meeting with Bob/); await press("Change it back", /Dentist, today from 4 pm to 5 pm/);
  await told("cancel my 4pm appointment", /^It is off your calendar: Dentist, today/); assert.deepEqual(await held(), ["Flight to Denver 26. 9", "Meeting with Bob 23. 17"]); await press("Put it back", /^Put back\./);
  await told("add 30 minutes to my meeting", /Meeting with Bob, today from 5 pm to 6:30 pm/); await told("my flight is delayed by 2 hours", /Flight to Denver, on Saturday from 11:30 am/); await told("the dentist moved my appointment to monday", /Dentist, on Monday from 4 pm to 5 pm/); await shot(`hour-${name}`);
  await told("remind me to call Mom today at 2pm", /I will remind you/); await told("cancel my 2pm", /^There is nothing at 2 pm on your calendar today or tomorrow\. There is a reminder today at that hour: call Mom\.$/); await told("cancel my 11:30", /The next thing at that hour is Flight to Denver/); await told("cancel it", /off your calendar: Flight to Denver/); await shot(`hour-none-${name}`);
  assert.equal((await steps()).length, 1); assert.deepEqual(await tooWide(page, "#messages .message, #messages .message-action-next"), []); assert.deepEqual(errors, []); await page.close();
}
await app.close(); console.log("Calendar change: every check passed.");
