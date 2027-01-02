// SKY-CARD-1 browser proof: worlds, the Moon, teams and the score have their own look in the chat, and say the same words as before.
// Usage: NODE_PATH=$(npm root -g) node tests/sky-answer-browser.mjs [output folder]   (ONLY=desktop,phone,small,strong,south,german; LOOK=1 takes the pictures without judging them)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/sky-answer"), only = process.env.ONLY?.split(","), judge = !process.env.LOOK;
// What is asked, all she says, where it stands, what is largest there, and the worlds beside it.
const ASKS = [
  ["how big is the moon", /^The Moon is 2,160 miles \(3,470 km\) across, about a quarter as wide as the Earth\.$/, "sky-card", "2,160 miles", ["moon"]], ["is mars bigger than earth", /^No\. Earth is 1\.9 times as wide as Mars\.$/, "sky-card", "No", ["mars", "earth"]],
  ["is the sun bigger than earth", /^Yes\. The Sun is 109 times as wide as Earth\.$/, "sky-card", "Yes", ["earth", "sun"]], ["is saturn bigger than mars", /^Yes\. Saturn is 17 times as wide as Mars\.$/, "sky-card", "Yes", ["mars", "saturn"]],
  ["what are the planets in order", /^Eight\. From the Sun outward: Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus and Neptune\.$/, "sky-card", "Eight", ["mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune"]],
  ["tell me about saturn", /^Saturn is the one with the rings\..+natural gas\.$/s, "sky-told", "", ["saturn"]], ["does it have rings", /^Yes, the brightest there are\. They are mostly water ice\.$/, "sky-card", "Yes", ["saturn"]], ["how hot is io", /^The temperature on Io: about −200 °F \(−130 °C\), but its lava/, "sky-card", "about −200 °F", ["io"]],
  ["when is the next full moon", /^The next full Moon is .+ It rises around sunset and shines all night\.$/, "sky-card", null, ["moon"]], ["what phase is the moon tonight", /the Moon is .+ percent lit/, "sky-card", null, ["moon"]], ["what planets can I see tonight", /planets? with your own eyes/, "sky-list", "", null],
  ["split Anna, Ben, Carl, Dana, Eve and Finn into two teams", /^Team 1: \w+, \w+ and \w+\. Team 2: \w+, \w+ and \w+\.$/, "game-teams", "", []], ["shuffle Anna, Ben, Carl and Dana", /^In random order: \w+, \w+, \w+ and \w+\.$/, "game-order", "", []],
  ["keep score for Anna, Ben and Bartholomew", /^I am keeping score\./, "", "", []], ["Anna gets 15, Ben 20 and Bartholomew 15", /^The score: Ben 20, Anna 15, Bartholomew 15\.$/, "game-score", "", []], ["who is winning", /^Ben leads with 20\. The score: Ben 20, Anna 15, Bartholomew 15\./, "game-score", "", []], ["Anna gets 2", /^Anna has 17 now\. Ben leads with 20\.$/, "figure-card", "17 now", []],
  // No world beside what is about something else.
  ["what do I do for a burn", /^Hold it under cool running water/, "", "", []],
];
const SIZES = [["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE, { strong: true }], ["south", DESKTOP, { zone: "Australia/Sydney", asks: ASKS.slice(8, 10) }], ["german", PHONE, { language: "de", asks: [["when is the next full moon", /^The next full Moon is /, "sky-card", null, ["moon"]], ["who is winning", /./, "", "", []]] }]];
const last = '[...document.querySelectorAll("#messages .message .message-content")].at(-1)';
for (let from = 0; from < SIZES.length; from += 3) await Promise.all(SIZES.slice(from, from + 3).filter(([label]) => !only || only.includes(label)).map(async ([label, options, more = {}]) => {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce", timezoneId: more.zone ?? "America/Chicago" }, { storage: { "athena.sounds.v1": "off", ...(more.language && { "athena.language.v1": more.language }) } });
  if (more.strong) await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  // The sky and the score keeper open their own page over the chat; its answer waits there.
  const leave = () => page.evaluate(() => { for (const view of document.querySelectorAll("dialog[open]")) view.close(); });
  for (const [at, [words, want, look, largest, worlds]] of (more.asks ?? ASKS).entries()) {
    const before = await page.evaluate(() => document.querySelectorAll("#messages .message").length); await say(words); await page.waitForFunction(n => document.querySelectorAll("#messages .message").length > n + 1, before); await page.waitForTimeout(300); await leave(); await page.waitForTimeout(150);
    if (judge) {
      const got = await page.evaluate(last => { const node = eval(last), card = node.querySelector(":scope>:is(.figure-card,.game-teams,.game-order,.game-score,.sky-list)"); return { text: node.textContent.trim(), look: `${node.className} ${card?.className ?? ""}`, largest: card?.querySelector(".figure-most")?.textContent ?? "", worlds: [...node.querySelectorAll(".sky-world")].map(each => each.dataset.world), south: node.querySelector(".sky-world")?.dataset.south ?? "", hers: node.querySelectorAll(":is(.sky-world,.game-name,.game-row)").length }; }, last);
      assert.match(got.text, want, `${label}: ${words}`); if (look) assert.ok(got.look.split(" ").includes(look), `${label}: ${words}: ${got.look}`); else assert.equal(got.hers, 0, `${label}: ${words}: stays as it was`);
      if (largest !== null) assert.equal(got.largest, largest, `${label}: ${words}`); if (worlds) assert.deepEqual(got.worlds, worlds, `${label}: ${words}`); if (worlds?.[0] === "moon" && look && at > 0) assert.equal(got.south, more.zone ? "true" : "", `${label}: ${words}: the Moon stands as it does there`);
      // No two parts lie over each other, and no words run out of their card.
      assert.deepEqual(await page.evaluate(last => { const card = eval(last).querySelector(":scope>:is(.figure-card,.game-teams,.game-order,.game-score,.sky-list)"); if (!card) return []; const edge = card.getBoundingClientRect(), parts = [...card.querySelectorAll("*")].filter(part => !part.children.length && part.textContent.trim() && !part.closest(".money-mark,svg")).map(part => [part.textContent, [...part.getClientRects()]]);
        return parts.filter(([, boxes], at) => boxes.some(box => box.right > edge.right + 1 || box.left < edge.left - 1 || box.bottom > edge.bottom + 1 || parts.some(([, others], n) => n > at && others.some(other => Math.min(box.right, other.right) - Math.max(box.left, other.left) > 1 && Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top) > 6)))).map(([text]) => text); }, last), [], `${label}: ${words}`);
      assert.deepEqual(await page.evaluate(() => performance.getEntriesByType("resource").map(({ name }) => new URL(name).pathname).filter(path => /vendor\/planets\/.+\.webp/.test(path) && !document.querySelector("#sky canvas,#solar canvas"))), [], "no whole map is loaded for a card");
    }
    await shot(`${label}-${String(at + 1).padStart(2, "0")}`);
  }
  if (judge) assert.deepEqual(await tooWide(page, ".message-content,.figure-card:not(.sky-card),.figure-card>*:not(.money-mark,.sky-pair),.game-team,.game-order,.game-score,.game-row>*:not(.money-mark)"), [], `${label}: nothing is wider than the page`);
  assert.deepEqual(errors, []); await context.close();
}));
await app.close(); console.log("SKY-CARD-1 proof passed");
