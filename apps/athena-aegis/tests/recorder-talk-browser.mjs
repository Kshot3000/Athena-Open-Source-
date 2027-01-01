// RECORDING-TALK-1 browser proof: whole conversations about voice recordings in
// the real app. The recordings are real sound in the window's own database; her
// model is a stand-in that answers one fixed sentence, so nothing of what is
// checked here can come from it.
// Usage: NODE_PATH=$(npm root -g) node tests/recorder-talk-browser.mjs [folder]   ONLY=pc,phone
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { leaveView } from "./open-ability.mjs";

const saved = [], asked = [], LINES = ["Pick up the cake on Saturday morning.", "And the code for the garage is four seven one one."];
const app = await launch(resolve(process.argv[2] ?? "/tmp/recorder-talk"), { args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
  answer: said => { asked.push(said); return "HER MODEL ANSWERED"; },
  native(command, args) {
    if (command === "athena_hearing_status") return { available: true, reason: "" }; if (command === "athena_languages") return { ready: true, speaks: [] }; if (/^athena_(hearing|languages)_warm$/.test(command)) return null;
    if (/^athena_hear(_in)?$/.test(command)) return command === "athena_hear" ? "" : { text: "" }; if (command === "save_made_file") { saved.push({ name: args.name, bytes: Buffer.from(args.data, "base64") }); return args.name; } throw new Error("Not in this stand-in");
  } });
