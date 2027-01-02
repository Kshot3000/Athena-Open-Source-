// DICTIONARY-1 browser proof: a word asked for in the chat, its page, the map
// of its neighbours, a misspelled word and one that is not there, on a PC and
// on a phone.
// Usage: NODE_PATH=$(npm root -g) node tests/words-browser.mjs [folder]
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/words"), asked = [], app = await launch(folder, { answer: said => { asked.push(said); return "From her model."; } });
async function proof(size, options) {
  const { page, errors, shot, say, context, lastReply, calls } = await app.open({ ...options, reducedMotion: "reduce" });
  const shown = word => page.waitForFunction(word => document.querySelector("#words[open] #word-name")?.textContent === word, word), stage = () => page.getAttribute("#words", "data-stage");
  const answered = words => page.waitForFunction(words => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent.includes(words), words);
  const inside = async () => assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#words *")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}: nothing past the edge`);
  const apart = async word => assert.deepEqual(await page.evaluate(() => {
    const boxes = [...document.querySelectorAll("#words .word-star, #words .word-self")].map(node => [node.textContent, node.getBoundingClientRect()]), hits = [];
    boxes.forEach(([a, x], at) => boxes.slice(at + 1).forEach(([b, y]) => { if (x.left < y.right - 2 && y.left < x.right - 2 && x.top < y.bottom - 2 && y.top < x.bottom - 2) hits.push(`${a} / ${b}`); })); return hits;
  }), [], `${size}, ${word}: no star on another`);

  await openAbility(page, "nav-words"); await page.waitForSelector("#words .start-idea small"); assert.equal(await stage(), "start"); await inside(); await page.waitForTimeout(300); await shot(`${size}-start`);
  // Typing offers words; the arrow keys reach them.
  await page.fill("#word-field", "ubiquito"); await page.waitForSelector("#words .word-begins button"); await shot(`${size}-typing`); await inside();
  await page.press("#word-field", "ArrowDown"); await page.keyboard.press("Enter"); await shown("ubiquitous"); assert.equal(await stage(), "read"); assert.equal(await page.isVisible("#words .word-begins"), false);
  await page.fill("#word-field", "happy"); await page.press("#word-field", "Enter"); await shown("happy"); await page.waitForTimeout(600); await inside(); await apart("happy"); await shot(`${size}-happy`);
  assert.equal(await page.textContent("#words .word-star[data-kind=against] span"), "unhappy"); await page.click("#words .word-star[data-kind=against]"); await shown("unhappy"); await page.click("#words [data-word=back]"); await shown("happy");
  for (const word of ["dog", "run", "beautiful", "extraordinary", "photosynthesis", "internationalization", "light"]) { await page.fill("#word-field", word); await page.press("#word-field", "Enter"); await shown(word); await inside(); await apart(word); }
  // WORDS-MORE-1: how it is said, its forms and its rhymes stand under the word, and a rhyme leads on.
  await page.fill("#word-field", "swim"); await page.press("#word-field", "Enter"); await shown("swim"); await page.waitForSelector("#words .word-more-of:not([hidden])"); assert.match(await page.textContent("#words .word-more-of"), /Syllables1.*swims, swimming, swam, swum.*trim/); await inside(); await page.waitForTimeout(600); await shot(`${size}-swim`);
  await page.click("#words .word-more-of .word-link >> nth=0"); await page.waitForFunction(() => document.querySelector("#word-name").textContent !== "swim"); await page.fill("#word-field", "light"); await page.press("#word-field", "Enter"); await shown("light");
  await page.click("#words .word-more >> nth=0"); await inside(); await shot(`${size}-light`);
  await page.fill("#word-field", "mice"); await page.press("#word-field", "Enter"); await shown("mouse"); assert.match(await page.textContent("#words .word-of"), /mice is a form of this word/);
  // WORD-LOST-1: a word that is not in the book has the page to itself, with what is spelled nearly like it, and Back leads to the word before.
  const lost = word => page.waitForFunction(word => { const root = document.querySelector("#words"); return root.dataset.stage === "lost" && root.querySelector("#word-name").textContent === word; }, word), paper = () => page.textContent("#words .word-paper");
  await page.fill("#word-field", "definately"); await page.press("#word-field", "Enter"); await lost("definately"); assert.match(await paper(), /^definatelyThis word is not in the dictionary\.Did you meandefinitely/); assert.doesNotMatch(await paper(), /mouse, |rodent/);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#words .word-close li:first-child mark")].map(node => node.textContent)), ["i"], "the letter that was wrong"); assert.equal(await page.evaluate(() => document.activeElement.id), "word-name"); assert.equal(await page.inputValue("#word-field"), "definately", "it can be mended");
  await inside(); await apart("definately"); await page.waitForTimeout(600); await shot(`${size}-near`);
  if (size !== "low") assert.ok(await page.evaluate(() => document.querySelector("#words .word-close li:first-child").getBoundingClientRect().bottom < innerHeight), "the first one is seen without scrolling");
  await page.click("#words [data-word=back]"); await shown("mouse"); await page.fill("#word-field", "definately"); await page.press("#word-field", "Enter"); await lost("definately"); await page.click("#words .word-close button >> nth=0"); await shown("definitely"); assert.equal(await page.textContent("#words [data-word=back]"), "Back to mouse");
  await page.fill("#word-field", "zzqxv"); await page.press("#word-field", "Enter"); await lost("zzqxv"); assert.match(await paper(), /It may be a name/); assert.equal(await page.isVisible("#words .word-map"), false); await inside(); await page.waitForTimeout(300); await shot(`${size}-none`);
  await page.getByRole("button", { name: "Ask Athena" }).click(); assert.equal(await page.isVisible("#words"), false); assert.equal(await page.inputValue("#prompt"), "What does “zzqxv” mean?");

  // In the chat: from the book, and never from her model.
  await say("define ubiquitous"); await answered("present everywhere at once"); await say("what's another word for happy?"); await answered("Other words for happy"); await say("what's the opposite of brave"); await answered("cowardly"); assert.deepEqual(asked, [], "her model was not asked");
  const before = asked.length; await say("what rhymes with blue"); await answered("review"); await say("how many syllables in banana"); await answered("buh-NAN-uh"); await say("past tense of swim"); await answered("swum"); await say("how do you pronounce quinoa"); await answered("KEEN-wah"); assert.equal(asked.length, before, "her model was not asked");
  await page.waitForTimeout(400); await shot(`${size}-more`); await say("what's the opposite of brave"); await answered("cowardly");
  await page.waitForTimeout(400); await shot(`${size}-chat`);
  // Its name under the answer opens the page at that word.
  await page.getByText("Dictionary · on this device").last().click(); await shown("brave"); await page.click("#words [data-word=close]");
  const online = calls.map(([command]) => command).filter(command => /search|fetch|http|feed/.test(command) && command !== "search_key_status"); assert.deepEqual(online, [], "nothing went online"); await say("what does zzqxv mean"); await answered("From her model"); assert.equal(asked.length, 1); asked.length = 0;
  await say("open the dictionary"); await page.waitForSelector("#words[open]"); await page.click("#words [data-word=close]");
  assert.deepEqual(errors, []); await context.close();
}
try {
  // One after the other: both ask the same stand-in model.
  for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["low", { viewport: { width: 1280, height: 620 } }]]) if (!process.env.ONLY || process.env.ONLY === size) await proof(size, options);
  // A file that can't be read is said, and the chat goes on to her model.
  const { page, context, say } = await app.open(DESKTOP); await context.route("**/vendor/wordnet/*.bin", route => route.abort());
  await openAbility(page, "nav-words"); await page.fill("#word-field", "happy"); await page.press("#word-field", "Enter"); await page.waitForFunction(() => /did not load/.test(document.querySelector("#words [data-word=said]").textContent)); await page.click("#words [data-word=close]");
  await say("define happy"); await page.waitForFunction(() => /From her model/.test(document.querySelector("#messages").textContent)); await context.close();
  console.log(`Dictionary: passes, pictures in ${folder}`);
} finally { await app.close(); }
