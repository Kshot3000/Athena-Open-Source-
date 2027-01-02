// MATH-CARD-1: equations with their steps, shapes and grades stand on a card, on a PC, a phone and a small one, and say the same words.
// Usage: NODE_PATH=$(npm root -g) [ONLY=desktop,phone,small,strong] node tests/math-answer-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/math-answer"), only = process.env.ONLY?.split(",");
const ASKS = [
  ["solve 2x + 3 = 11", "steps", /^x = 4\.Start with 2x \+ 3 = 11Take 3 from both sides: 2x = 8Divide both sides by 2: x = 4Check: with x = 4, both sides are 11\.$/], ["solve 2x^2 + 3x - 4 = 0", "steps", /^x = \(−3 ± √41\)\/4, about 0\.850781 and −2\.35078\.Start with 2x² \+ 3x − 4 = 0Use the quadratic formula, x = \(−b ± √\(b² − 4ac\)\) \/ 2a, with/],
  ["solve x + y = 10, x - y = 2", "steps", /^x = 6, y = 4\.First equation: x \+ y = 10/], ["simplify (x^2-4)/(x-2)", "line", /^\(x² − 4\)\/\(x − 2\) = x \+ 2, as long as x is not 2\.Top: /], ["factor x^2 + 5x + 6", "line", /^x² \+ 5x \+ 6 = \(x \+ 2\)\(x \+ 3\)/],
  ["area of a circle with radius 5 inches", "shape", /^About 78\.54 square inches\. π × radius² = π × 5² = 25π\.$/], ["volume of a box 3 by 4 by 5", "shape", /^60\. 3 × 4 × 5\.$/], ["hypotenuse of a right triangle with legs 3 and 4", "shape", /^5\. √\(3² \+ 4²\) = √25\.$/], ["volume of a cylinder radius 3 height 10", "shape", /^About 282\.74\./],
  ["area of a trapezoid with bases 3 and 5 and height 4", "shape", /^16\. Half of/], ["volume of a cone radius 3 height 4", "shape", /^About 37\.7\./], ["volume of a pyramid with base 6 and height 4", "shape", /^48\./], ["slope between (1,5) and (4,-1)", "shape", /^−2\. Up \(−6\), across 3\.$/],
  ["what's my GPA with A, B+, A-, C", "grades", /^3\.25\. A 4\.0, B\+ 3\.3, A- 3\.7, C 2\.0\. That is 13 points/],
];
await Promise.all([["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE]].filter(([label]) => !only || only.includes(label)).map(async ([label, options]) => {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off" } });
  if (label === "strong") await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  let asked = 0;
  for (const [words, kind, want] of ASKS) {
    const before = await page.evaluate(() => document.querySelectorAll("#messages .message").length); await say(words); await page.waitForFunction(n => document.querySelectorAll("#messages .message").length > n + 1, before); await page.waitForFunction(() => document.querySelectorAll("#messages .message:last-of-type .math-card").length, null, { timeout: 5000 }).catch(() => assert.fail(`${label}: no card for ${words}`)); await page.waitForTimeout(250);
    const got = await page.evaluate(() => { const node = [...document.querySelectorAll("#messages .message .message-content")].at(-1), equals = [...node.querySelectorAll(".math-row:not([data-wide])>.math-equal")].map(each => { const box = each.getBoundingClientRect(); return box.left + box.width / 2; }); return { text: node.textContent, kind: node.querySelector(".math-card").dataset.math, apart: Math.max(0, ...equals) - Math.min(...equals, Infinity), fonts: [...document.fonts].filter(font => font.family.includes("Athena Math") && font.status === "error").length }; });
    assert.match(got.text.replace(/\n/g, ""), want, `${label}: ${words}`); assert.equal(got.kind, kind, words); assert.equal(got.fonts, 0); if (kind === "steps") assert.ok(got.apart < 1.5, `${label}: every = stands under the one before (${got.apart})`);
    await shot(`${label}-${String(++asked).padStart(2, "0")}`);
  }
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll(".math-card")].flatMap(card => { const edge = card.getBoundingClientRect(); return [...card.querySelectorAll(".math-line,.math-measure,.math-grade,.math-most,.math-part")].map(part => [part, part.getBoundingClientRect()]).filter(([, box]) => box.left < edge.left - .5 || box.right > edge.right + .5 || box.bottom > edge.bottom + .5).map(([part]) => `${part.className}: ${part.textContent}`); })), [], `${label}: nothing leaves its card`);
  assert.deepEqual(await tooWide(page, ".message-content,.math-card,.math-card>*"), [], `${label}: nothing is wider than the page`);
  assert.deepEqual(errors, []); await context.close();
}));
await app.close(); console.log("MATH-CARD-1 proof passed");
