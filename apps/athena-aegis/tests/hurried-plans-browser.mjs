// HURRY-1 browser proof: plans typed in a hurry end up on the calendar and among
// the reminders, "make that 45" and "move it to 3" mean what was just set, a
// reminder goes along with its event, and "cancel that" while she still reads the
// answer aloud takes it back and does not only stop her voice.
// Usage: NODE_PATH=$(npm root -g) node tests/hurried-plans-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const asked = [], app = await launch(process.argv[2] ?? "/tmp/hurried-plans", { args: ["--autoplay-policy=no-user-gesture-required"], answer: prompt => { asked.push(prompt); return "Understood."; },
  native: command => command === "athena_voice_status" ? { available: true, reason: "Test" } : /^calendar_(?:links|events)$/.test(command) ? [] : null });
// A stand-in voice that takes about four seconds for each passage.
const init = () => {
  const core = globalThis.__TAURI__.core, invoke = core.invoke;
  core.invoke = async (command, args) => {
    if (command !== "athena_speak") return invoke(command, args);
    const rate = 8000, length = rate * 4, wav = new DataView(new ArrayBuffer(44 + length * 2)), put = (at, word) => [...word].forEach((letter, i) => wav.setUint8(at + i, letter.charCodeAt(0)));
    put(0, "RIFF"); wav.setUint32(4, 36 + length * 2, true); put(8, "WAVEfmt "); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true); wav.setUint32(24, rate, true); wav.setUint32(28, rate * 2, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true); put(36, "data"); wav.setUint32(40, length * 2, true);
    return [...new Uint8Array(wav.buffer)];
  };
};
const store = page => page.evaluate(() => { const read = key => JSON.parse(localStorage.getItem(key) ?? "null"); const reminders = Object.keys(localStorage).filter(key => /remind/.test(key)).map(read).map(kept => kept?.reminders ?? kept).find(Array.isArray) ?? [], events = read("athena.calendar.v1"); return { reminders, events: events?.events ?? events ?? [] }; });

// Quiet: what is set, and what "it" means next.
{
  const { page, errors, shot, say, lastReply } = await app.open({ ...DESKTOP, locale: "en-US" });
  const tell = async (text, words) => { await say(text); await page.waitForFunction(words => new RegExp(words, "i").test([...document.querySelectorAll("#messages .message.athena .message-content, #messages .message .message-content")].at(-1)?.textContent ?? ""), words.source, { timeout: 8000 }).catch(() => {}); assert.match(await lastReply(), words, text); };
  await tell("dentist jan 7 at 230 put it on calender", /on your calendar: Dentist/); await tell("remind me an hour before", /1:30 pm/i); await shot("dentist");
  assert.equal((await store(page)).reminders.length, 1);
  await tell("move the dentist to 3", /new time/); await shot("card");
  await page.getByRole("button", { name: "Save the change" }).click(); await page.waitForTimeout(400); await page.getByRole("button", { name: "Back to chat" }).click(); await tell("list my reminders", /at 2:00 pm: dentist[^]*3:00\sPM|dentist \(Thursday, January 7 at 3:00/i); await shot("moved-along");
  await tell("remind me in 40 min to check the pie", /check the pie/); await tell("make that 45", /Moved/); const [pie] = (await store(page)).reminders.filter(r => /pie/.test(r.text)); assert.ok(Math.abs(Date.parse(pie.due) - Date.now() - 45 * 60e3) < 60e3, "45 minutes from now");
  await tell("gas is 45 bucks each way n 3 of us split it", /\$30\.00 each/); await tell("whats on my calendar in january", /Dentist/); await shot("january");
  await tell("somebody texted me my package is stuck pay 1.99", /very likely a scam/); await shot("package");
  assert.equal(asked.length, 0, "none of this needs her model"); assert.deepEqual(errors, []); await page.close();
}
// Aloud: "cancel that" takes it back, a plain "stop" is for her voice.
{
  const { page, errors, shot, say, lastReply } = await app.open({ ...DESKTOP, locale: "en-US" }, { init, storage: { "athena.voice.settings.v1": JSON.stringify({ autoSpeak: true }) } });
  const speaking = on => page.waitForFunction(on => (document.querySelector("#messages").dataset.speechStream === "speaking") === on, on, { timeout: 15_000, polling: 20 }), type = async words => { await page.fill("#prompt", words); await page.press("#prompt", "Enter"); };
  await say("remind me at 5 pm to feed the cat"); await speaking(true); assert.equal((await store(page)).reminders.length, 1);
  await type("cancel that"); await page.waitForFunction(() => /Cancelled/.test(document.querySelector("#messages").textContent)); assert.equal((await store(page)).reminders.length, 0, "gone, and not only silent"); await shot("cancelled-aloud");
  await say("remind me at 6 pm to feed the dog"); await speaking(true); await type("stop"); await speaking(false); assert.equal((await store(page)).reminders.length, 1, "stop is for her voice"); assert.match(await lastReply(), /feed the dog/);
  assert.deepEqual(errors, []); await page.close();
}
await app.close();
console.log("Hurried plans: every check passed.");
