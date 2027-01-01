// VOICE-TURNS-1 browser proof: what her voice does when the owner does something
// while she reads aloud. One voice at a time, quiet at once when she is stopped,
// nothing heard afterwards, and the next answer read whole.
// Usage: NODE_PATH=$(npm root -g) node tests/voice-turns-browser.mjs [folder]
// A stand-in writes the answers and a stand-in voice plays a tone as long as the
// words. Every sound that starts, ends or is cut is written down with its time.
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";
import { speechText } from "../ui/voice.mjs";

const BIRDS = "Birds find their way in three ways, and they use all of them together on a long flight. First, they watch the sun by day and the stars by night. Second, they feel the pull of the Earth's magnetic field, like a compass in their head. Third, young birds follow the older ones along the coast, and later they remember what a place looks and smells like.";
const BREAD = "Bread needs four things, and none of them is hard to find in a kitchen. Mix flour, water, salt and a little yeast, and knead the dough until it is smooth. Let it rise under a cloth for an hour, until it has doubled. Then bake it in a hot oven until the crust is brown and it sounds hollow when you knock on it.";
const PLASTER = "No. Paint over damp plaster peels within weeks, because the water behind it has nowhere to go and pushes the paint off the wall.";
const TIDES = "The sea rises and falls twice a day because the Moon pulls on the water. The side of the Earth that faces the Moon gets a bulge of water, and so does the far side. As the Earth turns, a coast moves through both bulges. When the Sun and the Moon pull in one line, the tides are at their highest.";
const SHORT = "An egg takes six minutes for a soft yolk. Start the clock when the water boils again.";
const TABLE = "Here are the two side by side.\n\n| Feature | Small car | Van |\n| :--- | :--- | :--- |\n| **Seats** | Four | Seven |\n| **Parking** | Easy in town | Needs a wide space |\n\nPick the van only if you need the seats.";
const CRUST = "If you want bread with a crisp crust and a soft middle, bake it in a heavy pot with the lid on for the first half hour. The steam stays in the pot. Take the lid off for the last ten minutes, and let the loaf cool on a rack before you cut it.";
const warmed = [];
const native = command => {
  if (command === "athena_voice_status") return { available: true, reason: "Test" };
  if (command === "athena_voice_warm") { warmed.push(Date.now()); return null; }
  throw new Error("Not in this stand-in");
};
const app = await launch(process.argv[2] ?? "/tmp/voice-turns", { args: ["--autoplay-policy=no-user-gesture-required"], native });
const init = () => {
  const core = globalThis.__TAURI__.core, invoke = core.invoke;
  // `letter`: ms her voice needs for each letter it makes, `tone`: seconds of sound a letter (a real voice: 14 and .065).
  const rig = globalThis.rig = { replies: [], made: [], heard: [], log: [], overlap: 0, active: 0, slow: 0, every: 25, letter: 0, tone: .011 };
  const wait = ms => new Promise(done => setTimeout(done, ms)), note = (kind, more) => rig.log.push({ at: performance.now(), kind, ...more });
  core.invoke = async (command, args) => {
    if (command === "cancel_generation") { rig.cancelled = true; return null; }
    if (command === "athena_speak") {
      const id = rig.made.push({ text: args.text, pace: args.pace }); await wait(rig.slow + 150 + rig.letter * args.text.length);
      const rate = 8000, length = Math.round(rate * args.text.length * rig.tone), wav = new DataView(new ArrayBuffer(44 + length * 2)), put = (at, word) => [...word].forEach((letter, i) => wav.setUint8(at + i, letter.charCodeAt(0)));
      put(0, "RIFF"); wav.setUint32(4, 36 + length * 2, true); put(8, "WAVEfmt "); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true); wav.setUint32(24, rate, true); wav.setUint32(28, rate * 2, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true); put(36, "data"); wav.setUint32(40, length * 2, true);
      for (let i = 0; i < length; i++) wav.setInt16(44 + i * 2, Math.sin(i * .2) * 6000, true);
      // The first sample carries which passage this is, so a sound can be named by its words.
      wav.setInt16(44, id, true);
      return [...new Uint8Array(wav.buffer)];
    }
    if (command !== "qwen_chat_stream") return invoke(command, args);
    const reply = rig.replies.shift() ?? { content: "I have nothing more to say." }; rig.cancelled = false; note("asked");
    for (let at = 0, sent = 0; at < reply.content.length + 8; at += 8) {
      await wait(rig.every); if (rig.cancelled) throw "Generation cancelled";
      const free = at >= reply.content.length ? reply.content.length : reply.content.lastIndexOf(" ", at - 96) + 1; if (free > sent) { args.onEvent.onmessage({ kind: "delta", text: reply.content.slice(sent, free) }); sent = free; note("wrote", { to: sent }); }
    }
    return { ...reply };
  };
  const words = new WeakMap(), live = new Set(), decode = BaseAudioContext.prototype.decodeAudioData, start = AudioBufferSourceNode.prototype.start, stop = AudioBufferSourceNode.prototype.stop;
  BaseAudioContext.prototype.decodeAudioData = function (bytes, ...rest) { const id = new DataView(bytes).getInt16(44, true); return decode.call(this, bytes, ...rest).then(buffer => { words.set(buffer, rig.made[id - 1]); return buffer; }); };
  const gone = (node, kind) => { if (!live.delete(node)) return; rig.active = live.size; note(kind); };
  AudioBufferSourceNode.prototype.start = function (...rest) {
    const passage = words.get(this.buffer);
    if (passage) {
      const at = performance.now();
      // Two voices: another passage has more than a moment left when this one begins.
      for (const other of live) rig.overlap = Math.max(rig.overlap, other.ends - at);
      this.ends = at + this.buffer.duration * 1000; live.add(this); rig.active = live.size; rig.heard.push(passage); note("sound", { text: passage.text });
      this.addEventListener("ended", () => gone(this, "ended"));
    }
    return start.apply(this, rest);
  };
  AudioBufferSourceNode.prototype.stop = function (...rest) { this.ends = performance.now(); gone(this, "cut"); return stop.apply(this, rest); };
};
try {
  const { page, shot, errors } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { init, storage: { "athena.voice.settings.v1": JSON.stringify({ autoSpeak: true }), "athena-aegis.quick-replies.v1": "off" } });
  await page.evaluate(() => { for (const kind of [WebGLRenderingContext, WebGL2RenderingContext]) for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) kind.prototype[name] = () => {}; });
  const stream = () => page.evaluate(() => document.querySelector("#messages").dataset.speechStream);
  const speaking = on => page.waitForFunction(on => (document.querySelector("#messages").dataset.speechStream === "speaking") === on, on, { timeout: 30_000, polling: 20 });
  const written = () => page.waitForFunction(() => document.querySelector("#cancel-chat").hidden, null, { timeout: 30_000 });
  const sounding = () => page.waitForFunction(() => globalThis.rig.active === 1, null, { timeout: 30_000, polling: 10 });
  const rig = () => page.evaluate(() => { const { made, heard, log, overlap, active } = globalThis.rig; return { made: [...made], heard: [...heard], log: [...log], overlap, active }; });
  const now = () => page.evaluate(() => performance.now());
  const type = async (words, ...replies) => { await page.evaluate(replies => { globalThis.rig.replies.push(...replies); }, replies.map(content => ({ content }))); await page.fill("#prompt", words); await page.press("#prompt", "Enter"); };
  const said = text => speechText(text).text.replace(/\s+/g, " ").trim(), join = heard => heard.map(passage => passage.text).join(" ").replace(/\s+/g, " ").trim();
  // She reads `answer` to its end; the passages heard from `from` on are that answer, every word once.
  const readWhole = async (answer, from, why) => { await speaking(true); await written(); await speaking(false); const r = await rig(); assert.equal(join(r.heard.slice(from)), said(answer), why); return r; };
  // Her voice was cut within a quarter of a second of `at`. Gives the number of passages that had begun by then.
  const cutWithin = async (at, why) => { await page.waitForTimeout(260); const r = await rig(), cut = r.log.find(e => e.at >= at - 60 && e.kind === "cut"); assert.ok(cut && cut.at - at < 250, `${why}: her voice stopped ${cut ? `${Math.round(cut.at - at)} ms` : "never"} after it`); return r.log.filter(e => e.kind === "sound" && e.at < cut.at).length; };
  const staysQuiet = async (ms, why) => { const before = (await rig()).heard.length; await page.waitForTimeout(ms); const r = await rig(); assert.equal(r.heard.length, before, `${why}: a passage began after she was stopped`); assert.equal(r.active, 0, `${why}: she is still heard`); assert.notEqual(await stream(), "speaking", `${why}: the screen says she speaks`); };
  // She has written the whole answer and is in the middle of reading it.
  const midAnswer = async (words, answer) => { await type(words, answer); await speaking(true); await written(); await sounding(); await page.waitForTimeout(500); assert.equal(await stream(), "speaking"); };
  const fresh = async () => { await page.click("#new-chat"); await page.waitForTimeout(200); };

  // VOICE-WARM-1: with answers read aloud, her voice is asked to load when the app starts, once.
  await page.waitForTimeout(300); assert.equal(warmed.length, 1, "Her voice is loaded ahead of the first answer");

  // 1. A new question while she speaks: quiet at once, then the new answer and nothing of the old.
  await midAnswer("tell me how birds find their way", BIRDS); let at = await now();
  await type("and how do I bake bread", BREAD); let from = await cutWithin(at, "A new question");
  await readWhole(BREAD, from, "After a new question she reads the new answer whole and no more of the old one");

  // 2. Try again while she speaks.
  await fresh(); await midAnswer("tell me why the sea has tides", TIDES);
  await page.evaluate(replies => { globalThis.rig.replies.push(...replies); }, [{ content: BIRDS }]);
  await page.locator("button.message-action", { hasText: "Try again" }).last().click();
  at = await now(); await page.locator("#again-ways button").first().click(); from = await cutWithin(at, "Try again");
  await readWhole(BIRDS, from, "After Try again she reads the new answer whole");

  // 3. A changed question: she reads on while it is being changed, and is quiet once it is sent.
  await fresh(); await midAnswer("tell me how to bake bread", BREAD);
  await page.locator("button.message-action", { hasText: "Edit" }).last().click(); await page.waitForTimeout(150);
  await page.fill("#prompt", "tell me about tides instead"); await page.evaluate(replies => { globalThis.rig.replies.push(...replies); }, [{ content: TIDES }]);
  assert.equal(await stream(), "speaking", "She reads on while a question is being changed");
  at = await now(); await page.press("#prompt", "Enter"); from = await cutWithin(at, "A changed question");
  await readWhole(TIDES, from, "The answer to the changed question is read whole");

  // 4. A new chat while she speaks.
  await fresh(); await midAnswer("tell me how birds find their way once more", BIRDS);
  at = await now(); await page.click("#new-chat"); await cutWithin(at, "A new chat"); await staysQuiet(1500, "In a new chat");

  // 5. The button under an older answer: only that answer is heard from then on.
  await type("how long for an egg", SHORT); await readWhole(SHORT, (await rig()).heard.length, "A short answer is read whole");
  await midAnswer("and tell me about the tides", TIDES); at = await now();
  await page.locator("button.message-listen").first().click(); from = await cutWithin(at, "The button under another answer");
  await speaking(true); await speaking(false);
  assert.equal(join((await rig()).heard.slice(from)), said(SHORT), "After the button under an older answer only that answer is heard");

  // 6. Stop in the pause between two passages, while the next one is still being made: it is never heard.
  await fresh(); await page.evaluate(() => { globalThis.rig.slow = 3000; });
  await type("tell me how to bake bread again", BREAD); await speaking(true); await written();
  from = (await rig()).heard.length;
  await page.waitForFunction(from => globalThis.rig.heard.length > from && globalThis.rig.active === 0, from, { timeout: 30_000, polling: 10 });
  assert.equal(await stream(), "speaking", "Between two passages she is still reading");
  await page.click("#read-aloud"); await staysQuiet(4500, "After Stop speaking in a pause");
  await page.evaluate(() => { globalThis.rig.slow = 0; });

  // 7. Escape stops her voice as the button does, and that press does nothing else.
  await fresh(); await midAnswer("tell me why the sea has tides once more", TIDES);
  const view = await page.evaluate(() => document.querySelector("#olympus").dataset.view);
  await page.locator("#prompt").focus(); at = await now(); await page.keyboard.press("Escape");
  await cutWithin(at, "Escape");
  // The line under the box names the button that is really there now: Replay when she was
  // stopped in her first sentence, Read on (READ-ON-1) when she was past it.
  const under = (await page.locator("button.message-listen").last().textContent()).trim();
  assert.ok(["Replay", "Read on"].includes(under), `After Escape the button under her answer says ${under}`);
  assert.equal(await page.getByText(under === "Replay" ? "She stopped speaking. Press Replay to hear it from the start." : "She stopped speaking. Press Read on to hear the rest.").count(), 1);
  await staysQuiet(1200, "After Escape");
  assert.equal(await page.evaluate(() => document.querySelector("#olympus").dataset.view), view, "Escape that stops her voice leaves the chat open");
  assert.match(await page.evaluate(() => [...document.querySelectorAll("#messages .message-content")].at(-1).textContent), /Moon pulls on the water/, "Her answer stays on the screen");
  await shot("after-escape");
  // REPLAY-LINE-2: the line that names Replay goes with its chat. Stopped inside a chat, then at once
  // a new chat or the main screen: no Replay is there to press, and the line is gone.
  const replayLine = () => page.getByText(/Press (?:Replay to hear it from the start|Read on to hear the rest)\./).count();
  for (const [leave, why] of [["#new-chat", "a new chat"], ["#oly-home", "the main screen"]]) {
    await fresh(); await midAnswer(`tell me about the tides, for ${why}`, TIDES);
    await page.locator("#prompt").focus(); await page.keyboard.press("Escape"); await page.waitForTimeout(200);
    assert.equal(await replayLine(), 1, "Stopped inside a chat, the line names the button under her answer");
    await page.click(leave); await page.waitForTimeout(200);
    assert.notEqual(await page.evaluate(() => document.querySelector("#olympus").dataset.view), "chat");
    assert.equal(await replayLine(), 0, `The line that names the button is gone on ${why}`);
    assert.equal(await page.evaluate(() => document.querySelector("#composer-hint").textContent), "");
  }

  // 8. A new speed in the middle of an answer: her next passage has it, and every passage is still heard once.
  await fresh(); await type("tell me how birds find their way a last time", BIRDS); await speaking(true); await sounding();
  from = (await rig()).heard.length - 1; const before = (await rig()).heard.at(-1).pace;
  await page.evaluate(() => document.querySelector("#voice-pace").click());
  let r = await readWhole(BIRDS, from, "With a new speed every passage is still heard once");
  const paces = r.heard.slice(from).map(passage => passage.pace);
  assert.ok(paces.length >= 3, "The answer has passages after the one that was sounding");
  assert.ok(paces.slice(1).every(pace => pace > before), `From her next passage on she speaks at the new speed: ${paces}`);

  // 9. A table is read row by row, each value with the name of its column.
  await fresh(); await type("compare a small car and a van", TABLE);
  r = await readWhole(TABLE, (await rig()).heard.length, "A table is read whole");
  assert.match(join(r.heard), /Seats\. Small car: Four\. Van: Seven\. Parking\. Small car: Easy in town\. Van: Needs a wide space\./);

  // 10. SPEAK-SOONER-1: a long first sentence. She begins with its first part, before the
  // sentence has been written to its end, and then says the rest of it and whole sentences.
  await fresh(); await type("how do I get a crisp crust", CRUST);
  r = await readWhole(CRUST, (await rig()).heard.length, "An answer with a long first sentence is read whole");
  let asked = r.log.findLast(e => e.kind === "asked").at, parts = r.log.filter(e => e.kind === "sound" && e.at > asked);
  assert.equal(parts[0].text, "If you want bread with a crisp crust and a soft middle,");
  assert.equal(parts[1].text, "bake it in a heavy pot with the lid on for the first half hour.");
  assert.ok(!parts.slice(2).some(part => part.text.endsWith(",")), "With more written than she has said, she takes no breath in the middle of a later sentence");
  const sentence = r.log.find(e => e.kind === "wrote" && e.at > asked && e.to >= CRUST.indexOf(". ") + 1).at, made = r.made.find(passage => passage.text === parts[0].text);
  assert.ok(made, "Her first part was asked of her voice"); console.log(`A long first sentence: first sound ${Math.round(parts[0].at - asked)} ms after the question; the sentence was written to its end after ${Math.round(sentence - asked)} ms`);

  // 11. The writing is slower than her voice: she says each part as soon as it is there, every word once.
  await fresh(); await page.evaluate(() => { globalThis.rig.every = 220; }); await type("and how do tides work, slowly", TIDES);
  r = await readWhole(TIDES, (await rig()).heard.length, "With slow writing every word is still said once");
  await page.evaluate(() => { globalThis.rig.every = 25; });
  asked = r.log.findLast(e => e.kind === "asked").at; parts = r.log.filter(e => e.kind === "sound" && e.at > asked);
  assert.ok(parts.some(part => part.text.endsWith(",")), `Fallen silent, she goes on with the next part of a sentence: ${parts.map(part => part.text).join(" | ")}`);

  // 12. FIRST-GAP-1: an answer that begins with "No." With a voice that takes as long as a real one
  // (14 ms to make a letter, 65 ms to say it), the first part of the next sentence comes along (OWN-PACE-1):
  // she is not silent for seconds after her first word.
  await fresh(); await page.evaluate(() => { Object.assign(globalThis.rig, { letter: 14, tone: .065 }); }); await type("should I paint over damp plaster", PLASTER);
  r = await readWhole(PLASTER, (await rig()).heard.length, "An answer that begins with one word is read whole");
  await page.evaluate(() => { Object.assign(globalThis.rig, { letter: 0, tone: .011 }); });
  asked = r.log.findLast(e => e.kind === "asked").at; parts = r.log.filter(e => e.kind === "sound" && e.at > asked);
  assert.deepEqual(parts.slice(0, 2).map(part => part.text), ["No. Paint over damp plaster peels within weeks,", "because the water behind it has nowhere to go and pushes the paint off the wall."]);
  const silent = parts[1].at - parts[0].at - parts[0].text.length * 65;
  assert.ok(silent < 600, `After "No. …" she goes on within a second: ${Math.round(silent)} ms of silence`); console.log(`After "No. …": ${Math.round(silent)} ms until her next words`);

  // 13. VOICE-ASKS-1: "wait" and "go on" while she is still writing. She writes on, stays quiet, and
  // reads the rest once it is all there, from the sentence she was in.
  await fresh(); await page.evaluate(() => { globalThis.rig.every = 120; }); from = (await rig()).heard.length;
  await type("how do tides work, slowly once more", TIDES); await page.waitForFunction(from => globalThis.rig.heard.length >= from + 2, from, { timeout: 30_000, polling: 10 });
  assert.ok(await page.isVisible("#cancel-chat"), "She is still writing");
  at = await now(); await type("wait"); const paused = await cutWithin(at, "Wait"); await staysQuiet(600, "While she waits"); await type("go on"); await written(); await speaking(true); await speaking(false);
  await page.evaluate(() => { globalThis.rig.every = 25; });
  r = await rig(); const before13 = join(r.heard.slice(from, paused)), after13 = join(r.heard.slice(paused));
  assert.ok(said(TIDES).startsWith(before13) && said(TIDES).endsWith(after13) && said(TIDES).indexOf(after13) <= before13.length + 1, `Nothing is left out after "go on": ${before13} || ${after13}`);

  assert.equal(warmed.length, 1, "Her voice is asked to load once");
  assert.ok(r.overlap < 60, `She never speaks with two voices: ${Math.round(r.overlap)} ms of overlap`);
  assert.deepEqual(errors, []);
  console.log(`Voice turns proof passed: ${r.heard.length} passages heard, ${r.made.length} made, longest overlap ${Math.round(Math.max(0, r.overlap))} ms`);
} finally { await app.close(); }
