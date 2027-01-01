// SEEN-AT-ONCE-1 browser proof: on a phone four times slower than this machine, what was typed stands in the chat in
// the next picture, once, and the real message takes its place. Enter twice sends once, and what is typed meanwhile stays.
// Usage: NODE_PATH=$(npm root -g) node tests/seen-at-once-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "seen-at-once-captures", { answer: () => "Owls hunt at night." });
const { page, errors } = await app.open({ ...PHONE, reducedMotion: "reduce" }, {}); await page.waitForTimeout(6000);
await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 4 });
/** Presses Enter and follows the last words of the owner picture by picture. */
const send = (text, { twice = false, more = "" } = {}) => page.evaluate(async ({ text, twice, more }) => {
  const box = document.querySelector("#prompt"), form = document.querySelector("#composer"), enter = () => box.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  box.value = text; box.dispatchEvent(new Event("input", { bubbles: true })); await new Promise(go => setTimeout(go, 600));
  const began = performance.now(), seen = { taken: 0, first: 0, real: 0, most: 0 }; enter(); if (twice) enter(); if (more) box.value += more;
  while (performance.now() - began < 2500) {
    const mine = [...document.querySelectorAll("#messages :is(.message-user,.sent-soon)")].filter(node => node.textContent.includes(text)), now = Math.round(performance.now() - began);
    seen.most = Math.max(seen.most, mine.length); if (form.dataset.sent) seen.taken ||= now || 1; if (mine.some(node => node.ariaHidden === "true")) seen.first ||= now || 1; if (mine.some(node => node.ariaHidden !== "true")) seen.real ||= now || 1;
    await new Promise(go => requestAnimationFrame(go));
  }
  return { ...seen, sent: form.dataset.sent ?? "", left: box.value, after: document.querySelectorAll(".sent-soon").length };
}, { text, twice, more });

const home = await send("Tell me something about owls");
assert.ok(home.taken && home.taken < 150, `on the home screen the words are taken at once, not after ${home.taken} ms`); assert.ok(home.real);
const chat = await send("Why do cats purr so much");
assert.ok(chat.first && chat.first < 150, `in the chat they stand there at once, not after ${chat.first} ms`); assert.ok(chat.real >= chat.first);
for (const each of [home, chat]) { assert.equal(each.most, 1); assert.equal(each.sent, ""); assert.equal(each.left, ""); assert.equal(each.after, 0); }
const twice = await send("What is 15% of 80", { twice: true }); assert.equal(twice.most, 1); assert.ok(twice.real);
const more = await send("How big is an elephant", { more: " and" }); assert.equal(more.left.trim(), "and"); assert.ok(more.real);
assert.deepEqual(errors, []); await app.close();
console.log(`slow phone: taken after ${home.taken} ms on the home screen, in the chat after ${chat.first} ms; read after ${home.real} and ${chat.real} ms`);
