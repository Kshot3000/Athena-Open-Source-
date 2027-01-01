// node tests/bills-real-browser.mjs [folder for pictures]
// BILLS-REAL-1 in the page, on a PC and a phone: split, paid in part, every 2 months, another price this month, a last payment, and how the Bills page shows it.
import assert from "node:assert/strict";
import { join } from "node:path";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const NOW = new Date(2027, 0, 5, 10, 5), TALKS = {
  bills: [["add rent 950 on the 1st to my bills", /\$950\.00, every month/], ["I split the rent with my roommate", /\$475\.00 a month, of \$950\.00/], ["add car loan 310 on the 10th until june 2028 to my bills", /last one is on June 10, 2028/], ["I paid 100 of the car loan", /\$210\.00 of \$310\.00 is still to pay/],
    ["add water 80 every 2 months on the 12th to my bills", /every 2 months/], ["add electricity 90 on the 15th to my bills", /\$90\.00/], ["the electric bill is 112 this month", /\$112\.00 this time/], ["what bills do I have left this month", /\$402\.00[\s\S]*Car loan, \$210\.00/]],
  budget: [["set a budget of 400 a month for groceries", /\$400 a month/], ["I spent 120 on groceries", /\$280 of your \$400/], ["how much can I spend a day", /\$10\.37 a day for groceries/], ["am I on track with my budget", /Not quite/]],
};
const clock = `{const R=Date,off=${NOW.getTime()}-R.now();class D extends R{constructor(...a){a.length?super(...a):super(R.now()+off)}static now(){return R.now()+off}}globalThis.Date=D}`;
const out = process.argv[2] ?? "/tmp/bills-real", app = await launch(out, { answer: () => "From her model." });
await Promise.all(Object.entries({ desktop: DESKTOP, phone: PHONE }).filter(([name]) => !process.env.ONLY || process.env.ONLY === name).map(async ([name, device]) => {
  const { page, errors, context } = await app.open({ ...device, timezoneId: Intl.DateTimeFormat().resolvedOptions().timeZone, reducedMotion: "reduce" }, { init: clock, storage: { "athena.sounds.v1": "off", "athena.keepConversations": "on" } }); await page.waitForTimeout(1500);
  const shut = () => page.evaluate(() => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); });
  for (const [talk, lines] of Object.entries(TALKS)) {
    await shut(); await page.evaluate(() => document.getElementById("new-chat").click()); await page.waitForFunction(() => !document.querySelector("#messages .message"));
    for (const [ask, form] of lines) {
      await shut(); const before = await page.locator("#messages .message").count(); await page.fill("#prompt", ask); await page.press("#prompt", "Enter");
      await page.waitForFunction(([count, source]) => { const all = [...document.querySelectorAll("#messages .message .message-content")]; return all.length > count + 1 && new RegExp(source, "i").test(all.at(-1).textContent.replace(/\s+/g, " ").trim()); }, [before, form.source], { timeout: 15000 })
        .catch(async () => assert.fail(`${name}: ${ask}\n${await page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.innerText)}`));
    }
    await shut(); await page.waitForTimeout(500); await page.screenshot({ path: join(out, `${name}-${talk}.png`) });
  }
  const row = what => page.locator("#bills .bl-row", { hasText: what }); await page.fill("#prompt", "open my bills"); await page.press("#prompt", "Enter"); await row("Rent").waitFor();
  for (const [what, ...parts] of [["Rent", "$475.00", "your part of $950.00"], ["Car loan", "$210.00", "$100.00 of $310.00 paid", "the last one in Jun 2028"], ["Water", "$80.00", "Every 2 months"], ["Electricity", "$112.00"]]) { const said = await row(what).first().innerText(); for (const part of parts) assert.ok(said.includes(part), `${name}: ${what}: ${part}\n${said}`); }
  await page.waitForTimeout(400); await page.screenshot({ path: join(out, `${name}-page.png`) });
  // The form stands on the rhythm the bill has, and saving it changes nothing else.
  await row("Water").locator(".bl-open").click(); assert.equal(await page.locator('#bills [data-every][aria-pressed="true"]').innerText(), "Every 2 months"); await page.locator('#bills [data-bl="save"]').click(); assert.match(await row("Water").first().innerText(), /Every 2 months/);
  assert.deepEqual(errors, [], name); await context.close(); console.log(`${name}: bills are split, paid in part, end and change as they were told, and the page shows it`);
}));
await app.close();
