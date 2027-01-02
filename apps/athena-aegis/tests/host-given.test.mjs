// A page calls what app.js hands it ("host.draft(…)"). A name that was forgotten there is a button that does
// nothing when it is pressed: "Ask Athena about this" in Human body was one for five days.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = name => readFileSync(new URL(`../ui/${name}`, import.meta.url), "utf8"), app = read("app.js");

/** The object that opens at `from`, to its closing brace. */
function objectAt(text, from) { let deep = 0; for (let at = from; at < text.length; at++) { if (text[at] === "{") deep++; else if (text[at] === "}" && !--deep) return text.slice(from, at + 1); } return text.slice(from); }

test("HOST-GIVEN-1: every page is handed what it calls", () => {
  const missing = []; let pages = 0;
  for (const found of app.matchAll(/import\("\.\/([\w-]+\.mjs)"\)[^;]{0,200}?=>\s*create\w+\([^{]*\{/g)) {
    if (!existsSync(new URL(`../ui/${found[1]}`, import.meta.url))) continue;
    const given = objectAt(app, found.index + found[0].length - 1), code = read(found[1]).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, ""); pages++;
    const asked = new Set([...code.matchAll(/(?<![\w.])host\.(\w+)\(/g)].map(each => each[1])), unsure = new Set([...code.matchAll(/host\.(\w+)\s*(?:&&|\?)/g)].map(each => each[1]));
    for (const name of asked) if (!unsure.has(name) && !new RegExp(`(?<![\\w.])${name}\\b`).test(given)) missing.push(`${found[1]}: host.${name}`);
  }
  assert.ok(pages > 45, `${pages} pages read`); assert.deepEqual(missing, []);
});
