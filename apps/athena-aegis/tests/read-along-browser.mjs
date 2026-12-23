// READ-ALONG-1, READ-ON-1: the real page, a stand-in model and a stand-in voice.
//
// What a person sees while she reads an answer aloud: the sentence she is
// saying is lit where it is written, one after the other, the chat moves along
// with her voice, and after a stop she goes on from where she was.
//
// Usage: NODE_PATH=$(npm root -g) node tests/read-along-browser.mjs [folder]
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const MIXED = "Tea comes from one plant. Green tea is steamed soon after picking, and black tea is left to darken before it is dried. That is the whole difference.\n\n```python\nprint(\"steep\")\n```\n\n| Tea | Water | Minutes |\n| --- | --- | --- |\n| Green | warm | two |\n\n1. Boil the water.\n2. Pour it over the leaves.\n\nThen drink it while it is warm.";
const LIT = ["Tea comes from one plant.", "Green tea is steamed soon after picking, and black tea is left to darken before it is dried.", "That is the whole difference.",
  "Green", "warm", "two", "Boil the water.", "Pour it over the leaves.", "Then drink it while it is warm."];
const LONG = "Planning a small garden starts with the light. Watch where the sun falls in the morning and in the afternoon, because most vegetables want six hours of it.\n\n"
  + Array.from({ length: 9 }, (_, i) => `Bed number ${i + 1} is for the plants of that row. This paragraph says something useful about planning a small garden: where the light falls, what the soil is like, and which plants forgive a beginner.`).join("\n\n")
  + "\n\nThat is all you need to begin.";

const native = command => command === "shared_folders" || command === "writable_folders" || command === "pc_model_list" ? []
  : command === "qwen_prepare" ? { quick: "off" } : command === "athena_voice_status" ? { available: true, reason: "Test" } : null;
const app = await launch(process.argv[2] ?? "/tmp/read-along", { args: ["--autoplay-policy=no-user-gesture-required"], native });
const init = () => {
  const core = globalThis.__TAURI__.core, invoke = core.invoke, wait = ms => new Promise(done => setTimeout(done, ms));
  // `tone`: seconds of sound a letter, `every`: ms between two pieces of her writing.
  const rig = globalThis.rig = { replies: [], made: [], tone: .03, every: 4 };
  core.invoke = async (command, args) => {
    if (command === "athena_speak") {
      rig.made.push(args.text); await wait(120);
      const rate = 8000, length = Math.round(rate * args.text.length * rig.tone), wav = new DataView(new ArrayBuffer(44 + length * 2)), put = (at, word) => [...word].forEach((letter, i) => wav.setUint8(at + i, letter.charCodeAt(0)));
      put(0, "RIFF"); wav.setUint32(4, 36 + length * 2, true); put(8, "WAVEfmt "); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true); wav.setUint32(24, rate, true); wav.setUint32(28, rate * 2, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true); put(36, "data"); wav.setUint32(40, length * 2, true);
      for (let i = 0; i < length; i++) wav.setInt16(44 + i * 2, Math.sin(i * .2) * 900, true);
      return [...new Uint8Array(wav.buffer)];
    }
    if (command !== "qwen_chat_stream") return invoke(command, args);
    const content = rig.replies.shift() ?? "I have nothing more to say.";
    // As in the app: the page sees her text 96 letters behind what she has written.
    for (let at = 0, sent = 0; at < content.length + 8; at += 8) {
      await wait(rig.every);
      const free = at >= content.length ? content.length : content.lastIndexOf(" ", at - 96) + 1;
      if (free > sent) { args.onEvent.onmessage({ kind: "delta", text: content.slice(sent, free) }); sent = free; }
    }
    return { content };
  };
};
/** What is lit, and where: its words, the element it stands in, and whether it is in sight. */
const lit = page => page.evaluate(() => {
  const range = [...(CSS.highlights.get("read-along") ?? [])][0];
  if (!range || range.collapsed) return null;
  const box = range.getBoundingClientRect(), frame = document.querySelector("#workspace-body").getBoundingClientRect(), within = range.commonAncestorContainer.parentElement;
  return { text: range.toString().replace(/\s+/g, " ").trim(), draft: !!within.closest("#chat-progress-content"), answer: !!within.closest(".message-content:not(.progress-content)"),
    inSight: box.top >= frame.top - 1 && box.bottom <= frame.bottom + 1, top: Math.round(document.querySelector("#workspace-body").scrollTop) };
});
const speaking = page => page.evaluate(() => document.querySelector("#messages").dataset.speechStream === "speaking");
const under = page => page.evaluate(() => [...document.querySelectorAll("#messages .message:last-child .message-actions button")].map(button => button.textContent.trim()));
const hint = page => page.evaluate(() => document.querySelector("#composer-hint").textContent.trim());
const settled = page => page.waitForFunction(() => !document.querySelector(".message-pending") && document.querySelector("#messages .message:last-child .message-actions"));
/** Every different thing that is lit until `done()` says so, sampled closely. */
async function watch(page, done, { every = 40, most = 1500 } = {}) {
  const seen = [];
  for (let i = 0; i < most && !(await done(seen)); i++) {
    const now = await lit(page);
    if ((now?.text ?? null) !== (seen.at(-1)?.text ?? null) || !seen.length) seen.push(now ?? { text: null });
    await page.waitForTimeout(every);
  }
  return seen;
}
const ask = async (page, say, question, reply, set = {}) => { await page.evaluate(([reply, set]) => { Object.assign(rig, set); rig.replies.push(reply); rig.made.length = 0; }, [reply, set]); await say(question); };

