// REMIND-DONE-1 browser proof, in the real page with a stand-in model: what is due on a day, a reminder crossed off
// before it rings, and a list that takes its reminder along. On a PC and on a phone, side by side.
// Usage: NODE_PATH=$(npm root -g) node tests/reminder-day-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

let asked = 0;
const app = await launch(process.argv[2] ?? "/tmp/reminder-day", { answer: () => { asked++; return "Understood."; } });
const room = async options => {
  const got = await app.open({ ...options, deviceScaleFactor: 2 }, { storage: { "athena.sounds.v1": "off" } }), { page } = got;
  const count = () => page.locator("#messages .message-athena").count();
  const next = async (act, reply, name) => { const before = await count(); await act(); await page.waitForFunction(n => document.querySelectorAll("#messages .message-athena").length > n, before); await page.waitForFunction(() => !/^One moment/.test([...document.querySelectorAll("#messages .message-content")].at(-1)?.textContent)); assert.match(await got.lastReply(), reply, name); };
  return { ...got, told: (words, reply) => next(() => got.say(words), reply, words), press: (name, reply) => next(() => page.getByRole("button", { name, exact: true }).last().click(), reply, name),
    held: () => page.evaluate(() => JSON.parse(localStorage.getItem("athena.reminders.v1") ?? '{"reminders":[]}').reminders.map(r => r.text)) };
};

async function talk(options, name) {
  const { page, context, told, press, held, shot, errors } = await room(options);
  await told("add pay the rent tomorrow at 5pm to my to-do list", /I will remind you tomorrow at 5:00 pm/);
  await told("remind me to call mom tomorrow at 9am", /^I will remind you tomorrow/);
  await told("add water the plants to my to-do list", /^I put/);
  await told("remind me every day at 11pm to take my pills", /^Every day at 11:00 pm/);
  await told("what's due tomorrow", /^You have 3 things tomorrow:\s*9 am: call mom\s*5 pm: pay the rent\s*11 pm: take my pills\s*Also on your to-do list: Water the plants\.$/);
  await page.waitForTimeout(500); await shot(`${name}-due`); assert.deepEqual(await tooWide(page, "#messages *"), []);
  await told("what reminders do i have tomorrow", /^You have 3 reminders tomorrow/);
  await told("did i miss any reminders", /^Nothing is overdue/);
  await told("i called mom", /^Done: call mom\. I will not remind you tomorrow at 9:00 am\.$/); assert.deepEqual(await held(), ["pay the rent"]);
  await page.waitForTimeout(500); await shot(`${name}-done`);
  await press("Put it back", /^Put back\. I will remind you tomorrow at 9:00 am: call mom/); assert.deepEqual(await held(), ["call mom", "pay the rent"]);
  await told("mark pay the rent as done", /^Done: pay the rent\..*Its reminder, tomorrow at 5:00 pm, is off too\.$/); assert.deepEqual(await held(), ["call mom"]);
  await told("undo that", /open again\. Its reminder, tomorrow at 5:00 pm, is back too\.$/); assert.deepEqual(await held(), ["call mom", "pay the rent"]);
  await told("check off the tent", /^“Tent” is not on any of your lists/);
  await told("mark take my pills as done", /comes every day at 11:00 pm, so it stays/);
  assert.equal(asked, 0, "her model is not asked");
  // The star on the list does the same as the words.
  await told("open my to-do list", /to-do list/); await page.locator("#lists .lists-item", { hasText: "Pay the rent" }).getByRole("checkbox").click();
  await page.waitForFunction(() => /Its reminder, tomorrow at 5:00 pm, is off too\./.test(document.querySelector("#lists").textContent)); assert.deepEqual(await held(), ["call mom"]);
  await page.waitForTimeout(500); await shot(`${name}-list`);
  await page.locator("#lists").getByRole("button", { name: "Undo", exact: true }).click(); await page.waitForTimeout(100); assert.deepEqual(await held(), ["call mom", "pay the rent"]);
  assert.deepEqual(errors, []); await context.close();
}
await Promise.all([talk({ viewport: { width: 1396, height: 889 } }, "pc"), talk(PHONE, "phone")]);
await app.close(); console.log(`reminder-day: passed, pictures in ${app.out}`);
