// FOCUS-STAYS-1: a button that goes dark or is drawn anew when it is pressed does not take the keyboard with it.
// Usage: NODE_PATH=$(npm root -g) node tests/keep-place-browser.mjs
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const app = await launch("/tmp/keep-place", { answer: () => "Understood." });
try {
  const { page, errors } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" });
  const open = async id => { await page.evaluate(id => { document.querySelector("dialog[open]")?.close(); document.getElementById(`nav-${id}`).click(); }, id); await page.waitForSelector("dialog[open]"); await page.waitForTimeout(900); };
  const press = async words => { await page.evaluate(words => { const node = [...document.querySelectorAll("dialog[open] button")].find(node => node.getClientRects().length && !node.disabled && node.textContent.trim().startsWith(words)); node.focus(); }, words); await page.keyboard.press("Enter"); await page.waitForTimeout(700); };
  const at = () => page.evaluate(() => { const node = document.activeElement, view = document.querySelector("dialog[open]"); return { inside: view.contains(node), button: node.tagName === "BUTTON", words: node.textContent.trim().slice(0, 20), dark: node.disabled === true }; });

  // Undo at the last step: the button is dark, its group holds the place, and Tab goes on inside the page.
  await open("sheet"); await page.evaluate(() => { const undo = [...document.querySelectorAll("#sheet button")].find(node => /^Undo$/.test(node.textContent.trim() || node.ariaLabel || "")); undo.disabled = false; undo.focus(); });
  await page.keyboard.press("Enter"); await page.evaluate(() => { [...document.querySelectorAll("#sheet button")].find(node => /^Undo$/.test(node.textContent.trim() || node.ariaLabel || "")).disabled = true; }); await page.waitForTimeout(700);
  let now = await at(); assert.ok(now.inside && !now.button, `the place is held, not another button: ${JSON.stringify(now)}`);
  await page.keyboard.press("Tab"); assert.ok((await at()).inside, "Tab goes on in the page");
  assert.equal(await page.evaluate(() => document.querySelectorAll("[data-holds]").length), 0, "nothing is left behind");

  // A list that is drawn anew: the keyboard stays in the page
  await open("songbook"); await press("Minuet"); now = await at(); assert.ok(now.inside, `songbook: ${JSON.stringify(now)}`);
  assert.deepEqual(errors, []); console.log("keep-place: passed");
} finally { await app.close(); }
