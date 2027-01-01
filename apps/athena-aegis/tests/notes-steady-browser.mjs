// NOTES-STEADY-1 and EARLIER-STEADY-1 browser proof: with more notes than fit in
// one request, what her model is sent stays the same from question to question
// until a question needs another note. Her small model reads only what is new
// as long as a request begins the same (docs/MEMORY.md).
// Usage: node tests/notes-steady-browser.mjs
// Needs Playwright. The native layer and the chat model's words are scripted;
// the meaning model is a stand-in that finds every note a little close to every
// question, differently each time, and never close enough to count.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const NOTES = ["My name is Sam.", "My sister's flight lands in Denver at 6 pm on Friday.", "The dentist is on Elm Street.", "I take my coffee black.",
  "Our anniversary is the 9th of June.", "The spare key is under the flowerpot.", "I park on level 2.", "My gym is closed on Sundays.", "I am learning Spanish.",
  "The boiler was serviced in August.", "My landlord only answers texts.", "I want to read more books.", "The bins go out on Tuesday.", "My bike has a slow puncture."];
const TOLD = "We fly to Lisbon on the 14th of March.";

function scriptedNative({ notes, told }) {
  const rig = window.rig = { asked: [], prepared: [], reply: "" };
  // 16 numbers for a text, the same text always the same: any two texts come out a little alike, never much.
  const vector = text => {
    let h = 2166136261;
    const v = Array.from({ length: 16 }, (_, i) => { for (const ch of text + i) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return ((h >>> 0) % 2000) / 1000 - 1; });
    const flat = [...v, 6], size = Math.hypot(...flat);   // one large shared part keeps every pair near 0.9 of each other's direction
    return flat.map(x => x / size);
  };
  // Scaled so that "alike" lands between 0.02 and 0.2: under what counts as close (0.3) and as almost close (0.25).
  const near = text => { const v = vector(text); return v.map((x, i) => i === 16 ? Math.sqrt(0.1) : x * 0.45); };
  const commands = {
    qwen_status: () => ({ model: "Qwen3.5-4B", platform: "windows", state: "ready", local_only: true, description: "" }),
    shared_folders: () => [], writable_folders: () => [], pc_model_list: () => [],
    qwen_prepare: ({ request }) => { rig.prepared.push(request); return { quick: "off", read: true }; },
    athena_meaning_status: () => ({ available: true, reason: "" }),
    athena_meaning: ({ texts }) => texts.map(t => t === told || /Lisbon/i.test(t) ? [...Array(16).fill(0), 1] : near(t)),
    qwen_chat_stream: ({ request }) => { rig.asked.push(request); return { content: rig.reply }; },
  };
  if (!localStorage.getItem("athena.memory.v1")) {
    const ts = "2026-12-03T15:00:00.000Z";
    localStorage.setItem("athena.memory.v1", JSON.stringify({ v: 1, notes: notes.map((text, i) => ({ id: "n" + i, text, ts: new Date(Date.parse(ts) + i * 60000).toISOString() })) }));
    localStorage.setItem("athena.keepConversations", "on");
    localStorage.setItem("athena.conversations.v1", JSON.stringify({ v: 1, savedAt: ts, threads: [{ id: "old", title: "Spring", messages: [
      { role: "user", content: told, mode: "athena", ts }, { role: "assistant", content: "A fine city to visit in spring.", mode: "athena", ts }] }] }));
  }
  window.__TAURI__ = { core: { Channel: class {}, invoke: async (name, args) => {
    if (!commands[name]) throw new Error(`${name} is not scripted`);
    return commands[name](args);
  } } };
}

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
try {
  const context = await browser.newContext({ viewport: { width: 1396, height: 889 } });
  await context.route("**/*", async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] }); }
    catch { await route.fulfill({ status: 404, body: "" }); }
  });
  const page = await context.newPage(), errors = [];
  page.setDefaultTimeout(8000);
  page.on("pageerror", error => errors.push(String(error)));
  await page.addInitScript(scriptedNative, { notes: NOTES, told: TOLD });
  await page.goto("http://localhost/");
  await page.waitForFunction(() => document.querySelector("#sidebar-model")?.textContent.includes("Ready") && rig.prepared.length);
  await page.waitForTimeout(5000); // the chats are read a few seconds after launch
  let n = 0;
  const say = async text => {
    const reply = `Answer number ${++n}.`;
    await page.evaluate(r => { rig.reply = r; }, reply);
    await page.fill("#prompt", text); await page.press("#prompt", "Enter");
    await page.waitForFunction(want => [...document.querySelectorAll("#messages .message-athena")].at(-1)?.textContent.includes(want), reply);
    // The request that carried this question (a new chat also asks for its name afterwards).
    return page.evaluate(asked => { const request = rig.asked.findLast(r => r.messages.at(-1).content.includes(asked)); return { memory: request.memory, earlier: (request.earlier ?? []).map(s => s.text) }; }, text);
  };
  const ahead = await page.evaluate(() => rig.prepared[0].memory);
  assert.equal(ahead.length, 8, "eight of the fourteen notes fit in one request");
  assert.equal(ahead[0], NOTES[0], "her owner's name always goes");

  // Everyday questions: what was read ahead when she woke is what every one of them sends.
  const first = await say("how does a kite stay up");
  assert.deepEqual(first.memory, ahead, "the first question begins the way the read-ahead did");
  for (const ask of ["why do cats purr", "why is the sea salty", "why do leaves turn red in autumn"]) {
    assert.deepEqual((await say(ask)).memory, ahead, `"${ask}" sends the same notes`);
  }
  assert.deepEqual(first.earlier, [], "nothing from the earlier chat for a question it has nothing to do with");

  // A question about an old note that was not among them: it comes, one makes room, the rest stay.
  assert.ok(!ahead.some(t => /Denver/.test(t)));
  const flight = await say("what could my sister see in Denver after she lands");
  assert.ok(flight.memory.some(t => /Denver/.test(t)), "the note the question asks about is sent");
  assert.equal(flight.memory.filter(t => ahead.includes(t)).length, 7, "seven of the eight stay");
  // And from then on that set goes.
  for (const ask of ["how do magnets work", "why does ice float"]) assert.deepEqual((await say(ask)).memory, flight.memory);

  // Something said in an earlier chat comes for the question it bears on, and stays for the next ones.
  const trip = await say("when do we fly to Lisbon");
  assert.deepEqual(trip.earlier, [TOLD]);
  const after = await say("why is the sky dark at night");
  assert.deepEqual(after.earlier, [TOLD], "the same line goes again, so the request begins the same");
  assert.deepEqual(after.memory, trip.memory);

  // A new chat begins the same way too (a question long enough not to take the quick lane, which has a prompt of its own).
  await page.evaluate(() => document.querySelector("#new-chat").click());
  const fresh = await say("why does the moon look bigger near the horizon");
  assert.deepEqual(fresh.memory, after.memory, "a new chat sends the notes the last request sent");
  assert.deepEqual(fresh.earlier, [TOLD]);

  // Earlier chats switched off: the line never goes again.
  await page.evaluate(() => { const box = document.querySelector("#earlier-chats"); box.checked = false; box.dispatchEvent(new Event("change", { bubbles: true })); });
  assert.deepEqual((await say("why do rivers run to the sea")).earlier, []);
  // BRAIN-REST-1: after a quiet quarter of an hour the first letter brings her brain back, once, with the same notes.
  const times = () => page.evaluate(() => rig.prepared.length), before = await times();
  await page.type("#prompt", "a"); assert.equal(await times(), before, "she was asked a moment ago");
  await page.evaluate(() => { const now = Date.now; Date.now = () => now() + 16 * 60_000; });
  await page.type("#prompt", "nd then"); assert.equal(await times(), before + 1);
  assert.deepEqual(await page.evaluate(() => rig.prepared.at(-1).memory), fresh.memory);

  assert.deepEqual(errors, []);
  console.log("notes steady: ok,", await page.evaluate(() => rig.asked.length), "requests");
} finally { await browser.close(); }
