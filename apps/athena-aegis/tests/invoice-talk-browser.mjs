// INVOICE-TALK-1 browser proof: an invoice looked after by saying it in the real
// chat, past everything that listens before the invoice maker, and what the page
// and the saved PDF hold then.
// Usage: NODE_PATH=$(npm root -g) node tests/invoice-talk-browser.mjs [folder]
// ONLY=pc,phone does one of them.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const saved = [], folder = resolve(process.argv[2] ?? "/tmp/invoice-talk"), app = await launch(folder, { native: (command, args) => { if (command !== "save_made_file") throw new Error("Not in this stand-in"); saved.push(args.name); return args.name; } });
try {
  for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    const { page, errors, shot, say, lastReply, context } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" });
    const isOpen = () => page.evaluate(() => document.querySelector("#invoice").open), leave = async () => { if (!await isOpen()) return; await (options.isMobile ? page.tap("#invoice [data-iv=close]") : page.click("#invoice [data-iv=close]")); await page.waitForSelector("#invoice", { state: "hidden" }); };
    const reply = async (words, want, opens = false) => { await say(words); const same = got => typeof want === "string" ? got === want : want.test(got); for (let turn = 0; turn < 50 && !same((await lastReply().catch(() => "")).trim()); turn++) await page.waitForTimeout(100); const got = (await lastReply()).trim(); assert.ok(same(got), `${words}: ${got}`); assert.equal(await isOpen(), opens, words); };
    const paper = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done([...document.querySelectorAll("#invoice .iv-paper svg text")].map(node => node.textContent).join("\n"))))));
    await reply("invoice Maria 5 hours cleaning at $25/hour plus $30 supplies", "Here is the invoice for Maria, $155.00 in all. Check it, then save it as a PDF.", true); await leave();
    await reply("invoice Bob Baker for 3 hours of gardening at $40", /^Here is the invoice for Bob Baker, \$120\.00/, true); if (options.isMobile) await page.tap("#invoice [data-iv-way=write]"); await page.fill("#invoice [data-iv-field=from]", "Ann's Garden Care"); await leave();
    for (const [words, want] of [["add $30 for supplies", "Added for Bob Baker: Supplies, $30.00. It comes to $150.00 now."], ["add 8% tax", "The tax for Bob Baker is 8% now. It comes to $162.00 now, with tax."], ["take 10% off", "A discount of $15.00 for Bob Baker. It comes to $145.80 now, with tax."], ["undo that", /^Taken back\. Not paid yet: Bob Baker, \$162\.00, due on /], ["make the gardening 4 hours", "Changed for Bob Baker: Gardening, per hour, 4 × $40.00. It comes to $205.20 now, with tax."], ["how much does Maria owe me?", /^Not paid yet: Maria, \$155\.00, due on /], ["has Bob paid?", /^Not paid yet: Bob Baker, \$205\.20, due on /], ["how much have I invoiced this year", "Invoiced this year: $360.20. None of it is paid yet."]]) await reply(words, want);
    await shot(`${size}-chat`);
    await reply("Maria paid me", "Invoice 001 for Maria is marked as paid.", true); await shot(`${size}-paid`); await leave(); await reply("who owes me money", "One invoice is unpaid: $205.20. It is for Bob Baker.", true); await leave();
    await reply("save it as a PDF", "Saving it as a PDF.", true); await page.waitForFunction(() => document.querySelector("#invoice [data-iv=said]").textContent === "Saved. This is the file to send."); assert.equal(saved.at(-1), "Invoice 002, Bob Baker.pdf"); if (options.isMobile) assert.equal(await page.getAttribute("#invoice", "data-way"), "see"); assert.match(await paper(), /Supplies[\s\S]*\$190\.00[\s\S]*\$205\.20/); await shot(`${size}-saved`); await leave();
    await reply("delete invoice 2", "Deleted: Bob Baker, $205.20. Say “undo that” to have it back."); await reply("undo that", /^Taken back\. Not paid yet: Bob Baker, \$205\.20/); await reply("make an estimate for Kim for a fence for $900", /^Here is the estimate for Kim/, true); await leave(); await reply("turn it into an invoice", "The estimate for Kim is invoice 003 now. It comes to $972.00 now, with tax.", true); assert.match(await paper(), /^(?:.*\n)*INVOICE\n(?:.*\n)*003/); await leave();
    // After something else was said, such words are not about an invoice any more.
    await say("flip a coin"); const before = await page.evaluate(() => localStorage.getItem("athena.invoices.v1")); await say("undo that"); assert.equal(await page.evaluate(() => localStorage.getItem("athena.invoices.v1")), before); await leave();
    assert.deepEqual(errors, []); await context.close();
  }
  console.log(`Invoice talk: passes, pictures in ${folder}`);
} finally { await app.close(); }
