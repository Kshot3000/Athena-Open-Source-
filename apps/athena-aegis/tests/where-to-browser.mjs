// WHERE-TO-1 browser proof, in the real page with a stand-in model and scripted hearing: what is
// said through the microphone opens the page it names, also out of World, and never asks her model.
// Usage: NODE_PATH=$(npm root -g) node tests/where-to-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
let heard = "", asked = [];
const app = await launch(process.argv[2] ?? "/tmp/where-to", {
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
const init = () => {
  let room, mic;
  navigator.mediaDevices.getUserMedia = async () => { room ??= new AudioContext(); mic ??= room.createGain(); const into = room.createMediaStreamDestination(); mic.connect(into); return into.stream; };
  globalThis.talk = on => { if (!on) return globalThis.tone.stop(); const tone = globalThis.tone = room.createOscillator(), loud = room.createGain(); loud.gain.value = .3; tone.frequency.value = 180; tone.connect(loud).connect(mic); tone.start(); };
};
const only = process.env.ONLY;
for (const [name, options] of [["phone", PHONE], ["desktop", DESKTOP]].filter(([name]) => !only || only === name)) {
  const { page, errors, calls, shot, lastReply } = await app.open(options, { init });
  const listening = () => page.waitForFunction(() => document.querySelector("#voice-in").getAttribute("aria-pressed") === "true" && !/Working/.test(document.querySelector("#composer-hint").textContent));
  // As her ears do it: a page on top of the Ask bar keeps the keyboard out, and not a voice.
  // The one before must have gone first: nobody types this fast.
  const say = async words => { await page.waitForSelector("#composer:not([data-sent])", { state: "attached" }); return page.evaluate(words => { const box = document.querySelector("#prompt"); box.value = words; box.dispatchEvent(new Event("input", { bubbles: true })); document.querySelector("#composer").requestSubmit(); }, words); };
  const hears = () => calls.filter(([command]) => command === "athena_hear").length;
  const speak = async words => {
    if (await page.getAttribute("#voice-in", "aria-pressed") !== "true") await page.evaluate(() => document.querySelector("#voice-in").click());
    await listening(); await page.waitForTimeout(500);
    const before = hears(); heard = words;
    await page.evaluate(() => talk(true)); await page.waitForTimeout(700); await page.evaluate(() => talk(false));
    for (let i = 0; i < 100 && hears() === before; i++) await page.waitForTimeout(60);
    assert.equal(hears(), before + 1, `${words}: heard`); await page.waitForTimeout(500);
    assert.equal(await page.inputValue("#prompt"), "", `${words}: nothing is left in the Ask bar`);
    assert.equal(await page.getAttribute("#voice-in", "aria-pressed"), "true", `${words}: the talk goes on`);
  };
  const open = id => page.evaluate(id => document.getElementById(id).open, id), none = () => page.evaluate(() => !document.querySelector("dialog[open]"));
  await speak("Um, can you go to chess?"); assert.ok(await open("chess"), "chess"); await shot(`${name}-chess`);
  await speak("Okay so, take me to the night sky, please."); assert.ok(await open("sky"), "night sky"); assert.ok(!await open("chess"));
  await speak("go back"); assert.ok(await none(), "go back");
  await speak("start a new chat");
  await speak("open grass"); assert.ok(await open("graphs"), "graphs");
  await speak("Take me home."); assert.ok(await none(), "home");
  await speak("open explore"); assert.ok(await page.locator("#oly-explore").isVisible(), "explore");
  // With the globe open her words steer it, until they name another page.
  await speak("open the world"); assert.ok(await page.locator("dialog.world").evaluate(node => node.open), "world");
  await speak("Take me to chess."); assert.ok(await open("chess"), "out of World"); assert.ok(!await page.locator("dialog.world").evaluate(node => node.open));
  await speak("close this page"); assert.ok(await none(), "closed");
  await speak("Um, open my files"); assert.ok(await page.locator("#page-files").isVisible(), "files");
  // The owner's own examples.
  await speak("Show me the last thirty days of electric cars."); assert.ok(await open("pulse"), "Last 30 days"); assert.match(await page.evaluate(() => document.querySelector("#pulse").textContent + [...document.querySelectorAll("#pulse input")].map(field => field.value).join(" ")), /electric cars/); await shot(`${name}-last-30-days`);
  await speak("show me your tools"); assert.ok(await page.locator("#oly-explore").isVisible(), "tools"); await shot(`${name}-tools`);
  if (name === "phone") { await speak("open the marketplace"); assert.match(await lastReply(), /I heard “marketplace”, and I have no page with that name/); await shot("phone-no-page"); assert.deepEqual(asked, []); }
  // She tells about the place then, and her microphone waits, so this comes last.
  await speak("show me Chicago"); assert.ok(await page.locator("dialog.world").evaluate(node => node.open), "God's Eye"); await page.waitForTimeout(1500); await shot(`${name}-chicago`); assert.match(await page.locator("dialog.world").textContent(), /Chicago/); assert.doesNotMatch(await page.locator("dialog.world").textContent(), /could not reach the place search/);
  assert.deepEqual(asked, [], "her model was not asked");
  // Every card there is opens the same page when it is asked for by name.
  await page.evaluate(() => document.querySelector("#voice-in").click());
  const cards = await page.evaluate(() => [...document.querySelectorAll(".ability[id^=nav-]")].filter(card => !card.hidden && !card.disabled && !card.hasAttribute("aria-pressed")).map(card => [card.id, card.querySelector("b").textContent.trim()]));
  const seen = () => page.evaluate(() => { const at = [...document.querySelectorAll("dialog[open]")].map(node => node.id || node.className).join(), view = document.querySelector("#olympus").dataset; return at || `${[...document.querySelectorAll(".oly-page")].find(part => part.checkVisibility({ visibilityProperty: true, opacityProperty: true }))?.id ?? `the ${view.view}`}`; });
  // Between two groups neither is there yet, longer on a busy machine.
  const where = async () => { let at = await seen(); for (let i = 0; i < 20 && at === "the group"; i++) { await page.waitForTimeout(60); at = await seen(); } return at; };
  const lost = [];
  for (const [id, title] of cards) {
    if (id === "nav-folders" || id === "nav-files") continue; // They open the device's own window.
    const clean = async () => { await say("go home"); await page.waitForTimeout(80); };
    await clean(); const home = await where();
    await page.evaluate(id => document.getElementById(id).click(), id); await page.waitForTimeout(120); let right = await where(); for (let turn = 0; turn < 12 && right === home; turn++) { await page.waitForTimeout(150); right = await where(); }
    await clean(); await say(`Um, can you pull up ${title} for me?`); let got; for (let turn = 0; turn < 12 && got !== right; turn++) { await page.waitForTimeout(150); got = await where(); }
    if (got !== right || right === home) lost.push([title, right, got]);
  }
  await say("go home"); console.log(name, cards.length, "cards"); assert.deepEqual(lost, []); assert.deepEqual(asked, []);
  if (name === "phone") for (const [ask, reply] of [["open my real places", /too heavy for a phone/], ["pull up dictation", /only in Athena for the PC/]]) { await say(ask); await page.waitForTimeout(200); assert.match(await lastReply(), reply); }
  assert.deepEqual(errors, []);
}
await app.close(); console.log("Where to: every check passed.");
