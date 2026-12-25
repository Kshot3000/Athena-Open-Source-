// ANYWHERE-LOOK-1 browser proof: the windows of Ask from anywhere and Dictate anywhere show their keys first,
// the drawn keys follow the real ones, and nothing is cut off; wide, at the app's smallest size, large and in German.
// Usage: NODE_PATH=$(npm root -g) node tests/anywhere-look-browser.mjs [output folder]
import assert from "node:assert/strict";
import { launch, tooWide } from "./view-harness.mjs";

const native = (command, args) => {
  if (/^(quick_ask|dictate)_keys$/.test(command)) return args.keys.find(key => key !== "Ctrl+Alt+J") ?? "";
  if (command === "athena_hearing_status") return { available: true };
  throw new Error("Not in this stand-in");
};
const listening = () => { globalThis.__TAURI__.event = { listen: async () => () => {} }; };

async function look(app, name, viewport, code) {
  const { page, errors, calls, shot, context } = await app.open({ viewport, deviceScaleFactor: 2, reducedMotion: "reduce" }, { init: listening, storage: { "athena.sounds.v1": "off", ...(code && { "athena.language.v1": code }) } });
  const say = (en, de) => code ? de : en;
  // Both keys are hers before a window is opened, also on a slow machine.
  for (let tries = 0; tries < 100 && !["quick_ask_keys", "dictate_keys"].every(want => calls.some(([command]) => command === want)); tries++) await page.waitForTimeout(100);
  await page.waitForTimeout(200);
  for (const [id, part, last] of [["nav-anywhere", "#anywhere", say("Space bar", "Leertaste")], ["nav-dictate", "#dictate", "D"]]) {
    const caps = (only = "") => page.$$eval(`${part} kbd${only}`, all => all.map(each => each.textContent)), at = role => page.locator(`${part} [data-quick=${role}]`);
    const text = (role, want) => page.waitForFunction(([part, role, want]) => document.querySelector(`${part} [data-quick=${role}]`).textContent === want, [part, role, want]);
    const fits = async what => {
      assert.deepEqual(await tooWide(page, `${part}, ${part} *:not(.sr-only)`), [], `${name} ${part} ${what}`);
      assert.ok(await page.evaluate(part => { const box = document.querySelector(part).getBoundingClientRect(); return box.top >= 0 && box.bottom <= innerHeight; }, part));
    };
    await page.evaluate(id => document.getElementById(id).click(), id); await page.waitForSelector(`${part}[open]`); await page.waitForTimeout(250);
    const keys = [say("Alt", "Alt"), say("Shift", "Umschalt"), last]; assert.deepEqual(await caps(), keys);
    // Dictation can be tried without a click first: the field has the cursor, so her words have somewhere to go.
    if (part === "#dictate") assert.equal(await page.evaluate(() => document.activeElement.id), "dictate-here");
    if (part === "#dictate") assert.equal(await page.getAttribute("#dictate-here", "placeholder"), say("Let go of the keys, and your words stand here.", "Lass die Tasten los, und deine Worte stehen hier."));
    await fits("open"); await shot(`${name}${part.replace("#", "-")}`);

    // The drawn keys go down with the real ones, and typing alone moves none.
    await page.keyboard.down("Shift"); assert.deepEqual(await caps("[data-down]"), []);
    await page.keyboard.down("Alt"); assert.deepEqual(await caps("[data-down]"), keys.slice(0, 2)); await shot(`${name}${part.replace("#", "-")}-down`);
    await page.keyboard.up("Alt"); await page.keyboard.up("Shift"); assert.deepEqual(await caps("[data-down]"), []);

    // Choosing another key: what is held shows, then the new key stands there.
    await at("change").click(); await text("lead", say("Choose your own keys", "Wähle deine eigenen Tasten")); assert.deepEqual(await caps(), ["…"]);
    await page.keyboard.down("Control"); await page.keyboard.down("Alt"); await page.waitForFunction(part => document.querySelectorAll(`${part} kbd`).length === 3, part);
    assert.deepEqual(await caps(), [say("Ctrl", "Strg"), "Alt", "…"]); await fits("choosing"); await shot(`${name}${part.replace("#", "-")}-choosing`);
    await page.keyboard.press("k"); await page.waitForFunction(part => [...document.querySelectorAll(`${part} kbd`)].at(-1).textContent === "K", part);
    await page.keyboard.up("Alt"); await page.keyboard.up("Control"); assert.deepEqual(await caps("[data-down]"), []); assert.equal((await caps()).length, 3);
    assert.match(await at("status").textContent(), say(/^Done\./, /^Fertig\./));

    // Switched off, it says so and offers no key.
    await at("switch").click(); await text("lead", say("The key is off", "Die Taste ist aus")); assert.ok(!await at("keys").isVisible() && !await at("change").isVisible());
    if (part === "#anywhere") assert.ok(!await at("try").isVisible()); else assert.ok(!await at("more").isVisible());
    await fits("off"); await shot(`${name}${part.replace("#", "-")}-off`);
    await at("switch").click(); await text("lead", part === "#anywhere" ? say("Press these keys in any program", "Drücke diese Tasten in einem beliebigen Programm") : say("Click where you want to write, hold these keys and speak", "Klicke dorthin, wo du schreiben willst, halte diese Tasten und sprich"));
    await at("close").click();
  }
  assert.deepEqual(errors, []); await context.close(); console.log(`${name}: passed`);
}
const app = await launch(process.argv[2] ?? "/tmp/anywhere-look", { native });
try {
  await Promise.all([look(app, "wide", { width: 1396, height: 889 }), look(app, "german", { width: 1396, height: 889 }, "de")]);
  await Promise.all([look(app, "small", { width: 850, height: 620 }), look(app, "large", { width: 2560, height: 1369 })]);
} finally { await app.close(); }
