// TYPE-AHEAD-1 and STOP-KEEP-1 browser proof: writing while she answers, and
// what is left after Stop. Usage: node tests/type-ahead-browser.mjs [folder]
// The native layer and the model's words are scripted.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url)), out = resolve(process.argv[2] ?? "/tmp/type-ahead");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
function scriptedNative() {
  const rig = window.rig = { asked: [], opened: [], say: null, end: null, fail: null };
  const commands = {
    qwen_status: () => ({ model: "Qwen3.5-4B", platform: "windows", state: "ready", local_only: true, description: "" }),
    qwen_prepare: () => ({ quick: "off" }), shared_folders: () => [], writable_folders: () => [], pc_model_list: () => [],
    page_open: ({ address }) => { rig.opened.push(address); },
    cancel_generation: () => { rig.fail?.(new Error("Generation cancelled")); },
    // She writes when the test says so.
    qwen_chat_stream: ({ request, onEvent }) => new Promise((done, fail) => {
      rig.asked.push(request.messages);
      rig.say = text => onEvent.onmessage({ kind: "delta", text });
      rig.end = content => done({ model: "Qwen3.5-4B", mode: "athena", content });
      rig.fail = fail; rig.call = url => done({ content: "", tool_call: { id: "c1", name: "web_fetch", arguments: JSON.stringify({ url }) } });
    }),
  };
  window.__TAURI__ = { core: { Channel: class { onmessage = () => {}; }, invoke: async (name, args) => {
    if (!commands[name]) throw new Error(`${name} is not scripted`);
    return commands[name](args);
  } } };
}
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
try {
  const context = await browser.newContext({ userAgent: "Windows", viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" });
  await context.route("**/*", async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path)] ?? TYPES[".html"] }); }
    catch { await route.fulfill({ status: 404, body: "" }); }
  });
  const page = await context.newPage(), errors = [];
  page.setDefaultTimeout(8000); page.on("pageerror", error => errors.push(String(error)));
  await page.addInitScript(scriptedNative);
  await page.goto("http://localhost/");
  await page.waitForFunction(() => document.querySelector("#sidebar-model")?.textContent.includes("Ready"));
  const send = async text => { await page.fill("#prompt", text); await page.press("#prompt", "Enter"); };
  const asks = () => page.evaluate(() => rig.asked.length), waitAsks = n => page.waitForFunction(want => rig.asked.length === want, n);
  const chat = () => page.$$eval("#messages .message:not(.message-pending)", list => list.map(m => [m.classList.contains("message-user") ? "you" : "her", m.querySelector(".message-content").textContent.trim()]));
  const box = () => page.inputValue("#prompt"), hint = () => page.textContent("#composer-hint"), write = text => page.evaluate(words => rig.say(words), text), end = text => page.evaluate(words => rig.end(words), text);
  const free = () => page.waitForFunction(() => document.querySelector("#cancel-chat").hidden);

  // Written while she answers: the words stay hers, then the next message goes out by itself.
  await send("Tell me a story about a dragon"); await waitAsks(1);
  assert.equal(await page.isEnabled("#prompt"), true, "the box stays open");
  await write("Once there was a dragon who ");
  await page.focus("#prompt"); await page.keyboard.type("and what was her name?");
  await page.keyboard.press("Enter");
  assert.match(await hint(), /goes out when she has finished/);
  assert.equal(await page.textContent("#cancel-chat"), "Stop");
  await page.screenshot({ path: join(out, "waiting.png") });
  assert.equal(await asks(), 1, "nothing interrupts her");
  await end("Once there was a dragon who loved tea."); await waitAsks(2);
  assert.equal(await box(), "");
  assert.deepEqual((await page.evaluate(() => rig.asked[1])).map(m => m.content).slice(-3), ["Tell me a story about a dragon", "Once there was a dragon who loved tea.", "and what was her name?"]);
  await end("Her name was Ember."); await free();
  assert.deepEqual((await chat()).map(([who]) => who), ["you", "her", "you", "her"]);

  // Escape keeps the words as a draft and lets her finish.
  await send("Another long one"); await waitAsks(3); await write("Far away ");
  await page.focus("#prompt"); await page.keyboard.type("hold on"); await page.keyboard.press("Enter"); await page.keyboard.press("Escape");
  await end("Far away, the end."); await free();
  assert.equal(await box(), "hold on"); assert.equal(await asks(), 3);

  // "Stop" typed while she writes. What she wrote stays, and Go on carries on.
  await page.fill("#prompt", ""); await send("Tell me about the sea"); await waitAsks(4);
  await write("The sea covers most of the Earth. It is sal"); await page.waitForSelector(".message-streaming");
  await send("stop"); await free();
  assert.deepEqual((await chat()).at(-1), ["her", "The sea covers most of the Earth. It is"]);
  assert.equal(await box(), "", "the question is in the chat, not back in the box");
  assert.match(await page.textContent("#messages .message:last-child"), /Go on.*You stopped her here\./s);
  await page.screenshot({ path: join(out, "stopped.png") });
  await send("keep going"); await waitAsks(5);
  assert.match((await page.evaluate(() => rig.asked[4])).at(-1).content, /broke off in the middle of this:\n.*It is\n/);
  await end("It is salty."); await free();

  // Stopped before she wrote anything: the question comes back, above what was typed.
  await send("What is a quark?"); await waitAsks(6);
  await page.focus("#prompt"); await page.keyboard.type("in one line"); await page.click("#cancel-chat"); await free();
  assert.equal(await box(), "What is a quark?\nin one line");
  // Stopped for something better: only the new words go out.
  await page.fill("#prompt", ""); await send("What is a quakr?"); await waitAsks(7); await send("What is a quark?"); await page.click("#cancel-chat"); await waitAsks(8);
  assert.equal((await page.evaluate(() => rig.asked[7])).at(-1).content, "What is a quark?");
  await end("A tiny building block."); await free();
  assert.ok(!(await chat()).some(([, text]) => text === "What is a quakr?"));

  // TYPE-AHEAD-2: a long story is written part by part (LONG-STORY-1). What is typed meanwhile waits for
  // the whole story, not for its first part, and the box and the line under it say so all the while.
  const told = await asks(), opening = Array.from({ length: 30 }, (_, i) => `On day ${i + 1} the dragon flew over hill ${i + 1} and found tea number ${i + 1}.`).join(" ");
  await send("Tell me a long story about a dragon"); await waitAsks(told + 1);
  await write("On day 1 the dragon ");
  await page.focus("#prompt"); await page.keyboard.type("and what was her name?"); await page.keyboard.press("Enter");
  await end(opening); await waitAsks(told + 2);
  assert.match((await page.evaluate(() => rig.asked.at(-1))).at(-1).content, /^Write the last/, "the app asks her for the rest of the story");
  assert.equal(await box(), "and what was her name?", "the question waits in the box");
  assert.match(await hint(), /goes out when she has finished/);
  assert.equal(await page.textContent("#cancel-chat"), "Stop");
  await write("At last she flew home, ");
  await end("At last she flew home, and the kettle sang her to sleep."); await waitAsks(told + 3);
  assert.equal(await box(), "");
  const after = await page.evaluate(() => rig.asked.at(-1));
  assert.equal(after.at(-1).content, "and what was her name?");
  assert.match(after.at(-2).content, /found tea number 30\.\n\nAt last she flew home, and the kettle sang her to sleep\.$/, "the whole story stands before it");
  await end("Her name was Ember."); await free();
  assert.deepEqual((await chat()).slice(-4).map(([who]) => who), ["you", "her", "you", "her"]);

  // ANSWER-HER-1: she asks for an approval, and "no" or "yes" typed is the answer. Going on to something else is a no.
  const look = async () => { const n = await asks(); await page.evaluate(() => rig.call("https://example.org/dragons")); return n; };
  const pending = () => page.waitForSelector("#oly-aegis:visible");
  let n = await asks();
  await send("Which museum has the biggest dragon?"); await waitAsks(n + 1); n = await look(); await pending();
  await send("no thanks"); await waitAsks(n + 1);
  assert.equal(await box(), ""); assert.match(JSON.stringify((await page.evaluate(() => rig.asked.at(-1)))), /said no to it/);
  await end("Then I leave it."); await free();
  assert.ok(!(await chat()).some(([, text]) => text === "no thanks"), "the answer to her question is no message of its own");
  await send("Which museum has the biggest dragon?"); await waitAsks(n + 2); n = await look(); await pending();
  await send("yes, go ahead"); await waitAsks(n + 1);
  assert.doesNotMatch(JSON.stringify((await page.evaluate(() => rig.asked.at(-1))).slice(-1)), /said no to it/);
  await end("The one in Ljubljana."); await free();
  await send("Which museum has the biggest dragon?"); await waitAsks(n + 2); n = await look(); await pending();
  await send("what do dragons eat"); assert.match(await hint(), /Your message is next/); await waitAsks(n + 1);
  await end("I leave that."); await waitAsks(n + 2);
  assert.equal((await page.evaluate(() => rig.asked.at(-1))).at(-1).content.split("\n")[0], "what do dragons eat");
  await end("Mostly sheep."); await free();
  // "Are you sure?" goes back to her, and no approval is asked for.
  await send("are you sure?"); await waitAsks(n + 3); n = await look(); await waitAsks(n + 1);
  assert.match(JSON.stringify(await page.evaluate(() => rig.asked.at(-1))), /Go through your last answer once more/);
  await end("Yes. In the tales, anyway."); await free();

  // WHOLE-RECIPE-1: a recipe that stops after its list is written once more, and only the whole one is shown.
  n = await asks();
  await send("pancake recipe"); await waitAsks(n + 1);
  await end("**Pancakes**\n\n- 2 cups flour\n- 1 cup milk\n- 2 cups flour\n- 1 cup milk"); await waitAsks(n + 2);
  await end("**Pancakes**\n\n- 2 cups flour\n- 1 cup milk\n- 2 eggs\n\n1. Whisk it all.\n2. Fry both sides."); await free();
  assert.match((await chat()).at(-1)[1], /Whisk it all/); assert.equal(await asks(), n + 2);

  // Her own buttons, asked for in words.
  const before = await asks();
  await send("open youtube"); await page.waitForFunction(() => rig.opened.length === 1);
  assert.deepEqual(await page.evaluate(() => rig.opened), ["https://www.youtube.com/"]);
  assert.deepEqual((await chat()).at(-1), ["her", "YouTube is open in your browser."]);
  await send("open example.org/cats"); await page.waitForSelector("#open-page[open]");
  assert.equal(await page.textContent("#open-page [data-page=address]"), "https://example.org/cats"); await page.click("#open-page [data-page=cancel]");
  await send("open settings"); await page.waitForFunction(() => document.querySelector("#olympus").dataset.view !== "home");
  await send("find the chat about dragons"); await page.waitForSelector("#search-dialog[open]");
  assert.equal(await page.inputValue("#search-query"), "dragons"); await page.click("#search-close");
  await send("new chat"); await page.waitForFunction(() => !document.querySelectorAll("#messages .message").length);
  assert.equal(await page.$$eval("#thread-list button, .thread", list => list.length > 0), true);
  await send("pls remnd me in 20 min to check the oven");
  await page.waitForFunction(() => document.querySelector("#messages")?.textContent.includes("check the oven"));
  assert.deepEqual((await chat())[0], ["you", "pls remnd me in 20 min to check the oven"], "the chat keeps the owner's own words");
  assert.equal(await asks(), before, "none of it went to the model");
  assert.deepEqual(errors, []);
  console.log("type ahead proof passed");
} finally { await browser.close(); }
