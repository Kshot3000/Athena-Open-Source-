// SETTINGS-WORDS-1 browser proof: a setting asked for in plain words changes
// the switch the owner sees, and her speaking speed reaches her voice.
// Usage: NODE_PATH=$(npm root -g) node tests/settings-asks-browser.mjs [folder]
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const said = [], asked = [];
/** A short soft tone in place of her voice. */
function tone(words) {
  const rate = 8000, length = Math.max(800, words.length * 60), wav = Buffer.alloc(44 + length * 2);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + length * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(length * 2, 40);
  for (let i = 0; i < length; i++) wav.writeInt16LE(Math.round(Math.sin(i * .2) * 6000), 44 + i * 2);
  return [...wav];
}
const native = (command, args) => {
  if (command === "athena_voice_status") return { available: true, reason: "Test" };
  if (command === "athena_speak" || command === "athena_speak_in") { said.push(args); return tone(args.text); }
  throw new Error("Not in this stand-in");
};
const app = await launch(process.argv[2] ?? "/tmp/settings-asks", { args: ["--autoplay-policy=no-user-gesture-required"], native, answer: words => { asked.push(words); return "Bees dance to tell each other where the flowers are."; } });
try {
  const { page, shot, errors } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { storage: { "athena.tour": "done" } });
  await page.evaluate(() => { for (const kind of [WebGLRenderingContext, WebGL2RenderingContext]) for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) kind.prototype[name] = () => {}; });
  const last = () => page.evaluate(() => [...document.querySelectorAll("#messages .message-athena .message-content")].at(-1)?.textContent ?? "");
  const ask = async (words, answer) => {
    const count = await page.locator("#messages .message-athena").count();
    await page.fill("#prompt", words); await page.press("#prompt", "Enter");
    await page.waitForFunction(count => document.querySelectorAll("#messages .message-athena").length > count, count); await page.waitForFunction(() => document.querySelector("#cancel-chat").hidden);
    if (answer) assert.match(await last(), answer, words);
  };
  const text = id => page.evaluate(id => document.getElementById(id).textContent, id), pressed = id => page.getAttribute(`#${id}`, "aria-pressed");
  const quiet = () => page.waitForFunction(() => document.querySelector("#messages").dataset.speechStream !== "speaking", null, { timeout: 30_000 });

  // The switch is what the owner sees, and what she says is what it shows.
  await ask("turn off the sounds", /^My sounds are off\.$/); assert.equal(await pressed("drawer-sounds"), "false");
  await ask("turn the sounds back on", /^My sounds are on\.$/); assert.equal(await pressed("drawer-sounds"), "true");
  await ask("use light graphics", /graphics are light now/); assert.equal(await text("graphics-choice"), "Light");
  await ask("think longer", /think longer/); assert.equal(await page.inputValue("#reasoning-select"), "high");
  // "Normally" is where it stood before she was asked to think longer: Low on a fresh install.
  await ask("think normally", /back on Low/); assert.equal(await page.inputValue("#reasoning-select"), "low");
  await ask("turn off quick replies", /are off/); assert.equal(await page.isChecked("#quick-replies"), false);
  await ask("keep my chats", /from now on/); assert.equal(await page.isChecked("#keep-conversations"), true);
  await ask("don't keep my chats", /also deletes the chats/); assert.equal(await page.isChecked("#keep-conversations"), true, "she erases nothing by herself");
  assert.equal(await page.evaluate(() => document.activeElement.id), "keep-conversations"); await shot("keep"); await page.keyboard.press("Escape");
  await ask("who made you?", /Kshot3000 built me.*Qwen3\.5-4B/);
  await ask("what model are you using", /Qwen3\.5-4B/); await shot("answers");

  // Asking about her voice, or for its page, never turns it over.
  assert.equal(await pressed("nav-voice"), "false");
  await ask("change your voice", /Press a voice here/); assert.equal(await pressed("nav-voice"), "false"); await page.click("[data-voices=close]");
  await ask("open voice settings", /Voice is in Settings/); assert.equal(await pressed("nav-voice"), "false");
  assert.equal(await page.evaluate(() => document.activeElement.id), "nav-voice"); assert.ok(await page.isVisible("#voice-pace")); assert.equal(await text("pace-now"), "Normal"); await shot("settings");

  // Her speed, by its row: the name of the step, and one line to hear it.
  said.length = 0; await page.click("#voice-pace"); assert.equal(await text("pace-now"), "Faster");
  await page.waitForTimeout(900); assert.deepEqual(said.map(each => [each.text, each.pace]), [["This is how fast I speak now.", 1.15]]);
  // Three quick presses, one line.
  said.length = 0; for (let i = 0; i < 3; i++) await page.click("#voice-pace"); assert.equal(await text("pace-now"), "Slower"); await page.waitForTimeout(1200); assert.deepEqual(said.map(each => each.pace), [.87]);

  // And by asking; the next answer is read at that speed.
  await ask("speak slower", /slower now/); await ask("speak slower", /as slow as my voice stays clear/); assert.equal(await text("pace-now"), "Much slower");
  await ask("tell me about bees"); said.length = 0; await page.locator("#messages .message-athena").last().getByRole("button", { name: "Listen" }).click(); await page.waitForTimeout(600); assert.equal(said[0].pace, .75); assert.match(said[0].text, /Bees/); await quiet();
  await ask("speak at normal speed", /normal speed again/); assert.equal(await text("pace-now"), "Normal");

  // Reading aloud on: what she answers herself is spoken as well.
  await ask("read your answers out loud", /aloud from now on/); assert.equal(await pressed("nav-voice"), "true"); await page.waitForTimeout(400);
  said.length = 0; await ask("what version are you", /Updates page/); await page.waitForTimeout(500); assert.match(said.map(each => each.text).join(" "), /The Updates page is open/); await page.keyboard.press("Escape"); await quiet();
  await ask("stop reading out loud", /don't read my answers/); assert.equal(await pressed("nav-voice"), "false");
  said.length = 0; await ask("are you chatgpt?", /^I am Athena/); await page.waitForTimeout(400); assert.equal(said.length, 0);
  assert.deepEqual(asked.filter(words => !/bees/.test(words)), [], "her model saw none of them"); assert.deepEqual(errors, []);

  // It is all still so after a restart.
  await ask("speak faster", /faster now/); await page.reload(); await page.waitForFunction(() => document.querySelector("#pace-now").textContent === "Faster");
  assert.equal(await text("graphics-choice"), "Light");
  console.log("settings in plain words: ok");
} finally { await app.close(); }
