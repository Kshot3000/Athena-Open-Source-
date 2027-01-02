// COOK-1 browser proof: a recipe from the chat, cooked step by step with a
// finger, with the keyboard and by voice, with timers that ring.
// Usage: NODE_PATH=$(npm root -g) node tests/cook-browser.mjs [folder]
// ONLY=desktop,wide,phone picks a size, SHARP=1 takes the pictures twice as sharp.
// Her answers, her voice and what the microphone hears are stand-ins.
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";
import { openAbility } from "./open-ability.mjs";
import { RECIPE_AGAIN, RECIPE_WAY } from "../ui/cook.mjs";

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
const BLUEBERRY = PANCAKES.replace("Fluffy pancakes", "Blueberry pancakes").replace("- 4 tbsp butter, melted", "- 4 tbsp butter, melted\n- 1 cup blueberries").replace("and let the batter rest for 10 minutes.", "fold in the blueberries, and let the batter rest for 10 minutes.");
const LASAGNA = PANCAKES.replace("Fluffy pancakes", "Lasagna").replace("2 cups all-purpose flour", "12 lasagna noodles");
let heard = "", asked = []; const said = [];
const wav = seconds => { const count = Math.round(seconds * 24000), out = Buffer.alloc(44 + count * 2); out.write("RIFF", 0); out.writeUInt32LE(36 + count * 2, 4); out.write("WAVEfmt ", 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(24000, 24); out.writeUInt32LE(48000, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(count * 2, 40); return out; };
const app = await launch(process.argv[2] ?? "/tmp/cook-proof", {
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
  answer(prompt, request) { asked.push(request); return /My question/.test(prompt) ? "Yes, use the same amount of oil." : /blueberries/i.test(prompt) ? BLUEBERRY : /lasagna/i.test(prompt) ? LASAGNA : /pancake/i.test(prompt) ? PANCAKES : "You are welcome."; },
});
const init = () => {
  let room, mic; const real = Date.now.bind(Date); globalThis.skip = 0; Date.now = () => real() + globalThis.skip;
  navigator.mediaDevices.getUserMedia = async () => { room ??= new AudioContext(); mic ??= room.createGain(); const into = room.createMediaStreamDestination(); mic.connect(into); return into.stream; };
  globalThis.talk = on => { if (!on) return globalThis.tone.stop(); const tone = globalThis.tone = room.createOscillator(), loud = room.createGain(); loud.gain.value = .3; tone.frequency.value = 180; tone.connect(loud).connect(mic); tone.start(); };
  // The bell is the only sound here with this pitch.
  globalThis.bells = 0; const set = AudioParam.prototype.setValueAtTime; AudioParam.prototype.setValueAtTime = function (value, ...rest) { if (Math.abs(value - 880 * 2.76) < 1) globalThis.bells++; return set.call(this, value, ...rest); };
};
const only = process.env.ONLY?.split(","), sharp = process.env.SHARP ? { deviceScaleFactor: 2 } : {};
const SIZES = [["desktop", { viewport: { width: 1396, height: 889 }, ...sharp }], ["wide", { viewport: { width: 2560, height: 1369 } }], ["phone", PHONE]].filter(([name]) => !only || only.includes(name));

for (const [name, options] of SIZES) {
  asked = []; said.length = 0;
  const { context, page, errors, say, shot } = await app.open(options, { init, storage: { "athena.sounds.v1": "off" } }), ui = key => `#cook [data-cook="${key}"]`;
  const text = key => page.textContent(ui(key)), step = number => page.waitForFunction(n => document.querySelector("#cook .cook-where").textContent.startsWith(`Step ${n} of`), number), spoken = async about => { for (let i = 0; i < 100; i++) { if (said.some(line => about.test(line))) return; await page.waitForTimeout(60); } assert.fail(`not said: ${about} in ${JSON.stringify(said.slice(-6))}`); };
  const reminders = () => page.evaluate(() => Object.entries(localStorage).filter(([key]) => /reminder/i.test(key)).map(([, value]) => value).join(" "));

  // A plain question gets the whole recipe, and only her model reads how to write it.
  await say("recipe for fluffy pancakes with buttermilk"); const cook = page.getByRole("button", { name: "Cook with me", exact: true }).last(); await page.locator(".message-action", { hasText: "Cook with me" }).waitFor();
  assert.ok(asked[0].messages.at(-1).content.endsWith(RECIPE_WAY)); assert.ok(!asked[0].views && !asked[0].web_tools && !asked[0].quick, "no view, no search and not the small quick model");
  assert.equal(await page.evaluate(() => document.querySelector("#messages .message-user .message-content").textContent.trim()), "recipe for fluffy pancakes with buttermilk"); await shot(`${name}-0-recipe`);
  await page.locator(".message-action", { hasText: "Cook with me" }).click(); await page.waitForSelector("#cook[data-page=ready]");
  assert.equal(await text("title"), "Fluffy pancakes"); assert.equal(await text("where"), "For 4 people"); assert.equal(await page.locator("#cook .cook-need").count(), 7);
  await page.locator("#cook .cook-need").first().click(); assert.equal(await page.locator("#cook .cook-need").first().getAttribute("aria-checked"), "true"); await page.waitForTimeout(400); await shot(`${name}-1-ready`);

  // On and back, with a finger and with the keyboard.
  await page.click(ui("next")); await step(1); assert.deepEqual(await page.$$eval("#cook .cook-uses li", all => all.map(node => node.textContent)), ["2 cups all-purpose flour", "2 tbsp sugar", "1 tbsp baking powder", "1/2 tsp salt"]); await page.waitForTimeout(400); await shot(`${name}-2-step`);
  await page.keyboard.press("Enter"); await step(2); await page.keyboard.press("ArrowLeft"); await step(1); await page.locator("#cook .cook-star").nth(2).click(); await step(3);
  await page.waitForTimeout(500); assert.deepEqual(await tooWide(page, "#cook *"), []); assert.equal(said.length, 0, "quiet until somebody wants to hear it");

  // A timer is a real reminder, and rings here with every sound switched off.
  await page.getByRole("button", { name: "Start timer, 10 min" }).click(); await page.waitForSelector("#cook .cook-timer"); assert.match(await reminders(), /batter timer|resting timer/); assert.equal(await page.locator("#cook .cook-start:visible").count(), 0);
  await page.click(ui("next")); await step(4); await page.click(ui("next")); await step(5); await page.getByRole("button", { name: "Start timer, 2 min" }).click(); await page.waitForFunction(() => document.querySelectorAll("#cook .cook-timer").length === 2); await page.waitForTimeout(500); await shot(`${name}-3-timers`);
  await page.evaluate(() => { globalThis.skip += 125_000; }); await page.waitForSelector("#cook .cook-timer[data-rang]"); await page.waitForFunction(() => globalThis.bells > 0);
  // KITCHEN-QUIET-2: nobody has her read along, so the bell rings, the screen says which timer it is, and her voice stays out of it.
  await page.waitForFunction(() => /^The .+ timer is done\.$/.test(document.querySelector("#cook .cook-said").textContent)); await page.waitForTimeout(1600); assert.equal(said.length, 0, "a timer started with a button ends with the bell alone"); await shot(`${name}-4-rings`); assert.deepEqual(await tooWide(page, "#cook, #cook *"), []); assert.ok(await page.evaluate(() => [...document.querySelectorAll("#cook .cook-timer")].every(node => node.getBoundingClientRect().right <= innerWidth)), "a ringing timer fits");
  await page.locator("#cook .cook-timer[data-rang] .cook-more").click(); await page.waitForFunction(() => !document.querySelector("#cook .cook-timer[data-rang]") && document.querySelectorAll("#cook .cook-timer").length === 2);
  for (let left = 2; left; left--) { await page.locator("#cook .cook-acts button:last-child").first().click(); await page.waitForFunction(n => document.querySelectorAll("#cook .cook-timer").length === n, left - 1); } assert.doesNotMatch(await reminders(), /timer/);

  // She answers about this recipe and this step.
  const before = asked.length; await page.fill(ui("question"), "Can I use oil instead of butter?"); await page.press(ui("question"), "Enter"); await page.waitForFunction(() => /same amount of oil/.test(document.querySelector("#cook .cook-said").textContent));
  assert.equal(asked.length, before + 1); assert.match(asked.at(-1).messages.at(-1).content, /cooking "Fluffy pancakes"[\s\S]*- 4 tbsp butter, melted[\s\S]*I am at step 5\.[\s\S]*My question: Can I use oil/); await shot(`${name}-5-answer`);
  assert.equal(await page.locator("#messages .message-user").count(), 1, "the chat stays the recipe's");

  if (name !== "phone") {
    // By voice: orders at once, questions to her, and the family's talk to nobody.
    said.length = 0; await page.click(ui("talk")); await page.waitForFunction(() => document.querySelector('#cook [data-cook="talk"]').dataset.ear === "listening");
    const speak = async words => { heard = words; await page.waitForFunction(() => document.querySelector('#cook [data-cook="talk"]').dataset.ear === "listening", null, { timeout: 20_000 }); await page.waitForTimeout(700); await page.evaluate(() => talk(true)); await page.waitForTimeout(700); await page.evaluate(() => talk(false)); };
    await speak("Next step."); await step(6); await spoken(/^Flip and cook the other side/);
    await speak("How much butter?"); await page.waitForFunction(() => /^4 tbsp butter, melted\.$/.test(document.querySelector("#cook .cook-said").textContent));
    const count = asked.length; await speak("Honey, did you feed the dog?"); await page.waitForTimeout(400);
    await speak("Start the timer."); await page.waitForSelector("#cook .cook-timer"); await spoken(/^1 minute, starting now\.$/); await shot(`${name}-6-voice`);
    await speak("Add maple syrup to my shopping list."); await page.waitForFunction(() => /maple syrup on your shopping list/.test(document.querySelector("#cook .cook-said").textContent));
    await speak("Go back."); await step(5); assert.equal(asked.length, count, "the family is left alone"); await page.click(ui("talk")); await page.waitForFunction(() => !document.querySelector('#cook [data-cook="talk"]').dataset.ear);
    // The timer that was asked for by voice is also said when it is done.
    said.length = 0; await page.evaluate(() => { globalThis.skip += 61_000; }); await page.waitForSelector("#cook .cook-timer[data-rang]"); await spoken(/^The .+ timer is done\.$/);
    await page.locator("#cook .cook-timer[data-rang] .cook-acts button:last-child").click(); await page.waitForFunction(() => !document.querySelector("#cook .cook-timer"));
  }

  // Left and come back to: the same step, and its timers go on.
  await page.click(ui("close")); assert.equal(await page.locator("#cook[open]").count(), 0); await page.locator(".message-action", { hasText: "Cook with me" }).count();
  await openAbility(page, "nav-cook"); await page.waitForSelector("#cook[data-page=step]"); await step(5);
  await page.click(ui("next")); await page.click(ui("next")); await page.waitForSelector("#cook[data-page=end]"); await page.waitForTimeout(400); await shot(`${name}-7-end`); await page.click(ui("next")); assert.equal(await page.locator("#cook[open]").count(), 0);
  // Done with that one, so the kitchen asks what comes next and knows the recipes of the chats.
  await openAbility(page, "nav-cook"); await page.waitForSelector("#cook[data-page=none]"); await page.locator("#cook .cook-before", { hasText: "Fluffy pancakes" }).waitFor(); await page.waitForTimeout(400); await shot(`${name}-8-what`);
  assert.equal((await page.locator("#cook .cook-stage").innerText()).split("\n")[0].toLowerCase(), "what are we cooking?", "nothing is left of the last recipe");
  await page.locator("#cook .cook-before").first().click(); await page.waitForSelector("#cook[data-page=ready]"); await page.click(ui("back")); await page.waitForSelector("#cook[data-page=none]"); await page.click(ui("close"));

  // Asked for by name: she writes it, then the kitchen opens with it.
  const last = asked.length; await say("cook lasagna with me"); await page.waitForSelector("#cook[data-page=ready]"); assert.equal(await text("title"), "Lasagna"); assert.equal(asked.length, last + 1); assert.match(asked.at(-1).messages.at(-1).content, /^Give me a recipe for lasagna\n\n/i);
  assert.match(await text("needs"), /12 lasagna noodles/);
  // Its steps forgot the noodles: said before the cooking starts, and she can be asked.
  assert.equal(await text("missing"), "Not in any step: lasagna noodles."); await page.locator(ui("unsaid")).scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await shot(`${name}-9-forgotten`); assert.deepEqual(await tooWide(page, "#cook, #cook *"), []);
  await page.click(ui("when")); await page.waitForFunction(() => document.querySelector("#cook .cook-said").textContent.length > 12); assert.match(asked.at(-1).messages.at(-1).content, /My question: When do I add the lasagna noodles\?/);
  // A short timer that rings once the kitchen is closed stands in the chat, with its name.
  // KITCHEN-QUIET-1: typed with reading aloud off, the answer stands on the screen and she says nothing.
  await page.click(ui("next")); await step(1); if (await page.getAttribute(ui("voice"), "aria-pressed") === "true") await page.click(ui("voice")); await page.waitForTimeout(300); const quiet = said.length;
  await page.fill(ui("question"), "set a timer for 40 seconds"); await page.press(ui("question"), "Enter"); await page.waitForSelector("#cook .cook-timer"); await page.waitForFunction(() => /^40 seconds, starting now\.$/.test(document.querySelector("#cook .cook-said").textContent));
  await page.fill(ui("question"), "how much time is left"); await page.press(ui("question"), "Enter"); await page.waitForFunction(() => /seconds\.$/.test(document.querySelector("#cook .cook-said").textContent)); await page.waitForTimeout(400); assert.deepEqual(said.slice(quiet), [], "a typed order is not answered aloud"); await page.click(ui("close"));
  await page.evaluate(() => { globalThis.skip += 41_000; }); await page.waitForFunction(() => /^The .+ timer is done\.$/.test([...document.querySelectorAll("#messages .message-athena .message-content")].at(-1)?.textContent.trim())); await page.waitForTimeout(12_000); const rang = page.locator("#messages .message-athena .message-content").last(); assert.match(await rang.textContent(), /timer is done/, "still there later");
  assert.ok(await rang.evaluate(node => { const at = node.getBoundingClientRect(), room = document.querySelector("#workspace-body").getBoundingClientRect(); return at.top >= room.top && at.bottom <= room.bottom; }), "and in sight, under a long recipe"); await shot(`${name}-10-rang`);
  await say("cook the pancakes with me"); await page.waitForSelector("#cook[data-page=ready]"); assert.equal(await text("title"), "Fluffy pancakes"); assert.equal(asked.length, last + 2, "that one is there already"); await page.click(ui("close"));
  // RECIPE-CHANGE-1: a change to the recipe she just wrote is written out as a whole recipe, and that one is cooked.
  await say("recipe for fluffy pancakes with buttermilk"); await page.waitForFunction(() => /Flip and cook the other side/.test([...document.querySelectorAll("#messages .message-athena .message-content")].at(-1)?.textContent)); const asksBefore = asked.length;
  await say("add blueberries to it"); await page.waitForFunction(() => /Blueberry pancakes/.test([...document.querySelectorAll("#messages .message-athena .message-content")].at(-1)?.textContent));
  assert.equal(asked.length, asksBefore + 1); assert.ok(asked.at(-1).messages.at(-1).content.endsWith(RECIPE_AGAIN), "only her model reads how to write it"); assert.ok(!asked.at(-1).views && !asked.at(-1).web_tools && !asked.at(-1).quick, "no view, no search and not the small quick model");
  assert.equal(await page.evaluate(() => [...document.querySelectorAll("#messages .message-user .message-content")].at(-1).textContent.trim()), "add blueberries to it");
  await say("then cook it with me"); await page.waitForSelector("#cook[data-page=ready]"); assert.equal(await text("title"), "Blueberry pancakes"); assert.equal(await page.locator("#cook .cook-need").count(), 8); assert.match(await page.locator("#cook .cook-need").last().textContent(), /1 cup blueberries/);
  assert.equal(asked.length, asksBefore + 1, "the kitchen opens the recipe with the change, and asks for nothing"); await page.waitForTimeout(600); await shot(`${name}-11-changed`); await page.click(ui("close"));
  // A question after a recipe stays a question.
  await say("how long do they keep?"); await page.waitForFunction(() => /You are welcome/.test([...document.querySelectorAll("#messages .message-athena .message-content")].at(-1)?.textContent)); assert.ok(!asked.at(-1).messages.at(-1).content.includes(RECIPE_AGAIN));
  assert.deepEqual(errors, []); await context.close(); console.log(`${name}: passed`);
}
await app.close();
