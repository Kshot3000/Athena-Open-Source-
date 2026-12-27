// HABITS-1 browser proof: a habit begun and ticked by saying it, then on the
// page: ticked, a day of last week pressed, changed, reminded of, deleted and
// brought back, and there again after a reload. Usage:
// NODE_PATH=$(npm root -g) node tests/habits-browser.mjs [folder]
// ONLY=pc,phone,window,small,tall,german does some of them.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { HABITS_KEY, dayNumber } from "../ui/habits-logic.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/habits"), app = await launch(folder), today = dayNumber(new Date());
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["tall", { viewport: { width: 820, height: 1000 } }], ["german", PHONE]];
/** Habits of somebody who has done this for a while. */
const days = (from, keep) => Array.from({ length: from }, (_, at) => today - at - 1).filter((_, at) => keep(at)).reverse();
const LATER = { v: 1, habits: [{ name: "Read", days: [0, 1, 2, 3, 4, 5, 6], times: 0, start: today - 170, marks: days(170, at => at < 23 || at % 9 > 2) }, { name: "Drink water", days: [0, 1, 2, 3, 4, 5, 6], times: 0, start: today - 60, marks: days(60, at => at % 5 !== 3) }, { name: "Gym", days: [0, 1, 2, 3, 4, 5, 6], times: 3, start: today - 90, marks: days(90, at => at % 2 === 0) }, { name: "Practice the guitar", days: [1, 2, 3, 4, 5], times: 0, start: today - 40, marks: days(40, at => ![0, 6].includes((today - at - 1 + 4) % 7)) }, { name: "Go to bed on time", days: [0, 1, 2, 3, 4, 5, 6], times: 0, start: today - 12, marks: days(12, at => at !== 4) }] };
try {
  for (const [size, options] of SIZES.filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    const storage = size === "german" ? { "athena.language.v1": "de" } : {}, { page, errors, shot, say, lastReply, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage });
    const touch = !!options.isMobile, narrow = touch || size === "tall", tap = to => touch ? page.tap(to) : page.click(to), press = part => tap(`#habits [data-hb=${part}]`), text = part => page.textContent(`#habits [data-hb=${part}]`), kept = () => page.evaluate(key => JSON.parse(localStorage.getItem(key))?.habits, HABITS_KEY);
    const reply = async (words, want) => { await say(words); await page.waitForFunction(want => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent.trim() === want, want).catch(async () => assert.equal((await lastReply()).trim(), want, words)); };
    const inside = async when => {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#habits *")].filter(node => { const box = node.getBoundingClientRect(); return box.width && !node.closest("svg") && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#habits button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1); }).map(node => node.textContent)), [], `${size}, ${when}: buttons large enough for their words`);
    };
    if (size === "german") {
      await openAbility(page, "nav-habits"); await page.waitForSelector("#habits[open]"); assert.equal(await text("ask"), "Was möchtest du dir angewöhnen?"); await inside("new"); await shot("german-new"); await tap("#habits [data-hb=ideas] button:nth-child(2)"); 
      await tap("#habits [data-how=times]"); await inside("times"); await press("start"); assert.equal((await kept())[0].name, "Lesen"); await tap("#habits .hb-tick"); assert.equal(await text("sum"), "Für heute alles geschafft"); await inside("list"); await shot("german-list"); await tap("#habits .hb-open"); await inside("one"); await shot("german-one"); assert.deepEqual(errors, []); await context.close(); continue;
    }

    // Said: begun, done, asked about. The page opens for the new one only.
    await say("start a habit of reading every day"); await page.waitForSelector("#habits[open]"); await inside("first"); await press("close"); await page.waitForSelector("#habits", { state: "hidden" });
    await reply("I read today", "Done: Reading."); await reply("I read yesterday", "Done yesterday: Reading. 2 days in a row."); await reply("what's my reading streak", "Reading: 2 days in a row. That is your best so far."); await reply("how are my habits", "All of today's habits are done."); assert.deepEqual((await kept())[0].marks, [today - 1, today]); await shot(`${size}-chat`);

    // On the page: another one, for certain days, and its name can't be taken twice.
    await openAbility(page, "nav-habits"); await page.waitForSelector("#habits[open]"); await press("add"); await inside("new"); await shot(`${size}-new`); await press("start"); assert.equal(await text("wrong"), "Write down what you want to keep up."); await page.fill("#habits [data-hb=name]", "reading"); await press("start"); assert.equal(await text("wrong"), "You have a habit with this name already.");
    await tap("#habits [data-hb=ideas] button:nth-child(1)"); await tap("#habits [data-how=days]"); await tap(`#habits [data-hb=days] [data-day="3"]`); await inside("days"); await shot(`${size}-days`); await press("start"); assert.deepEqual((await kept())[1].days, [1, 2, 4, 5]); assert.equal((await kept())[1].name, "Drink water");
    await tap("#habits .hb-row:nth-child(2) .hb-tick"); assert.deepEqual((await kept())[1].marks, [today]); assert.equal(await text("sum"), "All done for today"); await press("undo"); assert.deepEqual((await kept())[1].marks, []);

    // One of them: a day before, other words, a reminder that goes along, and away and back.
    await tap("#habits .hb-row:nth-child(1) .hb-open"); await page.waitForSelector("#habits [data-hb=one]"); await inside("one"); if (new Date().getDate() > 2) { await tap(`#habits [data-day="${today - 2}"].hb-day`); assert.equal(await text("run"), "3"); }
    const bells = () => page.evaluate(() => (JSON.parse(localStorage.getItem("athena.routines.v1"))?.routines ?? []).map(({ text, days, times }) => ({ text, days, times })));
    await page.fill("#habits [data-hb=time]", "21:30"); await press("remind"); assert.deepEqual(await bells(), [{ text: "Reading", days: [0, 1, 2, 3, 4, 5, 6], times: [1290] }]); assert.match(await text("at"), /^I remind you at 9:30\sPM\.$/); await inside("reminded");
    await press("edit"); await page.fill("#habits [data-hb=name]", "Read a book"); await tap("#habits [data-how=days]"); await inside("change"); await press("start"); assert.deepEqual(await bells(), [{ text: "Read a book", days: [1, 2, 3, 4, 5], times: [1290] }]);
    if (narrow) await tap("#habits .hb-row:nth-child(1) .hb-open"); await press("drop"); assert.equal(await text("said"), "Deleted: Read a book. Undo brings it back."); assert.deepEqual(await bells(), []); await press("undo"); assert.equal((await kept()).length, 2); assert.equal((await bells()).length, 1);
    await press("close"); await page.reload(); await openAbility(page, "nav-habits"); await page.waitForSelector("#habits[open]"); assert.equal(await page.textContent("#habits .hb-row:nth-child(1) b"), "Read a book"); await context.close();

    // After months, and with as many as fit.
    const later = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { [HABITS_KEY]: JSON.stringify(LATER) } }), go = to => touch ? later.page.tap(to) : later.page.click(to);
    await openAbility(later.page, "nav-habits"); await later.page.waitForSelector("#habits[open]"); await go("#habits .hb-row:nth-child(2) .hb-tick"); await go("#habits .hb-row:nth-child(5) .hb-tick"); await go(`#habits .hb-row:nth-child(1) .hb-tick`); await later.shot(`${size}-later`); if (narrow) { await go("#habits .hb-row:nth-child(1) .hb-open"); await later.shot(`${size}-later-one`); }
    assert.equal(await later.page.textContent("#habits [data-hb=run]"), "28"); assert.equal(await later.page.evaluate(() => { const root = document.querySelector("#habits"); return root.scrollWidth - root.clientWidth; }), 0); assert.deepEqual([...errors, ...later.errors], []); await later.context.close();
  }
  console.log(`Habits: passes, pictures in ${folder}`);
} finally { await app.close(); }
