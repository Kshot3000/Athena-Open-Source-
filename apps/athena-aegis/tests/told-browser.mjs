// TOLD-SUMS-1 and TOLD-DATES-1 browser proof, in the real page on a PC and a phone: a talk of four people, one sentence after the other,
// with a model that says one fixed word. Only what is told in passing may reach it, and nothing told in passing is kept before the yes.
// Usage: NODE_PATH=$(npm root -g) node tests/told-browser.mjs [output folder]   (ONLY=phone or desktop)
import assert from "node:assert/strict";
import { join } from "node:path";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const TWO = "I have a chem midterm on the 14th and a history paper due the 19th";
const TALKS = {
  sums: [["Marcus works Monday to Friday 9 to 5:30 with half an hour lunch, how many hours is that", /40 hours/], ["at 17 an hour what does he get", /\$680/], ["what about after 22% tax", /\$530\.40/]],
  dates: [[TWO, /in 9 days[\s\S]*Shall I put them on your calendar\?/], ["remind me to start the paper 3 days before", /January 16/], ["remind me to start studying a week before", /January 7/], ["remind me the day before", /January 13/], ["put them on my calendar", /on your calendar/]],
  baby: [["my baby's temperature is 100.8", /[Uu]nder 3 months/]],
  leave: [["I need to be at the airport by 4 and it takes an hour to get there", /3:00 pm/], ["remind me then", /3:00 pm: leave/]],
  parent: [["dad fell yesterday but he says he's fine", /blood thinner/], ["he's on blood thinners", /emergency room/], ["he has a headache now", /911/]],
  refill: [["the pharmacy gave us 90 pills and she takes 2 a day, when do we run out", /45 days/], ["remind me a week before", /get the refill/]],
  hotel: [["the hotel is 139 a night for 4 nights plus 14% tax", /\$633\.84/], ["split it with my sister", /\$316\.92/]],
  office: [["I have a 9:30 with Dana and a 2pm with the design team tomorrow", /design team/], ["what time is my first meeting tomorrow", /Dana[\s\S]*9:30 am/], ["push the 2pm to 3", /3 pm/]],
  pill: [["remind me every day at 8 am to take my pill", /Every day at 8:00/], ["I took it", /you took your pill/], ["did I take it today", /^Yes/]],
  list: [["put laundry, groceries and call mom on my to do list", /“laundry”, “groceries” and “call mom”/]],
  jumps: [["we have 14 people coming for a cookout saturday at 4", /her model/], ["how many burgers do I need", /18 burgers/], ["add that to my shopping list", /18 burgers/], ["what's 14 times 12", /168/], ["and buns", /I put buns/], ["put the cookout on my calendar", /Cookout, on Saturday from 4 pm/], ["add a meeting with Tom saturday at 2", /Meeting with Tom/], ["how much time do I have between them", /1 hour[\s\S]*Cookout begins at 4 pm/], ["take the buns off again", /buns off your shopping list/]],
  sign: [["make a sign that says closed Monday for inventory", /Here it is/], ["make the letters red", /letters are red/], ["add back Tuesday at 9", /Back Tuesday at 9/]],
};
const clock = `{const R=Date,off=${Date.parse("2027-01-05T10:05:00-06:00")}-R.now();class D extends R{constructor(...a){a.length?super(...a):super(R.now()+off)}static now(){return R.now()+off}}globalThis.Date=D}`;
const out = process.argv[2] ?? "/tmp/told", app = await launch(out, { answer: () => "her model" });
await Promise.all(Object.entries({ desktop: DESKTOP, phone: PHONE }).filter(([name]) => !process.env.ONLY || process.env.ONLY === name).map(async ([name, device]) => {
  const { page, errors, context } = await app.open({ ...device, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { init: clock, storage: { "athena.sounds.v1": "off" } }); await page.waitForTimeout(1500);
  const shut = () => page.evaluate(() => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); });
  for (const [talk, lines] of Object.entries(TALKS)) {
    await shut(); await page.evaluate(() => document.getElementById("new-chat").click()); await page.waitForFunction(() => !document.querySelector("#messages .message"));
    for (const [ask, form] of lines) {
      // The sign opens a moment after her answer, and takes along what is being typed.
      if (ask === "make the letters red") await page.waitForSelector("dialog[open]");
      await shut(); const before = await page.locator("#messages .message").count(); await page.fill("#prompt", ask); await page.press("#prompt", "Enter");
      await page.waitForFunction(([count, source, flags]) => { const all = [...document.querySelectorAll("#messages .message .message-content")]; return all.length > count + 1 && new RegExp(source, flags).test(all.at(-1).textContent.trim()); }, [before, form.source, form.flags], { timeout: 12_000 })
        .catch(async () => assert.fail(`${name}: ${ask}\n${await page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent)}`));
    }
    if (talk === "sign") await page.waitForTimeout(700); await page.screenshot({ path: join(out, `${name}-${talk}.png`) });
  }
  assert.deepEqual(errors, [], name); await context.close(); console.log(`${name}: four people's sums, dates, pill, list, sign and a chat that jumps, none of it by her model`);
}));
await app.close();
