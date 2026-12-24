// QR-CODE-1 browser proof: asked for in the chat, filled in by hand, saved and
// printed, on a PC and on a phone. The saved pictures are for a separate reader.
// Usage: NODE_PATH=$(npm root -g) node tests/qr-browser.mjs [folder]
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/qr"), saved = [];
let closed = false;
const app = await launch(folder, { native: (command, args) => {
  if (command !== "save_made_file") throw new Error("Not in this stand-in");
  if (closed) return null;
  saved.push(args); return args.name;
} });
const PASSWORD = 'tea; "4" two';
try {
  for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]]) {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" });
    const text = part => page.textContent(`#qr [data-qr=${part}]`), field = (kind, name) => `#qr [data-qr-for=${kind}] [data-qr-field=${name}]`;
    const save = async name => { const before = saved.length; await page.click("#qr [data-qr=save]"); await page.waitForFunction(() => /Saved/.test(document.querySelector("#qr [data-qr=said]").textContent)); assert.equal(saved.length, before + 1); writeFileSync(join(folder, `${size}-${name}.png`), Buffer.from(saved.at(-1).data, "base64")); return saved.at(-1).name; };
    const inside = async () => assert.equal(await page.evaluate(() => [...document.querySelectorAll("#qr *")].filter(node => node.getBoundingClientRect().right > innerWidth + 1).length), 0, `${size}: nothing past the edge`);

    // From its card: a first page with a picture, and no code yet.
    await openAbility(page, "nav-qr"); await page.waitForSelector("#qr[open]");
    await page.evaluate(() => document.querySelector("#qr .qr-none img").decode()); await page.waitForTimeout(300);
    assert.equal(await page.isVisible("#qr [data-qr=paper]"), false); assert.equal(await page.isVisible("#qr [data-qr=save]"), false); await inside(); await shot(`${size}-first`);
    await page.fill(field("wifi", "name"), "Olive; House"); await page.fill(field("wifi", "password"), "short");
    assert.match(await text("problem"), /8 to 63/); assert.equal(await page.isVisible("#qr [data-qr=paper]"), false); await shot(`${size}-problem`);
    await page.fill(field("wifi", "password"), PASSWORD);
    assert.equal(await text("does"), "Joins the wifi network Olive; House"); assert.equal(await page.isVisible("#qr [data-qr=problem]"), false); await inside(); await shot(`${size}-wifi`);
    assert.equal(await save("wifi-code"), "QR code for the wifi.png");
    // The owner closes the save window: nothing is claimed.
    closed = true; await page.click("[data-qr-kind=link]"); await page.fill(field("link", "link"), "example.com/menu"); await page.click("#qr [data-qr=save]"); await page.waitForTimeout(400); assert.equal(await text("said"), ""); closed = false;
    await save("link-code"); await page.click("[data-qr-kind=contact]"); await page.fill(field("contact", "full"), "Zoë Park"); await page.fill(field("contact", "phone"), "+1 (555) 010-0199"); await page.fill(field("contact", "email"), "zoe@example.com"); await save("contact-code"); await inside(); await shot(`${size}-contact`);
    assert.equal(await page.isVisible("#qr [data-qr=print]"), size === "pc", "no printing from a phone");
    if (size === "pc") {
      await page.evaluate(() => { globalThis.print = () => { globalThis.printed = true; }; }); await page.click("#qr [data-qr=print]"); await page.waitForFunction(() => globalThis.printed);
      await page.emulateMedia({ media: "print" }); await shot("pc-paper"); assert.equal(await page.isVisible("#print-sheet .qr-sheet svg"), true); await page.emulateMedia({ media: "screen" });
    }
    // Closed is gone.
    await page.click("#qr [data-qr=close]"); await openAbility(page, "nav-qr"); await page.click("[data-qr-kind=wifi]"); assert.equal(await page.inputValue(field("wifi", "password")), ""); await page.click("#qr [data-qr=close]");

    // Asked for in the chat, with everything said: the code is there, and the chat keeps no password.
    if (await page.isVisible("#mobile-menu")) await page.click("#mobile-menu"); await page.click('.oly-tab[data-group="chat"]');
    await say("make a QR code for my wifi named Blue House with password hunter22go"); await page.waitForSelector("#qr[open]");
    assert.equal(await text("does"), "Joins the wifi network Blue House"); assert.equal(await page.inputValue(field("wifi", "password")), "hunter22go"); await page.waitForTimeout(200); assert.ok(await page.evaluate(() => { const box = document.querySelector("#qr .qr-paper").getBoundingClientRect(); return box.top >= 0 && box.bottom <= innerHeight; }), `${size}: a finished code is in sight at once`); await shot(`${size}-asked`); await save("asked-code"); await page.click("#qr [data-qr=close]");
    const kept = await page.evaluate(() => document.querySelector("#qr").ownerDocument.body.innerText + JSON.stringify(localStorage));
    assert.ok(!kept.includes("hunter22go"), `${size}: the password is nowhere in the chat or in what is stored`); assert.match(kept, /password ••••••/); await page.waitForTimeout(600); await shot(`${size}-chat`);
    await say("turn example.com into a QR code"); await page.waitForSelector("#qr[open]"); assert.equal(await text("does"), "Opens example.com"); await page.click("#qr [data-qr=close]");
    await say("make a QR code"); await page.waitForSelector("#qr[open]"); await page.click("#qr [data-qr=close]");
    assert.deepEqual(errors, []); await context.close();
  }
  console.log(`QR codes: both sizes pass, ${saved.length} pictures saved in ${folder}`);
} finally { await app.close(); }
