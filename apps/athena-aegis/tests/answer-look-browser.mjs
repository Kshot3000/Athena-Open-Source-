// ANSWER-LOOK-1 browser proof: formulas, coloured code and points under points in one
// answer, under the app's own security policy, on a PC and on a phone.
// Usage: NODE_PATH=$(npm root -g) node tests/answer-look-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const wide = Array.from({ length: 24 }, (_, k) => `x_{${k + 1}}`).join(" + ");
const answer = `The energy is $Q = mc\\Delta T$ and water is $\\ce{H2O}$. It costs $5 and $10.

1. **Point the dish** at the sun
   - Morning: low
   - Noon: *flat*

   \`\`\`python
   print("turn", 2)  # a very long line that has to scroll inside its own box and never push the page to the side
   \`\`\`
2. Wait

\\[
t = \\frac{Q}{P} \\approx 3948\\ \\text{s}
\\]

$$ ${wide} = 0 $$

$$ \\nonsense{ $$

\`\`\`nolanguage
plain <b>words</b>
\`\`\`

| Dish | Time |
|:--|--:|
| 40 cm | $148$ min |

See [Solar cooker](https://en.wikipedia.org/wiki/Solar_cooker).`;
const opened = []; let offline = false;
const app = await launch(process.argv[2] ?? "/tmp/answer-look", { native: (command, args) => {
  if (command !== "page_open") throw new Error("Not in this stand-in");
  if (offline) throw new Error("Athena is set to stay offline. Turn that off in Privacy to use the internet.");
  opened.push(args.address); return null;
}, answer: words => /plain/.test(words) ? "Only words here." : answer });
await Promise.all([["desktop", DESKTOP], ["phone", PHONE]].map(async ([label, options]) => {
  const { page, errors, shot, say, context } = await app.open(options);
  const asked = []; page.on("request", r => asked.push(new URL(r.url()).pathname));
  const last = page.locator("#messages .message-athena .message-content").last();
  await say("Just plain words please"); await page.waitForTimeout(700);
  assert.deepEqual(asked.filter(p => /katex|highlight/.test(p)), [], "an answer without formulas loads nothing for them");
  await say("How do I build a solar kettle?");
  await page.waitForFunction(() => document.querySelectorAll(".md-set .katex").length >= 5 && document.querySelector(".hl-string"));
  await page.evaluate(() => document.fonts.ready);
  assert.ok(await page.evaluate(() => [...document.fonts].some(f => f.family.replace(/"/g, "") === "KaTeX_Math" && f.status === "loaded")), "the formula letters are the engine's own");
  // Read aloud by a screen reader, a formula is MathML; on screen it is drawn once.
  assert.equal(await last.locator(".md-set math").count(), await last.locator(".md-set .katex-html[aria-hidden=true]").count());
  assert.equal(await last.locator("ol > li > ul > li").count(), 2); assert.equal(await last.locator("ol > li").count(), 2); assert.equal(await last.locator("ol > li > .md-code").count(), 1);
  // ANSWER-STARS-1: steps carry their number on a disc, points a star; both are drawn, so the words stay the words.
  assert.deepEqual(await last.evaluate(n => { const drawn = (at, part) => getComputedStyle(n.querySelector(at), part); return [drawn("ol > li", "::before").content, drawn("ol > li", "::after").width, drawn("ol > li:last-child", "::after").content, drawn("ol ul > li", "::before").clipPath.startsWith("polygon"), drawn("ol ul", null).listStyleType]; }), ["counter(list-item)", "1px", "none", true, "none"]);
  assert.match(await last.textContent(), /It costs \$5 and \$10\./);
  assert.equal(await last.locator(".md-code-bar > span").first().textContent(), "Python"); assert.equal(await last.locator(".md-code code b").count(), 0);
  // What no engine can read stays as it was written.
  assert.match(await last.locator(".md-formula").nth(2).textContent(), /nonsense/); assert.equal(await last.locator(".md-formula").nth(2).locator(".katex").count(), 0);
  assert.equal(await last.locator(".md-link").getAttribute("title"), "https://en.wikipedia.org/wiki/Solar_cooker"); assert.match(await last.locator(".md-link").textContent(), /en\.wikipedia\.org/);
  // Long formulas and long code scroll in their own box.
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#messages .message, .workspace-body")].filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.className)), []);
  assert.ok(await last.locator(".md-formula").nth(1).evaluate(n => n.scrollWidth >= n.clientWidth && getComputedStyle(n).overflowX === "auto"));
  await page.locator("#messages .message-athena").last().evaluate(n => n.scrollIntoView({ block: "start" })); await page.waitForTimeout(200); await shot(label);
  // LINK-OPEN-1: a link asks first, shows the whole address, and opens nothing by itself.
  const link = last.locator(".md-link"), ask = page.locator("#open-page"); assert.equal(await link.getAttribute("role"), "link");
  await link.focus(); await page.keyboard.press("Enter"); await ask.waitFor(); await page.keyboard.press("Enter"); await page.waitForTimeout(100); assert.equal(await ask.isVisible(), true, "the same key does not answer the question it asked");
  assert.equal(await ask.locator("[data-page=address]").textContent(), "https://en.wikipedia.org/wiki/Solar_cooker"); assert.equal(await ask.locator("[data-page=site]").textContent(), "en.wikipedia.org");
  await page.waitForTimeout(400); await shot(`${label}-link`);
  await ask.locator("[data-page=cancel]").click(); assert.equal(await ask.isVisible(), false); assert.deepEqual(opened, []);
  await link.click();
  if (label === "phone") { assert.equal(await ask.locator("[data-page=open]").isVisible(), false); assert.match(await ask.locator("[data-page=status]").textContent(), /copy the address/); await page.keyboard.press("Escape"); }
  else {
    await page.waitForTimeout(600); offline = true; await ask.locator("[data-page=open]").click(); await page.waitForFunction(() => /stay offline/.test(document.querySelector("#open-page [data-page=status]").textContent)); assert.equal(await ask.isVisible(), true);
    offline = false; await ask.locator("[data-page=open]").click(); await ask.waitFor({ state: "hidden" }); assert.deepEqual(opened.splice(0), ["https://en.wikipedia.org/wiki/Solar_cooker"]);
  }
  // A second look is copied from the first: a chat opened again shows the same.
  const before = await last.locator(".katex").count(); await say("Just plain words please"); await page.waitForTimeout(700);
  assert.equal(await page.locator("#messages .message-athena .message-content").nth(1).locator(".katex").count(), before);
  assert.deepEqual(errors, []); await context.close();
}));
await app.close();
console.log("Answer look proof passed.", app.out);
