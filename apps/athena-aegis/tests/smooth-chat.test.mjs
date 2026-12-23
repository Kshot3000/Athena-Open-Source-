// SMOOTH-CHAT-1: a question must not stop the page, however long the chat is.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PRACTICE, warmUp } from "../ui/warm-up.mjs";

const ui = new URL("../ui/", import.meta.url), app = readFileSync(new URL("app.js", ui), "utf8");

test("every reader practises once, and one that fails stops nobody", async () => {
  const heard = [], wait = run => queueMicrotask(run);
  const done = await warmUp([words => heard.push(["a", words]), () => { throw new Error("no"); }, words => heard.push(["b", words])], wait);
  assert.equal(done, 3);
  assert.deepEqual(heard, ["a", "b"].flatMap(name => PRACTICE.map(words => [name, words])));
});

test("each reader a question passes is on the list that practises", () => {
  const from = app.indexOf("async function sendMessage("), send = app.slice(from, app.indexOf("DIAGRAM-1", from)), list = app.slice(app.lastIndexOf("warmUp(["));
  const readers = new Set([...send.matchAll(/\b(parse[A-Z]\w+)\(/g)].map(hit => hit[1]));
  assert.ok(readers.size > 40);
  assert.deepEqual([...readers].filter(name => !new RegExp(`\\b${name}\\b`).test(list)), []);
});

test("no style hangs the whole screen on something inside it", () => {
  // "html:has(x) *" makes the browser look at every element again whenever anything on the page changes: with each word she writes.
  const wide = /(?:^|[\s,>}(])(?:html|body|:root|main|\.olympus|\.oly-middle|\.oly-talk|\.workspace|#olympus|#workspace|#messages|#conversation)(?:\[[^\]]*\]|:not\([^)]*\)|[.#][\w-]+)*:has\(/m;
  assert.match("html:has(.x) *{}", wide);
  for (const name of readdirSync(ui).filter(file => file.endsWith(".css")))
    assert.doesNotMatch(readFileSync(new URL(name, ui), "utf8"), wide, name);
});
