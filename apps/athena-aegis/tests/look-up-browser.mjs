// LOOK-UP-1 browser proof: "look up" makes her search, in the real app.
// The stand-in for her model never asks for a search by itself, as her small
// model did on a real PC. The native side and the search page are stand-ins.
// Usage: NODE_PATH=$(npm root -g) node tests/look-up-browser.mjs [folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";

const PAGE = `<div class="result"><a class="result__a" href="https://space.example/apollo-11">Apollo 11 landed on the Moon</a><a class="result__snippet">The lunar module Eagle landed on 20 July 1969.</a></div>
<div class="result"><a class="result__a" href="https://lights.example/tallest">The tallest lighthouse</a><a class="result__snippet">Jeddah Light in Saudi Arabia stands about 133 metres tall.</a></div>`;
const searches = [], requests = [];
const app = await launch(process.argv[2] ?? "/tmp/look-up", {
  // She only ever writes. What she was given is kept, to see whether the search results were in it.
  answer: (last, request) => { requests.push(request.messages); return /Search snippets only/.test(last) ? "It landed on 20 July 1969, says space.example." : "From what I know, it landed in 1969."; },
  native: (command, args) => {
    if (command === "tool_web_fetch") { searches.push(new URL(args.url).searchParams.get("q")); return { text: PAGE, summary: "", target: args.url }; }
    if (command === "search_key_status") return { linked: false, used: null, limit: null };
    if (command === "shared_folders" || command === "writable_folders") return [];
    throw new Error("not here");
  } });
const web = how => ({ "athena.tool.permissions.v1": JSON.stringify({ "web-fetch": how }) });
try {
  for (const [name, device] of [["pc", { viewport: { width: 1396, height: 889 } }], ["phone", PHONE]]) {
    searches.length = 0; requests.length = 0;
    let { page, errors, shot, say, context } = await app.open({ ...device, reducedMotion: "reduce" }, { storage: web("allow") });
    const home = await page.evaluate(() => document.querySelector("#olympus")?.outerHTML.length);
    const last = () => page.locator("#messages .message").last();
    const answered = async text => { for (const end = Date.now() + 15_000;;) { if (Date.now() > end) { await shot(`${name}-stuck`); throw new Error(`no answer with "${text}"`); } if (await page.evaluate(text => !document.querySelector("#cancel-chat")?.checkVisibility() && [...document.querySelectorAll("#messages .message")].at(-1)?.textContent.includes(text), text)) return; await page.waitForTimeout(100); } };
    const steps = async () => { await last().locator(".agent-steps summary").click(); return last().locator(".agent-step").evaluateAll(all => all.map(step => [step.querySelector(".agent-step-state").textContent, step.querySelector(".agent-step-note")?.textContent])); };
    assert.ok(home > 0);

    // 1. Asked to look it up: the search runs before she writes a word, and its source stands under the answer.
    await say("look up when Apollo 11 landed"); await answered("space.example");
    assert.deepEqual(searches, ["when Apollo 11 landed"]);
    assert.equal(requests.length, 1, "her model was asked once, after the search");
    assert.match(requests[0].at(-1).content, /Search snippets only[^]*space\.example\/apollo-11/);
    assert.equal((await steps())[0][0], "Done");
    assert.match(await last().locator(".web-source").first().innerText(), /^space\.example/);
    await shot(`${name}-looked-up`);
    assert.ok(await page.evaluate(() => [...document.querySelectorAll(".agent-step-name")].every(step => step.scrollWidth <= step.clientWidth)), `${name}: what she did is named in full`);

    // 2. A record of the world is searched without being asked to.
    await say("what is the tallest lighthouse in the world?"); await answered("space.example");
    for (let tries = 80; searches.length < 2 && tries--;) await page.waitForTimeout(100); await answered("space.example");
    assert.deepEqual(searches.slice(1), ["what is the tallest lighthouse in the world"]);

    // 3. An ordinary question is left to her as before.
    requests.length = 0;
    await say("why do cats purr when they are happy and calm"); await answered("From what I know");
    assert.equal(searches.length, 2); assert.equal(requests.length, 1);

    // 4. "Look it up" about the question before: the words were not typed now, so she asks first.
    await say("look it up");
    await page.waitForSelector("#oly-aegis >> text=Allow once");
    assert.equal(searches.length, 2, "nothing is searched before the owner says yes");
    assert.match(await page.locator("#oly-aegis").innerText(), /Search the web for this\?[^]*why do cats purr when they are happy and calm/);
    await shot(`${name}-asks-first`);
    await page.click("#oly-aegis >> text=Allow once"); await answered("space.example");
    assert.deepEqual(searches.slice(2), ["why do cats purr when they are happy and calm"]);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(wide <= 0, `${name}: ${wide}px too wide`);
    assert.deepEqual(errors, []); await context.close();

    // 5. Web access off: no search, and she is told to say so. The owner reads why no search stands there.
    searches.length = 0; requests.length = 0;
    ({ page, errors, shot, say, context } = await app.open({ ...device, reducedMotion: "reduce" }, { storage: web("deny") }));
    await say("look up when Apollo 11 landed"); await answered("From what I know");
    assert.deepEqual(searches, []);
    assert.match(requests[0].at(-1).content, /^look up when Apollo 11 landed\n\n\(Nothing can be looked up now: web access is turned off in Settings\./);
    assert.deepEqual(await steps(), [["Did not run", "Web access is off in Settings, so nothing was looked up."]]);
    await shot(`${name}-web-off`);
    // What the owner wrote stays as they wrote it.
    assert.equal(await page.locator("#messages").evaluate(node => node.textContent.includes("Nothing can be looked up")), false);
    assert.deepEqual(errors, []); await context.close();
  }
  console.log("Asked to look something up, she searches first and names the source; with web access off she says so.");
} finally { await app.close(); }
