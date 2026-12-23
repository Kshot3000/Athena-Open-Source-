// BASE-BACK-1 browser proof: the graphics chip can drop her drawings at any
// time (a big brain takes its memory, a driver restarts). Then the orb, the
// sky and Athena show their still form at once, and come back by themselves.
// Usage: NODE_PATH=$(npm root -g) node tests/graphics-back-browser.mjs [folder]
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/graphics-back");
const LAYERS = ["#oly-core canvas", "#oly-night", "#oly-statue"];
/** A driver that builds shaders aside and says when it is done, as on Windows; `slowDriver` keeps it busy. */
const init = () => {
  const chip = WebGL2RenderingContext.prototype, extension = chip.getExtension, asked = chip.getProgramParameter, DONE = 0x91B1;
  chip.getExtension = function (name) { return name === "KHR_parallel_shader_compile" ? { COMPLETION_STATUS_KHR: DONE } : extension.call(this, name); };
  chip.getProgramParameter = function (program, what) { return what === DONE ? !globalThis.slowDriver : asked.call(this, program, what); };
};
/** What can be seen where each of the three is. */
const seen = page => page.evaluate(layers => {
  const shown = node => node.checkVisibility({ opacityProperty: true, visibilityProperty: true }), root = document.querySelector("#olympus"), core = document.querySelector("#oly-core");
  return { orb: shown(document.querySelector(layers[0])) ? "alive" : core.dataset.still === "true" && shown(core) && getComputedStyle(core).backgroundImage !== "none" ? "still" : "gone",
    sky: shown(document.querySelector(layers[1])) ? "alive" : getComputedStyle(root, "::before").visibility === "visible" && Number(getComputedStyle(root, "::before").opacity) > .9 ? "still" : "gone",
    her: shown(document.querySelector(layers[2])) ? "alive" : shown(document.querySelector("#hero img")) ? "still" : "gone" };
}, LAYERS);
try {
  for (const [name, viewport] of [["pc", { width: 1396, height: 889 }]]) {
    const { page, errors, shot, context } = await app.open({ viewport }, { init });
    await page.waitForFunction(() => getComputedStyle(document.querySelector("#oly-core canvas")).opacity === "1" && !document.querySelector("#oly-statue").hidden && document.querySelector("#olympus").dataset.night === "alive");
    await page.waitForTimeout(1500); await shot(`${name}-before`);
    assert.deepEqual(await seen(page), { orb: "alive", sky: "alive", her: "alive" });
    await page.evaluate(layers => { globalThis.ways = layers.map(layer => document.querySelector(layer).getContext("webgl2").getExtension("WEBGL_lose_context")); for (const way of globalThis.ways) way.loseContext(); }, LAYERS);
    await page.waitForTimeout(1500); await shot(`${name}-dropped`);
    assert.deepEqual(await seen(page), { orb: "still", sky: "still", her: "still" }, "each shows its still form while the chip is away");
    await page.evaluate(() => { globalThis.slowDriver = true; for (const way of globalThis.ways) way.restoreContext(); });
    // A Windows driver can take a second over the shaders. The still forms stay until the drawings are there.
    await page.waitForTimeout(700); await shot(`${name}-coming-back`);
    assert.deepEqual(await seen(page), { orb: "still", sky: "still", her: "still" }, "no empty moment on the way back");
    await page.evaluate(() => { globalThis.slowDriver = false; });
    await page.waitForFunction(() => !document.querySelector("#oly-statue").hidden && document.querySelector("#olympus").dataset.night === "alive" && document.querySelector("#oly-core").dataset.still === "false");
    await page.waitForTimeout(2500); await shot(`${name}-back`);
    assert.deepEqual(await seen(page), { orb: "alive", sky: "alive", her: "alive" }, "and all three come back");
    assert.deepEqual(errors, []); await context.close();
  }
  console.log("The orb, the sky and Athena keep a still form while the graphics chip is away, and come back by themselves.");
} finally { await app.close(); }
