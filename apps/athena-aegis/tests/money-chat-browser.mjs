// MONEY-CHAT-1 browser proof: bills, spending, budgets, a file and unpaid invoices in the chat are a card, and say the same words as before.
// Usage: NODE_PATH=$(npm root -g) node tests/money-chat-browser.mjs [output folder]   (ONLY=desktop,phone,small,german,strong; LOOK=1 takes the pictures without judging them)
import assert from "node:assert/strict";
import { BILLS_KEY, dayNumber } from "../ui/bills-logic.mjs";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const today = dayNumber(new Date()), bill = ([name, cents, first, every = "month"]) => ({ name, cents, money: "USD", every, first: today + first, auto: false, paid: [], bell: "" });
const BILLS = [["Rent", 120000, 1], ["Electricity", 8450, -2], ["Netflix", 1549, 5], ["Phone", 5500, 0]].map(bill), MORE = [...BILLS, bill(["Car insurance with the long name of its company", 60000, 3, "months-6"]), bill(["Spotify", 1199, 6])];
const day = back => { const d = new Date(); d.setDate(d.getDate() - back); d.setHours(12, 5, 0, 0); return Math.min(d.getTime(), Date.now() - 60_000); };
const items = [[20, 900, "rent"], [5, 48, "gas"], [4, 64.2, "groceries"], [3, 14, "lunch"], [3, 38, "shoes"], [2, 22.5, "movie tickets"], [1, 31, "groceries"], [1, 9, "coffee"], [0, 17.5, "pizza"]].map(([back, value, text], i) => ({ id: `a${i}`, kind: "money", at: day(back), made: day(back), value, unit: "$", text }));
const bank = "Date,Description,Category,Amount\n1/3/2026,CORNER SHOP,Groceries,-82.10\n1/9/2026,SHELL,Gas,-40.00\n2/4/2026,BIG BOAT CO,Travel,-500.00\n2/11/2026,CORNER SHOP,Groceries,-120.30\n3/2/2026,CINEMA,Movies,-24.00\n";
const app = await launch(process.argv[2] ?? "/tmp/money-chat"), only = process.env.ONLY?.split(","), judge = !process.env.LOOK;
await Promise.all([["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["german", PHONE, { language: "de" }], ["strong", PHONE, { strong: true }]].filter(([label]) => !only || only.includes(label)).map(async ([label, options, more = {}]) => {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off", ...(more.language && { "athena.language.v1": more.language }), [BILLS_KEY]: JSON.stringify({ v: 1, bills: BILLS }), "athena.track.v1": JSON.stringify({ v: 1, items }) } });
  if (more.strong) await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  const last = () => page.evaluate(() => { const node = [...document.querySelectorAll("#messages .message .message-content")].at(-1), list = node.querySelector(".money-list"); return { text: node.textContent.replace(/\s+/g, " ").trim(), rows: [...list?.children ?? []].map(row => ({ name: row.querySelector(".money-name").textContent, price: row.querySelector(".money-price").textContent, when: row.querySelector(".money-when")?.textContent ?? "", thing: /assets\/(.+?)\.webp/.exec(row.style.getPropertyValue("--thing"))?.[1] ?? "", part: Number(row.style.getPropertyValue("--part") || NaN), late: "late" in row.dataset })) }; });
  const ask = async (words, want, rows) => {
    const before = await page.evaluate(() => document.querySelectorAll("#messages .message").length); await say(words); await page.waitForFunction(n => document.querySelectorAll("#messages .message").length > n + 1, before); await page.waitForTimeout(350);
    const got = await last(); if (!judge) return got; assert.match(got.text, want, `${label}: ${words}`); assert.equal(got.rows.length, rows, `${label}: ${words}: ${got.text}`);
    // Nothing runs out of its row, and no two parts lie over each other.
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll(".money-row")].flatMap(row => { const edge = row.getBoundingClientRect(), parts = [...row.querySelectorAll(".money-name,.money-price,.money-when")].map(part => [part.textContent, part.getBoundingClientRect()]); return parts.filter(([, box], at) => box.right > edge.right + 1 || box.left < edge.left - 1 || parts.some(([, other], n) => n > at && Math.min(box.right, other.right) - Math.max(box.left, other.left) > 1 && Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top) > 4)).map(([text]) => text); })), [], `${label}: ${words}`);
    assert.deepEqual(await tooWide(page, ".message-content,.money-list,.money-row,.money-row>*:not(.money-mark)"), [], `${label}: nothing is wider than the page`); return got;
  };
  if (more.language) {
    const owed = await ask("what do I owe today", /^Heute fällig, .*: Electricity, 84,50\s\$, überfällig; Phone, 55,00\s\$, /, 2); await shot(`${label}-owed`);
    if (judge) assert.deepEqual(owed.rows.map(({ late }) => late), [true, false]); assert.deepEqual(errors, []); return context.close();
  }
  const owed = await ask("what do I owe today", /^Due today, \$139\.50: Electricity, \$84\.50, late; Phone, \$55\.00, \w+ \d+\.$/, 2);
  if (judge) assert.deepEqual(owed.rows.map(({ name, price, thing, late }) => [name, price, thing, late]), [["Electricity", "$84.50", "house/power", true], ["Phone", "$55.00", "near/phone", false]]);
  await shot(`${label}-owed`);
  const most = await ask("what do I spend the most on?", /^Home and bills: \$900 of the \$1,144\.20 you wrote down since .*Home and bills: \$900/, 5); if (judge) { assert.equal(most.rows[0].part, 1); assert.ok(most.rows.every(({ part, thing }) => part > 0 && part <= 1 && thing)); } await shot(`${label}-most`);
  await ask("set a budget of 150 a week for food", /./, 0); await ask("set a budget of 60 a month for gas", /./, 0); await ask("how are my budgets", /^Your budgets:.* of \$60 spent/, 2); await shot(`${label}-budgets`);
  await ask("how much have I spent on groceries", /^\$95\.20 on groceries since .*\$31 for groceries/, 2);
  await page.evaluate(([key, bills]) => localStorage.setItem(key, bills), [BILLS_KEY, JSON.stringify({ v: 1, bills: MORE })]); await page.reload(); await page.waitForTimeout(900); if (more.strong) await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  const top = await ask("what are all my bills", /^Your bills come to .* a year\. The largest, counted by the month: Rent \(\$1,200\.00\), Car insurance .* \(\$100\.00\), and Electricity \(\$84\.50\)\.$/, 3); if (judge) assert.deepEqual(top.rows.map(({ part }) => Number(part.toFixed(2))), [1, .08, .07]); await shot(`${label}-all`);
  await ask("what bills do I have", /a year\./, 6); await shot(`${label}-list`);
  await page.setInputFiles("#attach-file", { name: "bank.csv", mimeType: "text/csv", buffer: Buffer.from(bank) }); await page.waitForFunction(() => /bank\.csv/.test(document.getElementById("attached-document").innerText) && !("reading" in document.getElementById("attached-document").dataset));
  const sorts = await ask("how much did I spend by category?", /by category: ?Travel: \$500\.00 \(65%\)/, 4); if (judge) assert.deepEqual(sorts.rows.map(({ when }) => when), ["65%", "26%", "5%", "3%"]); await shot(`${label}-file`);
  await ask("how much did I spend by month?", /by month: ?January: \$122\.10/, 3); await shot(`${label}-months`);
  assert.deepEqual(errors, []); await context.close();
}));
await app.close(); console.log("MONEY-CHAT-1 proof passed");
