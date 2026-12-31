// BILLS-WORDS-1 browser proof: a chat about bills in the real app, on a PC and a
// phone: what is owed, paid in one go and taken back, a new one whose day is said
// in the chat, a reminder set and taken away, and a price that goes up. Usage:
// NODE_PATH=$(npm root -g) node tests/bills-talk-browser.mjs [folder]
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { BILLS_KEY, dayNumber } from "../ui/bills-logic.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/bills-talk"), app = await launch(folder), today = dayNumber(new Date());
const HOME = { v: 1, bills: [["Rent", 120000, today + 1], ["Electricity", 8450, today - 2], ["Netflix", 1549, today + 5, true], ["Phone", 5500, today]].map(([name, cents, first, auto = false]) => ({ name, cents, money: "USD", every: "month", first, auto, paid: [], bell: "" })) };
try {
  for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]]) {
    const { page, errors, shot, say, lastReply, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { [BILLS_KEY]: JSON.stringify(HOME) } });
    const kept = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).bills, BILLS_KEY), bells = () => page.evaluate(() => (JSON.parse(localStorage.getItem("athena.routines.v1"))?.routines ?? []).map(({ text }) => text));
    const reply = async (words, want) => { await say(words); await page.waitForFunction(want => new RegExp(want).test([...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent.trim() ?? ""), want.source).catch(async () => assert.match((await lastReply()).trim(), want, words)); };
    await reply("what do I owe today", /^Due today, \$139\.50: Electricity, \$84\.50, late; Phone, \$55\.00, /);
    await reply("I paid the phone and the electric bill", /^Marked as paid, \$139\.50: Phone and Electricity\. Say “undo that” if one is wrong\.$/); assert.deepEqual((await kept()).map(({ paid }) => paid.length), [0, 1, 0, 1]); await shot(`${size}-paid`);
    await reply("undo that", /^I took that back\./); assert.deepEqual((await kept()).map(({ paid }) => paid.length), [0, 0, 0, 0]);
    await reply("am I behind on any bills?", /^Late, \$84\.50: Electricity, /); await reply("I paid it yesterday", /^Paid: Electricity, \$84\.50\. Next on /);
    await reply("remind me when the rent is due", /^I remind you at 9 in the morning on the day it is due: Rent\.$/); assert.deepEqual(await bells(), ["Rent is due today"]); await reply("stop reminding me about the rent", /^No reminder any more: Rent\.$/); assert.deepEqual(await bells(), []);
    await reply("rent went up by 50", /^Rent costs \$1,250\.00 now\. That is \$600\.00 more a year\.$/); await reply("I make 4000 a month, what's left after my bills?", /^After your bills \$2,595\.01 a month is left, \$31,140\.12 a year\.$/); await reply("how much would I save if I cancelled Netflix", /^Without Netflix you pay \$15\.49 less a month, \$185\.88 less a year\.$/); await shot(`${size}-left`);
    await reply("add Hulu 7.99 monthly", /^When is it due next: Hulu, \$7\.99\?$/); await page.waitForSelector("#bills[open]"); await page.click("#bills [data-bl=close]"); await page.waitForSelector("#bills", { state: "hidden" });
    await reply("on the 5th", /^Added to your bills: Hulu, \$7\.99, every month\. Next on /); assert.equal((await kept()).length, 5); await page.waitForSelector("#bills[open]"); await shot(`${size}-added`);
    assert.deepEqual(errors, []); await context.close();
  }
  console.log(`Bills by talking: passes, pictures in ${folder}`);
} finally { await app.close(); }
