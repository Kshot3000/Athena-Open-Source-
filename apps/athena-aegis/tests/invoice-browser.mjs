// INVOICE-1 browser proof: an invoice asked for in the chat with its work and
// prices, seen finished, filled in, saved as a PDF, marked as paid by button and
// by sentence, deleted and taken back, turned from an estimate into an invoice,
// and there again after a reload.
// Usage: NODE_PATH=$(npm root -g) node tests/invoice-browser.mjs [folder]
// ONLY=pc,phone,window,small,tall,german,germanpc does some of them.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { INVOICES_KEY } from "../ui/invoice-store.mjs";

const saved = [], folder = resolve(process.argv[2] ?? "/tmp/invoice");
const app = await launch(folder, { native: (command, args) => { if (command !== "save_made_file") throw new Error("Not in this stand-in"); saved.push(args); return args.name; } });
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["tall", { viewport: { width: 820, height: 1000 } }], ["german", PHONE], ["germanpc", DESKTOP]].filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size));
async function proof([size, options]) {
  const german = size.startsWith("german"), { page, errors, shot, say, lastReply, context } = await app.open({ ...options, timezoneId: german ? "Europe/Berlin" : "America/Chicago", reducedMotion: "reduce" }, german ? { storage: { "athena.language.v1": "de" } } : {});
  const touch = !!options.isMobile, narrow = options.viewport.width <= 820, tap = to => touch ? page.tap(to) : page.click(to), press = part => tap(`#invoice [data-iv=${part}]`), field = name => `#invoice [data-iv-field=${name}]`, way = async name => { const to = `#invoice [data-iv-way=${name}]`; if (await page.isVisible(to)) await tap(to); }, line = (at, n) => `#invoice .iv-card:nth-child(${at}) .iv-line:nth-of-type(${n}) input`;
  const kept = () => page.evaluate(key => JSON.parse(localStorage.getItem(key))?.invoices ?? [], INVOICES_KEY), paper = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done([...document.querySelectorAll("#invoice .iv-paper svg text")].map(node => node.textContent).join("\n")))))), told = text => page.waitForFunction(text => document.querySelector("#invoice [data-iv=said]").textContent === text, text);
  const inside = async when => {
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#invoice *")].filter(node => { const box = node.getBoundingClientRect(); return box.width > 2 && !node.closest("svg") && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
    assert.deepEqual(await page.evaluate(() => { const root = document.querySelector("#invoice"); return [root.scrollHeight - root.clientHeight, ...[...root.querySelectorAll(".iv-write,.iv-paper,.iv-all")].map(node => node.scrollWidth - node.clientWidth)].filter(over => over > 0); }), [], `${size}, ${when}: only up and down, and only the two halves`);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#invoice button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1); }).map(node => node.textContent)), [], `${size}, ${when}: buttons large enough for their words`);
  };
  if (german) {
    await openAbility(page, "nav-invoice"); await page.waitForSelector("#invoice[open]"); await page.waitForTimeout(400); await inside("new"); await shot(`${size}-write`); await way("see"); assert.match(await paper(), /RECHNUNG[\s\S]*Rasen/); await shot(`${size}-example`);
    await way("write"); await page.fill(field("to"), "Jörg Weiß"); await page.fill(line(1, 1), "Garten"); await page.fill(line(1, 2), "1,5"); await page.fill(line(1, 3), "1.250,50"); await page.fill(field("from"), "Anna"); await page.fill(field("tax"), "19"); await way("see"); assert.match(await paper(), /1\.875,75\s€[\s\S]*356,39\s€\nSteuer \(19%\)\n2\.232,14\s€/); await shot(`${size}-see`); await press("pdf"); await told("Gespeichert. Das ist die Datei zum Verschicken."); assert.equal(saved.at(-1).name, "Rechnung 001, Jörg Weiß.pdf"); await way("all"); await inside("all"); await shot(`${size}-all`); await page.locator(`${field("tax")}`).evaluate(node => node.value).then(value => assert.equal(value, "19")); assert.deepEqual(errors, []); return context.close();
  }

  // From Explore: an example stands on the paper until something is written.
  await openAbility(page, "nav-invoice"); await page.waitForSelector("#invoice[open]"); await page.waitForTimeout(300); assert.match(await paper(), /Alex Morgan[\s\S]*\$219\.00/); await inside("empty"); await shot(`${size}-empty`); await way("see"); await shot(`${size}-example`); await inside("example");
  await press("pdf"); await told("Write who it is for first."); await page.keyboard.type("S"); await told(""); assert.equal(saved.length, saved.filter(file => !file.name.startsWith(size)).length); await page.fill(field("to"), ""); assert.deepEqual(await kept(), []); await press("close");

  // Asked for with its work: finished at once, only the owner's name is missing.
  await say("Invoice Sarah Lee for 3 hours of gardening at $40 and 2 bags of soil at $8.25"); await page.waitForSelector("#invoice[open]"); assert.equal((await lastReply()).trim(), "Here is the invoice for Sarah Lee, $136.50 in all. Check it, then save it as a PDF."); if (narrow) assert.equal(await page.getAttribute("#invoice", "data-way"), "see");
  for (const text of ["INVOICE", "001", "Sarah Lee", "Gardening, per hour", "$40.00", "$120.00", "Bags of soil", "$16.50", "$136.50"]) assert.ok((await paper()).split("\n").includes(text), text);
  await press("pdf"); await told("Write your own name first."); await page.fill(field("from"), `${size} Ann's Garden Care`); await page.fill(field("reach"), "ann@example.com\n555 0100"); await page.fill(field("toReach"), "12 Garden Street\nSpringfield"); await page.fill(field("pay"), "Bank transfer to Ann's Garden Care"); await page.fill(field("note"), "Thank you!");
  await page.fill(field("tax"), "8.25"); await page.fill(field("taxName"), "Sales tax"); await press("addLine"); await page.keyboard.type("Hauling, one truck"); await page.fill(line(3, 3), "abc"); await page.press(line(3, 3), "Tab"); assert.equal(await page.textContent("#invoice .iv-card:nth-child(3) .iv-line:nth-of-type(3) .iv-bad"), "That is not a number."); await inside("wrong");
  await way("see"); const before = saved.length; await press("pdf"); await told("One of the numbers can't be read yet."); assert.equal(saved.length, before); await page.fill(line(3, 3), "1,050"); await told(""); await page.evaluate(() => { document.querySelector("#invoice .iv-write").scrollTop = 0; }); await page.waitForTimeout(80); await shot(`${size}-write`); await inside("written");
  assert.equal(await page.textContent("#invoice [data-iv=total]"), "$1,284.39"); await page.evaluate(() => { const form = document.querySelector("#invoice .iv-write"); form.scrollTop = form.scrollHeight; }); await page.waitForTimeout(80); await shot(`${size}-details`);
  await way("see"); const words = await paper(); for (const text of ["Subtotal", "$1,186.50", "Sales tax (8.25%)", "$97.89", "$1,284.39", "How to pay", "Thank you!"]) assert.ok(words.includes(text), text); await shot(`${size}-see`);
  await press("pdf"); await told("Saved. This is the file to send."); assert.equal(saved.at(-1).name, "Invoice 001, Sarah Lee.pdf"); const pdf = Buffer.from(saved.at(-1).data, "base64"); assert.equal(pdf.subarray(0, 5).toString(), "%PDF-"); writeFileSync(join(folder, `${size}.pdf`), pdf);

  // A line goes and comes back; so does a whole invoice.
  await way("write"); await tap("#invoice .iv-card:nth-child(3) .iv-out"); await told("The line is gone."); assert.equal((await kept())[0].lines.length, 2); await press("back"); assert.equal((await kept())[0].lines[2].each, "1050");
  await press("again"); await told("This is a new one, number 002."); assert.equal((await kept()).length, 2); await press("remove"); await told("The invoice is deleted."); assert.equal((await kept()).length, 1); await press("back"); await told("It is back."); assert.equal((await kept()).length, 2); await press("close");

  // Paid by sentence, and who still owes.
  await say("make an estimate for Tom for painting the fence for $250"); await page.waitForSelector("#invoice[open]"); assert.match(await lastReply(), /^Here is the estimate for Tom, \$270\.63 in all, with tax\./); assert.match(await paper(), /ESTIMATE[\s\S]*E-001[\s\S]*Good until[\s\S]*Prepared for/); await press("close");
  await say("mark invoice 2 as paid"); await page.waitForSelector("#invoice[open]"); assert.equal((await lastReply()).trim(), "Invoice 002 for Sarah Lee is marked as paid."); assert.equal(await page.textContent("#invoice [data-iv=owed]"), "Still to come: $1,284.39"); await inside("all");
  // DESK-3D-1: each row shows its own page and how it stands.
  await page.waitForFunction(() => !document.querySelector("#invoice .iv-thumb:empty")); assert.deepEqual(await page.$$eval("#invoice .iv-row", rows => rows.map(row => [row.querySelector(".iv-sign").getAttribute("src").match(/bill-(\w+)/)[1], [...row.querySelectorAll(".iv-mini text")].some(text => /E-001|002|001/.test(text.textContent))])), [["estimate", true], ["paid", true], ["open", true]]); await shot(`${size}-all`);
  await tap("#invoice .iv-row:nth-child(3) .iv-quiet"); assert.equal(await page.textContent("#invoice [data-iv=owed]"), "Every invoice is paid."); await tap("#invoice .iv-row:nth-child(3) .iv-pick"); await way("see"); assert.match(await paper(), /Paid on /); assert.ok(await page.isVisible("#invoice .iv-seal")); await shot(`${size}-paid`); await press("paid"); await told("It counts as unpaid again."); assert.doesNotMatch(await paper(), /Paid on /); assert.ok(!await page.isVisible("#invoice .iv-seal"));
  // An estimate that was taken becomes the next invoice.
  await way("all"); await tap("#invoice .iv-row:nth-child(1) .iv-pick"); await tap("#invoice [data-iv-kind=invoice]"); assert.equal(await page.inputValue(field("number")), "003"); await page.fill(field("to"), "Łucja"); await way("see"); await press("pdf"); await told("A PDF from here cannot hold these letters: Ł"); await inside("letters");

  await press("close"); await page.reload(); await page.waitForTimeout(900); await say("who owes me money"); await page.waitForSelector("#invoice[open]"); assert.equal((await lastReply()).trim(), "2 invoices are unpaid: $1,555.02. They are: Sarah Lee, $1,284.39; Łucja, $270.63."); assert.equal(await page.locator("#invoice .iv-row").count(), 3); assert.deepEqual(errors, []); await context.close();
}
try { for (const one of SIZES) await proof(one); console.log(`Invoices: passes, pictures in ${folder}`); } finally { await app.close(); }
