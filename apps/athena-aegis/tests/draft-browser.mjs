// WRITING-1: an answer arriving in pieces, in a real browser.
//   NODE_PATH=$(npm root -g) node tests/draft-browser.mjs
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright"), ui = fileURLToPath(new URL("../ui/", import.meta.url));
const TYPES = { ".mjs": "text/javascript", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };
const browser = await chromium.launch(), page = await browser.newPage();
page.on("pageerror", error => { throw error; });
await page.route("**/*", async route => {
  const path = new URL(route.request().url()).pathname;
  if (path === "/") return route.fulfill({ contentType: "text/html", body: `<!doctype html><link rel="stylesheet" href="app.css"><div id="here" class="md"></div>` });
  try { await route.fulfill({ body: await readFile(join(ui, path)), contentType: TYPES[extname(path)] ?? "application/octet-stream" }); } catch { await route.fulfill({ status: 404, body: "" }); }
});
await page.goto("http://localhost/");
const seen = await page.evaluate(async () => {
  const { createDraft, FADE } = await import("/draft-view.mjs"), { renderMarkdown } = await import("/markdown.mjs");
  const answer = "A **small** plan.\n\n## Parts\n\n- a pot\n- a mirror\n  - 60 cm `wide`\n\nIt needs $Q = mc$ of heat.\n\n```js\nconst a = 1;\nlet b;\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\nDone, and *good* luck with it.";
  const here = document.getElementById("here");
  let clock = 0;
  const draft = createDraft(document, here, () => clock), places = new Set();
  let first = null, late = 0, old = 0, moved = 0;
  for (let end = 3; end < answer.length + 3; end += 3, clock += 50) {
    draft.show(answer.slice(0, end));
    // Every word is there at once, whatever it looks like yet.
    const whole = document.createElement("div"); whole.append(renderMarkdown(document, answer.slice(0, end)));
    if (whole.textContent !== here.textContent) late++;
    for (const word of here.querySelectorAll(".fresh")) if (-parseFloat(word.style.animationDelay) >= FADE && word.closest("#here > *") === here.lastElementChild) old++;
    places.add(here.querySelector(".stream-light").parentElement.tagName);
    if (here.children.length > 2) { first ??= here.children[0]; if (here.children[0] !== first) moved++; }
  }
  return { late, old, moved, lights: here.querySelectorAll(".stream-light").length, places: [...places], inCode: here.querySelectorAll("pre .fresh, code .fresh, .md-math .fresh").length, busy: here.getAttribute("aria-busy") };
});
assert.deepEqual([seen.late, seen.old, seen.moved, seen.lights, seen.inCode, seen.busy], [0, 0, 0, 1, 0, "true"], JSON.stringify(seen));
for (const place of ["P", "LI", "CODE", "H4"]) assert.ok(seen.places.includes(place), `the light was never in ${place}: ${seen.places}`);
// Without movement the words are simply there.
await page.emulateMedia({ reducedMotion: "reduce" });
assert.equal(await page.evaluate(() => { const word = Object.assign(document.createElement("span"), { className: "fresh" }); document.body.append(word); return getComputedStyle(word).animationName; }), "none");
await browser.close();
console.log("Draft: every check passed.");
