// EXACT-CARD-1 browser proof: coins, dice, sums, amounts, times and dates in the chat are cards, and say the same words as before.
// Usage: NODE_PATH=$(npm root -g) node tests/exact-answer-browser.mjs [output folder]   (ONLY=desktop,phone,small,german,strong; LOOK=1 takes the pictures without judging them)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/exact-answer"), only = process.env.ONLY?.split(","), judge = !process.env.LOOK;
await Promise.all([["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["german", PHONE, { language: "de" }], ["strong", PHONE, { strong: true }]].filter(([label]) => !only || only.includes(label)).map(async ([label, options, more = {}]) => {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce", timezoneId: "America/Chicago" }, { storage: { "athena.sounds.v1": "off", ...(more.language && { "athena.language.v1": more.language }) } });
  if (more.strong) await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  let asked = 0;
  const ask = async (words, want, figure, seen) => {
    const before = await page.evaluate(() => document.querySelectorAll("#messages .message").length); await say(words); await page.waitForFunction(n => document.querySelectorAll("#messages .message").length > n + 1, before); await page.waitForTimeout(250);
    if (judge) {
      const got = await page.evaluate(() => { const node = [...document.querySelectorAll("#messages .message .message-content")].at(-1), card = node.querySelector(".figure-card"), of = part => /assets\/(\w+\/\w+)\.webp/.exec(getComputedStyle(part).getPropertyValue("--thing"))?.[1], clock = node.querySelector(".exact-clock"), leaf = node.querySelector(".exact-leaf"), playing = node.querySelector(".exact-playing");
        return { text: node.textContent.trim(), figure: card?.querySelector(".figure-most").textContent ?? "", rows: node.querySelectorAll(".money-row").length, seen: playing ? [playing.dataset.rank + playing.dataset.suit] : leaf ? [leaf.dataset.month, leaf.dataset.day] : clock ? [clock.style.getPropertyValue("--hour"), clock.style.getPropertyValue("--minute")] : card?.querySelector(".exact-pieces") ? [...card.querySelectorAll(".exact-piece")].map(of) : card ? [of(card)] : [] }; });
      assert.match(got.text, want, `${label}: ${words}`); if (figure) assert.match(got.figure, figure, `${label}: ${words}`); if (seen) assert.deepEqual(got.seen, seen(got), `${label}: ${words}: what stands beside it`);
      // No two parts lie over each other, nothing runs out of its card.
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll(".figure-card,.money-row")].flatMap(card => { const edge = card.getBoundingClientRect(), parts = [...card.children].filter(part => !part.classList.contains("money-mark")).map(part => [part.className + part.textContent, part.getBoundingClientRect()]); return parts.filter(([, box], at) => box.right > edge.right + 1 || box.left < edge.left - 1 || box.bottom > edge.bottom + 1 || parts.some(([, other], n) => n > at && Math.min(box.right, other.right) - Math.max(box.left, other.left) > 1 && Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top) > 5)).map(([text]) => text); })), [], `${label}: ${words}`);
    }
    if (++asked % (label === "small" ? 2 : 3) === 0) await shot(`${label}-${asked}`);
  };
  if (more.language) { // A coin and a die have their card in every language; a longer sentence stays a sentence, as it was.
    await ask("flip a coin", /^(?:Kopf|Zahl)\.$/, /^(?:Kopf|Zahl)$/, ({ figure }) => [`exact/${figure === "Kopf" ? "heads" : "tails"}`]); await ask("roll a die", /^Gewürfelt: [1-6]\.$/, /^[1-6]$/, ({ figure }) => [`exact/die${figure}`]); await ask("roll a d20", /^Gewürfelt mit 20 Seiten: \d+\.$/, /^$/); await ask("15% of 80", /^15\s% von 80 sind 12\.$/, /^$/);
  } else {
    await ask("flip a coin", /^(?:Heads|Tails)\.$/, /^(?:Heads|Tails)$/, ({ figure }) => [`exact/${figure.toLowerCase()}`]); await ask("roll two dice", /^You rolled [1-6] and [1-6]\. That is \d+ in all\.$/, /^\d+$/, ({ text }) => text.match(/\d/g).slice(0, 2).map(roll => `exact/die${roll}`)); await ask("roll a d20", /^You rolled \d+ with a 20-sided die\.$/, /^\d+$/, () => ["signs/wheel"]);
    await ask("pick a card", /^\w+ of \w+\.$/, /^\w+ of \w+$/); await ask("what is 15% of 80", /^15% of 80 is 12\.$/, /^12$/, () => ["exact/abacus"]); await ask("split 86 dollars between 4 people with 20% tip", /^With a 20% tip it comes to \$103\.20\. Each of the 4 pays \$25\.80\.$/, /^\$25\.80$/, () => ["track/money"]);
    await ask("convert 5 miles to kilometers", /^5 miles is about 8\.047 kilometers\.$/, /^8\.047 kilometers$/, () => ["exact/ruler"]); await ask("350 F in C", /^350°F is 176\.7°C\.$/, /^176\.7°C$/, () => ["house/temperature"]); await ask("how many days until Christmas", /^\d+ days?\. It falls on \w+, December 25, \d{4}\.$|^That is today/, /./, () => ["Dec", "25"]);
    await ask("what percent is 15 of 60", /^15 is 25% of 60\.$/, /^25%$/); await ask("what day is July 4 2031", /^Friday, July 4, 2031, [\d,]+ days from now\.$/, /^Friday, July 4, 2031$/, () => ["Jul", "4"]);
    await ask("if it's 3pm here what time is it in London", /^3:00 PM here is [89]:00 PM in London\./, /^[89]:00 PM$/, ({ figure }) => [`${Number(figure[0]) * 30}deg`, "0deg"]);
    await ask("what time is it in London and Tokyo", /^London: \d+:\d\d [AP]M on \w+\s*Tokyo: \d+:\d\d [AP]M on \w+$/, null); await ask("what is the tip on 52 dollars", /^For a bill of \$52\.00:\s*15% is \$7\.80, \$59\.80 in all/, null); await ask("what do I do for a burn", /^Hold it under cool running water/, /^$/);
    await ask("roll 20 dice", /in all\.$/, /^\d+$/, ({ text }) => text.split(". That")[0].match(/\d/g).map(roll => `exact/die${roll}`)); await shot(`${label}-many`);
  }
  if (judge) assert.deepEqual(await tooWide(page, ".message-content,.figure-card,.figure-card>*:not(.money-mark),.money-list,.money-row,.money-row>*:not(.money-mark)"), [], `${label}: nothing is wider than the page`);
  assert.deepEqual(errors, []); await context.close();
}));
await app.close(); console.log("EXACT-CARD-1 proof passed");
