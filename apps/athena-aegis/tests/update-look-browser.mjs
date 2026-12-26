// UPDATES-LOOK-1 browser proof: the Updates window answers first, shows one
// main button, and says so again when she could not look.
// Usage: NODE_PATH=$(npm root -g) node tests/update-look-browser.mjs [folder]
// The native side is a stand-in here: it proves the window, not an update.
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const KEY = "athena.updates.check.v1", AN_HOUR = 3_600_000;
const NOTES = "New pages to make things: Writer opens and saves Word files, and there is a resume maker. New for every day: air quality, flash cards and page watch.";
let mode, platform, checks = 0;
const app = await launch(process.argv[2] ?? "/tmp/update-look", { native: (command, args) => {
  if (command === "app_update_capability") {
    if (mode === "unread") throw new Error("nothing answered");
    return { current_version: "0.1.5", platform, enabled: mode !== "hand", automatic_install: mode !== "hand" && platform === "windows", message: "This copy does not update itself. It was built without an update key, so newer versions are installed by hand." };
  }
  if (command === "check_app_update") {
    checks++;
    if (mode === "trouble") throw new Error("Could not check the official signed release feed");
    if (mode === "looking") return new Promise(() => {});
    const out = mode !== "current";
    return { current_version: "0.1.5", available: out, version: out ? "0.1.6" : null, message: "Checked.", notes: out ? NOTES : null };
  }
  if (command === "download_app_update") { assert.equal(platform, "windows", "a phone downloads nothing by itself"); return mode === "coming" ? new Promise(() => {}) : "0.1.6"; }
  if (command === "install_app_update") return null;
  throw new Error("Not in this stand-in");
} });
// mode: headline on a PC, headline on a phone, the buttons in sight on each.
const CHECK = "Check for updates", GET = "Get the new version";
const CASES = {
  current: ["Athena is up to date", "Athena is up to date", [CHECK], [CHECK]],
  ready: ["The update is ready", "There is an update", ["Restart and update now"], [CHECK]],
  coming: ["An update is on its way", "There is an update", [], [CHECK]],
  found: ["There is an update", "There is an update", ["Install the update"], [GET]],
  trouble: ["Could not look just now", "Could not look just now", [CHECK], [CHECK]],
  hand: ["Updates come by hand", "Updates come by hand", [], []],
  unread: ["Could not look just now", "Could not look just now", [CHECK], [CHECK]],
  looking: ["One moment", "One moment", [CHECK], [CHECK]],
};
const only = process.env.ONLY?.split(",") ?? ["pc", "phone"];
try {
  for (const size of only) for (const [name, [pc, phone, pcButtons, phoneButtons]] of Object.entries(CASES)) {
    mode = name; platform = size === "pc" ? "windows" : "android"; checks = 0;
    const storage = { [KEY]: JSON.stringify({ lastCheckAt: ["current", "found", "trouble"].includes(name) ? Date.now() - AN_HOUR : null, availableVersion: null }), "athena.updates.auto.v1": name === "found" ? "off" : "on" };
    const { page, errors, context } = await app.open({ ...(size === "pc" ? DESKTOP : PHONE), reducedMotion: "reduce" }, { storage });
    await page.evaluate(() => document.getElementById("nav-updates").click()); await page.waitForTimeout(250);
    if (name === "current") { assert.equal(checks, 0, "a check an hour old is not asked again"); assert.match(await page.textContent("#update-looked"), /^Last looked (?:today|yesterday) at /); }
    if (["found", "trouble"].includes(name)) { await page.click("#update-check"); await page.waitForTimeout(250); }
    const at = `${size} ${name}`;
    assert.equal(await page.textContent("#update-verdict"), size === "pc" ? pc : phone, at);
    const buttons = await page.$$eval("#update-buttons button", all => all.filter(each => each.checkVisibility()).map(each => each.textContent));
    assert.deepEqual(buttons, size === "pc" ? pcButtons : phoneButtons, `${at}: only a button that can do something now`);
    assert.equal(await page.isVisible("#update-auto"), size === "pc" && !["hand", "unread"].includes(name), `${at}: the switch only where it can work`);
    assert.equal(await page.isVisible("#update-news"), name === "found" || (name === "ready" && size === "pc"), `${at}: what is new`);
    assert.equal(await page.isVisible("#update-progress"), false, `${at}: no bar while nothing was counted`);
    if (name === "found") { assert.equal((await page.textContent("#update-notes")).split("\n\n").length, 2); assert.equal(await page.evaluate(() => document.activeElement.id), "update-install"); }
    assert.deepEqual(await tooWide(page, "#update-dialog :not(i)"), [], `${at}: nothing is cut off`);
    if (["current", "ready", "found"].includes(name)) await page.screenshot({ path: `${app.out}/${size}-${name}-whole.png` });
    await page.locator("#update-dialog").screenshot({ path: `${app.out}/${size}-${name}.png` });
    if (name === "unread") { mode = "current"; await page.click("#update-check"); await page.waitForTimeout(250); assert.equal(await page.textContent("#update-verdict"), "Athena is up to date", `${at}: the button reads it again`); }
    if (name === "found" && size === "phone") { await page.click("#update-install"); await page.waitForTimeout(250); assert.equal(await page.textContent("#update-verdict"), "Your browser has it"); }
    assert.deepEqual(errors, [], at); await context.close();
  }
  console.log(`${only.join(" and ")}: passed`);
} finally { await app.close(); }
