// STILL-ANSWER-1 browser proof: a question goes to the top, the answer grows
// into the empty room below it, and no line moves while it is read.
// Usage: NODE_PATH=$(npm root -g) node tests/still-answer-browser.mjs [folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";

const steps = many => Array.from({ length: many }, (_, i) => `${i + 1}. **Step ${i + 1}.** Do this part slowly, and check it twice before you go on.`).join("\n");
const app = await launch(process.argv[2] ?? "/tmp/still-answer", { bars: true });
const init = () => {
  const core = globalThis.__TAURI__.core, invoke = core.invoke, rig = globalThis.rig = { replies: [], tops: [], lines: [] }, wait = ms => new Promise(done => setTimeout(done, ms));
  core.invoke = async (command, args) => {
    if (command !== "qwen_chat_stream") return invoke(command, args);
    const text = rig.replies.shift(); await wait(500);
    for (let at = 0; at < text.length; at += 40) { args.onEvent.onmessage({ kind: "delta", text: text.slice(at, at + 40) }); await wait(16); }
    return { content: text };
  };
  // Where the newest question stands, in every frame.
  const look = () => { const asked = [...document.querySelectorAll("#messages .message-user")].at(-1); if (asked) rig.tops.push([asked.querySelector(".message-content").textContent, Math.round(asked.getBoundingClientRect().top)]); 
    // And where the first line of her answer stands, from her first word on.
    const said = [...document.querySelectorAll("#messages .message:not(.message-user)")].at(-1); if (said && (!said.matches(".message-pending") || said.matches(".message-streaming"))) { const box = said.querySelector(".message-content").firstElementChild?.getBoundingClientRect(); if (box) rig.lines.push(`${Math.round(box.left)} ${Math.round(box.top)}`); }
    requestAnimationFrame(look); }; addEventListener("DOMContentLoaded", look);
};
try {
  for (const [name, device] of [["pc", { viewport: { width: 1396, height: 889 } }], ["large", { viewport: { width: 2560, height: 1369 } }], ["phone", PHONE]]) {
    const { page, errors, shot, say, context } = await app.open({ ...device, reducedMotion: "reduce" }, { init });
    const ask = async (question, answer, seen) => {
      await page.evaluate(answer => rig.replies.push(answer), answer); await say(question); if (seen) await seen();
      await page.waitForFunction(() => !document.querySelector(".message-pending") && document.querySelector("#messages .message:last-child .message-actions")); await page.waitForTimeout(250);
      return page.evaluate(question => [...new Set(rig.tops.filter(([words]) => words === question).map(([, top]) => top))], question);
    };
    const view = () => page.evaluate(() => { const box = document.querySelector("#workspace-body"); return { top: Math.round(box.scrollTop), end: box.scrollHeight - box.clientHeight, arrow: !document.querySelector("#jump-latest").hidden, spare: document.querySelector("#messages").style.paddingBottom }; });
    await ask("the first plan", steps(60)); assert.deepEqual(await page.evaluate(() => [...new Set(rig.lines)].length), 1, `${name}: the first line of the first answer moved`); const first = await page.evaluate(() => document.querySelector("#workspace-body").getBoundingClientRect().top);

    // A short answer: the question stands at the top from the first moment, and stays.
    const short = await ask("a short one", "Soup is quick, and it is warm.", async () => { await page.waitForTimeout(300); await shot(`${name}-waiting`); });
    assert.deepEqual(short, [Math.round(first) + 20], `${name}: the question moved`);
    assert.equal((await view()).arrow, false, "empty room is nothing to scroll to"); await shot(`${name}-short`);

    // A long one grows past the window. The reader stays where they are, and the arrow says there is more.
    const long = await ask("a very long one", steps(60)), after = await view();
    assert.deepEqual(long, [Math.round(first) + 20], `${name}: the question moved`); assert.equal(after.arrow, true); assert.equal(after.spare, "", "no room is left over");
    await page.locator("#jump-latest").click(); await page.waitForTimeout(100); assert.equal((await view()).arrow, false);

    // The app's own quick answers need no room: what stood there before stays in view.
    await say("what is 18% of 240"); await page.waitForFunction(() => /43\.2/.test([...document.querySelectorAll("#messages .message-content")].at(-1).textContent)); await page.waitForTimeout(250);
    const quick = await view(); assert.equal(quick.spare, ""); assert.ok(quick.end - quick.top <= 2, "the answer is at the bottom");
    assert.deepEqual(errors, []); await context.close();
  }
  console.log("A question goes to the top at once, and nothing moves while she writes below it.");
} finally { await app.close(); }
