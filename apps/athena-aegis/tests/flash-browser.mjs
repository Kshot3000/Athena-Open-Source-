// FLASH-CARDS-1 browser proof: cards asked for in the chat and written by a
// stand-in model, read, changed, learned with fingers and keys over some days,
// a pasted list, a ready set, and all of it there again after a reload.
// Usage: NODE_PATH=$(npm root -g) node tests/flash-browser.mjs [folder]
// ONLY=pc,phone,window,small,tall,german does some of them.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { leaveView, openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { FLASH_KEY } from "../ui/flash-store.mjs";

const PLANETS = ["Which planet is the largest? | Jupiter", "Which planet is closest to the Sun? | Mercury", "Which planet is known for its bright rings? | Saturn", "Which planet spins on its side? | Uranus"], EXTRA = ["Which planet is the largest? | Jupiter", "Which planet is called the red one? | Mars"];
const asked = [], folder = resolve(process.argv[2] ?? "/tmp/flash"); let slow = 0;
const app = await launch(folder, { answer: async prompt => { asked.push(prompt); if (slow) await new Promise(done => setTimeout(done, slow)); return (/already/.test(prompt) ? EXTRA : PLANETS).join("\n"); }, native: command => { if (command === "athena_languages") return { ready: true, hears: [], speaks: ["en", "es"], reason: "" }; throw new Error("Not in this stand-in"); } });
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["tall", { viewport: { width: 820, height: 1000 } }], ["german", PHONE], ["germanpc", DESKTOP]].filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size));
async function proof([size, options]) {
  const german = size.startsWith("german"), { page, errors, shot, say, lastReply, context } = await app.open({ ...options, reducedMotion: "reduce" }, german ? { storage: { "athena.language.v1": "de" } } : {});
  const touch = !!options.isMobile, tap = to => touch ? page.tap(to) : page.click(to), press = part => tap(`#flash [data-fl=${part}]`), text = part => page.textContent(`#flash [data-fl=${part}]`), on = name => page.waitForSelector(`#flash[data-page=${name}]`), kept = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), FLASH_KEY);
  const inside = async when => {
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#flash *")].filter(node => { const box = node.getBoundingClientRect(); return box.width > 2 && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
    assert.deepEqual(await page.evaluate(() => { const root = document.querySelector("#flash"); return [root.scrollHeight - root.clientHeight, ...[...root.querySelectorAll("section")].map(node => node.scrollWidth - node.clientWidth)].filter(over => over > 0); }), [], `${size}, ${when}: only up and down, and only inside`);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#flash button:not(.fl-card),#flash :is(input,textarea,select)")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || node.matches("button") && (node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1)); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: all of it large enough`);
  };
  if (german) {
    await openAbility(page, "nav-flash"); await page.waitForSelector("#flash[open]"); await inside("new"); await shot(`${size}-home`); await page.selectOption("#flash [data-fl=tongue]", "en"); await on("learn"); await page.waitForFunction(() => document.querySelector("#flash [data-fl=front]").textContent); assert.equal(await text("front"), "Hello"); await press("turn"); await page.waitForTimeout(100); assert.equal(await text("answer"), "Hallo"); await inside("grades"); await shot(`${size}-answer`);
    // Ten cards, some of them hard: the hand holds nine, and the last page is in her language too.
    for (let at = 0; await page.evaluate(() => document.querySelector("#flash").dataset.page === "learn"); at++) { assert.ok(at < 40); if (at) await press("turn"); await press(at % 4 === 0 && at < 10 ? "again" : at === 2 || at === 5 ? "hard" : "knew"); }
    await on("end"); assert.equal(await page.locator("#flash .fl-hand i").count(), 9); assert.equal((await page.locator("#flash .fl-tally b").allTextContents()).reduce((sum, one) => sum + Number(one), 0), 10); assert.match(await page.textContent("#flash .fl-how"), /Du hast 10 Karten gelernt[^]*Es war schwer[^]*Beim zweiten Versuch[^]*Lies diese noch einmal/); assert.equal(await page.isVisible("#flash [data-fl=further]"), true); await inside("end"); await shot(`${size}-end`); await press("all"); await on("home"); await inside("sets"); await shot(`${size}-sets`); await tap("#flash .fl-set button"); await on("edit"); await inside("cards"); await shot(`${size}-edit`); assert.deepEqual(errors, []); return context.close();
  }

  // Asked for in the chat: her model writes, and the cards are read first.
  await say("make flash cards about the giant planets"); await page.waitForSelector("#flash[open]"); assert.match(await lastReply(), /I can be wrong\./); await on("edit"); assert.match(asked.at(-1), /Write 12 flash cards for someone who wants to learn this: "the giant planets"/); assert.equal(await page.inputValue("#flash [data-fl=name]"), "The giant planets"); assert.equal(await page.isVisible("#flash [data-fl=check]"), true); assert.equal(await page.locator("#flash .fl-row").count(), 4); await inside("written"); await shot(`${size}-edit`);
  await press("further10"); await page.waitForFunction(() => document.querySelectorAll("#flash .fl-row").length === 5); assert.match(asked.at(-1), /already[\s\S]*Which planet spins on its side\?/);
  await page.fill("#flash .fl-row:nth-child(1) textarea:nth-of-type(2)", "Jupiter\nmore than twice all the others"); await tap("#flash .fl-row:nth-child(2) .fl-out"); assert.equal(await page.locator("#flash .fl-row").count(), 4); await press("back"); assert.equal(await page.locator("#flash .fl-row").count(), 5); await tap("#flash .fl-row:nth-child(5) .fl-out"); await inside("changed");

  // Learned: turned over, not known, asked again after the others, and done.
  await press("start"); await on("learn"); await page.waitForFunction(() => document.querySelector("#flash [data-fl=front]").textContent); assert.equal(await text("left"), "4 cards left"); await inside("front"); await shot(`${size}-front`); assert.equal(await page.isVisible("#flash [data-fl=grades]"), false);
  if (touch) await press("card"); else await page.keyboard.press("Space"); await page.waitForTimeout(100); assert.equal(await page.getAttribute("#flash [data-fl=card]", "data-turned"), "true"); assert.match(await text("answer"), /^Jupiter/); assert.match((await page.locator("#flash .fl-grades small").allTextContents()).join(), /^again today,tomorrow,in [45] days$/); await inside("answer"); await shot(`${size}-answer`);
  const seen = [await text("front")]; if (touch) await press("again"); else await page.keyboard.press("1");
  for (let at = 0; await page.evaluate(() => document.querySelector("#flash").dataset.page === "learn"); at++) { assert.ok(at < 12); seen.push(await text("front")); await press("turn"); await press("knew"); }
  assert.equal(seen.indexOf(seen[0], 1), 4, "it came back after three others"); assert.equal(await text("result"), "You went over 4 cards."); assert.equal(await text("next"), "The next ones come back tomorrow.");
  // The last page shows how it went (FLASH-END-1): four cards in the hand, one of them not known at first and there to read again.
  const end = () => page.evaluate(() => ({ hand: [...document.querySelectorAll("#flash .fl-hand i")].map(one => one.dataset.went), tally: [...document.querySelectorAll("#flash .fl-tally b")].map(one => one.textContent).join(), missed: [...document.querySelectorAll("#flash .fl-once:not([hidden]) li")].map(one => one.innerText.replace(/\s+/g, " ")) }));
  assert.deepEqual(await end(), { hand: ["knew", "knew", "knew", "again"], tally: "3,0,1", missed: ["Which planet is the largest? Jupiter more than twice all the others"] }); await inside("end"); await shot(`${size}-end`);
  await press("anyway"); await on("learn"); await page.waitForFunction(() => document.querySelector("#flash [data-fl=front]").textContent); for (let at = 0; at < 4; at++) { await press("turn"); await press("knew"); } await on("end"); assert.equal(await text("result"), "You knew all 4 cards."); assert.deepEqual(await end(), { hand: Array(4).fill("knew"), tally: "4,0,0", missed: [] }); await inside("all known"); await shot(`${size}-known`);
  await press("leave"); await on("home"); assert.match(await page.textContent("#flash .fl-set"), /The giant planets.*4 cards.*Done for today/); assert.ok((await kept()).sets[0].cards.every(card => card.plan.length === 11));

  // A pasted list, and a set that is ready.
  await press("toPaste"); await on("paste"); await page.fill("#flash [data-fl=list]", "der Hund, the dog\ndie Katze, the cat\nnichts"); assert.equal(await text("found"), "2 cards found"); await inside("paste"); await shot(`${size}-paste`); await press("take"); await on("edit"); await page.fill("#flash [data-fl=name]", "German animals"); await press("all"); await on("home"); assert.match(await page.textContent("#flash .fl-set"), /German animals.*2 cardsTo learn today: 2/);
  await page.selectOption("#flash [data-fl=tongue]", "es"); await on("learn"); await page.waitForFunction(() => document.querySelector("#flash [data-fl=front]").textContent === "Hola"); assert.equal(await text("left"), "10 cards left"); assert.equal(await page.isVisible("#flash [data-fl=hear]"), true); await press("turn"); await page.waitForTimeout(100); assert.equal(await text("answer"), "HelloOH-lah"); await inside("Spanish"); await shot(`${size}-spanish`);
  await press("all"); await on("home"); await inside("sets"); await shot(`${size}-sets`); await press("every"); await on("learn"); assert.equal(await text("left"), "12 cards left"); await leaveView(page, "flash");

  // There again after a reload, counted in the chat, and a set can go and come back.
  await page.reload(); await page.waitForTimeout(900); await say("what flash cards are due today"); await page.waitForSelector("#flash[open]"); assert.equal((await lastReply()).trim(), "12 cards are waiting for you today. By set: Spanish phrases (10) and German animals (2)."); await tap("#flash .fl-set button"); await on("edit"); await press("drop"); await on("home"); assert.equal((await kept()).sets.length, 2); await press("back"); assert.equal((await kept()).sets.length, 3); await leaveView(page, "flash");
  await say("study my German flash cards"); await on("learn"); assert.equal(await page.waitForFunction(() => document.querySelector("#flash [data-fl=front]").textContent).then(got => got.jsonValue()), "der Hund"); await leaveView(page, "flash");
  // Stopped while she writes: nothing is made.
  slow = 1500; await openAbility(page, "nav-flash"); await page.fill("#flash [data-fl=topic]", "volcanoes"); await press("ask"); assert.equal(await text("ask"), "Stop"); await inside("writing"); await shot(`${size}-writing`); await press("ask"); await page.waitForTimeout(1800); slow = 0; assert.equal((await kept()).sets.length, 3); assert.equal(await page.inputValue("#flash [data-fl=topic]"), "volcanoes"); assert.deepEqual(errors, []); await context.close();
}
try { for (const one of SIZES) await proof(one); console.log(`Flash cards: passes, pictures in ${folder}`); } finally { await app.close(); }
