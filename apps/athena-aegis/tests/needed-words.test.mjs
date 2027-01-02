// NEEDED-WORDS-1: a long pattern is only built for a text that has the words it can't do without. No sentence may be lost by that.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { RegExp as Lean, kept, provePatterns } from "../ui/kept-pattern.mjs";
import { neededWords } from "../ui/pattern-words.mjs";
import { sampler } from "./pattern-samples.mjs";

const ui = new URL("../ui/", import.meta.url), real = RegExp.prototype.exec;

test("which words a pattern needs", () => {
  const needs = (pattern, flags = "i") => neededWords(pattern, flags);
  assert.deepEqual(needs("^(?:please )?remind me to (.+)$"), [["remind me to "]]);
  assert.deepEqual(needs("\\b(?:turn|switch) (?:on|off) the lights?\\b"), [[" the light"], ["turn", "switch"], ["on", "off"]]);
  assert.deepEqual(needs("^(?:colou?r|paint(?:ing)?)"), [["colo", "paint"]]);
  assert.deepEqual(needs("rain(?:ing)?|raining cats|snow{1,2}|sno{0,1}ring"), [["rain", "snow", "ring"]], "a shorter word stands for the longer one");
  // What may be missing is no need, and nothing is said about what stands beside.
  for (const pattern of ["(?:remind)?", "(?:remind|)", "remind|\\d+", "(?=remind)\\w+", "(?<!remind)\\w+", "[remind]+", "(?:remind){0,3}", ".+", "(a)\\1"]) assert.deepEqual(needs(pattern), [], pattern);
  assert.deepEqual(needs("\\u0041thena\\x21|\\u{1F600}smile", "iu"), [["athena!", "😀smile"]]);
  assert.deepEqual(needs("(?<who>mother)\\b.\\k<who>"), [["mother"]]);
});

test("a lean pattern answers like any other, in every way of asking", () => {
  const long = `^(?:${Array.from({ length: 30 }, (_, at) => `please${at}`).join("|")}|so) ?remind me to (.+)$`, lean = new Lean(long, "i"), plain = new RegExp(long, "i");
  assert.ok(Object.hasOwn(lean, "exec")); assert.ok(lean instanceof RegExp); assert.ok(lean instanceof Lean); assert.equal(Object.hasOwn(new Lean("remind"), "exec"), false, "a short one is left alone");
  for (const text of ["so remind me to call Mom", "SO REMIND ME TO CALL MOM", "call Mom", "", 42, null]) {
    assert.deepEqual(lean.exec(text), plain.exec(text)); assert.equal(lean.test(text), plain.test(text)); const said = String(text);
    assert.deepEqual(said.match(lean), said.match(plain)); assert.equal(said.search(lean), said.search(plain)); assert.equal(said.replace(lean, "$1"), said.replace(plain, "$1")); assert.deepEqual(said.split(lean), said.split(plain));
  }
  const words = `(?:${Array.from({ length: 30 }, (_, at) => `please${at}`).join("|")}|owl)s?`, all = new Lean(words, "gi");
  assert.equal("owls and Owl".replace(all, "cat"), "cat and cat"); assert.deepEqual("owls and Owl".match(all), ["owls", "Owl"]); assert.equal([..."owls and Owl".matchAll(all)].length, 2);
  all.lastIndex = 3; assert.equal(all.test("nothing here"), false); assert.equal(all.lastIndex, 0, "it begins again at the start");
  assert.equal(kept(long, "i"), kept(long, "i")); assert.ok(Object.hasOwn(kept(long, "i"), "exec")); assert.equal(new Lean(plain).flags, "i");
});

test("no sentence made from any of the app's patterns is lost", async () => {
  const made = new Map(); provePatterns({ made: pattern => made.set(`${pattern.flags}/${pattern.source}`, pattern), skipped() {} });
  const files = readdirSync(ui).filter(name => name.endsWith(".mjs") && /import \{[^}]*\bRegExp\b[^}]*\} from "\.\/kept-pattern\.mjs"/.test(readFileSync(new URL(name, ui), "utf8")));
  assert.ok(files.length > 200, String(files.length));
  for (const name of files) await import(new URL(name, ui));
  provePatterns(null); assert.ok(made.size > 2000, String(made.size));
  let seed = 7, matched = 0, skipped = 0; const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (const pattern of made.values()) {
    const needs = neededWords(pattern.source, pattern.flags); if (!needs.length) { skipped++; continue; }
    const make = sampler(pattern.source, random);
    for (let n = 0; n < 12; n++) {
      const text = make(), small = text.toLowerCase(); if (needs.every(words => words.some(word => small.includes(word)))) { matched++; continue; }
      pattern.lastIndex = 0; assert.equal(real.call(pattern, text), null, `${text}\n${pattern}\n${JSON.stringify(needs)}`);
    }
  }
  assert.ok(matched > made.size * 5, `${matched} sentences from ${made.size} patterns, ${skipped} without needed words`);
});

test("a file that puts many patterns together uses the lean ones", () => {
  const without = readdirSync(ui).filter(name => /\.m?js$/.test(name) && name !== "kept-pattern.mjs").filter(name => {
    const text = readFileSync(new URL(name, ui), "utf8"); return text.split("new RegExp(").length > 4 && !/import \{[^}]*\bRegExp\b[^}]*\} from "\.\/kept-pattern\.mjs"/.test(text);
  });
  assert.deepEqual(without, [], 'add: import { RegExp } from "./kept-pattern.mjs";');
});
