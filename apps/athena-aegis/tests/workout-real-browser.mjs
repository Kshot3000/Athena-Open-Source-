// WORKOUT-TALK-1 browser proof: talks about workouts in the real app, with a
// stand-in for her model that answers one fixed word, so a sentence that is lost
// is seen at once. On a PC, on a phone, and by voice in the middle of a workout.
// Usage: NODE_PATH=$(npm root -g) node tests/workout-real-browser.mjs [folder]
// ONLY=desktop,phone,voice does some of them. SHOW=1 prints what was said.
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

let heard = "", lines = []; const wrong = [], wanted = name => !process.env.ONLY || process.env.ONLY.split(",").includes(name);
const app = await launch(process.argv[2] ?? "/tmp/workout-real", { args: ["--autoplay-policy=no-user-gesture-required"], answer: () => "MODEL.", native(command, args) {
  if (command === "athena_voice_status") return { available: true, reason: "Test" }; if (command === "athena_speak") { lines.push(args.text); return []; } if (command === "athena_hearing_status") return { available: true, reason: "Test" }; if (command === "athena_hear") return heard;
  if (/^athena_(?:hearing|languages|voice)_warm$/.test(command)) return null; throw new Error("Not in this stand-in");
} });
const CLOCK = () => { let ahead = 0; const now = performance.now.bind(performance), frame = window.requestAnimationFrame.bind(window); performance.now = () => now() + ahead; window.requestAnimationFrame = act => frame(at => act(at + ahead)); window.passTime = ms => { ahead += ms; }; };
const passing = page => async seconds => { for (let at = 0; at < seconds; at++) await page.evaluate(() => { window.passTime(980); return new Promise(done => window.requestAnimationFrame(() => window.requestAnimationFrame(done))); }); };
const text = (page, name) => page.textContent(`#workout [data-workout=${name}]`), movesOn = page => page.$$eval("#workout [data-move]", all => all.map(node => node.dataset.move));

