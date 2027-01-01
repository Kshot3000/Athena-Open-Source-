// node tests/list-real-browser.mjs [folder for pictures]
// LIST-REAL-1 in the page, on a PC and a phone: to-dos, the shop, a list filled line by line, and what the Lists page shows afterwards.
import assert from "node:assert/strict";
import { join } from "node:path";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const NOW = new Date(2027, 0, 5, 10, 5), TALKS = {
  todo: [["add call the bank and mow the lawn to my to do list", /“call the bank” and “mow the lawn”/], ["i called the bank", /Done: call the bank/], ["actually its not done yet", /open again/], ["add buy stamps, its urgent", /It is first/], ["whats the next thing on my list", /buy stamps/]],
  shop: [["add ham, cheese, buns and milk to my shopping list", /ham, cheese, buns and milk/], ["the kids want cookies", /Shall I put cookies/], ["yes", /I put cookies/], ["i'm at the store, what do i need", /5 things/], ["got everything except the milk", /1 thing left/], ["i meant almond milk not milk", /almond milk/]],
  own: [["make a list called bucket list", /is ready/], ["see the northern lights", /northern lights on your Bucket list/], ["learn to surf", /learn to surf/], ["thats all", /2 things/], ["pick one for me", /How about/]],
};
const clock = `{const R=Date,off=${NOW.getTime()}-R.now();class D extends R{constructor(...a){a.length?super(...a):super(R.now()+off)}static now(){return R.now()+off}}globalThis.Date=D}`;
const out = process.argv[2] ?? "/tmp/list-real", app = await launch(out, { answer: () => "From her model." });
await Promise.all(Object.entries({ desktop: DESKTOP, phone: PHONE }).filter(([name]) => !process.env.ONLY || process.env.ONLY === name).map(async ([name, device]) => {
  const { page, errors, context } = await app.open({ ...device, timezoneId: Intl.DateTimeFormat().resolvedOptions().timeZone, reducedMotion: "reduce" }, { init: clock, storage: { "athena.sounds.v1": "off", "athena.keepConversations": "on" } }); await page.waitForTimeout(1500);
  const shut = () => page.evaluate(() => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); });
  for (const [talk, lines] of Object.entries(TALKS)) {
    await shut(); await page.evaluate(() => document.getElementById("new-chat").click()); await page.waitForFunction(() => !document.querySelector("#messages .message"));
    for (const [ask, form] of lines) {
      await shut(); const before = await page.locator("#messages .message").count(); await page.fill("#prompt", ask); await page.press("#prompt", "Enter");
      await page.waitForFunction(([count, source]) => { const all = [...document.querySelectorAll("#messages .message .message-content")]; return all.length > count + 1 && new RegExp(source, "i").test(all.at(-1).innerText.trim()); }, [before, form.source], { timeout: 15000 })
        .catch(async () => assert.fail(`${name}: ${ask}\n${await page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.innerText)}`));
      // A fresh list opens its page, which may still be on its way.
      if (/list called/.test(ask)) await page.waitForSelector("dialog[open]");
    }
    await shut(); await page.waitForTimeout(500); await page.screenshot({ path: join(out, `${name}-${talk}.png`) });
  }
  for (const [ask, file, parts] of [["open my to do list", "page-todo", ["Buy stamps", "Call the bank", "Mow the lawn"]], ["open my shopping list", "page-shopping", ["Almond milk"]]]) {
    await shut(); await page.fill("#prompt", ask); await page.press("#prompt", "Enter"); await page.waitForTimeout(1500); await page.screenshot({ path: join(out, `${name}-${file}.png`) });
    const shown = await page.evaluate(() => [...document.querySelectorAll("dialog[open]")].map(open => `${open.innerText} ${[...open.querySelectorAll("input,textarea")].map(field => field.value).join(" ")}`).join("\n")); for (const part of parts) assert.ok(shown.toLowerCase().includes(part.toLowerCase()), `${name}: ${ask}: ${part}\n${shown.slice(0, 1500)}`);
  }
  assert.deepEqual(errors, [], name); await context.close(); console.log(`${name}: lists as they are in real life`);
}));
await app.close();
