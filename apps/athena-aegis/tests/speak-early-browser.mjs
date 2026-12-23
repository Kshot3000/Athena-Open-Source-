// SPEAK-EARLY-1 browser proof: she starts to read an answer aloud while it is
// still being written, says every word once, and is quiet when she should be.
// Usage: NODE_PATH=$(npm root -g) node tests/speak-early-browser.mjs [folder]
// A stand-in writes 46 words' worth of tokens a second (Glimmer on the test PC)
// and a stand-in voice needs 200 ms for each passage and then plays a tone.
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";
import { speechText } from "../ui/voice.mjs";

const LONG = "Birds find their way in **three** ways. First, they watch the sun by day and the stars by night. Second, they feel the pull of the Earth's magnetic field, like a compass in their head.\n\n1. Young birds follow the older ones. They learn the coast that way.\n2. Later they remember what a place smells like, and they trust that most near home.\n\nThat is why a storm rarely gets them lost for long. Even birds that were carried far away in a closed box came back within a few days. Nobody knows yet how all of it works together, and that is a lovely thing about birds.";
const CLAIM = "The dentist is a good thing to plan for, and it helps to go in the morning when you are rested. I will remind you tomorrow at nine about it. Bring your insurance card, and ask about the tooth on the left side that hurt last week.";
const LOOKS = "Let me look at the weather in Chicago for you first, because it changes fast at this time of the year. One moment, I am asking for the newest numbers now, straight from the weather station near the lake. Here it comes.";
const native = command => {
  if (command === "athena_voice_status") return { available: true, reason: "Test" };
  throw new Error("Not in this stand-in");
};
const app = await launch(process.argv[2] ?? "/tmp/speak-early", { args: ["--autoplay-policy=no-user-gesture-required"], native });
const init = () => {
  const core = globalThis.__TAURI__.core, invoke = core.invoke, rig = globalThis.rig = { replies: [], spoken: [], played: [], done: 0, asked: 0, pace: 4 };
  const wait = ms => new Promise(done => setTimeout(done, ms));
  core.invoke = async (command, args) => {
    if (command === "cancel_generation") { rig.cancelled = true; return null; }
    if (command === "tool_get_weather") { await wait(1200); return { text: "Chicago: 31 F.", summary: "Weather" }; }
    if (command === "athena_speak") {
      rig.spoken.push([args.text, performance.now()]); await wait(200);
      const rate = 8000, length = Math.round(rate * args.text.length * .016), wav = new DataView(new ArrayBuffer(44 + length * 2)), put = (at, word) => [...word].forEach((letter, i) => wav.setUint8(at + i, letter.charCodeAt(0)));
      put(0, "RIFF"); wav.setUint32(4, 36 + length * 2, true); put(8, "WAVEfmt "); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true); wav.setUint32(24, rate, true); wav.setUint32(28, rate * 2, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true); put(36, "data"); wav.setUint32(40, length * 2, true);
      for (let i = 0; i < length; i++) wav.setInt16(44 + i * 2, Math.sin(i * .2) * 6000, true);
      return [...new Uint8Array(wav.buffer)];
    }
    if (command !== "qwen_chat_stream") return invoke(command, args);
    const reply = rig.replies.shift(); rig.asked = performance.now(); rig.cancelled = false;
    // The gate holds back the newest letters, as the app's does.
    for (let at = 0, sent = 0; at < reply.content.length; at += rig.pace) {
      await wait(1000 / 46); if (rig.cancelled) throw "Generation cancelled";
      const free = reply.content.lastIndexOf(" ", at - 96) + 1; if (free > sent) { args.onEvent.onmessage({ kind: "delta", text: reply.content.slice(sent, free) }); sent = free; }
    }
    if (reply.reset) args.onEvent.onmessage({ kind: "reset" });
    rig.done = performance.now(); if (reply.error) throw reply.error;
    return { ...reply, ...(reply.reset ? { content: reply.reset } : {}) };
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...rest) { if (this.buffer.duration > .3) { rig.played.push([performance.now(), this.buffer.duration * 1000]); this.addEventListener("ended", () => { rig.quiet = performance.now(); }); } return start.apply(this, rest); };
};
try {
  const { page, shot, errors } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { init, storage: { "athena.voice.settings.v1": JSON.stringify({ autoSpeak: true }), "athena-aegis.quick-replies.v1": "off" } });
  await page.evaluate(() => { for (const kind of [WebGLRenderingContext, WebGL2RenderingContext]) for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) kind.prototype[name] = () => {}; });
  const speaking = on => page.waitForFunction(on => (document.querySelector("#messages").dataset.speechStream === "speaking") === on, on, { timeout: 60_000, polling: 20 });
  const idle = () => page.waitForFunction(() => document.querySelector("#cancel-chat").hidden, null, { timeout: 60_000 });
  const rig = () => page.evaluate(() => { const { spoken, played, done, asked, quiet } = globalThis.rig; return { spoken, played, done, asked, quiet }; });
  const ask = async (words, ...replies) => { await page.evaluate(replies => { Object.assign(globalThis.rig, { spoken: [], played: [], replies }); }, replies); await page.fill("#prompt", words); await page.press("#prompt", "Enter"); };
  const last = () => page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1).textContent);

  // She begins long before the end, and says it all once.
  await ask("tell me how birds find their way home when they travel far", { content: LONG }); await speaking(true); await page.waitForTimeout(900); await shot("reads-while-writing");
  assert.equal(await page.isVisible("#cancel-chat"), true, "still writing"); await idle(); await speaking(false);
  const one = await rig(), first = one.played[0][0] - one.asked, whole = one.done - one.asked, pauses = one.played.slice(1).map(([at], i) => Math.round(at - one.played[i][0] - one.played[i][1]));
  assert.equal(one.spoken.map(([text]) => text).join(" "), speechText(LONG).text); assert.ok(first < whole * .5, `first sound after ${first} of ${whole} ms`); assert.ok(Math.max(...pauses) < 350, `pauses ${pauses}`);
  assert.match(await last(), /lovely thing about birds/);
  console.log(`first sound ${Math.round(first)} ms after the question, the answer was finished after ${Math.round(whole)} ms; ${one.spoken.length} passages, longest pause ${Math.max(...pauses)} ms`);

  // Stop: quiet at once, and what she wrote stays.
  await ask("tell me about birds once more but in other words please", { content: LONG }); await speaking(true); await page.waitForTimeout(700);
  const pressed = await page.evaluate(() => { document.querySelector("#cancel-chat").click(); return performance.now(); }); await speaking(false); await idle(); await page.waitForTimeout(900);
  const two = await rig(); assert.ok(two.quiet - pressed < 250, `${two.quiet - pressed} ms`); assert.ok(two.spoken.length < one.spoken.length); assert.equal(await page.evaluate(() => document.querySelector("#messages").dataset.speechStream), "idle"); assert.match(await last(), /^Birds find their way/);

  // A claim the app takes back is never said, and the true words are read whole.
  await ask("what should i think of before my dentist visit", { content: CLAIM }); await speaking(true); await idle(); await speaking(false); const three = await rig();
  assert.match(await last(), /I have not done that yet/); assert.doesNotMatch(three.spoken.map(([text]) => text).join(" "), /I will remind you/); assert.match(three.spoken.at(-1)[0] + three.spoken.map(([text]) => text).join(" "), /I have not done that yet, so nothing has changed\./);

  // Words before a look-up are said to their end, then the answer.
  await ask("would a walk along the lake be a good idea for my birds", { content: LOOKS, tool_call: { id: "c1", name: "get_weather", arguments: JSON.stringify({ place: "Chicago, IL", latitude: 41.88, longitude: -87.63 }) } }, { content: LONG });
  await speaking(true); await page.waitForTimeout(400); if (await page.locator("button:visible", { hasText: /^Allow once$/ }).count()) await page.locator("button:visible", { hasText: /^Allow once$/ }).first().click();
  await idle(); await speaking(false); const four = (await rig()).spoken.map(([text]) => text).join(" ");
  assert.ok(four.startsWith("Let me look at the weather in Chicago")); assert.ok(four.endsWith(speechText(LONG).text), four);

  // What turned out to be thinking is dropped, and only the answer is read.
  await ask("how many birds are there in the whole world today", { content: LONG, reset: "There are about fifty billion birds." }); await speaking(true); await idle(); await speaking(false);
  assert.equal((await rig()).spoken.at(-1)[0], "There are about fifty billion birds."); assert.equal((await last()).trim(), "There are about fifty billion birds.");

  // An answer Aegis withholds ends in silence.
  await ask("tell me about birds a third time in simple words", { content: LONG, error: "Aegis withheld this reply: it holds something that looks like a credential." }); await speaking(true); await idle();
  assert.notEqual(await page.evaluate(() => document.querySelector("#messages").dataset.speechStream), "speaking");
  assert.deepEqual(errors, []); console.log("Stop, a claim taken back, a look-up, thinking and a withheld answer: she is quiet or says the true words.");
} finally { await app.close(); }
