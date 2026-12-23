// ASK-PART-1 browser proof: words marked in an answer, a question about just
// those, and her own abilities for "this".
// Usage: NODE_PATH=$(npm root -g) node tests/ask-part-browser.mjs [folder]
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const ANSWER = "Soup needs little.\n\nStart with a **mirepoix**, which is onion, carrot and celery cut small. Then add stock and let it simmer.\n\n- 2 carrots\n- 1 onion\n- celery\n\nTaste it at the end.";
let heard = [], said = [];
const app = await launch(process.argv[2] ?? "/tmp/part", { bars: true, answer: (words, request) => { heard.push(request.messages); return said.shift() ?? "Understood."; } });
const settle = page => page.waitForFunction(() => !document.querySelector(".message-pending") && document.querySelector("#messages .message:last-child .message-actions"));
const ask = async (page, words, answer) => { said.push(answer); await page.fill("#prompt", words); await page.press("#prompt", "Enter"); await page.waitForTimeout(200); await settle(page); await page.waitForTimeout(250); };
/** Mark from one word to another with the mouse, as a hand does. */
const mark = async (page, from, to = from) => {
  await page.evaluate(word => [...document.querySelectorAll("#messages .message:not(.message-user) .message-content *")].findLast(node => node.textContent.includes(word)).scrollIntoView({ block: "center" }), from); await page.waitForTimeout(250);
  const at = await page.evaluate(([from, to]) => { const find = (word, end) => { const root = [...document.querySelectorAll("#messages .message:not(.message-user) .message-content")].find(node => node.textContent.includes(word)), walk = document.createTreeWalker(root, 4); for (let n = walk.nextNode(); n; n = walk.nextNode()) { const i = n.data.indexOf(word); if (i < 0) continue; const range = document.createRange(); range.setStart(n, i); range.setEnd(n, i + word.length); const box = range.getBoundingClientRect(); return { x: end ? box.right - 1 : box.left + 1, y: box.top + box.height / 2 }; } }; return [find(from, false), find(to, true)]; }, [from, to]);
  await page.mouse.move(at[0].x, at[0].y); await page.mouse.down(); await page.mouse.move((at[0].x + at[1].x) / 2, at[1].y, { steps: 4 }); assert.equal(await page.isVisible("#ask-part"), false, "no bar while the hand is still marking"); await page.mouse.move(at[1].x, at[1].y, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(250);
};
try {
  const { page, errors, shot } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" });
  await ask(page, "how do i make soup", ANSWER);
  await mark(page, "mirepoix"); assert.equal(await page.isVisible("#ask-part"), true); assert.deepEqual(await page.$$eval("#ask-part button", all => all.map(node => node.textContent)), ["Explain", "Ask about this"]); await shot("bar");
  const bar = await page.locator("#ask-part").boundingBox(), word = await page.locator(".message-content strong", { hasText: "mirepoix" }).boundingBox(); assert.ok(bar.y + bar.height <= word.y && word.y - bar.y - bar.height < 20, "right above the words"); assert.ok(Math.abs(bar.x + bar.width / 2 - word.x - word.width / 2) < 12);
  // A click elsewhere takes the bar away.
  await page.mouse.click(1000, 600); await page.waitForTimeout(250); assert.equal(await page.isVisible("#ask-part"), false);

  // Explain asks at once, and what was being typed stays.
  await page.fill("#prompt", "half a thought"); await mark(page, "mirepoix"); said.push("Onion, carrot and celery."); await page.click("#ask-part [data-way=simpler]"); await page.waitForTimeout(200); await settle(page); await page.waitForTimeout(200);
  const asked = heard.at(-1); assert.match(asked.at(-1).content, /<<<\nmirepoix\n>>>/); assert.match(asked.at(-1).content, /My question about it: Explain this/); assert.equal(asked.length, 3, "she still knows what the chat is about"); assert.equal(await page.inputValue("#prompt"), "half a thought");
  assert.equal(await page.locator(".message-user").last().locator(".message-about").textContent(), "mirepoix"); await shot("explained"); await page.fill("#prompt", "");

  // Taken along to the Ask bar.
  await mark(page, "Then add stock", "simmer"); await page.click("#ask-part [data-way=quote]"); await page.waitForTimeout(150);
  assert.equal(await page.textContent("#attached-part q"), "“Then add stock and let it simmer”"); assert.equal(await page.evaluate(() => document.activeElement.id), "prompt"); await shot("quoted"); await ask(page, "for how long?", "About 20 minutes.");
  assert.match(heard.at(-1).at(-1).content, /<<<\nThen add stock and let it simmer\n>>>\n[\s\S]*for how long\?/); assert.equal(await page.isVisible("#attached-part"), false, "one question, then it is gone"); await ask(page, "thanks for that one", "Enjoy."); assert.doesNotMatch(heard.at(-1).at(-1).content, /<<</);
  // Put away again with one press.
  await mark(page, "mirepoix"); await page.click("#ask-part [data-way=quote]"); await page.click("#attached-part button"); assert.equal(await page.isVisible("#attached-part"), false);

  // "This" is the marked words for her own abilities, and a change gives the changed words only.
  await page.evaluate(() => { document.querySelector("#workspace-body").scrollTop = 0; }); await page.waitForTimeout(250); const before = heard.length;
  await mark(page, "2 carrots", "1 onion"); await page.click("#ask-part [data-way=quote]"); await page.fill("#prompt", "add this to my shopping list"); await page.press("#prompt", "Enter"); await page.waitForTimeout(500); assert.equal(heard.length, before, "her lists do that"); assert.match(await page.locator("#messages .message").last().innerText(), /2 carrots[\s\S]*1 onion/); await shot("list");
  await page.evaluate(() => { document.querySelector("#workspace-body").scrollTop = 0; }); await page.waitForTimeout(250); await mark(page, "Taste it", "end"); await page.click("#ask-part [data-way=quote]"); await ask(page, "make this friendlier", "Here is a friendlier version:\n\nGive it a little taste at the end!"); assert.equal(await page.locator("#messages .message").last().locator(".message-content").innerText(), "Give it a little taste at the end!");

  // Three clicks on the last paragraph, and words that are the owner's own.
  await page.evaluate(() => { document.querySelector("#workspace-body").scrollTop = 0; }); await page.waitForTimeout(200); await page.locator(".message-content p", { hasText: "Taste it" }).first().click({ clickCount: 3 }); await page.waitForTimeout(250); assert.equal(await page.isVisible("#ask-part"), true, "a whole paragraph"); await page.mouse.click(1000, 700);
  await page.locator(".message-user .message-content").first().click({ clickCount: 3 }); await page.waitForTimeout(250); assert.equal(await page.isVisible("#ask-part"), false);
  assert.deepEqual(await tooWide(page, "#ask-part, #attached-part"), []); assert.deepEqual(errors, []); await page.close();

  const phone = await app.open({ ...PHONE, reducedMotion: "reduce" }); await ask(phone.page, "how do i make soup", ANSWER);
  await phone.page.evaluate(() => { const strong = document.querySelector(".message-content strong"); getSelection().selectAllChildren(strong); }); await phone.page.waitForTimeout(700); const low = await phone.page.locator("#ask-part").boundingBox(), its = await phone.page.locator(".message-content strong").boundingBox(); assert.ok(low.y >= its.y + its.height, "below the words, because the phone's own bar stands above them"); assert.ok(low.x >= 0 && low.x + low.width <= 390); await phone.shot("phone"); assert.deepEqual(phone.errors, []);
  console.log("Marked words: explained at once, taken along to the Ask bar, put on a list, and changed.");
} finally { await app.close(); }
