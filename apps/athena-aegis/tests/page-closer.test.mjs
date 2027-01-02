// PAGE-CLOSER-1: how large a finished page comes up, and what counts as the whole page.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { readingSize, settledSize } from "../ui/page-closer.mjs";

test("up close the words are as large as in a chat, whatever the page's place is wide", () => {
  for (const wide of [300, 330, 500]) assert.ok(Math.abs(readingSize(612, wide) * wide - Math.max(765, wide * 1.5)) < 1e-6, String(wide));
  assert.equal(readingSize(612, 900), 1.5); // Large already, and still a clear step.
  assert.equal(readingSize(612, 100), 4); assert.equal(readingSize(612, 0), 1.5);
  assert.ok(readingSize(612, 330, 1.25) > readingSize(612, 330)); // Large text stays large here too.
});
test("a size set by hand ends at the whole page and at four times", () => {
  assert.deepEqual([.4, 1, 1.05, 1.08, 2, 9, NaN].map(settledSize), [1, 1, 1, 1.08, 2, 4, 1]);
});
test("both pages that are saved and sent can be read up close", () => {
  const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
  for (const part of ["iv", "rs"]) { assert.match(html, new RegExp(`class="${part}-paper page-stage"`)); assert.match(html, new RegExp(`class="page-closer" data-${part}="closer" aria-pressed="false"`)); }
});
