// WAY-OUT-1: the cross that closes a small window is styled by its place, the
// last button of the window's head. It used to be found by the English word
// "Close" in its label; the label is translated, so in Spanish, French, German,
// Italian and Portuguese the rule matched nothing, and in all twenty small
// windows the cross lost its round shape and its place at the right.
// Run: node --test tests/way-out.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const WINDOWS = ":is(.about-dialog,.update-dialog,.diagnostics-dialog,.tool-library-dialog)";

test("the way out is styled by its place, with the weight the old rule had", () => {
  const css = read("ui/dialogs.css");
  assert.ok(css.includes(`${WINDOWS} button[aria-label^=Close],${WINDOWS}>:where(.dialog-head,header)>button:last-child{flex:none;display:grid;place-items:center;width:var(--a-tap);height:var(--a-tap);`), "one rule for both ways of finding it");
  // :where() adds no weight, so the rules that were stronger or weaker than the old one still are.
  assert.doesNotMatch(css, />:is\(\.dialog-head,header\)>button:last-child\{flex:none/u);
});

test("in every small window the last button of the head is the way out, so the rule never dresses another button", () => {
  const page = read("ui/index.html");
  const heads = [...page.matchAll(/<dialog\b[^>]*class="[^"]*\b(?:about-dialog|update-dialog|diagnostics-dialog|tool-library-dialog)\b[^"]*"[^>]*>\s*<(?:div class="dialog-head"|header)[^>]*>([\s\S]*?)<\/(?:div|header)>/gu)];
  assert.ok(heads.length >= 20, `found ${heads.length} heads`);
  let ways = 0;
  for (const [whole, inside] of heads) {
    const buttons = [...inside.matchAll(/<button\b[^>]*>/gu)].map(found => found[0]);
    if (!buttons.length) continue;
    assert.match(buttons.at(-1), /aria-label="Close[^"]*"/u, `the last button of this head is not its way out: ${whole.slice(0, 120)}`);
    // The last thing in the head, not only the last button.
    assert.match(inside.trimEnd(), /<\/button>$/u, `something stands after the way out: ${whole.slice(0, 120)}`);
    ways++;
  }
  assert.ok(ways >= 20, `${ways} ways out`);
});

test("no other sheet of the main screen or its windows finds a thing by an English label", () => {
  for (const sheet of ["ui/dialogs.css", "ui/olympus.css", "ui/design.css", "ui/app.css", "ui/work-tools.css"]) {
    const found = [...read(sheet).matchAll(/\[aria-label[\^*$~|]?=[^\]]*\]/gu)].map(rule => rule[0]);
    assert.deepEqual(found.filter(rule => rule !== "[aria-label^=Close]"), [], sheet);
    if (sheet !== "ui/dialogs.css") assert.deepEqual(found, [], sheet);
  }
});
