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
  // The line that comes when she is awake can be longer than the one before it. It has its room already.
  const chat = { id: "t1", title: "Planning the long weekend in the mountains with the kids and the dog", messages: [{ role: "user", content: "plan the weekend", mode: "athena", ts: new Date(Date.now() - 9e6).toISOString() }, { role: "assistant", content: "Here is a plan.", mode: "athena", ts: new Date(Date.now() - 9e6).toISOString() }] };
  for (const lang of ["en", "de"]) {
    const { page, errors, shot, context } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { init, storage: { "athena.keepConversations": "on", "athena.language.v1": lang, "athena.conversations.v1": JSON.stringify({ v: 1, savedAt: new Date().toISOString(), threads: [chat] }) } });
    const under = () => page.evaluate(() => [...document.querySelectorAll("#oly-core, #athena-greeting-line, #athena-greeting-detail, .oly-under button")].filter(node => node.checkVisibility()).map(node => Math.round(node.getBoundingClientRect().top)));
    await page.waitForFunction(() => document.querySelector("#athena-greeting-detail").textContent.length > 10); await page.waitForTimeout(900); const words = await page.textContent("#athena-greeting-detail"), before = await under(); assert.ok(before.length >= 4); await shot(`long-${lang}-waking`);
    await page.evaluate(() => { globalThis.brain = { state: "ready", description: "" }; }); await page.waitForFunction(words => document.querySelector("#athena-greeting-detail").textContent !== words, words); await page.waitForTimeout(900); await shot(`long-${lang}`);
    assert.match(await page.textContent("#athena-greeting-detail"), /Planning the long weekend/); assert.deepEqual(await under(), before, `${lang}: something moved`); assert.deepEqual(errors, []); await context.close();
  }
  // Before the app's own code runs there is a clean page: no picture, no state nobody has checked.
  const bare = await (await app.open({ viewport: { width: 1396, height: 889 } })).context.newPage(); await bare.route("**/app.js*", route => route.abort());
  await bare.goto("http://localhost/"); await bare.waitForTimeout(300); await bare.screenshot({ path: `${app.out}/bare.png` });
  assert.deepEqual(await bare.evaluate(() => [document.querySelector("#hero-portrait").checkVisibility(), document.querySelector("#oly-presence").textContent]), [false, ""]); await bare.context().close();
  // Then the orb comes up softly, and the stars do not all twinkle in one beat.
  const alive = await app.open({ viewport: { width: 1396, height: 889 } }); await alive.page.waitForFunction(() => getComputedStyle(document.querySelector("#oly-core canvas")).opacity === "1");
  assert.ok(await alive.page.evaluate(() => new Set([...document.querySelectorAll(".oly-star")].map(star => getComputedStyle(star, "::before").animationDelay)).size) >= 3); await alive.context.close();

  // A question asked while she wakes waits, and is answered.
  const { page, errors } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { init });
  await page.waitForFunction(() => /I am still waking up/.test(document.body.innerText)); await page.fill("#prompt", "what should i cook tonight"); await page.press("#prompt", "Enter");
  await page.waitForFunction(() => /goes out as soon as she is awake/.test(document.body.innerText)); await page.evaluate(() => { globalThis.brain = { state: "ready", description: "" }; });
  await page.waitForFunction(() => document.querySelectorAll("#messages .message").length === 2 && /Soup/.test(document.querySelector("#messages").textContent)); assert.deepEqual(errors, []);
  console.log("She says once that she is waking up, takes a question already, and nothing jumps when she is awake.");
} finally { await app.close(); }
