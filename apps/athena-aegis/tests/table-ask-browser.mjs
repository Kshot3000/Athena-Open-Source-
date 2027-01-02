// TABLE-ASK-1 browser proof, in the real page: an Excel file and a bank export added with "+" are asked about,
// every row counts, other sentences still reach their own tools, and one press opens the file to edit it.
// Usage: NODE_PATH=$(npm root -g) node tests/table-ask-browser.mjs [output folder]   (ONLY=phone or desktop)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createBook, loadEngine } from "../ui/sheet-engine.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

await loadEngine(readFileSync(new URL("../ui/vendor/ironcalc/wasm_bg.wasm", import.meta.url)));
const book = await createBook({ language: "en", region: "en-US", zone: "UTC", currency: "USD" }); book.nameSheet("Jobs");
const jobs = [["Date", "Customer", "Total", "Paid?"], ["2026-05-01", "Lee", "$210.00", "yes"], ["2026-05-09", "Garcia", "$45.50", "no"], ["Total", "", "=SUM(C2:C3)", ""]]; jobs.forEach((row, down) => row.forEach((cell, right) => cell && book.write(down + 1, right + 1, cell)));
// 1,500 rows, far more than her model can read: 0.10 each and one of 500.
const bank = "Date,Description,Category,Amount\n" + Array.from({ length: 1500 }, (_, at) => `${1 + at % 12}/${1 + at % 28}/2026,CORNER SHOP ${at},Groceries,-0.10`).join("\n") + "\n7/4/2026,BIG BOAT CO,Travel,-500.00\n7/15/2026,PAYROLL,Income,2000.00\n";
const files = { excel: { name: "Jobs.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: Buffer.from(book.toXlsx()) }, csv: { name: "bank.csv", mimeType: "text/csv", buffer: Buffer.from(bank) } };
let sent = ""; const out = process.argv[2] ?? "/tmp/table-ask", app = await launch(out, { answer: prompt => { sent = typeof prompt === "string" ? prompt : JSON.stringify(prompt); return "her model"; } });
await Promise.all(Object.entries({ desktop: DESKTOP, phone: PHONE }).filter(([name]) => !process.env.ONLY || process.env.ONLY === name).map(async ([name, device]) => {
  const { page, errors, context } = await app.open({ ...device, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off" } });
  const last = () => page.evaluate(() => [...document.querySelectorAll("#messages .message")].at(-1)?.textContent ?? ""), count = () => page.evaluate(() => document.querySelectorAll("#messages .message").length);
  const ask = async (words, form) => { const before = await count(); await page.waitForFunction(() => !document.querySelector("dialog[open]")); await page.fill("#prompt", words); await page.press("#prompt", "Enter"); await page.waitForFunction(before => document.querySelectorAll("#messages .message").length > before, before); await page.waitForFunction(source => new RegExp(source, "s").test([...document.querySelectorAll("#messages .message")].at(-1).textContent), form.source, { timeout: 8000 }).catch(async () => assert.fail(`${name}: "${words}" got ${await last()}`)); };
  const add = async file => { await page.setInputFiles("#attach-file", file); await page.waitForFunction(text => document.getElementById("attached-document").innerText.replace(/\n/g, "").includes(text) && !("reading" in document.getElementById("attached-document").dataset), file.name, { timeout: 20000 }); };
  const shot = part => page.screenshot({ path: join(out, `${name}-${part}.png`) });

  await add(files.excel); assert.equal(await page.locator("dialog[open]").count(), 0, "it stays in the chat"); await shot("added");
  const wide = await page.evaluate(() => { const box = document.getElementById("attached-document").getBoundingClientRect(); return [...document.querySelectorAll("#attached-document > *")].filter(node => node.checkVisibility()).every(node => { const own = node.getBoundingClientRect(); return own.left >= box.left && own.right <= box.right + 1 && own.bottom <= box.bottom + 1; }); }); assert.ok(wide, `${name}: everything fits in its card`);
  await ask("how much did I make?", /\$255\.50 came in, in 2 rows/); await ask("who still owes me money?", /\$45\.50 is still open.*Garcia/); await ask("remind me to call Garcia tomorrow at 9", /remind you tomorrow/); await shot("asked");
  await ask("open it in Spreadsheets", /Here it is/); await page.waitForFunction(() => document.getElementById("sheet").open && /Garcia/.test(document.getElementById("sheet").innerText), null, { timeout: 15000 }); await shot("opened"); await page.evaluate(() => document.getElementById("sheet").close());

  await add(files.csv); await ask("how much did I spend?", /You spent \$650\.00, in 1,501 rows/); await ask("and in july", /\$512\.50/); await ask("what was my biggest purchase", /BIG BOAT CO, \$500\.00/); await ask("what is 20% of 340", /68/);
  await ask("is my spending sensible?", /her model/); assert.match(sent, /Worked out from every row.*\$650\.00 went out/s); await shot("bank");
  assert.deepEqual(errors, [], name); await context.close();
}));
await app.close(); console.log("table-ask: an Excel file and 1,502 rows of a bank export answered from every row, on a PC and a phone");