try {
  // ── She reads when Listen is pressed ───────────────────────────────────────
  {
    const { page, say, shot, errors } = await app.open({ viewport: { width: 1396, height: 889 } }, { init, storage: { "athena-aegis.quick-replies.v1": "off", "athena.graphics.v1": "light" } });
    assert.equal(await page.evaluate(() => typeof Highlight === "function" && !!CSS.highlights.get("read-along")), true, "this browser lights nothing, so the proof would show nothing");
    await page.evaluate(() => document.querySelector("#new-chat").click());
    await ask(page, say, "why does green tea taste so different from black tea", MIXED); await settled(page);
    assert.equal(await lit(page), null, "nothing is lit while she is silent");
    const written = () => page.evaluate(() => document.querySelector("#messages .message:last-child .message-content").innerHTML);
    const before = await written();
    await page.locator("#messages .message:last-child .message-listen").click();
    assert.equal(await lit(page), null, "nothing is lit before her voice is heard");
    let pictured = false;
    const seen = await watch(page, async seen => {
      if (!pictured && seen.at(-1)?.text === LIT[2]) { pictured = true; assert.equal(await written(), before, "the answer itself is not touched while it is lit"); await shot("1-lit-sentence"); }
      return seen.length > 1 && !(await speaking(page));
    });
    // 1. Each sentence she says is lit where it is written, in the order she says it; code is never lit.
    // (A long sentence she says in two breaths is lit in those two parts.)
    assert.equal(seen.map(now => now.text).filter(Boolean).join(" "), LIT.join(" "), "the sentences were not lit one after the other");
    assert.ok(seen.filter(now => now.text).length >= LIT.length, "more than one sentence was lit at a time");
    assert.ok(seen.every(now => !now.text || now.answer && !now.draft), "what is lit stands in the answer");
    assert.equal(seen[0].text, null);
    assert.equal(await lit(page), null, "nothing stays lit when she has finished");
    assert.equal(await written(), before);
    assert.deepEqual((await under(page)).slice(0, 2), ["Listen", "Copy"]);

    // 2. Stopped in her first sentence there is nothing to go on from: Replay, as before.
    await page.evaluate(() => { rig.made.length = 0; });
    await page.locator("#messages .message:last-child .message-listen").click();
    await page.waitForFunction(() => [...(CSS.highlights.get("read-along") ?? [])].length > 0);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelector("#messages").dataset.speechStream === "interrupted");
    assert.equal(await lit(page), null, "nothing is lit once she is stopped");
    assert.deepEqual((await under(page)).slice(0, 2), ["Replay", "Copy"]);
    assert.equal(await hint(page), "She stopped speaking. Press Replay to hear it from the start.");

    // 3. Stopped further on: Read on goes on with the sentence she was in, Replay begins again.
    await page.locator("#messages .message:last-child .message-listen").click();
    await page.waitForFunction(text => [...(CSS.highlights.get("read-along") ?? [])][0]?.toString().includes(text), "Boil the water");
    const first = await page.evaluate(() => rig.made[0]);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelector("#messages").dataset.speechStream === "interrupted");
    assert.deepEqual((await under(page)).slice(0, 3), ["Read on", "Replay", "Copy"]);
    assert.equal(await hint(page), "She stopped speaking. Press Read on to hear the rest.");
    await shot("2-read-on");
    await page.evaluate(() => { rig.made.length = 0; });
    await page.locator("#messages .message:last-child .message-listen").click();
    assert.equal(await hint(page), "", "the line about the stop goes when she reads on");
    const rest = await watch(page, async seen => seen.length > 1 && !(await speaking(page)));
    const made = await page.evaluate(() => rig.made.slice());
    assert.ok(!made.join(" ").includes("Tea comes from one plant"), "Read on began at the start again");
    assert.ok(made[0].startsWith("1. Boil the water."), `she goes on with the sentence she was in, not: ${made[0]}`);
    assert.ok(made[0].length <= 80, "the first passage after Read on is as short as the first of an answer");
    const litRest = rest.map(now => now.text).filter(Boolean);
    assert.deepEqual(litRest.slice(-3), LIT.slice(-3), "after Read on the right sentences are lit");
    assert.ok(!litRest.includes(LIT[0]), "a sentence she did not say again was lit");
    assert.deepEqual((await under(page)).slice(0, 2), ["Listen", "Copy"]);
    // Replay beside Read on.
    await page.locator("#messages .message:last-child .message-listen").click();
    await page.waitForFunction(text => [...(CSS.highlights.get("read-along") ?? [])][0]?.toString().includes(text), "Boil the water");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelector("#messages").dataset.speechStream === "interrupted");
    await page.evaluate(() => { rig.made.length = 0; });
    await page.locator("#messages .message:last-child .message-replay").click();
    await page.waitForFunction(() => rig.made.length > 0);
    assert.equal(await page.evaluate(() => rig.made[0]), first, "Replay reads from the start");
    assert.equal((await under(page))[0], "Stop");
    await page.keyboard.press("Escape");

    // 4. A long answer: the chat goes to where she reads, and stays with her voice.
    await ask(page, say, "tell me how to plan a small garden, at length please", LONG, { tone: .012 }); await settled(page);
    await page.evaluate(() => document.querySelector("#workspace-body").scrollTo(0, 1e6));
    const bottom = (await page.evaluate(() => document.querySelector("#workspace-body").scrollTop));
    assert.ok(bottom > 200, "this answer does not fill the window, so nothing would have to move");
    await page.locator("#messages .message:last-child .message-listen").click();
    let away = null;
    const followed = await watch(page, async seen => {
      // Half way, the owner scrolls back up to read something else.
      if (!away && seen.filter(now => now.text).length === 16) { await page.evaluate(() => document.querySelector("#workspace-body").scrollTo(0, 0)); away = seen.length; }
      return seen.length > 1 && !(await speaking(page));
    });
    const shownOnes = followed.slice(0, away).filter(now => now.text);
    assert.ok(shownOnes.length >= 12, "too little was lit to judge");
    // A sentence is caught while the chat is still on its way to it; no more than that.
    assert.ok(shownOnes.filter(now => !now.inSight).length <= 3, `she read out of sight: ${shownOnes.filter(now => !now.inSight).map(now => now.text).join(" | ")}`);
    assert.ok(Math.max(...shownOnes.map(now => now.top)) > 150, "the chat never moved on with her voice");
    const after = followed.slice(away + 1).filter(now => now.text);
    assert.ok(after.length >= 4, "she stopped reading when the owner scrolled away");
    assert.ok(after.every(now => now.top === 0), "the chat was pulled back to her voice after the owner had scrolled away");
    assert.deepEqual(errors, []);
    await page.close();
  }

  // ── She reads by herself, while she is still writing ───────────────────────
  {
    const { page, say, shot, errors } = await app.open({ viewport: { width: 1396, height: 889 } }, { init, storage: { "athena.voice.settings.v1": JSON.stringify({ autoSpeak: true }), "athena-aegis.quick-replies.v1": "off", "athena.graphics.v1": "light" } });
    await page.evaluate(() => document.querySelector("#new-chat").click());
    await ask(page, say, "why does green tea taste so different from black tea", MIXED, { every: 90, tone: .03 });
    let pictured = false, ended = null;
    const seen = await watch(page, async seen => {
      const writing = await page.evaluate(() => !!document.querySelector(".message-pending"));
      if (!writing && ended === null) ended = seen.length;
      if (!pictured && writing && seen.at(-1)?.draft) { pictured = true; await shot("3-lit-while-writing"); }
      return seen.length > 1 && !writing && !(await speaking(page));
    });
    // 5. While she writes, the sentence she says is lit in what is written so far; afterwards in the answer.
    assert.equal(seen.map(now => now.text).filter(Boolean).join(" "), LIT.join(" "), "read by herself, the sentences were not lit one after the other");
    assert.ok(seen.some(now => now.draft), "nothing was lit while she was still writing");
    assert.ok(seen.slice(ended + 1).filter(now => now.text).every(now => now.answer), "once written out, the answer itself is lit");
    assert.ok(seen.slice(ended + 1).filter(now => now.text).length >= 2, "she had finished reading before she finished writing, so the handover was not seen");

    // 6. An answer she reads by herself has Stop under it, and Read on after a stop.
    await ask(page, say, "and how long should black tea be left in the pot", MIXED, { every: 4, tone: .03 }); await settled(page);
    await page.waitForFunction(text => [...(CSS.highlights.get("read-along") ?? [])][0]?.toString().includes(text), "Boil the water");
    assert.equal((await under(page))[0], "Stop", "the answer she is reading by herself has no Stop under it");
    await page.locator("#messages .message:last-child .message-listen").click();
    await page.waitForFunction(() => document.querySelector("#messages").dataset.speechStream === "interrupted");
    assert.deepEqual((await under(page)).slice(0, 3), ["Read on", "Replay", "Copy"]);
    await page.evaluate(() => { rig.made.length = 0; });
    await page.locator("#messages .message:last-child .message-listen").click();
    await page.waitForFunction(() => rig.made.length > 0);
    assert.ok((await page.evaluate(() => rig.made[0])).startsWith("1. Boil the water."), "Read on after an answer read by herself");
    await page.keyboard.press("Escape");
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("read along: ok");
} finally { await app.close(); }
