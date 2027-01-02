// node tests/next-day-browser.mjs [folder for pictures]
// MADE-BEFORE-1 in the page, on a PC and a phone: a day of tools, Athena is closed, and the day after everything is asked for again in new chats.
import assert from "node:assert/strict";
import { join } from "node:path";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const DAY_ONE = [["make a sign that says cookies 1 dollar", /Here it is/], ["what's 15 percent of 240", /36/], ["write a poem about my cat Milo", /soft as toast/], ["start a score for me and Jess, rummy", /keeping score/], ["Jess got 20, I got 35", /Me 35, Jess 20/], ["add flour to my shopping list", /flour/], ["remind me monday at 9 to call the vet", /Monday, January 11/]];
const DAY_TWO = {
  sign: [["open the cookie sign", /Here is your sign: “Cookies 1 dollar”/], ["make it say 2 dollars", /Cookies 2 dollars/]],
  poem: [["show me the poem you wrote yesterday", /Yesterday at [\s\S]*soft as toast/]],
  sum: [["what was that sum", /15 percent of 240[\s\S]*36/], ["did I buy the flour", /^Not yet: flour is still open/], ["did I call the vet", /Monday, January 11 at 9:00 am/]],
  game: [["who's winning", /^You lead with 35/], ["continue our game", /as you left it/], ["Jess got 30", /Jess has 50 now and leads/]],
  made: [["what did I make yesterday", /cookies 1 dollar[\s\S]*poem about my cat Milo/]],
};
const clock = `{const R=Date,off=${Date.parse("2027-01-05T10:05:00-06:00")}-R.now()+Number(sessionStorage.getItem("zz.hours")||0)*36e5;class D extends R{constructor(...a){a.length?super(...a):super(R.now()+off)}static now(){return R.now()+off}}globalThis.Date=D}`;
const out = process.argv[2] ?? "/tmp/next-day", app = await launch(out, { answer: () => "Milo, soft as toast, asleep on the post." });
await Promise.all(Object.entries({ desktop: DESKTOP, phone: PHONE }).filter(([name]) => !process.env.ONLY || process.env.ONLY === name).map(async ([name, device]) => {
  const { page, errors, context } = await app.open({ ...device, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { init: clock, storage: { "athena.sounds.v1": "off", "athena.keepConversations": "on" } }); await page.waitForTimeout(1500);
  const shut = () => page.evaluate(() => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); });
  const fresh = async () => { await shut(); await page.evaluate(() => document.getElementById("new-chat").click()); await page.waitForFunction(() => !document.querySelector("#messages .message")); };
  const say = async (ask, form) => {
    await shut(); const before = await page.locator("#messages .message").count(); await page.fill("#prompt", ask); await page.press("#prompt", "Enter");
    await page.waitForFunction(([count, source]) => { const all = [...document.querySelectorAll("#messages .message .message-content")]; return all.length > count + 1 && new RegExp(source).test(all.at(-1).innerText.replace(/\s+/g, " ").replace(/ (?=[,.])/g, "")); }, [before, form.source], { timeout: 8000 })
      .catch(async () => assert.fail(`${name}: ${ask}\n${await page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.innerText)}`));
    // A page opens a moment after her answer, and would take along what is being typed.
    if (/sign|score|cookies|game/.test(ask)) { await page.waitForSelector("dialog[open]"); await page.waitForTimeout(400); }
  };
  for (const [ask, form] of DAY_ONE) await say(ask, form);
  await page.waitForTimeout(500); await page.evaluate(() => sessionStorage.setItem("zz.hours", "22")); await page.reload(); await page.waitForTimeout(2000);
  for (const [talk, lines] of Object.entries(DAY_TWO)) { await fresh(); for (const [ask, form] of lines) { await say(ask, form); if (ask === "open the cookie sign") await page.screenshot({ path: join(out, `${name}-sign-open.png`) }); } await shut(); await page.waitForTimeout(300); await page.screenshot({ path: join(out, `${name}-${talk}.png`) }); }
  assert.deepEqual(errors, [], name); await context.close(); console.log(`${name}: a sign, a poem, a sum, a game and a reminder of yesterday are found again in new chats`);
}));
await app.close();
