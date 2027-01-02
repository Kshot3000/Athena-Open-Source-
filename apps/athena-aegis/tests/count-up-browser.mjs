// node tests/count-up-browser.mjs [folder for pictures]
// COUNT-UP-1 in the page, on a PC and a phone: questions about a month of kept money, bills, invoices, appointments and lists get a counted answer, never a guess of her model.
import assert from "node:assert/strict";
import { join } from "node:path";
import { NOW, store } from "./kept-month.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const TALKS = {
  log: [["how much did I spend on gas and coffee last month", /\$129\.25 on gas and coffee/], ["and since christmas", /\$84\.85 on gas and coffee/], ["how much did I spend without rent last month", /\$722\.54/]],
  body: [["how many nights did I sleep less than 7 hours", /\b3\b/], ["how much more do I have to lose to get to 175", /9 pounds/], ["did I take my pills today", /You told me you took ibuprofen today: at 8:00 am\. I only know of the ones you told me about/]],
  bills: [["how much are my bills without the rent", /\$251\.32 a month/], ["how many bills do I have to pay this week", /Still to pay this week, \$25\.49/], ["how much is my netflix plus my phone bill", /\$75\.49 a month/]],
  invoices: [["who owes me the most", /Bob Jones[\s\S]*\$1,650\.00/], ["how many open invoices do I have", /3 invoices are unpaid: \$1,720\.00/], ["how much has Anna paid", /\$120\.00/]],
  calendar: [["how many hours am I busy this week", /3 hours and 30 minutes this week/], ["what comes after the dentist", /Lunch with Maria/], ["which days are free this week", /3 free days this week: today, Saturday, and Sunday/]],
  lists: [["how many eggs do I need", /6 eggs/], ["am I done packing", /charger and toothbrush/i], ["how many things do I have left to buy", /3 things left/]],
};
const clock = `{const R=Date,off=${NOW.getTime()}-R.now();class D extends R{constructor(...a){a.length?super(...a):super(R.now()+off)}static now(){return R.now()+off}}globalThis.Date=D}`;
const out = process.argv[2] ?? "/tmp/count-up", app = await launch(out, { answer: () => "From her model." });
await Promise.all(Object.entries({ desktop: DESKTOP, phone: PHONE }).filter(([name]) => !process.env.ONLY || process.env.ONLY === name).map(async ([name, device]) => {
  const { page, errors, context } = await app.open({ ...device, timezoneId: Intl.DateTimeFormat().resolvedOptions().timeZone, reducedMotion: "reduce" }, { init: clock, storage: { "athena.sounds.v1": "off", "athena.keepConversations": "on", ...store() } }); await page.waitForTimeout(1500);
  const shut = () => page.evaluate(() => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); });
  for (const [talk, lines] of Object.entries(TALKS)) {
    await shut(); await page.evaluate(() => document.getElementById("new-chat").click()); await page.waitForFunction(() => !document.querySelector("#messages .message"));
    for (const [ask, form] of lines) {
      if (talk === "invoices") await page.waitForSelector("dialog[open]", { timeout: 1500 }).catch(() => {}); // the page that opens beside an answer takes along what is typed meanwhile
      await shut(); const before = await page.locator("#messages .message").count(); await page.fill("#prompt", ask); await page.press("#prompt", "Enter");
      await page.waitForFunction(([count, source]) => { const all = [...document.querySelectorAll("#messages .message .message-content")]; return all.length > count + 1 && new RegExp(source, "i").test(all.at(-1).textContent.trim()); }, [before, form.source], { timeout: 15000 })
        .catch(async () => assert.fail(`${name}: ${ask}\n${await page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent)}`));
    }
    await shut(); await page.waitForTimeout(500); await page.screenshot({ path: join(out, `${name}-${talk}.png`) });
  }
  assert.deepEqual(errors, [], name); await context.close(); console.log(`${name}: the log, the bills, the invoices, the calendar and the lists are added up, and nothing goes to her model`);
}));
await app.close();
