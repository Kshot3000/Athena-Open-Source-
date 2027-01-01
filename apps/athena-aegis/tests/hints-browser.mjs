// HINTS-1 browser proof: a button's hint comes in her own box, for the mouse
// and for the Tab key, inside the window and above a small window, and the
// grey box of the system never has words to show.
// Usage: NODE_PATH=$(npm root -g) node tests/hints-browser.mjs [output-folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";
import { openAbility } from "./open-ability.mjs";
import { CONVERSATION_STORAGE_KEY, encodeConversations } from "../ui/conversation-store.mjs";

const out = process.argv[2] ?? "/tmp/hints", now = Date.now();
const threads = ["Dinner plan for the week", "Lighthouse story"].map((title, i) => {
  const ts = new Date(now - i * 40_000_000 - 600_000).toISOString();
  return { id: `t${i}`, title, messages: [{ role: "user", content: `${title}?`, ts }, { role: "assistant", content: "Here is a start. See [the zoo](https://en.wikipedia.org/wiki/Lincoln_Park_Zoo).", ts }] };
});
const storage = { "athena.tour": "done", "athena.keepConversations": "on", [CONVERSATION_STORAGE_KEY]: encodeConversations(threads, now, []).json };
const app = await launch(out, { bars: true, native: () => { throw new Error("Not in this stand-in"); } });

const hint = page => page.evaluate(() => {
  const box = document.querySelector(".hint"), at = box.getBoundingClientRect();
  return box.matches(":popover-open") ? { words: box.textContent, x: at.x, y: at.y, right: at.right, bottom: at.bottom, side: box.dataset.side } : null;
});
const waitFor = async (page, words) => {
  await page.waitForFunction(text => { const box = document.querySelector(".hint"); return text === null ? !box.matches(":popover-open") : box.matches(":popover-open") && box.textContent === text; }, words, { timeout: 5000 })
    .catch(async () => assert.fail(`expected the hint ${JSON.stringify(words)}, there is ${JSON.stringify(await hint(page))}`));
  return hint(page);
};
const middle = async (page, what) => { const box = await page.locator(what).first().boundingBox(); assert.ok(box, `${what} is on the screen`); return [box.x + box.width / 2, box.y + box.height / 2, box]; };
const point = async (page, what) => { const [x, y, box] = await middle(page, what); await page.mouse.move(x, y); return box; };
const EMPTY = [700, 640], FIND = "#find-conversations", PLUS = ".oly-ask-bar summary, summary[aria-label='Add something']";

