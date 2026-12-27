// ORB-SEAT-1 browser proof: on a phone and in a narrow window the orb flies from
// the middle of the screen into the Ask bar when a chat begins, right across the
// words. There it is pale, and it has its own light back in its seat.
// Usage: NODE_PATH=$(npm root -g) node tests/orb-seat-browser.mjs [folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";

const ANSWER = "## Fluffy pancakes\n\nServes 4\n\n**Ingredients**\n- 2 cups all-purpose flour\n- 2 tbsp sugar\n- 1 tbsp baking powder\n- 1/2 tsp salt\n- 1 3/4 cups milk\n- 2 large eggs\n\n**Instructions**\n1. Whisk the flour, sugar, baking powder and salt in a large bowl.\n2. Beat the milk and eggs until smooth.\n3. Pour the wet mix into the dry mix and stir until just combined.";
const { open, close, out } = await launch(process.argv[2] ?? "/tmp/orb-seat", { answer: () => ANSWER });
// The app's own clock can be held still, so that a picture shows the orb on its way.
const init = () => {
  const real = globalThis.requestAnimationFrame.bind(globalThis), rig = globalThis.rig = { held: false, waiting: [], real };
  globalThis.requestAnimationFrame = work => real(now => { if (rig.held) rig.waiting.push(work); else work(now); });
  rig.go = () => { rig.held = false; rig.halt = null; for (const work of rig.waiting.splice(0)) globalThis.requestAnimationFrame(work); };
};
/** The orb in every picture until it sits: how high over the Ask bar its lit disc reaches, as a share of itself, and its light. Holds the app at `halt`. */
const watch = (page, halt) => page.evaluate(halt => { const rig = globalThis.rig; rig.seen = []; rig.moved = 0; rig.halt = halt;
  const look = () => {
    const box = document.querySelector("#oly-core").getBoundingClientRect(), across = box.height * .62, top = box.top + box.height * .19, bar = document.querySelector(".oly-console").getBoundingClientRect().top;
    if (document.querySelector("#olympus").dataset.view === "chat") rig.seen.push({ over: Math.max(0, Math.min(1, (bar - top) / across)), light: +getComputedStyle(document.querySelector("#oly-core")).opacity, words: document.querySelector("#messages").innerText.length });
    const at = rig.seen.at(-1); if (at) at.since = rig.moved = (rig.moved ?? 0) + (rig.held ? 0 : Math.min(50, performance.now() - (rig.last ?? performance.now()))); rig.last = performance.now(); if (rig.halt && at?.over > .5 && at.words > 200 && at.since > 250) rig.held = true;
    if (!rig.done) rig.real(look); };
  rig.done = false; rig.real(look); }, halt);
try {
  for (const [name, options] of [["phone", PHONE], ["narrow", { viewport: { width: 960, height: 1000 } }]]) {
    const { page, context, errors, say, shot } = await open(options, { init });
    await page.waitForFunction(() => getComputedStyle(document.querySelector("#oly-core canvas")).opacity === "1");
    await watch(page, true); await say("recipe for fluffy pancakes");
    await page.waitForFunction(() => globalThis.rig.held, null, { polling: 50 }); await shot(`${name}-on-its-way`);
    await page.evaluate(() => globalThis.rig.go());
    await page.waitForFunction(() => document.querySelector("#olympus").dataset.orb === "seat" && globalThis.rig.seen.at(-1).over === 0 && globalThis.rig.seen.at(-1).light === 1);
    await page.waitForTimeout(400); await shot(`${name}-seated`);
    const seen = await page.evaluate(() => { globalThis.rig.done = true; return globalThis.rig.seen; });
    if (process.env.SHOW) console.log(seen.slice(0, 60).map(({ over, light }) => `${over.toFixed(2)}/${light.toFixed(2)}`).join(" "));
    // It has a quarter of a second to give up its light; from then on her words can be read through it.
    const crossing = seen.filter(each => each.words > 200 && each.over > .5 && each.since > 250);
    assert.ok(crossing.length, "the orb crossed the words of her answer");
    for (const { over, light } of crossing) assert.ok(light < .5, `${Math.round(over * 100)}% of the orb lay on the words with ${light} of its light`);
    assert.deepEqual(errors, []); await context.close(); console.log(`${name}: ok`);
  }
} finally { await close(); }
console.log(`Pictures in ${out}`);
