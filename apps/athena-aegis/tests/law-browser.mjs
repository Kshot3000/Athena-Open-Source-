// LAW-1 browser proof: drives the real app page and files captures.
// Usage: node tests/law-browser.mjs [output folder]
// Needs Playwright. The native layer is a stand-in: the law sources answer from
// law-fixtures.mjs and her model with set words, one of them an invented case.
// So this proves the page and its guard, not the live sources, Windows or
// Android. ONLY=desktop, phone, german or states.
import { leaveView, openAbility } from "./open-ability.mjs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as F from "./law-fixtures.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url)), out = resolve(process.argv[2] ?? "law-captures"), only = process.env.ONLY ?? "";
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
let cable = "", asked = [], prompts = [];
function answer(kind, query) { asked.push(`${kind} ${query}`); if (cable) return { error: cable }; try { return { text: F.answer(kind, query) }; } catch (error) { return { error: String(error.message) }; } }
function reply(prompt) {
  prompts.push(prompt);
  if (/Explain this court case/.test(prompt)) return "What happened: Ernesto Miranda was questioned for two hours without being told his rights.\nThe question: Must police warn someone before they question them?\nThe decision: Yes. The Court reversed the judgment.\nWhy: Questioning in custody puts pressure on people to speak. Smith v. Nobody said the same.\nWhat it means: Police must say that you may stay silent and have a lawyer.";
  if (/about a contract/.test(prompt)) return "You can leave early, but it costs a fee of $2,900.\nQuote: If Tenant ends the lease early, Tenant shall pay an early termination fee of $2,900.00 as liquidated damages.";
  if (/Explain this law/.test(prompt)) return "It gives you the right to have a debt proved.\n- They must send you a written notice within five days.\n- You have thirty days to dispute the debt in writing.\n- They must stop until they send proof.";
  return "Yes, a debt collector may not keep calling once you tell them in writing to stop [1]. In Smith v. Nobody, 123 F.3d 456, a court gave $5,000 for this. They may still write once to say what they do next [3]. The rest depends on your state [1].";
}
const browser = await chromium.launch();
async function open(name, options, permission, language) {
  const context = await browser.newContext({ timezoneId: "America/Chicago", reducedMotion: "reduce", ...options });
  await context.route("**/*", async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] }); } catch { await route.fulfill({ status: 404, body: "" }); }
  });
  const page = await context.newPage(), errors = []; page.setDefaultTimeout(15000); page.on("pageerror", error => errors.push(String(error)));
  await page.exposeFunction("athenaLaw", answer); await page.exposeFunction("athenaReply", reply);
  await page.addInitScript(({ permission, language }) => {
    if (permission) localStorage.setItem("athena.tool.permissions.v1", JSON.stringify({ "web-fetch": permission }));
    if (language) localStorage.setItem("athena.language.v1", language);
    let key = false;
    globalThis.__TAURI__ = { core: { Channel: class { onmessage = null; }, invoke: async (command, args) => {
      if (command === "qwen_status") return { model: "Qwen3.5-4B", platform: "windows", state: "ready", local_only: true, description: "" };
      if (command === "law_feed") { const got = await globalThis.athenaLaw(args.kind, args.query); if (got.error) throw got.error; return got.text; }
      if (command === "law_key_status") return key;
      if (command === "law_key_link") { if (args.token.length !== 40) throw "That is not a whole CourtListener token. It has 40 letters and digits."; key = true; return null; }
      if (command === "law_key_unlink") { key = false; return null; }
      if (/^qwen_chat/.test(command)) { const text = await globalThis.athenaReply(JSON.stringify(args)); const channel = Object.values(args).find(one => one && typeof one === "object" && "onmessage" in one); channel?.onmessage?.({ kind: "content", text }); return { content: text }; }
      throw new Error("Not in this stand-in");
    } } };
  }, { permission, language });
  await page.goto("http://localhost/"); await page.waitForTimeout(1000); asked = []; prompts = [];
  return { context, page, errors, shot: async id => page.screenshot({ path: join(out, `${name}-${id}.png`) }) };
}
const body = page => page.textContent("#law .law-body");
const fits = async page => assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#law *")].filter(node => node.clientWidth > 1 && node.scrollWidth > node.clientWidth + 1 && !["inline", "contents"].includes(getComputedStyle(node).display) && !node.matches("select, option, input, .sr-only")).map(node => `${node.tagName}.${node.className} ${node.scrollWidth}>${node.clientWidth}`)), []);
const say = async (page, words) => { await page.fill("#prompt", words); await page.press("#prompt", "Enter"); };
const lastMessage = page => page.evaluate(() => [...document.querySelectorAll("#messages .message")].at(-1).textContent);
const has = (page, words) => page.waitForFunction(words => document.querySelector("#law .law-body").textContent.includes(words), words);

