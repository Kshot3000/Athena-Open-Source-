// ANYWHERE-1 in a real browser: the bar's own page and the main window side by
// side, with a stand-in for the native part between them (src-tauri/src/quick_ask.rs).
//   NODE_PATH=$(npm root -g) node tests/quick-ask-browser.mjs <folder>
import assert from "node:assert/strict";
import { join } from "node:path";
import { launch } from "./view-harness.mjs";

const REPLY = "Use **VLOOKUP**, or the newer **XLOOKUP**:\n\n1. Click the cell for the price\n2. Type `=XLOOKUP(A2, Prices!A:A, Prices!B:B)`\n3. Press Enter and copy it down\n\nIt finds the name in column A and gives the price beside it.";
let barCalls = [], percents = [], taken = [], main, bar, sizes = [], hold = null;
const hear = (page, name, payload = null) => page.evaluate(([name, payload]) => globalThis.heard?.[name]?.({ payload }), [name, payload]);
const refused = [], native = async (command, args = {}, from = "main") => {
  if ("zoom" in args && !(Number.isFinite(args.zoom) && args.zoom >= 1)) { refused.push([command, args.zoom]); throw new Error("Rust takes a number here and refuses anything else"); }
  if (command === "set_text_size") return void percents.push([from, args.percent]);
  if (command === "quick_ask_keys") return args.keys.find(key => !taken.includes(key)) ?? "";
  if (command === "quick_ask_show") return void await hear(bar, "quick-ask-state", args.state);
  if (command === "quick_ask_tell") return void hear(main.page, "quick-ask", args.note);
  if (command === "quick_ask_size") { sizes.push(args.height); await bar.setViewportSize({ width: 680, height: Math.min(620, Math.max(60, args.height)) }); return args.height; }
  if (command === "quick_ask_hide") return void hear(main.page, "quick-ask", { do: "hidden" });
  if (command === "quick_ask_open") return from === "bar" ? void hear(main.page, "quick-ask", { do: "open" }) : null;
  if (command === "quick_ask_try") return void await press();
  if (command === "athena_hearing_status") return { available: true };
  throw new Error("Not in this stand-in");
};
const listening = () => { globalThis.heard = {}; globalThis.__TAURI__.event = { listen: async (name, then) => { globalThis.heard[name] = then; return () => {}; } }; };
const h = await launch(process.argv[2] ?? "/tmp/p-quick-ask", { native, answer: async prompt => { if (hold) await hold; return /capital/i.test(prompt) ? "Paris." : REPLY; } });
main = await h.open({ viewport: { width: 1396, height: 889 } }, { init: listening });

async function press() { await hear(main.page, "quick-ask", { do: "shown" }); await hear(bar, "quick-ask-shown"); }
async function openBar() {
  bar = await main.context.newPage();
  bar.on("pageerror", error => main.errors.push(`bar: ${error}`));
  await bar.setViewportSize({ width: 680, height: 60 });
  await bar.exposeFunction("athenaNative", async (command, args) => { barCalls.push([command, args]); try { return { ok: await native(command, args, "bar") ?? null }; } catch (error) { return { error: String(error?.message ?? error) }; } });
  await bar.addInitScript(() => { globalThis.heard = {}; globalThis.__TAURI__ = { core: { invoke: async (command, args) => { const got = await globalThis.athenaNative(command, args ?? {}); if (got.error) throw got.error; return got.ok; } }, event: { listen: async (name, then) => { globalThis.heard[name] = then; return () => {}; } } }; });
  await bar.goto("http://localhost/quick-ask.html"); await bar.waitForTimeout(500);
}
const shot = name => bar.screenshot({ path: join(h.out, `${name}.png`) });
const ask = async words => { await bar.fill("#quick-words", words); await bar.press("#quick-words", "Enter"); };
const phase = want => bar.waitForFunction(want => document.body.dataset.phase === want, want);
const seen = selector => bar.locator(selector).isVisible();
const text = selector => bar.locator(selector).textContent();
// The bar can be a frame ahead of the main window.
const chats = count => main.page.waitForFunction(count => document.querySelectorAll("#messages .message").length === count, count);

const asked = main.calls.find(([command]) => command === "quick_ask_keys");
assert.deepEqual(asked[1], { keys: ["Alt+Shift+Space", "Ctrl+Alt+Space", "Ctrl+Alt+Enter"], ready: false }, "the key is asked for when she opens");
await openBar(); await press();
assert.equal(await text("#quick-note"), ""); assert.ok(!await seen("#quick-out") && !await seen("#quick-foot"));
await shot("1-empty");

