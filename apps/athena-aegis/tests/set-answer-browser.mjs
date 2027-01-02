// SET-CARD-1: what she sets stands on a card, on a PC, a phone and a small one, and says the same words.
// Usage: NODE_PATH=$(npm root -g) [ONLY=desktop,phone,small,strong] node tests/set-answer-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/set-answer"), only = process.env.ONLY?.split(",");
await Promise.all([["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE]].filter(([label]) => !only || only.includes(label)).map(async ([label, options]) => {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce", timezoneId: "America/Chicago" }, { storage: { "athena.sounds.v1": "off" } });
  if (label === "strong") await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  let asked = 0;
  for (const [words, want, most, thing] of [
    ["set a timer for 9 minutes for the pasta", /^Your pasta timer is set: 9 minutes, until \d+:\d\d [ap]m\./, "9 minutes", /pasta|plate/], ["set a timer for 45 minutes", /^Your timer is set: 45 minutes, until/, "45 minutes", /timer/],
    ["remind me tomorrow at 9 am to call the dentist", /^I will remind you tomorrow at 9:00 am: call the dentist\./, "tomorrow at 9:00 am", /tooth/], ["remind me tomorrow at 5:30 pm to tell Sam the news", /^I will remind you tomorrow at 5:30 pm: tell Sam/, "tomorrow at 5:30 pm", /^clock$/],
    ["remind me every day at 8 am to take my pills", /^Every day at 8/, /^Every day at 8/, /medicine/], ["put lunch with Ann on my calendar tomorrow at noon for an hour", /^It is on your calendar: Lunch with Ann, tomorrow from 12 pm to 1 pm\./i, /lunch with ann/i, /plate/], ["start a stopwatch", /^Go\. The stopwatch is running\.$/, "Go", /watch/], ["lap", /^Lap 1: \d+ seconds?\.$/, /second/, /watch/], ["stop the stopwatch", /^Stopped at \d+ seconds?\./, /second/, /watch/],
  ]) {
    const before = await page.evaluate(() => document.querySelectorAll("#messages .message").length); await say(words); await page.waitForFunction(n => document.querySelectorAll("#messages .message").length > n + 1, before); await page.waitForTimeout(300);
    const got = await page.evaluate(() => { const node = [...document.querySelectorAll("#messages .message .message-content")].at(-1), card = node.querySelector(".set-card"), from = card?.querySelector(".set-dial") ?? card; return { text: node.textContent.trim(), most: card?.querySelector(".figure-most").textContent ?? "", thing: card?.querySelector(".exact-clock") ? "clock" : from ? getComputedStyle(from).getPropertyValue("--thing") : "" }; });
    assert.match(got.text, want, `${label}: ${words}`); if (most instanceof RegExp) assert.match(got.most, most, `${label}: ${words}`); else assert.equal(got.most, most, `${label}: ${words}`); assert.match(got.thing, thing, `${label}: ${words}: what stands beside it`);
    if (++asked % 2 === 0) await shot(`${label}-${asked}`);
  }
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll(".set-card")].flatMap(card => { const edge = card.getBoundingClientRect(); return [...card.children].filter(part => !part.classList.contains("money-mark")).map(part => [part.textContent, part.getBoundingClientRect()]).filter(([, box]) => box.right > edge.right + 1 || box.bottom > edge.bottom + 1 || box.top < edge.top - 1).map(([words]) => words); })), [], `${label}: everything lies on its card`);
  assert.deepEqual(await tooWide(page, ".message-content,.set-card,.set-card>*:not(.money-mark)"), [], `${label}: nothing is wider than the page`);
  assert.deepEqual(errors, []); await context.close();
}));
await app.close(); console.log("SET-CARD-1 proof passed");
