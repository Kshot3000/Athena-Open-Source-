// STILL-START-1 browser proof: while her brain loads the home screen says so
// once, takes a question already, and when she is awake nothing has moved.
// Usage: NODE_PATH=$(npm root -g) node tests/still-start-browser.mjs [folder]
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/still-start", { answer: () => "Soup." });
const init = () => {
  const core = globalThis.__TAURI__.core, invoke = core.invoke; globalThis.brain = { state: "starting", description: "Loading her into memory" };
  core.invoke = async (command, args) => command === "qwen_status" || command === "start_qwen" ? { ...await invoke("qwen_status", {}), ...globalThis.brain } : invoke(command, args);
};
/** Where everything on the home screen stands. */
const places = page => page.evaluate(() => [...document.querySelectorAll("#oly-core, .oly-orb, #prompt")].filter(node => node.checkVisibility()).map(node => { const box = node.getBoundingClientRect(); return [node.getAttribute("aria-label") ?? node.id, Math.round(box.x), Math.round(box.y), Math.round(box.width), Math.round(box.height)]; }));
const said = page => page.evaluate(() => [...document.querySelectorAll("p,span,strong")].filter(node => node.checkVisibility() && !node.closest(".sr-only") && /waking up|is loading/i.test([...node.childNodes].filter(each => each.nodeType === 3).map(each => each.nodeValue).join(""))).map(node => node.textContent.trim()));
try {
  for (const [name, viewport] of [["pc", { width: 1396, height: 889 }], ["large", { width: 2560, height: 1369 }]]) {
    const { page, errors, shot, context } = await app.open({ viewport, reducedMotion: "reduce" }, { init });
    await page.waitForFunction(() => /I am still waking up/.test(document.body.innerText)); await page.waitForTimeout(900);
    const before = await places(page); assert.ok(before.length > 15); await shot(`${name}-waking`);
    assert.deepEqual(await said(page), ["I am still waking up. You can ask already.", "Waking up"], "her greeting, and the state under her");
    await page.evaluate(() => { globalThis.brain = { state: "ready", description: "" }; }); await page.waitForFunction(() => /Standing by/.test(document.body.innerText)); await page.waitForTimeout(900);
    assert.deepEqual(await places(page), before, `${name}: something moved`);
    assert.deepEqual(errors, []); await context.close();
  }
  // A question asked while she wakes waits, and is answered.
  const { page, errors } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { init });
  await page.waitForFunction(() => /I am still waking up/.test(document.body.innerText)); await page.fill("#prompt", "what should i cook tonight"); await page.press("#prompt", "Enter");
  await page.waitForFunction(() => /goes out as soon as she is awake/.test(document.body.innerText)); await page.evaluate(() => { globalThis.brain = { state: "ready", description: "" }; });
  await page.waitForFunction(() => document.querySelectorAll("#messages .message").length === 2 && /Soup/.test(document.querySelector("#messages").textContent)); assert.deepEqual(errors, []);
  console.log("She says once that she is waking up, takes a question already, and nothing jumps when she is awake.");
} finally { await app.close(); }
