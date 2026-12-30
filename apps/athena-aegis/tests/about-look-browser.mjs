// ABOUT-1 browser proof: Settings, This app, About Athena, on a PC and a phone.
// Usage: NODE_PATH=$(npm root -g) node tests/about-look-browser.mjs [folder]
// The native side is a stand-in here: it proves the window, not a version.
import assert from "node:assert/strict";
import { openPage } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

let versionKnown = true;
const app = await launch(process.argv[2] ?? "/tmp/about-look", { native: command => {
  if (command === "app_update_capability" && versionKnown) return { current_version: "0.1.7", platform: "windows", enabled: true, automatic_install: true, message: "" };
  throw new Error("Not in this stand-in");
} });
const small = { ...PHONE, viewport: { width: 320, height: 568 } };
const CASES = [
  ["pc-ready", DESKTOP, {}, "This PC", /running on this device/],
  ["pc-off", DESKTOP, { state: "not_installed" }, "This PC", /not running yet/],
  ["pc-german", DESKTOP, {}, "Dieser PC", /läuft auf diesem Gerät/, "de"],
  ["phone-ready", PHONE, { model: "Qwen3.5-2B" }, "This phone", /running on this device/],
  ["phone-pc-brain", PHONE, { model: "Glimmer 1.5 30B", brain_on: "Studio PC" }, "Studio PC", /^She is thinking on Studio PC\./],
  ["phone-small", small, { model: "Qwen3.5-2B", state: "not_installed" }, "This phone", /not running yet/],
];
try {
  for (const [name, size, status, where, line, language] of CASES) {
    versionKnown = name !== "pc-off";
    const { page, errors, context, shot } = await app.open({ ...size, reducedMotion: "reduce" }, { status, storage: language ? { "athena.language.v1": language } : {} });
    await openPage(page, "settings"); await page.locator("#nav-about").scrollIntoViewIfNeeded(); await page.waitForTimeout(200);
    await shot(`${name}-settings`);
    await page.click("#nav-about"); await page.waitForTimeout(400);
    const part = key => page.textContent(`#about-dialog [data-about=${key}]`);
    assert.equal(await part("where"), where, name); assert.match(await part("line"), line, name);
    if (size !== DESKTOP) assert.doesNotMatch(await page.textContent("#about-dialog"), /computer/i, name);
    assert.equal(await page.isVisible("#about-dialog [data-about=version]"), versionKnown, `${name}: a version only when it was read`);
    if (versionKnown) assert.equal(await part("version"), "0.1.7", name);
    assert.deepEqual(await tooWide(page, "#about-dialog, #about-dialog *"), [], `${name}: nothing is cut off`);
    await shot(name);
    if (status.state) { await page.click("#about-dialog [data-about=missing]"); await page.waitForSelector("#diagnostics-dialog[open]"); assert.equal(await page.isVisible("#about-dialog"), false); }
    else { assert.equal(await page.isVisible("#about-dialog [data-about=missing]"), false, name); await page.keyboard.press("Escape"); await page.waitForTimeout(300); assert.equal(await page.isVisible("#about-dialog"), false); assert.equal(await page.evaluate(() => document.activeElement.id), "nav-about", `${name}: back where it was opened`); }
    assert.deepEqual(errors, [], name);
    await context.close();
  }
  console.log("About look: ok");
} finally { await app.close(); }
