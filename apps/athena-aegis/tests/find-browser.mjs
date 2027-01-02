// FIND-1: one search for everything, in a browser.
// node tests/find-browser.mjs <folder for pictures>
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/find", { bars: true, answer: () => "Here you are." });
const day = 864e5, chat = (id, title, ago, ...words) => ({ id, title, messages: words.map((content, at) => ({ role: at % 2 ? "assistant" : "user", content, mode: "athena", ts: new Date(Date.now() - ago + at * 1000).toISOString() })) });
const long = Array.from({ length: 30 }, (_, at) => `Paragraph ${at + 1} about the road, the hotel and the food along the way.`).join("\n\n");
const threads = [chat("a", "Dinner for six", 6e4, "dinner for six", "Roast a chicken."), chat("b", "Winter tires for the car", 1.01 * day, "winter tires", "Change them in November."),
  chat("c", "Trip to Rome", 40 * day, "trip to rome", `${long}\n\nPack the **blue umbrella**.`, "and then", long, "thanks", long)];
const storage = { "athena.keepConversations": "on", "athena.conversations.v1": JSON.stringify({ v: 1, savedAt: new Date().toISOString(), threads }) };

for (const [name, options] of [["desktop", { viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }], ["phone", { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" }]]) {
  const { page, shot, errors } = await app.open(options, { storage });
  const phone = name === "phone";
  const find = async words => {
    if (await page.isHidden("#oly-panel")) { if (phone) { await page.click("#mobile-menu"); await page.waitForTimeout(400); await page.click("#oly-find"); } else await page.keyboard.press("Control+k"); await page.waitForSelector("#oly-panel:not([hidden])"); }
    await page.fill("#oly-search", words);
    return page.evaluate(() => [...document.querySelectorAll("#oly-matches .oly-row")].map(row => row.querySelector("strong").textContent));
  };

  // It opens with the chats used last, says when that was, and shows no numbers.
  assert.deepEqual((await find("")).slice(0, 3), ["Dinner for six", "Winter tires for the car", "Trip to Rome"]);
  assert.equal(await page.textContent("#oly-matches .oly-row small"), new Date().getHours() || new Date().getMinutes() ? "Today" : "Yesterday");
  assert.equal(await page.evaluate(() => [...document.querySelectorAll(".oly-filter small")].map(count => count.textContent).join("")), "");
  assert.equal(await page.isVisible("#oly-add-files"), false, "choosing files stands with the files");
  await shot(`${name}-start`);

  // Words from inside a chat are found, shown, and opened at their place.
  assert.deepEqual(await find("umbrella"), ["Trip to Rome", "Ask Athena"]);
  assert.equal(await page.textContent("#oly-matches mark"), "umbrella");
  assert.equal(await page.textContent('.oly-filter[data-type="all"] small'), "1");
  await shot(`${name}-inside`);
  await page.press("#oly-search", "Enter");
  assert.equal(await page.isVisible("#oly-panel"), false);
  const seen = await page.evaluate(() => { const at = document.activeElement, box = at.getBoundingClientRect(); return { found: at.textContent.includes("blue umbrella"), glows: "found" in at.dataset, on: box.top < innerHeight && box.bottom > 0 }; });
  assert.deepEqual(seen, { found: true, glows: true, on: true });
  await page.waitForTimeout(2500);
  assert.equal(await page.locator("[data-found]").count(), 0, "it glows once");

  // A switch is shown, never turned over.
  assert.equal((await find("sounds"))[0], "Sounds");
  const before = await page.getAttribute("#drawer-sounds", "aria-pressed");
  await page.press("#oly-search", "Enter");
  assert.equal(await page.evaluate(() => document.activeElement.id), "drawer-sounds");
  assert.ok(await page.isVisible("#drawer-sounds")); assert.equal(await page.getAttribute("#drawer-sounds", "aria-pressed"), before);
  await shot(`${name}-setting`);
  assert.equal((await find("quick replies"))[0], "Quick replies");
  await page.press("#oly-search", "Enter");
  assert.ok(await page.isVisible("#quick-replies")); assert.ok(await page.isChecked("#quick-replies"));
  // One with a window of its own opens it.
  assert.equal((await find("captions"))[0], "Accessibility");
  await page.press("#oly-search", "Enter"); await page.waitForSelector("#access[open]"); await page.keyboard.press("Escape");

  // Words to ask with wait in the Ask bar, and never push out what is there.
  assert.equal((await find("timer"))[0], "Timer");
  await shot(`${name}-ask`);
  await page.press("#oly-search", "Enter");
  assert.equal(await page.inputValue("#prompt"), "Set a timer for 10 minutes");
  await find("dice"); await page.press("#oly-search", "Enter");
  assert.match(await page.textContent("#oly-card"), /Send or clear your message first/); assert.equal(await page.inputValue("#prompt"), "Set a timer for 10 minutes");
  await page.click(".oly-close-card");

  // Nothing is a dead end: the search goes to her, and the draft waits.
  assert.deepEqual(await find("zebra stripes"), ["Ask Athena"]);
  assert.match(await page.textContent("#oly-empty"), /Nothing matches/);
  await shot(`${name}-none`);
  const count = await page.locator("#messages .message").count();
  await page.press("#oly-search", "Enter");
  await page.waitForFunction(count => document.querySelectorAll("#messages .message").length >= count + 2, count);
  assert.match(await page.textContent("#messages"), /zebra stripes/); assert.equal(await page.inputValue("#prompt"), "Set a timer for 10 minutes");
  // A whole question goes to her first.
  assert.equal((await find("how do i roast a chicken"))[0], "Ask Athena");
  // One kind without a match leads back to all of it.
  if (!phone) {
    await find(""); await page.click('.oly-filter[data-type="session"]'); await page.fill("#oly-search", "piano");
    await page.click("text=Look in everything"); assert.equal(await page.textContent("#oly-matches strong"), "Instruments");
    await page.keyboard.press("ArrowDown"); await page.keyboard.press("ArrowDown"); assert.equal(await page.evaluate(() => document.activeElement.querySelector("strong").textContent), "Music");
  }
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(errors ?? [], []);
  await page.context().close();
}
// FIND-FIRST-1: with many notes the first rows stand there at once, all the others follow by themselves, and the order stays.
{
  const notes = Array.from({ length: 400 }, (_, at) => ({ id: `n${at}`, text: `Friend number ${at} likes tea`, ts: new Date(Date.now() - at * 6e4).toISOString() }));
  const { page, errors } = await app.open({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" }, { storage: { ...storage, "athena.memory.v1": JSON.stringify({ v: 1, notes }) } });
  const rows = () => page.$$eval("#oly-matches .oly-row", all => all.length); await page.waitForTimeout(800);
  const first = await page.evaluate(() => { document.querySelector("#oly-find-top").click(); return document.querySelectorAll("#oly-matches .oly-row").length; }); assert.ok(first > 40 && first <= 90, `${first} rows at once`);
  const want = Number((await page.textContent("#oly-count")).split(" ")[0]); assert.ok(want > 500, String(want)); await page.waitForFunction(want => document.querySelectorAll("#oly-matches .oly-row").length === want, want);
  const order = await page.$$eval('#oly-matches .oly-row[data-type="memory"] strong', all => all.map(each => each.textContent)); assert.deepEqual(order, notes.map(note => note.text));
  await page.fill("#oly-search", "tea"); await page.waitForTimeout(300); assert.equal(await page.$eval("#oly-matches > li:last-child strong", each => each.textContent), "Ask Athena", "her own row stays the last"); assert.equal(await rows(), 121);
  // Written on while rows are still being made: only the last search counts.
  await page.fill("#oly-search", ""); await page.fill("#oly-search", "Friend number 399"); await page.waitForTimeout(600); assert.ok(await rows() < 10);
  assert.deepEqual(errors ?? [], []); await page.context().close();
}
await app.close();
console.log("find: ok");
