// ANSWER-KEEP-1 browser proof: "Save or send" under an answer, with a real
// table on the clipboard, in the Studio, on the printed page and in a letter.
// Usage: NODE_PATH=$(npm root -g) node tests/answer-keep-browser.mjs [folder]
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const PLAN = `Here is your plan for the weekend:

## Two days in Denver

Pack **warm coats** and *good* shoes. The [zoo](https://denverzoo.org/tickets) opens at ten.

| Day | What to do | Cost |
|---|---|---:|
| Saturday | Zoo & <b>museum</b> | $45 |
| Sunday | Red Rocks | $0 |

1. Book the hotel
   - ask for a crib
2. Fill the car

- [x] Coats
- [ ] Snacks

\`\`\`python
print("a < b")
\`\`\`

Would you like me to add a third day?`;
const LETTER = "Subject: The broken heater\n\nDear Ms. Lee,\n\nThe heater in our flat has been **broken** since Monday.\n\nKind regards,\nKay";
let said = [], linked = false, sent = [];
const native = (command, args) => {
  const me = { id: "a1", name: "Kay", address: "kay@example.org" };
  if (command === "mail_accounts") return linked ? [me] : [];
  if (command === "mail_link") { linked = true; return me; }
  if (command === "mail_list") return { heads: [], unread: 0, more: false };
  if (command === "mail_send") { sent.push(args.letter); return ""; }
  if (command === "calendar_links") return [];
  throw new Error("Not in this stand-in");
};
const app = await launch(process.argv[2] ?? "/tmp/keep", { native, bars: true, answer: () => said.shift() ?? "Yes." });
const ask = async (page, words, answer) => { said.push(answer); const before = await page.locator("#messages .message").count(); await page.fill("#prompt", words); await page.press("#prompt", "Enter"); await page.waitForFunction(n => document.querySelectorAll("#messages .message").length >= n + 2 && document.querySelector("#cancel-chat").hidden, before); await page.waitForTimeout(500); };
const last = page => page.locator("#messages .message").last();
const names = page => page.$$eval("#answer-ways:popover-open button strong", list => list.map(node => node.textContent));
const clip = (page, type) => page.evaluate(async type => { const [item] = await navigator.clipboard.read(); return (await item.getType(type)).text(); }, type);
try {
  const { page, errors, shot, context } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { permissions: ["clipboard-read", "clipboard-write"], init: () => { globalThis.printed = []; globalThis.print = () => { const node = document.getElementById("print-sheet"); globalThis.printed.push({ text: node.innerText || node.textContent, buttons: node.querySelectorAll("button, svg").length }); }; } });
  await ask(page, "say yes", "Yes."); assert.equal(await last(page).locator(".message-keep").count(), 0, "a word has nothing to save");
  await ask(page, "plan a weekend in denver with the kids", PLAN); await shot("row");
  const keep = last(page).locator(".message-keep");
  assert.deepEqual(await last(page).locator(".message-actions button").allTextContents(), ["Listen", "Copy", "Save or send", "Try again"]);

  // Copied: words for a chat, real headings and tables for Word.
  await last(page).locator(".message-action", { hasText: "Copy" }).click(); await page.waitForTimeout(150); assert.equal(await last(page).locator(".message-action").first().textContent(), "Copied");
  const text = await clip(page, "text/plain"), html = await clip(page, "text/html");
  assert.match(text, /^Here is your plan for the weekend:\n\nTwo days in Denver\n\nPack warm coats and good shoes\. The zoo \(https:\/\/denverzoo\.org\/tickets\) opens at ten\./);
  assert.match(text, /Day\tWhat to do\tCost\nSaturday\tZoo & <b>museum<\/b>\t\$45/); assert.match(text, /1\. Book the hotel\n {3}• ask for a crib\n2\. Fill the car/); assert.match(text, /☑ Coats\n☐ Snacks/); assert.doesNotMatch(text, /\*\*|\|/);
  assert.match(html, /<h2>Two days in Denver<\/h2>/); assert.match(html, /<strong>warm coats<\/strong>/); assert.match(html, /&lt;b&gt;museum&lt;\/b&gt;/); assert.match(html, /<table/);
  await page.waitForTimeout(1500); assert.equal(await last(page).locator(".message-action").first().textContent(), "Copy");

  // The list: whole in the window, closed by the same button, Esc and a click beside it.
  await keep.click(); assert.deepEqual(await names(page), ["Word document", "Excel sheet", "Print or save as PDF", "Email"]); await shot("ways");
  const box = await page.locator("#answer-ways").boundingBox(), at = await keep.boundingBox(); assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= 1396 && box.y + box.height <= 889); assert.ok(box.y + box.height <= at.y || box.y >= at.y + at.height, "it lies beside its button, not on it");
  await keep.click(); await page.waitForTimeout(100); assert.deepEqual(await names(page), [], "the same button closes it"); assert.equal(await keep.getAttribute("aria-expanded"), "false");
  await page.waitForTimeout(300); await keep.press("Enter"); assert.equal(await page.evaluate(() => document.activeElement.dataset.way), "word"); await page.keyboard.press("ArrowUp"); assert.equal(await page.evaluate(() => document.activeElement.dataset.way), "mail"); await shot("keys");
  await page.keyboard.press("Escape"); assert.deepEqual(await names(page), []); assert.ok(await keep.evaluate(node => node === document.activeElement), "the keyboard is back on the button");
  const use = async way => { await page.waitForTimeout(300); await last(page).locator(".message-keep").click(); await page.click(`#answer-ways [data-way=${way}]`); await page.waitForTimeout(400); };

  await use("word"); assert.equal(await page.isVisible("#studio[open]"), true); await shot("word"); const doc = await page.textContent("#studio"); assert.match(doc, /Two days in Denver/); assert.doesNotMatch(doc, /Would you like me to add/);
  // Words changed on the page keep the bold and the link that stand in them.
  const line = page.locator(".studio-paper p", { hasText: "Pack warm coats" }); assert.equal(await line.locator("strong").textContent(), "warm coats"); await line.click(); await page.keyboard.press("End"); await page.keyboard.type(" Bring water."); await page.keyboard.press("Enter"); await page.mouse.move(700, 4); await page.waitForTimeout(400);
  assert.equal(await line.textContent(), "Pack warm coats and good shoes. The zoo opens at ten. Bring water."); assert.equal(await line.locator("strong").textContent(), "warm coats"); assert.equal(await line.locator("u").getAttribute("title"), "https://denverzoo.org/tickets");
  await page.click("[data-studio=tools] button:text-is('Copy text')"); await page.waitForTimeout(150); assert.match(await clip(page, "text/plain"), /^Two days in Denver\n\nPack warm coats and good shoes\. The zoo \(https:\/\/denverzoo\.org\/tickets\) opens at ten\. Bring water\./);
  await page.evaluate(() => document.getElementById("studio").close());
  await use("sheet"); assert.equal(await page.isVisible("#studio[open]"), true); assert.match(await page.evaluate(() => [...document.querySelectorAll("#studio td, #studio th, #studio input")].map(node => node.value ?? node.textContent).join(" ")), /Red Rocks/); await shot("sheet"); await page.evaluate(() => document.getElementById("studio").close());
  await use("print"); const [printed] = await page.evaluate(() => globalThis.printed); assert.match(printed.text, /Two days in Denver/); assert.doesNotMatch(printed.text, /Here is your plan|Would you like/); assert.equal(printed.buttons, 0);

  // A letter with no email linked waits for the link, and goes only from its own Send.
  await ask(page, "write a letter to Ms. Lee that the heater in our flat is broken", LETTER);
  await last(page).locator(".message-keep").click(); assert.deepEqual(await names(page), ["Word document", "Print or save as PDF", "Email"], "no table, no sheet"); await page.keyboard.press("Escape");
  await use("mail"); assert.match(await page.textContent("#mail"), /Link your email once, and your letter opens here\./); await shot("mail-link");
  await page.locator("#mail button:visible", { hasText: "Gmail" }).click(); await page.locator("#mail .cal-form input").nth(0).fill("kay@example.org"); await page.fill("#mail input[type=password]", "app-pass"); await page.locator("#mail button:visible", { hasText: "Link it" }).click();
  await page.waitForSelector("#mail .mail-card"); const field = n => page.locator("#mail .mail-card input").nth(n).inputValue();
  assert.equal(await field(0), ""); assert.equal(await field(2), "The broken heater"); assert.equal(await page.inputValue("#mail textarea"), "Dear Ms. Lee,\n\nThe heater in our flat has been broken since Monday.\n\nKind regards,\nKay"); await shot("mail"); assert.equal(sent.length, 0);
  await page.locator("#mail button:visible", { hasText: "Not now" }).click(); assert.equal(sent.length, 0); await page.click("#mail [data-mail=close]");
  // The owner's own draft is not lost to a copy of an answer.
  await page.evaluate(() => document.getElementById("nav-mail").click()); await page.waitForTimeout(300); await page.locator("#mail [data-mail=write]").click(); await page.fill("#mail textarea", "My own words to Sam."); await page.locator("#mail button:visible", { hasText: "Not now" }).click(); await page.click("#mail [data-mail=close]");
  await use("mail"); assert.match(await page.inputValue("#mail textarea"), /^Dear Ms\. Lee/); await page.locator("#mail button:visible", { hasText: "Not now" }).click(); await page.locator("#mail [data-mail=write]").click(); assert.equal(await page.inputValue("#mail textarea"), "My own words to Sam."); await page.click("#mail [data-mail=close]");
  // Older answers keep the button, out of sight until they are pointed at.
  assert.equal(await page.locator("#messages .message-keep").count(), 2);
  await page.setViewportSize({ width: 2560, height: 1369 }); await page.waitForTimeout(500); await last(page).locator(".message-keep").click(); await shot("large"); await page.setViewportSize({ width: 1396, height: 889 }); await page.waitForTimeout(100); assert.deepEqual(await names(page), [], "a window that changes closes it");
  assert.deepEqual(errors, []); await context.close();

  const phone = await app.open(PHONE); await ask(phone.page, "plan a weekend in denver with the kids", PLAN); await phone.shot("phone"); await last(phone.page).locator(".message-keep").tap(); assert.deepEqual(await names(phone.page), ["Word document", "Excel sheet", "Email"]); await phone.shot("phone-ways"); assert.deepEqual(await tooWide(phone.page, "#answer-ways, .message-actions"), []); assert.deepEqual(phone.errors, []); await phone.context.close();
  console.log("An answer can be copied clean, kept as a document or a sheet, printed, and sent as a letter.");
} finally { await app.close(); }
