// TIDY-CHATS-1 browser proof: one chat deleted, undone, renamed, all deleted,
// and the one question whether chats are kept. Usage: node tests/tidy-chats-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/tidy-chats", { answer: async prompt => `About ${prompt}` });
const rows = page => page.$$eval("#threads .thread", list => list.filter(node => !node.closest("[hidden]")).map(node => node.textContent.replace("✧", "")));
const kept = page => page.evaluate(() => { const raw = localStorage.getItem("athena.conversations.v1") ?? Object.entries(localStorage).find(([key]) => /conversations/i.test(key) && !/keep/i.test(key))?.[1]; return raw ? JSON.parse(raw).threads.filter(t => t.messages.length).map(t => t.title) : null; });
const hint = page => page.textContent("#composer-hint");
const ask = async (page, words) => { const before = await page.locator("#messages .message").count(); await page.fill("#prompt", words); await page.press("#prompt", "Enter"); await page.waitForFunction(n => document.querySelectorAll("#messages .message").length >= n + 2 && document.querySelector("#cancel-chat").hidden, before); };
try {
  const { page, errors, shot, context } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" });
  assert.equal(await page.isVisible("#keep-ask"), false, "nothing to keep yet");
  await ask(page, "tell me about my landlord letter"); await page.click("#new-chat"); await ask(page, "a trip to Rome"); await page.click("#new-chat"); await ask(page, "bread at home");
  assert.deepEqual(await rows(page), ["Bread at home", "A trip to Rome", "My landlord letter"]);

  // Asked once, answered once, and then they are on this device.
  assert.equal(await page.isVisible("#keep-ask"), true); await shot("keep-ask"); await page.click("#keep-chats");
  assert.equal(await page.isVisible("#keep-ask"), false); assert.deepEqual(await kept(page), ["Bread at home", "A trip to Rome", "My landlord letter"]);

  // Another chat, from the list: the open one stays open, and Undo brings it back.
  const rome = page.locator("#threads .thread-row", { hasText: "A trip to Rome" });
  const more = rome.locator(".thread-more-ways"); assert.equal(await more.evaluate(node => getComputedStyle(node).opacity), "0"); await rome.hover(); await shot("pointed-at");
  await more.click(); assert.deepEqual(await page.$$eval("#chat-ways button", list => list.map(node => node.textContent)), ["Rename", "Keep at the top", "Save as Word", "Print or save as PDF", "Delete this chat"]); await shot("more");
  await page.click("#chat-ways [data-way=bin]"); assert.deepEqual(await rows(page), ["Bread at home", "My landlord letter"]);
  assert.deepEqual(await kept(page), ["Bread at home", "My landlord letter"], "gone from the device at once"); await shot("deleted");
  assert.equal(await page.evaluate(() => document.activeElement.className), "thread-undo"); assert.match(await page.textContent("#messages"), /bread at home/);
  await page.keyboard.press("Enter"); assert.deepEqual(await rows(page), ["Bread at home", "A trip to Rome", "My landlord letter"]); assert.equal((await kept(page)).length, 3);

  // This chat, by asking.
  await page.fill("#prompt", "rename this chat to Sunday bread"); await page.press("#prompt", "Enter"); await page.waitForSelector("#composer:not([data-sent])"); assert.equal((await rows(page))[0], "Sunday bread"); assert.match(await hint(page), /now called “Sunday bread”/);
  await page.fill("#prompt", "delete this chat"); await page.press("#prompt", "Enter"); await page.waitForSelector(".thread-gone");
  assert.deepEqual(await rows(page), ["A trip to Rome", "My landlord letter"]); assert.equal(await page.locator("#messages .message").count(), 0);
  await page.click(".thread-undo"); assert.equal((await rows(page))[0], "Sunday bread"); assert.match(await page.textContent("#messages"), /About bread at home/, "back where it was, and open");

  // One found by what it was about, then all of them.
  await page.fill("#prompt", "delete the chat about the landlord"); await page.press("#prompt", "Enter"); await page.waitForSelector("#search-dialog[open]");
  assert.equal(await page.inputValue("#search-query"), "landlord"); assert.equal(await page.locator("#search-results .thread-delete").count(), 1); await shot("found");
  await page.click("#search-results .thread-delete"); assert.match(await page.textContent("#search-results"), /Chat deletedUndo/); await page.click("#search-close");
  assert.deepEqual(await rows(page), ["Sunday bread", "A trip to Rome"]);
  await page.fill("#prompt", "delete all my chats"); await page.press("#prompt", "Enter"); await page.waitForSelector("#search-dialog[open]");
  await page.click("#delete-chats"); assert.equal((await rows(page)).length, 2, "one press deletes nothing"); assert.equal(await page.textContent("#delete-chats"), "Delete all for good?"); await shot("all");
  await page.click("#delete-chats"); assert.deepEqual(await rows(page), []); assert.deepEqual(await kept(page) ?? [], []); assert.equal(await page.isVisible(".thread-gone"), false);
  assert.equal(await page.isChecked("#keep-conversations"), true, "the choice to keep chats stays"); await page.click("#search-close");
  await ask(page, "after that she still answers"); assert.deepEqual(await kept(page), ["After that she still answers"]);
  await page.reload(); await page.waitForTimeout(1200); assert.deepEqual(await rows(page), ["After that she still answers"]);

  // The switch in Settings: off forgets them on the device, and on again before she closes saves them again.
  const keep = page.locator("#chats-kept"); await page.click('.oly-tab[data-group="settings"]'); assert.equal(await keep.getAttribute("aria-pressed"), "true"); assert.match(await keep.textContent(), /Saved on this device/);
  await keep.click(); assert.equal(await keep.getAttribute("aria-pressed"), "false"); assert.match(await keep.textContent(), /They go when Athena closes/); assert.deepEqual(await kept(page) ?? [], []);
  await keep.click(); assert.deepEqual(await kept(page), ["After that she still answers"]);
  await keep.click(); await page.reload(); await page.waitForTimeout(1200); assert.deepEqual(await rows(page), []); assert.deepEqual(errors, []); await context.close();

  // "Let them go" is remembered too.
  const second = await app.open(DESKTOP); await ask(second.page, "hello there you"); await second.page.click("#drop-chats");
  assert.equal(await second.page.isVisible("#keep-ask"), false); await second.page.reload(); await second.page.waitForTimeout(1200); await ask(second.page, "hello again you"); assert.equal(await second.page.isVisible("#keep-ask"), false); assert.equal(await kept(second.page), null);
  assert.deepEqual(second.errors, []); await second.context.close();

  // A finger has no pointer to hover with, so the button is always there.
  const phone = await app.open(PHONE); await ask(phone.page, "hello from the phone"); await phone.page.click("#mobile-menu"); await phone.page.waitForTimeout(400); await phone.shot("phone");
  assert.equal(await phone.page.locator("#threads .thread-more-ways").first().evaluate(node => getComputedStyle(node).opacity), "1"); assert.deepEqual(phone.errors, []); await phone.context.close();
  console.log("tidy chats proof passed");
} finally { await app.close(); }
