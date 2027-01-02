// LAB-TALK-1 browser proof: whole talks beside the molecules, the physics playground, the real places and the coding blocks.
// Usage: NODE_PATH=$(npm root -g) node tests/lab-talk-browser.mjs [folder]   (ONLY=pc or ONLY=phone)
// The 3D drawing is off here, so this proves the talk and the buttons. The drawings have proofs of their own.
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const asked = [], app = await launch(process.argv[2] ?? "/tmp/lab-talk", { answer: prompt => { asked.push(String(prompt)); return "In small amounts it is fine."; }, args: ["--disable-3d-apis"] });
async function talk(size, options) {
  const { page, shot, errors } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, {});
  const say = async (text, answer) => {
    const before = await page.$$eval("#messages .message", all => all.length);
    await page.evaluate(text => { const field = document.getElementById("prompt"); field.value = text; field.dispatchEvent(new Event("input", { bubbles: true })); field.form.requestSubmit(); }, text);
    await page.waitForFunction(([n, source]) => { const all = [...document.querySelectorAll("#messages .message")]; return all.length > n + 1 && new RegExp(source, "is").test(all.at(-1).innerText); }, [before, answer.source], { timeout: 15000 }).catch(async () => assert.fail(`${size}: ${text}: ${await page.evaluate(() => [...document.querySelectorAll("#messages .message")].at(-1)?.innerText)}`));
  };
  await say("show me caffeine", /C8H10N4O2/); await say("is it bad for you", /small amounts/); await say("what about aspirin", /C9H8O4/); await say("which atoms are in it", /21 atoms/); await say("whats the white ones", /hydrogen/); await shot(`${size}-molecule`);
  await say("open the physics playground", /temple/); await say("knock down the tower", /tower/); await say("do it again", /There it goes/); await say("make it slow motion", /Slow motion/); assert.equal(await page.locator("#physics [data-physics=slow]").getAttribute("aria-pressed"), "true", `${size}: the button is pressed`);
  await say("what falls faster a bowling ball or a feather", /8\.7 seconds/); await say("which one wins on the moon", /Neither/); await shot(`${size}-physics`);
  if (size === "phone") await say("take me for a walk", /only in Athena for the PC/); else { await say("take me for a walk", /nursery/); await say("what is this place", /which town/); await say("can you show me the beach", /no beach/); await shot("pc-place"); }
  await say("my son wants to learn to code", /coding blocks/); await say("hes 7 is that ok", /works well/); await say("give me a hint", /One block is one step/); await say("next one", /Puzzle 2/); await say("how many has he done", /None is solved/); await shot(`${size}-coding`);
  assert.deepEqual(errors.filter(one => !/WebGL|context/i.test(one)), [], `${size}: no errors`); await page.context().close();
}
try { for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]]) if (!process.env.ONLY || process.env.ONLY === size) await talk(size, options); assert.ok(asked.length && asked.every(one => /bad for you/.test(one)), `her brain was asked one thing alone: ${asked}`); } finally { await app.close(); }
console.log("lab-talk proof passed"); process.exit(0);
