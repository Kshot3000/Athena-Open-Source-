// CROSS-OWN-1 browser proof: a crossword about a subject with a stand-in model,
// from words of one's own by asking and by hand, changed by talking, and on paper.
// Usage: NODE_PATH=$(npm root -g) node tests/crossword-own-browser.mjs [folder]
// ONLY=pc,phone,small,german does some of them.
import assert from "node:assert/strict";
import { join, resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch, llm } from "./view-harness.mjs";
import { CROSSWORD_KEY } from "../ui/crossword-game.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/crossword-own"), DOGS = "puppy, bark, tail, leash, fur, bone, kennel, collar, paw, hound, fetch, treat, puppy, bark, tail, leash", CLUES = { PUPPY: "A young dog", BARK: "A sound a dog makes", TAIL: "It wags when happy", LEASH: "It keeps a dog close on a walk", FUR: "The coat of a dog", BONE: "Something to chew", KENNEL: "A house for a dog", COLLAR: "A band worn around the neck", PAW: "The foot of a dog", HOUND: "A dog used for hunting", FETCH: "To bring back something thrown", TREAT: "A reward for being good" };
let gate = null; const asked = [], app = await launch(folder, { answer: async prompt => { asked.push(prompt); if (gate) await gate; return /^Name /.test(prompt) ? DOGS : Object.entries(CLUES).map(pair => pair.join(" | ")).join("\n"); } });
try {
  for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["german", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    const { page, errors, shot, say, lastReply, context } = await app.open({ ...options, reducedMotion: "reduce" }, size === "german" ? { storage: { "athena.language.v1": "de" } } : {}), phone = !!options.isMobile; await page.evaluate(() => { globalThis.printed = 0; globalThis.print = () => { globalThis.printed++; }; });
    const part = name => `#crossword [data-cw=${name}]`, press = name => phone ? page.tap(part(name)) : page.click(part(name)), text = name => page.textContent(part(name)), kept = () => page.evaluate(key => { const all = JSON.parse(localStorage.getItem(key)); return { kind: all.kind, ...all.games.own }; }, CROSSWORD_KEY), words = async () => (await kept()).words.map(each => each.word).sort(), board = () => page.waitForSelector(`${part("board")}:visible`);
    const inside = async when => {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#crossword *")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#crossword button:not(.cw-line)")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1); }).map(node => node.textContent)), [], `${size}, ${when}: buttons large enough for their words`);
      assert.equal(await page.evaluate(() => { const root = document.querySelector("#crossword"); return root.scrollHeight - root.clientHeight; }), 0, `${size}, ${when}: all of it on the screen`);
    };
    if (size === "german") {
      await openAbility(page, "nav-crossword"); await board(); await page.tap("[data-cw-kind=own]"); await inside("form"); await shot("german-form"); await page.fill(part("list"), "Müller\nKatze - Haustier\nTisch\nAuto"); await press("lay"); await board(); const { pool } = await kept(); assert.equal(pool[0].word, "MUELLER"); assert.match(pool[0].clue, /^Durcheinander: /); await inside("board"); await shot("german-board");
      assert.deepEqual(errors, []); await context.close(); continue;
    }
    // About a subject: she says what she does, can be stopped, and the board comes by itself.
    let open; gate = new Promise(done => { open = done; }); asked.length = 0; await say("make me a crossword about dogs"); await page.waitForSelector("#crossword[open]"); await page.waitForFunction(() => /choosing the words/.test(document.querySelector("#crossword [data-cw=told]").textContent)); assert.match(await lastReply(), /writing the crossword now/); assert.equal(await page.inputValue(part("subject")), "dogs"); await inside("writing"); await shot(`${size}-writing`);
    if (!llm) { await press("write"); assert.equal(await text("told"), "Stopped."); open(); gate = null; await page.waitForTimeout(300); assert.equal(await page.isVisible(part("board")), false, "what was stopped does not come in"); await press("write"); } await board();
    const first = await kept(); assert.equal(first.kind, "own"); assert.equal(first.about, "dogs"); assert.ok(first.words.length >= 8); assert.match(await text("said"), /can be wrong/); assert.match(await page.textContent(`${part("across")} .cw-line`), /\d+\w/); await inside("dogs"); await shot(`${size}-dogs`);
    // Typed letters go onto the board; the form takes its own.
    if (!phone) { await page.keyboard.press("q"); assert.match((await kept()).letters, /Q/); }
    await press("change"); assert.match(await page.inputValue(part("list")), /^Puppy - A young dog$/m); await inside("change"); await shot(`${size}-change`); await page.fill(part("list"), `${await page.inputValue(part("list"))}\nRex - our dog`); await press("lay"); await board(); assert.ok((await kept()).pool.some(each => each.word === "REX")); { const there = await words(), { pool } = await kept(), named = await text("said"); for (const { word, said } of pool) assert.ok(there.includes(word) || named.includes(said), `${said} is on the board, or named`); }
    await press("close");
    // Words of one's own, said at once; the ones that fit nowhere are named.
    await say("make a crossword with these words: apple, river, train, butter, Anna, bumf"); await board(); await page.waitForFunction(() => document.querySelector("#crossword [data-cw=where]").textContent); const mine = await kept(); assert.equal(mine.about, ""); assert.ok(mine.words.length >= 5); assert.match(mine.pool.find(each => each.word === "ANNA").clue, /^Mixed up: /); assert.doesNotMatch(mine.pool.find(each => each.word === "RIVER").clue, /Mixed up/); await shot(`${size}-words`); await press("close");
    await say("add mother and garden"); await board(); await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).games.own.words.some(each => each.word === "MOTHER"), CROSSWORD_KEY); assert.ok((await words()).includes("GARDEN")); await press("close");
    await say("take out apple"); await page.waitForFunction(key => !JSON.parse(localStorage.getItem(key)).games.own.words.some(each => each.word === "APPLE"), CROSSWORD_KEY); await press("close");
    await say("undo that"); await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).games.own.words.some(each => each.word === "APPLE"), CROSSWORD_KEY); assert.match(await lastReply(), /from before is back/);
    // On paper: the board and the clues, and the solution on a page of its own.
    await say("print it"); if (phone) { await page.waitForFunction(() => /Printing works on the PC/.test([...document.querySelectorAll("#messages .message-content")].at(-1).textContent)); assert.equal(await page.evaluate(() => globalThis.printed), 0); }
    else {
      await page.waitForFunction(() => globalThis.printed === 1); assert.equal(await page.locator("#print-sheet svg").count(), 2); assert.equal(await page.locator("#print-sheet li").count(), (await words()).length); assert.equal(await page.locator("#print-sheet .cw-paper > svg rect").count(), await page.locator("#print-sheet .cw-paper-end svg rect").count());
      await page.pdf({ path: join(folder, "paper.pdf"), preferCSSPageSize: true }); await press("print"); await page.waitForFunction(() => globalThis.printed === 2); await press("close"); await say("print a crossword about dogs"); await page.waitForFunction(() => globalThis.printed === 3); assert.equal(await page.textContent("#print-sheet h1"), "Crossword: dogs"); await page.pdf({ path: join(folder, "dogs.pdf"), preferCSSPageSize: true }); await press("close");
    }
    // By hand: too little to cross says so, and the other kinds are as they were.
    if (!phone) { await page.evaluate(() => dispatchEvent(new Event("afterprint"))); } await say("can I make my own crossword"); await page.waitForSelector(`${part("list")}:visible`); {
      // CROSS-LIVE-1: the example lies there pale, then the words that are written, and the puzzle is laid the same way.
      const tiles = () => page.evaluate(() => [...document.querySelectorAll("#crossword .cw-tile")].map(tile => tile.textContent).join("")), pale = () => page.evaluate(() => document.querySelector("#crossword .cw-trial").hasAttribute("data-sample"));
      await page.fill(part("list"), ""); await page.waitForFunction(() => document.querySelector("#crossword .cw-trial").hasAttribute("data-sample")); await inside("trial"); await shot(`${size}-trial`);
      await page.fill(part("list"), "Grandma - bakes pie\nGarden\nRiver\nAnna\nGuitar"); await page.waitForFunction(() => !document.querySelector("#crossword .cw-trial").hasAttribute("data-sample")); assert.equal(await pale(), false); const seen = await tiles(); assert.ok(seen.length > 15); await inside("live"); await shot(`${size}-live`);
      await press("lay"); await board(); await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).games.own.pool.some(each => each.word === "GUITAR"), CROSSWORD_KEY); assert.equal(await page.locator("#crossword .cw-cell").count(), seen.length); await press("change");
    }
    await page.fill(part("list"), "cat"); await press("lay"); assert.match(await text("told"), /at least three/); await page.fill(part("list"), "cat\ndog\nfuzz"); await press("lay"); await page.waitForFunction(() => /hardly share/.test(document.querySelector("#crossword [data-cw=told]").textContent));
    await (phone ? page.tap("[data-cw-kind=today]") : page.click("[data-cw-kind=today]")); await board(); await inside("today"); await shot(`${size}-today`); assert.equal(await page.isVisible(part("change")), false); await (phone ? page.tap("[data-cw-kind=own]") : page.click("[data-cw-kind=own]")); await board(); assert.equal((await kept()).kind, "own");
    await press("close"); assert.deepEqual(errors, []); await context.close();
  }
  console.log(`Your own crossword: passes, pictures in ${folder}`);
} finally { await app.close(); }
