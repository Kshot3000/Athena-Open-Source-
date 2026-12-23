import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { goesOn } from "../ui/scroll-cues.mjs";

// CALM-SCROLL-1. The page itself is proved in calm-scroll-browser.mjs.
const ui = new URL("../ui/", import.meta.url), read = name => readFileSync(new URL(name, ui), "utf8");

test("the arrow is there while a page goes on, and gone at its end", () => {
  assert.equal(goesOn({ scrollTop: 0, scrollHeight: 1200, clientHeight: 700 }), true);
  assert.equal(goesOn({ scrollTop: 480, scrollHeight: 1200, clientHeight: 700 }), false, "a few lines of empty space are not more");
  assert.equal(goesOn({ scrollTop: 0, scrollHeight: 700, clientHeight: 700 }), false);
  assert.equal(goesOn({ scrollTop: 0, scrollHeight: 1200, clientHeight: 0 }), false, "a page that is not shown");
});

test("one rule draws every scroll bar", () => {
  // Either of these two brings back the wide bar with arrow buttons on Windows.
  for (const name of readdirSync(ui).filter(name => name.endsWith(".css") && name !== "design.css"))
    assert.doesNotMatch(read(name), /scrollbar-width:\s*thin|scrollbar-color/, name);
  assert.match(read("design.css"), /\[data-scrolling\]::-webkit-scrollbar-thumb/);
});
