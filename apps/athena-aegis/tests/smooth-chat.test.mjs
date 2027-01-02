// SMOOTH-CHAT-1: a question must not stop the page, however long the chat is.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PRACTICE, warmUp } from "../ui/warm-up.mjs";
import { QUICK_PIECES } from "../ui/quick-answers.mjs";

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
  // These read every question too, whatever they are called: unpractised, they made the first one after the start wait half a second more.
  for (const name of ["asTyped", "figuresTold", "calendarReal", "timerReal", "listReal", "timesReal", "sendsLetter",
    // READY-TO-TALK-1: and these, which cost a slow phone another fifth of a second at the first question.
    "musicReal", "whereTo", "keptFigures", "listWords", "askWhatAbout", "kitchenReal", "changesRecipe", "wantsDocument", "followOn", "signsLetter", "aboutTheText", "homeRequest", "thatSaid", "comeBack", "olderQuestions", "quickNext", "nowReal", "toldDate", "beforeNamed"]) assert.match(list, new RegExp(`\\b${name}\\b`), name);
});

test("the parts of the long reader practise with and without lines before them", () => {
  assert.ok(QUICK_PIECES.length > 100);
  for (const piece of QUICK_PIECES) for (const words of PRACTICE) assert.doesNotThrow(() => piece(words), `${piece}: ${words}`);
});

