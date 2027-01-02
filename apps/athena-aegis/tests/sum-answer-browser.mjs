// SUM-CARD-1, on a PC, a phone and a small one: an answer about money that is one sentence shows its figure, and a budget how much of it is gone.
// Usage: NODE_PATH=$(npm root -g) [ONLY=desktop,phone,small,strong,huge] node tests/sum-answer-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const BANK = "Date,Description,Amount\n6/3/2026,KROGER #412,-25.70\n6/9/2026,SHELL OIL,-40.00\n7/4/2026,BIG BOAT CO,-500.00\n7/9/2026,KROGER #412,-31.20\n7/15/2026,PAYROLL,2000.00\n";
const ASKS = [
  ["add Netflix 15.49 on the 5th every month to my bills", "$15.49", "done"], ["add rent 1200 due on the 1st every month to my bills", "$1,200.00", "done"], ["what do my bills come to", "$1,215.49 a month"], ["I paid the rent", "$1,200.00", "done"], ["how much would I save without Netflix", "$15.49 less a month"],
  ["my food budget is 400 a month", "$400 a month"], ["I spent 130 dollars on groceries", "$130", "done"], ["how much is left of my food budget", "$270 left"], ["make an invoice for Bob for 3 hours at 40 dollars", "$120.00 in all"],
];
const FILE = [["how much did I spend?", "$596.90"], ["and at kroger?", "$56.90"], ["what was my biggest purchase", "BIG BOAT CO, $500.00"]];
const app = await launch(process.argv[2] ?? "/tmp/sum-answer"), only = process.env.ONLY?.split(",");
for (const [label, options] of [["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE], ["huge", PHONE]].filter(([label]) => !only || only.includes(label))) {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce", timezoneId: "America/Chicago" }, { storage: { "athena.sounds.v1": "off" } });
  await page.evaluate(label => { if (label === "strong") document.documentElement.dataset.contrast = "more"; if (label === "huge") document.documentElement.dataset.words = "huge"; }, label);
  const ask = async ([words, most, done]) => {
    const before = await page.evaluate(() => document.querySelectorAll("#messages .message").length); await say(words); await page.waitForFunction(before => document.querySelectorAll("#messages .message").length > before + 1 && [...document.querySelectorAll("#messages .message")].at(-1).querySelector(".sum-card"), before, { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(350);
    await page.evaluate(() => document.querySelectorAll("dialog[open]").forEach(each => each.close()));
    const got = await page.evaluate(async () => { const card = [...document.querySelectorAll("#messages .message .message-content")].at(-1).querySelector(".sum-card"); if (!card) return null; const image = new Image(); image.src = /url\("(.+?)"\)/.exec(card.style.getPropertyValue("--thing"))[1]; await image.decode(); return { most: card.querySelector(".figure-most").textContent, done: "done" in card.dataset, bar: card.querySelector(".sum-bar")?.style.getPropertyValue("--part") ?? "", wide: image.naturalWidth }; });
    assert.ok(got, `${label}: ${words}: a card`); assert.equal(got.most, most, words); assert.equal(got.done, done === "done", words); assert.ok(got.wide > 40, `${words}: its picture`); return got;
  };
  for (const [at, each] of ASKS.entries()) { const { bar } = await ask(each); if (/is left of/.test(each[0])) assert.equal(bar, "0.325"); if (at % 3 === 2) await shot(`${label}-${1 + (at - 2) / 3}`); }
  await page.setInputFiles("#attach-file", { name: "bank.csv", mimeType: "text/csv", buffer: Buffer.from(BANK) }); await page.waitForFunction(() => document.getElementById("attached-document").innerText.includes("bank.csv") && !("reading" in document.getElementById("attached-document").dataset)); for (const each of FILE) await ask(each); await shot(`${label}-4`);
  assert.deepEqual(await tooWide(page, ".message-content,.sum-card,.figure-rest"), [], `${label}: nothing is wider than the page`); assert.deepEqual(errors, []); await context.close();
}
await app.close(); console.log("SUM-CARD-1 proof passed");