/** Three recordings: two with words, one that nobody has written down. */
const SEED = lines => {
  if (localStorage.getItem("athena.recordings.v1")) return; const now = Date.now(), one = (id, name, first, back, seconds) => ({ id, name, first, at: now - back, seconds, cuts: [] });
  localStorage.setItem("athena.recordings.v1", JSON.stringify({ v: 1, recordings: [one("aaa", "Party list", lines[0], 6e4, 12), one("bbb", "", "Call the dentist about Friday.", 2 * 864e5, 8), one("ccc", "Piano lesson", "", 9 * 864e5, 6)] }));
  const wav = seconds => { const rate = 8000, many = seconds * rate, view = new DataView(new ArrayBuffer(44 + many * 2)), put = (at, text) => [...text].forEach((c, nr) => view.setUint8(at + nr, c.charCodeAt(0))); put(0, "RIFF"); view.setUint32(4, 36 + many * 2, true); put(8, "WAVEfmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true); put(36, "data"); view.setUint32(40, many * 2, true); for (let i = 0; i < many; i++) view.setInt16(44 + i * 2, 6000 * Math.sin(i / 6) * Math.abs(Math.sin(i / 3000)), true); return new Blob([view.buffer], { type: "audio/wav" }); };
  const peaks = seconds => Uint8Array.from({ length: seconds * 20 }, (_, nr) => 60 + 60 * Math.abs(Math.sin(nr / 7)));
  const asking = indexedDB.open("athena-recordings", 1); asking.onupgradeneeded = () => asking.result.createObjectStore("sounds");
  asking.onsuccess = () => { const sounds = asking.result.transaction("sounds", "readwrite").objectStore("sounds"), who = "owner";
    for (const [id, seconds, said] of [["aaa", 12, [[0, 5, lines[0]], [6, 11, lines[1]]]], ["bbb", 8, [[0, 5, "Call the dentist about Friday."]]], ["ccc", 6, null]]) { sounds.put(wav(seconds), `${who}/${id}/00000`); sounds.put({ peaks: peaks(seconds), lines: (said ?? []).map(([t, end, text]) => ({ t, end, text })), heard: said ? seconds : 0 }, `${who}/${id}/about`); } };
};
const wanted = process.env.ONLY?.split(",");
try {
  for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => !wanted || wanted.includes(size))) {
    saved.length = asked.length = 0; const { page, errors, shot, say, lastReply, context } = await app.open(options, { init: `(${SEED})(${JSON.stringify(LINES)})` });
    const part = name => `#recorder [data-rec=${name}]`, text = name => page.textContent(part(name)), close = async () => { await leaveView(page, "recorder"); await page.waitForSelector("#recorder", { state: "hidden" }); };
    const answers = async (words, wants) => { const before = await page.locator("#messages .message").count(); await say(words); await page.waitForFunction(before => document.querySelectorAll("#messages .message").length >= before + 2, before); let got = ""; for (let nr = 0; nr < 40; nr++) { got = await lastReply(); if (wants.test(got)) break; await page.waitForTimeout(100); } assert.match(got, wants, `${size}: “${words}”`); };
    const opened = async name => { await page.waitForSelector(`${part("one")}:not([hidden])`); await page.waitForFunction(([where, name]) => document.querySelector(where).value === name, [part("name"), name]); };

    await answers("what did I say in my last recording", /Party list.*Pick up the cake on Saturday morning\. And the code/s); assert.equal(await page.isVisible("#recorder"), false, "the answer stands in the chat"); await shot(`${size}-read`);
    await answers("which recording mentions the garage code", /Party list.*0:06.*four seven one one/s); await shot(`${size}-found`);
    await answers("play it", /Here is/); await opened("Party list"); await page.waitForFunction(where => document.querySelector(where).getAttribute("aria-pressed") === "true", part("play")); await page.waitForTimeout(500); assert.match(await text("at"), /^0:0[5-9]$/, "it starts where the words are"); await close();
    await answers("rename it to Party plans", /It is called “Party plans” now\./); await answers("undo that", /It is “Party list” again\./);
    await answers("how many recordings do I have", /You have 3 recordings, 26 seconds in all/); await answers("list my recordings", /Party list.*Call the dentist about Friday.*Piano lesson/s); await shot(`${size}-list`);
    await answers("save my last recording as mp3", /Saved as Party list\.wav\. It is a WAV file, because I can't make MP3 files\./); assert.equal(saved.at(-1).name, "Party list.wav"); assert.equal(saved.at(-1).bytes.toString("latin1", 0, 4), "RIFF"); assert.ok(saved.at(-1).bytes.length > 12 * 20000);
    await answers("save the words of it", /Saved as Party list\.txt\./); assert.match(saved.at(-1).bytes.toString(), /Pick up the cake/); assert.deepEqual(asked, [], "none of it needed her model");

    // A question about it goes to her model, with its words.
    await answers("make a to-do list from my last recording", /HER MODEL ANSWERED/); assert.equal(asked.length, 1); assert.match(asked[0], /Document "Party list" \(Voice recording\)[\s\S]*four seven one one[\s\S]*make a to-do list from my last recording/); assert.match(await page.textContent("#attached-document"), /Party list/); await shot(`${size}-asked`);

    // Deleting waits for a yes, and takes the words out of the chat box too.
    await answers("delete my last recording", /^Shall I delete “Party list”/); await answers("no", /Okay, nothing is deleted\./); await answers("delete my last recording", /^Shall I delete/); await shot(`${size}-delete`); await answers("yes", /“Party list” is deleted\./);
    assert.equal(await page.isVisible("#attached-document"), false); assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("athena.recordings.v1")).recordings.length), 2);
    assert.equal(await page.evaluate(() => new Promise(done => { const open = indexedDB.open("athena-recordings", 1); open.onsuccess = () => { const all = open.result.transaction("sounds").objectStore("sounds").getAllKeys(); all.onsuccess = () => done(all.result.some(key => key.includes("/aaa/"))); }; })), false, "its sound is gone as well");

    // One that was never written down is opened, where that happens.
    await answers("read my piano lesson recording", /I haven't written down “Piano lesson” yet/); await opened("Piano lesson"); await close();
    await answers("trim the dentist recording", /Drag the golden part/); await opened("Call the dentist about Friday"); await page.waitForSelector(`${part("cutting")}:not([hidden])`); assert.equal(await text("play"), "Listen", "the one that was heard before leaves nothing behind"); await shot(`${size}-cut`); await close();

    // It ends by itself.
    await answers("record a voice memo called Rain for 3 seconds", /I'm recording for 3 seconds\. Press Done to stop earlier\./); await page.waitForSelector(`${part("making")}:not([hidden])`); assert.match(await text("said"), /It stops by itself at 0:03\./); await shot(`${size}-timed`);
    await opened("Rain"); assert.match(await text("long"), /^0:0[34]$/); await close(); await answers("stop recording", /Nothing is being recorded right now\./);
    assert.equal(asked.length, 1); assert.deepEqual(errors, []); await context.close(); console.log(`${size}: passes`);
  }
} finally { await app.close(); }
