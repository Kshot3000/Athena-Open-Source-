// STRONG-PASSWORD-1 browser proof: asked for in the chat, changed by hand,
// copied and taken to the wifi code, on a PC and on a phone.
// Usage: NODE_PATH=$(npm root -g) node tests/password-browser.mjs [folder]
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/password"), app = await launch(folder);
try {
  for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]]) {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { permissions: ["clipboard-read", "clipboard-write"] });
    const text = part => page.textContent(`#password [data-pass=${part}]`), clip = () => page.evaluate(() => navigator.clipboard.readText()), press = part => page.click(`#password [data-pass=${part}]`);
    const kind = name => page.click(`[data-pass-kind=${name}]`), shut = async () => { await press("close"); await page.waitForSelector("#password", { state: "hidden" }); };
    const drawn = () => page.waitForFunction(() => document.querySelector("#password [data-pass=text]").textContent.length > 3);
    const inside = async () => assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#password *")].filter(node => { const box = node.getBoundingClientRect(); return box.right > innerWidth + 1 || box.left < -1; }).map(node => node.outerHTML.slice(0, 120))), [], `${size}: nothing past the edge`);
    const reach = async () => assert.ok((await page.locator("#password [data-pass=copy]").boundingBox()).y < options.viewport.height - 40, `${size}: Copy is on the screen`);

    await openAbility(page, "nav-password"); await page.waitForSelector("#password[open]"); await drawn();
    const first = await text("text"); assert.match(first, /^[A-Z][a-z]+(?:-[a-z]+){4,}\d$/); assert.equal(await text("count"), "5 words"); assert.equal(await text("name"), "Strong"); assert.match(await text("holds"), /about 45 years/);
    assert.equal(await page.isVisible("#password [data-pass=back]"), false); assert.equal(await page.isVisible("#password [data-pass=wifi]"), false);
    await press("copy"); await page.waitForFunction(() => /^Copied/.test(document.querySelector("#password [data-pass=said]").textContent)); assert.equal(await clip(), first, "the whole password, with nothing added"); await inside(); await reach(); await page.waitForTimeout(400); await shot(`${size}-words`);
    await press("another"); assert.notEqual(await text("text"), first); await press("back"); assert.equal(await text("text"), first, "the one before is there again");
    await page.locator("#password [data-pass=length]").fill("10"); assert.equal(await text("count"), "10 words"); assert.equal(await text("name"), "Very strong"); await inside(); await reach(); await shot(`${size}-long`);
    await kind("characters"); assert.equal((await text("text")).length, 20); await page.uncheck("[data-pass-with=signs]"); assert.match(await text("text"), /^[A-Za-z\d]{20}$/); await page.check("[data-pass-with=signs]"); await inside(); await shot(`${size}-characters`);
    await page.locator("#password [data-pass=length]").fill("64"); await inside(); await reach();
    await kind("pin"); assert.match(await text("text"), /^\d{6}$/); assert.match(await text("holds"), /wrong tries/); await shot(`${size}-pin`); await shut();
    assert.equal(await text("text"), "", "closing the page forgets it");

    // Asked for in the chat, for the wifi: the code is one press away and the chat has no password.
    await say("make a password for my wifi"); await page.waitForSelector("#password[open]"); await drawn(); const wifi = await text("text"); await page.waitForTimeout(300); await shot(`${size}-wifi`);
    const kept = await page.evaluate(() => document.querySelector("#messages, main").textContent + JSON.stringify(localStorage)); assert.ok(!kept.includes(wifi) && !kept.includes(first), `${size}: no password in the chat or in what is stored`); assert.match(await page.textContent("body"), /not in this chat/);
    await press("wifi"); await page.waitForSelector("#qr[open]"); assert.equal(await page.inputValue("#qr [data-qr-for=wifi] [data-qr-field=password]"), wifi); await page.click("#qr [data-qr=close]");
    await say("give me a 4 digit pin code"); await page.waitForSelector("#password[open]"); await drawn(); assert.match(await text("text"), /^\d{4}$/); await shut();
    await say("a 16 character password without symbols"); await page.waitForSelector("#password[open]"); await drawn(); assert.match(await text("text"), /^[A-Za-z\d]{16}$/); await shut();
    await page.waitForTimeout(500); await shot(`${size}-chat`);
    // A device that does not let her copy: said, and nothing is claimed.
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error("no")); }); await openAbility(page, "nav-password"); await drawn(); await press("copy"); await page.waitForFunction(() => /did not allow/.test(document.querySelector("#password [data-pass=said]").textContent)); await shut();
    assert.deepEqual(errors, []); await context.close();
  }
  // The list of words can't be read: random characters, and it says so.
  const { page, context } = await app.open(DESKTOP); await context.route("**/password-words.mjs", route => route.fulfill({ status: 404, body: "" }));
  await openAbility(page, "nav-password"); await page.waitForFunction(() => document.querySelector("#password [data-pass=text]").textContent.length === 20); assert.match(await page.textContent("#password [data-pass=said]"), /did not load/); await context.close();
  console.log(`Strong passwords: both sizes pass, pictures in ${folder}`);
} finally { await app.close(); }
