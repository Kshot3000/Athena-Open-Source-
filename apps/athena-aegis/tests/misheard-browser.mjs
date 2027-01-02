// MISHEARD-1 browser proof, in the real page with a stand-in model and scripted hearing: whole talks
// through the microphone, in the words her recogniser really wrote when they were said aloud. Every
// turn is done by its tool, the chat shows what she took it for, and her model is never asked.
// Usage: NODE_PATH=$(npm root -g) node tests/misheard-browser.mjs [output folder]   (ONLY=phone or desktop)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

/** [what her ears wrote, what stands in the chat, what she answers] */
const TALKS = {
  desktop: [
    ["Um, city timer for 10 minutes.", /^Set a timer for 10 minutes/, /^Your timer is set: 10 minutes/],
    ["Uh, make it 12.", /make it 12/i, /12 minutes/],
    ["at, two and a half pounds of chicken to the list.", /^Add,? two and a half pounds of chicken to the list/, /on your shopping list/],
    ["And some, like, olive oil too.", /olive oil/, /olive oil/i],
    ["How many milliliters and two cups?", /^How many milliliters in two cups/, /^2 cups is about 473\.2 milliliters/],
    ["lit $126 four ways.", /^Split \$126 four ways/, /\$31\.50/],
  ],
  phone: [
    ["How much Zertec can I give my 3 year old?", /^How much Zyrtec can I give my 3 year old/, /^2\.5 mL once a day/],
    ["IP $20 for parking.", /^I paid \$20 for parking/, /^Written down: \$20/],
    ["I spent 6380 at the grocery store.", /^I spent \$63\.80/, /\$63\.80/],
    ["Um, log a run.", /^Log a run/i, /^How far was it/],
    ["Two and a half miles.", /^Two and a half miles/, /^Written down: 2\.5 miles, run/],
    ["At lunch with Mike tomorrow at noon.", /^Add lunch with Mike tomorrow at noon/, /Lunch with Mike/i],
    ["What time is air in London?", /^What time is it in London/, /in London/],
  ],
};
const init = () => {
  let room, mic;
  navigator.mediaDevices.getUserMedia = async () => { room ??= new AudioContext(); mic ??= room.createGain(); const into = room.createMediaStreamDestination(); mic.connect(into); return into.stream; };
  globalThis.talk = on => { if (!on) return globalThis.tone.stop(); const tone = globalThis.tone = room.createOscillator(), loud = room.createGain(); loud.gain.value = .3; tone.frequency.value = 180; tone.connect(loud).connect(mic); tone.start(); };
};
await Promise.all([["phone", PHONE], ["desktop", DESKTOP]].filter(([name]) => !process.env.ONLY || process.env.ONLY === name).map(async ([name, options]) => {
  let heard = "", asked = [];
  const app = await launch(process.argv[2] ?? "/tmp/misheard", {
    args: ["--autoplay-policy=no-user-gesture-required", "--disable-3d-apis"],
    native(command) {
      if (command === "athena_voice_status") return { available: false, reason: "Test" };
      if (command === "athena_hearing_status") return { available: true, reason: "Test" };
      if (command === "athena_hear") return heard;
      if (/^athena_(hearing|languages)_warm$/.test(command)) return null;
      throw new Error("Not in this stand-in");
    },
    answer: said => { asked.push(said); return "Understood."; },
  });
  const { page, errors, shot } = await app.open({ ...options, reducedMotion: "reduce" }, { init, storage: { "athena.tour": "done" } });
  const count = () => page.locator("#messages .message").count();
  const speak = async words => {
    if (await page.getAttribute("#voice-in", "aria-pressed") !== "true") await page.evaluate(() => document.querySelector("#voice-in").click());
    await page.waitForFunction(() => document.querySelector("#voice-in").getAttribute("aria-pressed") === "true" && !/Working/.test(document.querySelector("#composer-hint").textContent)); await page.waitForTimeout(500);
    heard = words; await page.evaluate(() => talk(true)); await page.waitForTimeout(700); await page.evaluate(() => talk(false));
  };
  for (const [ears, mine, hers] of TALKS[name]) {
    const before = await count(); await speak(ears);
    await page.waitForFunction(before => document.querySelectorAll("#messages .message").length > before + 1, before, { timeout: 15_000 });
    await page.waitForFunction(() => { const last = [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.innerText; const same = last && last === globalThis.was; globalThis.was = last; return same; }, null, { polling: 150, timeout: 8000 });
    const [said, answer] = await page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].slice(-2).map(each => each.innerText.trim()));
    if (process.env.SHOW) { console.log(`${name}: ${ears}\n  | ${said}\n  | ${answer.replace(/\n+/g, " ").slice(0, 200)}`); continue; }
    assert.match(said, mine, ears); assert.match(answer, hers, `${ears}: ${answer}`);
  }
  // One word again and again is not sent: she asks for it once more.
  const before = await count(); await speak("Keep Keep Keep Keep Keep Keep Keep Keep Keep Keep Keep Keep");
  await page.waitForFunction(() => /one word over and over/.test(document.querySelector("#composer-hint").textContent), null, { timeout: 8000 });
  await shot(`${name}-talk`); assert.equal(await count(), before, "nothing is added to the chat"); assert.deepEqual(errors, []);
  assert.deepEqual(asked, [], "her model is never asked"); await app.close();
}));
console.log("MISHEARD-1 browser proof passed.");
