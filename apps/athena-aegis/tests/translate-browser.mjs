// TRANSLATE-1 browser proof: two people talking through the real app page.
// Usage: NODE_PATH=$(npm root -g) node tests/translate-browser.mjs [output folder]
// Tones stand in for speech and a script supplies words and translations. For
// the real chain set ATHENA_MIC_WAV, ATHENA_LANGUAGES (a server for the two
// speech commands: POST /hear and POST /speak?lang=xx) and ATHENA_LLM.
import { openAbility } from "./open-ability.mjs";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DESKTOP, PHONE, launch, llm, tooWide } from "./view-harness.mjs";

const TALK = [["en", "Good morning. Do you have a room for two nights?", "Buenos días. ¿Tiene una habitación para dos noches?"], ["es", "Sí, cuesta 85 euros por noche, con desayuno.", "Yes, it is 85 euros a night, with breakfast."], ["en", "Perfect. What time is breakfast?", "Perfecto. ¿A qué hora es el desayuno?"], ["es", "De 7 a 10, en la terraza.", "From 7 to 11, on the terrace."]];
const wavOf = (seconds, tone) => {
  const rate = 16000, length = Math.round(rate * seconds), data = Buffer.alloc(length * 2), head = Buffer.alloc(44);
  for (let i = 0; i < rate * tone; i++) data.writeInt16LE(Math.round(9000 * Math.sin(i * .17)), (Math.round(rate * .3) + i) * 2);
  head.write("RIFF"); head.writeUInt32LE(36 + data.length, 4); head.write("WAVEfmt ", 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write("data", 36); head.writeUInt32LE(data.length, 40); return Buffer.concat([head, data]);
};
const real = process.env.ATHENA_LANGUAGES, wav = process.env.ATHENA_MIC_WAV, said = [], files = [], asked = [];
let turn = 0, pack = true, quiet = false;
const native = async (command, args) => {
  if (command === "athena_languages") return pack ? { ready: true, hears: ["en", "es", "de"], speaks: ["en", "es", "fr", "it", "pt"], reason: "" } : { ready: false, hears: [], speaks: [], reason: "She needs one download first: Other languages, for the translator, under Downloads." };
  if (command === "athena_languages_warm") return null;
  if (command === "athena_hear_in") {
    const bytes = Uint8Array.from(Object.values(args)), codes = Buffer.from(bytes.subarray(1, 1 + bytes[0] * 2)).toString().match(/../g); asked.push(codes);
    if (real) return (await fetch(`${real}/hear`, { method: "POST", body: bytes })).json();
    if (quiet) return { text: "", lang: codes[0] };
    const [lang, text] = TALK[turn++ % TALK.length]; return { text, lang };
  }
  if (command === "athena_speak_in") { said.push([args.lang, args.text]); return [...(real ? Buffer.from(await (await fetch(`${real}/speak?lang=${args.lang}`, { method: "POST", body: args.text })).arrayBuffer()) : wavOf(.7, .3))]; }
  if (command === "save_made_file") { files.push([args.name, Buffer.from(args.data, "base64")]); return args.name; }
  throw new Error("Not in this stand-in");
};
const answer = prompt => { const words = /<said>([\s\S]*)<\/said>/.exec(prompt)?.[1]; return TALK.find(([, text]) => text === words)?.[2] ?? (words ? `[${words}]` : "Understood."); };
const mic = wav || join(mkdtempSync(join(tmpdir(), "athena-mic-")), "tones.wav"); if (!wav) writeFileSync(mic, wavOf(2.6, .9));
const app = await launch(process.argv[2] ?? "/tmp/translate", { native, answer, args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-audio-capture=${mic}${wav ? "%noloop" : ""}`] });
const log = (page, side) => page.$$eval(`#translate [data-side="${side}"] .translate-log li>span:first-child`, nodes => nodes.map(node => node.textContent));
const turns = (page, n) => page.waitForFunction(n => document.querySelectorAll('#translate [data-side="1"] .translate-log li').length >= n && !document.querySelector("#translate .translate-soon"), n, { timeout: llm ? 900_000 : 40_000 });

if (real) {
  const { page, errors, shot, say } = await app.open(DESKTOP, { permissions: ["microphone"] });
  await say("Athena, be my interpreter for Spanish"); await page.waitForSelector("#translate[open]"); await page.waitForTimeout(500); await page.click("[data-translate=start]");
  await page.waitForTimeout((readFileSync(mic).length - 44) / 32 + 4000); await page.waitForFunction(() => document.querySelector("#translate").dataset.doing === "", null, { timeout: 900_000 }); await shot("real");
  const [a, b] = [await log(page, 0), await log(page, 1)]; a.forEach((line, i) => console.log(`${line}\n    ${b[i]}`)); console.log("spoken:", said.length); assert.deepEqual(errors, []); await app.close(); process.exit(0);
}
for (const [label, options] of [["desktop", DESKTOP], ["phone", PHONE]].filter(([label]) => !process.env.ONLY || process.env.ONLY === label)) {
  turn = 0; said.length = files.length = asked.length = 0; pack = false; quiet = false;
  const { page, errors, shot, say, lastReply } = await app.open(options, { permissions: ["microphone"] });
  await page.evaluate(() => { const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); globalThis.tracks = []; navigator.mediaDevices.getUserMedia = async want => { const stream = await real({ audio: { ...want.audio, echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); tracks.push(stream.getTracks()[0]); return stream; }; });
  const open = () => page.evaluate(() => tracks.filter(track => track.readyState === "live").length);
  await openAbility(page, "nav-translate"); await page.waitForSelector("#translate[open]"); await page.waitForSelector("[data-translate=get]:not([hidden])"); assert.match(await page.textContent("[data-translate=status]"), /needs one download first/);
  // What is missing, and what works without it, lies on nothing else.
  assert.equal(await page.isVisible("[data-translate=meanwhile]"), true); await shot(`${label}-download`);
  assert.ok(await page.evaluate(() => document.querySelector(".translate-status").getBoundingClientRect().top >= Math.max(...[...document.querySelectorAll(".translate-side")].map(side => side.getBoundingClientRect().bottom)) - 1), "the line about the download stands under the halves");
  assert.equal(await page.locator("#translate .translate-idea").count(), 6); await page.click("#translate [data-side='0'] .translate-idea"); await page.waitForFunction(() => /\[Where is the restroom\?\]/.test(document.querySelector("#translate [data-side='1'] .translate-log").textContent)); assert.equal(await page.isVisible("#translate .translate-none"), false); await page.click("[data-translate=clear]"); assert.equal(await page.isVisible("#translate [data-side='1'] .translate-hello"), true, "cleared, the greeting is back"); await page.click("[data-translate=close]"); await page.evaluate(() => document.getElementById("nav-translate").click()); await page.waitForSelector("[data-translate=get]:not([hidden])");
  await page.click("[data-translate=start]"); assert.equal(await open(), 0, "nothing listens before the download is there"); await page.click("[data-translate=close]"); pack = true;
  await say("I need to talk to someone who speaks Spanish"); await page.waitForSelector("#translate[open]"); assert.match(await lastReply(), /English and Spanish/); await page.waitForTimeout(300); await shot(`${label}-start`); assert.equal(await open(), 0, "opening it leaves the microphone closed");
  await page.click("[data-translate=start]"); await turns(page, 1); await shot(`${label}-first`); await turns(page, 4); quiet = true;
  assert.equal(await open(), 1); await page.waitForFunction(() => document.querySelector("#translate").dataset.doing === "");
  assert.deepEqual(await log(page, 0), [TALK[0][1], TALK[1][2], TALK[2][1], TALK[3][2]]); assert.deepEqual(await log(page, 1), [TALK[0][2], TALK[1][1], TALK[2][2], TALK[3][1]]);
  assert.deepEqual(said.map(([lang]) => lang), ["es", "en", "es", "en"], "each is said in the listener's language"); assert.deepEqual(asked[0], ["en", "es"]);
  assert.equal(await page.locator("#translate [data-side='0'] small:text('Check the numbers')").count(), 1, "10 became 11, and she says so"); await shot(`${label}-talk`);
  // TRANSLATE-TALK-1: a sentence and its translation stand at one height on a PC, and scroll together.
  const tops = () => page.evaluate(() => [0, 1].map(i => [...document.querySelectorAll(`#translate [data-side="${i}"] .translate-log li`)].map(row => { const box = row.getBoundingClientRect(); return [Math.round(box.top), Math.round(box.height)]; })));
  if (label === "desktop") {
    const [a, b] = await tops(); assert.deepEqual(a, b, "both halves of one exchange lie beside each other");
    await page.evaluate(() => { for (const log of document.querySelectorAll("#translate .translate-log")) log.style.maxHeight = "200px"; const log = document.querySelector("#translate .translate-log"); log.scrollTop = 30; });
    await page.waitForFunction(() => document.querySelectorAll("#translate .translate-log")[1].scrollTop === 30); await page.evaluate(() => { for (const log of document.querySelectorAll("#translate .translate-log")) log.style.maxHeight = ""; });
  }
  // One person's button fixes the language of what comes next.
  await page.click("#translate [data-side='1'] [data-part=speak]"); const before = asked.length; await page.waitForTimeout(5500); assert.ok(asked.slice(before).some(codes => codes.length === 1 && codes[0] === "es"));
  await page.click("[data-translate=start]"); assert.equal(await open(), 0, "Stop closes the microphone");
  // Correct a misheard word, and type instead of talking.
  await page.click("#translate [data-side='0'] .translate-mend >> nth=0"); assert.equal(await page.evaluate(() => document.activeElement.getAttribute("role")), "textbox", "the pen leads to the words"); await page.keyboard.press("Control+A"); await page.keyboard.type("Good evening."); await page.keyboard.press("Enter"); await page.waitForFunction(() => /\[Good evening\.\]/.test(document.querySelector("#translate [data-side='1'] .translate-log li").textContent));
  await page.fill("#translate-words-1", "Gracias"); assert.equal(await page.isVisible("#translate [data-side='1'] [data-part=go]"), true, "the arrow takes the place of Speak"); assert.equal(await page.isVisible("#translate [data-side='1'] [data-part=speak]"), false); await page.press("#translate-words-1", "Enter"); assert.equal(await page.isVisible("#translate [data-side='1'] [data-part=speak]"), true); await page.waitForFunction(() => /\[Gracias\]/.test(document.querySelector("#translate [data-side='0'] .translate-log").textContent)); await page.waitForFunction(() => document.querySelector("#translate").dataset.doing === "");
  assert.equal(await page.isEnabled("[data-translate=clear]"), true);
  // WAY-BACK-1: an emptied talk can be put back, after Clear and after another language.
  const whole = await log(page, 0), pairNow = () => page.evaluate(() => [0, 1].map(i => document.querySelector(`#translate-language-${i}`).value)), was = await pairNow();
  for (const empty of [() => page.click("[data-translate=clear]"), () => page.selectOption("#translate-language-1", "fr")]) {
    await empty(); assert.deepEqual(await log(page, 0), []); await shot(`${label}-cleared`);
    await page.click("[data-translate=undo]"); assert.deepEqual(await log(page, 0), whole); assert.deepEqual(await pairNow(), was); assert.equal(await page.isVisible("[data-translate=undo]"), false);
  }
  await page.click("[data-translate=save]"); await page.waitForFunction(() => /Saved Conversation/.test(document.querySelector("[data-translate=status]").textContent)); assert.equal(files[0][1].subarray(0, 2).toString(), "PK");
  // A language she cannot say is shown, and she says so.
  const count = said.length; await page.selectOption("#translate-language-1", "de"); assert.equal(await page.isVisible("#translate [data-side='1'] [data-part=silent]"), true); assert.equal(await page.textContent("#translate [data-side='1'] .translate-hello"), "Hallo"); await page.fill("#translate-words-0", "Hello there"); await page.press("#translate-words-0", "Enter"); await page.waitForFunction(() => /\[Hello there\]/.test(document.querySelector("#translate [data-side='1'] .translate-log").textContent)); await page.waitForTimeout(400); assert.equal(said.length, count); await shot(`${label}-german`);
  assert.deepEqual(await tooWide(page, "#translate *:not(canvas):not(.sr-only):not(select)"), []);
  await page.click("[data-translate=start]"); await page.waitForTimeout(500); assert.equal(await open(), 1); await page.click("[data-translate=close]"); assert.equal(await open(), 0, "closing the view closes the microphone"); assert.deepEqual(errors, []);
  console.log(`${label}: heard, translated, spoken, corrected, typed, saved`);
}
// Under a phone's keyboard the half written in has the room, and stands upright.
{ const { page, shot } = await app.open({ ...PHONE, viewport: { width: 390, height: 500 } }); await page.evaluate(() => document.getElementById("nav-translate").click()); await page.waitForSelector("#translate[open]"); await page.focus("#translate-words-1");
  assert.equal(await page.isVisible("#translate [data-side='0']"), false); assert.equal(await page.$eval("#translate [data-side='1']", side => getComputedStyle(side).transform), "none"); await shot("phone-keyboard");
  await page.fill("#translate-words-1", "Gracias"); await page.press("#translate-words-1", "Enter"); assert.equal(await page.isVisible("#translate [data-side='0']"), true, "sent, both halves are back"); }
await app.close(); console.log(`Translator: every check passed. Captures are in ${app.out}`);
