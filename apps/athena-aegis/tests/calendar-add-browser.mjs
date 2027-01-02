// CAL-TALK-2 browser proof, in the real page with a stand-in model: something goes on the calendar the way people say it, and one
// press under the answer (or "undo") takes the change back. What only sounds like an entry still reaches her model.
// Usage: NODE_PATH=$(npm root -g) [SHARP=1] node tests/calendar-add-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";
const asked = [];
const app = await launch(process.argv[2] ?? "/tmp/calendar-add", { answer: said => { asked.push(said); return "Understood."; }, native: async (command, args) => {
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
/** One window, how to talk in it, its buttons, and what the calendar holds. */
async function room(options, more) {
  const got = await app.open({ ...options, ...sharp }, { init, ...more }), { page } = got;
  const next = async (act, reply, name) => { const seen = await page.locator("#messages .message-athena").count(); await act(); await page.waitForFunction(n => document.querySelectorAll("#messages .message-athena").length > n, seen); await page.waitForTimeout(120); if (reply) assert.match(await got.lastReply(), reply, name); };
  const told = async (words, reply) => { const before = asked.length; await next(async () => { await page.fill("#prompt", words); await page.click("#send-button:enabled"); }, reply, words); assert.equal(asked.length, before, `${words}: without her model`); };
  const hers = async words => { const before = asked.length; await next(async () => { await page.fill("#prompt", words); await page.click("#send-button:enabled"); }, /Understood\./, words); assert.equal(asked.length, before + 1, words); };
  const steps = () => page.$$eval("#messages .message:last-child .message-action-next", all => all.map(node => node.textContent));
  const press = (name, reply) => next(() => page.getByRole("button", { name, exact: true }).last().click(), reply, name);
  const held = () => page.evaluate(() => (JSON.parse(localStorage.getItem("athena.calendar.v1") ?? "{}").events ?? []).map(e => `${e.title} ${e.allDay ? e.start : new Date(e.start).getHours()}`));
  return { ...got, told, hers, steps, press, held };
}

{ // The window of a PC.
  const { page, errors, shot, told, hers, steps, press, held } = await room(PC);
  await told("add dentist friday at 2", /^It is on your calendar: Dentist, on Friday from 2 pm to 3 pm\.$/); assert.deepEqual(await steps(), ["Take it off"]);
  // A half-written question in the Ask bar stays there.
  await page.fill("#prompt", "what about"); await press("Take it off", /^It is off your calendar again: Dentist, on Friday/); assert.equal(await page.inputValue("#prompt"), "what about"); await page.fill("#prompt", "");
  assert.deepEqual(await held(), []); assert.deepEqual(await steps(), ["Put it back"]); await press("Put it back", /^Put back\. It is on your calendar: Dentist, on Friday from 2 pm to 3 pm\.$/); assert.deepEqual(await held(), ["Dentist 14"]);
  // Told in passing. Her answer says what she did, and which hour she took.
  await told("I have lunch with Mara tomorrow", /^I put it on your calendar: Lunch with Mara, tomorrow from 12 pm to 1 pm\. You named no hour, so I took 12 pm\. Say “at 1” if it is another one\.$/); await shot("told");
  await told("at 1", /^Changed\. It is on your calendar: Lunch with Mara, tomorrow from 1 pm to 2 pm\.$/); assert.deepEqual(await steps(), ["Change it back"]); await told("undo", /^Changed back\. It is on your calendar: Lunch with Mara, tomorrow from 12 pm to 1 pm\.$/);
  await told("block off friday afternoon", /Busy, on Friday from 12 pm to 6 pm\. That is at the same time as Dentist/); await press("Take it off", /off your calendar again/);
  // What is missing is asked for.
  await told("add haircut to my calendar", /^When is it\? Say it like “Friday at 3 pm”\.$/); await told("saturday at 10", /^It is on your calendar: Haircut, on Saturday from 10 am to 11 am\.$/); await told("add haircut saturday at 10", /^That is already on your calendar: Haircut/); assert.deepEqual(await steps(), []);
  await hers("the dentist told me something odd"); await told("add it to my calendar", /^What should I put on your calendar\?/); await told("never mind", /^All right, your calendar stays as it was\.$/);
  await told("add gym every monday at 6", /Gym, every Monday from 6 pm to 7 pm\. The first one is on Monday\.$/); await told("cancel that", /off your calendar again/);
  await told("vacation january 5 to 9", /Vacation, from Tuesday, January 5 to Saturday, January 9, 2027\.$/); await told("book the vet for monday at 9", /Vet, on Monday from 9 am to 10 am\. I only wrote it down\. Booking it with them is still up to you\.$/); await shot("added");
  assert.deepEqual((await held()).sort(), ["Dentist 14", "Haircut 10", "Lunch with Mara 12", "Vacation 2027-01-05", "Vet 9"]);
  // The field in the calendar itself reads the same words.
  await page.evaluate(() => document.querySelector("#nav-calendar").click()); await page.waitForSelector("#calendar[open]"); await page.fill("#calendar form input", "trip to Denver june 5 to 9"); await page.keyboard.press("Enter"); await page.waitForSelector("#calendar .cal-form input[type=date]");
  assert.deepEqual(await page.$$eval("#calendar .cal-form input[type=date]", all => all.slice(0, 2).map(node => node.value)), ["2027-06-05", "2027-06-09"]); assert.equal(await page.inputValue("#calendar .cal-form input:not([type])", { timeout: 1000 }).catch(() => page.inputValue("#calendar .cal-form input[type=text]")), "Trip to Denver"); await shot("field");
  await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await page.waitForFunction(() => !document.querySelector("#calendar").open);
  // These only sound like one.
  await told("I have a meeting with my boss tomorrow and I'm nervous", /first sentence by heart/); for (const words of ["I'm going to bed at 10", "breakfast at 8 is the healthiest"]) await hers(words);
  await told("add milk", /milk on your shopping list/); assert.equal((await held()).length, 5);
  assert.deepEqual(errors, []); await page.close();
}
{ // Her brain is not running: it goes on the calendar all the same.
  const { page, errors, told, held } = await room(PC, { status: { state: "stopped" } });
  await told("team meeting today at 3pm", /Team meeting, today from 3 pm to 4 pm/); await told("undo", /off your calendar again/); assert.deepEqual(await held(), []); assert.deepEqual(errors, []); await page.close();
}
{ // In German the button is German.
  const { page, errors, told, steps } = await room({ ...PC, locale: "de-DE" }, { storage: { "athena.language.v1": "de" } });
  await told("add dentist friday at 2", null); await page.waitForFunction(() => [...document.querySelectorAll("#messages .message-action-next")].some(b => b.textContent === "Entfernen")); await told("actually it's saturday", null); await page.waitForFunction(() => [...document.querySelectorAll("#messages .message-action-next")].some(b => b.textContent === "Zurückändern")); assert.equal((await steps()).length, 1);
  assert.deepEqual(errors, []); await page.close();
}
{ // On a phone the answer and its button fit the width.
  const { page, errors, told, steps, shot } = await room(PHONE);
  await told("I have lunch with Mara tomorrow", /I put it on your calendar/); assert.deepEqual(await steps(), ["Take it off"]); assert.deepEqual(await tooWide(page, "#messages .message, #messages .message-action-next"), []); await shot("phone");
  assert.deepEqual(errors, []); await page.close();
}
await app.close(); console.log("Calendar add: every check passed.");
