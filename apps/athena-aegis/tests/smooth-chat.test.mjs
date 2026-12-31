// SMOOTH-CHAT-1: a question must not stop the page, however long the chat is.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PRACTICE, warmUp } from "../ui/warm-up.mjs";

const ui = new URL("../ui/", import.meta.url), app = readFileSync(new URL("app.js", ui), "utf8");

test("every reader practises, each sentence twice, and one that fails stops nobody", async () => {
  const heard = [], wait = run => queueMicrotask(run);
  const done = await warmUp([words => heard.push(["a", words]), () => { throw new Error("no"); }, words => heard.push(["b", words])], wait);
  assert.equal(done, 3);
  assert.deepEqual(heard, ["a", "b"].flatMap(name => [...PRACTICE, ...PRACTICE].map(words => [name, words])));
  // Between two pictures as many as fit, and one when there is no time at all.
  let rounds = 0, now = 0; const all = PRACTICE.length * 2, count = run => { rounds++; queueMicrotask(run); };
  await warmUp([() => {}, () => {}], count, () => 0); assert.equal(rounds, 1, "quick ones go together");
  rounds = 0; await warmUp([() => {}, () => {}], count, () => now += 9); assert.equal(rounds, all * 2 + 1, "a slow one goes alone");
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

// LONG-CHAT-SMOOTH-1: a chat of sixty answers froze a phone for seconds at each question.
test("old messages far outside the view cost nothing, and the newest are always laid out", () => {
  const css = readFileSync(new URL("olympus.css", ui), "utf8");
  assert.match(css, /#messages>\.message:not\(:nth-last-child\(-n\+6\)\)\{content-visibility:auto\}/);
  assert.match(css, /#messages>\.message\{contain-intrinsic-size:auto /, "every height is kept from the first time it is seen");
  // innerText is empty where nothing is laid out.
  assert.doesNotMatch(app, /\.innerText(?!\s*=)/);
});

// STARS-REST-1: on a fast screen the stars alone had everything put together again 144 times a second, all day.
test("what moves without end on the home screen and behind the pages goes in steps", () => {
  const read = name => readFileSync(new URL(name, ui), "utf8");
  for (const [file, name, perSecond] of [["olympus.css", "oly-twinkle", 30], ["olympus.css", "oly-glint", 30], ["panels.css", "pane-drift", 15]]) {
    const css = read(file), [, seconds, steps] = css.match(new RegExp(`animation:${name} ([\\d.]+)s steps\\((\\d+)\\) infinite alternate`)) ?? assert.fail(`${name} goes in steps`);
    // The steps count for each part between two keyframes.
    const parts = css.match(new RegExp(`@keyframes ${name} ?\\{((?:[^{}]*\\{[^{}]*\\})+)`))[1].split("}").length - 2;
    assert.equal(Math.round(parts * steps / seconds), perSecond, name);
  }
});