// ONCE-DRAWN-1: the end of a turn drew the whole chat twice in one breath.
test("a finished answer is drawn once", () => {
  const from = app.indexOf("async function sendMessage("), body = app.slice(from, app.indexOf("\nfunction refreshRecap(", from)), at = body.indexOf("follow=nearLatest();"), kept = body.slice(at, body.indexOf("}catch(error){", at));
  assert.ok(at > 0 && kept.length > 500);
  assert.doesNotMatch(kept.replaceAll(/setTimeout\(\(\)=>shown\.late.*/g, ""), /renderAll\(\)|scrollToLatest\(\)/);
  assert.match(body, /followLatest=follow\?\?nearLatest\(\);\s*renderAll\(\);\s*if\(followLatest\) scrollToLatest\(\);/);
});

test("no style hangs the whole screen on something inside it", () => {
  // "html:has(x) *" makes the browser look at every element again whenever anything on the page changes: with each word she writes.
  const wide = /(?:^|[\s,>}(])(?:html|body|:root|main|\.olympus|\.oly-middle|\.oly-talk|\.workspace|#olympus|#workspace|#messages|#conversation)(?:\[[^\]]*\]|:not\([^)]*\)|[.#][\w-]+)*:has\(/m;
  assert.match("html:has(.x) *{}", wide);
  for (const name of readdirSync(ui).filter(file => file.endsWith(".css")))
    assert.doesNotMatch(readFileSync(new URL(name, ui), "utf8"), wide, name);
});

// PLAIN-HAS-1: the browser keeps one list for every ":has()" rule of the app. One that ended in a plain "span" made each letter
// typed in Writer on a phone work out the look of 22,000 parts again, five times: 3 to 4 seconds a letter with ten pages of text.
test("a rule that looks at what is inside ends in a class, not in a plain tag", () => {
  const top = (text, at) => { const parts = [""]; let deep = 0; for (const one of text) { if ("([".includes(one)) deep++; if (")]".includes(one)) deep--; if (!deep && at.includes(one)) parts.push(""); else parts[parts.length - 1] += one; } return parts.map(part => part.trim()).filter(Boolean); };
  const wide = css => css.replace(/\/\*[^]*?\*\//g, "").split(/[{};]/).filter(rule => rule.includes(":has(") && !rule.trim().startsWith("@")).flatMap(rule => top(rule, ",")).filter(rule => {
    const parts = top(rule, " >~+\n"), last = parts.at(-1); if (last.includes(":has(") || !parts.some(part => part.includes(":has("))) return false;
    return !/[.#[]/.test(last.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, "")) && !/^h[1-6](?![\w-])/.test(last); // A page has one heading.
  });
  assert.deepEqual(wide(".a:has(input) span{} .b:has(>.c)>:is(ul,ol)::before,.d{} .a:has(p) .b{} li:has(.c){} .a:has(.b) p:not(.c){}"), [".a:has(input) span", ".b:has(>.c)>:is(ul,ol)::before", ".a:has(.b) p:not(.c)"]);
  for (const name of readdirSync(ui).filter(file => file.endsWith(".css"))) assert.deepEqual(wide(readFileSync(new URL(name, ui), "utf8")), [], name);
});

// LONG-CHAT-SMOOTH-1: a chat of sixty answers froze a phone for seconds at each question.
test("old messages far outside the view cost nothing, and the newest are always laid out", () => {
  const css = readFileSync(new URL("olympus.css", ui), "utf8");
  assert.match(css, /#messages>\.message\[data-older\]\{content-visibility:auto\}/);
  assert.match(app, /toggleAttribute\("data-older",older\)/);
  assert.match(css, /#messages>\.message\{contain-intrinsic-size:auto /, "every height is kept from the first time it is seen");
  // innerText is empty where nothing is laid out.
  assert.doesNotMatch(app, /\.innerText(?!\s*=)/);
});

// SMOOTH-CHAT-3: one such rule, on any page, and every question had the whole chat and all menus styled again, several times.
test("what changes with a question reaches no rule for every element", () => {
  const split = (text, sign) => { const out = [""]; let deep = 0; for (const c of text) { if (c === "(" || c === "[") deep++; else if (c === ")" || c === "]") deep--; if (!deep && sign.test(c)) out.push(""); else out[out.length - 1] += c; } return out.map(part => part.trim()).filter(Boolean); };
  // The last part names no class, no id, no attribute and no kind of element: "*", ":not(.x)", ":nth-child(2)".
  const every = selector => { const last = split(selector, /[\s>+~]/).at(-1) ?? "", list = /^:is\((.*)\)(?:::?[\w-]+)?$/.exec(last)?.[1]; return list ? split(list, /,/).some(every) : /^\*?(?:::?[\w-]+(?:\(.*?\)+)?)*$/.test(last) && !/^\*?::/.test(last); };
  assert.ok(every(".a *") && every(".a>:not(.b)") && every(".a :is(.b,.c>*)")); assert.ok(!every(".a .b:not(.c)") && !every("p") && !every(".a :is(.b,.c)"));
  const found = [];
  for (const name of readdirSync(ui).filter(file => file.endsWith(".css")))
    for (const [, head] of readFileSync(new URL(name, ui), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{};]+)\{/g)) if (!head.trim().startsWith("@"))
      for (const selector of split(head, /,/)) if (/\[data-(?:motion|state)\b|:has\(/.test(selector) && split(selector, /[\s>+~]/).length > 1 && every(selector)) found.push(`${name}: ${selector}`);
  assert.deepEqual(found, []);
  // Counting messages from the end does the same to the whole chat.
  for (const name of ["app.css", "olympus.css"]) assert.doesNotMatch(readFileSync(new URL(name, ui), "utf8"), /\.message(?:-user|-athena)?[^\s,{>]*:(?:nth-last|not\(:nth)/, name);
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

// CONTRAST-APART-1: after a long answer every question had the whole chat styled again some 38 times, because one rule for high
// contrast looked at the style of what a word stands in, and the style of something changes all the time.
test("a changed style or a new state never has the whole chat styled again", () => {
  const index = readFileSync(new URL("index.html", ui), "utf8"), plain = /^(?:p|li|ol|ul|span|strong|em|b|code|pre|td|th|tr|table|h[1-4]|\*)(?:::?[a-z-]+(?:\([^)]*\))?)*$/;
  assert.match(index, /href="\.\/contrast\.css" media="not all"/, "only there when somebody wants it");
  const split = (text, sign) => { const out = [""]; let deep = 0; for (const each of text) { if ("([".includes(each)) deep++; if (")]".includes(each)) deep--; if (!deep && sign.test(each)) out.push(""); else out[out.length - 1] += each; } return out.map(part => part.trim()).filter(Boolean); };
  for (const name of readdirSync(ui).filter(file => file.endsWith(".css") && file !== "contrast.css")) {
    const css = readFileSync(new URL(name, ui), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const [, rule] of css.matchAll(/([^{}]+)\{/g)) for (const one of rule.trim().startsWith("@") ? [] : split(rule, /,/)) {
      const parts = split(one.replace(/\s*[>+~]\s*/g, " "), /\s/), last = parts.pop(), before = parts.join(" "), within = /^:is\((.*)\)$/.exec(last), ends = within ? split(within[1], /,/).map(each => split(each, /\s/).at(-1)) : [last];
      assert.ok(!/\[style/.test(before), `${name}: ${one}`);
      if (/(?:^|\s|\))(?::root|html|body|#olympus|\.olympus)\[data-(?:motion|state|athena)/.test(` ${before}`)) assert.ok(!ends.some(each => plain.test(each)), `${name}: ${one}`);
    }
  }
});
