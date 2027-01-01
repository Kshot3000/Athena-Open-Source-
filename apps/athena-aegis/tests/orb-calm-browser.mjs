// ORB-CALM-1 browser proof, three faults measured on the owner's PC: the orb's
// light followed every syllable of her voice, it flew into a chat in jerks once
// the PC had run late during an answer, and asleep looked the same as awake.
// Usage: NODE_PATH=$(npm root -g) node tests/orb-calm-browser.mjs [folder]
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const native = command => { if (command === "athena_voice_status") return { available: true, reason: "Test" }; throw new Error("Not in this stand-in"); };
const app = await launch(process.argv[2] ?? "/tmp/orb-calm", { args: ["--autoplay-policy=no-user-gesture-required"], native });
const init = () => {
  const core = globalThis.__TAURI__.core, invoke = core.invoke, stopped = { state: "not_installed", description: "Qwen is not running. A verified bundled model and native runtime are required." };
  // Asleep as on the PC: the app's own sentence for a brain that is not running. "test.start" is a start that takes a moment.
  const rig = globalThis.rig = { hold: 0, seen: [], slow: !!localStorage.getItem("test.start"), brain: localStorage.getItem("test.asleep") || localStorage.getItem("test.start") ? stopped : {} };
  // Every word the screen shows about her state, from the first picture on.
  const note = () => { for (const node of document.querySelectorAll("#oly-presence, #oly-calm p, #oly-fault p, #composer-hint, #athena-greeting-detail")) { const words = node.checkVisibility() ? node.textContent.trim() : ""; if (words && !rig.seen.includes(words)) rig.seen.push(words); } requestAnimationFrame(note); }; requestAnimationFrame(note);
  const wait = ms => new Promise(done => setTimeout(done, ms));
  core.invoke = async (command, args) => {
    if (command === "athena_speak") {
      // Six seconds of a voice in syllables: 4.5 a second, each as loud as it gets, silence between them.
      const rate = 8000, length = rate * 6, wav = new DataView(new ArrayBuffer(44 + length * 2)), put = (at, word) => [...word].forEach((letter, i) => wav.setUint8(at + i, letter.charCodeAt(0)));
      put(0, "RIFF"); wav.setUint32(4, 36 + length * 2, true); put(8, "WAVEfmt "); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true); wav.setUint32(24, rate, true); wav.setUint32(28, rate * 2, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true); put(36, "data"); wav.setUint32(40, length * 2, true);
      for (let i = 0; i < length; i++) wav.setInt16(44 + i * 2, i / rate * 4.5 % 1 < .5 ? Math.sin(i * .2) * 22000 : 0, true);
      return [...new Uint8Array(wav.buffer)];
    }
    if (/^qwen_chat/.test(command)) { await wait(rig.hold); return { content: "Bring a warm coat." }; }
    if (command === "start_qwen" && rig.slow) { await wait(1500); rig.brain = {}; }
    if (command === "qwen_status" || command === "start_qwen") return { ...await invoke("qwen_status", {}), ...rig.brain };
    return invoke(command, args);
  };
};
/** The orb's place and light in every animation frame for `ms`. */
const watch = (page, ms) => page.evaluate(ms => new Promise(done => {
  const seen = [], began = performance.now(), core = document.querySelector("#oly-core"), light = document.querySelector("#oly-presence");
  // `over` is how much of the lit orb lies on the words of the chat, as a share of the orb.
  const over = () => { const box = core.getBoundingClientRect(), disc = { left: box.left + box.width * .19, right: box.right - box.width * .19, top: box.top + box.height * .19, bottom: box.bottom - box.height * .19 }; return Math.max(0, ...[...document.querySelectorAll("#messages .message-body, #messages .message p")].map(node => { const words = node.getBoundingClientRect(); return Math.max(0, Math.min(disc.right, words.right) - Math.max(disc.left, words.left)) * Math.max(0, Math.min(disc.bottom, words.bottom) - Math.max(disc.top, words.top)); })) / ((disc.right - disc.left) * (disc.bottom - disc.top)); };
  const look = now => { const [x, y] = /translate3d\(([-\d.]+)px, ?([-\d.]+)px/.exec(core.style.transform).slice(1).map(Number); seen.push({ at: now - began, x, y, level: +light.style.getPropertyValue("--level"), light: +getComputedStyle(core).opacity, over: over() }); if (now - began < ms) requestAnimationFrame(look); else done(seen); };
  requestAnimationFrame(look);
}), ms);
/** How bright the orb is on the screen, 0 to 255. */
const brightness = async page => {
  const box = await page.locator("#oly-core").boundingBox(), part = { x: box.x + box.width * .19, y: box.y + box.height * .19, width: box.width * .62, height: box.height * .62 };
  return page.evaluate(async bytes => {
    const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(bytes), letter => letter.charCodeAt(0))], { type: "image/png" })), pen = new OffscreenCanvas(picture.width, picture.height).getContext("2d");
    pen.drawImage(picture, 0, 0); const data = pen.getImageData(0, 0, picture.width, picture.height).data; let sum = 0;
    for (let i = 0; i < data.length; i += 4) sum += .3 * data[i] + .55 * data[i + 1] + .15 * data[i + 2];
    return sum / (data.length / 4);
  }, (await page.screenshot({ clip: part })).toString("base64"));
};
try {
  const { page, errors, context, say } = await app.open({ viewport: { width: 1396, height: 889 } }, { init });
  await page.waitForFunction(() => getComputedStyle(document.querySelector("#oly-core canvas")).opacity === "1");

  // 1. A PC that runs late while she answers. From then on a busy screen gets few pictures; the orb's way gets every frame.
  await page.evaluate(() => { const rig = globalThis.rig, hog = () => { for (const until = performance.now() + 70; performance.now() < until;); if (rig.late) requestAnimationFrame(hog); }; rig.late = true; rig.hold = 5000; requestAnimationFrame(hog); });
  await say("write two lines about the sea");
  await page.waitForFunction(() => document.querySelector("#olympus").dataset.strained === "true");
  await page.evaluate(() => { globalThis.rig.late = false; });
  await page.waitForFunction(() => /Bring a warm coat/.test(document.querySelector("#messages .message:last-child").textContent));
  const before = await page.locator("#messages .message").count();
  await page.keyboard.press("Escape"); await page.waitForFunction(() => document.querySelector("#olympus").dataset.view === "home"); await page.waitForTimeout(2500);
  await page.evaluate(() => { globalThis.rig.hold = 5000; });
  const flight = watch(page, 2600); await say("write two lines about the hills");
  const whole = await flight, way = whole.filter((each, at, all) => at && (each.x !== all[at - 1].x || each.y !== all[at - 1].y));
  const first = way[0].at, moves = way.filter(each => each.at < first + 1000), steps = way.map((each, at) => at ? Math.hypot(each.x - way[at - 1].x, each.y - way[at - 1].y) : 0);
  if (process.env.SHOW) console.log(way.map((each, at) => `${Math.round(each.at)}:${Math.round(each.x)},${Math.round(each.y)}(${Math.round(steps[at])})`).join(" "));
  assert.ok(await page.evaluate(() => document.querySelector("#olympus").dataset.orb === "above"), "the orb went up beside her");
  // Without a graphics card the mountain behind her takes two frames out of three (15 to 25 moves); with one it is every frame.
  assert.ok(moves.length >= 12, `the orb moved only ${moves.length} times in its first second`);
  // A picture drawn without a graphics chip still holds everything up for a moment, so judge the usual step.
  const usual = steps.slice(1, moves.length).sort((a, b) => a - b)[moves.length >> 1];
  assert.ok(usual < 20, `its usual step was ${usual.toFixed(0)} px`);
  // On its way it lies over the words of the chat. There it is pale, and it has its light back beside her.
  const crossing = whole.filter(each => each.at > first + 400 && each.over > .04), palest = Math.min(...whole.map(each => each.light));
  assert.ok(whole.some(each => each.over > .2), "this window has the orb cross the words");
  assert.ok(palest < .45, `the orb kept ${palest} of its light over the words`);
  for (const each of crossing) assert.ok(each.light < .8, `${Math.round(each.at)} ms: ${Math.round(each.over * 100)}% of the orb lay on the words with ${each.light} of its light`);
  await page.waitForFunction(count => document.querySelectorAll("#messages .message").length === count, before + 2);
  await page.waitForFunction(() => getComputedStyle(document.querySelector("#oly-core")).opacity === "1");

  // 2. Her voice in syllables. The light is up while she speaks, and holds still.
  const quiet = await brightness(page);
  await page.locator("#messages >> text=Listen").last().click();
  await page.waitForFunction(() => document.querySelector("#olympus").dataset.state === "speaking"); await page.waitForTimeout(1800);
  // Measured in the picture itself, as on the PC: there it went from 140 to 163 within a fifth of a second.
  const lights = [], times = []; for (const began = Date.now(); Date.now() - began < 3200;) { lights.push(await brightness(page)); times.push(Date.now()); }
  // The change within a fifth of a second, however long a busy machine takes between two pictures.
  const spread = Math.max(...lights) - Math.min(...lights), jump = Math.max(...lights.map((each, at) => at ? Math.abs(each - lights[at - 1]) * Math.min(1, 200 / (times[at] - times[at - 1])) : 0));
  assert.equal(await page.evaluate(() => document.querySelector("#olympus").dataset.state), "speaking", "she spoke for the whole measure");
  if (process.env.SHOW) console.log(lights.map(each => each.toFixed(1)).join(" "));
  const lit = await page.$eval("#oly-presence", node => +node.style.getPropertyValue("--level"));
  assert.ok(lights.length >= 6 && lit > .62 && Math.min(...lights) > quiet, `her voice lights the orb: ${lit}, ${Math.min(...lights).toFixed(1)}, at rest ${quiet.toFixed(1)}`);
  assert.ok(jump < 5, `the orb's light jumped by ${jump.toFixed(1)} of 255 within a fifth of a second`);
  assert.deepEqual(errors, []); await context.close();

  // 3. With her brain switched off the orb rests: dimmer, and bright again when she is back.
  const off = await app.open({ viewport: { width: 1396, height: 889 } }, { init, storage: { "test.asleep": "1" } }), level = () => off.page.$eval("#oly-presence", node => +node.style.getPropertyValue("--level"));
  await off.page.waitForFunction(() => /Asleep/.test(document.querySelector("#oly-presence").textContent) && getComputedStyle(document.querySelector("#oly-core canvas")).opacity === "1"); await off.page.waitForTimeout(2500);
  const asleep = await brightness(off.page), low = await level(); await off.shot("asleep");
  await off.page.evaluate(() => { globalThis.rig.brain = {}; document.dispatchEvent(new Event("visibilitychange")); });
  await off.page.waitForFunction(() => /Standing by/.test(document.querySelector("#oly-presence").textContent)); await off.page.waitForTimeout(2500);
  const awake = await brightness(off.page); await off.shot("awake");
  assert.ok(low < .1 && await level() > .3, `her light asleep and awake: ${low}, ${await level()}`);
  assert.ok(asleep < awake * .9, `asleep the orb is as bright as awake: ${asleep.toFixed(1)} and ${awake.toFixed(1)}`);
  // What she said of herself on the way: how to wake her, and never the app's inner words.
  const told = await off.page.evaluate(() => globalThis.rig.seen);
  assert.ok(told.includes("Ask something and she wakes up."), told.join(" | "));
  assert.deepEqual(told.filter(words => /Qwen is not running|native runtime|Checking native/.test(words)), []);
  assert.deepEqual(off.errors, []); await off.context.close();

  // 4. A start. She is waking up from the first picture; "Asleep" is never shown on the way.
  const start = await app.open({ viewport: { width: 1396, height: 889 } }, { init, storage: { "test.start": "1" } });
  await start.page.waitForFunction(() => /Standing by/.test(document.querySelector("#oly-presence").textContent));
  const shown = await start.page.evaluate(() => globalThis.rig.seen);
  assert.deepEqual(shown.filter(words => /^(Asleep|Waking up|Standing by)$/.test(words)), ["Waking up", "Standing by"], shown.join(" | "));
  assert.deepEqual(shown.filter(words => /Qwen is not running|native runtime|Checking native|she wakes up/.test(words)), []);
  assert.deepEqual(start.errors, []);
  console.log(`The orb flew in ${moves.length} moves a second on a strained PC, its light moved by at most ${jump.toFixed(1)} of 255 in a fifth of a second of her speaking (${spread.toFixed(1)} in 3 s), and asleep it is ${Math.round(100 - asleep / awake * 100)}% dimmer. Over the words of a chat it kept ${Math.round(palest * 100)}% of its light, and a start said only: ${shown.filter(words => /^(Asleep|Waking up|Standing by)$/.test(words)).join(", ")}.`);
} finally { await app.close(); }
