// CHORD-CARD-1, METEOR-CARD-1 and the card after a power cut, on a PC, a phone and a small one: each has its drawing, says every word, and nothing hangs over.
// Usage: NODE_PATH=$(npm root -g) [ONLY=desktop,phone,small,strong] node tests/chord-answer-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/chord-answer"), only = process.env.ONLY?.split(",");
await Promise.all([["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE]].filter(([label]) => !only || only.includes(label)).map(async ([label, options]) => {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce", timezoneId: "America/Chicago" }, { storage: { "athena.sounds.v1": "off" } });
  if (label === "strong") await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  for (const [name, words, want, drawn, many] of [
    ["chord", "what notes are in an A minor chord", /^An A minor chord is A, C and E, played together\.On a guitar/, ".chord-card svg", 2], ["key", "chords in G major", /^In G major the chords are G, Am,/, ".chord-four svg", 4], ["ukulele", "how do I play C on the ukulele", /^C on a ukulele: 0, 0, 0, 3/, ".chord-card .chord-neck", 1],
    ["meteors", "when is the next meteor shower", /meteor shower, /, ".sky-world[data-world=meteors]", 1], ["eclipse", "when is the next eclipse", /eclipse of the (?:Moon|Sun), /, ".sky-world:is([data-world^=moon-],[data-world^=sun-])", 1], ["power", "the power went out, is my food still good", /^Keep the refrigerator and the freezer closed\. The refrigerator keeps food safe for about 4 hours, a full freezer for about 48 hours, and a half-full one for about 24 hours\./, ".kitchen-cell", 3],
  ]) {
    const before = await page.evaluate(() => document.querySelectorAll("#messages .message").length); await say(words); await page.waitForFunction(n => document.querySelectorAll("#messages .message").length > n + 1, before); await page.waitForTimeout(600);
    await page.evaluate(() => document.querySelectorAll("dialog[open]").forEach(each => each.close())); await page.waitForTimeout(300);
    const got = await page.evaluate(drawn => { const node = [...document.querySelectorAll("#messages .message .message-content")].at(-1); return { text: node.textContent.trim(), many: node.querySelectorAll(drawn).length, over: [...node.querySelectorAll("svg,.sky-world,.kitchen-cell,.chord-words")].filter(each => { const card = each.closest("p").getBoundingClientRect(), box = each.getBoundingClientRect(); return box.left < card.left - 1 || box.right > card.right + 1 || box.bottom > card.bottom + 1; }).length }; }, drawn);
    assert.match(got.text, want, `${label}: ${words}`); assert.equal(got.many, many, `${label}: ${words}: what is drawn`); assert.equal(got.over, 0, `${label}: ${words}: nothing hangs over the card`); await shot(`${label}-${name}`);
  }
  assert.deepEqual(await tooWide(page, ".message-content,.chord-card,.figure-card"), [], `${label}: nothing is wider than the page`); assert.deepEqual(errors, []); await context.close();
}));
await app.close(); console.log("CHORD-CARD-1 proof passed");
