// WHEEL-1 browser proof: asked for in the chat, written on the page, spun, the
// picked ones taken off, and there again after a reload. What the slice at the
// pointer says is read from the picture itself and compared with the words.
// Usage: NODE_PATH=$(npm root -g) node tests/wheel-browser.mjs [folder]
// ONLY=pc,phone,window,small,tall,german,still,voice does some of them.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { WHEEL_KEY } from "../ui/wheel-logic.mjs";

let heard = "";
const folder = resolve(process.argv[2] ?? "/tmp/wheel"), app = await launch(folder, { native(command) {
  if (command === "athena_voice_status") return { available: false, reason: "Test" }; if (command === "athena_hearing_status") return { available: true, reason: "Test" }; if (command === "athena_hear") return heard;
  if (/^athena_(hearing|languages)_warm$/.test(command)) return null; throw new Error("Not in this stand-in");
} });
const only = process.env.ONLY?.split(","), wanted = name => !only || only.includes(name);
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["tall", { viewport: { width: 820, height: 1000 } }], ["german", PHONE], ["still", { ...DESKTOP, reducedMotion: "reduce" }]];
const part = name => `#wheel [data-wh=${name}]`;
async function run([size, options]) {
  const { page, errors, shot, say, context } = await app.open(options, size === "german" ? { storage: { "athena.language.v1": "de" } } : {});
  const press = where => options.isMobile ? page.tap(where) : page.click(where), text = name => page.textContent(part(name)), kept = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), WHEEL_KEY);
  const landed = async () => { await page.waitForSelector("#wheel [data-wh=said][data-winner]"); return text("said"); };
  /** What lies under the pointer on the screen, whatever the page thinks. */
  const pointed = () => page.evaluate(() => { const box = document.querySelector("#wheel .wh-rim").getBoundingClientRect(), y = box.top + box.height / 2; for (const node of document.querySelectorAll("#wheel .wh-slice")) for (const shape of node.querySelectorAll("path,circle")) { const at = new DOMPoint(box.right - box.width * .12, y).matrixTransform(shape.getScreenCTM().inverse()); if (shape.isPointInFill(at)) return node.querySelector("text").textContent; } return null; });
  const inside = async when => {
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#wheel *")].filter(node => { if (node.closest(".wh-face,.wh-pegs,.wh-glow")) return false; /* turned groups: their boxes have empty corners */ const box = node.getBoundingClientRect(); return box.width && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#wheel button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1); }).map(node => node.textContent)), [], `${size}, ${when}: buttons large enough for their words`);
    assert.equal(await page.evaluate(() => { const box = document.querySelector("#wheel [data-wh=spin]").getBoundingClientRect(); return box.top > 0 && box.bottom <= innerHeight; }), true, `${size}, ${when}: Spin is on the screen`);
    if (!options.isMobile && size !== "tall") assert.equal(await page.evaluate(() => { const root = document.querySelector("#wheel"); return root.scrollHeight - root.clientHeight; }), 0, `${size}, ${when}: all of it on the screen`);
  };
  await openAbility(page, "nav-wheel"); await page.waitForSelector("#wheel[open]"); await page.waitForTimeout(500); assert.equal(await page.isDisabled(part("spin")), true); await inside("empty");
  // Nothing on it yet: the slices show the field's own example, a ready wheel is in sight, and nothing asks about people who are not there.
  assert.deepEqual(await page.$$eval("#wheel .wh-empty text", all => all.map(node => node.textContent)), (await page.getAttribute(part("field"), "placeholder")).split("\n")); assert.equal(await page.locator("#wheel .wh-slice").count(), 0); assert.equal(await page.isVisible(part("take")), false);
  assert.ok(await page.evaluate(() => [...document.querySelectorAll("#wheel .wh-ideas button svg")].every(node => node.getBoundingClientRect().bottom <= innerHeight)), `${size}: the ready wheels are in sight`); await shot(`${size}-empty`);
  if (size === "german") {
    await press("#wheel [data-wh-ready=dinner]"); assert.match(await page.inputValue(part("field")), /^Pizza\nNudeln\n/); await press(part("take")); await press(part("spin")); await landed(); await inside("dinner"); assert.doesNotMatch(await page.innerText("#wheel"), /\b(?:the|wheel|spin|picked|mix|clear|soup)\b/i); await shot("german");
    await press(part("close")); await say("Dreh das Glücksrad: Kino oder Zoo"); const got = await landed(); assert.match(got, /^(?:Kino|Zoo)$/); await press(part("close")); assert.equal(await page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1).textContent.trim()), `Das Rad blieb stehen bei: ${got}.`);
    assert.deepEqual(errors, []); await context.close(); return console.log("german: passes");
  }
  // Written on the page. Spin waits for a second one, and nobody comes twice.
  await page.fill(part("field"), "anna"); assert.equal(await text("said"), "One more, and it can spin."); assert.equal(await page.isDisabled(part("spin")), true);
  const names = ["Anna", "Ben", "Grandma Rosemary Louise of Winterfield", "Dan", "Emma"]; await page.fill(part("field"), names.join("\n")); assert.equal(await page.locator("#wheel .wh-slice").count(), 5); await press(part("take")); await press(part("spin"));
  if (size !== "still") { await page.waitForTimeout(700); assert.equal(await page.isDisabled(part("spin")), true); await shot(`${size}-turning`); }
  const first = await landed(); assert.equal(await pointed(), await page.textContent("#wheel .wh-slice[data-picked] text")); assert.ok(first.startsWith((await pointed()).replace("…", ""))); assert.deepEqual((await kept()).gone, [first]); await page.waitForTimeout(600); await inside("stopped"); await shot(`${size}-stopped`);
  await press(part("spin")); await page.waitForFunction(() => !document.querySelector("#wheel [data-wh=said]").hasAttribute("data-winner") || document.querySelectorAll("#wheel .wh-gone li").length === 2); const second = await landed(); assert.equal(await page.evaluate(() => document.querySelector("#wheel .wh-pointer").style.transform), "", "the pointer is straight again"); assert.notEqual(second, first); assert.equal(await page.locator("#wheel .wh-slice").count(), 4); assert.equal(await page.locator("#wheel .wh-gone li").count(), 2); await inside("two gone");
  await press(part("back")); assert.equal(await page.locator("#wheel .wh-slice").count(), 5); await press(part("take")); await press(part("close"));

  // Asked for in the chat: it spins at once, and the chat says where it stopped. The wheel before can come back.
  await say("spin the wheel: pizza, tacos or sushi"); const food = await landed(); assert.match(food, /^(?:Pizza|Tacos|Sushi)$/); assert.equal(await pointed(), food); await shot(`${size}-asked`);
  await press(part("before")); assert.equal(await page.inputValue(part("field")), names.join("\n")); await press(part("before")); await press(part("clear")); assert.equal(await page.inputValue(part("field")), ""); await press(part("before")); assert.equal(await page.inputValue(part("field")), "Pizza\nTacos\nSushi");
  await press(part("close")); assert.equal(await page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1).textContent.trim()), `The wheel stopped at ${food}.`); await shot(`${size}-chat`);
  if (size === "pc") {
    await say("make a wheel with the numbers 1 to 60"); await landed(); await inside("sixty"); await shot("pc-sixty"); await press(part("close"));
    await say("spin the wheel from 1 to 500"); await page.waitForSelector("#wheel[open]"); assert.equal(await text("said"), "Up to 60 choices fit on the wheel."); await press(part("close"));
    // Everybody picked: opened again, the wheel shows them faintly, not the example, and they can come back.
    await say("spin the wheel: Kim, Lee, Max or Noa"); await landed(); await press(part("take")); for (const gone of [2, 3, 4]) { await press(part("spin")); await page.waitForFunction(gone => document.querySelectorAll("#wheel .wh-gone li").length === gone, gone); } await press(part("close")); await openAbility(page, "nav-wheel");
    assert.deepEqual(await page.$$eval("#wheel .wh-empty text", all => all.map(node => node.textContent)), ["Kim", "Lee", "Max", "Noa"]); assert.equal(await page.$$eval("#wheel .wh-empty path", all => new Set(all.map(node => getComputedStyle(node).fill)).size), 4, "each has its shade"); assert.equal(await text("spin"), "Put them all back"); await press(part("spin")); assert.equal(await page.locator("#wheel .wh-slice").count(), 4); await press(part("take")); await press(part("close"));
    // Closed in the middle of a turn: nothing goes on behind it.
    await say("spin a yes or no wheel"); await page.waitForSelector("#wheel[data-turning]"); await press(part("close")); await page.waitForTimeout(300); assert.equal(await page.getAttribute("#wheel", "data-turning"), null);
    await page.reload(); await openAbility(page, "nav-wheel"); await page.waitForSelector("#wheel[open]"); assert.equal(await page.inputValue(part("field")), "Yes\nNo");
  }
  assert.deepEqual(errors, []); await context.close(); console.log(`${size}: passes`);
}
/** By voice, with scripted hearing: "again" and "take out" stay on the page, "go back" leaves it. */
async function voice() {
  const { page, calls, errors, context } = await app.open({ ...PHONE, reducedMotion: "reduce" }, { init: () => {
    let room, mic; navigator.mediaDevices.getUserMedia = async () => { room ??= new AudioContext(); mic ??= room.createGain(); const into = room.createMediaStreamDestination(); mic.connect(into); return into.stream; };
    window.talk = on => { if (!on) return window.tone.stop(); const tone = window.tone = room.createOscillator(), loud = room.createGain(); loud.gain.value = .3; tone.frequency.value = 180; tone.connect(loud).connect(mic); tone.start(); };
  } });
  const hears = () => calls.filter(([command]) => command === "athena_hear").length, lines = () => page.locator("#messages .message").count(), slices = () => page.locator("#wheel .wh-slice").count();
  const speak = async words => {
    if (await page.getAttribute("#voice-in", "aria-pressed") !== "true") await page.evaluate(() => document.querySelector("#voice-in").click());
    await page.waitForFunction(() => document.querySelector("#voice-in").getAttribute("aria-pressed") === "true" && !/Working/.test(document.querySelector("#composer-hint").textContent)); await page.waitForTimeout(500);
    const before = hears(); heard = words; await page.evaluate(() => window.talk(true)); await page.waitForTimeout(700); await page.evaluate(() => window.talk(false)); for (let i = 0; i < 100 && hears() === before; i++) await page.waitForTimeout(60); assert.equal(hears(), before + 1, `${words}: heard`); await page.waitForTimeout(500);
  };
  await speak("Spin the wheel with Anna, Ben and Cara."); await page.waitForSelector("#wheel [data-wh=said][data-winner]"); const said = await lines(); assert.equal(await slices(), 3);
  await speak("Add Dan."); assert.equal(await slices(), 4); await speak("Take out Ben."); assert.equal(await page.inputValue(part("field")), "Anna\nCara\nDan"); await speak("Spin it again."); assert.match(await page.textContent(part("said")), /^(?:Anna|Cara|Dan)$/); assert.equal(await lines(), said, "none of it fills the chat");
  await speak("Go back."); assert.equal(await page.locator("#wheel[open]").count(), 0); assert.deepEqual(errors, []); await context.close(); console.log("voice: passes");
}
try {
  // Three pages at a time; the microphone one alone, because it listens to the clock.
  const todo = SIZES.filter(([size]) => wanted(size)); await Promise.all([0, 1, 2].map(async () => { for (let next; next = todo.shift();) await run(next); }));
  if (wanted("voice")) await voice(); console.log(`Spinning wheel: passes, pictures in ${folder}`);
} finally { await app.close(); }
