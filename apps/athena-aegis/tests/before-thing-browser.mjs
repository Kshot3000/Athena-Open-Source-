// REMIND-BEFORE-1 browser proof, in the real page with a stand-in model: a reminder set before something rings before it,
// takes the hour that was said or the one on the calendar, and asks for the hour when neither is there.
// Usage: NODE_PATH=$(npm root -g) [SHARP=1] node tests/before-thing-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";
const asked = [], app = await launch(process.argv[2] ?? "/tmp/before-thing", { answer: said => { asked.push(said); return "Understood."; } });
// The page's own clock: a Wednesday, half past eleven in the morning.
const init = () => {
  const Real = Date, began = Real.now(), base = new Real(2026, 11, 23, 11, 30).getTime();
  globalThis.Date = class extends Real { constructor(...given) { if (given.length) super(...given); else super(base + Real.now() - began); } static now() { return base + Real.now() - began; } };
};
const sharp = process.env.SHARP ? { deviceScaleFactor: 2 } : {};
for (const [name, options] of [["pc", { viewport: { width: 1396, height: 889 } }], ["phone", PHONE]]) {
  const got = await app.open({ ...options, ...sharp }, { init }), { page, errors, shot } = got;
  const told = async (words, reply) => { const seen = await page.locator("#messages .message-athena").count(); await got.say(words); await page.waitForFunction(n => document.querySelectorAll("#messages .message-athena").length > n, seen); assert.match(await got.lastReply(), reply, words); };
  await told("remind me an hour before my flight tomorrow at 7am", /tomorrow at 6:00 am: flight \(Thursday, December 24 at 7:00 AM\)/);
  await told("my meeting is at 4, remind me 15 minutes before", /today at 3:45 pm: meeting/);
  await told("remind me an hour before my interview tomorrow", /^What time is your interview tomorrow\?$/); await shot(`${name}-asks`);
  await told("at 3", /tomorrow at 2:00 pm: interview \(Thursday, December 24 at 3:00 PM\)/); await shot(`${name}-set`);
  await told("remind me the day before the dentist", /^What day is the dentist\?$/); await told("never mind", /All right, no reminder\./);
  await told("dentist january 8 at 9am put it on my calendar", /on your calendar: Dentist/);
  await told("remind me an hour before the dentist to brush my teeth", /Friday, January 8 at 8:00 am: brush my teeth \(Dentist, Friday, January 8 at 9:00 AM\)/);
  await told("push the dentist back an hour", /from 10 am to 11 am/);
  await told("remind me every monday an hour before my 6pm class", /Every Monday at 5:00 pm/i);
  await told("remind me a day before and an hour before my exam on january 20 at 10am", /January (?:19|20) at 9:00 am: exam/);
  // One sentence, two things: the entry on the calendar and the reminder before it.
  await told("add haircut on january 12 at 3 and remind me an hour before", /January 12 at 2:00 pm: haircut/i);
  await told("when is my haircut", /January 12/);
  // What Aegis or the password rule stops is refused before she asks anything.
  { const seen = await page.locator("#messages .message-athena").count(); await got.say("remind me an hour before my password is hunter2x9"); await page.waitForTimeout(500); assert.equal(await page.locator("#messages .message-athena").count(), seen); await page.fill("#prompt", ""); }
  await page.waitForFunction(() => (JSON.parse(localStorage.getItem("athena.reminders.v1") ?? "{}").reminders ?? []).length === 7);
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("athena.reminders.v1")).reminders.map(r => { const d = new Date(r.due); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${d.getMinutes()} ${r.text.split(" (")[0].toLowerCase()}`; })), ["12/23 15:45 meeting", "12/24 6:0 flight", "12/24 14:0 interview", "1/8 9:0 brush my teeth", "1/12 14:0 haircut", "1/19 9:0 exam", "1/20 9:0 exam"]);
  assert.deepEqual(asked, [], "none of it went to her model"); assert.deepEqual(errors, []); await page.close();
}
await app.close?.();
console.log("before-thing: passed");