async function talks(name, options) {
  const { page, say, lastReply, errors, shot, context } = await app.open(options, { init: CLOCK }), pass = passing(page);
  /** Says it. `where`: what the page shows then, or false when it stays closed. */
  const ask = async (words, want, where = false) => {
    await page.evaluate(() => document.querySelector("#workout[open]")?.close()); await say(words);
    await page.waitForFunction(words => { const all = [...document.querySelectorAll("#messages .message")].slice(-2); return all[0]?.textContent.includes(words) && all[1]?.matches(".message-athena"); }, words, { timeout: 8_000 }).catch(() => {}); if (where !== false) await page.waitForSelector("#workout[open]", { timeout: 5_000 }).catch(() => {});
    const reply = (await lastReply()).replace(/\s+/g, " "), open = await page.isVisible("#workout[open]"), at = open ? `${await page.getAttribute("#workout", "data-at")} ${await page.getAttribute("#workout [data-kind][aria-pressed=true]", "data-kind")} ${await text(page, "name")}` : "";
    if (process.env.SHOW) console.log(`> ${words}\n  ${reply.slice(0, 260)}${open ? `   [${at}]` : ""}`); if (!want.test(reply)) wrong.push(`${name}, ${words} => ${reply.slice(0, 200)}`); if (where === false ? open : !where.test(at)) wrong.push(`${name}, ${words}: the page shows ${at || "nothing"}`);
  };
  await ask("how do I do a squat", /^Squats: Feet as wide.+Stop if your chest hurts/, /^pick strong Squats$/); await page.waitForTimeout(900); await shot(`${name}-squat`); assert.equal(await page.getAttribute("#workout [data-move=squat]", "aria-pressed"), "true"); assert.deepEqual(await page.evaluate(() => { const root = document.querySelector("#workout"); return root.scrollHeight - root.clientHeight; }), 0);
  await ask("what does it work", /^Squats: for your legs and hips/); await ask("I can't do push-ups", /^Easier: push-ups on your knees/); await ask("show me", /^Push-ups on your knees/, /^pick strong Push-ups on your knees$/);
  await ask("10 minute workout without jumping jacks", /^I left out jumping jacks\. Let's move for 10 minutes/, /^go strong March/); await page.keyboard.press("Escape"); assert.ok(!(await movesOn(page)).includes("jacks")); await shot(`${name}-without`);
  await ask("no squats, my knees hurt", /^I left out squats, lunges and what is done on your knees\. Let's move gently.+a doctor/, /^go gentle March/); await ask("what moves are in it", /^\d moves in 10 minutes: march in place, (?!.*(?:squats|jumping jacks|on your knees))/); await ask("something else", /^I picked one\..+gently|^I picked one\. Let's stretch/, /^go (?:gentle|stretch)/); assert.doesNotMatch(await page.evaluate(() => document.querySelector("#workout [data-workout=name]").textContent), /Squats|Lunges/);
  await ask("warm up with me before my run", /^Before you begin, something light\. Let's move gently for 5 minutes/, /^go gentle/); await ask("an hour workout", /^30 minutes is the longest I lead/, /^go strong/); await ask("do I need a mat", /^No, nothing but some room\. For the moves on the floor a mat/);
  await ask("write it down", /^No workout has run here long enough/); assert.equal(await page.evaluate(() => localStorage.getItem("athena.track.v1")), null);
  // One is really done: then there are minutes to write down, once and after a yes.
  await ask("3 minute workout", /^Let's move for 3 minutes/, /^go strong/); for (let i = 0; i < 70 && !await page.isVisible("#workout [data-workout=end]"); i++) await pass(4); await ask("that was hard", /^But you did 3 minutes\. Well done/); await ask("how many calories did I burn", /^Roughly 15 to 25 calories in 3 minutes, for somebody of 155 pounds/); await shot(`${name}-after`);
  await ask("I did my workout", /^Well done\. Shall I write the 3 minutes into Keep track\?/); await ask("yes", /^Written down in Keep track: 3 minutes of exercise/); await ask("log it", /in Keep track already/); assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem("athena.track.v1"))).items.length, 1);
  await ask("did I work out today", /^Yes: 3 minutes/); await ask("30 second plank", /plank timer is set: 30 seconds/); await ask("my knees hurt", /^(?!.*(?:left out|Let's move))/);
  await ask("what workout should I do today", /^20 minutes, no equipment/); await ask("let's do it", /^This is one of my own.+20 minutes/, /^go strong/);
  assert.deepEqual(errors, []); await context.close();
}
async function voice() {
  const { page, calls, errors, shot, context } = await app.open({ ...PHONE, viewport: { width: 360, height: 640 } }, { init: () => {
    let room, mic; navigator.mediaDevices.getUserMedia = async () => { room ??= new AudioContext(); mic ??= room.createGain(); const into = room.createMediaStreamDestination(); mic.connect(into); return into.stream; };
    window.talk = on => { if (!on) return window.tone.stop(); const tone = window.tone = room.createOscillator(), loud = room.createGain(); loud.gain.value = .3; tone.frequency.value = 180; tone.connect(loud).connect(mic); tone.start(); };
  } }), hears = () => calls.filter(([command]) => command === "athena_hear").length, count = () => page.locator("#messages .message").count();
  const speak = async words => {
    if (await page.getAttribute("#voice-in", "aria-pressed") !== "true") await page.evaluate(() => document.querySelector("#voice-in").click());
    await page.waitForFunction(() => document.querySelector("#voice-in").getAttribute("aria-pressed") === "true" && !/Working/.test(document.querySelector("#composer-hint").textContent)); await page.waitForTimeout(500);
    const before = hears(); heard = words; lines = []; await page.evaluate(() => window.talk(true)); await page.waitForTimeout(700); await page.evaluate(() => window.talk(false)); for (let i = 0; i < 100 && hears() === before; i++) await page.waitForTimeout(60); assert.equal(hears(), before + 1, `${words}: heard`); await page.waitForTimeout(500); if (process.env.SHOW) console.log(`> ${words}\n  ${lines.join(" ")}`); return lines.join(" ");
  };
  await speak("Leg day workout."); await page.waitForSelector("#workout[data-at=go]"); const said = await count();
  await speak("Skip this one."); assert.equal(await text(page, "name"), "Squats"); assert.match(await speak("I can't do squats."), /I leave out squats\. Coming up: Lunges/); assert.equal(await text(page, "name"), "Lunges"); assert.match(await speak("What does this work?"), /Lunges: for your legs and hips/); assert.match(await speak("How many more?"), /moves, with this one/); assert.match(await speak("What's next?"), /Lunges|After this/);
  await speak("My knee hurts."); assert.equal(await text(page, "pause"), "Go on", "it waits"); await shot("voice-hurts"); await speak("Start over."); assert.equal(await text(page, "pause"), "Pause"); assert.equal(await text(page, "name"), "March in place"); await speak("Stop talking."); assert.equal(await page.getAttribute("#workout [data-workout=voice]", "aria-pressed"), "false");
  assert.equal(await count(), said, "none of it fills the chat"); await speak("My chest hurts."); assert.equal(await text(page, "pause"), "Go on"); assert.ok(await count() > said, "her careful answer is in the chat"); assert.match(await page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1).textContent), /911|emergency/i);
  assert.deepEqual(errors, []); await context.close();
}
await Promise.all([wanted("desktop") && talks("desktop", DESKTOP), wanted("phone") && talks("phone", PHONE), wanted("voice") && voice()]);
await app.close(); assert.deepEqual(wrong, []); console.log("Talk about workouts: passes");
