// CROSSWORD-1 browser proof: asked for in the chat, solved with fingers and with
// the keys of the computer, help, a mistake, there again after a reload, solved.
// Usage: NODE_PATH=$(npm root -g) node tests/crossword-browser.mjs [folder]
// ONLY=pc,phone,window,small,tall,open,german does some of them.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { CROSSWORD_KEY } from "../ui/crossword-game.mjs";
import { readCrossword } from "../ui/crossword-logic.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/crossword"), app = await launch(folder);
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["tall", { viewport: { width: 820, height: 1000 } }], ["open", { ...PHONE, viewport: { width: 884, height: 800 } }], ["german", PHONE]];
try {
  for (const [size, options] of SIZES.filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, size === "german" ? { storage: { "athena.language.v1": "de" } } : {});
    const touch = !!options.isMobile, tap = to => touch ? page.tap(to) : page.click(to), press = part => tap(`#crossword [data-cw=${part}]`), said = () => page.textContent("#crossword [data-cw=said]");
    const kept = () => page.evaluate(key => { const all = JSON.parse(localStorage.getItem(key)); return { ...all.games[all.kind], kind: all.kind, solved: all.solved }; }, CROSSWORD_KEY), board = async () => readCrossword((await kept()).words);
    const key = letter => touch ? tap(`#crossword [data-key="${letter}"]`) : page.keyboard.press(letter), chosen = () => page.evaluate(() => Number(document.querySelector("#crossword [data-chosen]").dataset.at)), clue = () => page.textContent("#crossword [data-cw=clue]");
    const inside = async when => {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#crossword *")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
      assert.deepEqual(await page.evaluate(() => { const root = document.querySelector("#crossword"); return root.scrollHeight - root.clientHeight; }), 0, `${size}, ${when}: all of it on the screen`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#crossword button:not(.cw-line)")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1); }).map(node => node.textContent)), [], `${size}, ${when}: buttons large enough for their words`);
      assert.equal(await page.evaluate(() => { const board = document.querySelector("#crossword .cw-board").getBoundingClientRect(), side = document.querySelector("#crossword .cw-side").getBoundingClientRect(), kinds = document.querySelector("#crossword .cw-kinds").getBoundingClientRect(); return !board.width || board.top >= kinds.bottom - 1 && (board.right <= side.left + 1 || board.bottom <= side.top + 1); }), true, `${size}, ${when}: the board has its room`);
    };
    if (size === "german") await openAbility(page, "nav-crossword"); else await say("give me today's crossword"); await page.waitForSelector("#crossword[open]"); await page.waitForTimeout(400); await inside("new"); await shot(`${size}-new`); assert.equal((await kept()).kind, "today");
    assert.equal(await page.isVisible("#crossword .cw-keys"), touch, "letters to press where there are no keys");
    if (size === "german") {
      assert.match(await page.textContent("#crossword [data-cw=where]"), /waagerecht|senkrecht/); assert.equal(await page.isVisible("#crossword .cw-tongue"), true); await press("check").catch(() => {}); await press("letter"); await press("check"); assert.match(await said(), /stimmt/); await inside("german"); await shot("german-check");
      assert.deepEqual(errors, []); await context.close(); continue;
    }
    if (touch || size === "tall") assert.equal(await page.isVisible("#crossword .cw-tongue"), false);

    // The whole word is written; a wrong letter is found; back takes it away.
    const { full, words } = await board(), first = words.find(each => each.clue === undefined) ?? words[0]; assert.equal(await clue(), first.clue); const wrong = first.word[0] === "X" ? "Y" : "X";
    await key(wrong); assert.equal(await chosen(), first.cells[1]); await press("check"); assert.match(await said(), /^One letter is not right/); assert.equal(await page.locator("#crossword [data-wrong]").count(), 1); await inside("wrong"); await shot(`${size}-wrong`);
    await key("Backspace"); assert.equal(await chosen(), first.cells[0]); for (const letter of first.word) await key(letter); await press("check"); assert.match(await said(), /right so far/); await press("word"); assert.match(await said(), /This word is right/);
    // The next clue, a letter shown, a square pressed twice.
    await press("next"); const second = words[1]; assert.equal(await clue(), second.clue); await press("letter"); assert.equal(await page.locator("#crossword [data-shown]").count(), 1);
    const crossing = first.cells.find(at => words.some(each => each.down !== first.down && each.cells.includes(at))), other = words.find(each => each.down !== first.down && each.cells.includes(crossing)); await tap(`#cw-${crossing}`); const one = await clue(); await tap(`#cw-${crossing}`); assert.deepEqual([one, await clue()].sort(), [first.clue, other.clue].sort());
    if (await page.isVisible("#crossword .cw-lists")) await tap(`#crossword .cw-line >> nth=${words.length - 1}`); else { await press("all"); await page.waitForTimeout(100); assert.equal(await page.isVisible("#crossword .cw-stage .cw-board"), false); await inside("list"); await shot(`${size}-list`); await tap(`#crossword .cw-line >> nth=${words.length - 1}`); assert.equal(await page.isVisible("#crossword .cw-board"), true); }
    assert.equal(await clue(), words.at(-1).clue);
    if (!touch) { await page.focus("#crossword .cw-board"); await page.keyboard.press("Enter"); const before = await clue(); await page.keyboard.press("Shift+Enter"); assert.notEqual(await clue(), before); await tap(`#cw-${other.cells[0]}`); for (let round = 0; round < 3; round++) await page.keyboard.press("ArrowDown"); assert.ok(full[await chosen()]); }

    // There again after a reload, and a begun one is not thrown away by one press.
    const { letters } = await kept(); await press("close"); await page.waitForSelector("#crossword", { state: "hidden" }); await page.reload(); await openAbility(page, "nav-crossword"); await page.waitForSelector("#crossword[open]"); assert.equal((await kept()).letters, letters);
    await tap("[data-cw-kind=large]"); await inside("large"); await shot(`${size}-large`); await press("letter"); const large = JSON.stringify((await kept()).words); await press("fresh"); assert.match(await said(), /will be lost/); await inside("asked"); assert.equal(JSON.stringify((await kept()).words), large); await press("fresh"); assert.notEqual(JSON.stringify((await kept()).words), large);
    await tap("[data-cw-kind=small]"); await inside("small"); await tap("[data-cw-kind=today]"); assert.equal((await kept()).letters, letters);

    // To the end: a wrong last letter says so, the right one ends it.
    const open = [...(await kept()).letters].flatMap((letter, at) => full[at] && letter === "." ? [at] : []), last = open.pop(); for (const at of open) { await tap(`#cw-${at}`); await key(full[at]); }
    await tap(`#cw-${last}`); await key(full[last] === "X" ? "Y" : "X"); assert.match(await said(), /something is not right/); await inside("full"); if (await chosen() !== last) await tap(`#cw-${last}`); await key(full[last]);
    await page.waitForSelector("#crossword [data-cw=end]:not([hidden])"); assert.equal(await page.textContent("#crossword [data-cw=stats]"), "I showed you one letter. A new one comes tomorrow."); assert.equal((await kept()).solved, 1); await inside("solved"); await shot(`${size}-solved`);
    await press("another"); assert.equal((await kept()).kind, "medium"); assert.equal(await page.isVisible("#crossword [data-cw=tools]"), true); await press("close"); assert.deepEqual(errors, []); await context.close();
  }
  console.log(`Crossword: passes, pictures in ${folder}`);
} finally { await app.close(); }
