// GLIMMER-ROUND-1 browser proof: the asks that went wrong on a real PC, typed into the real chat.
// Usage: NODE_PATH=$(npm root -g) node tests/glimmer-round-browser.mjs <outdir>
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/glimmer-round-browser", { args: ["--autoplay-policy=no-user-gesture-required"], answer: () => "The model answered." });
const view = await app.open({ ...DESKTOP, timezoneId: "Europe/Athens" }), { page: p } = view; // a real device has a city in its time zone
const last = () => p.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent ?? "");
const reply = pattern => p.waitForFunction(source => new RegExp(source).test([...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent ?? ""), pattern.source, { timeout: 20000 }).catch(async () => assert.match(await last(), pattern));
const shut = id => p.evaluate(which => document.getElementById(which).close(), id);

await view.say("let's play chess"); await reply(/./); await p.waitForSelector("#chess[open]"); await p.waitForTimeout(1500); await shut("chess");
await view.say("e4"); await reply(/^e4 is on the board/); assert.equal(await p.isVisible("#chess"), true); await p.waitForTimeout(5000);
const moves = () => p.evaluate(() => JSON.parse(localStorage.getItem("athena.chess.v1")).moves.length);
assert.equal(await moves(), 2, "both have moved"); await view.shot("chess"); await shut("chess");
await view.say("undo that"); await reply(/^I took it back/); assert.equal(await moves(), 0); await shut("chess");
await view.say("make it easier"); await reply(/^I play at Gentle now/); await shut("chess");
await view.say("what's up there tonight"); await reply(/^The sky from/); await p.waitForSelector("#sky[open]"); await shut("sky");
await view.say("where's Jupiter"); await reply(/Jupiter/); await shut("sky");
await view.say("what about tomorrow at 10"); await reply(/^From .* 10:00 PM tomorrow: .*Jupiter/); await view.shot("sky"); await shut("sky");
await view.say("look up when the next full moon is and set a reminder the evening before"); await reply(/full Moon \(\w+, \w+ \d+/); console.log(await last());
await view.say("i need to figure out what to cook with chicken and rice"); await reply(/^The model answered/);
await view.say("play something for the night"); await p.waitForSelector("#music[data-song]:not([data-loading])", { timeout: 60000 }); await shut("music");
await view.say("something calmer"); await reply(/^This is Calm sea/); await shut("music");
assert.deepEqual(view.errors, []);
await app.close(); console.log("Chess, sky, moon, dinner and music: all as asked."); process.exit(0);
