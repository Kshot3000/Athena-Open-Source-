// ASK-PAPER-1 browser proof, in the real page: a statement that is a PDF is added up, in a handbook of 40 pages
// everyday words find their page, and what is close in meaning is found as soon as the small model has read it.
// Usage: NODE_PATH=$(npm root -g) node tests/paper-ask-browser.mjs [output folder]   (ONLY=phone or desktop)
import assert from "node:assert/strict";
import { join } from "node:path";
import { DOCS } from "./everyday/papers.mjs";
import { linesPdf } from "./pdf-files.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const wrap = text => text.split("\n").flatMap(line => line.match(/.{1,105}(?:\s|$)/g) ?? [""]).map(line => line.trim());
const pdf = (name, bytes) => ({ name, mimeType: "application/pdf", buffer: Buffer.from(bytes) });
const payments = Array.from({ length: 60 }, (_, at) => `12/${String(1 + at % 28).padStart(2, "0")} ${["KROGER #412", "SHELL OIL", "NETFLIX.COM"][at % 3]} ${(10 + at / 100).toFixed(2)}`);
const files = { statement: pdf("statement.pdf", await linesPdf([["FIRST LAKE BANK", "December 1 - December 31, 2026", "", "Withdrawals", ...payments.slice(0, 40)], [...payments.slice(40), "", "Total withdrawals 617.70"]])), handbook: pdf("handbook.pdf", await linesPdf(DOCS.handbook.parts.map(({ text }, at) => ["ACME STAFF HANDBOOK", ...wrap(text), `Page ${at + 1} of ${DOCS.handbook.total}`]))) };
let sent = "", learned = 0; const out = process.argv[2] ?? "/tmp/paper-ask", app = await launch(out, {
  answer: prompt => { sent = typeof prompt === "string" ? prompt : JSON.stringify(prompt); return "her model"; },
  // The small model for meaning, scripted: only jury duty is near the question about the court.
  native: (command, { texts } = {}) => { if (command === "athena_meaning_status") return { available: true, reason: "" }; if (command === "athena_meaning") { learned += texts.length; return texts.map(text => /jury of service|summons to Human|serve my country/.test(text) ? [1, 0] : [0, 1]); } throw new Error("Not in this stand-in"); } });
for (const [name, device] of Object.entries({ desktop: DESKTOP, phone: PHONE })) {
  if (process.env.ONLY && process.env.ONLY !== name) continue;
  const { page, errors, context } = await app.open({ ...device, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off" } });
  const last = () => page.evaluate(() => [...document.querySelectorAll("#messages .message")].at(-1)?.textContent ?? "");
  const ask = async (words, form) => { const before = await page.evaluate(() => document.querySelectorAll("#messages .message").length); await page.fill("#prompt", words); await page.press("#prompt", "Enter"); await page.waitForFunction(([before, source]) => { const all = document.querySelectorAll("#messages .message"); return all.length > before && new RegExp(source, "s").test([...all].at(-1).textContent); }, [before, form.source], { timeout: 12000 }).catch(async () => assert.fail(`${name}: "${words}" got ${await last()}`)); };
  const add = async file => { await page.setInputFiles("#attach-file", file); await page.waitForFunction(text => { const box = document.getElementById("attached-document"); return box.innerText.replace(/\n/g, "").includes(text) && !("reading" in box.dataset); }, file.name, { timeout: 30000 }); };
  const shot = part => page.screenshot({ path: join(out, `${name}-${part}.png`) });

  await add(files.statement); await ask("how much did I spend?", /You spent \$617\.70, in 60 lines/); await ask("and at kroger?", /\$205\.70.*KROGER/); await shot("statement"); await ask("is that a lot?", /her model/); assert.match(sent, /Worked out from every row.*\$617\.70/s);
  learned = 0; await add(files.handbook); await ask("can I wear jeans?", /her model/); assert.match(sent, /Denim without rips/); assert.equal(sent.split("ACME STAFF HANDBOOK").length <= 2, true, "the line on every page is sent once at most"); await ask("what's on the last page", /her model/); assert.match(sent, /\[page 28\]/); assert.doesNotMatch(sent, /\[page 1\]/);
  await page.waitForTimeout(1500); assert.ok(learned > 50, `the passages are read for their meaning: ${learned}`); await ask("they want me to serve my country, will I lose money", /her model/); assert.match(sent, /summons to Human/); await shot("handbook");
  assert.deepEqual(errors, [], name); await context.close(); console.log(`${name}: a PDF statement added up, and a long handbook answered from the right pages`);
}
await app.close();
