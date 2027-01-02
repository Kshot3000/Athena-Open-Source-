// MEETING-1 browser proof: a whole meeting in the real app page.
// Usage: NODE_PATH=$(npm root -g) node tests/meeting-browser.mjs [output folder]
// Chromium's test microphone plays one tone for each thing said, and a script
// supplies the words, so this proves the page, not the hearing. For the real
// chain set ATHENA_MIC_WAV to a recording, ATHENA_HEAR to the address of a
// server that takes 16 kHz PCM and answers with its words, and ATHENA_LLM.
import { openAbility } from "./open-ability.mjs";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DESKTOP, PHONE, launch, llm, tooWide } from "./view-harness.mjs";

const SAID = ["Okay, let's start with the launch date.", "Testing is running late, so I think we should move the launch to March 14th.", "Agreed. March 14th it is.", "Priya, can you update the website by Friday?", "Sure, I'll have the website done by Friday.",
  "What about the printing budget? Do we know who pays for it?", "It came to 2,400 dollars last year.", "Nobody knows yet, so let's come back to that.", "The caterer wants forty percent up front, and they need an answer this week.", "I can call the caterer tomorrow morning."];
const NOTES = `[3] DECISION: Move the launch to March 14th
[4] TODO: update the website | Priya | by Friday
[10] TODO: call the caterer | - | tomorrow morning
[6] QUESTION: Who pays the printing budget?
[7] POINT: Printing came to 2,400 dollars last year
[7] POINT: Printing came to 9,900 dollars last year
[9] POINT: The caterer wants forty percent up front`;
function tones() {
  const rate = 16000, length = Math.round(rate * 2.3), data = Buffer.alloc(length * 2), head = Buffer.alloc(44);
  for (let i = 0; i < rate * .9; i++) data.writeInt16LE(Math.round(9000 * Math.sin(i * .17)), (Math.round(rate * .3) + i) * 2);
  head.write("RIFF"); head.writeUInt32LE(36 + data.length, 4); head.write("WAVEfmt ", 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write("data", 36); head.writeUInt32LE(data.length, 40);
  const path = join(mkdtempSync(join(tmpdir(), "athena-mic-")), "tones.wav"); writeFileSync(path, Buffer.concat([head, data])); return path;
}
let turn = 0, broken = false; const files = [];
const real = process.env.ATHENA_HEAR, wav = process.env.ATHENA_MIC_WAV;
const native = async (command, args) => {
  if (command === "athena_hearing_status") return { available: true, engine: "whisper-base.en/sherpa-onnx", reason: "" };
  if (command === "athena_hearing_warm") return null;
  if (command === "athena_hear") {
    const bytes = Uint8Array.from(Object.values(args)); assert.ok(bytes.length > 16000 && bytes.length < 29 * 32000, `${bytes.length} bytes of sound`);
    if (real) return (await fetch(real, { method: "POST", body: bytes })).text();
    if (broken) throw new Error("no hearing"); return SAID[turn++ % SAID.length];
  }
  if (command === "save_made_file") { files.push([args.name, Buffer.from(args.data, "base64")]); return args.name; }
  throw new Error("Not in this stand-in");
};
const answer = prompt => /^Here is part of a meeting/.test(prompt) ? NOTES : /TITLE:/.test(prompt) ? "TITLE: Launch date and open costs\nSUMMARY: The launch moves to March 14th because testing is late. Priya updates the website, and nobody knows yet who pays for printing." : /caterer/.test(prompt.split("Question:")[1]) ? "They want forty percent up front [9]." : "It was not said in this meeting.";
const app = await launch(process.argv[2] ?? "/tmp/meeting", { native, answer, args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-audio-capture=${wav || tones()}${wav ? "%noloop" : ""}`] });
const status = page => page.textContent("[data-meeting=status]"), wait = (page, text, timeout) => page.waitForFunction(text => document.querySelector("[data-meeting=status]").textContent.includes(text), text, { timeout: timeout ?? (llm ? 900_000 : 15_000) });
const lines = page => page.$$eval(".meeting-lines li", nodes => nodes.map(node => node.lastChild.textContent));

if (real) {
  const seconds = (readFileSync(wav).length - 44) / 32000, { page, errors, shot, say, lastReply } = await app.open(DESKTOP, { permissions: ["microphone"] });
  await say("Athena, take notes of this meeting"); await page.waitForSelector("#meeting[open]");
  await page.waitForTimeout(seconds * 500); await shot("real-live"); await page.waitForTimeout(seconds * 500 + 3000);
  await page.click("#meeting [data-meeting=tools] >> text=Finish"); await wait(page, "Your notes are ready"); await shot("real-done");
  const said = await lines(page), notes = await page.innerText(".meeting-notes"); console.log(`${said.join("\n")}\n\n${notes}`);
  await page.click("#meeting [data-meeting=tools] >> text=Save as Word"); await wait(page, "Saved"); writeFileSync(join(app.out, files[0][0]), files[0][1]);
  await page.click("[data-meeting=close]"); await say(process.env.ATHENA_ASK ?? "What did we decide in the meeting?"); await page.waitForFunction(() => !/looking through/.test([...document.querySelectorAll("#messages .message .message-content")].at(-1).textContent), null, { timeout: 900_000 });
  console.log(`\nAsked in chat: ${await lastReply()}`); assert.deepEqual(errors, []); await app.close(); process.exit(0);
}
for (const [label, options] of [["desktop", DESKTOP], ["phone", PHONE]]) {
  turn = 0; broken = false; files.length = 0;
  const { page, errors, calls, shot, say, lastReply } = await app.open(options, { permissions: ["microphone"] });
  await page.evaluate(() => { const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); globalThis.tracks = []; navigator.mediaDevices.getUserMedia = async want => { const stream = await real({ audio: { ...want.audio, noiseSuppression: false, autoGainControl: false } }); tracks.push([want, stream.getTracks()[0]]); return stream; }; });
  const open = () => page.evaluate(() => tracks.filter(([, track]) => track.readyState === "live").length);
  if (label === "desktop") {
    await openAbility(page, "nav-meeting"); await page.waitForSelector("#meeting[open]"); await shot(`${label}-welcome`); assert.equal(await open(), 0, "opening the view leaves the microphone closed");
    await page.click("[data-meeting=start]");
  } else await say("Athena, take notes of this meeting");
  await page.waitForFunction(() => document.querySelectorAll(".meeting-lines li").length >= 3, null, { timeout: 25000 });
  assert.equal(await open(), 1, "one microphone opening, kept between sentences"); assert.equal(await page.evaluate(() => tracks[0][0].audio.echoCancellation), false);
  await page.click("#meeting [data-meeting=tools] >> text=Mark this"); await shot(`${label}-live`);
  // Over every other screen a badge says the microphone is open.
  await page.click("[data-meeting=close]"); assert.equal(await page.isVisible("#meeting-badge"), true); assert.match(await page.textContent("#meeting-badge"), /Taking notes/); await shot(`${label}-badge`);
  if (label === "desktop") { await openAbility(page, "nav-studio"); await page.waitForTimeout(200); assert.equal(await page.evaluate(() => document.querySelector("#studio").contains(document.querySelector("#meeting-badge"))), true); await shot(`${label}-badge-over`); }
  await page.click("[data-badge=open]"); await page.waitForSelector("#meeting[open]"); assert.equal(await page.isVisible("#meeting-badge"), false);
  await page.click("#meeting [data-meeting=tools] >> text=Pause"); await wait(page, "Paused"); assert.equal(await open(), 0, "Pause closes the microphone");
  const held = await page.textContent("[data-meeting=time]"); await page.waitForTimeout(1300); assert.equal(await page.textContent("[data-meeting=time]"), held);
  await page.click("#meeting [data-meeting=tools] >> text=Go on listening"); await page.waitForFunction(() => document.querySelectorAll(".meeting-lines li").length >= 10, null, { timeout: 40000 });
  broken = true; await page.waitForSelector(".meeting-gap", { state: "attached" }); // What was not heard is shown as missing.
  await page.click("#meeting [data-meeting=tools] >> text=Finish"); assert.equal(await open(), 0); await wait(page, "Your notes are ready");
  const said = await lines(page); assert.deepEqual(said.slice(0, 10), SAID); assert.equal(said.filter(line => line === "This could not be heard.").length, 1);
  if (label === "phone") { await shot(`${label}-notes`); await page.click("[data-meeting=tab-words]"); await shot(`${label}-words`); await page.click("[data-meeting=tab-notes]"); } else await shot(`${label}-notes`);
  const notes = await page.innerText(".meeting-notes"); assert.match(notes, /Launch date and open costs/); assert.match(notes, /Move the launch to March 14th/); assert.match(notes, /Priya/); assert.doesNotMatch(notes, /9,900/, "a figure nobody said is left out");
  await page.click(".meeting-notes [data-kind=decision] .meeting-when"); assert.match(await page.textContent(".meeting-lines [data-here]"), /March 14th/); if (label === "phone") await page.click("[data-meeting=tab-notes]");
  await page.check(".meeting-notes input[type=checkbox] >> nth=0"); await page.click("[role=textbox][aria-label=Title]"); await page.keyboard.press("Control+End"); await page.keyboard.type(", spring"); await page.keyboard.press("Enter");
  await page.fill("#meeting-ask", "What does the caterer want?"); await page.press("#meeting-ask", "Enter"); await page.waitForSelector(".meeting-answer .meeting-when"); assert.match(await page.textContent(".meeting-answer"), /forty percent up front/); await shot(`${label}-answer`);
  await page.click("#meeting [data-meeting=tools] >> text=Save as Word"); await wait(page, "Saved Launch date and open costs, spring.docx"); assert.equal(files[0][1].subarray(0, 2).toString(), "PK"); writeFileSync(join(app.out, `${label}.docx`), files[0][1]);
  // A phone keeps the rest behind More, so the notes have most of the screen.
  const more = async () => { if (label !== "phone") return; assert.equal(await page.isVisible("#meeting [data-meeting=tools] >> text=Delete"), false); await page.click("#meeting .meeting-more"); assert.equal(await page.getAttribute("#meeting .meeting-more", "aria-expanded"), "true"); };
  const share = await page.evaluate(() => document.querySelector(".meeting-paper").getBoundingClientRect().height / innerHeight);
  if (label === "phone") assert.ok(share > .6, `the notes have ${share.toFixed(2)} of the screen`); else assert.equal(await page.isVisible("#meeting .meeting-more"), false);
  assert.ok(await page.$$eval(".meeting-notes .meeting-when", nodes => nodes.every(node => node.getBoundingClientRect().height < 34)), "a time is a small mark");
  await more(); await page.waitForTimeout(250); await shot(`${label}-more`);
  await page.click("#meeting [data-meeting=tools] >> text=Save as text"); await page.waitForFunction(() => /\.md/.test(document.querySelector("[data-meeting=status]").textContent)); assert.match(files[1][1].toString(), /## Decisions[\s\S]*## To do[\s\S]*Priya[\s\S]*## What was said/);
  assert.deepEqual(await tooWide(page, "#meeting *:not(canvas):not(.sr-only)"), []);
  // Kept over a restart, and answered from the chat.
  await page.reload(); await page.waitForTimeout(900); await say("What does the caterer want from the meeting?"); await page.waitForFunction(() => /forty percent/.test([...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent ?? "")); assert.match(await lastReply(), /\(\d:\d\d\)/); assert.equal(await page.locator("#meeting[open]").count(), 0, "the answer stands in the chat, with no page over it");
  await say("show me the meeting notes"); await page.locator("#meeting[open]").waitFor();
  await page.click("[role=textbox][aria-label=Title]"); await page.keyboard.press("Escape"); await more(); await page.click("#meeting [data-meeting=tools] >> text=Delete"); await page.click("#meeting [data-meeting=tools] >> text=Delete for good?"); await wait(page, "Deleted"); assert.equal(await page.evaluate(() => localStorage.getItem("athena.meetings.v1")), "[]");
  assert.ok(!calls.some(([command]) => /save.*sound|wav/i.test(command))); assert.deepEqual(errors, []);
  if (label === "phone") { await page.evaluate(() => { document.querySelector("#meeting").close(); }); }
  console.log(`${label}: started, paused, finished, noted, asked, saved and deleted`);
}
await app.close();
console.log(`Meeting notes: every check passed. Captures are in ${app.out}`);
