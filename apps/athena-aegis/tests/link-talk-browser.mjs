// LINK-TALK-1 browser proof: linking the email, the calendar, the home, the phone and add-ons, talked about in the chat.
// Usage: NODE_PATH=$(npm root -g) node tests/link-talk-browser.mjs [folder]   (ONLY=pc or ONLY=phone)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const asked = []; let accounts = [], links = [], offline = false; const orders = [];
const native = (command, args = {}) => {
  if (/unlink|home_link|mail_link|calendar_link$/.test(command)) orders.push(command);
  if (command === "mail_accounts") return accounts; if (command === "mail_list") return { heads: [], unread: 0, more: false }; if (command === "calendar_links") return links; if (command === "calendar_events") return { events: [], problems: [] };
  if (command === "home_status") return { linked: false }; if (command === "stay_offline") { offline = args.offline ?? args.on ?? !offline; return offline; }
  throw new Error(`Not in this stand-in: ${command}`);
};
const app = await launch(process.argv[2] ?? "/tmp/link-talk", { native, answer: prompt => { asked.push(String(prompt)); return "Paris."; } });
async function talk(size, options) {
  accounts = []; links = [];
  const { page, shot, errors } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, {});
  const top = () => page.evaluate(() => [...document.querySelectorAll("dialog[open]")].at(-1)?.id ?? ""), shut = () => page.evaluate(() => { for (const each of document.querySelectorAll("dialog[open]")) each.close(); });
  const say = async (text, answer, opens) => {
    const before = await page.$$eval("#messages .message", all => all.length);
    await page.evaluate(text => { const field = document.getElementById("prompt"); field.value = text; field.dispatchEvent(new Event("input", { bubbles: true })); field.form.requestSubmit(); }, text);
    await page.waitForFunction(([n, source]) => { const all = [...document.querySelectorAll("#messages .message")]; return all.length > n + 1 && new RegExp(source, "is").test(all.at(-1).innerText); }, [before, answer.source], { timeout: 15000 }).catch(async () => { throw new Error(`${size}: “${text}” got “${await page.$$eval("#messages .message", all => all.at(-1)?.innerText)}”`); });
    if (opens !== undefined) { await page.waitForTimeout(150); assert.equal(await top(), opens, `${size}: ${text}`); }
  };
  await say("what can i connect", /email.*calendar.*smart home.*Notion/, ""); await shot(`${size}-what`);
  await say("connect gmail", /2-Step Verification.*16 letters/, "mail"); assert.match(await page.$eval("#mail", node => node.innerText), /Your email address.*App password/is, `${size}: the page stands at Gmail's own steps`); await shot(`${size}-gmail`);
  await say("do i need a password", /An app password/); await say("where do i get it", /apppasswords/); await say("is it safe", /stays in my settings on this device/); await say("disconnect it", /Nothing is linked there/); await shut();
  await say("whats the capital of france", /Paris/, ""); await say("is my email connected", /No, not yet/, "");
  await say("link my google calendar", /Secret address in iCal format/, "calendar"); assert.match(await page.$eval("#calendar", node => node.innerText), /Integrate calendar/, `${size}: the page stands at Google's own steps`); await shot(`${size}-google`); await say("can you add to it", /I can only read/); await shut();
  await say("connect to my smart home", /home is open/, "home"); await say("how do i get the token", /Long-lived access tokens/); await shut();
  await say("link my phone", /Show a code|Connect them once/); await say("how do i do it", /Enter a code/); await say("do i need internet", /no internet, no account/); await shut();
  await say("connect my bank account", /nowhere but at your bank/, "");
  await say("what add ons are there", /Best hour outside.*Focus timer.*free/, "addons"); await say("is it free", /add-ons are free/); await shut(); await shot(`${size}-addons`);
  // With an account linked she names the button, and unlinks nothing by herself.
  accounts = [{ id: "a", address: "sam@post.example", name: "Sam" }]; await page.evaluate(() => document.getElementById("nav-mail").click()); await page.waitForFunction(() => document.getElementById("mail").open); await shut();
  await say("is my email connected", /Yes, sam@post\.example is linked/, ""); await say("disconnect it", /Press Unlink/, "mail"); await page.waitForFunction(() => /Unlink/.test(document.getElementById("mail").innerText)); await shot(`${size}-unlink`); await shut();
  // An event is still taken off as before.
  await say("add a walk tomorrow at 9", /on your calendar/); await say("delete it", /off your calendar/);
  assert.deepEqual(orders, [], `${size}: nothing was linked or unlinked from a sentence`); assert.deepEqual(errors, [], `${size}: no errors`); await page.context().close();
}
try { for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]]) if (!process.env.ONLY || process.env.ONLY === size) await talk(size, options); assert.ok(asked.every(one => /capital of france/.test(one)), `her brain was asked only about France: ${asked.filter(one => !/capital of france/.test(one)).map(one => one.slice(0, 80))}`); } finally { await app.close(); }
console.log("link-talk proof passed"); process.exit(0);