/** From wherever it is to the page of all letters: back to the start, then its third idea. */
async function letters(page) {
  for (let i = 0; i < 40 && !await page.locator("#law .law-topics").count(); i++) { await page.click("#law [data-law=back]"); await page.waitForTimeout(60); }
  await page.locator("#law .start-ideas button").nth(2).click(); await page.waitForSelector("#law .law-pick"); await page.waitForTimeout(400);
  const seen = await page.evaluate(() => [...document.querySelectorAll("#law .law-pick")].map(one => ({ picture: one.querySelector("img").naturalWidth > 0, gaps: one.querySelectorAll("mark").length > 0, hidden: one.querySelector(".law-mini").getAttribute("aria-hidden") })));
  assert.equal(seen.length, 8); assert.ok(seen.every(one => one.picture && one.gaps && one.hidden === "true"), JSON.stringify(seen));
}
async function round(name, options) {
  const { context, page, errors, shot } = await open(name, options);
  await openAbility(page, "nav-law"); await page.waitForSelector("#law .law-topics button"); await page.waitForTimeout(400); await shot("1-open"); await fits(page);
  // The state is the only thing kept.
  const kept = () => page.evaluate(() => localStorage.getItem("athena.law.v1"));
  await page.selectOption("#law [data-law=state]", "Texas"); assert.equal(await kept(), JSON.stringify({ state: "Texas" })); await page.selectOption("#law [data-law=state]", ""); assert.equal(await kept(), null);
  // A question: what is certain, her words, and only sources that are on the page.
  await page.fill("#law-input", "Can a debt collector keep calling me at work?"); await page.press("#law-input", "Enter"); await has(page, "may not keep calling");
  let text = await body(page); assert.doesNotMatch(text, /Nobody|123 F\.3d|\$5,000|Yes, a debt/); assert.match(text, /left out a line/); assert.match(text, /15 U\.S\.C\. § 1692g/); assert.doesNotMatch(asked.join("\n"), /work/i, "the question itself stays here");
  await shot("2-answer"); await fits(page); await page.evaluate(() => document.querySelector("#law .law-source").scrollIntoView({ block: "start" })); await shot("2b-sources");
  await page.locator("#law .law-source", { hasText: "1692g" }).click(); await has(page, "thirty-day period"); await page.getByRole("button", { name: "Explain it in plain words" }).click(); await has(page, "written notice within five days"); await shot("3-law"); await fits(page);
  await page.click("#law [data-law=back]"); await has(page, "What is certain");
  // A case, in five plain parts.
  await page.fill("#law-input", "miranda v arizona"); await page.press("#law-input", "Enter"); await page.getByRole("button", { name: "Explain this case" }).click(); await has(page, "What it means"); assert.doesNotMatch(await page.textContent("#law .law-told"), /Nobody/);
  await shot("4-case"); await fits(page); await page.fill("#law-input", "Dred Scott v. Sandford"); await page.press("#law-input", "Enter"); await has(page, "whether he was a citizen"); assert.match(await body(page), /No longer law|undid|ended/i);
  await page.fill("#law-input", "riley v california"); await page.press("#law-input", "Enter"); await has(page, "Held: The police generally may not");
  // On the page of cases, a whole question is still a question.
  await page.fill("#law-input", "find court cases about school searches"); await page.press("#law-input", "Enter"); await has(page, "Safford"); assert.equal(await page.getAttribute("#law-input", "placeholder"), "A subject, a name or a citation"); await page.fill("#law-input", "Can a debt collector keep calling me at work?"); await page.press("#law-input", "Enter"); await has(page, "may not keep calling");
  assert.equal(await page.evaluate(() => { const [main, side] = ["main", "side"].map(one => document.querySelector(`#law .law-${one}`).getBoundingClientRect()); return side.left >= main.right; }), name === "desktop", "the sources stand beside the answer where there is room");
  // Cases about a subject, and the owner's own token.
  await page.fill("#law-input", "find court cases about school searches"); await page.press("#law-input", "Enter"); await has(page, "Safford"); assert.deepEqual(await page.locator("#law .law-year").allTextContents(), ["2009", "1969"]); await shot("5-cases"); await fits(page);
  await page.fill("#law input[type=password]", "short"); await page.click("#law .law-key button"); await has(page, "40 letters"); await page.fill("#law input[type=password]", "0123456789abcdef0123456789abcdef01234567"); await page.click("#law .law-key button"); await has(page, "with your token");
  await page.fill("#law-input", "find court cases about security deposits"); await page.press("#law-input", "Enter"); await has(page, "Doe v. Landlord"); await page.locator("#law .law-source").first().click(); await has(page, "must return the deposit");
  // A contract, in its own words.
  await page.fill("#law-input", "check my lease"); await page.press("#law-input", "Enter"); await page.fill("#law textarea", F.LEASE); const before = asked.length; await page.getByRole("button", { name: "Check it" }).click(); await has(page, "What stands out"); assert.deepEqual(await page.evaluate(() => [[...document.querySelectorAll("#law .law-group")].map(one => one.textContent), [...document.querySelectorAll("#law .law-found blockquote")].filter(one => !one.querySelector("mark")).length]), [["Worth a question before you sign", "Good to know"], 0]); await shot("6-contract"); await fits(page);
  await page.evaluate(() => document.querySelector("#law .law-found").scrollIntoView()); await shot("6b-found"); await page.fill("#law .law-found input", "Can I leave early?"); await page.locator("#law .law-found form button").click(); await has(page, "costs a fee"); assert.ok(await page.locator("#law .law-told blockquote").count()); assert.equal(asked.length, before, "a contract goes nowhere");
  // All the letters to pick from, each with its own sheet and its own thing.
  await letters(page); await shot("7a-letters"); await fits(page);
  // A letter.
  await page.fill("#law-input", "write a demand letter for my security deposit"); await page.press("#law-input", "Enter"); await page.waitForSelector("#law .law-letter"); await page.locator("#law .law-fields input").first().fill("Sam Sample"); assert.match(await page.inputValue("#law .law-letter"), /Sam Sample/);
  // The sheet under the letter says the same words on the same lines, so each gap lies where it is marked. A fact filled in late reaches a letter changed by hand.
  const gaps = () => page.evaluate(() => { const field = document.querySelector("#law .law-letter"), under = document.querySelector("#law .law-under"); return { same: under.textContent === `${field.value}\n`, scrolls: field.scrollHeight > field.clientHeight + 1, wide: under.clientWidth === field.clientWidth, gaps: [...under.querySelectorAll("mark")].map(one => one.textContent), lit: [...under.querySelectorAll("mark[data-at=true]")].map(one => one.textContent), open: document.querySelectorAll("#law .law-fields label[data-done=false]").length }; });
  await page.locator("#law .law-fields input").last().focus(); assert.deepEqual(await gaps(), { same: true, scrolls: false, wide: true, gaps: ["[Landlord: name and address]", "[Address you rented]", "[Address you rented]", "[Day you moved out]", "[Amount of the deposit]"], lit: ["[Amount of the deposit]"], open: 4 });
  await shot("7-letter"); await fits(page);
  const typed = `${await page.inputValue("#law .law-letter")}\n\nP.S. ${"My own words, and quite a few of them. ".repeat(12)}`; await page.fill("#law .law-letter", typed); await page.locator("#law .law-fields input").last().fill("$900"); await page.locator("#law .law-fields input").first().focus();
  assert.match(await page.inputValue("#law .law-letter"), /security deposit of \$900\.[^]*P\.S\. My own words/); { const now = await gaps(); assert.deepEqual([now.same, now.scrolls, now.gaps.length, now.open], [true, false, 4, 3]); }
  await leaveView(page, "law"); assert.equal(await page.locator("dialog[open]").count(), 0);
  // Asked in the chat.
  await say(page, "roe v wade"); await page.waitForSelector("#law[open]"); assert.match(await lastMessage(page), /overruled/); await leaveView(page, "law");
  await say(page, "can a debt collector call me at work"); await page.waitForSelector("#law[open]"); await has(page, "may not keep calling"); await leaveView(page, "law"); assert.match(await lastMessage(page), /may not keep calling.*not a lawyer/s); assert.doesNotMatch(await lastMessage(page), /Nobody/); await page.waitForTimeout(300); await shot("8-chat");
  assert.deepEqual(errors, []); await context.close();
}
const PC = { viewport: { width: 1396, height: 889 } }, PHONE = { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const jobs = {
  desktop: () => round("desktop", PC), phone: () => round("phone", PHONE),
  async german() { const { context, page, errors, shot } = await open("german", PHONE, undefined, "de"); await openAbility(page, "nav-law"); await page.waitForSelector("#law .law-topics button"); await has(page, "Kenne deine Rechte"); await page.waitForTimeout(500); await shot("1-open"); await fits(page); await page.locator("#law .law-topics button").nth(4).click(); await page.waitForTimeout(400); await shot("2-topic"); await fits(page); await page.click("#law [data-law=back]"); await letters(page); await shot("3-letters"); await fits(page); assert.deepEqual(errors, []); await context.close(); },
  async states() {
    { const { context, page, shot } = await open("ask", PC, "ask"); await openAbility(page, "nav-law"); await page.fill("#law-input", "Can a debt collector call me at work?"); await page.press("#law-input", "Enter"); await page.waitForSelector("#law [data-law=consent]:not([hidden])"); assert.deepEqual(asked, []); await shot("1"); await page.click("#law [data-law=agree]"); await has(page, "may not keep calling"); assert.ok(asked.length); await context.close(); }
    { const { context, page } = await open("deny", PC, "deny"); await openAbility(page, "nav-law"); await page.fill("#law-input", "Can a debt collector call me at work?"); await page.press("#law-input", "Enter"); await has(page, "Nothing was looked up"); assert.deepEqual(asked, []); await context.close(); }
    { cable = "Athena could not resolve that host."; const { context, page, shot } = await open("offline", PC); await openAbility(page, "nav-law"); await page.fill("#law-input", "Is it legal to collect rain water?"); await page.press("#law-input", "Enter"); await has(page, "None of the law sources answered"); await page.fill("#law-input", "miranda v arizona"); await page.press("#law-input", "Enter"); await has(page, "Check the connection, then try again"); assert.doesNotMatch(await page.textContent("#law"), /at the source/, "the source needs the internet too"); await shot("1");
      cable = "The Library of Congress did not answer. Check the internet connection."; await page.fill("#law-input", "miranda v arizona"); await page.press("#law-input", "Enter"); await has(page, "You can still read it at the source"); await context.close(); cable = ""; }
  },
};
for (const [name, run] of Object.entries(jobs)) if (!only || only.split(",").includes(name)) await run();
await browser.close(); console.log(`Law: ${only || "all"} passed, captures in ${out}`);
