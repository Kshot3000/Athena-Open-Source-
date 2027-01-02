// WORKOUT-1 browser proof: asked for in the chat and by hand, led from the first
// move to the last, paused, skipped, ended early, written into Keep track.
// Usage: NODE_PATH=$(npm root -g) node tests/workout-browser.mjs [folder]
// ONLY=pc,phone,window,small,tall,german,still,voice does some of them.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

let heard = "";
const folder = resolve(process.argv[2] ?? "/tmp/workout"), app = await launch(folder, { args: ["--autoplay-policy=no-user-gesture-required"], native(command) {
  if (command === "athena_voice_status") return { available: false, reason: "Test" }; if (command === "athena_hearing_status") return { available: true, reason: "Test" }; if (command === "athena_hear") return heard;
  if (/^athena_(hearing|languages)_warm$/.test(command)) return null; throw new Error("Not in this stand-in");
} });
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["tall", { viewport: { width: 820, height: 1000 } }], ["german", PHONE], ["still", { ...DESKTOP, reducedMotion: "reduce" }]];
// The page's own clock is moved on, so a workout of minutes is over in seconds.
const CLOCK = () => { let ahead = 0; const now = performance.now.bind(performance), frame = window.requestAnimationFrame.bind(window); performance.now = () => now() + ahead; window.requestAnimationFrame = act => frame(at => act(at + ahead)); window.passTime = ms => { ahead += ms; }; };
try {
  for (const [size, options] of SIZES.filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    const { page, errors, shot, say, lastReply, context } = await app.open(options, { init: CLOCK, ...(size === "german" ? { storage: { "athena.language.v1": "de" } } : {}) });
    const touch = !!options.isMobile, part = name => `#workout [data-workout=${name}]`, press = name => touch ? page.tap(part(name)) : page.click(part(name)), text = name => page.textContent(part(name));
    // At most a second goes by in one picture, so the time is handed over in steps.
    const pass = async seconds => { for (let at = 0; at < seconds; at++) await page.evaluate(() => { window.passTime(980); return new Promise(done => window.requestAnimationFrame(() => window.requestAnimationFrame(done))); }); };
    const inside = async when => {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#workout *")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
      assert.equal(await page.evaluate(() => { const root = document.querySelector("#workout"); return root.scrollHeight - root.clientHeight; }), 0, `${size}, ${when}: all of it on the screen`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#workout button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (node.offsetHeight < 43.5 /* not the box: a pressed button sinks for a moment */ || node.scrollWidth > node.clientWidth + 1); }).map(node => node.textContent)), [], `${size}, ${when}: buttons large enough for their words`);
      assert.deepEqual(await tooWide(page, "#workout p, #workout h3"), [], `${size}, ${when}: words fit`);
      // The person of light is on the picture and whole: no lit dot at its edges.
      assert.deepEqual(await page.evaluate(() => { const canvas = document.querySelector("#workout canvas"), { width, height } = canvas, data = canvas.getContext("2d").getImageData(0, 0, width, height).data, lit = (x, y) => data[(y * width + x) * 4 + 3] > 200; let some = 0, edge = 0; for (let y = 0; y < height; y += 2) for (let x = 0; x < width; x += 2) if (lit(x, y)) { some++; if (x < 3 || y < 3 || x > width - 4) edge++; } return [some * 4 / (width * height) > .012, edge]; }), [true, 0], `${size}, ${when}: the figure`);
    };
    // By hand: the kinds, the minutes, a move picked from the list.
    await openAbility(page, "nav-workout"); await page.waitForSelector("#workout[open]"); await page.waitForTimeout(500); await inside("first page"); await shot(`${size}-first`);
    for (const kind of ["gentle", "chair", "stretch"]) { await page.click(`#workout [data-kind=${kind}]`); await pass(1); await inside(kind); if (kind === "chair" || size === "german") await shot(`${size}-${kind}`); }
    if (size === "german") { await press("start"); await pass(1); await inside("under way"); await shot("german-go"); assert.doesNotMatch(await page.innerText("#workout"), /\b(?:the|your|coming|skip|left|voice)\b/i); await pass(60); assert.doesNotMatch(await page.innerText("#workout"), /\b(?:the|your|coming|skip|left|voice)\b/i); await press("stop"); assert.deepEqual(await page.$$eval("#workout [data-part]:not([hidden])", all => all.map(node => node.textContent)), ["Alles", "Beine", "Arme", "Rücken"]); assert.deepEqual(errors, []); await context.close(); continue; }
    if (await page.isVisible(part("moves"))) { await page.click("#workout [data-move=quad]"); assert.equal(await text("name"), "Front of the leg"); await pass(12); assert.equal(await text("name"), "Front of the leg", "a picked move stays"); }
    await press("start"); await page.waitForTimeout(100); await page.keyboard.press("Escape"); assert.ok(await page.isVisible(part("start")), "Escape ends the workout, not the page"); await press("close"); await page.waitForSelector("#workout", { state: "hidden" });

    // Asked for: it starts at once, with the time that was asked for.
    await say("give me a 3 minute workout"); await page.waitForSelector("#workout[data-at=go]"); assert.equal(await text("when"), "Get ready"); assert.equal(await text("name"), "March in place"); assert.match(await text("left"), /^Time left: 3:0[6-9]$/); await inside("ready");
    await pass(9); assert.equal(await text("when"), "Now"); await inside("work"); await shot(`${size}-work`);
    // Paused, the time stands still, also when the window goes away.
    await press("pause"); assert.equal(await text("pause"), "Go on"); const count = await text("count"); await pass(4); assert.equal(await text("count"), count); await press("pause");
    await press("skip"); assert.deepEqual([await text("when"), await text("name")], ["Coming up", "Jumping jacks"]); await pass(3); await inside("rest"); await shot(`${size}-rest`); await pass(9); assert.equal(await text("when"), "Now"); await pass(1); await shot(`${size}-jacks`);
    if (!touch) { await page.keyboard.press("ArrowRight"); assert.equal(await text("name"), "Squats"); await page.keyboard.press("ArrowLeft"); assert.equal(await text("name"), "Jumping jacks"); } else { await press("skip"); await press("back"); assert.equal(await text("name"), "Jumping jacks"); }
    await press("voice"); assert.equal(await page.getAttribute(part("voice"), "aria-pressed"), "true", "asked by typing with her voice off, so it was off until now");
    let sides = false; for (let round = 0; round < 60 && !await page.isVisible(part("end")); round++) { await pass(4); sides ||= await text("when") === "Other side"; if (round % 6 === 0 && !await page.isVisible(part("end"))) await inside(`move ${await text("name")}`); }
    assert.ok(sides, "the side stretch changes sides"); assert.match(await text("stats"), /^You moved for [23] minutes\.$/); await inside("done"); await shot(`${size}-done`);
    await press("log"); assert.equal(await text("logged"), "Written down in Keep track."); assert.match(await page.evaluate(() => localStorage.getItem("athena.track.v1")), /"kind":"exercise".*"workout"/); assert.equal(await page.isVisible(part("log")), false);
    await press("again"); assert.ok(await page.isVisible(part("start"))); await press("close"); await page.waitForSelector("#workout", { state: "hidden" }); assert.match(await lastReply(), /^Let's move for 3 minutes\..*Stop if your chest hurts/);
    // WORKOUT-PARTS-1: easier afterwards, one part of the body, and orders said aloud.
    await say("make it easier"); await page.waitForSelector("#workout[data-at=go]"); assert.equal(await page.getAttribute("#workout [data-kind=gentle]", "aria-pressed"), "true"); assert.match(await text("left"), /^Time left: 3:0[6-9]$/); await press("stop"); await press("close"); await page.waitForSelector("#workout", { state: "hidden" }); assert.match(await lastReply(), /^Let's move gently for 3 minutes/);
    await say("5 minute leg and abs workout"); await page.waitForSelector("#workout[data-at=go]"); await press("skip"); assert.equal(await text("name"), "Squats"); await press("skip"); assert.equal(await text("name"), "Crunches"); assert.equal(await page.isVisible(part("hint")), false, "the microphone is off"); await press("stop");
    assert.deepEqual(await page.$$eval("#workout [data-part][aria-pressed=true]", all => all.map(node => node.dataset.part)), ["legs", "core"]); await page.click("#workout [data-part=arms]"); await pass(1); await inside("arms"); await shot(`${size}-arms`); await page.click("#workout [data-kind=stretch]"); assert.equal(await page.isVisible("#workout [data-part=core]"), false, "no stretches for them"); await page.click("#workout [data-part='']"); await press("close"); await page.waitForSelector("#workout", { state: "hidden" }); assert.match(await lastReply(), /It is for your legs\. It is for your abs\./);
    // Asked to see them, she only shows them. Every move of every kind stays whole on the picture.
    await say("show me your workouts"); await page.waitForSelector("#workout[data-at=pick]");
    for (const kind of size === "pc" || size === "phone" || size === "small" ? ["strong", "gentle", "chair", "stretch"] : []) { await page.click(`#workout [data-kind=${kind}]`); for (const part of await page.$$eval("#workout [data-part]:not([hidden])", all => all.map(node => node.dataset.part))) { await page.click(`#workout [data-part="${part}"]`); await pass(1); for (const id of await page.$$eval("#workout [data-move]", all => all.map(node => node.dataset.move))) { await page.evaluate(id => document.querySelector(`#workout [data-move=${id}]`).click(), id); await pass(2); await inside(id); } } }
    assert.deepEqual(errors, []); await context.close();
  }
  // WORKOUT-PARTS-1: by voice, with scripted hearing, on the smallest phone.
  if (!process.env.ONLY || process.env.ONLY.split(",").includes("voice")) {
    const { page, calls, errors, shot, context } = await app.open({ ...PHONE, viewport: { width: 360, height: 640 } }, { init: () => {
      let room, mic; navigator.mediaDevices.getUserMedia = async () => { room ??= new AudioContext(); mic ??= room.createGain(); const into = room.createMediaStreamDestination(); mic.connect(into); return into.stream; };
      window.talk = on => { if (!on) return window.tone.stop(); const tone = window.tone = room.createOscillator(), loud = room.createGain(); loud.gain.value = .3; tone.frequency.value = 180; tone.connect(loud).connect(mic); tone.start(); };
    } });
    const hears = () => calls.filter(([command]) => command === "athena_hear").length, text = name => page.textContent(`#workout [data-workout=${name}]`), lines = () => page.locator("#messages .message").count();
    const speak = async words => {
      if (await page.getAttribute("#voice-in", "aria-pressed") !== "true") await page.evaluate(() => document.querySelector("#voice-in").click());
      await page.waitForFunction(() => document.querySelector("#voice-in").getAttribute("aria-pressed") === "true" && !/Working/.test(document.querySelector("#composer-hint").textContent)); await page.waitForTimeout(500);
      const before = hears(); heard = words; await page.evaluate(() => window.talk(true)); await page.waitForTimeout(700); await page.evaluate(() => window.talk(false)); for (let i = 0; i < 100 && hears() === before; i++) await page.waitForTimeout(60); assert.equal(hears(), before + 1, `${words}: heard`); await page.waitForTimeout(500);
    };
    await speak("Leg day workout."); await page.waitForSelector("#workout[data-at=go]"); const said = await lines(); assert.ok(await page.isVisible("#workout [data-workout=hint]")); await shot("voice-hint");
    assert.equal(await page.evaluate(() => { const root = document.querySelector("#workout"); return root.scrollHeight - root.clientHeight; }), 0, "the hint has room");
    await speak("Pause."); assert.equal(await text("pause"), "Go on"); const count = await text("count"); await page.waitForTimeout(1300); assert.equal(await text("count"), count, "the time stands still"); await speak("I'm ready."); assert.equal(await text("pause"), "Pause");
    await speak("Skip this one."); assert.equal(await text("name"), "Squats"); await speak("How much longer?"); assert.equal(await page.getAttribute("#workout", "data-at"), "go");
    await speak("Stop."); assert.equal(await page.getAttribute("#workout", "data-at"), "pick", "too short to count"); assert.equal(await page.getAttribute("#voice-in", "aria-pressed"), "true", "the talk goes on"); await speak("Start."); assert.equal(await page.getAttribute("#workout", "data-at"), "go");
    assert.equal(await lines(), said, "none of it fills the chat"); assert.deepEqual(errors, []); await context.close();
  }
  console.log(`Workouts: passes, pictures in ${folder}`);
} finally { await app.close(); }
