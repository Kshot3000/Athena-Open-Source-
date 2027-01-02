// WORD-CARD-1 browser proof: words, rhymes, spellings and phrases in other languages have their own look in the chat, and say the same words as before.
// Usage: NODE_PATH=$(npm root -g) node tests/word-answer-browser.mjs [output folder]   (ONLY=desktop,phone,small,strong,german; LOOK=1 takes the pictures without judging them)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/word-answer"), only = process.env.ONLY?.split(","), judge = !process.env.LOOK;
// What is asked, all she says, the card it stands on, and what is largest there.
const ASKS = [
  ["what does serendipity mean", /^serendipity, noun: good luck in making unexpected and fortunate discoveries$/, "term-leaf", "serendipity"], ["define run", /^run, verb:move fast .+ For example: “Don't run .+run, noun: .+more meanings\.$/, "term-leaf", "run"],
  ["what rhymes with moon", /^Rhymes with moon:One syllable: tune, spoon, .+Two syllables: .+Three or more: /, "term-field", "tune"], ["synonyms for happy", /^Other words for happy(?:: glad, cheerful|, by what it means:.*glad, .+: enjoying or showing)/, "term-field"], ["synonyms for serene", /^Other words for serene, by what it means:.*calm, .+: not agitated/, "term-field", "calm"],
  ["opposite of run", /^The opposite of run is idle\.$/, "figure-card", "idle"], ["opposite of brave", /^The opposite of brave is cowardly\.$/, "figure-card", "cowardly"], ["how do you spell necessary", /^Necessary: N-E-C-E-S-S-A-R-Y\.$/, "term-spelt", "N"],
  ["how do you pronounce quinoa", /^quinoa is said KEEN-wah\. The part in capitals is the strongest\.$/, "figure-card", "KEEN-wah"], ["how many syllables in banana", /^banana has 3 syllables: buh-NAN-uh\.$/, "figure-card", "3 syllables"],
  ["past tense of swim", /^The past tense of swim is swam, and after “have” it is swum\.$/, "figure-card", "swam"], ["use resilient in a sentence", /^“as resilient as seasoned hickory”$/, "term-leaf", "“as resilient as seasoned hickory”"],
  ["five letter words starting with qu", /^Five-letter words that start with qu: quiet, quick, .+\.$/, "term-field", "quiet"], ["unscramble tca", /^TCA makes act and cat\.$/, "figure-card", "act and cat"],
  ["how do you say thank you in Spanish", /^In Spanish: GraciasSay it: GRAH-syahs$/, "term-phrase", "Gracias"], ["how do you say good morning in Japanese", /^In Japanese: おはようございますSay it: oh-hah-yoh goh-zah-ee-mahss$/, "term-phrase", "おはようございます"],
  ["how do you say I love you in Italian", /^In Italian: Ti amoSay it: .+Said to a partner\. To family and friends, say Ti voglio bene\.$/, "term-phrase", "Ti amo"], ["count to ten in German", /^In German:Eins, say ines.+Zehn, say tsayn$/, "term-field", "Eins"],
  ["how do you say hello in French, Italian and Korean", /^French: Bonjour, say bohn-ZHOORItalian: Ciao, say chowKorean: /, "term-field", "Bonjour"], ["teach me some Spanish phrases", /^In Spanish:Hello: Hola, say OH-lahThank you: Gracias, .+Where is the bathroom\? ¿Dónde/, "term-field", "Hola"],
  ["another word for hot", /^Other words for hot: warm, .+Food: spicy/, "term-field", "warm"], ["something stronger", /^Stronger words for hot: /, "term-field", "blistering"],
  // No card for what is no word at all.
  ["what rhymes with orange", /^No word in my dictionary rhymes/, null], ["what do I do for a burn", /^Hold it under cool running water/, ""],
];
const SIZES = [["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE, { strong: true }], ["german", PHONE, { language: "de" }]];
await Promise.all(SIZES.filter(([label]) => !only || only.includes(label)).map(async ([label, options, more = {}]) => {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce", timezoneId: "America/Chicago" }, { storage: { "athena.sounds.v1": "off", ...(more.language && { "athena.language.v1": more.language }) } });
  if (more.strong) await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  for (const [at, [words, want, look, largest]] of (more.language ? ASKS.filter(([, , look]) => look).slice(0, 12) : ASKS).entries()) {
    const before = await page.evaluate(() => document.querySelectorAll("#messages .message").length); await say(words); await page.waitForFunction(n => document.querySelectorAll("#messages .message").length > n + 1, before); await page.waitForTimeout(250);
    if (judge) {
      const got = await page.evaluate(() => { const node = [...document.querySelectorAll("#messages .message .message-content")].at(-1), card = node.querySelector(":scope>:is(.term-leaf,.term-field,.figure-card,.term-spelt)"); return { text: node.textContent.trim(), look: card?.className ?? "", alone: !card || node.children.length === 1, largest: card?.querySelector(".figure-most,.term-name,.term-one,.term-tile,.term-said,.term-example")?.textContent ?? "" }; });
      { assert.match(got.text, want, `${label}: ${words}`); if (look !== null) assert.ok(look ? got.look.split(" ").includes(look) : !got.look, `${label}: ${words}: ${got.look || "no card"}`); if (largest) assert.equal(got.largest, largest, `${label}: ${words}`); }
      assert.ok(got.alone, `${label}: ${words}: the whole answer is one card`);
      // No two parts lie over each other, nothing runs out of its card or its letter tile.
      assert.deepEqual(await page.evaluate(() => { const card = [...document.querySelectorAll("#messages .message .message-content")].at(-1).firstElementChild, edge = card.getBoundingClientRect(), parts = [...card.querySelectorAll("*")].filter(part => !part.children.length && part.textContent.trim() && !part.closest(".money-mark")).map(part => [part.textContent, [...part.getClientRects()]]);
        return parts.filter(([, boxes], at) => boxes.some(box => box.right > edge.right + 1 || box.left < edge.left - 1 || box.bottom > edge.bottom + 1 || parts.some(([, others], n) => n > at && others.some(other => Math.min(box.right, other.right) - Math.max(box.left, other.left) > 1 && Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top) > 6)))).map(([text]) => text); }), [], `${label}: ${words}`);
    }
    await shot(`${label}-${String(at + 1).padStart(2, "0")}`);
  }
  if (judge) assert.deepEqual(await tooWide(page, ".message-content,.term-leaf,.term-field,.term-spelt,.figure-card,.term-tile,.term-row>*:not(.money-mark)"), [], `${label}: nothing is wider than the page`);
  assert.deepEqual(errors, []); await context.close();
}));
await app.close(); console.log("WORD-CARD-1 proof passed");