try {
  const { page, errors, shot } = await app.open({ viewport: { width: 1396, height: 889 } }, { storage });
  await page.waitForSelector("#threads .thread:visible");

  // The mouse: her words, and an empty title for the system in the meantime.
  const button = await point(page, FIND);
  assert.equal(await hint(page), null, "no hint the moment the pointer passes");
  const first = await waitFor(page, "Find a chat");
  assert.ok(first.y >= button.y + button.height && first.side === "below");
  assert.deepEqual(await page.$eval(FIND, node => [node.getAttribute("title"), node.title]), ["", "Find a chat"]);
  await shot("magnifier");
  // The next one comes at once.
  await point(page, PLUS);
  const started = Date.now(); await waitFor(page, "Add something"); const took = Date.now() - started; assert.ok(took < 400, `the next hint does not wait again: ${took} ms`);
  assert.equal(await page.$eval(FIND, node => node.getAttribute("title")), "Find a chat", "the title is back");
  // A press takes it away, and it does not come back on the same button.
  await page.mouse.down(); await page.mouse.up(); await waitFor(page, null);
  await page.waitForTimeout(700); assert.equal(await hint(page), null);
  await page.keyboard.press("Escape");
  // A button that says what it does has no hint.
  await point(page, "#new-chat"); await page.waitForTimeout(800); assert.equal(await hint(page), null);

  // A thing whose words change, hides or goes away while it is pointed at.
  await point(page, FIND); await waitFor(page, "Find a chat");
  await page.$eval(FIND, node => { node.title = "Other words"; }); await waitFor(page, "Other words");
  await page.$eval(FIND, node => { node.hidden = true; }); await waitFor(page, null);
  await page.$eval(FIND, node => { node.hidden = false; }); await page.mouse.move(...EMPTY);
  assert.equal(await page.$eval(FIND, node => node.getAttribute("title")), "Other words", "new words are kept");
  await page.$eval(FIND, node => { node.title = "Find a chat"; });

  // The Tab key, with the pointer lying still somewhere else.
  await page.$eval("#new-chat", node => node.focus());
  for (let i = 0; i < 30 && await page.evaluate(() => document.activeElement?.id) !== "find-conversations"; i++) await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.id), "find-conversations");
  await waitFor(page, "Find a chat");
  await page.keyboard.press("Tab"); await page.waitForTimeout(40);
  assert.notEqual((await hint(page))?.words, "Find a chat");

  // Above a small window: the cross says what it closes.
  await page.mouse.move(...EMPTY); await page.click(FIND); await page.waitForSelector("#search-dialog[open]");
  await point(page, "#search-close"); await waitFor(page, "Close chats"); await shot("above-a-window");
  await page.keyboard.press("Escape"); await waitFor(page, null);

  // A link in an answer says its whole address.
  await page.locator("#threads .thread:visible").first().click(); await page.waitForSelector(".message-content .md-link");
  await point(page, ".message-content .md-link"); await waitFor(page, "https://en.wikipedia.org/wiki/Lincoln_Park_Zoo"); await shot("link");
  await page.mouse.move(...EMPTY); await page.keyboard.press("Escape");

  // Every tool of the whiteboard: inside the window and never over its own button.
  await openAbility(page, "nav-draw"); await page.waitForSelector("#whiteboard [data-draw=undo]", { state: "visible" });
  const tools = await page.$$eval("#whiteboard button[title]", all => all.filter(node => node.checkVisibility({ visibilityProperty: true }) && node.textContent.trim() !== node.title).map((node, i) => { node.dataset.proof = i; return node.title; }));
  assert.ok(tools.length > 15, `${tools.length} tools`);
  for (const [i, words] of tools.entries()) {
    const box = await point(page, `[data-proof="${i}"]`), at = await waitFor(page, words);
    assert.ok(at.x >= 7 && at.y >= 7 && at.right <= 1389 && at.bottom <= 882, `${words} is inside the window`);
    assert.ok(at.y >= box.y + box.height || at.bottom <= box.y, `${words} is not over its own button`);
  }
  await page.mouse.move(...EMPTY); await waitFor(page, null);
  assert.equal(await page.locator('[title=""]').count(), 0, "every title is back in its place");
  assert.deepEqual(errors, []);

  // Another language: the hint speaks it too.
  const german = await app.open({ viewport: { width: 1396, height: 889 }, locale: "de-DE" }, { storage });
  await german.page.waitForSelector("#threads .thread:visible"); await german.page.waitForFunction(() => document.querySelector("#find-conversations").title === "Chat suchen");
  await point(german.page, FIND); await waitFor(german.page, "Chat suchen");
  await german.page.$eval(FIND, node => { node.title = "Delete this chat"; });
  await german.page.waitForFunction(() => /löschen/i.test(document.querySelector(".hint").textContent));

  // A finger gets none.
  const phone = await app.open(PHONE, { storage });
  await phone.page.waitForSelector("#mobile-menu", { state: "visible" });
  await phone.page.tap("#mobile-menu"); await phone.page.waitForTimeout(900); assert.equal(await hint(phone.page), null);
  assert.deepEqual([...german.errors, ...phone.errors], []);
  console.log(`hints: ok, ${tools.length} tools of the whiteboard`);
} finally { await app.close(); }
