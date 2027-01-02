// MEETING-REAL-1 browser proof: a meeting begun, paused, marked and ended by
// saying so, its notes asked about, put right, sent and deleted in the chat
// and in the field of the page, on a PC and on a phone. Chromium's test
// microphone plays tones and a script supplies the words.
// Usage: NODE_PATH=$(npm root -g) node tests/meeting-real-browser.mjs [folder]
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const SAID = ["Okay everyone, let's start with the budget.", "Bob will call the plumber on Monday.", "Hey Athena, mark that.", "The gray paint costs 340 dollars.", "We agreed to keep the white tiles.", "Do we need a permit for the sink?"], turns = {};
const NOTES = "[2] TODO: call the plumber | Bob | Monday\n[4] DECISION: Keep the white tiles\n[3] POINT: The gray paint costs 340 dollars\n[5] QUESTION: Do we need a permit for the sink?";
function tones() {
  const rate = 16000, length = Math.round(rate * 2.3), data = Buffer.alloc(length * 2), head = Buffer.alloc(44); for (let i = 0; i < rate * .9; i++) data.writeInt16LE(Math.round(9000 * Math.sin(i * .17)), (Math.round(rate * .3) + i) * 2);
  head.write("RIFF"); head.writeUInt32LE(36 + data.length, 4); head.write("WAVEfmt ", 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write("data", 36); head.writeUInt32LE(data.length, 40);
  const path = join(mkdtempSync(join(tmpdir(), "athena-mic-")), "tones.wav"); writeFileSync(path, Buffer.concat([head, data])); return path;
}
const files = [], native = async (command, args) => {
  if (command === "athena_hearing_status") return { available: true, engine: "whisper-base.en/sherpa-onnx", reason: "" }; if (command === "athena_hearing_warm") return null;
  if (command === "athena_hear") { turns.at = (turns.at ?? -1) + 1; return SAID[turns.at] ?? "Anything else?"; } if (command === "save_made_file") { files.push(args.name); return args.name; } throw new Error("Not in this stand-in");
};
const answer = prompt => (/^Here is part of a meeting/.test(prompt) ? NOTES : /TITLE:/.test(prompt) ? "TITLE: Kitchen budget\nSUMMARY: Bob calls the plumber on Monday. The white tiles stay." : "ASKED HER MODEL");
const app = await launch(process.argv[2] ?? "/tmp/meeting-real", { native, answer, args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-audio-capture=${tones()}`] });
try {
  for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]]) {
    turns.at = -1; files.length = 0;
    const { context, page, errors, shot, lastReply } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { permissions: ["microphone", "clipboard-read", "clipboard-write"], storage: { "athena.sounds.v1": "off" } });
    await page.evaluate(() => { const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); globalThis.tracks = []; navigator.mediaDevices.getUserMedia = async want => { const stream = await real(want); tracks.push(...stream.getTracks()); return stream; }; });
    const open = () => page.evaluate(() => tracks.filter(track => track.readyState === "live").length), shut = () => page.evaluate(() => { for (const dialog of document.querySelectorAll("dialog[open]")) dialog.close(); }), heard = count => page.waitForFunction(count => document.querySelectorAll(".meeting-lines li").length >= count, count, { timeout: 30000 });
    const ask = async (words, want) => { const count = await page.locator("#messages .message").count(); await page.evaluate(words => { const box = document.querySelector("#prompt"); box.value = words; box.form.requestSubmit(); }, words); await page.waitForFunction(count => document.querySelectorAll("#messages .message").length > count + 1, count, { timeout: 15000 }); await page.waitForTimeout(250); assert.match(await lastReply(), want, words); };
    const inPage = async (words, want) => { await page.fill("#meeting-ask", words); await page.press("#meeting-ask", "Enter"); await page.waitForFunction(words => document.querySelector(".meeting-answer strong")?.textContent === words || /Deleted/.test(document.querySelector("[data-meeting=status]").textContent), words); assert.match(await page.evaluate(() => `${document.querySelector(".meeting-answer p")?.textContent ?? ""} ${document.querySelector("[data-meeting=status]").textContent}`), want, words); };

    await ask("take notes for my meeting with the builder", /^I'm taking notes of “Meeting with the builder”/); await heard(3); assert.equal(await open(), 1);
    const texts = await page.$$eval(".meeting-lines li", nodes => nodes.map(node => node.textContent)); assert.ok(!texts.some(text => /mark that/.test(text)), "said to her, so not in the notes"); assert.ok(await page.locator(".meeting-lines li[data-mark]").count() >= 1, "marked by voice"); await shut();
    await ask("are you still listening", /^Yes, I am taking notes and the microphone is open/); await ask("what did I miss", /Last said:/); await ask("note that carl just joined", /Carl just joined/);
    await ask("pause it", /^Paused\. The microphone is closed/); assert.equal(await open(), 0, `${size}: paused, the microphone is closed`); await ask("is it still recording", /The notes are paused/); await ask("go on", /listening again/); assert.equal(await open(), 1); await heard(6);
    await shot(`${size}-while`); await ask("im done", /closed the microphone/); assert.equal(await open(), 0, `${size}: done, the microphone is closed`); await page.waitForFunction(() => /notes are ready/.test(document.querySelector("[data-meeting=status]").textContent), null, { timeout: 20000 });

    // The field on the page reads the notes, puts them right and needs no model for it.
    await inPage("who has to do what", /Bob: Call the plumber \(Monday\)/); await page.waitForTimeout(200); await shot(`${size}-page`); await inPage("it's Rob not Bob", /“Bob” is “Rob” now/); assert.match(await page.textContent(".meeting-notes [data-kind=todo] b"), /Rob/); await inPage("rob called the plumber", /^Ticked off: Call the plumber/); assert.equal(await page.isChecked(".meeting-notes [data-kind=todo] input"), true); await inPage("undo", /^As it was before/);
    await inPage("save it as word", /Word file/); await page.waitForFunction(() => /Saved/.test(document.querySelector("[data-meeting=status]").textContent)); assert.deepEqual(files, ["Meeting with the builder.docx"]); assert.deepEqual(await tooWide(page, "#meeting *:not(canvas):not(.sr-only)"), []); await shut();
    await ask("who was there", /You told me that Carl was there/); await ask("what did they say about the paint", /340 dollars/); await ask("put the tasks on my list", /on your to-do list:\s*Rob: Call the plumber/); await ask("turn it into an email", /Subject: Notes: Meeting with the builder/); await shot(`${size}-chat`);
    await ask("copy the notes", /are copied/); assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Keep the white tiles/); await ask("find the meeting about tiles", /Meeting with the builder/); assert.equal(await page.locator("#meeting[open]").count(), 1); await shut();
    await ask("delete it", /Say “yes”, and they are gone/); await ask("yes", /^Deleted/); assert.equal(await page.evaluate(() => JSON.parse(localStorage["athena.meetings.v1"]).length), 0); await ask("undo", /^It is back/); assert.equal(await page.evaluate(() => JSON.parse(localStorage["athena.meetings.v1"]).length), 1);
    await ask("my boss was in a bad mood today", /ASKED HER MODEL/); assert.deepEqual(errors, []); await context.close(); console.log(`${size}: begun, paused, ended, asked, put right, sent and deleted by talking`);
  }
} finally { await app.close(); }
