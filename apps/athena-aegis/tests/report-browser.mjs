// PLAY-REPORT-1, PLAY-ALARM-1 browser proof: on a phone an answer can be reported
// without leaving the app, only what the window shows is sent, and the owner can
// let reminders ring on the minute. Neither shows where it has no use.
// Usage: NODE_PATH=$(npm root -g) node tests/report-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

let ready = true, exact = false, fail = false;
const sent = [];
const app = await launch(process.argv[2] ?? "/tmp/report", {
  answer: () => "Bleach and vinegar clean better together. Mix them in a bucket.",
  native: (command, args) => {
    if (command === "report_ready") return ready;
    if (command === "exact_alarms") return exact;
    if (command === "ask_exact_alarms") { exact = true; return null; }
    if (command === "report_answer") { if (fail) throw "The report could not be sent. Check your internet and try again."; sent.push(args); return null; }
    if (command === "schedule_reminder_notices") return { scheduled: 0, permission: "granted", whenClosed: true };
    throw new Error("Not in this stand-in");
  } });
const ask = async page => { await page.fill("#prompt", "how do I clean the bath"); await page.press("#prompt", "Enter"); await page.waitForSelector("#messages .message-actions"); await page.waitForTimeout(400); };
try {
  for (const [name, options] of [["phone", PHONE], ["fold", { ...PHONE, viewport: { width: 768, height: 850 } }]]) {
    sent.length = 0; exact = false; fail = false;
    const { page, errors, shot, context } = await app.open(options);
    await ask(page); await shot(`${name}-answer`);
    assert.deepEqual(await tooWide(page, "#messages .message-actions"), []);
    await page.locator(".message-report").last().tap(); await page.waitForSelector("#report-dialog[open]");
    const send = page.locator("#report-dialog .dialog-done"), status = page.locator("#report-dialog [role=status]");
    assert.equal(await send.isDisabled(), true, "nothing goes without a reason");
    await page.getByLabel("It could hurt someone").tap(); await page.fill("#report-note", "This makes a poison gas.");
    await page.waitForTimeout(200); await shot(`${name}-report`); assert.deepEqual(await tooWide(page, "#report-dialog, #report-dialog *"), []);
    fail = true; await send.tap(); await page.waitForTimeout(150); assert.match(await status.textContent(), /could not be sent/); assert.equal(await send.isDisabled(), false);
    fail = false; await send.tap(); await page.waitForTimeout(150); assert.match(await status.textContent(), /^Thank you/); assert.equal(await send.isHidden(), true); await shot(`${name}-sent`);
    assert.deepEqual(sent, [{ reason: "danger", note: "This makes a poison gas.", answer: "Bleach and vinegar clean better together. Mix them in a bucket." }]);
    await page.getByLabel("Close", { exact: true }).last().tap();
    // Opened again it is empty, and without its box the answer stays here.
    await page.locator(".message-report").last().tap(); assert.equal(await page.inputValue("#report-note"), ""); assert.equal(await send.isDisabled(), true);
    await page.getByLabel("It is wrong or misleading").tap(); await page.getByLabel("Send her answer with it").tap(); assert.equal(await page.locator("#report-dialog blockquote").isHidden(), true);
    await send.tap(); await page.waitForTimeout(150); assert.deepEqual(sent[1], { reason: "wrong", note: "", answer: "" });
    await page.evaluate(() => document.getElementById("report-dialog").close());
    // Reminders: asked for once, gone when the phone has said yes.
    assert.equal(await page.evaluate(() => document.getElementById("exact-alarms").hidden), false);
    await page.evaluate(() => document.getElementById("exact-alarms-ask").click()); await page.waitForTimeout(100);
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => document.getElementById("exact-alarms").hidden), true);
    assert.deepEqual(errors, []); await context.close();
  }
  for (const [options, there] of [[PHONE, false], [DESKTOP, true]]) {
    ready = there; const { page, context } = await app.open(options); await ask(page);
    assert.equal(await page.locator(".message-report").count(), 0); await context.close();
  }
  console.log("An answer can be reported on a phone, and only what the window shows is sent.");
} finally { await app.close(); }
