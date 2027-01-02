// FAMILY-REAL-1 and PASSWORD-REAL-1 browser proof: a family told the way people
// tell it, and passwords asked for, changed, copied and taken to a QR code by
// saying so, on a PC and on a phone. Her model must not be asked for any of it.
// Usage: NODE_PATH=$(npm root -g) node tests/home-real-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const FAMILY = [["add my mom rosa to my family tree", /^Rosa is in your family tree now, as your mother\. And what is your own name\?$/], ["ana lopez", /^You are in your family tree as Ana Lopez/], ["my dad was miguel lopez, he was born in 1948 and died in 2010", /Miguel Lopez.*1948.*2010/], ["i have two kids, max who is 5 and emma who is 3", /Max Lopez.*Emma Lopez/],
  ["my moms brother is jose", /^Jose is .* as your uncle/], ["his wife is carla", /^Carla is .* as your aunt/], ["who is jose", /^Jose is your uncle/], ["what would emma call jose", /Jose is .*great-uncle/i], ["undo that", null], ["what is my cousin's son to me", /first cousin once removed/i]];
const app = await launch(process.argv[2] ?? "/tmp/home-real", { answer: () => "ASKED HER MODEL" });
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].map(async ([size, options]) => {
    const { context, errors, say, lastReply, shot, page } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { permissions: ["clipboard-read", "clipboard-write"] });
    const ask = async words => { const count = await page.locator("#messages .message").count(), covered = await page.evaluate(() => !!document.querySelector("dialog:modal")); if (covered) await page.evaluate(words => { const box = document.querySelector("#prompt"); box.value = words; box.dispatchEvent(new Event("input", { bubbles: true })); box.form.requestSubmit(); }, words); else await say(words); await page.waitForFunction(count => document.querySelectorAll("#messages .message").length > count + 1 && !/^One moment/.test([...document.querySelectorAll("#messages .message .message-content")].at(-1).textContent), count); return (await lastReply()).trim(); };
    for (const [words, want] of FAMILY) { const told = await ask(words); if (want) assert.match(told, want, words); assert.equal(await page.locator("#family[open]").count(), 0, `${words}: the talk stays in sight`); }
    await shot(`${size}-family-talk`); assert.match(await ask("show me my family tree"), /./); await page.locator("#family[open]").waitFor(); for (const name of ["Ana", "Rosa", "Miguel", "Max"]) await page.locator("#family svg").getByText(name).first().waitFor(); await page.waitForTimeout(300); await shot(`${size}-family-tree`);
    assert.match(await ask("put my mom in the middle"), /in the middle now/); await page.waitForTimeout(400); await shot(`${size}-family-middle`); await page.evaluate(() => document.querySelector("#family").close());
    assert.match(await ask("my mom is very sick"), /ASKED HER MODEL/);

    const shown = () => page.textContent("#password [data-pass=text]"), drawn = () => page.waitForFunction(() => document.querySelector("#password [data-pass=text]").textContent.length > 3), seen = [];
    const wish = async (words, want, like) => { const was = await shown(), told = await ask(words); assert.match(told, want, words); await page.waitForFunction(was => { const now = document.querySelector("#password [data-pass=text]").textContent; return now.length > 3 && now !== was; }, was); const now = await shown(); assert.match(now, like, words); seen.push(now); return now; };
    await wish("come up with a wifi password my guests can remember", /^Here is a strong password\./, /^[A-Z][a-z]+(?:-[a-z]+){4,}\d$/); const four = await wish("too long", /^Here is a shorter one, with 4 words/, /^[A-Z][a-z]+(?:-[a-z]+){3,}\d$/);
    assert.match(await ask("how strong is it"), /^Fair\./); assert.match(await ask("it has to have a number and a capital letter"), /already/); assert.equal(await shown(), four, `${size}: a question leaves it as it is`);
    await wish("they don't allow symbols", /letters and numbers only/, /^[A-Za-z\d]{20}$/); await wish("max 12 characters", /one of 12 characters/, /^[A-Za-z\d]{12}$/);
    assert.match(await ask("go back to the last one"), /back on the page/); assert.match(await shown(), /^[A-Za-z\d]{20}$/); assert.equal(await page.textContent("#password [data-pass=count]"), "20 characters");
    assert.match(await ask("copy it"), /^Copied/); assert.equal(await page.evaluate(() => navigator.clipboard.readText()), await shown()); await page.waitForTimeout(300); await shot(`${size}-password`);
    assert.match(await ask("make a QR code for it"), /wifi code now/); await page.waitForSelector("#qr[open]"); assert.ok(seen.includes(await page.inputValue("#qr [data-qr-for=wifi] [data-qr-field=password]"))); await page.click("#qr [data-qr=close]");
    assert.match(await ask("is Fluffy2019 a good password"), /a year behind/); await shot(`${size}-password-talk`);
    const kept = await page.evaluate(() => document.querySelector("#messages").textContent + JSON.stringify(localStorage)); for (const secret of [...seen, "Fluffy2019"]) assert.ok(!kept.includes(secret), `${size}: no password in the chat or in what is stored`);
    assert.deepEqual(errors, []); await context.close();
  }));
  console.log(`Family tree and passwords as people talk: both sizes pass, pictures in ${app.out}`);
} finally { await app.close(); }
