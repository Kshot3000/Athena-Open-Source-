// TRACK-WORDS-1 browser proof: short everyday sentences, typed into the real page, reach the log and not her model.
// Usage: NODE_PATH=$(npm root -g) node tests/track-talk-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";

const asked = [], { open, close, out } = await launch(process.argv[2] ?? "/tmp/track-talk-proof", { answer: prompt => { asked.push(prompt); return "From her model."; } });
const day = back => { const d = new Date(); d.setDate(d.getDate() - back); d.setHours(12, 5, 0, 0); return Math.min(d.getTime(), Date.now() - 60_000); };
const items = [[9, "weight", 182, "lb"], [2, "weight", 180, "lb"], [2, "sleep", 6, "h"], [1, "water", 5, "glass"], [3, "exercise", 30, "min", "walk"], [20, "money", 900, "$", "rent"], [5, "money", 40, "$", "gas"]].map(([back, kind, value, unit, text = ""], i) => ({ id: `a${i}`, kind, at: day(back), made: day(back), value, unit, text }));
const TALK = [["groceries 85", /^Written down: \$85 for groceries\./], ["that was wrong, it was 58", /^Changed to \$58 for groceries\./], ["no, that was yesterday", /^Changed: \$58 for groceries, yesterday\./], ["lunch was 14 dollars", /^Written down: \$14 for lunch\./], ["filled up the car for 45", /^Written down: \$45 for gas\./], ["change the gas to 48 dollars", /^Changed to \$48 for gas\./], ["what do I spend the most on?", /^Home and bills: \$900 of the \$1,060/], ["when did I last pay rent?", /\$900 for rent\.$/], ["how much was the rent?", /^\$900 for rent/],
  ["I'm down to 178 pounds", /^Written down: 178 pounds\. That is 2 pounds less/], ["how is my weight doing?", /^4 pounds less/], ["I slept 7 hours", /^Written down: 7 hours of sleep\./], ["how have I been sleeping?", /of sleep a night/], ["I ran 3 miles", /^Written down: 3 miles, run\./], ["how much water do I drink a day?", /water written down: 5 glasses/], ["did I drink enough water today?", /No water|Nothing is written down/]];
const DESKTOP = { viewport: { width: 1396, height: 889 } };
await Promise.all([["desktop", DESKTOP], ["phone", PHONE]].map(async ([name, options]) => {
  const { context, page, errors, say, shot } = await open(options, { storage: { "athena.track.v1": JSON.stringify({ v: 1, items }) } }), all = () => page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].map(node => node.textContent.replace(/\s+/g, " ").trim()));
  for (const [said, want] of TALK) {
    const before = (await all()).length; await say(said); await page.waitForFunction(n => document.querySelectorAll("#messages .message .message-content").length > n + 1, before); await page.waitForTimeout(150);
    assert.match((await all()).at(-1), want, `${name}: ${said}`); if (/most on/.test(said)) await shot(`${name}-1-most`);
  }
  assert.deepEqual(asked, [], "her model is not asked"); await shot(`${name}-2-chat`);
  assert.deepEqual(errors, []); await context.close();
}));
// Without anything kept she asks first (TRACK-REAL-1), and keeps nothing until "yes".
{ const { context, page, say } = await open(DESKTOP); await say("I slept 7 hours"); await page.waitForFunction(() => /Shall I write down 7 hours of sleep/.test(document.querySelector("#messages")?.textContent ?? "")); assert.ok(!await page.evaluate(() => /"sleep"/.test(localStorage.getItem("athena.track.v1") ?? ""))); await say("yes"); await page.waitForFunction(() => /"sleep"/.test(localStorage.getItem("athena.track.v1") ?? "")); assert.equal(asked.length, 0); await context.close(); }
await close(); console.log(`TRACK-WORDS-1 proof passed. Pictures in ${out}`);
