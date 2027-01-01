// ACCESS-LOOK-1 browser proof: the Accessibility window. The sizes, the switches and their little pictures, the sample
// caption, the page of keys, and the words that open it; on a PC, in German, on phones and in the window 200% text leaves.
// Usage: NODE_PATH=$(npm root -g) node tests/access-look-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const KEY = "athena.access.v1", OLD = { text: 130, captions: false, contrast: false };
async function look(app, name, options, code) {
  const { page, errors, calls, context, say, lastReply } = await app.open(options, { storage: { "athena.sounds.v1": "off", [KEY]: JSON.stringify(OLD), ...(code && { "athena.language.v1": code }) } });
  const kept = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY), at = part => page.locator(`#access [data-access=${part}]`), onPhone = options.isMobile === true;
  const shot = async what => { await page.waitForTimeout(400); await page.screenshot({ path: `${app.out}/${name}-${what}.png` }); };
  const fits = async () => assert.deepEqual(await tooWide(page, "#access, #access :not(.sr-only,.access-pic,.access-pic *)"), [], name);
  await page.keyboard.press("F1"); await page.waitForSelector("#access[open]"); await fits(); await shot("look");
  assert.equal(await at("sizes").isVisible(), !onPhone); assert.equal(await at("phone").isVisible(), onPhone); assert.equal(await at("pages").isVisible(), !onPhone);
  if (!onPhone) {
    // What an earlier version kept is what is marked, and one press goes to any size.
    assert.equal(await page.locator("[name=access-text]:checked").getAttribute("value"), "130");
    await page.locator("[name=access-text][value='175']").check(); assert.equal((await kept()).text, 175);
    await page.keyboard.press("Control+-"); assert.equal(await page.locator("[name=access-text]:checked").getAttribute("value"), "150", "the keys and the window agree");
    assert.deepEqual(calls.filter(([command]) => command === "set_text_size").map(([, args]) => Object.values(args)[0]), [130, 175, 150]);
  }
  // The whole line of a switch can be pressed, and captions show where they will stand.
  await page.locator("#access-captions-label").scrollIntoViewIfNeeded(); const line = await page.locator("#access-captions-label").boundingBox(); await page.mouse.click(line.x + 4, line.y + 4);
  assert.equal(await at("captions").getAttribute("aria-checked"), "true"); assert.equal((await kept()).captions, true);
  await page.waitForSelector("#access-caption:popover-open"); const sample = await page.textContent("#access-caption");
  if (code) assert.notEqual(sample, "My words will appear here."); else assert.equal(sample, "My words will appear here.");
  await at("contrast").click(); assert.equal(await page.evaluate(() => document.documentElement.dataset.contrast), "more"); await page.waitForFunction(() => getComputedStyle(document.querySelector("#access-motion-hint")).color === "rgb(255, 255, 255)"); await shot("contrast");
  await at("contrast").click(); await at("motion").click(); assert.equal(await at("motion").getAttribute("aria-checked"), "true");
  assert.equal(await page.$eval(".access-pic[data-shows=motion] b", node => getComputedStyle(node).animationPlayState), "paused", "its picture stands still too");
  await shot("on"); await page.waitForSelector("#access-caption:popover-open", { state: "hidden", timeout: 5000 });
  if (!onPhone) {
    await page.$eval("#access", window => { window.scrollTop = 0; }); const before = await at("pages").boundingBox();
    await page.locator("[name=access-page][value=keys]").check(); assert.equal(await at("captions").isVisible(), false); await fits();
    assert.equal((await at("pages").boundingBox()).y, before.y, "the choice stays where it is"); await shot("keys");
    if (code) for (const words of await page.locator("#access .access-keys :is(h3,dd)").allTextContents()) assert.doesNotMatch(words, /\b(the|you|what|there)\b/, words);
    await page.keyboard.press("ArrowLeft"); assert.ok(await at("captions").isVisible(), "the arrow keys change the page");
  }
  await page.keyboard.press("Escape"); await page.waitForSelector("#access", { state: "hidden" });
  if (!code) {
    await say("show me the keyboard shortcuts"); await page.waitForSelector("#access[open]");
    assert.equal(await page.getAttribute("#access", "data-page"), onPhone ? "look" : "keys"); if (!onPhone) assert.match(await lastReply(), /keyboard shortcuts are open/);
    await page.keyboard.press("Escape"); await page.keyboard.press("F1"); assert.equal(await page.getAttribute("#access", "data-page"), "look");
  }
  assert.deepEqual(errors, []); await context.close(); console.log(`${name}: passed`);
}
const app = await launch(process.argv[2] ?? "/tmp/access-look", { native: command => { if (command === "set_text_size") return null; throw new Error("Not in this stand-in"); } });
try {
  const pc = { viewport: { width: 1396, height: 889 }, deviceScaleFactor: 2 }, phone = { ...PHONE, deviceScaleFactor: 2 };
  await Promise.all([look(app, "pc", pc), look(app, "phone", phone), look(app, "german", pc, "de")]);
  await Promise.all([look(app, "large-text", { viewport: { width: 690, height: 430 } }), look(app, "narrow-phone", { ...PHONE, viewport: { width: 320, height: 640 } }), look(app, "german-phone", phone, "de"), look(app, "french", { viewport: { width: 850, height: 610 } }, "fr")]);
} finally { await app.close(); }
