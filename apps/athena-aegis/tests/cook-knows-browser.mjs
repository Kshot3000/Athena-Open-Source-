// KITCHEN-KNOWS-1 browser proof: in the kitchen she answers from the recipe itself
// and from what the app knows exactly, keeps the way back from the ingredients,
// and stays quiet when asked to.
// Usage: NODE_PATH=$(npm root -g) node tests/cook-knows-browser.mjs [folder]
// SHARP=1 takes the pictures twice as sharp. Her answers, her voice and what the microphone hears are stand-ins.
import assert from "node:assert/strict";
import { launch, tooWide } from "./view-harness.mjs";

const PANCAKES = `## Fluffy pancakes

Serves 4

**Ingredients**
- 2 cups all-purpose flour
- 2 tbsp sugar
- 1 tbsp baking powder
- 1/2 tsp salt
- 1 3/4 cups milk
- 2 large eggs
- 4 tbsp butter, melted

**Instructions**
1. Whisk the flour, sugar, baking powder and salt in a large bowl.
2. Beat the milk, eggs and butter in a second bowl until smooth.
3. Pour the wet mix into the dry mix, stir until just combined, and let the batter rest for 10 minutes.
4. Heat a pan over medium heat and brush it with a little butter.
5. Pour in 1/4 cup of batter for each pancake and cook for 2 to 3 minutes, until bubbles appear.
6. Flip and cook the other side for 1 minute, until golden.`;
let heard = ""; const asked = [], said = [];
const wav = seconds => { const count = Math.round(seconds * 24000), out = Buffer.alloc(44 + count * 2); out.write("RIFF", 0); out.writeUInt32LE(36 + count * 2, 4); out.write("WAVEfmt ", 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(24000, 24); out.writeUInt32LE(48000, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(count * 2, 40); return out; };
const app = await launch(process.argv[2] ?? "/tmp/cook-knows-proof", {
  args: ["--autoplay-policy=no-user-gesture-required"],
  native(command, args) {
    if (command === "athena_voice_status" || command === "athena_hearing_status") return { available: true, reason: "Test" };
    if (command === "athena_hear") return heard;
    if (command === "athena_languages") return { ready: true, speaks: [] };
    if (command === "athena_hear_in") return { text: heard };
    if (command === "athena_speak") { said.push(args.text); return [...wav(.4)]; }
    if (/^athena_(hearing|languages)_warm$/.test(command)) return null;
    throw new Error("Not in this stand-in");
  },
  answer(prompt) { if (/My question/.test(prompt)) { asked.push(/My question: (.*)/.exec(prompt)[1]); return "Yes, use the same amount of oil."; } return /pancake/i.test(prompt) ? PANCAKES : "You are welcome."; },
});
const init = () => {
  let room, mic; const real = Date.now.bind(Date); globalThis.skip = 0; Date.now = () => real() + globalThis.skip;
  navigator.mediaDevices.getUserMedia = async () => { room ??= new AudioContext(); mic ??= room.createGain(); const into = room.createMediaStreamDestination(); mic.connect(into); return into.stream; };
  globalThis.talk = on => { if (!on) return globalThis.tone.stop(); const tone = globalThis.tone = room.createOscillator(), loud = room.createGain(); loud.gain.value = .3; tone.frequency.value = 180; tone.connect(loud).connect(mic); tone.start(); };
};
const sharp = process.env.SHARP ? { deviceScaleFactor: 2 } : {};
const { context, page, errors, say, shot } = await app.open({ viewport: { width: 1396, height: 889 }, ...sharp }, { init, storage: { "athena.sounds.v1": "off" } }), ui = key => `#cook [data-cook="${key}"]`;
const text = key => page.textContent(ui(key)), step = number => page.waitForFunction(n => document.querySelector("#cook .cook-where").textContent.startsWith(`Step ${n} of`), number);
const line = about => page.waitForFunction(source => new RegExp(source).test(document.querySelector("#cook .cook-said").textContent), about.source);
const type = async (words, about) => { await page.fill(ui("question"), words); await page.press(ui("question"), "Enter"); if (about) await line(about); };
const spoken = async about => { for (let i = 0; i < 100; i++) { if (said.some((each, at) => about.test(each) || about.test(said.slice(at, at + 2).join(" ")))) return; await page.waitForTimeout(60); } assert.fail(`not said: ${about} in ${JSON.stringify(said.slice(-6))}`); };

await say("cook pancakes with me"); await page.waitForSelector("#cook[data-page=ready]"); assert.equal(await text("next"), "Start cooking");
if (await page.getAttribute(ui("voice"), "aria-pressed") === "true") await page.click(ui("voice"));
await page.click(ui("next")); await step(1); await page.click(ui("next")); await page.click(ui("next")); await step(3); await page.waitForTimeout(300);

// What stands in the recipe is answered at once, and her model is not asked.
await type("how long does the batter rest?", /^10 minutes\.$/);
await type("how long do I cook them", /^Step 5: 2 to 3 minutes\. Step 6: 1 minute\.$/); await page.waitForTimeout(400); await shot("1-how-long");
await type("how long", /^10 minutes\.$/);
await type("how many steps are left", /^3 more steps after this one\.$/);
await type("how hot should the pan be", /^Step 4: medium heat\.$/);
await type("how many does it serve", /^These amounts are for 4 people\.$/);
await type("how much milk", /^1 3\/4 cups milk\.$/);
assert.deepEqual(asked, [], "none of that went to her model");
// With a timer running, "how long" is the timer's again.
await type("timer for 10 minutes", /^10 minutes, starting now\.$/); await type("how long", /^\w+, (?:10|9) minutes\.$/); await type("stop the timer", /^The timer is off\.$/);

// What the app knows exactly is not left to her model in the kitchen either.
await type("how many grams is 2 cups of flour", /^2 cups of flour is about 240 grams\./);
await type("how many tablespoons in a cup", /^1 cup is 16 tablespoons\.$/);
await type("what is 350 f in celsius", /^350°F is 176\.7°C\.$/);
await type("I burned my hand", /^1\. Hold it under cool running water for 20 minutes\./); await page.waitForTimeout(300);
const burn = await page.$eval("#cook .cook-said", node => ({ text: node.textContent, lines: node.innerText.split("\n").filter(Boolean).length, fits: node.getBoundingClientRect().right <= innerWidth }));
assert.ok(!burn.text.includes("**") && burn.lines >= 3 && burn.fits, "first aid stands in its own lines, without stars"); await page.locator("#cook .cook-said").scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await shot("2-first-aid"); assert.deepEqual(await tooWide(page, "#cook, #cook *"), []);
assert.deepEqual(asked, [], "still nothing for her model");
// The rest is hers, with the recipe and the step in front of her.
await type("Can I use oil instead of butter?", /same amount of oil/); assert.deepEqual(asked, ["Can I use oil instead of butter?"]);
await type("how many pancakes does this make"); await line(/^Thinking/).catch(() => {}); await line(/same amount of oil/); assert.equal(asked.length, 2, "what the recipe does not say is not made up by the app");

// A look at the ingredients in the middle keeps the way back.
await type("show me the ingredients"); await page.waitForSelector("#cook[data-page=ready]"); assert.equal(await text("next"), "Back to step 3"); await page.waitForTimeout(400); await shot("3-way-back");
await page.click(ui("next")); await step(3); await type("what do I need"); await page.waitForSelector("#cook[data-page=ready]"); await type("next"); await step(3);
await type("ingredients"); await page.waitForSelector("#cook[data-page=ready]"); assert.equal(await page.locator("#cook .cook-star[data-done]").count(), 2, "the steps already done stay marked");
// A star goes where it says, and from the first step on the button starts again.
await page.locator("#cook .cook-star").nth(4).click(); await step(5); await page.locator("#cook .cook-star").nth(0).click(); await step(1); await page.click(ui("back")); await page.waitForSelector("#cook[data-page=ready]"); assert.equal(await text("next"), "Start cooking");
await page.click(ui("next")); await step(1);

// KITCHEN-SIZE-1: for more people, at the step they are at. The app multiplies, and halving again ends where it began.
const uses = () => page.$$eval("#cook .cook-uses li", all => all.map(node => node.textContent)); await type("double it", /^Now for 8 people\. Use a bigger pan or two/); await step(1);
assert.deepEqual(await uses(), ["4 cups all-purpose flour", "4 tbsp sugar", "2 tbsp baking powder", "1 tsp salt"]); await page.waitForTimeout(400); await shot("4-doubled"); await type("how much milk", /^3 1\/2 cups milk\.$/); await type("how many does it serve", /^These amounts are for 8 people\.$/);
await type("ingredients"); await page.waitForSelector("#cook[data-page=ready]"); assert.equal(await text("where"), "For 8 people"); assert.match(await text("changed"), /^The steps were written for 4\./); await type("halve it", /^Now for 4 people\.$/); assert.ok(await page.locator(ui("changed")).isHidden()); await type("next"); await step(1);
assert.deepEqual(await uses(), ["2 cups all-purpose flour", "2 tbsp sugar", "1 tbsp baking powder", "1/2 tsp salt"]);

// Skip, and where am I.
await type("skip this step"); await step(2); await type("where am I", /^Step 2 of 6\.$/); await type("what do I do now"); await page.waitForFunction(() => document.querySelector("#cook .cook-said").textContent === "");

// Her reading along, by asking: on, and quiet again.
said.length = 0; await type("read to me"); await page.waitForFunction(() => document.querySelector('#cook [data-cook="voice"]').getAttribute("aria-pressed") === "true"); await spoken(/^Beat the milk, eggs and butter/);
await type("next"); await step(3); await spoken(/^Pour the wet mix/);
await type("be quiet", /^I will stay quiet\. The steps are on the screen\.$/); assert.equal(await page.getAttribute(ui("voice"), "aria-pressed"), "false"); await page.waitForTimeout(500); said.length = 0;
await type("next"); await step(4); await type("how many steps are left", /^2 more steps after this one\.$/); await page.waitForTimeout(600); assert.deepEqual(said, [], "quiet means quiet");

// By voice: "be quiet" holds for what is said to her too, until she is asked to read again.
await page.click(ui("talk")); await page.waitForFunction(() => document.querySelector('#cook [data-cook="talk"]').dataset.ear === "listening");
const speak = async words => { heard = words; await page.waitForFunction(() => document.querySelector('#cook [data-cook="talk"]').dataset.ear === "listening", null, { timeout: 20_000 }); await page.waitForTimeout(700); await page.evaluate(() => talk(true)); await page.waitForTimeout(700); await page.evaluate(() => talk(false)); };
await speak("How long do I cook them?"); await line(/^Step 5: 2 to 3 minutes\. Step 6: 1 minute\.$/); await spoken(/^Step 5: 2 to 3 minutes\. Step 6: 1 minute\.$/);
// Said as people say it, with no question word in it.
await speak("There are six of us."); await line(/^Now for 6 people\./); await spoken(/^Now for 6 people\./); await speak("Are we almost done?"); await line(/^2 more steps after this one\.$/);
await speak("Be quiet."); await line(/^I will stay quiet/); await page.waitForTimeout(500); said.length = 0;
await speak("Next step."); await step(5); await speak("How long?"); await line(/^2 to 3 minutes\.$/); await page.waitForTimeout(600); assert.deepEqual(said, [], "she was asked to be quiet, so a spoken order is answered on the screen");
await speak("Read to me."); await spoken(/^Pour in 1\/4 cup of batter/); await speak("Skip."); await step(6); await spoken(/^Flip and cook the other side/);
// A ringing timer is stopped by "stop", and the microphone stays open for what comes next. "Stop listening" closes it.
await speak("Set a timer for 30 seconds."); await page.waitForSelector("#cook .cook-timer"); await page.evaluate(() => { globalThis.skip += 31_000; }); await page.waitForSelector("#cook .cook-timer[data-rang]");
// Said the moment it rings: she does not start to name the timer over it.
said.length = 0; await speak("Stop."); await page.waitForFunction(() => !document.querySelector("#cook .cook-timer")); await page.waitForFunction(() => document.querySelector('#cook [data-cook="talk"]').dataset.ear === "listening", null, { timeout: 20_000 });
assert.deepEqual(said, [], "she did not talk over it"); await speak("Go back."); await step(5);
await speak("Stop listening."); await page.waitForFunction(() => !document.querySelector('#cook [data-cook="talk"]').dataset.ear);
assert.equal(asked.length, 2, "her model was asked only what the recipe does not say");
// Outside the kitchen "stop" and "be quiet" close the microphone, as before.
await page.click(ui("close")); await page.waitForFunction(() => !document.querySelector("#cook").open); await page.waitForSelector("#voice-in:visible");
for (const words of ["Stop.", "Be quiet."]) {
  await page.click("#voice-in"); await page.waitForFunction(() => document.querySelector("#voice-in").getAttribute("aria-pressed") === "true"); await page.waitForTimeout(1200);
  heard = words; await page.evaluate(() => talk(true)); await page.waitForTimeout(700); await page.evaluate(() => talk(false)); await page.waitForFunction(() => document.querySelector("#voice-in").getAttribute("aria-pressed") === "false", null, { timeout: 20_000 });
}
assert.equal(asked.length, 2); assert.deepEqual(errors, []); await context.close(); await app.close(); console.log("Kitchen knows: every check passed.");
