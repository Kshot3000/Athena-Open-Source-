// ROOM-REAL-1 browser proof: a room planned by saying what it is like, in the
// real chat with everything that listens before the planner, and by voice
// while the plan is open.
// Usage: NODE_PATH=$(npm root -g) node tests/roomplan-talk-browser.mjs [folder]
// ONLY=pc,phone,voice does some of them.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { ROOMPLAN_KEY } from "../ui/roomplan-logic.mjs";

let heard = ""; const only = process.env.ONLY?.split(","), does = name => !only || only.includes(name);
const folder = resolve(process.argv[2] ?? "/tmp/roomplan-talk"), app = await launch(folder, { answer: () => "From her model.", args: ["--autoplay-policy=no-user-gesture-required"], native(command) {
  if (command === "athena_voice_status") return { available: false, reason: "Test" }; if (command === "athena_hearing_status") return { available: true, reason: "Test" }; if (command === "athena_hear") return heard;
  if (/^athena_(hearing|languages)_warm$/.test(command)) return null; throw new Error("Not in this stand-in");
} });
const keptIn = page => page.evaluate(key => { const all = JSON.parse(localStorage.getItem(key)); return all?.rooms[all.at]; }, ROOMPLAN_KEY);
// [what is said, what she answers, whether the plan opens, what is kept afterwards]
const TALKS = [
  [["Plan my bedroom, 14 by 15 feet", /^Here is the room to scale/, true], ["Put the bed on the left wall", /^The king bed stands on the left wall now\./, true, room => assert.equal(room.items.find(({ kind }) => kind === "king").turn, 270)], ["Make the bed a queen", /^A queen bed stands there now in place of the king bed/, true], ["Where should the desk go?", /^On the top wall: /, false], ["Add a desk on the top wall", /^A desk stands on the top wall now\./, true], ["Make it 48 inches wide", /^The desk is 4 ft by 2 ft 4 in now\./, true, room => assert.equal(room.items.find(({ kind }) => kind === "desk").w, 121.9)], ["Is there room to walk around the bed?", /Around the queen bed there is /, false], ["How much space is left?", /^\d+ sq ft of the 210 sq ft are free/, false], ["Undo that", /^Taken back\.$/, true, room => assert.equal(room.items.find(({ kind }) => kind === "desk").w, 139.7)]],
  [["Plan my living room, 14 by 18 feet", /^Here is/, true], ["The couch is 90 inches", /^The sofa is 7 ft 6 in by 3 ft now\./, true], ["Put the tv across from the couch", /^The TV stand stands across from the sofa/, true], ["Add a treadmill", /^A treadmill is in your living room now\. I took a usual size/, true], ["It's 35 by 75 inches", /^The treadmill is 2 ft 11 in by 6 ft 3 in now\./, true], ["Get rid of the plant", /^The plant is out\.$/, true], ["What's in the way?", /^Nothing is in the way/, false], ["Will a king size piano bench band fit", /^From her model\.$/, false]],
  [["Design a 12 by 14 dining room", /^Here is/, true], ["Put 8 chairs around the table", /^8 chairs stand around the dining table now\.$/, true], ["The window is on the left wall", /^The window is on the left wall now\./, true, room => assert.equal(room.holes.find(({ kind }) => kind === "window").wall, 3)], ["Move the door to the right wall", /^The door is on the right wall now\./, true], ["How far is the table from the sideboard?", /^There is .* between the dining table and the sideboard\.$/, false], ["Make the room 2 feet longer", /^The room is 12 ft by 16 ft now\.$/, true], ["Put the bed on the left wall", /^I don't see a bed on the plan\.$/, false], ["Open my dining room plan", /^Here is your plan/, true]],
  [["Will two twin beds fit in a 10 by 10 room?", /^Yes\. 2 twin beds fit into 10 ft by 10 ft/, true], ["What about a king bed?", /^Yes\. A usual king bed/, false], ["Make it a surprise", /^From her model\.$/, false], ["Put the bed on the left wall", /^From her model\.$/, false]],
];
async function talks([size, options], all) {
  for (const talk of all) {
    const { page, errors, say, shot, lastReply, context } = await app.open({ ...options, reducedMotion: "reduce" });
    for (const [words, want, opens, check] of talk) {
      await say(words); await page.waitForFunction(said => { const all = [...document.querySelectorAll("#messages .message")]; return all.length > 1 && all.at(-2).textContent.includes(said) && !/role="status"/.test(all.at(-1).innerHTML) && all.at(-1).textContent.trim(); }, words, { timeout: 6000 }).catch(() => {}); await page.waitForTimeout(250);
      assert.match((await lastReply()).trim(), want, `${size}: ${words}`); assert.equal(await page.evaluate(() => document.querySelector("#roomplan").open), opens, `${size}: ${words}: the plan is ${opens ? "open" : "closed"}`); check?.(await keptIn(page));
      if (opens) { if (/left wall|treadmill|chairs/.test(words)) { await shot(`${size}-${words.toLowerCase().replace(/\W+/g, "-")}`); assert.ok((await page.textContent("#roomplan [data-rp=said]")).trim(), "the page says something too"); } await page.evaluate(() => document.querySelector("#roomplan").close()); }
    }
    await shot(`${size}-chat-${TALKS.indexOf(talk) + 1}`); assert.deepEqual(errors, []); await context.close();
  }
}
/** With the plan open: changes are made there and then, a question is answered by her. */
async function voice() {
  const { page, calls, errors, shot, context, lastReply } = await app.open(PHONE, { init: () => {
    let room, mic; navigator.mediaDevices.getUserMedia = async () => { room ??= new AudioContext(); mic ??= room.createGain(); const into = room.createMediaStreamDestination(); mic.connect(into); return into.stream; };
    window.talk = on => { if (!on) return window.tone.stop(); const tone = window.tone = room.createOscillator(), loud = room.createGain(); loud.gain.value = .3; tone.frequency.value = 180; tone.connect(loud).connect(mic); tone.start(); };
  } });
  const hears = () => calls.filter(([command]) => command === "athena_hear").length, lines = () => page.locator("#messages .message").count(), said = () => page.textContent("#roomplan [data-rp=said]"), open = () => page.evaluate(() => document.querySelector("#roomplan").open);
  const speak = async words => {
    if (await page.getAttribute("#voice-in", "aria-pressed") !== "true") await page.evaluate(() => document.querySelector("#voice-in").click());
    await page.waitForFunction(() => document.querySelector("#voice-in").getAttribute("aria-pressed") === "true" && !/Working/.test(document.querySelector("#composer-hint").textContent)); await page.waitForTimeout(400);
    const before = hears(); heard = words; await page.evaluate(() => window.talk(true)); await page.waitForTimeout(700); await page.evaluate(() => window.talk(false)); for (let i = 0; i < 100 && hears() === before; i++) await page.waitForTimeout(60); assert.equal(hears(), before + 1, `${words}: heard`); await page.waitForTimeout(500);
  };
  await speak("Plan my bedroom, 14 by 15 feet."); await page.waitForSelector("#roomplan[open]"); const before = await lines();
  await speak("Put the bed on the left wall."); assert.match(await said(), /^The king bed stands on the left wall now\./); assert.equal((await keptIn(page)).items.find(({ kind }) => kind === "king").turn, 270); await speak("Make it a queen."); assert.match(await said(), /^A queen bed stands there now/); await speak("Add a window on the bottom wall."); assert.equal((await keptIn(page)).holes.length, 3); await shot("voice"); assert.equal(await lines(), before, "what is done on the page doesn't fill the chat");
  await speak("How big is the bed?"); assert.equal(await lines(), before + 2); assert.match(await lastReply(), /^The queen bed is 5 ft wide, 6 ft 8 in deep/); assert.equal(await open(), true); await speak("What's in the way?"); assert.match(await lastReply(), /^(?:Nothing is in the way|The )/); assert.deepEqual(errors, []); await context.close();
}
try {
  const SIZES = [["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => does(size)); await Promise.all([...SIZES.flatMap(size => [talks(size, TALKS.slice(0, 2)), talks(size, TALKS.slice(2))]), ...(does("voice") ? [voice()] : [])]);
  console.log(`Room talk: passes, pictures in ${folder}`);
} finally { await app.close(); }
