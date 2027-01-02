// WRITTEN-1 browser proof: a letter on paper with its blanks marked, a poem on its page, a quote above the one who said it; every word as she wrote it.
// Usage: NODE_PATH=$(npm root -g) [ONLY=pc,phone,small,strong] node tests/written-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const ASKS = [["something for my neighbor please, about last saturday", "Here is a draft:\n\nSubject: Dinner on Saturday\n\nDear Maria,\n\nThank you for the lovely dinner. The [dish] was the best I have had in years.\n\n- I still owe you a bowl\n- And the recipe for the bread\n\nWarm regards,\n[your name]\n\nShould it be shorter?", "written-letter", 2],
  ["a few lines on a lighthouse for my friend", "**The Lighthouse**\n\nThe lamp goes round, the sea lies dark,\nA gull asleep upon the stone,\nAnd every night the same small spark\nTells someone they are not alone.\n\nThe keeper left. The light stayed on.\nThe boats still know the way it drew.", "written-poem", 0],
  ["something wise for my office door", "> The only way to do great work is to love what you do.\n\n— Steve Jobs\n\nHe said it at Stanford in 2005.", "written-quote", 0],
  ["how would my cousin make tea", "Boil the water first.\n\nThen wait a minute and pour slowly.", "", 0]];
let next = ""; const app = await launch(process.argv[2] ?? "/tmp/written", { answer: () => next }), only = process.env.ONLY?.split(",");
try {
  for (const [label, options] of [["pc", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE]].filter(([label]) => !only || only.includes(label))) {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off", "athena.tour": "done" } });
    if (label === "strong") await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
    for (const [at, [words, answer, name, gaps]] of ASKS.entries()) {
      next = answer; const last = answer.split(/\s/).at(-1); await say(words); await page.waitForFunction(last => [...document.querySelectorAll("#messages .message-content")].at(-1)?.textContent.includes(last) && document.querySelector("#olympus").dataset.state !== "thinking", last); await page.waitForTimeout(400);
      const got = await page.evaluate(() => { const node = [...document.querySelectorAll("#messages .message .message-content")].at(-1), sheet = node.querySelector(".written"), shown = sheet && getComputedStyle(sheet), text = sheet?.querySelector("p,blockquote"); return { name: sheet?.classList[1] ?? "", gaps: node.querySelectorAll(".written-gap").length, text: node.textContent, ink: text && getComputedStyle(text).color, background: shown?.backgroundColor }; });
      assert.equal(got.name, name, `${label}: ${words}`); assert.equal(got.gaps, gaps); if (label === "strong" && name) assert.equal(got.background, "rgb(6, 16, 29)");
      for (const line of answer.split("\n").filter(Boolean).map(line => line.replace(/\*\*/g, "").replace(/^(?:- |> )/, "").trim())) assert.ok(got.text.includes(line), `${label}: "${line}" as she wrote it`);
      await shot(`${label}-${at + 1}`);
    }
    assert.deepEqual(await tooWide(page, ".written,.message-content"), []); assert.deepEqual(errors, []); await context.close(); console.log(`${label}: passes`);
  }
} finally { await app.close(); }
