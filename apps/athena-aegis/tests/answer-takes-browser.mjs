// ANOTHER-WAY-1 browser proof: another answer to the same question, told what
// should be different, with the ones before it one press away.
// Usage: NODE_PATH=$(npm root -g) node tests/answer-takes-browser.mjs [folder]
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const LONG = `Blue light is **scattered** by the air far more than red light, so it reaches your eyes from every side.

- Sunlight holds every colour of the rainbow.
- Air molecules are tiny, and they turn short waves aside much more often than long ones.
- In the evening the light comes a longer way through the air, so the blue is gone and the red is left.

That is why the sky is blue at noon and red at sunset, and why it is black where there is no air at all.`;
let said = [], heard = [], wait = 0, stopped = false;
const app = await launch(process.argv[2] ?? "/tmp/takes", { bars: true, native: command => { if (command === "cancel_generation") { stopped = true; return null; } throw new Error("Not in this stand-in"); }, answer: async (words, request) => { heard.push(request); stopped = false; if (wait) await new Promise(done => setTimeout(done, wait)); const next = said.shift() ?? "Yes."; if (stopped) { stopped = false; throw new Error("Generation cancelled"); } if (next === "fail") throw new Error("The model runtime stopped responding"); return next; } });
const last = page => page.locator("#messages .message").last(), again = page => last(page).locator(".message-action", { hasText: "Try again" });
const ask = async (page, words, answer) => { said.push(answer); const before = await page.locator("#messages .message").count(); await page.fill("#prompt", words); await page.press("#prompt", "Enter"); await page.waitForFunction(n => document.querySelectorAll("#messages .message:not(.message-pending)").length === n && !document.querySelector(".message-pending"), before + 2); await page.waitForTimeout(150); };
const pick = async (page, way, answer) => { said.push(answer); await page.waitForTimeout(300); await again(page).click(); await page.click(`#again-ways [data-way=${way}]`); await page.waitForFunction(() => !document.querySelector(".message-pending") && document.querySelectorAll("#messages .message").length % 2 === 0); await page.waitForTimeout(250); };
const words = page => last(page).locator(".message-content").innerText(), place = page => last(page).locator(".message-takes > span").textContent();
try {
  const { page, errors, shot } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { storage: { "athena.keepConversations": "on" } });
  await ask(page, "how does air scatter blue light", LONG);
  assert.equal(await page.locator(".message-takes").count(), 0, "one answer has no arrows");
  await again(page).click(); assert.deepEqual(await page.$$eval("#again-ways:popover-open strong", all => all.map(node => node.textContent)), ["Ask again", "Think longer", "Shorter", "More detail", "Simpler words"]); await shot("ways");
  const box = await page.locator("#again-ways").boundingBox(); assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= 1396 && box.y + box.height <= 889, "the list is whole in the window");
  await page.keyboard.press("Escape"); assert.equal(await page.isVisible("#again-ways"), false); assert.ok(await again(page).evaluate(node => node === document.activeElement)); assert.match(await words(page), /every side/, "Esc closes the list and nothing else");

  // Shorter: her model gets the question, her own answer and what should be different, with no tools and nothing to think over.
  await pick(page, "shorter", "Here is a shorter version:\n\nAir turns blue light aside more than red, so blue comes from all over the sky.\n\nLet me know if you would like more!");
  const asked = heard.at(-1); assert.deepEqual(asked.messages.slice(-3).map(m => m.role), ["user", "assistant", "user"]); assert.equal(asked.messages.at(-2).content, LONG); assert.match(asked.messages.at(-1).content, /clearly shorter/); assert.equal(asked.reasoning, "off"); assert.ok(!asked.tools);
  assert.equal(await words(page), "Air turns blue light aside more than red, so blue comes from all over the sky."); assert.equal(await place(page), "2 of 2"); assert.equal(await page.locator("#messages .message").count(), 2, "one question, one answer"); await shot("shorter");
  // Back and forth, with the keyboard still on an arrow.
  await last(page).locator("[data-turn=back]").click(); assert.match(await words(page), /every side/); assert.equal(await place(page), "1 of 2"); assert.equal(await page.evaluate(() => document.activeElement.dataset.turn), "next"); await shot("first");
  assert.equal(await last(page).locator("[data-turn=back]").isDisabled(), true);
  await page.keyboard.press("Enter"); assert.equal(await place(page), "2 of 2"); assert.equal(await page.evaluate(() => document.activeElement.dataset.turn), "back");

  // A new one comes last, and a hard question gets more thought.
  await pick(page, "think", "The air scatters short waves, which look blue, ten times as much."); assert.equal(heard.at(-1).reasoning, "high"); assert.deepEqual(heard.at(-1).messages.map(m => m.role), ["user"]); assert.equal(await place(page), "3 of 3");
  // Said in words. No message comes of it.
  const say = async text => { await page.fill("#prompt", text); await page.press("#prompt", "Enter"); await page.waitForTimeout(250); };
  await say("go back to the first answer"); assert.equal(await place(page), "1 of 3"); assert.match(await words(page), /every side/); assert.equal(await page.inputValue("#prompt"), ""); assert.equal(await page.locator("#messages .message").count(), 2);
  await say("The second one was better."); assert.equal(await place(page), "2 of 3");

  // What she goes on from is the answer on the screen.
  await ask(page, "and at sunset", "Then the blue is gone."); assert.match(heard.at(-1).messages.at(-2).content, /^Air turns blue light aside/); assert.equal(heard.at(-1).messages.length, 3);
  // A failure or Stop leaves what was there.
  await page.waitForTimeout(300); const steady = await words(page); said.push("fail"); await again(page).click(); if (await page.isVisible("#again-ways")) await page.click("#again-ways [data-way=again]"); await page.waitForTimeout(600); assert.equal(await words(page), steady); assert.equal(await page.locator(".message-takes").count(), 1);
  wait = 1500; said.push("Too late."); await page.waitForTimeout(200); await again(page).click(); if (await page.isVisible("#again-ways")) await page.click("#again-ways [data-way=again]"); await page.waitForTimeout(400); await page.keyboard.press("Escape"); await page.waitForTimeout(1500); wait = 0; assert.equal(await words(page), steady);

  // Kept with the chat, each with its own words.
  await page.reload(); await page.waitForTimeout(1200); await page.locator(".thread:not([hidden])").first().click(); await page.waitForTimeout(400);
  const first = page.locator("#messages .message").nth(1); assert.equal(await first.locator(".message-takes > span").textContent(), "2 of 3"); await first.hover(); await first.locator("[data-turn=next]").click(); assert.match(await first.innerText(), /ten times as much/); await shot("kept");
  assert.deepEqual(await tooWide(page, "#messages *"), []); assert.deepEqual(errors, []); await page.close();

  const phone = await app.open({ ...PHONE, reducedMotion: "reduce" }, {}); await ask(phone.page, "how does air scatter blue light", LONG);
  await again(phone.page).tap(); assert.deepEqual(await phone.page.$$eval("#again-ways:popover-open strong", all => all.map(node => node.textContent)), ["Ask again", "Shorter", "More detail", "Simpler words"], "a phone would think for minutes"); await phone.shot("phone-ways"); await phone.page.tap("#again-ways [data-way=again]"); await phone.page.waitForTimeout(700);
  assert.equal(await place(phone.page), "2 of 2"); await phone.shot("phone"); assert.deepEqual(await tooWide(phone.page, "#messages *"), []); const arrow = await last(phone.page).locator("[data-turn=back]").boundingBox(); assert.ok(arrow.width >= 44 && arrow.height >= 44, "a finger can press the arrow"); assert.deepEqual(phone.errors, []);
  console.log("Another answer: asked for in words, kept with the first, and turned to with a press");
} finally { await app.close(); }
