// SCORES-1 browser proof: a game begun and scored by saying it, then written on
// the page with fingers and with keys, players changed, ended, undone, and there
// again after a reload. Usage: NODE_PATH=$(npm root -g) node tests/scores-browser.mjs [folder]
// ONLY=pc,phone,window,small,tall,german does some of them.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { SCORES_KEY } from "../ui/scores-game.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/scores"), app = await launch(folder);
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["tall", { viewport: { width: 820, height: 1000 } }], ["german", PHONE]];
try {
  for (const [size, options] of SIZES.filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size))) {
    const { page, errors, shot, say, lastReply, context } = await app.open({ ...options, reducedMotion: "reduce" }, size === "german" ? { storage: { "athena.language.v1": "de" } } : {});
    const touch = !!options.isMobile, tap = to => touch ? page.tap(to) : page.click(to), press = part => tap(`#scores [data-sc=${part}]`), kept = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), SCORES_KEY);
    const totals = () => page.evaluate(() => [...document.querySelectorAll("#scores .sc-player")].map(card => `${card.querySelector(".sc-name").textContent} ${card.querySelector(".sc-total").textContent}`).join(", ")), write = async digits => { for (const digit of String(digits)) await tap(`#scores [data-key="${digit === "-" ? "minus" : digit}"]`); await press("add"); };
    const reply = async (words, want) => { await say(words); await page.waitForFunction(want => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent.trim() === want, want).catch(async () => assert.equal((await lastReply()).trim(), want, words)); };
    const inside = async when => {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#scores *")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
      assert.equal(await page.evaluate(() => { const root = document.querySelector("#scores"); return root.scrollHeight - root.clientHeight; }), 0, `${size}, ${when}: all of it on the screen`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#scores button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (node.offsetHeight < 44 || node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1); }).map(node => node.textContent)), [], `${size}, ${when}: buttons large enough for their words`);
    };
    if (size === "german") {
      await openAbility(page, "nav-scores"); await page.waitForSelector("#scores[open]"); assert.equal(await page.textContent("#scores h3"), "Wer spielt mit?"); await inside("names"); await shot("german-names"); await press("start"); assert.equal(await totals(), "Spieler 1 0, Spieler 2 0"); await write(7); assert.equal(await page.textContent("#scores [data-sc=said]"), "Spieler 1 hat jetzt 7."); await inside("game"); await shot("german-game"); await press("finish"); assert.equal(await page.textContent("#scores [data-sc=winner]"), "Spieler 1 gewinnt!"); assert.deepEqual(errors, []); await context.close(); continue;
    }

    // Said: the page opens with the players, and the points go on in the chat.
    await say("keep score for Anna, Ben and me"); await page.waitForSelector("#scores[open]"); await inside("new"); assert.equal(await totals(), "Anna 0, Ben 0, Me 0"); await press("close"); await page.waitForSelector("#scores", { state: "hidden" });
    await reply("Anna gets 12", "Anna has 12 now and leads."); await reply("I got 20 points", "You have 20 now and lead."); await reply("Ben 7, Anna 5", "The score: Me 20, Anna 17, Ben 7."); await reply("take 3 from Ben", "Ben has 4 now. You lead with 20."); await reply("undo the last score", "Taken back. The score of Ben: 7."); await reply("who's winning?", "You lead with 20. The score: Me 20, Anna 17, Ben 7. Say “open the score keeper” to go on with it."); await shot(`${size}-chat`);

    // On the page: a player, the points, and on to the next one.
    await openAbility(page, "nav-scores"); await page.waitForSelector("#scores[open]"); await write(15); assert.equal(await totals(), "Anna 32, Ben 7, Me 20"); await write("-5"); assert.equal(await totals(), "Anna 32, Ben 2, Me 20"); await write(40); assert.equal(await page.textContent("#scores [data-sc=who]"), "Anna"); await inside("game"); await shot(`${size}-game`);
    if (!touch) { await page.keyboard.press("ArrowDown"); await page.keyboard.type("30"); await page.keyboard.press("Enter"); assert.equal(await totals(), "Anna 32, Ben 32, Me 60"); await page.keyboard.type("-9"); await page.keyboard.press("Backspace"); await page.keyboard.press("Backspace"); assert.equal(await page.textContent("#scores [data-sc=points]"), "+0"); await press("undo"); assert.equal(await totals(), "Anna 32, Ben 2, Me 60"); }

    // Somebody comes, somebody leaves; the others keep their points.
    await press("people"); await tap("#scores .sc-row:nth-child(2) .sc-out"); await press("more"); await page.keyboard.type("grandma Rosemary Lou"); assert.equal(await page.textContent("#scores [data-sc=start]"), "Back to the game"); await inside("names"); await shot(`${size}-names`); await page.keyboard.press("Enter"); assert.equal(await totals(), "Anna 32, Me 60, Grandma Rosemary Lou 0"); await inside("changed");
    // The end, one step back, the end again, and a rematch that can be taken back.
    await press("finish"); assert.equal(await page.textContent("#scores [data-sc=winner]"), "You win!"); await inside("end"); await shot(`${size}-end`); await press("undo"); assert.equal(await page.isVisible("#scores [data-sc=pad]"), true); await press("finish"); await press("replay"); assert.equal(await totals(), "Anna 0, Me 0, Grandma Rosemary Lou 0"); assert.deepEqual((await kept()).players.map(({ wins }) => wins), [0, 1, 0]); await press("undo"); assert.equal(await totals(), "Me 60, Anna 32, Grandma Rosemary Lou 0"); await press("replay");

    // Ten at the table, and there again after a reload.
    await press("people"); for (let at = 4; at <= 10; at++) await press("more"); assert.equal(await page.isDisabled("#scores [data-sc=more]"), true); assert.equal(await page.evaluate(() => { const root = document.querySelector("#scores"); return root.scrollWidth - root.clientWidth; }), 0); await press("start"); await write(12345); await inside("ten"); await shot(`${size}-ten`); await press("close"); await page.reload(); await openAbility(page, "nav-scores"); await page.waitForSelector("#scores[open]"); assert.match(await totals(), /^Anna 12345, Me 0, .*Player 10 0$/);
    assert.deepEqual(errors, []); await context.close();
  }
  console.log(`Score keeper: passes, pictures in ${folder}`);
} finally { await app.close(); }
