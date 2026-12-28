// HER-VOICES-1 browser proof: picking a voice says a line in it, it stays after a restart, and every answer is read in it.
// Usage: NODE_PATH=$(npm root -g) node tests/her-voices-browser.mjs [folder]
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const said = [];
function tone(words) {
  const rate = 8000, length = Math.max(800, words.length * 60), wav = Buffer.alloc(44 + length * 2);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + length * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(length * 2, 40);
  for (let i = 0; i < length; i++) wav.writeInt16LE(Math.round(Math.sin(i * .2) * 6000), 44 + i * 2);
  return [...wav];
}
const native = (command, args) => {
  if (command === "athena_voice_status") return { available: true, reason: "Test" };
  if (command === "athena_speak" || command === "athena_speak_in") { said.push({ command, ...args }); return tone(args.text); }
  throw new Error("Not in this stand-in");
};
const app = await launch(process.argv[2] ?? "/tmp/her-voices", { args: ["--autoplay-policy=no-user-gesture-required"], native, answer: () => "Bees dance to tell each other where the flowers are." });
try {
  for (const [name, options, lang] of [["pc", { viewport: { width: 1396, height: 889 } }], ["phone", { viewport: { width: 384, height: 824 }, isMobile: true, hasTouch: true }], ["german", { viewport: { width: 384, height: 824 }, isMobile: true, hasTouch: true }, "de"]]) {
    said.length = 0;
    const { page, shot, errors } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.tour": "done", ...(lang && { "athena.language.v1": lang }) } });
    const press = id => page.evaluate(id => document.getElementById(id).click(), id), now = () => page.textContent("#voice-now");
    assert.equal(await now(), "Isabella"); assert.equal(await page.evaluate(() => document.querySelector("#nav-voices").hidden), false);
    await press("nav-voices"); await page.waitForSelector("#voices[open]"); assert.equal(await page.locator("#voices label").count(), 8);
    assert.equal(await page.isChecked("#voices [value=bf_isabella]"), true); await page.waitForTimeout(400); assert.equal(said.length, 0, "opening it is silent");
    // Every card is large enough for a finger, and nothing is cut off.
    for (const box of await page.$$eval("#voices label", all => all.map(node => ({ high: node.offsetHeight, cut: node.scrollWidth > node.clientWidth + 1 })))) assert.ok(box.high >= 48 && !box.cut, JSON.stringify(box));
    await page.click("#voices label:has([value=af_kore])"); await page.waitForTimeout(900);
    assert.deepEqual(said.map(each => each.voice), ["af_kore"]); assert.match(said[0].text, /^Hello, I am Athena\./); assert.equal(await now(), "Kore"); await shot(name);
    // Pressed again it is heard again; three quick presses are one line.
    said.length = 0; await page.click("#voices label:has([value=af_kore])"); await page.waitForTimeout(900); assert.equal(said.length, 1);
    said.length = 0; for (const id of ["bf_emma", "af_heart", "af_bella"]) await page.click(`#voices label:has([value=${id}])`); await page.waitForTimeout(900); assert.deepEqual(said.map(each => each.voice), ["af_bella"]);
    await page.click("[data-voices=close]"); await page.waitForFunction(() => !document.querySelector("#voices").open);
    if (!lang) {
      const ask = async (words, answer) => { const count = await page.locator("#messages .message-athena").count(); await page.fill("#prompt", words); await page.press("#prompt", "Enter"); await page.waitForFunction(count => document.querySelectorAll("#messages .message-athena").length > count, count); await page.waitForFunction(() => document.querySelector("#cancel-chat").hidden);
        if (answer) assert.match(await page.evaluate(() => [...document.querySelectorAll("#messages .message-athena .message-content")].at(-1).textContent), answer); };
      await ask("speak with Emma's voice", /Emma's voice now/); assert.equal(await now(), "Emma"); await shot(`${name}-asked`);
      said.length = 0; await press("nav-voice"); await page.waitForTimeout(900); assert.deepEqual(said.map(each => each.voice), ["bf_emma"], "not Isabella's recording");
      said.length = 0; await ask("How do bees talk?"); await page.waitForTimeout(1500); assert.ok(said.length && said.every(each => each.voice === "bf_emma"), JSON.stringify(said));
      // Kept, and Isabella is sent without a name, as before.
      assert.equal(await page.evaluate(() => JSON.parse(Object.entries(localStorage).find(([key]) => key.endsWith("athena.voice.settings.v1"))[1]).who), "bf_emma");
      said.length = 0; await ask("go back to your old voice", /Isabella's voice now/); await page.waitForTimeout(1500); assert.ok(said.length && said.every(each => !("voice" in each)), JSON.stringify(said));
    }
    assert.deepEqual(errors, []); await page.context().close(); console.log("ok", name);
  }
} finally { await app.close(); }
