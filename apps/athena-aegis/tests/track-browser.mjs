// TRACK-1 browser proof: told in the chat, then looked at and changed on the screen.
// Usage: NODE_PATH=$(npm root -g) node tests/track-browser.mjs [output folder]
// ONLY=desktop,wide,narrow,phone picks one part.
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";
import { openAbility } from "./open-ability.mjs";

let asked = [];
const { open, close, out } = await launch(process.argv[2] ?? "/tmp/track-proof", { answer: prompt => { asked.push(prompt); return "I've logged your $300 expense for food."; } });
const day = back => { const d = new Date(); d.setDate(d.getDate() - back); d.setHours(12, 5, 0, 0); return Math.min(d.getTime(), Date.now() - 60_000); };
let n = 0; const item = (kind, back, value, unit, text = "", more = {}) => ({ id: `a${n++}`, kind, at: day(back), made: day(back), value, unit, text, ...more });
const items = [...[[1, 45, "gas"], [2, 86.2, "groceries"], [4, 30, "movie tickets"], [7, 120, "electric bill"], [9, 22, "pizza"], [13, 60, "shoes"], [18, 18.75, "lunch"], [22, 95, "groceries"], [27, 40, "gas"]].map(([back, value, text]) => item("money", back, value, "$", text)),
  ...Array.from({ length: 14 }, (_, i) => item("weight", i * 2 + 1, Math.round((181 + i * .3 + Math.sin(i * 2)) * 10) / 10, "lb")), ...Array.from({ length: 7 }, (_, i) => item("pressure", i * 3 + 1, 121 + i % 5, "", "", { low: 77 + i % 4 }))];
const only = process.env.ONLY?.split(",");

