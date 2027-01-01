// TROUBLE-PLAIN-1 browser proof, in the real page: whatever fails, nobody reads the program's own words for it.
// Usage: NODE_PATH=$(npm root -g) node tests/trouble-browser.mjs [output folder], ONLY=chat or pages for one half
import assert from "node:assert/strict";
import { launch, PHONE } from "./view-harness.mjs";

const JARGON = /\b(?:Qwen (?:did|stopped|has|is|returned)|runtime|artifact|manifest|integrity|UTF-8|lock unavailable|os error|TypeError|ReferenceError|undefined|injection pattern|not a function)\b|\bnot found$|\[object/i;
let fault = "";
const app = await launch(process.argv[2] ?? "/tmp/trouble", { answer: () => { if (fault) throw new Error(fault); return "Understood."; }, native: command => { throw new Error(broken(command)); } });
// Every other command of the app fails, each time in another way a real device fails.
const WAYS = ["Runtime lock unavailable", "Zugriff verweigert (os error 5)", "There is not enough space on the disk. (os error 112)", "App data folder unavailable", "command x not found", "error sending request for url (https://example.org/)"];
let turn = 0; const broken = command => WAYS[(turn++ + command.length) % WAYS.length];
const seen = page => page.evaluate(() => { const out = []; const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n; n = walk.nextNode();) { const near = n.parentElement; if (n.data.trim() && !near.closest("script,style,textarea,option") && near.checkVisibility()) out.push(n.data.trim()); } return out; });
const clean = async (page, where) => assert.deepEqual((await seen(page)).filter(words => JARGON.test(words)), [], where);

// Her brain fails in the middle of an answer.
if (process.env.ONLY !== "pages") for (const [name, options, storage, words] of [
  ["pc", { viewport: { width: 1396, height: 889 } }, {}, { brain: /Your draft is ready/, long: /^This is more than she can read at once\./ }],
  ["phone-de", { ...PHONE, locale: "de-DE" }, { "athena.language.v1": "de" }, { brain: /Dein Entwurf/, long: /^Das ist mehr, als sie auf einmal lesen kann\./ }],
]) {
  const { context, page, errors, shot } = await app.open(options, { storage: { "athena.sounds.v1": "off", ...storage } });
  for (const [said, looks] of [["Local Qwen returned unreadable JSON", words.brain], ["This conversation is longer than the local model's memory can hold. Athena already trims older messages automatically; shorten the current message or start a new chat.", words.long], ["Runtime lock unavailable", words.brain]]) {
    fault = said; await page.fill("#prompt", "tell me a story about a lighthouse keeper"); await page.press("#prompt", "Enter");
    await page.waitForFunction(source => new RegExp(source).test(document.querySelector("#composer-hint").textContent), looks.source); await page.waitForTimeout(300);
    await clean(page, `${name}: ${said}`); assert.equal(await page.inputValue("#prompt"), "tell me a story about a lighthouse keeper", "the question is still there");
  }
  await shot(`${name}-failed`); assert.deepEqual(errors, []); fault = ""; await context.close();
}
// Her brain does not start.
if (process.env.ONLY !== "pages") {
  const { context, page, shot } = await app.open({ viewport: { width: 1396, height: 889 } }, { storage: { "athena.sounds.v1": "off" }, status: { state: "error", description: "Bundled Qwen artifact failed integrity verification. Reinstall a verified package." } });
  await page.waitForTimeout(400); await clean(page, "a broken brain"); await shot("brain-stopped"); await context.close();
}
// Every page is opened while nothing on this device works.
if (process.env.ONLY !== "chat") {
  const { context, page, errors, shot } = await app.open({ viewport: { width: 1396, height: 889 } }, { storage: { "athena.sounds.v1": "off" } });
  const pages = await page.evaluate(() => [...document.querySelectorAll('[id^="nav-"]')].map(node => node.id)), bad = [];
  for (const id of pages) {
    await page.evaluate(id => document.getElementById(id).click(), id); await page.waitForTimeout(process.env.SLOW ? 900 : 350);
    for (const words of await seen(page)) if (JARGON.test(words)) bad.push(`${id}: ${words}`);
    await page.evaluate(() => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); }); await page.waitForTimeout(40);
  }
  assert.ok(pages.length > 60, `${pages.length} pages`); assert.deepEqual([...new Set(bad)], []); assert.deepEqual(errors, []); await shot("after"); await context.close();
  console.log(`${pages.length} pages opened while nothing worked.`);
}
await app.close(); console.log("Trouble: every check passed.");
