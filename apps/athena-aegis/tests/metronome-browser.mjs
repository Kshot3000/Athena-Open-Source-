// METRONOME-1 browser proof: asked for in the chat, by hand and by voice. Every
// click given to the sound card is written down, and its moment is checked.
// Usage: NODE_PATH=$(npm root -g) node tests/metronome-browser.mjs [folder]
// ONLY=pc,phone,window,small,tall,german,still,voice,shut does some of them.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch, risen, tooWide } from "./view-harness.mjs";

let heard = "";
const folder = resolve(process.argv[2] ?? "/tmp/metronome"), app = await launch(folder, { args: ["--autoplay-policy=no-user-gesture-required"], native(command) {
  if (command === "athena_voice_status") return { available: false, reason: "Test" }; if (command === "athena_hearing_status") return { available: true, reason: "Test" }; if (command === "athena_hear") return heard;
  if (/^athena_(hearing|languages)_warm$/.test(command)) return null; throw new Error("Not in this stand-in");
} });
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["tall", { viewport: { width: 820, height: 1000 } }], ["german", PHONE], ["still", { ...DESKTOP, reducedMotion: "reduce" }]];
const EAR = () => { window.clicks = []; const start = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (at) { if (document.querySelector("#metronome")?.open) window.clicks.push({ at, late: at < this.context.currentTime }); return start.apply(this, arguments); }; };
try {
  for (const [size, options] of SIZES.filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    const { page, errors, shot, say, lastReply, context } = await app.open(options, { init: EAR, ...(size === "german" ? { storage: { "athena.language.v1": "de" } } : {}) });
    const part = name => `#metronome [data-met=${name}]`, press = where => options.isMobile ? page.tap(where) : page.click(where), text = name => page.textContent(part(name)), clicks = () => page.evaluate(() => window.clicks), clear = () => page.evaluate(() => { window.clicks.length = 0; }), wait = ms => page.waitForTimeout(ms);
    const inside = async when => {
      await risen(page);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#metronome *")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#metronome button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || box.width < 43.5 || node.scrollWidth > node.clientWidth + 1); }).map(node => node.dataset.met ?? node.textContent)), [], `${size}, ${when}: buttons large enough`);
      assert.deepEqual(await tooWide(page, "#metronome p, #metronome h3, #metronome span"), [], `${size}, ${when}: words fit`);
      assert.equal(await page.evaluate(() => document.querySelector("#metronome [data-met=go]").getBoundingClientRect().bottom <= innerHeight), true, `${size}, ${when}: Start is on the screen`);
      if (size !== "small") assert.equal(await page.evaluate(() => { const root = document.querySelector("#metronome"); return root.scrollHeight - root.clientHeight; }), 0, `${size}, ${when}: all of it on the screen`);
    };
    /** The clicks since the last `clear` are all `apart` seconds from each other and none came too late. */
    const steady = async (apart, least = 3) => { const all = await clicks(); assert.ok(all.length >= least, `${size}: ${all.length} clicks`); assert.ok(all.every(each => !each.late)); for (let nr = 1; nr < all.length; nr++) assert.ok(Math.abs(all[nr].at - all[nr - 1].at - apart) < 1e-6, `${size}: ${all[nr].at - all[nr - 1].at} is not ${apart}`); };
    await openAbility(page, "nav-metronome"); await page.waitForSelector("#metronome[open]"); await wait(600); assert.equal((await clicks()).length, 0, "nothing sounds until Start"); await inside("first page"); await shot(`${size}-first`);
    if (size === "german") {
      await press(part("climb")); await press(part("tap")); await inside("goal"); await shot("german"); assert.doesNotMatch(await page.innerText("#metronome"), /\b(?:the|beats|faster|every|tap|again|sound|light)\b/i);
      await press(part("close")); await say("Metronom mit 80"); await page.waitForSelector("#metronome[open]"); assert.equal(await text("speed"), "80"); assert.match(await lastReply(), /^Hier ist dein Takt, 80 Schläge/); assert.deepEqual(errors, []); await context.close(); console.log("german: passes"); continue;
    }
    await press(part("go")); await wait(1500); await steady(.6, 2); assert.equal(await text("go"), "Stop"); await inside("beating"); await shot(`${size}-beating`);
    await press(part("go")); await clear(); await wait(500); assert.equal((await clicks()).length, 0, "Stop stops"); await press(part("close")); await page.waitForSelector("#metronome", { state: "hidden" });

    // Asked for: it beats at once, and she keeps quiet.
    await clear(); await say("metronome at 120 in 3/4"); await page.waitForSelector("#metronome[open]"); await wait(1700); await steady(.5); assert.equal(await text("speed"), "120"); assert.equal(await text("beats"), "3"); assert.equal(await page.locator(`${part("lights")} button`).count(), 3);
    // More clicks to a beat, a longer bar, a silent beat.
    await press(`${part("parts")} button:nth-child(2)`); await wait(600); await clear(); await wait(1000); await steady(.25); await press(`${part("parts")} button:nth-child(1)`);
    for (let nr = 0; nr < 9; nr++) await press(part("further")); assert.equal(await text("beats"), "12"); assert.equal(await page.isDisabled(part("further")), true); await inside("twelve"); await shot(`${size}-twelve`); for (let nr = 0; nr < 8; nr++) await press(part("fewer"));
    const first = `${part("lights")} button:nth-child(2)`; await press(first); assert.equal(await page.getAttribute(first, "aria-label"), "Beat 2: silent"); await press(first); assert.equal(await page.getAttribute(first, "aria-label"), "Beat 2: strong"); await press(first); assert.equal(await page.getAttribute(first, "aria-label"), "Beat 2: plain");
    await press(part("climb")); assert.equal(await text("goalsaid"), "5 faster every 4 bars, up to 150"); await press(part("goalmore")); assert.equal(await text("goalsaid"), "5 faster every 4 bars, up to 155"); await inside("getting faster"); await shot(`${size}-faster`); await press(part("climb"));
    // Tapping, one press, a held press, the slider.
    const box = await page.locator(part("tap")).boundingBox(); assert.ok(box); await page.evaluate(async where => { const node = document.querySelector(where); for (let nr = 0; nr < 5; nr++) { node.dispatchEvent(new PointerEvent("pointerdown", { button: 0, bubbles: true })); await new Promise(done => setTimeout(done, 750)); } }, part("tap")); const tapped = Number(await text("speed")); assert.ok(tapped >= 72 && tapped <= 82, `tapped ${tapped}`);
    await press(part("more")); assert.equal(await text("speed"), String(tapped + 1)); await page.fill(part("slide"), "60"); assert.equal(await text("speed"), "60"); assert.equal(await text("name"), "Adagio");
    if (!options.isMobile) { await page.hover(part("more")); await page.mouse.down(); await wait(900); await page.mouse.up(); const now = Number(await text("speed")); assert.ok(now >= 63 && now <= 70, `held: ${now}`); await wait(300); assert.equal(Number(await text("speed")), now); await page.keyboard.press("ArrowDown"); assert.equal(Number(await text("speed")), now - 1); }
    await press(part("close")); await page.waitForSelector("#metronome", { state: "hidden" }); await clear(); await wait(400); assert.equal((await clicks()).length, 0, "closed is quiet"); assert.match(await lastReply(), /^Here is your beat, 120 beats a minute\.$/);
    if (size === "pc") {
      await say("metronome at 400"); await page.waitForSelector("#metronome[open]"); await wait(400); assert.equal(await text("told"), "The metronome goes from 30 to 250 beats a minute."); await press(part("close"));
      await say("open the metronome"); await page.waitForSelector("#metronome[open]"); await clear(); await wait(300); assert.equal((await clicks()).length, 0, "only looking"); await press(part("close"));
      // It gets faster by itself, up to the goal.
      await say("start a metronome at 245 and speed up to 250"); await wait(5200); assert.equal(await text("speed"), "250"); await press(part("close"));
    }
    assert.deepEqual(errors, []); await context.close(); console.log(`${size}: passes`);
  }
  // By voice, with scripted hearing: the beat goes on under "faster", and "stop" ends it but not the talk.
  if (!process.env.ONLY || process.env.ONLY === "voice") {
    const { page, calls, errors, context } = await app.open(PHONE, { init: () => {
      let room, mic; navigator.mediaDevices.getUserMedia = async () => { room ??= new AudioContext(); mic ??= room.createGain(); const into = room.createMediaStreamDestination(); mic.connect(into); return into.stream; };
      window.talk = on => { if (!on) return window.tone.stop(); const tone = window.tone = room.createOscillator(), loud = room.createGain(); loud.gain.value = .3; tone.frequency.value = 180; tone.connect(loud).connect(mic); tone.start(); };
    } });
    const hears = () => calls.filter(([command]) => command === "athena_hear").length, speed = () => page.textContent("#metronome [data-met=speed]"), state = () => page.textContent("#metronome [data-met=go]"), lines = () => page.locator("#messages .message").count();
    const speak = async words => {
      if (await page.getAttribute("#voice-in", "aria-pressed") !== "true") await page.evaluate(() => document.querySelector("#voice-in").click());
      await page.waitForFunction(() => document.querySelector("#voice-in").getAttribute("aria-pressed") === "true" && !/Working/.test(document.querySelector("#composer-hint").textContent)); await page.waitForTimeout(500);
      const before = hears(); heard = words; await page.evaluate(() => window.talk(true)); await page.waitForTimeout(700); await page.evaluate(() => window.talk(false)); for (let i = 0; i < 100 && hears() === before; i++) await page.waitForTimeout(60); assert.equal(hears(), before + 1, `${words}: heard`); await page.waitForTimeout(500);
    };
    await speak("Start a metronome at 90, please."); assert.equal(await speed(), "90"); assert.equal(await state(), "Stop"); const said = await lines();
    await speak("A little faster."); assert.equal(await speed(), "94"); assert.equal(await state(), "Stop"); await speak("In three."); assert.equal(await page.textContent("#metronome [data-met=beats]"), "3");
    await speak("Stop."); assert.equal(await state(), "Start"); assert.equal(await page.getAttribute("#voice-in", "aria-pressed"), "true", "the talk goes on"); await speak("Start again."); assert.equal(await state(), "Stop"); assert.equal(await lines(), said, "none of it fills the chat");
    await speak("Go back."); assert.equal(await page.locator("#metronome[open]").count(), 0); assert.deepEqual(errors, []); await context.close(); console.log("voice: passes");
  }
  // A device that keeps the sound shut until a press says so, and the press then works.
  if (!process.env.ONLY || process.env.ONLY === "shut") {
    const { page, say, errors, context } = await app.open(PHONE, { init: () => { const resume = AudioContext.prototype.resume; window.shut = true; Object.defineProperty(AudioContext.prototype, "state", { get() { return window.shut ? "suspended" : "running"; } }); AudioContext.prototype.resume = function () { return window.shut ? new Promise(() => {}) : resume.call(this); }; } });
    await say("metronome at 90"); await page.waitForFunction(() => document.querySelector("#metronome [data-met=told]").textContent === "Press Start to hear the beat."); await page.evaluate(() => { window.shut = false; }); await page.tap("#metronome [data-met=go]"); await page.waitForSelector("#metronome [data-met=lights] [data-now]"); assert.deepEqual(errors, []); await context.close(); console.log("shut: passes");
  }
  console.log(`Metronome: passes, pictures in ${folder}`);
} finally { await app.close(); }
