// SHOW-VIEW-2 browser proof: when her brain opens a view to answer a question,
// she reads her own answer, not the view's description. A view opened by a plain
// shortcut still says its own words. Her brain and her voice are stand-ins: this
// proves which words are sent to be spoken, not how they sound.
// Usage: NODE_PATH=$(npm root -g) node tests/view-voice-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const wav = seconds => { const count = Math.round(seconds * 24000), out = Buffer.alloc(44 + count * 2); out.write("RIFF", 0); out.writeUInt32LE(36 + count * 2, 4); out.write("WAVEfmt ", 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(24000, 24); out.writeUInt32LE(48000, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(count * 2, 40); return out; };
const call = (name, args) => ({ content: "", tool_call: { id: "c1", name, arguments: JSON.stringify(args) } });
let replies = [], said = [], requests = [];
const app = await launch(process.argv[2] ?? "/tmp/view-voice", {
  args: ["--autoplay-policy=no-user-gesture-required"],
  native(command, args) {
    if (command === "athena_voice_status") return { available: true, reason: "Test" };
    if (command === "athena_speak") { said.push(args.text); return [...wav(.3)]; }
    if (command === "athena_voice_warm") return null;
    if (command === "shared_folders" || command === "writable_folders") return [];
    throw new Error("Not in this stand-in");
  },
  answer(_, request) { requests.push(request); return replies.shift() ?? "Understood."; },
});
const heard = words => said.join(" ").replace(/\s+/g, " ").includes(words);
try {
  const { page, errors, shot, say } = await app.open({ ...DESKTOP, reducedMotion: "reduce" }, { storage: { "athena.voice.settings.v1": JSON.stringify({ autoSpeak: true }) } });
  const until = async (test, what) => { for (const end = Date.now() + 12_000; !test();) { if (Date.now() > end) { await shot("stuck"); throw new Error(`${what}. She said: ${JSON.stringify(said)}`); } await page.waitForTimeout(100); } };

  // Her brain opens the Solar system on Mars to answer a question about the cold there.
  const COLD = "Mars is very cold. It is about minus 60 degrees Celsius on average, far below any winter on Earth.";
  replies = [call("show_view", { view: "solar_system", subject: "Mars" }), COLD];
  await say("how cold is it on the red planet");
  await page.waitForSelector("#solar[open]");
  await until(() => heard("far below any winter on Earth"), "her own answer was not read");
  assert.ok(!heard("This is Mars"), `the view's description was read as well: ${JSON.stringify(said)}`);
  // She answers from what the view lists, not from memory.
  assert.match(requests.at(-1).messages.at(-1).content, /Solar system is open on the owner's screen[\s\S]*The view lists these facts beside it: [^\n]*heat about −60 °C on average/);
  assert.match(await page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1).textContent), /Mars is very cold/);
  await shot("mars");
  await page.evaluate(() => document.querySelector("#solar").close());
  await page.waitForTimeout(400);

  // A plain shortcut needs no brain: the view answers, and says its own words as before.
  said = []; requests = [];
  await say("show me Jupiter");
  await page.waitForSelector("#solar[open]");
  await until(() => heard("This is Jupiter"), "the view did not say its own words");
  assert.equal(requests.length, 0, "her brain was not asked");
  await page.evaluate(() => document.querySelector("#solar").close());
  await page.waitForTimeout(400);

  // With answers not read aloud, nothing is said either way.
  await page.evaluate(() => document.querySelector("#nav-voice").click());
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("athena.voice.settings.v1")).autoSpeak === false);
  said = []; replies = [call("show_view", { view: "solar_system", subject: "Venus" }), "Venus is the hottest planet, hotter than an oven."];
  await say("how hot does the planet Venus get");
  await page.waitForSelector("#solar[open]");
  await page.waitForFunction(() => /hotter than an oven/.test([...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent ?? ""));
  await page.waitForTimeout(800);
  assert.deepEqual(said, [], "she stays silent when answers are not read aloud");
  assert.deepEqual(errors, []);
  console.log("When her brain opens a view she reads her own answer; a view opened by a shortcut says its own words.");
} finally { await app.close(); }