const SIZES = [["desktop", { viewport: { width: 1396, height: 889 } }], ["wide", { viewport: { width: 2560, height: 1369 } }], ["narrow", { viewport: { width: 1000, height: 760 } }], ["phone", PHONE]];
await Promise.all(SIZES.filter(([each]) => !only || only.includes(each)).map(async ([name, options]) => {
  const { context, page, errors, say, shot } = await open(options, { storage: { "athena.track.v1": JSON.stringify({ v: 1, items }) } });
  const ui = key => `#track [data-track="${key}"]`, stored = () => page.evaluate(() => JSON.parse(localStorage.getItem("athena.track.v1")).items);
  const tell = async (words, about) => {
    const before = await page.locator("#messages .message .message-content").count(); await say(words);
    await page.waitForFunction(([n, about]) => { const all = [...document.querySelectorAll("#messages .message .message-content")]; return all.length > n + 1 && new RegExp(about, "i").test(all.at(-1).textContent); }, [before, about]);
    return page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1).textContent.replace(/\s+/g, " ").trim());
  };
  // In the chat.
  assert.equal(await tell("I spent 12 dollars on lunch", "lunch"), "Written down: $12 for lunch."); assert.equal(await tell("and 5 on coffee", "coffee"), "Written down: $5 for coffee. That makes $17 today."); assert.equal(await tell("no, it was 4.50", "Changed"), "Changed to $4.50 for coffee.");
  assert.match(await tell("how much did I spend today?", "16"), /^\$16\.50 today\..*\$4\.50 for coffee.*\$12 for lunch/); assert.equal(await tell("I drank a glass of water", "water"), "Written down: 1 glass of water."); assert.equal(await tell("another one", "makes"), "Written down: 1 glass of water. That makes 2 glasses today.");
  assert.match(await tell("log my blood pressure 190 over 125", "very high"), /measure again/); assert.equal(await tell("undo", "out again"), "Taken out again: 190 over 125."); await shot(`${name}-1-chat`);
  if (name === "desktop") {
    assert.deepEqual(asked, [], "her model is not asked to keep anything");
    // What slips past the app is not pretended either.
    assert.match(await tell("I spent $300 on food this month", "by the day"), /Say which day/);
    assert.match(await tell("Please log my food costs, about $300 in all", "have not done"), /nothing has changed/); assert.equal(asked.length, 1);
    assert.equal((await stored()).filter(i => i.value === 300).length, 0);
  }
  // The screen.
  await openAbility(page, "nav-track"); await page.waitForSelector("#track[open]"); await page.waitForTimeout(300); await shot(`${name}-2-spending`);
  assert.equal(await page.textContent(ui("name")), "Spending"); assert.equal(await page.textContent(ui("sum")), "$533.45"); assert.equal(await page.locator("#track .track-chart .track-bar").count(), 10, "one bar for each day with something on it");
  const first = () => page.locator("#track .track-text").first();
  await page.fill(ui("quick"), "8 parking"); await page.press(ui("quick"), "Enter"); assert.equal(await first().textContent(), "$8 for parking"); await page.click(ui("undo")); assert.equal(await first().textContent(), "$4.50 for coffee");
  await page.fill(ui("quick"), "hello there"); await page.press(ui("quick"), "Enter"); assert.match(await page.textContent(ui("said")), /can't read that/); assert.equal(await page.inputValue(ui("quick")), "hello there", "what was typed stays"); await page.fill(ui("quick"), "");
  await first().click(); await page.fill("#track .track-write input", "$5 tea"); await page.keyboard.press("Enter"); assert.equal(await first().textContent(), "$5 for tea");
  await page.locator("#track .track-off").first().click(); assert.equal(await first().textContent(), "$12 for lunch"); await page.click(ui("undo"));
  await page.click("#track [data-days='7']"); assert.equal(await page.textContent(ui("about")), "in the last 7 days"); await page.click("#track [data-days='30']");
  if (name === "desktop") {
    const [table] = await Promise.all([page.waitForEvent("download", { timeout: 1500 }).catch(() => null), page.click(ui("save"))]); assert.equal(table, null, "in the app the system's own save window is asked"); assert.match(await page.textContent(ui("said")), /could not be saved/, "this stand-in has none, and she says so");
  }
  // TRACK-LOOK-1: a day stands beside its entries, so one entry takes one row.
  const days = await page.evaluate(() => [...document.querySelectorAll("#track .track-day")].map(day => { const head = day.querySelector("h4").getBoundingClientRect(), list = day.querySelector("ul").getBoundingClientRect(); return { beside: head.right <= list.left + 1, rows: day.querySelectorAll(".track-item").length, high: day.getBoundingClientRect().height }; }));
  assert.ok(days.length >= 7 && days.every(d => d.beside), "the day stands beside what was written down"); for (const d of days) if (d.rows === 1) assert.ok(d.high < 70, `${name}: one entry is ${d.high} high`);
  for (const kind of ["weight", "pressure", "sugar", "journal"]) { await page.click(`#track [data-kind="${kind}"] button`); if (kind === "weight" && name !== "phone") { await page.locator("#track .track-chart svg").scrollIntoViewIfNeeded(); await page.hover("#track .track-chart svg"); assert.match(await page.textContent("#track .track-tip"), /pounds/); } await page.waitForTimeout(150); await shot(`${name}-3-${kind}`); }
  assert.equal(await page.isVisible(ui("look")), false, "a journal has no chart");
  await page.fill(ui("page"), "We went to the lake.\nThe water was freezing."); await page.locator("#track form[data-track=form] button").click(); assert.equal(await first().textContent(), "We went to the lake.\nThe water was freezing.");
  await page.click('#track [data-kind="sugar"] button'); await page.fill(ui("quick"), "55"); await page.press(ui("quick"), "Enter"); assert.match(await page.textContent(ui("care")), /low\. Act now/); assert.equal(await page.locator("#track .track-chart svg").count(), 0, "one reading has no course to draw"); assert.equal(await page.textContent(ui("about")), "only one entry in the last 30 days");
  assert.ok(await page.evaluate(() => { const care = document.querySelector("#track [data-track=care]"); return care.scrollHeight <= care.clientHeight + 1; }), `${name}: what to do about it is read whole`); await shot(`${name}-4-care`);
  await page.click('#track [data-kind="money"] button');
  // BUDGET-1: a budget, on the screen and then in the chat.
  await page.click(ui("budget")); await page.fill("#track [name=what]", "Groceries"); await page.fill("#track [name=value]", "abc"); await page.press("#track [name=value]", "Enter"); assert.match(await page.textContent(ui("said")), /can't read that/); await page.fill("#track [name=value]", "400"); await shot(`${name}-5-budget-form`); await page.press("#track [name=value]", "Enter");
  const limits = () => page.evaluate(() => [...document.querySelectorAll("#track [data-track=limits] li")].map(li => li.querySelector("button").innerText.replace(/\s+/g, " ")));
  assert.match((await limits())[0], /^Groceries \$[\d.]+ \$[\d.]+ of \$400 left this month$/); assert.equal((await stored()).some(i => i.value === 400), false);
  await page.fill(ui("quick"), "set a weekly budget of 10 for eating out"); await page.press(ui("quick"), "Enter"); assert.match((await limits())[1], /^Eating out .* over this week$/);
  await page.locator("#track [data-track=limits] .track-text").first().click(); assert.equal(await page.inputValue("#track [name=value]"), "400"); await page.fill("#track [name=value]", "450"); await page.press("#track [name=value]", "Enter"); assert.match((await limits())[0], /of \$450/); await page.locator("#track [data-track=budgets]").scrollIntoViewIfNeeded(); await page.waitForTimeout(150);
  if (name === "phone") { await page.evaluate(() => { document.querySelector("#track").scrollTop = 1e6; }); const [note, set] = await page.evaluate(() => ["status", "budget"].map(key => document.querySelector(`#track [data-track=${key}]`).getBoundingClientRect().toJSON())); assert.ok(set.bottom <= note.top, "the note with Undo does not lie on Set a budget"); }
  await shot(`${name}-6-budgets`);
  await page.locator("#track [data-track=limits] .track-off").last().click(); assert.equal((await limits()).length, 1); await page.click(ui("undo")); assert.equal((await limits()).length, 2);
  // Nothing lies on top of something else, and nothing is cut off at the side.
  const boxes = await page.evaluate(() => [...document.querySelectorAll("#track > .pulse-panel")].filter(node => node.checkVisibility()).map(node => { const { left, right, top, bottom } = node.getBoundingClientRect(); return { left, right, top, bottom }; }));
  for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) assert.ok(a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1, `${name}: panels overlap`);
  assert.deepEqual((await tooWide(page, "#track *")).filter(each => each && !/track-side/.test(each)), []);
  // Still there after a restart.
  const count = (await stored()).length; await page.reload(); await page.waitForTimeout(1200); assert.equal((await stored()).length, count);
  assert.match(await tell("I spent 20 dollars on groceries", "leaves"), /That leaves \$[\d.]+ of your \$450 for groceries this month\.$/); assert.match(await tell("what are my budgets", "Eating out"), /Groceries: .* left this month/); await shot(`${name}-7-chat-budgets`);
  assert.deepEqual(errors, []); await context.close();
}));
await close(); console.log(`TRACK-1 proof passed. Pictures in ${out}`);
