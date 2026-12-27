// BILLS-1 browser proof: a bill added and paid by saying it, then on the page:
// another one, a wrong form, a reminder that goes along, the months, deleted and
// brought back, and there again after a reload. Usage:
// NODE_PATH=$(npm root -g) node tests/bills-browser.mjs [folder]
// ONLY=pc,phone,window,small,tall,german does some of them.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { BILLS_KEY, dateOf, dayNumber, turnDay } from "../ui/bills-logic.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/bills"), app = await launch(folder), now = new Date(), today = dayNumber(now), first = dayNumber(new Date(now.getFullYear(), now.getMonth(), 1, 12));
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["tall", { viewport: { width: 820, height: 1000 } }], ["german", PHONE]];
const typed = day => { const date = dateOf(day); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; }, words = day => dateOf(day).toLocaleDateString("en-US", { month: "long", day: "numeric" });
/** Bills of a home: day of the month, cents, how often, whether it pays itself. */
const LATER = { v: 1, bills: [["Rent", 1, 120000, "month"], ["Internet", 5, 6000, "month", true], ["Spotify", 8, 1199, "month", true], ["Electricity", 15, 9250, "month"], ["Phone", 20, 4500, "month"], ["Netflix", 28, 1549, "month", true]].map(([name, at, cents, every, auto = false]) => ({ name, cents, money: "USD", every, first: first + at - 1, auto, paid: name === "Rent" ? [first] : [], bell: "" })).concat([["Car insurance", 2, 60000, "half"], ["Water", 1, 7400, "quarter"], ["Amazon Prime", 7, 13900, "year"]].map(([name, months, cents, every], at) => ({ name, cents, money: "USD", every, first: turnDay({ first: first + 9 + at, every: "month" }, months), auto: name === "Amazon Prime", paid: [], bell: "" }))) };
try {
  for (const [size, options] of SIZES.filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    const storage = size === "german" ? { "athena.language.v1": "de", [BILLS_KEY]: JSON.stringify(LATER) } : {}, { page, errors, shot, say, lastReply, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage });
    const touch = !!options.isMobile, tap = to => touch ? page.tap(to) : page.click(to), press = part => tap(`#bills [data-bl=${part}]`), text = part => page.textContent(`#bills [data-bl=${part}]`), kept = () => page.evaluate(key => JSON.parse(localStorage.getItem(key))?.bills, BILLS_KEY);
    if (size !== "german") { await openAbility(page, "nav-bills"); await page.waitForSelector("#bills[open]"); await shot(`${size}-empty`); await press("close"); await page.waitForSelector("#bills", { state: "hidden" }); }
    const reply = async (words, want) => { await say(words); await page.waitForFunction(want => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent.trim() === want, want).catch(async () => assert.equal((await lastReply()).trim(), want, words)); };
    const inside = async when => {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#bills *")].filter(node => { const box = node.getBoundingClientRect(); return box.width && !node.closest("svg") && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#bills button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1); }).map(node => node.textContent)), [], `${size}, ${when}: buttons large enough for their words`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#bills dd")].filter(node => node.scrollWidth > node.clientWidth + 1).map(node => node.textContent)), [], `${size}, ${when}: sums fit`);
    };
    if (size === "german") {
      await openAbility(page, "nav-bills"); await page.waitForSelector("#bills[open]"); await inside("list"); await shot("german-list"); assert.match(await text("sum"), /zu zahlen$|bezahlt$/); await press("add"); assert.equal(await text("ask"), "Was musst du bezahlen?"); await inside("new"); await shot("german-new");
      await tap("#bills [data-bl=ideas] button:nth-child(4)"); await page.fill("#bills [data-bl=name]", "Verein"); await page.fill("#bills [data-bl=amount]", "1.250,50 €"); await page.fill("#bills [data-bl=date]", typed(today + 3)); await press("save"); const made = (await kept()).at(-1); assert.deepEqual([made.name, made.cents, made.money], ["Verein", 125050, "EUR"]); await inside("two moneys"); assert.deepEqual(errors, []); await context.close(); continue;
    }

    // Said: one that is whole, one without its day, paid, asked about.
    await say(`add a bill: rent 1200 dollars on ${words(today)}, every month`); await page.waitForSelector("#bills[open]"); await inside("first"); assert.equal((await lastReply()).trim().slice(0, 57), "Added to your bills: Rent, $1,200.00, every month. Next o"); await press("close"); await page.waitForSelector("#bills", { state: "hidden" });
    await reply("what bills are due today", `Due today, $1,200.00: Rent, $1,200.00, ${words(today)}.`); await say("I paid the rent"); await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).bills[0].paid.length === 1, BILLS_KEY); await reply("how much are my bills a month", "Your bills come to $1,200.00 a month, $14,400.00 a year. They are: Rent, $1,200.00, every month."); await shot(`${size}-chat`);
    await say("add netflix 15.49 a month to my bills"); await page.waitForSelector("#bills[open]"); assert.equal(await page.inputValue("#bills [data-bl=name]"), "Netflix"); assert.equal(await page.inputValue("#bills [data-bl=amount]"), "15.49"); await press("save"); assert.equal(await text("wrong"), "Choose the day it is due next."); await inside("form"); await shot(`${size}-form`);
    await page.fill("#bills [data-bl=date]", typed(today + 40)); await press("save"); assert.equal((await kept())[1].auto, true); assert.equal((await kept())[1].first, today + 40);

    // On the page: taken names, a reminder, another price and day with the reminder along, away and back.
    await press("add"); await press("save"); assert.equal(await text("wrong"), "Write down what you pay for."); await page.fill("#bills [data-bl=name]", "rent"); await press("save"); assert.equal(await text("wrong"), "Write down how much it is."); await page.fill("#bills [data-bl=amount]", "5"); await page.fill("#bills [data-bl=date]", typed(today + 5)); await press("save"); assert.equal(await text("wrong"), "You have a bill with this name already.");
    await page.fill("#bills [data-bl=name]", "Water"); await tap("#bills [data-every=quarter]"); await tap("#bills [data-early='1']"); await press("save"); const bells = () => page.evaluate(() => (JSON.parse(localStorage.getItem("athena.routines.v1"))?.routines ?? []).map(({ text, times, every, from }) => ({ text, times, step: every.step, from }))), id = (await kept()).findIndex(({ name }) => name === "Water") + 1, open = `#bills [data-id="${id}"] .bl-open`;
    assert.deepEqual(await bells(), [{ text: "Water is due tomorrow", times: [540], step: 3, from: typed(today + 4) }]); await tap(open); assert.equal(await page.getAttribute("#bills [data-early='1']", "aria-pressed"), "true"); await inside("change"); await shot(`${size}-change`);
    await page.fill("#bills [data-bl=name]", "Water and waste"); await page.fill("#bills [data-bl=date]", typed(today + 8)); await press("save"); assert.deepEqual(await bells(), [{ text: "Water and waste is due tomorrow", times: [540], step: 3, from: typed(today + 7) }]);
    await tap(open); await press("drop"); assert.equal(await text("said"), "Deleted: Water and waste. Undo brings it back."); assert.deepEqual(await bells(), []); await press("undo"); assert.equal((await bells()).length, 1); assert.equal((await kept()).length, 3);
    await tap(`#bills [data-id="1"][data-day="${today}"] .bl-tick`); assert.deepEqual((await kept())[0].paid, []); await press("later"); await press("later"); await press("earlier"); await inside("next month");
    await press("close"); await page.reload(); await openAbility(page, "nav-bills"); await page.waitForSelector("#bills[open]"); assert.ok((await page.textContent("#bills [data-bl=list]")).includes("Water and waste")); assert.equal((await bells()).length, 1); await tap(open); assert.equal(await page.getAttribute("#bills [data-early='1']", "aria-pressed"), "true"); await context.close();

    // A home with all of them.
    const later = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { [BILLS_KEY]: JSON.stringify(LATER) } }), go = to => touch ? later.page.tap(to) : later.page.click(to);
    await openAbility(later.page, "nav-bills"); await later.page.waitForSelector("#bills[open]"); await later.shot(`${size}-later`); assert.equal(await later.page.textContent("#bills [data-bl=amonth]"), "$1,561.23"); assert.equal(await later.page.evaluate(() => { const root = document.querySelector("#bills"); return root.scrollWidth - root.clientWidth; }), 0);
    if (touch || size === "tall") { assert.ok(await later.page.evaluate(() => { const box = part => document.querySelector(`#bills ${part}`).getBoundingClientRect(); return box(".bl-side").top >= box(".bl-main .bl-acts").bottom && box(".bl-main .bl-acts").top >= box(".bl-row:last-child").bottom; }), `${size}: the year stands under the list`); await later.page.evaluate(() => document.querySelector("#bills .bl-side").scrollIntoView({ block: "end" })); await later.shot(`${size}-year`); } await go("#bills [data-at='2']"); assert.ok((await later.page.textContent("#bills [data-bl=list]")).includes("Car insurance")); await later.page.waitForTimeout(300); await later.shot(`${size}-month`); assert.deepEqual([...errors, ...later.errors], []); await later.context.close();
  }
  console.log(`Bills: passes, pictures in ${folder}`);
} finally { await app.close(); }
