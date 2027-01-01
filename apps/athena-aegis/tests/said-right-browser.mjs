// node tests/said-right-browser.mjs [folder for pictures]
// SAID-RIGHT-1 in the page, on a PC and a phone: numbers said the way people say them stand right in the invoice, the calendar, the list, the log and the sum.
import assert from "node:assert/strict";
import { join } from "node:path";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const TALKS = {
  list: [["add 6 apples and a dozen eggs to my shopping list", /6 apples and a dozen eggs/], ["add 3 more apples", /6 apples to 9 apples/], ["take half a dozen off the eggs", /a dozen eggs to 6 eggs/i]],
  calendar: [["put a two hour meeting on my calendar tomorrow at quarter to 10", /Meeting, tomorrow from 9:45 am to 11:45 am/], ["add a 3 day conference to my calendar starting january 12", /Conference[\s\S]*January 12[\s\S]*January 14/]],
  sums: [["what is 15% of 64.50 rounded up", /^10\. 15% of 64\.5 is 9\.675/], ["3 dozen eggs at 4 dollars a dozen", /\$12\.00 for 36 eggs/], ["how do i print an answer", /Save or send/]],
  log: [["I spent thirty five fifty on gas", /\$35\.50 for gas/], ["log a 3 mile run in 28 minutes", /3 miles[\s\S]*28 minutes/]],
  invoice: [["make an invoice for Dana Cole for 90 minutes of massage at 80 an hour", /\$120\.00 in all/], ["add 2 candles at 7.50 each", /\$135\.00/], ["take 20 off", /\$115\.00/]],
};
const clock = `{const R=Date,off=${Date.parse("2027-01-05T10:05:00-06:00")}-R.now();class D extends R{constructor(...a){a.length?super(...a):super(R.now()+off)}static now(){return R.now()+off}}globalThis.Date=D}`;
const out = process.argv[2] ?? "/tmp/said-right", app = await launch(out, { answer: () => "From her model." });
await Promise.all(Object.entries({ desktop: DESKTOP, phone: PHONE }).filter(([name]) => !process.env.ONLY || process.env.ONLY === name).map(async ([name, device]) => {
  const { page, errors, context } = await app.open({ ...device, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { init: clock, storage: { "athena.sounds.v1": "off", "athena.keepConversations": "on" } }); await page.waitForTimeout(1500);
  const shut = () => page.evaluate(() => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); });
  for (const [talk, lines] of Object.entries(TALKS)) {
    await shut(); await page.evaluate(() => document.getElementById("new-chat").click()); await page.waitForFunction(() => !document.querySelector("#messages .message"));
    for (const [ask, form] of lines) {
      await shut(); const before = await page.locator("#messages .message").count(); await page.fill("#prompt", ask); await page.press("#prompt", "Enter");
      await page.waitForFunction(([count, source]) => { const all = [...document.querySelectorAll("#messages .message .message-content")]; return all.length > count + 1 && new RegExp(source, "i").test(all.at(-1).innerText.trim()); }, [before, form.source], { timeout: 15000 })
        .catch(async () => assert.fail(`${name}: ${ask}\n${await page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.innerText)}`));
      if (talk === "invoice") await page.waitForSelector("dialog[open]", { timeout: 4000 }).catch(() => {});
    }
    await page.waitForTimeout(500); await page.screenshot({ path: join(out, `${name}-${talk}.png`) });
  }
  assert.deepEqual(errors, [], name); await context.close(); console.log(`${name}: hours, dozens, halves and days stand right in the list, the calendar, the sum, the log and the invoice`);
}));
await app.close();
