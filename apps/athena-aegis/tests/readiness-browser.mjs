// READINESS-LOOK-1 browser proof: System readiness gives one plain answer, leads to what mends a fault, says when a check
// fails, and works with the keyboard; on a PC, on a phone, in German and on the narrowest phone.
// Usage: NODE_PATH=$(npm root -g) node tests/readiness-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const check = (id, name, status, detail) => ({ id, name, status, detail });
const REST = [check("runner_log", "Inference runner", "info", "The runner log is kept on this device (48211 bytes)."), check("aegis_output", "Aegis output protection", "info", "Screening applies."),
  check("aegis_tools", "Action approval", "info", "Waits for a yes."), check("memory", "Conversations kept on this device", "info", "Off until turned on."), check("updates", "Signed app updates", "pass", "Signed updater is compiled in.")];
const report = (status, platform) => ({ platform, model: "Qwen3.5-4B", cpu_threads: 16, ready_to_start: status === "pass", notice: "These checks run on your device.",
  checks: [check("model", "Qwen model bundle", status, `Model ${status}.`), check("runtime", "Native inference executable", "pass", "Matches the approved release SHA-256."), ...REST] });
let next;
const app = await launch(process.argv[2] ?? "/tmp/readiness-look", { native: command => { if (command !== "local_diagnostics") throw new Error("Not in this stand-in"); return next(); } });
async function look(name, options, code) {
  const { page, errors, context, shot } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off", ...(code && { "athena.language.v1": code }) } });
  const platform = options.isMobile ? "android" : "windows", state = () => page.getAttribute("#diagnostics-answer", "data-state"), verdict = () => page.textContent("#diagnostics-verdict");
  const settle = async want => { await page.waitForFunction(want => document.getElementById("diagnostics-answer").dataset.state === want && !document.getElementById("diagnostics-run").disabled, want); await page.waitForTimeout(250); };
  const fits = async what => { assert.deepEqual(await tooWide(page, "#diagnostics-dialog, #diagnostics-dialog *"), [], `${name}: ${what}`); await shot(`${name}-${what}`); };
  let open; next = () => new Promise(done => { open = done; });
  await page.evaluate(() => document.getElementById("nav-diagnostics").click()); assert.equal(await state(), "busy"); await fits("busy");
  await page.waitForTimeout(100); open(report("pass", platform)); await settle("pass"); await fits("good");
  assert.equal(await page.locator("#diagnostics-details li").count(), 6); assert.equal(await page.isVisible("#diagnostics-filter"), false);
  if (!code) { assert.equal(await verdict(), "Everything she needs is here"); assert.doesNotMatch(await page.innerText("#diagnostics-dialog"), /SHA-256|blocked|snapshot|Qwen/); }
  else assert.doesNotMatch(await page.innerText("#diagnostics-dialog"), /\b(She|she|Checked|your|Fine|brain|device)\b/);
  // The technical text is there for a helper, by keyboard too.
  await page.focus("#diagnostics-technical summary"); await page.keyboard.press("Enter"); assert.match(await page.innerText("#diagnostics-text"), /SHA-256/); await page.keyboard.press("Enter");
  // A new check that fails keeps the rows and says from when they are.
  next = () => { throw new Error("read unavailable"); }; await page.click("#diagnostics-run"); await settle("pass"); assert.equal(await page.locator("#diagnostics-details li").count(), 6);
  if (!code) assert.match(await page.textContent("#diagnostics-status"), /^The new check did not finish\. What you see was checked at /);
  assert.match(await page.textContent("#diagnostics-text"), /read unavailable/);
  // Something is missing: first in the list, alone on request, and one press leads to where it is mended.
  next = () => report("blocked", platform); await page.click("#diagnostics-run"); await settle("blocked"); await page.evaluate(() => document.getElementById("diagnostics-dialog").scrollTo(0, 0)); await fits("missing");
  assert.ok(await page.locator("#diagnostics-details li").first().evaluate(row => row.classList.contains("diagnostic-blocked")));
  await page.click("#diagnostics-filter"); assert.equal(await page.locator("#diagnostics-details li").count(), 1);
  await page.click("#diagnostics-details button"); assert.equal(await page.evaluate(() => document.getElementById("diagnostics-dialog").open), false); await page.waitForSelector("#settings-models:not([hidden])");
  // BRAIN-CARD-1: her files are fine, and she has stopped or runs without a card.
  const good = report("pass", platform), trouble = (id, status) => ({ ...good, checks: [...good.checks, check(id, "Technical name", status, "Lost Vulkan1.")] });
  next = () => trouble("last_answer", "blocked"); await page.evaluate(() => document.getElementById("nav-diagnostics").click()); await page.click("#diagnostics-run"); await page.waitForFunction(() => /not started again|nicht wieder gestartet/.test(document.getElementById("diagnostics-details").textContent)); await settle("blocked"); if (!code) assert.equal(await verdict(), "One thing needs a look"); await fits("stopped");
  next = () => trouble("graphics_card", "blocked"); await page.click("#diagnostics-run"); await page.waitForFunction(() => /processor|Prozessor/.test(document.getElementById("diagnostics-details").textContent)); await settle("blocked"); await fits("processor");
  assert.deepEqual(errors, []); await context.close(); console.log(`${name}: passed`);
}
try {
  const phone = { ...PHONE, deviceScaleFactor: 2 };
  // One after another: they share the stand-in's answer.
  await look("pc", { viewport: { width: 1396, height: 889 }, deviceScaleFactor: 2 }); await look("phone", phone); await look("german-phone", phone, "de"); await look("narrow-phone", { ...phone, viewport: { width: 320, height: 640 } });
  // The very first check fails.
  next = () => { throw new Error("no answer"); }; const { page } = await app.open(phone, {});
  await page.evaluate(() => document.getElementById("nav-diagnostics").click()); await page.waitForFunction(() => document.getElementById("diagnostics-answer").dataset.state === "failed");
  assert.equal(await page.textContent("#diagnostics-verdict"), "The check did not finish"); assert.match(await page.textContent("#diagnostics-text"), /no answer/);
} finally { await app.close(); }
