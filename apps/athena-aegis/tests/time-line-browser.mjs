// TIME-LINE-1 browser proof: the years of a story, the days of a trip with points of their own, the hours of a day; a list of other things stays a list.
// Usage: NODE_PATH=$(npm root -g) [ONLY=pc,phone,small,strong] node tests/time-line-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const ASKS = [["tell my class how people got to the moon", "The race to the Moon:\n\n- **1957:** The Soviet Union sends up Sputnik, the first satellite.\n- **1962–1966:** Mercury and Gemini teach NASA to fly, steer and meet in orbit, which everything later depends on.\n- **July 1969:** Apollo 11 lands.\n- **1972:** Apollo 17 is the last visit so far.", ["1957", "1962–1966", "July 1969", "1972"]],
  ["make us a little plan for three lazy days", "A relaxed weekend for two:\n\n- **Day 1**: Arrive, and walk along the river.\n  - Dinner at the market\n  - Early night\n- **Day 2**: Museum, then the park.\n- **Day 3**: Breakfast, then the train home.", ["Day 1", "Day 2", "Day 3"]],
  ["how would a good writer shape the early hours", "1. 7:00 am: Water and a short walk\n2. 7:30 am: Breakfast\n3. 8:15 am to 12:00 pm: Deep work, phone in another room\n4. 12:00 pm: Lunch", ["7:00 am", "7:30 am", "8:15 am to 12:00 pm", "12:00 pm"]],
  ["where should my cousin travel", "- **Lisbon:** Hills and trams.\n- **Porto:** The river.\n- **Faro:** The sea.", []]];
let next = ""; const app = await launch(process.argv[2] ?? "/tmp/time-line", { answer: () => next }), only = process.env.ONLY?.split(",");
try {
  for (const [label, options] of [["pc", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE]].filter(([label]) => !only || only.includes(label))) {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off", "athena.tour": "done" } });
    if (label === "strong") await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
    for (const [at, [words, answer, times]] of ASKS.entries()) {
      next = answer; const last = answer.split(" ").at(-1); await say(words); await page.waitForFunction(last => [...document.querySelectorAll("#messages .message-content")].at(-1)?.textContent.includes(last) && document.querySelector("#olympus").dataset.state !== "thinking", last); await page.waitForTimeout(400);
      const got = await page.evaluate(() => { const node = [...document.querySelectorAll("#messages .message .message-content")].at(-1), box = each => each.getBoundingClientRect(), whens = [...node.querySelectorAll(".time-when")], whats = [...node.querySelectorAll(".time-what")]; return { times: whens.map(each => each.textContent.replace(/:\s*$/, "")), one: new Set(whats.map(each => Math.round(box(each).left))).size, clear: whens.every((each, at) => box(each).right < box(whats[at]).left), text: node.textContent }; });
      assert.deepEqual(got.times, times, `${label}: ${words}`); if (times.length) { assert.equal(got.one, 1, `${label}: the line is straight`); assert.ok(got.clear); }
      for (const line of answer.split("\n").filter(Boolean).map(line => line.replace(/\*\*/g, "").replace(/^\s*(?:-|\d\.) /, "").trim())) assert.ok(got.text.includes(line), `${label}: "${line}" as she wrote it`);
      await shot(`${label}-${at + 1}`);
    }
    assert.deepEqual(await tooWide(page, ".time-line,.time-what,.message-content"), []); assert.deepEqual(errors, []); await context.close(); console.log(`${label}: passes`);
  }
} finally { await app.close(); }