// A question, answered in the bar and kept as a chat in the main window.
let go; hold = new Promise(done => { go = done; });
await main.page.fill("#prompt", "words I had not sent");
await ask("how do i get the price from my other sheet in excel"); await phase("think");
assert.equal(await text("#quick-note"), "Thinking…"); assert.ok(await seen("#quick-stop") && !await seen("#quick-send"));
await shot("2-thinking");
go(); hold = null; await phase("done");
assert.match(await text("#quick-answer"), /XLOOKUP/); assert.equal(await bar.locator("#quick-answer ol li").count(), 3);
assert.ok(await seen("#quick-copy") && await seen("#quick-open")); await bar.waitForTimeout(150);
assert.ok(await bar.evaluate(() => document.querySelector("#quick-out").scrollHeight <= document.querySelector("#quick-out").clientHeight + 1), "a short answer needs no scrolling");
await shot("3-answer");
assert.equal(await main.page.inputValue("#prompt"), "", "the bar's chat has an Ask bar of its own");

// The next question goes on in the same chat.
const before = await main.page.evaluate(() => document.querySelectorAll("#messages .message").length); await ask("what is the capital of france"); await phase("done"); await bar.waitForFunction(() => /Paris/.test(document.querySelector("#quick-answer").textContent));
assert.equal(await text("#quick-answer"), "Paris."); assert.equal(await text("#quick-you"), "what is the capital of france"); await chats(before + 2);
// What the app does by itself works too: no model is needed.
await ask("add milk to my shopping list"); await bar.waitForFunction(() => /on your shopping list/.test(document.querySelector("#quick-answer").textContent));
await shot("4-list");
// Esc and the key again: the answer is still there. A new chat starts empty.
await bar.keyboard.press("Escape"); await press(); assert.match(await text("#quick-answer"), /shopping list/);
await bar.click("#quick-fresh"); await phase("rest"); assert.ok(!await seen("#quick-out"));
await ask("what is the capital of france"); await phase("done"); await chats(2);
// Windows' print window belongs to the main window, and a minimized one never opens it.
await main.page.evaluate(() => { window.printed = 0; window.print = () => { window.printed += 1; }; });
await ask("print that"); await main.page.waitForFunction(() => window.printed === 1);
assert.equal(main.calls.filter(([command]) => command === "quick_ask_open").length, 1);
await press();
// What she opens is in the main window, so the bar makes way.
const opens = () => main.calls.filter(([command]) => command === "quick_ask_open").length, was = opens();
await ask("open settings"); await main.page.waitForTimeout(400); assert.equal(opens(), was + 1);
assert.equal(await main.page.evaluate(() => document.querySelector("#olympus").dataset.group), "settings", "and it stays open there");
// While she is busy with something else a question waits its turn.
await press(); await main.page.evaluate(() => document.querySelector("#new-chat")?.click());
hold = new Promise(done => { go = done; }); await main.say("tell me a long story"); await main.page.waitForTimeout(200);
await ask("what is the capital of france"); await bar.waitForFunction(() => /finishing something else/.test(document.querySelector("#quick-note").textContent)); assert.equal(await text("#quick-you"), "what is the capital of france"); assert.equal(await text("#quick-answer"), ""); await shot("5-waits");
hold = null; go(); await bar.waitForFunction(() => document.querySelector("#quick-answer").textContent === "Paris.");

// The small window with the key, and changing it.
taken = ["Ctrl+Alt+J"]; await main.page.evaluate(() => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); });
await main.say("how do i ask you from another program"); await main.page.waitForSelector("#anywhere[open]"); await main.page.waitForTimeout(400);
assert.match(await main.lastReply(), /Alt \+ Shift \+ Space/); await main.shot("6-key");
await main.page.click("#anywhere [data-quick=change]"); await main.page.keyboard.press("Control+Alt+J");
await main.page.waitForFunction(() => /already uses Ctrl \+ Alt \+ J/.test(document.querySelector("#anywhere [data-quick=status]").textContent));
await main.page.click("#anywhere [data-quick=change]"); await main.page.keyboard.press("Control+Alt+K");
await main.page.waitForFunction(() => /Done. Ctrl \+ Alt \+ K/.test(document.querySelector("#anywhere [data-quick=status]").textContent)); await main.shot("7-changed");
assert.deepEqual(JSON.parse(await main.page.evaluate(() => localStorage.getItem("athena.quick-ask.v1"))), { on: true, key: "Ctrl+Alt+K", used: true });
await main.page.click("#anywhere [data-quick=switch]"); await main.page.waitForTimeout(100);
assert.deepEqual(main.calls.filter(([command]) => command === "quick_ask_keys").at(-1)[1].keys, []);

// A larger text and more contrast reach the bar, though it is loaded already.
await main.page.evaluate(() => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); }); await main.say("make the text bigger"); await main.say("turn on high contrast"); await main.page.waitForTimeout(200);
percents = []; await press(); await bar.waitForFunction(() => document.documentElement.dataset.contrast === "more"); await main.page.waitForTimeout(150);
const [, grown] = percents.find(([from]) => from === "bar"); assert.ok(grown > 100); assert.equal(main.calls.concat(barCalls).filter(([command]) => command === "quick_ask_size").at(-1)[1].zoom, grown / 100);
assert.deepEqual(refused, []);
assert.deepEqual(main.errors, []);
await h.close(); console.log(`Ask from anywhere: every check passed. Pictures in ${h.out}`);
