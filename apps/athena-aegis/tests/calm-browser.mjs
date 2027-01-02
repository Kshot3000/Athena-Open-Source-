// CHAT-TITLE-1 and CALM-SCROLL-1 browser proof: Recent chats says what each
// chat is about, a scroll bar comes up only while its page moves, Settings ends
// with a whole row, and a web search is asked about in plain words.
// Usage: NODE_PATH=$(npm root -g) node tests/calm-browser.mjs [folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";

let said = [];
const app = await launch(process.argv[2] ?? "/tmp/calm", { bars: true, answer: async prompt => said.shift() ?? `Here is what I know about it. ${"One more line of the answer.\n\n".repeat(30)}` });
const rows = page => page.$$eval("#threads .thread", list => list.filter(node => !node.closest("[hidden]")).map(node => node.querySelector(".thread-title").textContent));
const ask = async (page, words) => { const before = await page.locator("#messages .message").count(); await page.fill("#prompt", words); await page.press("#prompt", "Enter"); await page.waitForFunction(n => document.querySelectorAll("#messages .message").length >= n + 2 && document.querySelector("#cancel-chat").hidden, before); };
const chat = (id, title, ...words) => ({ id, title, draft: "", messages: words.map((content, i) => ({ role: i % 2 ? "assistant" : "user", content, mode: "athena", ts: new Date(Date.UTC(2026, 0, 2, 3, i)).toISOString() })) });
const kept = { "athena.keepConversations": "on", "athena.conversations.v1": JSON.stringify({ v: 1, savedAt: "2026-01-02T03:04:05.000Z", threads: [
  chat("a", "were driving to denver friday what do…", "were driving to denver friday what do we need to pack for the kids", "Warm coats."),
  chat("b", "cancel it", "cancel it", "Done.", "can you please find me a recipe for banana bread", "Here is one."),
  chat("c", "Our summer", "hi", "Hello."),
] }) };
try {
  const { page, errors, shot, context } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { storage: { ...kept, "athena.tool.permissions.v1": JSON.stringify({ "web-fetch": "ask" }) } });
  // Chats kept by an older version get their names too. One the owner gave stays. The chat used last stands first.
  assert.deepEqual(await rows(page), ["Recipe for banana bread", "Driving to Denver Friday", "Our summer"]);
  await page.click("#new-chat"); await ask(page, "hi"); assert.equal((await rows(page))[0], "Hi");
  await ask(page, "what is the best way to learn spanish before our trip to mexico"); assert.equal((await rows(page))[0], "Best way to learn Spanish before our…"); await shot("names");

  // The bar is up while the page moves, and faint again after it.
  const moving = () => page.evaluate(() => [...document.querySelectorAll("[data-scrolling]")].map(node => node.id || node.className));
  await page.waitForTimeout(1200); assert.deepEqual(await moving(), []);
  await page.mouse.move(700, 400); await page.mouse.wheel(0, 200); await page.waitForTimeout(150);
  assert.equal((await moving()).length, 1); await shot("moving"); await page.waitForTimeout(1300); assert.deepEqual(await moving(), []); await shot("resting");

  // Settings goes on below the Ask bar: an arrow says so and leads there.
  const below = page.locator("#oly-below"), last = page.locator(".oly-set .ability:visible").last();
  const over = () => page.evaluate(() => { const box = document.querySelector(".oly-pages").getBoundingClientRect(); return [...document.querySelectorAll(".oly-set .ability")].filter(node => node.checkVisibility()).reduce((most, node) => Math.max(most, node.getBoundingClientRect().bottom), 0) - box.bottom; });
  await page.click('.oly-tab[data-group="settings"]'); await page.waitForTimeout(300);
  assert.equal(await below.isVisible(), true); assert.ok(await over() > 0); await shot("settings");
  assert.ok(await below.evaluate(node => { const box = node.getBoundingClientRect(); return node.contains(document.elementFromPoint(box.x + 22, box.y + 22)); }), "nothing lies on the arrow");
  for (let i = 0; i < 4 && await below.isVisible(); i++) { await below.click(); await page.waitForTimeout(150); }
  assert.equal(await below.isVisible(), false); assert.ok(await over() <= -12, "the last row stands free above the Ask bar"); await shot("settings-end"); assert.ok(await last.isVisible());
  // A page that ends on the screen has none.
  await page.click('.oly-tab[data-group="explore"]'); await page.waitForTimeout(200); assert.equal(await below.isVisible(), true); await shot("explore");
  await page.fill("#oly-explore", "chess"); await page.waitForTimeout(300); assert.equal(await below.isVisible(), false);
  await page.click('.oly-tab[data-group="chat"]'); await page.waitForTimeout(200); assert.equal(await below.isVisible(), false);

  // What she would send, in words anyone knows, and all of it.
  said = [{ content: "", tool_call: { id: "c1", name: "web_fetch", arguments: JSON.stringify({ url: "https://html.duckduckgo.com/html/?q=pinball+museum+hours" }) } }];
  await page.fill("#prompt", "look it up: when does the pinball museum open"); await page.press("#prompt", "Enter"); await page.waitForSelector("#oly-aegis:visible");
  assert.equal(await page.textContent("#oly-aegis h3"), "Search the web for this?");
  // LOOK-UP-1: asked to look something up, the app makes the search itself, from the owner's own words.
  assert.equal((await page.locator("#oly-aegis .allow-look").innerText()).replace(/\s+/g, " ").trim(), "\"when does the pinball museum open\" These words go to duckduckgo.com. The full address: https://html.duckduckgo.com/html/?q=when%20does%20the%20pinball%20museum%20open"); await shot("search");
  await page.locator("button:visible", { hasText: /^Don't allow$/ }).click(); assert.deepEqual(errors, []); await context.close();

  // A phone moves a page with a finger, as it always did.
  const phone = await app.open(PHONE); await phone.page.click("#mobile-menu"); await phone.page.waitForTimeout(400); await phone.page.click('.oly-tab[data-group="settings"]'); await phone.page.waitForTimeout(400);
  assert.equal(await phone.page.locator("#oly-below").isVisible(), false); await phone.shot("phone"); assert.deepEqual(phone.errors, []); await phone.context.close();
  // On a large screen all of Settings fits, so nothing points down.
  const large = await app.open({ viewport: { width: 2560, height: 1369 }, reducedMotion: "reduce" }); await large.page.click('.oly-tab[data-group="settings"]'); await large.page.waitForTimeout(300);
  assert.equal(await large.page.locator("#oly-below").isVisible(), false); await large.shot("settings-large"); assert.deepEqual(large.errors, []); await large.context.close();
  console.log("Calm proof passed. Captures:", app.out);
} finally { await app.close(); }
