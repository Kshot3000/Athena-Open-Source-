// FLASH-TALK-1 browser proof: flash cards by saying it in the real chat, and
// what stands on the page afterwards. The model is a stand-in.
// Usage: NODE_PATH=$(npm root -g) node tests/flash-talk-browser.mjs [folder]
// ONLY=pc,phone,german does some of them.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { leaveView } from "./open-ability.mjs";
import { FLASH_KEY } from "../ui/flash-store.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/flash-talk"), asked = [], app = await launch(folder, { answer: async prompt => { asked.push(prompt); return "Which planet has rings? | Saturn\nWhich planet is red? | Mars"; } });
const card = ([front, back]) => ({ front, back, plan: null }), SETS = { v: 1, sets: [{ id: "bio", name: "Biology", lang: "", cards: [["What is osmosis?", "Water moving through a membrane"], ["mitochondria", "powerhouse of the cell"]].map(card) }, { id: "sol", name: "The planets", lang: "", cards: [["Biggest planet?", "Jupiter"]].map(card) }] };
try {
  for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE], ["german", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    const german = size === "german", { page, errors, shot, say, lastReply, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { [FLASH_KEY]: JSON.stringify(SETS), ...(german && { "athena.language.v1": "de" }) } });
    const tap = to => options.isMobile ? page.tap(to) : page.click(to), press = part => tap(`#flash [data-fl=${part}]`), on = name => page.waitForSelector(`#flash[open][data-page=${name}]`), sets = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).sets, FLASH_KEY), closed = () => page.waitForFunction(() => !document.querySelector("#flash").open);
    const reply = async (words, want) => { await say(words); await page.waitForFunction(want => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent.trim() === want, want, { timeout: 5000 }).catch(async () => assert.equal((await lastReply()).trim(), want, words)); };
    /** Learns until the end stands there. */
    const through = async () => { for (let at = 0; await page.evaluate(() => document.querySelector("#flash").dataset.page === "learn"); at++) { assert.ok(at < 12); await press("turn"); await press("knew"); } await on("end"); };

    await reply("quiz me on my biology cards", german ? "2 Karten warten in Biologie." : "2 cards are waiting in Biology. The first one: What is osmosis?"); await on("learn"); await page.waitForFunction(() => document.querySelector("#flash [data-fl=front]").textContent); await through(); assert.equal(await page.isVisible("#flash [data-fl=anyway]"), true);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#flash .fl-end button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || box.left < 0 || box.right > innerWidth || node.scrollWidth > node.clientWidth + 1); }).map(node => node.outerHTML)), []); await shot(`${size}-end`);
    await press("anyway"); await on("learn"); assert.match(await page.textContent("#flash [data-fl=left]"), /2/); await leaveView(page, "flash"); await closed();
    if (german) { assert.deepEqual(errors, []); await context.close(); continue; }
    await reply("quiz me on biology", "Nothing is due today, so here is some practice anyway. The first one: What is osmosis?"); await on("learn"); await page.waitForFunction(() => document.querySelector("#flash [data-fl=front]").textContent); await shot(`${size}-anyway`); await leaveView(page, "flash"); await closed();

    // In the chat alone: the page stays shut.
    await reply("add a flash card: RNA = its copy", "The new card is in Biology: RNA = its copy"); await reply("undo", "Done, your flash cards are as they were."); await reply("add a flash card: DNA = the genetic code", "The new card is in Biology: DNA = the genetic code"); assert.equal((await sets())[0].cards.length, 3); await reply("undo that", "Done, your flash cards are as they were."); assert.equal((await sets())[0].cards.length, 2);
    await reply("delete my planets deck", "The set The planets is gone. Say “undo” and it is back."); assert.equal((await sets()).length, 1); await reply("undo", "Done, your flash cards are as they were."); assert.equal((await sets()).length, 2); await reply("rename my biology set to Cell biology", "The set Biology is called Cell biology now."); await reply("what flash cards do I have", "You have 3 flash cards in 2 sets: Cell biology (2) and The planets (1).");
    assert.equal(await page.evaluate(() => document.querySelector("#flash").open), false); await shot(`${size}-chat`);

    // Her model writes more into the set that is there; a list needs no model.
    const before = asked.length; await say("add 5 more cards to my planets set"); await on("edit"); await page.waitForFunction(() => document.querySelectorAll("#flash .fl-row").length === 3); assert.match(asked[before], /Write 5 flash cards[^]*already[^]*Biggest planet\?/); assert.equal((await sets()).length, 2); await leaveView(page, "flash"); await closed();
    const calls = asked.length; await say("make Spanish flash cards from this list: perro - dog, gato - cat, casa - house"); await on("edit"); assert.equal(await page.inputValue("#flash [data-fl=name]"), "Spanish"); assert.equal(await page.locator("#flash .fl-row").count(), 3); assert.equal(asked.length, calls); await shot(`${size}-list`); await leaveView(page, "flash"); await closed();
    assert.deepEqual(errors, []); await context.close();
  }
  console.log(`Flash card talk: passes, pictures in ${folder}`);
} finally { await app.close(); }
