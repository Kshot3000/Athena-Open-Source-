// PERMISSIONS-LOOK-1 browser proof: the Tool permissions page says what each choice means, keeps what is chosen, shows
// an Allow kept by 0.1.3 as what it does, and works with the keyboard; on a PC, on a phone, in German and on the narrowest phone.
// Usage: NODE_PATH=$(npm root -g) node tests/permissions-look-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const KEY = "athena.tool.permissions.v1", OLD = { "file-read": "allow", "file-write": "allow", "web-fetch": "allow", weather: "deny" };
async function look(app, name, options, code) {
  const { page, errors, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off", [KEY]: JSON.stringify(OLD), ...(code && { "athena.language.v1": code }) } });
  const kept = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY), row = id => page.locator(`.tool-row:has(#tool-perm-${id})`), says = id => page.textContent(`#tool-says-${id}`);
  const shot = async what => { await page.waitForTimeout(250); await page.screenshot({ path: `${app.out}/${name}-${what}.png` }); };
  await page.evaluate(() => document.getElementById("nav-permissions").click()); await page.waitForSelector("#settings-permissions:not([hidden])"); await shot("top");
  const onPhone = options.isMobile === true;
  assert.equal(await page.locator(".tool-row").count(), onPhone ? 6 : 8);
  assert.equal(await page.locator(".tool-row input:checked").count(), onPhone ? 6 : 8, "each has one answer");
  assert.deepEqual(await tooWide(page, "#permission-settings, #permission-settings *"), [], name);
  assert.ok(await page.$eval("#permissions-title", title => title.getBoundingClientRect().right <= innerWidth && title.getBoundingClientRect().height < 60), `${name}: the title is whole, on one line`);
  // Kept as Allow by an earlier version, and she asked all the same: it says so, and nothing is rewritten by looking.
  assert.equal(await row("file-write").getAttribute("data-choice"), "ask"); assert.equal(await row("file-write").locator("input").count(), 2); assert.deepEqual(await kept(), OLD);
  assert.equal(await row("weather").getAttribute("data-choice"), "deny");
  const before = await says("web-fetch"); await row("web-fetch").locator("input[value=deny]").check();
  assert.notEqual(await says("web-fetch"), before); assert.equal((await kept())["web-fetch"], "deny"); assert.equal((await kept())["file-write"], "allow", "the others stay as they were kept");
  if (!code) assert.equal(await says("web-fetch"), "She looks nothing up: no searches, no news, no live World.");
  else for (const line of await page.locator("#permission-settings :is(strong,small,h3,p,label span)").allTextContents()) assert.doesNotMatch(line, /\b(She|your|Deny|Allow|files)\b/, line);
  await shot("denied");
  await page.keyboard.press("ArrowRight"); assert.equal((await kept())["web-fetch"], "ask"); assert.equal(await row("web-fetch").getAttribute("data-choice"), "ask");
  await row("show-view").scrollIntoViewIfNeeded(); await shot("end");
  // The choices stand under each other, whether there are two or three.
  const left = await page.$$eval(".tool-row .oly-choice label:first-child", all => all.map(each => Math.round(each.getBoundingClientRect().left))); assert.equal(new Set(left).size, 1);
  const wide = await page.$$eval(".tool-row .oly-choice label", all => all.map(each => each.getBoundingClientRect().width)); assert.ok(Math.max(...wide) - Math.min(...wide) < 1.5, wide.join());
  assert.deepEqual(errors, []); await context.close(); console.log(`${name}: passed`);
}
const app = await launch(process.argv[2] ?? "/tmp/permissions-look");
try {
  const pc = { viewport: { width: 1396, height: 889 }, deviceScaleFactor: 2 }, phone = { ...PHONE, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 };
  const narrow = { ...phone, viewport: { width: 320, height: 640 } };
  await Promise.all([look(app, "pc", pc), look(app, "phone", phone), look(app, "german-phone", phone, "de")]);
  await Promise.all([look(app, "german-pc", pc, "de"), look(app, "small", { viewport: { width: 850, height: 610 } }), look(app, "narrow-phone", narrow), look(app, "german-narrow-phone", narrow, "de")]);
} finally { await app.close(); }
