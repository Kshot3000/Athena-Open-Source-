// SUM-REAL-1 browser proof: sums, units, money and dates, with the short sentence after the answer, on a PC and on a phone.
// Her model is a stand-in with one fixed answer: where it shows, the app let a sentence go.
// Usage: NODE_PATH=$(npm root -g) node tests/sum-real-browser.mjs [folder]   (ONLY=pc|phone)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const TALKS = {
  table: [["my bill is 64.50 how much should i tip", /^A 20% tip on \$64\.50 is \$12\.90/], ["split between 4", /\$19\.35 each/], ["make it 25 percent", /\$20\.16 each/], ["round it up", /^\$21\.00 each/], ["what's the weather like on mars", /./], ["how much does each person pay", /\$20\.16 each/]],
  work: [["started at 7:15 got off at 4 how long did i work", /8 hours and 45 minutes/], ["minus 45 minutes", /^8 hours/], ["times 5", /^40 hours/], ["at 18 dollars an hour", /\$720\b/], ["if i make 22 an hour how much is that a year", /\$45,760/], ["after taxes", /\$39,020 a year/], ["how much should i spend on rent", /\$1,140 a month/]],
  road: [["how long is a 400 mile drive", /6 hours 40 minutes/], ["at 70", /^About 5 hours 45 minutes/], ["how much gas will that take", /16 gallons/], ["my car gets 28 miles a gallon", /14\.3 gallons/], ["gas is 3.19", /\$45\.57/], ["round trip", /\$91\.14/]],
  shop: [["25 percent off 120", /90\.00/], ["then another 10 percent off", /\$81\.00/], ["with 7 percent tax", /\$86\.67/], ["what's half of 3/4 cup", /3\/8 cup/], ["and a third of it", /1\/4 cup/], ["in tablespoons", /4 tablespoons/], ["a stick of butter in grams", /113 grams/], ["what's a size 10 mens shoe in european", /43 to 44/], ["what about womens", /40 to 42/]],
  saving: [["if i put 10000 in a savings account at 4 percent", /10,400/], ["after 5 years", /12,167/], ["with 100 more a month", /18,840/], ["a 200000 mortgage at 6.5 percent for 30 years", /1,264\.14/], ["what about 15 years", /1,742\.21/], ["how much interest is that", /113,599/], ["i have 200 bucks and spend 45 a day how many days will it last", /^4 days/], ["what if i spend 30", /^6 days/]],
  days: [["what day of the week was i born if i was born july 4 1985", /^Thursday/], ["how old in days", /\d\d,\d\d\d days/], ["how long ago was september 11 2001", /^\d\d years/], ["when is memorial day", /^Monday, May/], ["is that a monday", /^Yes/], ["what's 7:30 pm in military time", /19:30/], ["what about 9", /21:00/], ["im 5 foot 7 what's that in centimeters", /170 cm/], ["and 160 pounds", /72\.57/], ["what's my bmi", /25\.1/]],
};
const wrong = [], folder = process.argv[2] ?? "/tmp/sum-real";
const app = await launch(folder, { answer: () => "From her model.", native: () => { throw new Error("Not in this stand-in"); } });
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY === size).map(async ([size, options]) => {
    await Promise.all(Object.entries(TALKS).map(async ([name, lines]) => {
      const { page, errors, shot, context } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off", "athena.keepConversations": "on" } });
      for (const [ask, want] of lines) {
        const many = await page.locator("#messages .message-athena").count();
        await page.evaluate(ask => { const prompt = document.getElementById("prompt"); prompt.value = ask; prompt.dispatchEvent(new Event("input", { bubbles: true })); prompt.form.requestSubmit(); }, ask);
        const last = () => page.evaluate(() => [...document.querySelectorAll("#messages .message-athena .message-content")].at(-1)?.textContent.replace(/\s+/g, " ").trim() ?? "");
        await page.waitForFunction(many => document.querySelectorAll("#messages .message-athena .message-content").length > many, many, { timeout: 15000 }).catch(() => {});
        for (let n = 0; n < 40 && !want.test(await last()); n++) await page.waitForTimeout(100);
        const got = await last(); if (!want.test(got)) wrong.push(`${size}, ${name}: ${ask} => ${got.slice(0, 160)}`);
      }
      await page.evaluate(() => { for (const each of document.querySelectorAll("dialog[open]")) each.close(); }); await page.waitForTimeout(200); await shot(`${size}-${name}-chat`);
      assert.deepEqual(errors, [], `${size}, ${name}`); await context.close();
    }));
  }));
  assert.deepEqual(wrong, []);
  console.log(`sum-real: ${Object.values(TALKS).flat().length} sentences on a PC and on a phone, pictures in ${folder}`);
} finally { await app.close(); }
