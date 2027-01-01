// node tests/track-real-browser.mjs [folder for pictures]
// TRACK-REAL-1 in the page, on a PC and a phone: spending, sport, sleep, weight and the journal as people talk about them.
import assert from "node:assert/strict";
import { join } from "node:path";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const NOW = new Date(2027, 0, 5, 10, 5);
const TALKS = {
  money: [["i got gas, 38 bucks", /\$38 for gas/], ["lunch was 14.50 plus a 3 dollar tip", /\$17\.50 for lunch/], ["i paid 120 for groceries, split with my roommate", /your share is \$60/], ["only my share", /Changed to \$60 for groceries/], ["what did i spend it on", /\$115\.50 today[\s\S]*\$38 for gas/], ["set a budget of 400 a month for groceries", /\$340 left/], ["raise it to 450", /instead of \$400/], ["i returned the shirt and got 25 back", /No expense for shirt/]],
  sport: [["i ran 3 miles in 28 minutes", /9:20 a mile\. Shall I write down/], ["yes", /3 miles in 28 minutes, run/], ["what was my pace", /^9:20 a mile/], ["did 20 pushups and 30 situps", /20 push-ups and 30 sit-ups/], ["how many times did i run this week", /^Once/]],
  nights: [["i slept 6 hours last night", /Shall I write down 6 hours/], ["yes", /Written down: 6 hours/], ["slept 8 hours", /Changed to 8 hours/], ["how did i sleep this week", /^8 hours of sleep/], ["i weigh 182 today", /182 pounds/], ["was 185 last saturday", /185 pounds/], ["my goal weight is 170", /12 pounds down to 170/]],
  journal: [["write in my journal that i got the job", /in your journal/], ["add that we celebrated with pizza", /We celebrated with pizza/], ["what did i write today", /I got the job/], ["had 250 calories for breakfast", /Shall I put that in your journal/], ["yes", /in your journal/], ["600 for lunch", /850 calories today/], ["how many calories so far", /^850 calories today/]],
};
const clock = `{const R=Date,off=${NOW.getTime()}-R.now();class D extends R{constructor(...a){a.length?super(...a):super(R.now()+off)}static now(){return R.now()+off}}globalThis.Date=D}`;
const out = process.argv[2] ?? "/tmp/track-real", app = await launch(out, { answer: () => "From her model." });
await Promise.all(Object.entries({ desktop: DESKTOP, phone: PHONE }).filter(([name]) => !process.env.ONLY || process.env.ONLY === name).map(async ([name, device]) => {
  const { page, errors, context } = await app.open({ ...device, timezoneId: Intl.DateTimeFormat().resolvedOptions().timeZone, reducedMotion: "reduce" }, { init: clock, storage: { "athena.sounds.v1": "off", "athena.keepConversations": "on" } }); await page.waitForTimeout(1500);
  for (const [talk, lines] of Object.entries(TALKS)) {
    await page.evaluate(() => document.getElementById("new-chat").click()); await page.waitForFunction(() => !document.querySelector("#messages .message"));
    for (const [ask, form] of lines) {
      const before = await page.locator("#messages .message").count(); await page.fill("#prompt", ask); await page.press("#prompt", "Enter");
      await page.waitForFunction(([count, source]) => { const all = [...document.querySelectorAll("#messages .message .message-content")]; return all.length > count + 1 && new RegExp(source, "i").test(all.at(-1).textContent.replace(/\s+/g, " ").trim()); }, [before, form.source], { timeout: 15000 })
        .catch(async () => assert.fail(`${name}: ${ask}\n${await page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.innerText)}`));
    }
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(out, `${name}-${talk}.png`) });
  }
  assert.deepEqual(errors, [], name); await context.close(); console.log(`${name}: keeping track as it is in real life`);
}));
await app.close();
