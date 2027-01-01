// CALENDAR-REPEATS-1 browser proof: "soccer practice every tuesday at 5" comes
// back every Tuesday, one day can be taken out or all of them, and the form
// says how often.
// Usage: NODE_PATH=$(npm root -g) node tests/calendar-repeats-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

// Tuesday, December 22 2026, 13:05.
const clock = "{const Real=Date,shift=new Real(2026,11,22,13,5).getTime()-Real.now();globalThis.Date=class extends Real{constructor(...a){super(...(a.length?a:[Real.now()+shift]));}static now(){return Real.now()+shift;}};}";
const asked = [], app = await launch(process.argv[2] ?? "/tmp/calendar-repeats", { native: () => [], answer: prompt => { asked.push(prompt); return "Understood."; } });
for (const [label, options] of [["desktop", DESKTOP], ["phone", PHONE]]) {
  const { page, errors, shot, say, lastReply } = await app.open(options, { init: clock, storage: { "athena.world.sources.v6": "{}" } });
  const wait = ms => page.waitForTimeout(ms), tell = async (text, words) => { await say(text); await page.waitForFunction(([pattern]) => new RegExp(pattern).test([...document.querySelectorAll(".message")].at(-1)?.textContent ?? ""), [words.source]); };
  const press = text => page.locator("#calendar .cal-panel button", { hasText: text }).first().click(), kept = () => page.evaluate(() => JSON.parse(localStorage.getItem("athena.calendar.v1") ?? '{"events":[]}').events), shown = name => page.locator("#calendar .cal-column .cal-event", { hasText: name }).count();
  const week = async step => { await page.click(`#calendar [data-cal=${step}]`); await wait(150); };
  await tell("add soccer practice every tuesday at 5 to my calendar", /Soccer practice, every Tuesday from 5 pm to 6 pm\. The first one is today\./); await shot(`${label}-added`);
  await tell("only till june", /every Tuesday from 5 pm to 6 pm until May 31, 2027/); assert.equal((await kept())[0].every.until, "2027-05-31");
  await tell("put soccer game on my calendar saturday at 10", /Soccer game, on Saturday from 10 am/); await tell("n every saturday after that", /Soccer game, every Saturday from 10 am to 11 am\. The first one is on Saturday\./);
  await tell("when is my soccer practice appointment", /every Tuesday[^]*The next one is today/); await tell("whats on my calendar next week", /Tuesday[^]*Soccer practice[^]*Saturday[^]*Soccer game/); await shot(`${label}-next-week`);
  // Only next Tuesday, from the chat.
  await tell("skip soccer practice next tuesday", /Soccer practice is off your calendar on Tuesday/); await say("open my calendar"); await page.waitForSelector("#calendar[open]"); for (let steps = label === "phone" ? 7 : 1; steps--;) await week("next"); await wait(900); await shot(`${label}-skipped`);
  assert.deepEqual((await kept())[0].skip, ["2026-12-29"]); assert.equal(await shown("Soccer practice"), 0); await week("prev"); if (label === "phone") { await week("prev"); await page.locator("#calendar .cal-day").nth(1).click(); }
  // The form: another hour for all of them, then once a month.
  await page.locator("#calendar .cal-event", { hasText: "Soccer practice" }).first().click(); assert.match(await page.textContent("#calendar .cal-panel"), /Every Tuesday until May 31, 2027/); await shot(`${label}-one`); await press("Change"); await wait(150);
  const field = name => page.locator("#calendar .cal-form .sites-field", { hasText: name }); assert.equal(await field("Repeats").isVisible(), false); await field("Which ones").locator("select").selectOption("all"); assert.equal(await field("Repeats").isVisible(), true); await field("Starts").locator("input").fill("18:00"); await shot(`${label}-form`);
  assert.deepEqual(await tooWide(page, "#calendar .cal-panel"), []); await press("Save the change"); await wait(300); { const [row] = await kept(); assert.equal(new Date(row.start).getHours(), 18); assert.deepEqual([row.every.unit, row.every.until, row.skip.length], ["week", "2027-05-31", 1]); }
  // Added in the calendar itself.
  await page.fill("#calendar-quick", "Trash day every Thursday"); await page.press("#calendar-quick", "Enter"); await wait(200); assert.equal(await field("Repeats").locator("select").inputValue(), "week"); await field("Repeats").locator("select").selectOption("week2"); await press("Add it"); await wait(300);
  assert.deepEqual((await kept()).at(-1).every, { unit: "week", step: 2, days: [4] }); await shot(`${label}-week`); await page.click("#calendar [data-cal=close]");
  await say("cancel all soccer games"); await page.waitForSelector("#calendar[open] .cal-card"); await wait(150); await press("All of them"); await wait(300); assert.deepEqual((await kept()).map(e => e.title), ["Soccer practice", "Trash day"]); await page.click("#calendar [data-cal=close]");
  await tell("add mom's birthday to my calendar march 3", /Mom's birthday, every year on March 3\./); await tell("cancel that", /It is off your calendar again/); assert.equal((await kept()).length, 2);
  assert.equal(asked.length, 0, "none of this needs her model"); assert.deepEqual(errors, []); await page.close(); console.log(`${label}: repeats, ends, one taken out, all changed, all removed`);
}
await app.close(); console.log("Calendar repeats: every check passed.");
