// REMIND-LOOK-1 browser proof, in the real page: the Reminders window empty and filled, an idea pressed, one cancelled
// and put back, on a PC, on a phone and in German.
// Usage: NODE_PATH=$(npm root -g) node tests/reminders-look-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/reminders-look");
const NOW = new Date(2026, 11, 22, 15, 10), at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString();
const held = [["a", "take the bread out", at(22, 15, 50)], ["b", "call mom", at(23, 9)], ["c", "pay the rent", at(23, 17)], ["d", "pick up the birthday cake from the bakery in the old town", at(26, 11)]].map(([id, text, due]) => ({ id, text, due, set: at(22, 15) }));

const PC = { viewport: { width: 1396, height: 889 } };

async function look(options, name, code) {
  const open = async storage => {
    const got = await app.open({ ...options, deviceScaleFactor: 2 }, { storage: { "athena.sounds.v1": "off", ...(code && { "athena.language.v1": code }), ...storage }, init: `{const Real=Date,ahead=${+NOW}-Real.now();globalThis.Date=class extends Real{constructor(...a){a.length?super(...a):super(Real.now()+ahead)}static now(){return Real.now()+ahead}}}` });
    await got.page.evaluate(() => document.querySelector("#nav-reminders").click()); await got.page.waitForSelector("#reminders[open]"); return got;
  };
  const texts = (page, selector) => page.$$eval(selector, all => all.filter(node => node.checkVisibility()).map(node => node.textContent));
  const kept = page => page.evaluate(() => JSON.parse(localStorage.getItem("athena.reminders.v1") ?? '{"reminders":[]}').reminders.map(r => r.text));
  const status = page => page.textContent("[data-remind=status]");

  const first = await open({}), { page } = first;
  await page.waitForTimeout(500); await first.shot(`${name}-empty`);
  assert.deepEqual(await tooWide(page, "#reminders, #reminders *"), []);
  assert.deepEqual(await texts(page, "#reminders h3"), [], "no heading over nothing");
  await page.locator(".remind-ideas button").nth(1).click();
  assert.deepEqual(await kept(page), [], "an idea sets nothing by itself");
  assert.deepEqual([await page.inputValue("[data-remind=what]"), await page.inputValue("[data-remind=day]"), await page.inputValue("[data-remind=time]")], [code === "de" ? "Mama anrufen" : "Call mom", "2026-12-23", "09:00"]);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.remind), "submit"); await page.keyboard.press("Enter");
  assert.deepEqual((await kept(page)).map(text => text.toLowerCase()), [code === "de" ? "mama anrufen" : "call mom"]);
  assert.equal(await page.isVisible("#reminder-empty"), false);
  const narrow = options !== PC, lit = p => p.$$eval("#reminders .remind-new strong", all => all.map(node => node.textContent.toLowerCase()));
  assert.deepEqual(await lit(page), [code === "de" ? "mama anrufen" : "call mom"], "the new one lights up");
  // REMIND-PHONE-1: a narrow window says when in one line that follows what is typed, and opens the fields at a press.
  assert.deepEqual([await page.isVisible("[data-remind=when]"), await page.isVisible("[data-remind=day]")], [narrow, !narrow]);
  if (narrow) {
    assert.equal(await page.evaluate(() => document.activeElement.id), "reminders-title", "no keyboard by itself");
    if (!code) { await page.fill("[data-remind=what]", "take my pills every day at 8"); assert.equal((await page.textContent("[data-remind=when]")).replace(/\s/g, " "), "Tomorrow, 8:00 AMEvery day"); await first.shot(`${name}-typed`); }
    await page.locator("[data-remind=when]").tap(); assert.equal(await page.getAttribute("[data-remind=when]", "aria-expanded"), "true");
    await page.waitForTimeout(200); await first.shot(`${name}-fields`); assert.deepEqual(await tooWide(page, "#reminders, #reminders *"), []);
    await page.fill("[data-remind=time]", ""); await page.click("[data-remind=submit]"); assert.equal(await page.isVisible("[data-remind=time]"), true);
    await page.fill("[data-remind=time]", "16:00");
  } else assert.equal(await page.evaluate(() => document.activeElement.dataset.remind), "what");
  await page.fill("[data-remind=what]", "stretch"); await page.selectOption("[data-remind=repeat]", "daily"); await page.click("[data-remind=submit]");
  assert.deepEqual(await lit(page), ["stretch"], "only the new one"); assert.equal(await page.isVisible("[data-remind=day]"), !narrow, "the fields fold again");
  await page.waitForTimeout(300); await first.shot(`${name}-added`);
  await page.locator("#routine-list .remind-cancel").click(); assert.equal(await page.locator("#routine-list li").count(), 0);
  await page.locator("[data-remind=status] button").click(); assert.equal(await page.locator("#routine-list li").count(), 1, "what repeats comes back too");
  assert.deepEqual(first.errors, []); await first.context.close();

  const full = await open({ "athena.reminders.v1": JSON.stringify({ v: 1, reminders: held }) }), p = full.page;
  assert.deepEqual(await lit(p), [], "nothing is new when the window opens");
  if (narrow) assert.ok(await p.$$eval("#reminder-list li strong", all => all.every(node => node.getBoundingClientRect().height < 60)), "a long one takes two lines at most");
  await p.waitForTimeout(500); await full.shot(`${name}-full`); assert.deepEqual(await tooWide(p, "#reminders, #reminders *"), []);
  assert.deepEqual(await texts(p, "#reminder-list .remind-day"), code === "de" ? ["Heute", "Morgen", "Samstag"] : ["Today", "Tomorrow", "Saturday"]);
  assert.deepEqual(await texts(p, ".remind-soon"), [code === "de" ? "In 40 Minuten" : "In 40 minutes"]);
  assert.ok(await p.$$eval(".remind-cancel", all => all.every(node => node.getBoundingClientRect().width >= 40 && node.getAttribute("aria-label").length > 8)), "every cross can be hit and says what it cancels");
  await p.locator("#reminder-list .remind-cancel").nth(1).click();
  assert.equal((await kept(p)).length, 3); assert.match(await status(p), code === "de" ? /^Gelöscht: Call mom\.Zurückholen$/ : /^Cancelled: Call mom\.Put it back$/);
  assert.equal(await p.evaluate(() => document.activeElement.closest("[data-remind=status]") !== null), true, "the keyboard stands on the way back");
  await p.waitForTimeout(300); await full.shot(`${name}-cancelled`);
  await p.keyboard.press("Enter"); assert.deepEqual(await kept(p), held.map(r => r.text), "back at its place"); assert.equal(await status(p), code === "de" ? "Zurückgeholt." : "Put back.");
  // Too late: the bread's time passes while the way back stands there.
  await p.locator("#reminder-list .remind-cancel").first().click(); await p.evaluate(() => { const real = Date.now; Date.now = () => real() + 3_600_000; });
  await p.locator("[data-remind=status] button").click(); assert.equal((await kept(p)).length, 3); assert.equal(await p.getAttribute("[data-remind=status]", "data-tone"), "error");
  assert.deepEqual(full.errors, []); await full.context.close();
}
await Promise.all([look(PC, "pc"), look(PHONE, "phone"), look(PHONE, "phone-de", "de")]);
await app.close(); console.log(`reminders-look: passed, pictures in ${app.out}`);
