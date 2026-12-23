// SOUND-AMOUNTS-1 browser proof: a recipe never shows salt or pepper by the cup, not while she
// writes it and not when it is done, and the kitchen cooks from the sound one.
// Usage: NODE_PATH=$(npm root -g) node tests/sound-amounts-browser.mjs [folder]
// A stand-in writes the lasagna her real model wrote on a test PC.
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const LASAGNA = "# Classic Lasagna\nServes: 8\n\n**Ingredients**\n- 1 lb ground beef\n- 12 lasagna noodles\n- 1 cup mozzarella cheese\n- 1/2 cup butter\n- 1/2 cup milk\n- 1/2 cup salt\n- 1/2 cup pepper\n- 1/2 cup salted butter\n\n**Instructions**\n1. Brown the ground beef in a large pot over medium heat for 8 minutes.\n2. Stir in 1/2 cup milk, 1/2 cup butter, 1/2 cup salt, 1/2 cup pepper and the salted butter.\n3. Layer the noodles, the beef and the mozzarella cheese in a baking dish.\n4. Bake at 375°F for 45 minutes.";
const app = await launch(process.argv[2] ?? "/tmp/sound-amounts");
const init = () => {
  const core = globalThis.__TAURI__.core, invoke = core.invoke, rig = globalThis.rig = { replies: [], asked: [], seen: [] };
  const wait = ms => new Promise(done => setTimeout(done, ms));
  core.invoke = async (command, args) => {
    if (command !== "qwen_chat_stream") return invoke(command, args);
    const reply = rig.replies.shift(); rig.asked.push(JSON.parse(JSON.stringify(args.request)));
    // A few letters at a time, so an amount stands there before its ingredient does.
    for (let at = 0; at < reply.content.length; at += 5) { await wait(6); args.onEvent.onmessage({ kind: "delta", text: reply.content.slice(at, at + 5) }); }
    return { stats: { output_tokens: 300, tokens_per_second: 60, prompt_tokens: 300, cached_tokens: 0, prompt_per_second: 900, context_tokens: 16384 }, ...reply };
  };
  const look = () => { const text = document.querySelector("#chat-progress-content")?.innerText ?? ""; if (text && text !== rig.seen.at(-1)) rig.seen.push(text); requestAnimationFrame(look); };
  addEventListener("DOMContentLoaded", look);
};
try {
  const { page, errors, shot, say, context } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { init, status: { context_tokens: 16384 } });
  const done = () => page.waitForFunction(() => !document.querySelector(".message-pending") && document.querySelector("#messages .message:last-child .message-actions"));
  const answer = () => page.evaluate(() => [...document.querySelectorAll("#messages .message:not(.message-user)")].at(-1).querySelector(".message-content").innerText);
  await page.evaluate(replies => { rig.replies = replies; }, [{ content: LASAGNA }]);
  await say("recipe for lasagna"); await done(); await shot("1-recipe");
  const rig = await page.evaluate(() => rig), told = await answer();
  assert.match(rig.asked[0].messages.at(-1).content, /^recipe for lasagna\n\nWrite one full recipe for a home kitchen/, "it was asked for as a recipe");
  // Done: salt and pepper to taste in the list and in the step, everything else as she wrote it.
  assert.match(told, /^Salt to taste$/m); assert.match(told, /^Pepper to taste$/m);
  assert.match(told, /Stir in 1\/2 cup milk, 1\/2 cup butter, salt to taste, pepper to taste and the salted butter\./);
  assert.match(told, /^1\/2 cup salted butter$/m, "salted butter by the cup is right and stays");
  assert.doesNotMatch(told, /cup (?:salt|pepper)\b(?!ed)/);
  // While she wrote: no line that was finished ever said so, on any picture of the answer.
  assert.ok(rig.seen.length > 20, `it came as she wrote it (${rig.seen.length} pictures)`);
  const wrong = rig.seen.filter(text => /cup (?:salt|pepper)[,\n ](?!$)/.test(text.replace(/cup salted/g, "cup s-butter")));
  assert.equal(wrong.length, 0, `no finished line showed salt or pepper by the cup: ${wrong[0]?.slice(-120)}`);
  assert.ok(rig.seen.some(text => /Salt to taste/.test(text) && !/Instructions/.test(text)), "the list was sound while she was still writing it");
  // The kitchen cooks from the sound recipe.
  await say("cook it with me"); await page.waitForSelector("dialog[open] .cook-needs, #cook[open]", { timeout: 15000 });
  const kitchen = await page.evaluate(() => document.querySelector("#cook")?.innerText ?? document.querySelector("dialog[open]").innerText);
  assert.match(kitchen, /Salt to taste/); assert.doesNotMatch(kitchen, /cup (?:salt|pepper)\b(?!ed)/); await shot("2-kitchen");
  assert.deepEqual(errors, []);
  await context.close();
  console.log(`A lasagna with salt and pepper by the cup came out with both "to taste": in the answer, in ${rig.seen.length} pictures of it while she wrote, and in the kitchen.`);
} finally { await app.close(); }
